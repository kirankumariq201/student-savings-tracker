import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const jarA = '20000000-0000-4000-8000-000000000001';
const jarB = '20000000-0000-4000-8000-000000000002';
const jarOther = '20000000-0000-4000-8000-000000000003';
const oldSweep = '30000000-0000-4000-8000-000000000001';
const path = file => new URL(file, import.meta.url);
const readSql = file => readFile(path(file), 'utf8');

test('savings migration commits both ledger and balance changes or neither', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  // Synthetic Supabase roles and auth.uid(), never a live database or credentials.
  await db.exec([
    'CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;',
    'GRANT USAGE ON SCHEMA auth TO authenticated, anon;',
    'CREATE TABLE auth.users (id uuid PRIMARY KEY);',
    "CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;",
  ].join('\n'));
  const schema = (await readSql('./schema.sql'))
    .replace('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";', '')
    .replaceAll('uuid_generate_v4()', 'gen_random_uuid()');
  await db.exec(schema);
  await db.exec(await readSql('./supabase/migrations/20261210002401_grant_authenticated_user_table_access.sql'));
  await db.exec(await readSql('./supabase/migrations/202612110001_security_hardening.sql'));
  await db.exec(await readSql('./supabase/migrations/202612140001_atomic_savings.sql'));
  await db.query('INSERT INTO auth.users VALUES ($1), ($2)', [owner, other]);
  await db.query("INSERT INTO public.jars(id,user_id,name,target_amount,current_balance) VALUES ($1,$4,'Laptop',25000,30),($2,$4,'Books',1000,0),($3,$5,'Other account',100,20)", [jarA,jarB,jarOther,owner,other]);
  await db.query("INSERT INTO public.transactions(id,user_id,amount,category,type,jar_id,created_at) VALUES ($1,$2,10,'Savings','eodSweep',$3,now()-interval '2 days')", [oldSweep, owner, jarA]);
  const call = async (kind, entries = [], reverseId = null) => (await db.query(
    "SELECT public.save_savings_change($1,$2::jsonb,$3,'Asia/Kolkata') AS result",
    [kind, JSON.stringify(entries), reverseId],
  )).rows[0].result;
  const entry = (jar_id, amount) => ({ id: crypto.randomUUID(), jar_id, amount });
  const balance = async id => Number((await db.query('SELECT current_balance FROM public.jars WHERE id=$1', [id])).rows[0]?.current_balance);
  const count = async () => Number((await db.query('SELECT count(*) FROM public.transactions')).rows[0].count);
  await db.exec('SET ROLE anon');
  await assert.rejects(call('vaultDeposit',[entry(jarA,10)]), /permission denied/);
  await db.exec('RESET ROLE; SET ROLE authenticated');
  await db.query("SELECT set_config('test.uid',$1,false)",[owner]);

  await t.test('deposits with exact decimal amounts and writes one transaction', async () => {
    const row = entry(jarA,20.25);
    const result = await call('vaultDeposit',[row]);
    assert.equal(result.transactions[0].id,row.id);
    assert.equal(await balance(jarA),50.25);
    assert.equal(await count(),2);
  });
  await t.test('duplicate submissions and invalid precision do not change the balance', async () => {
    const row=entry(jarA,1);
    await call('vaultDeposit',[row]);
    await assert.rejects(call('vaultDeposit',[row]), /duplicate key/);
    await assert.rejects(call('vaultDeposit',[entry(jarA,0.001)]), /valid amount/);
    assert.equal(await balance(jarA),51.25);
    assert.equal(await count(),3);
  });
  await t.test('a failed second jar rolls back the first jar and its ledger row', async () => {
    await assert.rejects(call('eodSweep',[entry(jarA,5),entry(jarOther,5)]), /no longer available/);
    assert.equal(await balance(jarA),51.25);
    assert.equal(await count(),3);
  });
  await t.test('commits a sweep to two jars and allows a same-day reversal exactly once', async () => {
    const a=entry(jarA,10.11);
    const b=entry(jarB,7.30);
    const result=await call('eodSweep',[b,a]);
    assert.equal(result.transactions.length,2);
    assert.equal(await balance(jarA),61.36);
    assert.equal(await balance(jarB),7.30);
    const reversed=await call('reverse',[],a.id);
    assert.equal(reversed.removedId,a.id);
    assert.equal(await balance(jarA),51.25);
    assert.equal(await balance(jarB),7.30);
    await assert.rejects(call('reverse',[],a.id), /no longer available/);
    await assert.rejects(call('reverse',[],oldSweep), /today/);
    assert.equal(await count(),4);
  });
});
