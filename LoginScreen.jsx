import { useEffect, useState } from 'react';

/** Premium dark sign-in experience with a desktop-only wallet pointer. */
const GOOGLE_LOGO = `
<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
</svg>`;

function WalletPointer({ position }) {
  if (!position.visible) return null;
  return <div className="wallet-pointer" style={{ transform: `translate3d(${position.x + 14}px,${position.y + 16}px,0)` }} aria-hidden="true">
    <span className="wallet-cash cash-one">₹</span><span className="wallet-cash cash-two">✦</span><span className="wallet-cash cash-three">₹</span>
    <svg viewBox="0 0 48 42" width="43" height="38" fill="none">
      <path d="M5 11.5A5.5 5.5 0 0 1 10.5 6H38a4 4 0 0 1 4 4v25a4 4 0 0 1-4 4H10a5 5 0 0 1-5-5V11.5Z" fill="#8B79F6" stroke="#C5B9FF" strokeWidth="1.5"/>
      <path d="M5.5 13H38a4 4 0 0 1 4 4v3H30a6 6 0 0 0 0 12h12v3" stroke="#E8E3FF" strokeWidth="1.5"/>
      <path d="M30 20h14v12H30a6 6 0 0 1 0-12Z" fill="#5545B5" stroke="#C5B9FF" strokeWidth="1.5"/>
      <circle cx="34" cy="26" r="1.8" fill="#F6D58A"/>
      <path d="M12 6V3.5A2.5 2.5 0 0 1 14.5 1h17A2.5 2.5 0 0 1 34 3.5V6" stroke="#A99BFF" strokeWidth="1.5"/>
    </svg>
  </div>;
}

export default function LoginScreen({ onSignIn, busy, error }) {
  const [position, setPosition] = useState({ x: 0, y: 0, visible: false });
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = event => setPosition({ x: event.clientX, y: event.clientY, visible: true });
    const leave = () => setPosition(p => ({ ...p, visible: false }));
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    return () => { window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); };
  }, []);

  return (
    <main className="login-screen">
      <style>{`
        .login-screen{--ink:#f4f2ff;--muted:#9995ad;--line:rgba(255,255,255,.105);position:relative;isolation:isolate;min-height:100svh;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:34px 22px 42px;box-sizing:border-box;background:#09090f;color:var(--ink);font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
        .login-screen *{box-sizing:border-box}
        .login-screen:before,.login-screen:after{content:"";position:absolute;z-index:-1;pointer-events:none;border-radius:50%;filter:blur(2px)}
        .login-screen:before{width:620px;height:620px;top:-390px;left:calc(50% - 310px);background:radial-gradient(circle,rgba(112,87,235,.2),transparent 68%)}
        .login-screen:after{width:680px;height:500px;bottom:-370px;right:-220px;background:radial-gradient(ellipse,rgba(29,151,116,.12),transparent 68%)}
        .login-shell{width:min(100%,1040px);display:grid;grid-template-columns:1fr 390px;align-items:center;gap:clamp(38px,8vw,110px)}
        .login-story{max-width:570px}
        .login-quote{display:inline-flex;align-items:center;gap:10px;color:#c8bfff;font-size:11px;font-weight:750;letter-spacing:2.1px;text-transform:uppercase;margin-bottom:34px}
        .login-quote:before{content:"";width:25px;height:1px;background:#9b89ff}
        .login-title{font-size:clamp(42px,5.5vw,68px);line-height:1.02;letter-spacing:-3.5px;font-weight:850;margin:0;max-width:590px}
        .login-title span{display:block;background:linear-gradient(100deg,#c9bdff 4%,#8c7bf2 48%,#82d9bd 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
        .login-description{color:#a6a1b5;font-size:16px;line-height:1.75;max-width:430px;margin:22px 0 30px}
        .login-features{display:flex;flex-wrap:wrap;gap:9px}
        .login-feature{border:1px solid rgba(255,255,255,.105);background:rgba(255,255,255,.035);color:#c5c0d4;border-radius:999px;padding:9px 13px;font-size:11px;font-weight:650;letter-spacing:.15px;backdrop-filter:blur(12px)}
        .login-card{position:relative;padding:34px 30px 28px;border:1px solid rgba(255,255,255,.13);border-radius:27px;background:linear-gradient(150deg,rgba(34,32,49,.88),rgba(18,19,28,.94));box-shadow:0 28px 90px rgba(0,0,0,.42),inset 0 1px rgba(255,255,255,.08);backdrop-filter:blur(24px)}
        .login-card:before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(135deg,rgba(172,154,255,.38),transparent 42%,rgba(115,218,185,.18));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}
        .login-mark{width:54px;height:54px;border-radius:17px;display:grid;place-items:center;margin-bottom:24px;background:linear-gradient(145deg,#8f7bfa,#5545b6);box-shadow:0 12px 30px rgba(111,87,227,.3);font-size:27px}
        .login-card h2{font-size:22px;letter-spacing:-.7px;margin:0 0 8px;font-weight:800}
        .login-card-copy{font-size:12px;line-height:1.65;color:#a39eb3;margin:0 0 25px}
        .google-button{width:100%;display:flex;align-items:center;justify-content:center;gap:12px;padding:15px 18px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:#f7f6fb;color:#191725;font-size:14px;font-weight:750;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.18);transition:transform .2s,box-shadow .2s,background .2s}
        .login-privacy{margin-top:12px;color:#d1d4df;font-size:12px;line-height:1.5}
        .login-privacy summary{cursor:pointer;text-underline-offset:3px;text-decoration:underline}
        .login-privacy p{margin:6px 0 0}
        .google-button:focus-visible,.login-privacy summary:focus-visible{outline:2px solid #b7f0d8;outline-offset:4px}
        .google-button:hover{transform:translateY(-2px);box-shadow:0 13px 30px rgba(126,105,245,.22);background:#fff}
        .google-button:active{transform:translateY(0) scale(.99)}
        .login-security{display:flex;gap:8px;align-items:flex-start;color:#88849a;font-size:10px;line-height:1.6;margin:19px 0 0}
        .login-security span{color:#9b8af6}
        .login-divider{height:1px;background:var(--line);margin:24px 0 17px}
        .login-foot{font-size:10px;line-height:1.6;color:#777386;text-align:center;margin:0}
        .wallet-pointer{position:fixed;z-index:9999;left:0;top:0;width:46px;height:42px;pointer-events:none;will-change:transform;transition:opacity .16s;filter:drop-shadow(0 8px 12px rgba(0,0,0,.45))}
        .wallet-cash{position:absolute;top:-5px;left:15px;color:#f2cf7a;font-size:12px;font-weight:900;opacity:0;animation:cashFall 1.65s ease-in infinite}
        .cash-two{left:27px;animation-delay:.55s;color:#b8aaff}.cash-three{left:5px;animation-delay:1.1s}
        @keyframes cashFall{0%{opacity:0;transform:translateY(0) rotate(-12deg) scale(.7)}15%{opacity:1}100%{opacity:0;transform:translateY(39px) rotate(35deg) scale(.45)}}
        @media (pointer:fine) and (prefers-reduced-motion:no-preference){.login-screen,.login-screen button{cursor:none}}
        @media(max-width:760px){.login-screen{padding:42px 20px}.login-shell{grid-template-columns:1fr;gap:30px;max-width:440px}.login-quote{margin-bottom:20px;font-size:9px;letter-spacing:1.6px}.login-title{font-size:clamp(39px,11vw,54px);letter-spacing:-2.4px}.login-description{font-size:14px;margin:15px 0 20px}.login-features{gap:7px}.login-feature{font-size:10px;padding:8px 10px}.login-card{padding:26px 23px 23px;border-radius:23px}.login-mark{width:47px;height:47px;font-size:23px;margin-bottom:18px}}
        @media (prefers-reduced-motion:reduce){.wallet-pointer,.wallet-cash{display:none!important}.google-button{transition:none}}
      `}</style>
      <div className="login-shell">
        <section className="login-story">
          <div className="login-quote">Know where your money flows. Shape where it goes.</div>
          <h1 className="login-title">Make every rupee<span>mean something.</span></h1>
          <p className="login-description">A calmer way to track your spending, build savings and stay close to the goals that matter.</p>
          <div className="login-features">
            {['⚡ Quick expense logging','◈ Savings goals','⌁ Clear insights','↗ Daily savings sweep'].map(f => <span className="login-feature" key={f}>{f}</span>)}
          </div>
        </section>
        <section className="login-card">
          <div className="login-mark">₹</div>
          <h2>Welcome to Money Tracker</h2>
          <p className="login-card-copy">Your money deserves a little more intention. Sign in to pick up where your goals begin.</p>
          <button className="google-button" disabled={busy} onClick={onSignIn}>
            <span dangerouslySetInnerHTML={{ __html: GOOGLE_LOGO }} style={{ display:'flex' }}/>
            {busy ? 'Connecting to Google…' : 'Continue with Google'}
          </button>
          {error && <p role="alert" style={{color:'#ffd2cb',fontSize:13,marginBottom:0}}>{error}</p>}
          <details className="login-privacy">
            <summary>What Money Tracker stores</summary>
            <p>Google is used to sign you in. Money Tracker stores the amounts, entries, and savings goals you add. It does not ask for bank credentials or connect to your bank.</p>
          </details>
          <p className="login-security"><span>◆</span> Your account is protected by database-level Row Level Security. Your financial data stays isolated to your account.</p>
          <div className="login-divider"/>
          <p className="login-foot">Small choices. Steadier progress. Your pace.</p>
        </section>
      </div>
      <WalletPointer position={position}/>
    </main>
  );
}
