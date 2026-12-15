/**
 * MainApp.jsx
 * The complete tracker UI — reads from and writes to the Zustand store
 * (which syncs to Supabase in the background).
 */
import { useState, useMemo, useEffect, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, PieChart, Pie, ResponsiveContainer } from 'recharts';
import { useStore } from './useStore.js';
import { calculateDailyBudget } from './dailyBudget.js';
import { buildPeriodAnalytics } from './analytics.js';

/* ── THEME ─────────────────────────────────────────────────── */
const makeT = dark => ({
  /* A restrained palette: warm porcelain for light mode, ink and graphite for dark. */
  violet: dark ? '#A99AF4' : '#6656C8',
  mint: dark ? '#72D8B5' : '#328B70',
  coral: dark ? '#F08D96' : '#C85F6B',
  amber: dark ? '#E8C17A' : '#A97832',
  violetA: dark ? 'rgba(169,154,244,.14)' : 'rgba(102,86,200,.09)',
  mintA: dark ? 'rgba(114,216,181,.13)' : 'rgba(50,139,112,.10)',
  coralA: dark ? 'rgba(240,141,150,.13)' : 'rgba(200,95,107,.09)',
  amberA: dark ? 'rgba(232,193,122,.14)' : 'rgba(169,120,50,.10)',
  bg: dark ? '#111318' : '#F3F6F3',
  card: dark ? '#1B1E24' : '#FFFFFF',
  text: dark ? '#F0F2F0' : '#202A25',
  muted: dark ? '#9AA39D' : '#78847D',
  slate: dark ? '#252A30' : '#E9F0EB',
  bdr: dark ? 'rgba(238,245,239,.09)' : 'rgba(39,76,55,.11)',
  inBg: dark ? '#252A30' : '#EDF2EE',
});

/* ── CATEGORIES ─────────────────────────────────────────────── */
const CAT = {
  Food:    {c:'#FF6584',a:'rgba(255,101,132,.10)',e:'🍱'},
  Transit: {c:'#6C5CE7',a:'rgba(108,92,231,.10)', e:'🚇'},
  Study:   {c:'#00B894',a:'rgba(0,184,148,.10)',  e:'📚'},
  Fun:     {c:'#FDCB6E',a:'rgba(253,203,110,.10)',e:'🎮'},
  Bills:   {c:'#A29BFE',a:'rgba(162,155,254,.10)',e:'💳'},
  Income:  {c:'#55EFC4',a:'rgba(85,239,196,.10)', e:'💵'},
  Savings: {c:'#00F0A8',a:'rgba(0,240,168,.10)',e:'🏦'},
  Other:   {c:'#B2BEC3',a:'rgba(178,190,195,.10)',e:'📦'},
};
const C6 = ['#FF6584','#6C5CE7','#00B894','#FDCB6E','#A29BFE','#B2BEC3'];
const CURRENCIES = [
  {label:'INR ₹',sym:'₹'},{label:'USD $',sym:'$'},
  {label:'AED د.إ',sym:'د.إ'},{label:'EUR €',sym:'€'},{label:'GBP £',sym:'£'},
];
const JAR_COLORS = ['#6C5CE7','#00F0A8','#FF6584','#FDCB6E','#A29BFE','#00B894','#F06292'];
const JAR_ICONS  = ['💻','✈️','🛡️','🎓','🏠','🎵','🎮','📱','🏋️','🌏','💍','🎨','🚗','📷'];
const KW = {
  chai:'Food',tea:'Food',coffee:'Food',juice:'Food',canteen:'Food',
  lunch:'Food',dinner:'Food',breakfast:'Food',snack:'Food',vada:'Food',
  pizza:'Food',burger:'Food',maggi:'Food',samosa:'Food',dosa:'Food',biryani:'Food',
  metro:'Transit',bus:'Transit',auto:'Transit',cab:'Transit',
  uber:'Transit',ola:'Transit',train:'Transit',rickshaw:'Transit',
  book:'Study',xerox:'Study',print:'Study',pen:'Study',pencil:'Study',
  lab:'Study',stationery:'Study',notes:'Study',notebook:'Study',
  movie:'Fun',game:'Fun',outing:'Fun',cafe:'Fun',party:'Fun',trip:'Fun',
  recharge:'Bills',wifi:'Bills',bill:'Bills',rent:'Bills',hostel:'Bills',mobile:'Bills',
};
const BADGES_META = [
  {id:'b1',name:'First Log',e:'📝',goal:1,criteria:'Log your first expense'},
  {id:'b2',name:'Weekend Warrior',e:'🏆',goal:3,criteria:'Stay under 50% of your daily limit for 3 days'},
  {id:'b3',name:'Jar Starter',e:'🫙',goal:1,criteria:'Create your first savings jar'},
  {id:'b4',name:'Zero-Spend Hero',e:'⚡',goal:1,criteria:'Have a full day with no expenses'},
  {id:'b5',name:'Sweep Champ',e:'💸',goal:5,criteria:'Complete 5 EOD sweeps'},
  {id:'b6',name:'Streak Master',e:'🔥',goal:7,criteria:'Maintain a 7-day saving streak'},
  {id:'b7',name:'Getting Started',e:'🌱',goal:10,criteria:'Record 10 expenses'},
  {id:'b8',name:'Money Tracker',e:'📒',goal:50,criteria:'Record 50 expenses'},
  {id:'b9',name:'First ₹500',e:'🪙',goal:500,criteria:'Save ₹500 across your jars'},
  {id:'b10',name:'Big Saver',e:'💎',goal:5000,criteria:'Save ₹5,000 across your jars'},
  {id:'b11',name:'Category Explorer',e:'🧭',goal:4,criteria:'Spend in 4 different categories'},
  {id:'b12',name:'Jar Collector',e:'🏦',goal:3,criteria:'Create 3 savings jars'},
  {id:'b13',name:'Goal Getter',e:'🎯',goal:1,criteria:'Reach a savings jar target'},
  {id:'b14',name:'Sweep Pro',e:'🌊',goal:10,criteria:'Complete 10 EOD sweeps'},
  {id:'b15',name:'Month of Focus',e:'🗓️',goal:30,criteria:'Maintain a 30-day saving streak'},
  {id:'b16',name:'Century Club',e:'💯',goal:100,criteria:'Record 100 expenses'},
  {id:'b17',name:'First Deposit',e:'🏧',goal:1,criteria:'Make your first deposit into a jar'},
  {id:'b18',name:'Budget Planner',e:'📊',goal:1,criteria:'Set a monthly budget and log an expense'},
];

/* ── HELPERS ────────────────────────────────────────────────── */
const isToday  = iso => new Date(iso).toDateString() === new Date().toDateString();
const validDate = value => { const d=new Date(value); return Number.isNaN(d.getTime())?null:d; };
const dayOf    = iso => validDate(iso)?.toDateString() || '';
const dateKey  = value => { const d=validDate(value); return d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:''; };
const hm       = iso => new Date(iso).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true});
const f        = (n,s) => s + Math.round(n).toLocaleString('en-IN');
const safeNum  = s => { const v=parseFloat(String(s).replace(/[^0-9.]/g,'')); return isFinite(v)&&v>0?Math.round(v*100)/100:null; };
const dayLabel = iso => {
  const d=new Date(iso),now=new Date();
  if(d.toDateString()===now.toDateString()) return 'Today';
  const y=new Date(now); y.setDate(y.getDate()-1);
  if(d.toDateString()===y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN',{day:'numeric',month:'short'});
};

/* ── CSS ────────────────────────────────────────────────────── */
const CSS = `
  @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
  @keyframes slideUp{from{transform:translateY(100%);opacity:0}to{transform:translateY(0);opacity:1}}
  @keyframes popIn{0%{transform:scale(.84);opacity:0}68%{transform:scale(1.04)}100%{transform:scale(1);opacity:1}}
  @keyframes toastIn{from{transform:translateX(-50%) translateY(-16px);opacity:0}to{transform:translateX(-50%) translateY(0);opacity:1}}
  @keyframes emojiBounce{0%{transform:scale(1)}40%{transform:scale(1.5)}70%{transform:scale(.9)}100%{transform:scale(1)}}
  @keyframes confettiFall{0%{transform:translateY(0) rotate(0deg);opacity:1}100%{transform:translateY(110vh) rotate(720deg);opacity:0}}
  @keyframes celebIn{0%{transform:scale(.5);opacity:0}60%{transform:scale(1.15)}100%{transform:scale(1);opacity:1}}
  @keyframes slideReveal{from{max-height:0;opacity:0}to{max-height:80px;opacity:1}}
  input[type=number]::-webkit-outer-spin-button,
  input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none}
  ::-webkit-scrollbar{display:none}
  /* Shared visual system: restrained sizing and consistent component rhythm. */
  .app-shell{font-family:inherit;font-optical-sizing:auto;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;font-kerning:normal}
  .today-brief{margin:-5px -3px 14px;padding:clamp(18px,4vw,30px);border-radius:21px;background:radial-gradient(ellipse at 100% 0%,#325454 0%,transparent 65%),#142a2e;color:#f3faf7;overflow:hidden}
  .today-brief-top,.today-details{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}
  .today-eyebrow{margin:0 0 7px;color:#b6d5c7;font-size:10px;letter-spacing:.12em;font-weight:750}
  .today-brief h1{font-size:clamp(16px,3.5vw,22px);line-height:1.2;margin:0;font-weight:650}
  .today-percent{padding:6px 9px;background:#214a42;color:#d5f5e5;border-radius:30px;font-size:11px;white-space:nowrap}
  .today-amount{font-size:clamp(34px,8vw,62px);font-weight:800;line-height:1.12;margin:12px 0 14px;letter-spacing:-.06em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  .today-meter{height:7px;background:#365356;border-radius:10px;overflow:hidden}
  .today-meter span{display:block;height:100%;border-radius:inherit;background:#a6e5c9}
  .today-details{margin:9px 0 16px;color:#d2e4e0;font-size:12px}
  .today-action{display:flex;gap:9px;justify-content:center;align-items:center;width:100%;min-height:44px;border:0;border-radius:12px;background:#b9f3d7;color:#153a30;cursor:pointer;font-size:14px;font-weight:800}
  @media(max-width:480px){.today-brief{margin-left:-6px;margin-right:-6px}.analytics-page{padding-left:15px!important;padding-right:15px!important}.analytics-page button[aria-pressed]{min-height:44px}}
  .today-action:focus-visible{outline:2px solid white;outline-offset:3px}
  .app-shell button{box-sizing:border-box;font-family:inherit;line-height:1.2;letter-spacing:inherit}
  .app-shell input,.app-shell select,.app-shell textarea{box-sizing:border-box;font-family:inherit;min-width:0}
  .app-shell svg{flex-shrink:0}
  .ui-card{border:1px solid var(--ui-border)!important;border-radius:var(--ui-radius-card)!important;box-shadow:var(--ui-shadow-card)}
  .ui-control{min-height:var(--ui-control-height);border-radius:var(--ui-radius-control)}
  .ui-muted-label{font-size:var(--ui-text-xs);font-weight:650;letter-spacing:.025em}
  .ui-stat-icon{font-size:20px!important;line-height:1;display:block;margin-bottom:7px}
  .ui-stat-value{font-size:15px;font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums}
  .ui-stat-label{font-size:11px;line-height:1.3;font-weight:600}
  .ui-transaction-icon{width:42px!important;height:42px!important;border-radius:13px!important;font-size:18px!important}
  .ui-nav-icon svg{width:18px;height:18px}
  .mobile-nav .ui-nav-icon svg{width:21px;height:21px;stroke-width:2.1}
  .mobile-nav button:focus-visible{outline-offset:-3px}
  @media(max-width:380px){
    .ui-stat-label{font-size:10px}
    .ui-transaction-icon{width:38px!important;height:38px!important}
  }
  button{font-family:inherit;-webkit-tap-highlight-color:transparent;transition:transform .18s ease,box-shadow .2s ease,border-color .2s ease,background-color .2s ease}
  button:active{transform:scale(.985)}
  button:focus-visible,input:focus-visible{outline:2px solid var(--app-accent, #8172D8);outline-offset:3px}
  .app-shell{width:100%;max-width:430px;min-height:100dvh;position:relative;background:var(--app-bg);isolation:isolate}
  .app-content{min-width:0;padding-bottom:90px;overflow-x:hidden;position:relative}
  .app-page{width:100%;box-sizing:border-box;animation:pageEnter .28s ease both}
  @keyframes pageEnter{from{opacity:.72;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
  .desktop-nav{display:none}
  .home-dashboard-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;padding-bottom:28px}
  .home-hero{min-width:0;border-radius:0 0 28px 28px}
  .home-quicklog{min-width:0}
  .home-recent{min-width:0}
  @media (min-width:900px){
    .home-dashboard-grid{grid-template-columns:minmax(0,1.55fr) minmax(300px,.85fr);gap:22px 26px;padding:24px 26px 36px;align-items:start}
    .home-hero{grid-column:1;grid-row:1 / span 2;border-radius:28px;padding:28px 26px 26px!important;background:radial-gradient(ellipse at 10% 0%,rgba(120,102,220,.16),transparent 48%),radial-gradient(ellipse at 95% 8%,rgba(65,170,130,.12),transparent 42%)!important;border:1px solid var(--app-accent, #8172D8)22}
    .home-quicklog{grid-column:2;grid-row:1;margin:0!important;padding:22px!important;align-self:stretch}
    .home-quicklog>div:last-child{grid-template-columns:repeat(2,minmax(0,1fr))!important}
    .home-recent{grid-column:1 / -1;grid-row:3;padding:22px 24px!important;border:1px solid var(--app-accent, #8172D8)1A;border-radius:24px;background:var(--app-surface, transparent)}
  }
  .home-financial-hero{position:relative;isolation:isolate;overflow:hidden}
  .home-financial-hero:after{content:"";position:absolute;z-index:-1;right:-110px;top:-145px;width:310px;height:310px;border-radius:50%;background:radial-gradient(circle,rgba(139,119,246,.15),transparent 68%);pointer-events:none}
  .profile-identity-card{position:relative;overflow:hidden;isolation:isolate;background:radial-gradient(ellipse at 8% 0%,rgba(139,119,246,.25),transparent 48%),radial-gradient(ellipse at 95% 100%,rgba(72,190,145,.13),transparent 45%),linear-gradient(145deg,#171923,#10131A)!important;border:1px solid rgba(180,169,255,.22);box-shadow:0 22px 55px rgba(12,15,25,.16)}
  .profile-identity-card:after{content:"";position:absolute;z-index:-1;right:-65px;bottom:-125px;width:260px;height:260px;border:1px solid rgba(180,169,255,.12);border-radius:50%;box-shadow:0 0 0 22px rgba(180,169,255,.025),0 0 0 46px rgba(180,169,255,.02)}
  .profile-stat-grid>div{min-width:0}
  @media (hover:hover) and (pointer:fine){.home-quicklog:hover,.home-recent:hover{box-shadow:0 20px 52px rgba(14,20,32,.075)!important}}
  .savings-page-kicker{font-size:9px;font-weight:850;letter-spacing:2.1px;color:var(--app-accent,#8b79f6);margin-bottom:7px}
  .signature-jar-card{position:relative;overflow:hidden;isolation:isolate;transition:transform .22s ease,box-shadow .22s ease,border-color .22s ease}
  .signature-jar-card:before{content:"";position:absolute;z-index:-1;pointer-events:none;width:190px;height:190px;right:-105px;top:-112px;border-radius:50%;background:radial-gradient(circle,rgba(137,119,242,.12),transparent 70%)}
  .signature-jar-icon{flex:none;transition:transform .25s ease}
  .signature-jar-card:focus-within .signature-jar-icon{transform:translateY(-2px) rotate(-2deg)}
  @media (hover:hover) and (pointer:fine){.signature-jar-card:hover{transform:translateY(-3px);box-shadow:0 18px 42px rgba(20,24,38,.09)!important}.signature-jar-card:hover .signature-jar-icon{transform:translateY(-2px) rotate(-3deg)}}
  .chart-empty{line-height:1.65}
  @media (hover:hover) and (pointer:fine){button:not(:disabled):hover{filter:brightness(1.025)}}
  @media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}}
  @media (min-width:900px){.app-shell{max-width:1600px;margin:0 auto;display:flex;align-items:stretch}.desktop-nav{display:flex;flex-direction:column;position:fixed;top:0;bottom:0;width:248px;z-index:80;backdrop-filter:blur(22px)}.app-content{margin-left:248px;width:calc(100% - 248px);padding:0 34px 44px;overflow:visible}.app-page{max-width:1240px;margin:0 auto;min-height:100dvh;padding-left:30px!important;padding-right:30px!important}.mobile-nav{display:none!important}.app-fab{position:fixed!important;left:auto!important;right:34px!important;bottom:30px!important;transform:none!important}}
  @media (min-width:600px) and (max-width:899px){.app-shell{max-width:760px;margin:0 auto}.app-page{padding-left:26px!important;padding-right:26px!important}}
  @media (max-width:380px){.app-page{padding-left:14px!important;padding-right:14px!important}}
  .transaction-item{min-width:0}
  .transaction-item [role="button"]{min-width:0;user-select:none}
  .transaction-item [role="button"]:focus-visible{outline:2px solid var(--app-accent,#8172D8);outline-offset:3px}
  .transaction-item [role="button"]:active{transform:scale(.995)}
  .mobile-nav{padding-bottom:max(12px,env(safe-area-inset-bottom))!important}
  .app-content{padding-bottom:calc(88px + env(safe-area-inset-bottom))}
  .app-page{scroll-margin-top:18px}
  @media (max-width:480px){.signature-jar-card{padding:18px!important;border-radius:22px!important}.home-quicklog{border-radius:22px!important}.home-quicklog button{min-height:76px}.home-recent{padding:18px 14px!important}.transaction-item [role="button"]{gap:10px;padding:11px 10px!important}.transaction-item [role="button"]>div:first-child{width:40px!important;height:40px!important}}
  @media (min-width:900px){.app-content{padding-left:34px;padding-right:34px}.app-page{padding-top:34px!important}.transaction-item [role="button"]:hover{transform:translateY(-1px)}}
  @media (prefers-reduced-motion:reduce){.transaction-item [role="button"]{transition:none!important}}
  .chart-empty{min-height:190px;display:flex;align-items:center;justify-content:center;text-align:center;color:var(--chart-muted);font-size:13px;padding:20px;box-sizing:border-box}
  @media (max-width:480px){
    .home-hero{padding:26px 16px 0!important}
    .home-quicklog{padding:18px 15px 16px!important;margin-bottom:14px!important}
    .home-quicklog button{min-height:0!important}
    .home-quicklog .quick-log-tile{min-height:72px!important;padding:9px 4px!important;border-radius:15px!important;gap:3px!important}
    .home-quicklog .quick-log-icon{font-size:19px!important}
    .home-quicklog>div:last-child{gap:7px!important}
    .mobile-nav{padding:7px 0 max(10px,env(safe-area-inset-bottom))!important}
    .mobile-nav button{min-height:44px!important;padding:5px 0!important}
    .mobile-nav button span:first-child{font-size:19px!important}
    .app-fab{width:50px!important;height:50px!important;font-size:22px!important;right:15px!important;bottom:calc(76px + env(safe-area-inset-bottom))!important}
    .app-content{padding-bottom:calc(82px + env(safe-area-inset-bottom))!important}
    .app-page{overflow-wrap:anywhere}
  }
  @media (max-width:390px){
    .home-quicklog>div:last-child{grid-template-columns:repeat(3,minmax(0,1fr))!important}
    .home-quicklog .quick-log-tile{min-height:68px!important}
    .home-quicklog .quick-log-icon{font-size:18px!important}
    .home-recent{padding-left:12px!important;padding-right:12px!important}
    .mobile-nav button span:last-child{font-size:10px!important}
    .app-fab{width:46px!important;height:46px!important;font-size:20px!important}
  }
  @media (max-width:350px){
    .home-quicklog{padding-left:12px!important;padding-right:12px!important}
    .home-quicklog>div:last-child{gap:6px!important}
    .home-quicklog .quick-log-tile{padding:8px 3px!important}
    .app-page{padding-left:12px!important;padding-right:12px!important}
  }

`;
const CC = ['#6C5CE7','#00F0A8','#FF6584','#FDCB6E','#A29BFE','#55EFC4','#fd79a8'];

/* ── CONFETTI ───────────────────────────────────────────────── */
function Confetti({milestone,onDone}){
  const pieces=useMemo(()=>Array.from({length:55},(_,i)=>({
    id:i,x:5+Math.random()*90,color:CC[i%7],delay:Math.random()*.6,
    size:5+Math.random()*9,shape:i%3===0?'square':'circle',
  })),[]);
  useEffect(()=>{const t=setTimeout(onDone,2800);return()=>clearTimeout(t);},[]);
  return <div style={{position:'fixed',inset:0,zIndex:500,pointerEvents:'none',overflow:'hidden'}}>
    {pieces.map(p=><div key={p.id} style={{position:'absolute',left:`${p.x}%`,top:-20,width:p.size,height:p.size,borderRadius:p.shape==='circle'?'50%':3,background:p.color,animation:`confettiFall ${1.5+Math.random()}s ${p.delay}s ease-in forwards`}}/>)}
    <div style={{position:'absolute',top:'30%',left:'50%',transform:'translateX(-50%)',textAlign:'center',animation:'celebIn .5s cubic-bezier(.34,1.56,.64,1)'}}>
      <div style={{fontSize:60,marginBottom:8}}>🎉</div>
      <div style={{fontSize:22,fontWeight:900,color:'#fff',textShadow:'0 2px 12px rgba(0,0,0,.4)',whiteSpace:'nowrap'}}>{milestone}% Goal Reached!</div>
    </div>
  </div>;
}

/* ── SMALL COMPONENTS ───────────────────────────────────────── */
function Toast({msg,T,onDone}){useEffect(()=>{const t=setTimeout(onDone,2800);return()=>clearTimeout(t);},[]);return <div style={{position:'fixed',top:24,left:'50%',transform:'translateX(-50%)',background:T.text,color:T.card,borderRadius:24,padding:'11px 22px',fontSize:13,fontWeight:600,zIndex:9999,maxWidth:'90vw',whiteSpace:'nowrap',boxShadow:'0 8px 32px rgba(0,0,0,.25)',animation:'toastIn .32s cubic-bezier(.34,1.56,.64,1)'}}>{msg}</div>;}
function Pill({label,value,color,T,onClick}){return <div onClick={onClick} style={{flex:1,background:color+'14',borderRadius:14,padding:'9px 6px',textAlign:'center',cursor:onClick?'pointer':'default'}}><div style={{fontSize:14,fontWeight:800,color}}>{value}</div><div style={{fontSize:9,fontWeight:600,color:T.muted,letterSpacing:'.5px',marginTop:1}}>{label.toUpperCase()}</div></div>;}
function StatCard({emoji,label,value,color,T}){return <div className="ui-card" style={{flex:1,background:T.card,padding:'14px 8px',textAlign:'center'}}><div className="ui-stat-icon">{emoji}</div><div className="ui-stat-value" style={{color}}>{value}</div><div className="ui-stat-label" style={{color:T.muted,marginTop:3}}>{label}</div></div>;}
function BSOverlay({children,onClose}){return <div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'flex-end',justifyContent:'center'}} onClick={e=>e.target===e.currentTarget&&onClose()}>{children}</div>;}
function COverlay({children,onClose}){return <div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'center',justifyContent:'center',padding:20}} onClick={e=>e.target===e.currentTarget&&onClose()}>{children}</div>;}
function MHead({title,onClose,T}){return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'20px 20px 16px'}}><span style={{fontSize:18,fontWeight:800,color:T.text}}>{title}</span><button onClick={onClose} style={{background:'none',border:'none',fontSize:22,cursor:'pointer',color:T.muted}}>✕</button></div>;}

/* ── BOTTOM NAV ─────────────────────────────────────────────── */
function NavIcon({name}){
  const common={width:19,height:19,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true};
  const paths={
    home:<><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/></>,
    jars:<><path d="M8 3h8"/><path d="M9 3v3l-2 2v11a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8l-2-2V3"/><path d="M7 11h10"/><path d="M10 15h4"/></>,
    analytics:<><path d="M4 19V5"/><path d="M4 19h17"/><path d="m7 15 4-4 3 2 5-6"/><path d="M16 7h3v3"/></>,
    profile:<><circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/></>
  };
  return <svg {...common}>{paths[name]||paths.home}</svg>;
}

function BottomNav({tab,setTab,T}){
  const items=[{id:'home',icon:'home',l:'Home'},{id:'jars',icon:'jars',l:'Jars'},{id:'analytics',icon:'analytics',l:'Analytics'},{id:'profile',icon:'profile',l:'Profile'}];
  return <div className="mobile-nav" style={{position:'fixed',bottom:0,left:'50%',transform:'translateX(-50%)',width:'100%',maxWidth:430,background:T.card+'F5',borderTop:`1px solid ${T.bdr}`,display:'flex',padding:'8px 0 20px',zIndex:100,backdropFilter:'blur(16px)'}}>
    {items.map(it=>{
      const active = tab === it.id;
      return <button key={it.id} type="button" onClick={()=>setTab(it.id)} aria-current={active?"page":undefined} style={{flex:1,minHeight:44,display:'flex',flexDirection:'column',alignItems:'center',gap:2,background:'none',color:active?T.violet:T.text,border:'none',cursor:'pointer',padding:'4px 0'}}>
        <span className="ui-nav-icon" style={{display:'grid',placeItems:'center',width:34,height:24,borderRadius:8,background:active?T.violetA:'transparent'}}><NavIcon name={it.icon}/></span>
        <span style={{fontSize:10,fontWeight:active?800:650}}>{it.l}</span>
      </button>;
    })}
  </div>;
}

function DesktopNav({tab,setTab,T}){
  const items=[{id:'home',icon:'home',l:'Overview'},{id:'jars',icon:'jars',l:'Savings goals'},{id:'analytics',icon:'analytics',l:'Insights'},{id:'profile',icon:'profile',l:'Profile'}];
  return <aside className="desktop-nav" style={{background:T.card,borderRight:`1px solid ${T.bdr}`,boxShadow:'8px 0 36px rgba(20,35,27,.025)'}}>
    <div style={{padding:'30px 25px 34px',display:'flex',alignItems:'center',gap:12}}>
      <div style={{width:38,height:38,borderRadius:13,display:'grid',placeItems:'center',background:T.violetA,color:T.violet,fontSize:20,fontWeight:800}}>M</div>
      <div><div style={{fontSize:16,fontWeight:850,letterSpacing:'-.5px',color:T.text}}>Money Tracker</div><div style={{fontSize:10,fontWeight:650,letterSpacing:1.5,color:T.muted,marginTop:3}}>MONEY, IN FOCUS</div></div>
    </div>
    <div style={{padding:'0 15px',display:'grid',gap:6}}>
      <div style={{padding:'0 12px 10px',fontSize:9,fontWeight:800,letterSpacing:1.8,color:T.muted}}>WORKSPACE</div>
      {items.map(item=><button key={item.id} onClick={()=>setTab(item.id)} aria-current={tab===item.id?"page":undefined} style={{display:'flex',alignItems:'center',gap:13,padding:'13px 14px',border:0,borderRadius:12,textAlign:'left',background:tab===item.id?T.violetA:'transparent',color:tab===item.id?T.violet:T.muted,fontSize:13,fontWeight:tab===item.id?800:650,cursor:'pointer',letterSpacing:'.1px',boxShadow:tab===item.id?'inset 2px 0 0 '+T.violet:'none'}}>
        <span className="ui-nav-icon" style={{width:22,display:"grid",placeItems:"center"}}><NavIcon name={item.icon}/></span>{item.l}
      </button>)}
    </div>
    <div style={{marginTop:'auto',padding:'18px 22px 24px'}}>
      <div style={{borderTop:`1px solid ${T.bdr}`,paddingTop:17,fontSize:10,color:T.muted,lineHeight:1.8}}>A clearer relationship with money.<br/><span style={{color:T.violet,fontWeight:750}}>Your progress, at a glance.</span></div>
    </div>
  </aside>;
}

/* ── TXN ROW ────────────────────────────────────────────────── */
function TxnRow({t,onDelete,sym,T}){
  const [show,setShow]=useState(false);
  const cfg=CAT[t.category||t.cat]||CAT.Other;
  const canDelete = t.type === 'expense' || t.type === 'income';
  const toggle=()=>setShow(s=>!s);
  return <div className="transaction-item ui-card" style={{marginBottom:8}}>
    <div role="button" tabIndex={0} aria-expanded={show} aria-label={`${t.label}, ${t.category||t.cat}, ${t.type==='expense'?'expense':t.type==='income'?'income':'savings transfer'} of ${sym}${t.amount||t.amt}. Toggle transaction actions.`} onClick={toggle} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}}} style={{display:'flex',alignItems:'center',gap:12,padding:'13px 14px',background:T.card,borderRadius:18,border:`1px solid ${show?T.coral+'55':T.bdr}`,cursor:'pointer',transition:'border .2s,background .2s,transform .2s',outlineOffset:3}}>
      <div className="ui-transaction-icon" style={{background:cfg.a,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>{cfg.e}</div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:14,fontWeight:700,color:T.text,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{t.label}</div>
        <div style={{fontSize:11,color:T.muted,marginTop:3}}>{t.category||t.cat} · {hm(t.created_at||t.ts)}</div>
      </div>
      <div style={{fontSize:14,fontWeight:850,flexShrink:0,color:t.type==='expense'?T.coral:T.mint,fontVariantNumeric:'tabular-nums'}}>{t.type==='expense'?'-':'+'}{sym}{t.amount||t.amt}</div>
      <div aria-hidden="true" style={{fontSize:12,color:T.muted,marginLeft:1,transform:show?'rotate(180deg)':'none',transition:'transform .2s'}}>⌄</div>
    </div>
    {show&&<div style={{animation:'slideReveal .2s ease',overflow:'hidden'}}>
      {canDelete ? <button onClick={()=>onDelete(t.id)} style={{width:'100%',padding:'10px 14px',marginTop:6,background:T.coralA,border:`1px solid ${T.coral}33`,borderRadius:13,fontSize:12,fontWeight:750,color:T.coral,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:6}}>
        <span aria-hidden="true">⌫</span> Delete transaction
      </button> : <p style={{fontSize:12,color:T.muted,margin:'8px 14px 12px'}}>{t.type==='eodSweep'?'Undo today’s sweeps from Jars.':'Savings deposits stay linked to their jars.'}</p>}
    </div>}
  </div>;
}

/* ── MODAL: QUICK LOG EDIT ──────────────────────────────────── */
function QLEditModal({item,onSave,onDelete,onClose,T}){
  const isNew=!item.id;
  const [label,setLabel]=useState(item.label||'');const [amt,setAmt]=useState(String(item.amount||item.amt||30));
  const [cat,setCat]=useState(item.category||item.cat||'Food');const [em,setEm]=useState(item.emoji||item.e||'⭐');
  const cats=['Food','Transit','Study','Fun','Bills','Other'];
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 36px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title={isNew?'Add Quick Log':'Edit Quick Log'} onClose={onClose} T={T}/>
    <div style={{padding:'0 20px',display:'flex',flexDirection:'column',gap:12}}>
      <div style={{display:'flex',gap:10}}>
        <div><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>ICON</div>
          <input value={em} onChange={e=>setEm(e.target.value)} maxLength={2} style={{width:56,padding:'12px 6px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:22,textAlign:'center',outline:'none',color:T.text,boxSizing:'border-box'}}/></div>
        <div style={{flex:1}}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>LABEL</div>
          <input value={label} onChange={e=>setLabel(e.target.value)} placeholder="e.g. Chai, Bus…" style={{width:'100%',padding:'12px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>
      </div>
      <div><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>DEFAULT AMOUNT</div>
        <input type="number" value={amt} onChange={e=>setAmt(e.target.value)} style={{width:'100%',padding:'12px 14px',background:T.inBg,border:`1.5px solid ${T.violet}33`,borderRadius:14,fontSize:20,fontWeight:800,color:T.violet,outline:'none',boxSizing:'border-box'}}/></div>
      <div><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:8}}>CATEGORY</div>
        <div style={{display:'flex',flexWrap:'wrap',gap:7}}>{cats.map(c=><button key={c} onClick={()=>setCat(c)} style={{padding:'7px 14px',background:cat===c?CAT[c].c:CAT[c].a,color:cat===c?'#fff':CAT[c].c,border:'none',borderRadius:20,fontSize:12,fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',gap:4}}>{CAT[c].e} {c}</button>)}</div></div>
      <button onClick={()=>onSave({...item,id:item.id||null,label:label||'Item',amount:parseFloat(amt)||30,category:cat,emoji:em||'⭐'})} style={{padding:'14px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer'}}>{isNew?'Add Shortcut':'Save Changes'}</button>
      {!isNew&&<button onClick={()=>onDelete(item.id)} style={{padding:'12px',background:'none',border:`1px solid ${T.coral}44`,borderRadius:18,fontSize:14,fontWeight:600,color:T.coral,cursor:'pointer'}}>Delete Shortcut</button>}
    </div>
  </div></BSOverlay>;
}

/* ── MODAL: CREATE JAR ──────────────────────────────────────── */
function CreateJarModal({onClose,onCreate,T}){
  const [name,setName]=useState('');const [icon,setIcon]=useState('🏦');
  const [color,setColor]=useState('#6C5CE7');const [target,setTarget]=useState('');const [date,setDate]=useState('2027-12-31');
  const ok=name.trim()&&parseFloat(target)>0;
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',maxHeight:'92vh',overflowY:'auto',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="Create New Jar" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px 36px',display:'flex',flexDirection:'column',gap:14}}>
      <div style={{display:'flex',alignItems:'center',gap:12,padding:14,background:color+'14',borderRadius:20,border:`1.5px solid ${color}33`}}>
        <div style={{width:52,height:52,borderRadius:17,background:color+'22',border:`2px solid ${color}44`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:26}}>{icon}</div>
        <div><div style={{fontSize:16,fontWeight:800,color:T.text}}>{name||'Jar Name'}</div><div style={{fontSize:12,color:T.muted}}>Goal: {target?'₹'+target:'₹0'}</div></div>
      </div>
      {[{lbl:'JAR NAME',val:name,set:setName,ph:'e.g. Goa Trip, New Phone…',type:'text'},{lbl:'TARGET AMOUNT (₹)',val:target,set:setTarget,ph:'e.g. 5000',type:'number'}].map(r=><div key={r.lbl}>
        <div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>{r.lbl}</div>
        <input type={r.type} placeholder={r.ph} value={r.val} onChange={e=>r.set(e.target.value)} style={{width:'100%',padding:'12px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/>
      </div>)}
      <div><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>TARGET DATE</div>
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{width:'100%',padding:'12px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:14,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>
      <div><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:8}}>ICON</div>
        <div style={{display:'flex',flexWrap:'wrap',gap:8}}>{JAR_ICONS.map(ic=><button key={ic} onClick={()=>setIcon(ic)} style={{width:42,height:42,borderRadius:13,fontSize:20,cursor:'pointer',background:icon===ic?color+'22':T.inBg,border:`2px solid ${icon===ic?color:T.bdr}`}}>{ic}</button>)}</div></div>
      <div><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:8}}>COLOR</div>
        <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>{JAR_COLORS.map(c=><button key={c} onClick={()=>setColor(c)} style={{width:36,height:36,borderRadius:'50%',background:c,border:'none',cursor:'pointer',boxShadow:color===c?`0 0 0 2px ${T.card}, 0 0 0 4px ${c}`:undefined}}/>)}</div></div>
      <button disabled={!ok} onClick={()=>{onCreate({name:name.trim(),icon,color,target_amount:parseFloat(target),current_balance:0,target_date:date,position:0});onClose();}} style={{padding:'15px',background:ok?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#ccc',border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:ok?'#fff':'#999',cursor:ok?'pointer':'not-allowed'}}>✨ Create Jar</button>
    </div>
  </div></BSOverlay>;
}

/* ── MODAL: TRANSACTION ─────────────────────────────────────── */
function TxnModal({onClose,onAdd,T,sym,initCat,initAmt,initLbl}){
  const [amt,setAmt]=useState(initAmt||'');const [cat,setCat]=useState(initCat||'Food');
  const [lbl,setLbl]=useState(initLbl||'');const [splitN,setSplitN]=useState(1);const [showSplit,setShowSplit]=useState(false);
  const val=safeNum(amt);const splitVal=val&&splitN>1?Math.ceil(val/splitN*100)/100:val;
  const keys=['1','2','3','4','5','6','7','8','9','AC','0','⌫'];
  const cats=['Food','Transit','Study','Fun','Bills','Income','Other'];
  const tap=k=>{if(k==='⌫')setAmt(a=>a.slice(0,-1));else if(k==='AC')setAmt('');else if(k==='.'&&amt.includes('.'))return;else setAmt(a=>a+k);};
  const handleLbl=e=>{setLbl(e.target.value);const kw=Object.keys(KW).find(k=>e.target.value.toLowerCase().includes(k));if(kw)setCat(KW[kw]);};
  const submit=()=>{
    const finalAmt=splitN>1?splitVal:val;if(!finalAmt||finalAmt<=0)return;
    const saved = cat==='Income'
      ? onAdd({amount:finalAmt,category:'Income',label:lbl||'Income',type:'income'})
      : onAdd({amount:finalAmt,category:cat,label:lbl||cat+(splitN>1?` (1/${splitN})`:''),type:'expense'});
    if(saved!==false)onClose();
  };
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 32px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <div style={{display:'flex',justifyContent:'space-between',padding:'20px 20px 14px',alignItems:'center'}}>
      <span style={{fontSize:18,fontWeight:800,color:T.text}}>Add Transaction</span>
      <div style={{display:'flex',gap:8,alignItems:'center'}}>
        <button onClick={()=>setShowSplit(s=>!s)} style={{background:showSplit?T.violet:T.inBg,border:`1.5px solid ${showSplit?T.violet:T.bdr}`,borderRadius:14,padding:'6px 12px',fontSize:12,fontWeight:700,color:showSplit?'#fff':T.muted,cursor:'pointer'}}>÷ Split</button>
        <button onClick={onClose} style={{background:'none',border:'none',fontSize:22,cursor:'pointer',color:T.muted}}>✕</button>
      </div>
    </div>
    {showSplit&&<div style={{margin:'0 20px 12px',padding:'12px 16px',background:T.violet+'0D',borderRadius:16,border:`1px solid ${T.violet}22`}}>
      <div style={{fontSize:11,fontWeight:700,color:T.muted,marginBottom:8}}>SPLIT AMONG</div>
      <div style={{display:'flex',gap:8}}>{[2,3,4,5].map(n=><button key={n} onClick={()=>setSplitN(n)} style={{flex:1,padding:'8px',background:splitN===n?T.violet:T.inBg,border:`1.5px solid ${splitN===n?T.violet:T.bdr}`,borderRadius:12,fontSize:14,fontWeight:700,color:splitN===n?'#fff':T.muted,cursor:'pointer'}}>{n} ppl</button>)}</div>
      {val&&splitN>1&&<div style={{marginTop:8,fontSize:12,color:T.violet,fontWeight:600}}>Your share: {sym}{splitVal} (of {sym}{val} total)</div>}
    </div>}
    <div style={{margin:'0 20px 12px',padding:'14px 20px',background:T.violet+'0D',borderRadius:20,border:`2px solid ${T.violet}2A`,textAlign:'center'}}>
      <div style={{fontSize:38,fontWeight:900,color:T.violet,letterSpacing:-1}}>{sym}{splitN>1?(splitVal??0):(val??0)}</div>
    </div>
    <div style={{padding:'0 20px 10px'}}><input placeholder="What's this for? (auto-suggests category)" value={lbl} onChange={handleLbl} style={{width:'100%',padding:'10px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:14,color:T.text,outline:'none',boxSizing:'border-box'}}/>
      {lbl&&Object.keys(KW).some(k=>lbl.toLowerCase().includes(k))&&<div style={{fontSize:11,color:T.violet,fontWeight:600,marginTop:4,paddingLeft:4}}>✨ Category auto-set to {cat}</div>}
    </div>
    <div style={{display:'flex',gap:7,padding:'0 20px 10px',overflowX:'auto'}}>{cats.map(c=><button key={c} onClick={()=>setCat(c)} style={{flexShrink:0,padding:'7px 13px',background:cat===c?CAT[c].c:CAT[c].a,color:cat===c?'#fff':CAT[c].c,border:'none',borderRadius:20,fontSize:11,fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',gap:3,transition:'all .18s'}}>{CAT[c].e} {c}</button>)}</div>
    {cat==='Income'&&<div style={{margin:'0 20px 10px',padding:'10px 14px',background:T.mintA,borderRadius:14,fontSize:12,color:'#007A5E',fontWeight:600}}>💵 Boosts today's available budget</div>}
    <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,padding:'0 20px 14px'}}>{keys.map(k=><button key={k} onClick={()=>tap(k)} style={{padding:'17px',border:'none',borderRadius:18,background:k==='AC'?T.coral+'15':k==='⌫'?T.amber+'15':T.inBg,fontSize:k==='⌫'?20:22,fontWeight:isNaN(k)&&k!=='.'?700:600,color:k==='AC'?T.coral:k==='⌫'?T.amber:T.text,cursor:'pointer'}}>{k}</button>)}</div>
    <div style={{padding:'0 20px'}}><button onClick={submit} style={{width:'100%',padding:'16px',background:(splitN>1?splitVal:val)>0?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#CCC',border:'none',borderRadius:20,fontSize:15,fontWeight:700,color:(splitN>1?splitVal:val)>0?'#fff':'#999',cursor:(splitN>1?splitVal:val)>0?'pointer':'not-allowed'}}>{cat==='Income'?`➕ Add ${sym}${val??0} to Today's Budget`:`Log ${sym}${splitN>1?(splitVal??0):(val??0)} — ${cat} ${CAT[cat].e}`}</button></div>
  </div></BSOverlay>;
}

/* ── MODAL: EOD SWEEP ───────────────────────────────────────── */
function SweepModal({safe,jars,onSweep,onClose,T,sym,busy}){
  const [amounts,setAmounts]=useState({});
  const total=Object.values(amounts).reduce((s,v)=>s+Math.max(0,Math.round((Number(v)||0)*100)),0)/100;
  const rem=Math.max(0,safe-total);
  const setA=(id,v)=>setAmounts(p=>({...p,[id]:v}));
  const autoFill=()=>{
    const eligible=jars.filter(j=>j.current_balance<j.target_amount);
    const targets=eligible.length?eligible:jars.slice(0,1);
    if(!targets.length)return;
    const cents=Math.floor(safe*100+1e-7);
    const base=Math.floor(cents/targets.length);
    const remainder=cents%targets.length;
    setAmounts(Object.fromEntries(targets.map((j,i)=>[j.id,((base+(i<remainder?1:0))/100).toFixed(2)])));
  };
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',maxHeight:'90vh',overflowY:'auto',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="EOD Sweep" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px 36px',display:'flex',flexDirection:'column',gap:12}}>
      <div style={{background:T.mintA,border:`1.5px solid ${T.mint}33`,borderRadius:20,padding:14,textAlign:'center'}}><div style={{fontSize:26,marginBottom:4}}>💸</div><div style={{fontSize:22,fontWeight:800,color:T.text}}>{sym}{safe} unspent today</div><div style={{fontSize:13,color:T.muted}}>Allocate across your jars</div></div>
      <div><div style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:6}}><span style={{color:T.muted}}>Allocated: <b style={{color:T.violet}}>{sym}{Math.round(total)}</b></span><span style={{color:T.muted}}>Remaining: <b style={{color:rem>0?T.mint:T.coral}}>{sym}{Math.round(rem)}</b></span></div><div style={{height:8,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.min(100,(total/safe)*100)}%`,background:`linear-gradient(90deg,${T.violet},${T.mint})`,borderRadius:8,transition:'width .3s'}}/></div></div>
      <button onClick={autoFill} style={{padding:'10px',background:T.violetA,border:`1px solid ${T.violet}33`,borderRadius:14,fontSize:13,fontWeight:700,color:T.violet,cursor:'pointer'}}>⚡ Auto-distribute equally</button>
      {jars.map(j=>{const pct=Math.min(100,Math.round((j.current_balance/j.target_amount)*100));return <div key={j.id} style={{padding:14,borderRadius:20,background:amounts[j.id]?j.color+'12':T.slate,border:`1.5px solid ${amounts[j.id]?j.color+'44':T.bdr}`}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}><span style={{fontSize:24}}>{j.icon}</span><div style={{flex:1}}><div style={{fontSize:14,fontWeight:700,color:T.text}}>{j.name}</div><div style={{fontSize:11,color:T.muted}}>{pct}% full · {sym}{j.current_balance}/{sym}{j.target_amount}</div></div></div>
        <div style={{display:'flex',gap:8}}><input type="number" placeholder="0" value={amounts[j.id]||''} onChange={e=>setA(j.id,e.target.value)} style={{flex:1,padding:'10px 14px',background:T.card,border:`1.5px solid ${amounts[j.id]?j.color:T.bdr}`,borderRadius:14,fontSize:18,fontWeight:700,color:j.color,outline:'none',boxSizing:'border-box'}}/><button onClick={()=>setA(j.id,String(Math.floor(rem+(parseFloat(amounts[j.id])||0))))} style={{padding:'10px 12px',background:j.color+'14',border:`1px solid ${j.color}33`,borderRadius:14,fontSize:11,fontWeight:700,color:j.color,cursor:'pointer'}}>Max</button></div>
      </div>;})}
      <button disabled={busy||total<=0||total>Math.round(safe*100)/100} onClick={()=>onSweep(amounts)} style={{padding:'16px',background:total>0&&total<=safe?`linear-gradient(135deg,${T.mint},#00C98E)`:'#ccc',border:'none',borderRadius:20,fontSize:15,fontWeight:700,color:total>0&&total<=safe?'#003D2E':'#999',cursor:total>0&&total<=safe?'pointer':'not-allowed'}}>{busy?'Saving…':'Sweep '+f(total,sym)+' to jars'}</button>
      <button onClick={onClose} style={{padding:'12px',background:'none',border:'none',fontSize:14,color:T.muted,cursor:'pointer'}}>Skip for now</button>
    </div>
  </div></BSOverlay>;
}

/* ── MODAL: DEPOSIT ─────────────────────────────────────────── */
function DepositModal({jar,onDeposit,onClose,T,sym,busy}){
  const [amt,setAmt]=useState('');const val=parseFloat(amt)||0;
  return <COverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:360,borderRadius:28,padding:24,animation:'popIn .35s cubic-bezier(.34,1.56,.64,1)',boxShadow:'0 28px 90px rgba(0,0,0,.28)'}} onClick={e=>e.stopPropagation()}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:18}}>
      <div><div style={{fontSize:9,fontWeight:850,letterSpacing:2,color:T.violet,marginBottom:5}}>ADD TO YOUR FUTURE</div><div style={{fontSize:20,fontWeight:850,color:T.text,letterSpacing:'-.6px'}}>Add to {jar.name}</div></div>
      <button onClick={onClose} aria-label="Close deposit dialog" style={{width:34,height:34,borderRadius:12,background:T.slate,border:`1px solid ${T.bdr}`,color:T.muted,fontSize:18,cursor:'pointer'}}>×</button>
    </div>
    <div style={{display:'flex',alignItems:'center',gap:16,padding:14,borderRadius:20,background:`linear-gradient(135deg,${jar.color}12,${jar.color}05)`,border:`1px solid ${jar.color}30`,marginBottom:16}}>
      <div style={{width:58,height:68,borderRadius:'15px 15px 18px 18px',border:`2px solid ${jar.color}88`,background:T.card,position:'relative',overflow:'hidden',flexShrink:0,boxShadow:`inset 0 0 0 1px rgba(255,255,255,.06),0 8px 20px ${jar.color}18`}}>
        <div style={{position:'absolute',left:7,right:7,bottom:7,height:`${Math.min(100,Math.max(0,Math.round(((jar.current_balance||0)/(jar.target_amount||1))*100)))}%`,maxHeight:'calc(100% - 14px)',borderRadius:9,background:`linear-gradient(180deg,${jar.color}99,${jar.color})`,transition:'height .45s cubic-bezier(.2,.8,.2,1)'}}/>
        <div style={{position:'absolute',inset:0,display:'grid',placeItems:'center',fontSize:23,filter:'drop-shadow(0 2px 3px rgba(0,0,0,.22))'}}>{jar.icon}</div>
      </div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:11,color:T.muted,fontWeight:650,marginBottom:4}}>CURRENTLY SAVED</div>
        <div style={{fontSize:21,fontWeight:900,color:T.text,letterSpacing:'-.7px'}}>{f(jar.current_balance||0,sym)}</div>
        <div style={{fontSize:11,color:T.muted,marginTop:3}}>of {f(jar.target_amount||0,sym)} goal</div>
        <div style={{height:5,background:T.slate,borderRadius:8,overflow:'hidden',marginTop:9}}><div style={{height:'100%',width:`${Math.min(100,Math.max(0,((jar.current_balance||0)/(jar.target_amount||1))*100))}%`,background:jar.color,borderRadius:8,transition:'width .4s'}}/></div>
      </div>
    </div>
    <label style={{display:'block',fontSize:10,fontWeight:800,letterSpacing:1,color:T.muted,marginBottom:7}} htmlFor="jar-deposit-amount">HOW MUCH WOULD YOU LIKE TO ADD?</label>
    <div style={{position:'relative',marginBottom:12}}>
      <span style={{position:'absolute',left:15,top:'50%',transform:'translateY(-50%)',fontSize:19,fontWeight:800,color:jar.color}}>{sym}</span>
      <input id="jar-deposit-amount" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0" value={amt} onChange={e=>setAmt(e.target.value)} autoFocus style={{width:'100%',padding:'15px 15px 15px 42px',background:T.inBg,border:`1.5px solid ${val>0?jar.color:T.bdr}`,borderRadius:15,fontSize:25,fontWeight:850,color:T.text,outline:'none',boxSizing:'border-box',transition:'border .2s'}}/>
    </div>
    <div style={{display:'flex',gap:8,marginBottom:14}}>{[50,100,200,500].map(n=><button key={n} onClick={()=>setAmt(String(n))} style={{flex:1,padding:'9px 3px',background:amt===String(n)?jar.color+'20':T.slate,border:`1px solid ${amt===String(n)?jar.color+'88':T.bdr}`,borderRadius:12,fontSize:12,fontWeight:800,color:amt===String(n)?jar.color:T.muted,cursor:'pointer'}}>+{sym}{n}</button>)}</div>
    {val>0&&<div style={{padding:'10px 12px',borderRadius:13,background:T.mintA,border:`1px solid ${T.mint}33`,marginBottom:14,display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}>
      <div><div style={{fontSize:9,fontWeight:800,letterSpacing:1,color:T.muted}}>AFTER THIS DEPOSIT</div><div style={{fontSize:15,fontWeight:850,color:T.text,marginTop:3}}>{f((jar.current_balance||0)+val,sym)} <span style={{fontSize:11,color:T.muted,fontWeight:600}}>saved</span></div></div>
      <div style={{fontSize:17,fontWeight:900,color:T.mint}}>{Math.min(100,Math.round((((jar.current_balance||0)+val)/(jar.target_amount||1))*100))}%</div>
    </div>}
    <button disabled={busy||!Number.isFinite(val)||val<=0} onClick={()=>onDeposit(jar.id,val)} style={{width:'100%',padding:'15px',background:val>0?`linear-gradient(135deg,${jar.color},${jar.color}CC)`:T.slate,border:'none',borderRadius:16,fontSize:15,fontWeight:850,color:val>0?'#fff':T.muted,cursor:val>0?'pointer':'not-allowed',boxShadow:val>0?`0 10px 24px ${jar.color}35`:'none',transition:'all .2s',marginBottom:7}}>Add {val>0?f(val,sym):'money'} to jar</button>
    <div style={{fontSize:10,color:T.muted,textAlign:'center'}}>Small steps make meaningful progress.</div>
  </div></COverlay>;
}

/* ── MODAL: BADGE ───────────────────────────────────────────── */
function BadgeModal({badge,meta,onClose,T}){
  const pct=Math.round((badge.progress/(meta?.goal||1))*100);
  return <COverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:320,borderRadius:28,padding:28,textAlign:'center',animation:'popIn .35s cubic-bezier(.34,1.56,.64,1)'}} onClick={e=>e.stopPropagation()}>
    <div style={{fontSize:56,marginBottom:12,filter:badge.earned_at?'none':'grayscale(.7)'}}>{meta?.e}</div>
    <div style={{fontSize:20,fontWeight:800,color:T.text,marginBottom:6}}>{meta?.name}</div>
    <div style={{fontSize:13,color:T.muted,marginBottom:18}}>{meta?.criteria}</div>
    {badge.earned_at?<div style={{background:T.mintA,border:`1.5px solid ${T.mint}44`,borderRadius:18,padding:10,fontSize:14,fontWeight:700,color:'#007A5E'}}>🏆 Achievement Unlocked!</div>
    :<div><div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:T.muted,marginBottom:6}}><span>Progress</span><span style={{fontWeight:700,color:T.violet}}>{badge.progress} / {meta?.goal}</span></div>
      <div style={{height:10,background:T.slate,borderRadius:8,overflow:'hidden',marginBottom:8}}><div style={{height:'100%',width:`${pct}%`,background:`linear-gradient(90deg,${T.violet},#9B8FFB)`,borderRadius:8}}/></div>
      <div style={{fontSize:12,color:T.muted}}>{pct}% — keep going!</div></div>}
    <button onClick={onClose} style={{width:'100%',padding:'12px',background:'none',border:`1px solid ${T.bdr}`,borderRadius:16,fontSize:14,color:T.muted,cursor:'pointer',marginTop:16}}>Close</button>
  </div></COverlay>;
}

/* ── MODAL: LIMIT ───────────────────────────────────────────── */
function LimitModal({current,onSave,onClose,T,sym}){
  const [val,setVal]=useState(String(current));const [boost,setBoost]=useState('');
  return <COverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:380,borderRadius:28,padding:24,animation:'popIn .35s cubic-bezier(.34,1.56,.64,1)'}} onClick={e=>e.stopPropagation()}>
    <div style={{fontSize:18,fontWeight:800,color:T.text,marginBottom:16}}>✏️ Daily Budget</div>
    <div style={{marginBottom:14}}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>SET DAILY LIMIT</div>
      <input type="number" value={val} onChange={e=>setVal(e.target.value)} style={{width:'100%',padding:'14px',background:T.inBg,border:`2px solid ${T.violet}33`,borderRadius:16,fontSize:22,fontWeight:800,color:T.violet,outline:'none',boxSizing:'border-box',textAlign:'center'}}/></div>
    <div style={{background:T.mintA,border:`1px solid ${T.mint}33`,borderRadius:16,padding:14,marginBottom:16}}>
      <div style={{fontSize:12,fontWeight:700,color:'#007A5E',marginBottom:6}}>💵 Got extra money today?</div>
      <div style={{fontSize:11,color:T.muted,marginBottom:8}}>Add to today's budget (doesn't change daily limit)</div>
      <input type="number" placeholder={`${sym} Amount received…`} value={boost} onChange={e=>setBoost(e.target.value)} style={{width:'100%',padding:'10px 14px',background:T.card,border:`1px solid ${T.mint}44`,borderRadius:12,fontSize:16,fontWeight:700,color:T.mint,outline:'none',boxSizing:'border-box'}}/>
    </div>
    <button onClick={()=>{onSave(parseFloat(val)||current,parseFloat(boost)||0);onClose();}} style={{width:'100%',padding:'14px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer',marginBottom:8}}>Save</button>
    <button onClick={onClose} style={{width:'100%',padding:'10px',background:'none',border:'none',fontSize:14,color:T.muted,cursor:'pointer'}}>Cancel</button>
  </div></COverlay>;
}

const PROFILE_CURRENCIES = [
  ...CURRENCIES,
  {label:'CAD CAfunction SettingRow({label,value,prefix='',field,type,T,onChange}){
  const [editing,setEditing]=useState(false);const [val,setVal]=useState(String(value));
  if(type==='currency')return <CurrencyPicker value={value} T={T} onSelect={sym=>onChange(field,sym)}/>;
  if(type==='toggle')return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${T.bdr}`}}>
    <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
    <button onClick={()=>onChange(field,!value)} style={{width:48,height:26,borderRadius:13,border:'none',cursor:'pointer',background:value?T.mint:'#CCC',position:'relative',transition:'background .3s'}}><div style={{position:'absolute',top:3,left:value?22:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .3s'}}/></button>
  </div>;
  return <div style={{padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${editing?T.violet:T.bdr}`,transition:'border .2s'}}>
    {editing?<div style={{display:'flex',gap:8,alignItems:'center'}}><div style={{flex:1}}><div style={{fontSize:10,fontWeight:700,color:T.violet,marginBottom:4}}>{label?.toUpperCase()}</div><input type={type||'text'} value={val} onChange={e=>setVal(e.target.value)} autoFocus style={{width:'100%',padding:'8px 0',background:'none',border:'none',fontSize:18,fontWeight:800,color:T.violet,outline:'none'}}/></div>
      <button onClick={()=>{const n=type==='number'?parseFloat(val):val;if(n)onChange(field,n);setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.mintA,border:`1px solid ${T.mint}33`,color:'#007A5E',fontSize:18,cursor:'pointer'}}>✓</button>
      <button onClick={()=>{setVal(String(value));setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.coralA,border:`1px solid ${T.coral}33`,color:T.coral,fontSize:18,cursor:'pointer'}}>✕</button>
    </div>:<div onClick={()=>setEditing(true)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',cursor:'pointer'}}>
      <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
      <div style={{display:'flex',alignItems:'center',gap:6}}><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{prefix}{value}</span><span style={{fontSize:11,color:T.muted}}>✏️</span></div>
    </div>}
  </div>;
}

/* ── FIRST-RUN WELCOME (shown once per new account) ─────────── */
function Onboarding({settings,onDone,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const [limit,setLimit]=useState(String(settings?.daily_limit||500));
  const [monthly,setMonthly]=useState(String(settings?.monthly_budget||15000));
  const [currency,setCurrency]=useState(settings?.currency||'₹');
  const ok=name.trim()&&parseFloat(limit)>0&&parseFloat(monthly)>0;
  const box={width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'};
  const lbl={fontSize:10,fontWeight:700,color:T.muted,marginBottom:5};
  return <div style={{position:'fixed',inset:0,zIndex:300,background:T.bg,overflowY:'auto'}}>
    <div style={{maxWidth:430,margin:'0 auto',padding:'48px 20px 40px'}}>
      <div style={{fontSize:44,marginBottom:8}}>👋</div>
      <div style={{fontSize:24,fontWeight:900,color:T.text}}>Welcome! Let's set you up</div>
      <div style={{fontSize:14,color:T.muted,margin:'6px 0 22px'}}>Your account starts fresh — only you can see this data.</div>
      <div style={{display:'flex',flexDirection:'column',gap:14}}>
        <div><div style={lbl}>YOUR NAME</div><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={box}/></div>
        <div style={{display:'flex',gap:10}}>
          <div style={{flex:1}}><div style={lbl}>COURSE</div><input value={course} onChange={e=>setCourse(e.target.value)} placeholder="BTech" style={box}/></div>
          <div style={{flex:1}}><div style={lbl}>BRANCH</div><input value={branch} onChange={e=>setBranch(e.target.value)} placeholder="Data Science" style={box}/></div>
        </div>
        <div><div style={lbl}>CURRENCY</div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{CURRENCIES.map(c=><button key={c.sym} onClick={()=>setCurrency(c.sym)} style={{padding:'8px 14px',background:currency===c.sym?T.violet:T.slate,color:currency===c.sym?'#fff':T.muted,border:`1.5px solid ${currency===c.sym?T.violet:T.bdr}`,borderRadius:14,fontSize:13,fontWeight:700,cursor:'pointer'}}>{c.label}</button>)}</div></div>
        <div><div style={lbl}>DAILY SPENDING LIMIT</div><input type="number" value={limit} onChange={e=>setLimit(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <div><div style={lbl}>MONTHLY BUDGET</div><input type="number" value={monthly} onChange={e=>setMonthly(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <button disabled={!ok} onClick={()=>onDone({name:name.trim(),course:course.trim(),branch:branch.trim(),currency,daily_limit:parseFloat(limit),monthly_budget:parseFloat(monthly),onboarded:true})} style={{marginTop:6,padding:'16px',background:ok?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#ccc',border:'none',borderRadius:20,fontSize:16,fontWeight:700,color:ok?'#fff':'#999',cursor:ok?'pointer':'not-allowed'}}>Start saving 🚀</button>
      </div>
    </div>
  </div>;
}

/* ── MODAL: PROFILE EDIT ────────────────────────────────────── */
function ProfileEditModal({settings,onSave,onClose,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const fields=[{lbl:'FULL NAME',v:name,set:setName,ph:'Your name'},{lbl:'COURSE',v:course,set:setCourse,ph:'e.g. BTech, BSc'},{lbl:'BRANCH / MAJOR',v:branch,set:setBranch,ph:'e.g. Data Science, CS'}];
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 36px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="Edit Profile" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px',display:'flex',flexDirection:'column',gap:14}}>
      {fields.map(r=><div key={r.lbl}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>{r.lbl}</div>
        <input placeholder={r.ph} value={r.v} onChange={e=>r.set(e.target.value)} style={{width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>)}
      <button onClick={()=>{onSave({name:name.trim(),course:course.trim(),branch:branch.trim()});onClose();}} style={{padding:'15px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer'}}>Save Profile</button>
    </div>
  </div></BSOverlay>;
}

function PremiumChartTooltip({ active, payload, sym }) {
  if (!active || !payload?.length) return null;
  const point = payload[0];
  return <div style={{minWidth:116,padding:'11px 14px',borderRadius:13,background:'#10131A',border:'1px solid rgba(255,255,255,.16)',boxShadow:'0 12px 32px rgba(0,0,0,.42)',color:'#F7F7FB',pointerEvents:'none'}}>
    <div style={{fontSize:11,fontWeight:700,color:'#C8C3D8',marginBottom:5}}>{point.name || point.payload?.name || 'Category'}</div>
    <div style={{fontSize:15,fontWeight:850,color:'#FFFFFF',fontVariantNumeric:'tabular-nums'}}>{f(point.value,sym)}</div>
  </div>;
}

/* ══════════════════════════════════════════════════════════════
   MAIN APP COMPONENT
══════════════════════════════════════════════════════════════ */
export default function MainApp({ onSignOut, userEmail, userAvatar, accountCreatedAt }) {
  /* ── store ── */
  const { txns, jars, quickLogs, settings,
          addTxn, deleteTxn, addJar, deleteJar, saveSavings,
          setQuickLogs, updateSettings, error, clearError } = useStore();

  /* ── local UI state ── */
  const [themePreference, setThemePreference] = useState(() => localStorage.getItem('sst-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const dark = themePreference === 'dark' || (themePreference === 'system' && systemDark);
  const [tab,     setTab    ] = useState('home');
  const [modal,   setModal  ] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingsLock = useRef(false);
  const [aView,   setAView  ] = useState('bar');
  const [aRange, setARange] = useState(7);
  const [tapped,  setTapped ] = useState(null);
  const [confetti,setConfetti]= useState(null);
  const [toast,   setToast  ] = useState(null);
  const [showAllBadges, setShowAllBadges] = useState(false);
  const [localDayKey, setLocalDayKey] = useState(() => dateKey(new Date()));

  // Refresh the budget boundary at local midnight, and when a sleeping tab wakes.
  useEffect(() => {
    const refreshDay = () => setLocalDayKey(dateKey(new Date()));
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(refreshDay, Math.max(250, nextMidnight.getTime() - now.getTime() + 250));
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [localDayKey]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = e => setSystemDark(e.matches);
    setSystemDark(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => { localStorage.setItem('sst-theme', themePreference); }, [themePreference]);

  const T   = useMemo(() => makeT(dark), [dark]);
  const sym = settings?.currency ?? '₹';

  /* ── computed ── */
  const dailyLimit = settings?.daily_limit ?? 500;
  const budget = useMemo(() => calculateDailyBudget({
    transactions: txns,
    dailyLimit,
    accountCreatedAt,
    settingsCreatedAt: settings?.created_at,
    now: new Date(),
  }), [txns,dailyLimit,accountCreatedAt,settings?.created_at,localDayKey]);
  const todaySpend = budget.todaySpend;
  const todayIncome = budget.todayIncome;
  const rolloverBalance = budget.rolloverBalance;
  const availableBudget = budget.availableBudget;
  const safe = budget.remaining;
  const { streak, zeroDay } = useMemo(()=>{
    const ex = txns.filter(t=>t.type==='expense');
    if(!ex.length) return {streak:0,zeroDay:false};
    const first = new Date(Math.min(...ex.map(t=>new Date(t.created_at||t.ts).getTime()))); first.setHours(0,0,0,0);
    const spentOn = d => ex.filter(t=>dayOf(t.created_at||t.ts)===d.toDateString()).reduce((a,t)=>a+(t.amount||0),0);
    let n=0, zero=false;
    for(let i=0;i<365;i++){
      const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      if(d<first) break;
      const sp=spentOn(d);
      if(i>0 && sp===0) zero=true;
      if(sp<=dailyLimit*0.5) n++;
      else if(i===0) continue;   // today still in progress — don't break the streak yet
      else break;
    }
    return {streak:n,zeroDay:zero};
  },[txns,dailyLimit]);
  const totalSaved = useMemo(() => jars.reduce((s,j) => s+(j.current_balance||0), 0), [jars]);
  const totalTarget= useMemo(() => jars.reduce((s,j) => s+(j.target_amount||0), 0), [jars]);
  const vaultPct   = useMemo(() => totalTarget>0 ? (totalSaved/totalTarget)*100 : 0, [totalSaved,totalTarget]);

  const expenseTxns=useMemo(()=>txns.filter(t=>t.type==='expense'),[txns]);
  // One shared date-filtered dataset drives every analytics visualization and KPI.
  const periodAnalytics=useMemo(()=>buildPeriodAnalytics(expenseTxns,aRange,new Date()),[expenseTxns,aRange,localDayKey]);
  const catTotals=periodAnalytics.catTotals;
  const barData=periodAnalytics.barData;
  const analyticsTotal=periodAnalytics.total;
  const txnGroups = useMemo(()=>{
    const g={};txns.slice(0,40).forEach(t=>{const l=dayLabel(t.created_at||t.ts);(g[l]=g[l]||[]).push(t);});
    return Object.entries(g);
  },[txns]);
  const forecast = useMemo(()=>{
    const now=new Date();const dom=now.getDate();const dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    const mSpend=txns.filter(t=>{const d=new Date(t.created_at||t.ts);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()&&t.type==='expense';}).reduce((s,t)=>s+(t.amount||t.amt||0),0);
    if(!dom||!mSpend)return null;const avg=mSpend/dom;const projected=Math.round(mSpend+avg*(dim-dom));
    const monthlyBudget=settings?.monthly_budget??15000;
    if(projected<=monthlyBudget)return {text:`On track to save ${sym}${monthlyBudget-projected} this month 🎯`,isGood:true};
    return {text:`At this rate, you'll overspend by ${sym}${projected-monthlyBudget} this month ⚠️`,isGood:false};
  },[txns,settings]);

  /* ── merged badges (meta + store) ── */
  const mergedBadges = useMemo(() => {
    const expenses = txns.filter(t=>t.type==='expense');
    const sweeps = txns.filter(t=>t.type==='eodSweep');
    const categories = new Set(expenses.map(t=>t.category||t.cat));
    const hasDeposit = txns.some(t=>t.type==='vaultDeposit');
    const monthlySpend = expenses.filter(t=>{const d=new Date(t.created_at||t.ts),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).reduce((sum,t)=>sum+(t.amount||t.amt||0),0);
    const prog = {
      b1:expenses.length?1:0,b2:Math.min(3,streak),b3:jars.length?1:0,b4:zeroDay?1:0,
      b5:Math.min(5,sweeps.length),b6:Math.min(7,streak),b7:Math.min(10,expenses.length),
      b8:Math.min(50,expenses.length),b9:Math.min(500,totalSaved),b10:Math.min(5000,totalSaved),
      b11:Math.min(4,categories.size),b12:Math.min(3,jars.length),
      b13:jars.some(j=>(j.current_balance||0)>=(j.target_amount||Infinity))?1:0,
      b14:Math.min(10,sweeps.length),b15:Math.min(30,streak),b16:Math.min(100,expenses.length),
      b17:hasDeposit?1:0,b18:settings?.monthly_budget>0&&expenses.length>0&&monthlySpend<=settings.monthly_budget?1:0,
    };
    return BADGES_META.map(m=>({...m,progress:Math.min(m.goal,prog[m.id]||0),earned:(prog[m.id]||0)>=m.goal}));
  },[txns,jars,streak,zeroDay,totalSaved,settings]);

  /* ── actions ── */
  const toast2 = msg => { setToast(msg); setTimeout(()=>setToast(null),2800); };
  useEffect(()=>{ if(error){ toast2(error); clearError(); } },[error]);
  const openSweep = () => { if(!jars.length){ toast2('Create a savings jar first'); return; } if(safe<=0){ toast2('Nothing left to sweep today'); return; } setModal('sweep'); };

  const lpTimer = useRef(null); const lpFired = useRef(false);
  const tileDown = item => { lpFired.current=false; lpTimer.current=setTimeout(()=>{ lpFired.current=true; setModal({type:'txn',initCat:item.category||item.cat,initAmt:String(item.amount||item.amt),initLbl:item.label}); },600); };
  const tileUp   = item => { clearTimeout(lpTimer.current); if(!lpFired.current) { const ok=handleAddTxn({amount:item.amount||item.amt,category:item.category||item.cat,label:item.label,type:'expense'}); if(ok){setTapped(item.id);setTimeout(()=>setTapped(null),400);} } };

  const checkMilestones = (jarId, oldBal, newBal, target) => {
    for(const ms of [25,50,75,100]){
      if(Math.floor((oldBal/target)*100)<ms && Math.floor((newBal/target)*100)>=ms){
        setConfetti({milestone:ms}); break;
      }
    }
  };

  const handleAddTxn = data => {
    if(data.type==='expense' && data.amount>safe){
      setModal({type:'limitReached',attemptedAmount:data.amount});
      return false;
    }
    addTxn(data);
    if(data.type==='income') toast2(`💵 ${sym}${data.amount} added to today's budget!`);
    else toast2(`✅ ${sym}${data.amount} logged to ${data.category}`);
    return true;
  };
  const commitSavings = async (kind, entries, reverseId, onSaved) => {
    if (savingsLock.current) return;
    savingsLock.current = true;
    setSaving(true);
    try {
      const result = await saveSavings(kind, entries, reverseId);
      for (const saved of result.jars) {
        const previous = jars.find(j => j.id === saved.id);
        if (previous && kind !== 'reverse') {
          checkMilestones(saved.id, previous.current_balance, Number(saved.current_balance), saved.target_amount);
        }
      }
      onSaved();
    } catch {
      toast2('Could not confirm the save. Refresh and check your jar before retrying.');
    } finally {
      setSaving(false);
      savingsLock.current = false;
    }
  };
  const handleDeposit = (jarId, amount) => {
    if (!Number.isFinite(amount) || amount < 0.01) return;
    commitSavings('vaultDeposit', [{jar_id:jarId, amount}], null, () => {
      setModal(null);
      toast2(f(amount,sym) + ' added to your jar.');
    });
  };
  const handleSweep = amounts => {
    const entries = Object.entries(amounts).filter(([,value]) => Number(value) > 0)
      .map(([jar_id,value]) => ({jar_id, amount:Number(value)}));
    const total = entries.reduce((sum,entry) => sum + Math.round(entry.amount * 100), 0) / 100;
    if (!entries.length || total > Math.round(safe * 100) / 100) return;
    commitSavings('eodSweep', entries, null, () => {
      setModal(null);
      toast2(f(total,sym) + ' saved across your jars. You can undo it today.');
    });
  };
  const handleReverseSweep = sweep => {
    if (!sweep.jar_id || !isToday(sweep.created_at || sweep.ts)) {
      toast2('Only today’s sweeps can be reversed.');
      return;
    }
    commitSavings('reverse', [], sweep.id, () => toast2(f(sweep.amount,sym) + ' returned to today’s budget.'));
  };
  const handleDeleteJar = jar => {
    if(!window.confirm(`Delete “${jar.name}”? Its saved balance (${sym}${jar.current_balance||0}) will be removed from this tracker. This cannot be undone.`))return;
    deleteJar(jar.id);toast2(`“${jar.name}” deleted.`);
  };
  const handleSaveQL = updated => {
    const next = updated.id
      ? quickLogs.map(q => q.id===updated.id ? {...q,...updated} : q)
      : [...quickLogs, {...updated, id:crypto.randomUUID()}];
    setQuickLogs(next); toast2('Quick log saved!'); setModal(null);
  };
  const handleDeleteQL = id => { setQuickLogs(quickLogs.filter(q=>q.id!==id)); setModal(null); toast2('Shortcut deleted'); };
  const handleCreateJar = jar => { addJar({...jar,id:crypto.randomUUID(),position:jars.length}); toast2('✨ New jar created!'); };
  const handleSaveLimitBoost = (newLimit, boost) => {
    updateSettings({daily_limit:newLimit});
    if(boost>0) addTxn({amount:boost,category:'Income',label:'Income boost',type:'income'});
    toast2('Daily limit updated!');
  };
  const handleSettingChange = (field, value) => { updateSettings({[field]:value}); toast2('Setting updated!'); };

  /* ── RENDER TABS ── */
  const pct = availableBudget>0?Math.round((safe/availableBudget)*100):0;
  const lpTimerRef = useRef(null);

  return <>
    <style>{CSS}</style>
    <div style={{background:T.bg,minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center'}}>
      <div className="app-shell" style={{'--app-bg':T.bg,'--app-accent':T.violet,'--ui-border':T.bdr,'--ui-radius-card':'16px','--ui-radius-control':'11px','--ui-control-height':'42px','--ui-text-xs':'11px','--ui-space-1':'4px','--ui-space-2':'8px','--ui-space-3':'12px','--ui-space-4':'16px','--ui-shadow-card':'0 8px 24px rgba(10,18,30,.035)',width:'100%',minHeight:'100dvh',position:'relative',background:T.bg}}>
        <DesktopNav tab={tab} setTab={setTab} T={T}/>
        <div className="app-content">

          {/* ── HOME ── */}
          {tab==='home'&&<div className="app-page" style={{background:T.bg,minHeight:'100vh'}}>
            <div className="home-dashboard-grid">
            <div className="home-hero home-financial-hero" style={{padding:'38px 22px 0',background:`radial-gradient(ellipse at 12% 0%,${T.violet}20,transparent 44%),radial-gradient(ellipse at 92% 12%,${T.mint}15,transparent 38%)`}}>
              {/* Time + dark mode */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <span style={{fontSize:18,fontWeight:800,background:`linear-gradient(135deg,${T.violet},${T.mint})`,WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}</span>
                  <button onClick={()=>setModal('timeline')} style={{background:T.slate,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:T.muted}}>📋 Timeline</button>
                </div>
                <button onClick={()=>setThemePreference(dark?'light':'dark')} style={{width:36,height:36,borderRadius:12,background:T.slate,border:`1px solid ${T.bdr}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,cursor:'pointer'}}>{dark?'☀️':'🌙'}</button>
              </div>
              {/* Greeting */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
                <div>
                  <div style={{fontSize:12,color:T.muted,fontWeight:500}}>{new Date().toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'})}</div>
                  <div style={{fontSize:20,fontWeight:800,color:T.text}}>👋 Hey, {settings?.name?.split(' ')[0]||'there'}!</div>
                </div>
                <div style={{display:'flex',gap:7,marginTop:4}}>
                  <div style={{background:T.amber+'1C',border:`1.5px solid ${T.amber}44`,borderRadius:20,padding:'5px 11px',fontSize:13,fontWeight:700,color:'#A36A00',display:'flex',alignItems:'center',gap:3}}>🔥{streak}</div>
                  <button onClick={openSweep} style={{background:T.mint+'1C',border:`1.5px solid ${T.mint}44`,borderRadius:20,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:'#007A5E'}}>💸 Sweep</button>
                </div>
              </div>
              {/* Gauge card */}
              <div style={{background:T.card,borderRadius:28,padding:'18px 16px 20px',boxShadow:'0 4px 28px rgba(108,92,231,.10)',border:`1px solid ${T.bdr}`,marginBottom:16}}>
                <div className="today-brief">
                  <div className="today-brief-top">
                    <div>
                      <p className="today-eyebrow">YOUR DAILY SPENDING PLAN</p>
                      <h1>Safe to spend today</h1>
                    </div>
                    <span className="today-percent">{pct}% left</span>
                  </div>
                  <div className="today-amount">{f(safe,sym)}</div>
                  <div className="today-meter" role="progressbar" aria-label="Daily budget remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,pct))}><span style={{width:Math.max(0,Math.min(100,pct))+'%'}}/></div>
                  <div className="today-details">
                    <span>{f(todaySpend,sym)} used</span>
                    <span>{f(availableBudget,sym)} available today</span>
                  </div>
                  <button className="today-action" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})}>
                    <span aria-hidden="true">＋</span> Log expense
                  </button>
                </div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'9px 12px',marginTop:2,marginBottom:8,borderRadius:13,background:rolloverBalance>0?T.mintA:rolloverBalance<0?T.amberA:T.slate,border:`1px solid ${rolloverBalance>0?T.mint+'30':rolloverBalance<0?T.amber+'30':T.bdr}`}}>
                  <span style={{fontSize:11,fontWeight:650,color:T.muted}}>{rolloverBalance>0?'Carried forward from previous days':rolloverBalance<0?'Previous-day overspend adjustment':'Previous-day balance'}</span>
                  <span style={{fontSize:12,fontWeight:850,color:rolloverBalance>0?T.mint:rolloverBalance<0?T.amber:T.muted,fontVariantNumeric:'tabular-nums'}}>{rolloverBalance>0?'+':rolloverBalance<0?'−':''}{f(Math.abs(rolloverBalance),sym)}</span>
                </div>
                {forecast&&<div style={{marginTop:12,padding:'8px 14px',background:forecast.isGood?T.mintA:T.amberA,borderRadius:14,border:`1px solid ${forecast.isGood?T.mint+'33':T.amber+'33'}`,fontSize:12,fontWeight:600,color:forecast.isGood?'#007A5E':'#A36A00'}}>📈 {forecast.text}</div>}
                <div style={{display:'flex',gap:10,marginTop:14}}>
                  <Pill label="Spent Today" value={f(todaySpend,sym)} color={T.coral} T={T}/>
                  <Pill label="Daily Limit ✏️" value={f(dailyLimit,sym)} color={T.violet} T={T} onClick={()=>setModal('editLimit')}/>
                  <Pill label="Remaining" value={`${pct}%`} color={T.mint} T={T}/>
                </div>
              </div>
            </div>
            {/* Quick Log */}
            <div className="home-quicklog" style={{padding:'24px 22px 22px',marginBottom:20,background:T.card,border:`1px solid ${T.bdr}`,borderRadius:24,boxShadow:'0 14px 40px rgba(24,35,28,.045)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div><div style={{fontSize:15,fontWeight:800,color:T.text}}>⚡ Quick Log</div><div style={{fontSize:10,color:T.muted,marginTop:1}}>Tap · Hold for custom amount</div></div>
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:T.violetA,border:`1px solid ${T.violet}33`,borderRadius:14,padding:'6px 12px',fontSize:11,fontWeight:700,color:T.violet,cursor:'pointer'}}>✏️ Edit All</button>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
                {quickLogs.map(item=>{const hit=tapped===item.id;return <div key={item.id} style={{position:'relative'}}>
                  <button className="quick-log-tile" onPointerDown={()=>tileDown(item)} onPointerUp={()=>tileUp(item)} onPointerLeave={()=>clearTimeout(lpTimer.current)} style={{width:'100%',background:hit?CAT[item.category||item.cat]?.a:T.card,border:`1.5px solid ${hit?CAT[item.category||item.cat]?.c+'88':T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,transform:hit?'scale(.9)':'scale(1)',transition:'all .15s cubic-bezier(.4,0,.2,1)'}}>
                    <span className="quick-log-icon" style={{fontSize:20,lineHeight:1.2}}>{item.emoji||item.e}</span>
                    <span style={{fontSize:11,fontWeight:700,color:T.text,lineHeight:1.2}}>{item.label}</span>
                    <span style={{fontSize:11,color:T.muted}}>{sym}{item.amount||item.amt}</span>
                  </button>
                  <button onClick={e=>{e.stopPropagation();setModal({type:'editQL',item});}} style={{position:'absolute',top:-5,right:-5,width:22,height:22,borderRadius:'50%',background:T.violet,border:'none',color:'#fff',fontSize:9,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(108,92,231,.5)',zIndex:2}}>✏️</button>
                </div>;})}
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:'none',border:`1.5px dashed ${T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.muted}}><span style={{fontSize:24}}>＋</span><span style={{fontSize:11,fontWeight:600}}>Add</span></button>
              </div>
            </div>
            {/* Recent */}
            <div className="home-recent" style={{padding:'22px 20px',borderRadius:24,background:T.card,border:`1px solid ${T.bdr}`}}>
              <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:4}}>🕐 Recent</div>
              <div style={{fontSize:10,color:T.muted,marginBottom:12}}>Tap a row to reveal delete</div>
              {txnGroups.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13}}><div style={{fontSize:30,marginBottom:6}}>🧾</div>No spends yet — tap a Quick Log tile or ＋ to log your first one</div>}
              {txnGroups.map(([grp,items])=><div key={grp} style={{marginBottom:18}}>
                <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:2,marginBottom:8}}>{grp.toUpperCase()}</div>
                {items.map(t=><TxnRow key={t.id} t={t} onDelete={async id=>{if(await deleteTxn(id))toast2('Transaction deleted');}} sym={sym} T={T}/>)}
              </div>)}
            </div>
            </div>
          </div>}

          {/* ── JARS ── */}
          {tab==='jars'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <div><div className="savings-page-kicker">YOUR GOALS, MADE TANGIBLE</div><div style={{fontSize:26,fontWeight:850,color:T.text,letterSpacing:'-1px'}}>Savings <span style={{color:T.violet}}>Jars</span></div><div style={{fontSize:13,color:T.muted,marginTop:5}}>{f(totalSaved,sym)} saved <span style={{opacity:.55}}>·</span> {f(totalTarget,sym)} target</div></div>
              {safe>0&&<button onClick={openSweep} style={{background:`linear-gradient(135deg,${T.mint},#00C98E)`,border:'none',borderRadius:20,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#003D2E',cursor:'pointer'}}>💸 {f(safe,sym)}</button>}
            </div>
            {txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).length>0&&<div style={{background:T.card,borderRadius:20,padding:14,marginBottom:14,border:`1px solid ${T.mint}44`}}><div style={{fontSize:13,fontWeight:800,color:T.text,marginBottom:8}}>↩️ Today’s sweeps · reversible until midnight</div>{txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).map(t=><div key={t.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:`1px solid ${T.bdr}`}}><div style={{flex:1,fontSize:12,color:T.muted}}>{t.label} · {sym}{t.amount}</div><button disabled={saving} onClick={()=>handleReverseSweep(t)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:12,padding:'6px 10px',fontSize:11,fontWeight:700,color:T.coral,cursor:'pointer'}}>Undo sweep</button></div>)}</div>}
            <div style={{background:T.card,borderRadius:22,padding:'16px 18px',marginBottom:18,border:`1px solid ${T.bdr}`}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:10,alignItems:'center'}}><span style={{fontSize:13,fontWeight:600,color:T.muted}}>Overall progress</span><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{Math.round(vaultPct)}%</span></div>
              <div style={{height:10,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${vaultPct}%`,background:`linear-gradient(90deg,${T.violet},#9B8FFB)`,borderRadius:8,transition:'width 1s'}}/></div>
            </div>
            {jars.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13,marginBottom:14}}><div style={{fontSize:30,marginBottom:6}}>🏦</div>No jars yet — create your first savings goal below</div>}
            {jars.map(j=>{const bal=j.current_balance||0;const tgt=j.target_amount||1;const pct2=Math.min(100,Math.round((bal/tgt)*100));const done=pct2>=100;const daysLeft=Math.max(0,Math.ceil((new Date(j.target_date)-new Date())/864e5));const dailyNeed=daysLeft>0?Math.ceil((tgt-bal)/daysLeft):0;
              return <div key={j.id} className="signature-jar-card" style={{background:T.card,borderRadius:26,padding:22,marginBottom:16,border:`1px solid ${done?j.color+'77':T.bdr}`,boxShadow:done?`0 12px 34px ${j.color}20`:'0 12px 34px rgba(20,24,38,.045)'}}>
                {done&&<div style={{background:j.color+'14',border:`1px solid ${j.color}33`,borderRadius:14,padding:'7px 14px',marginBottom:12,fontSize:13,fontWeight:700,color:j.color}}>🎉 Goal Reached! Congratulations!</div>}
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
                  <div className="signature-jar-icon" style={{width:58,height:58,borderRadius:20,background:`linear-gradient(145deg,${j.color}2B,${j.color}0C)`,border:`1px solid ${j.color}55`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:29,boxShadow:`inset 0 1px rgba(255,255,255,.16),0 8px 22px ${j.color}16`}}>{j.icon}</div>
                  <div style={{flex:1}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{j.name}</div><div style={{fontSize:12,color:T.muted}}>{done?'🏆 Target reached!':daysLeft>0?`🗓 ${daysLeft} days left`:'⚠️ Past target'}</div></div>
                  <div style={{background:done?j.color:j.color+'18',border:`1px solid ${j.color}3A`,borderRadius:14,padding:'5px 12px',fontSize:16,fontWeight:900,color:done?'#fff':j.color}}>{pct2}%</div>
                </div>
                <div style={{height:14,background:T.slate,borderRadius:10,overflow:'hidden',marginBottom:10}}>
                  <div style={{height:'100%',width:`${pct2}%`,background:`linear-gradient(90deg,${j.color}88,${j.color})`,borderRadius:10,position:'relative',overflow:'hidden',transition:'width 1.2s cubic-bezier(.4,0,.2,1)'}}>
                    <div style={{position:'absolute',inset:0,background:'linear-gradient(90deg,transparent 35%,rgba(255,255,255,.42) 52%,transparent 68%)',backgroundSize:'200% 100%',animation:'shimmer 2.6s infinite linear'}}/>
                  </div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
                  <div><div style={{fontSize:17,fontWeight:800,color:j.color}}>{f(bal,sym)}</div><div style={{fontSize:11,color:T.muted}}>saved</div></div>
                  <div style={{textAlign:'right'}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{f(tgt,sym)}</div><div style={{fontSize:11,color:T.muted}}>goal</div></div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>{!done&&daysLeft>0&&dailyNeed>0&&<span style={{background:T.violetA,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'4px 10px',fontSize:11,fontWeight:600,color:T.violet}}>{sym}{dailyNeed}/day</span>}</div>
                  <div style={{display:'flex',gap:8}}>{!done&&<button onClick={()=>setModal({type:'deposit',jar:j})} style={{background:`linear-gradient(135deg,${j.color},${j.color}CC)`,border:'none',borderRadius:16,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#fff',cursor:'pointer'}}>＋ Add</button>}<button onClick={()=>handleDeleteJar(j)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:16,padding:'9px 12px',fontSize:12,fontWeight:700,color:T.coral,cursor:'pointer'}}>🗑 Delete</button></div>
                </div>
              </div>;})}
            <button onClick={()=>setModal('createJar')} style={{width:'100%',padding:'16px',background:'none',border:`2px dashed ${T.bdr}`,borderRadius:24,fontSize:14,fontWeight:600,color:T.muted,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>✨ Create New Jar</button>
          </div>}

          {/* ── ANALYTICS ── */}
          {tab==='analytics'&&<div className="app-page analytics-page" style={{padding:'42px 24px 32px',background:T.bg,minHeight:'100vh',maxWidth:1180,margin:'0 auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:22}}>
              <div><div style={{fontSize:10,fontWeight:850,letterSpacing:2.4,color:T.violet,marginBottom:8}}>YOUR MONEY, IN FOCUS</div><div style={{fontSize:30,fontWeight:900,color:T.text,letterSpacing:'-1.2px',lineHeight:1.1}}>Spending insights</div><div style={{fontSize:13,color:T.muted,marginTop:8}}>Understand your habits. Make every rupee count.</div></div>
              <div style={{padding:'12px 16px',borderRadius:16,background:T.card,border:`1px solid ${T.bdr}`,minWidth:150}}><div style={{fontSize:10,fontWeight:800,letterSpacing:1.2,color:T.muted}}>SELECTED PERIOD</div><div style={{fontSize:20,fontWeight:900,color:T.text,marginTop:4}}>{aRange} days</div></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginBottom:20}}>
              <div style={{padding:'18px 20px',borderRadius:22,background:`linear-gradient(135deg,${T.violet}18,${T.card})`,border:`1px solid ${T.violet}35`,position:'relative',overflow:'hidden'}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>TOTAL SPENDING</div><div style={{fontSize:27,fontWeight:900,letterSpacing:'-.8px',color:T.text,marginTop:8}}>{f(analyticsTotal,sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Across the selected period</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>CATEGORIES USED</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{catTotals.length}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Where your money went</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>DAILY AVERAGE</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{f(analyticsTotal/Math.max(1,aRange),sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Average per calendar day</div></div>
            </div>
            <div style={{fontSize:12,color:T.muted,marginBottom:10}}>Choose a time window · figures update with your transactions</div><div style={{display:'flex',gap:7,marginBottom:18}}>{[7,30,90].map(days=><button key={days} type="button" aria-pressed={aRange===days} onClick={()=>setARange(days)} style={{flex:1,minHeight:42,padding:'9px 8px',borderRadius:12,border:`1px solid ${aRange===days?T.violet:T.bdr}`,background:aRange===days?T.violetA:T.card,color:aRange===days?T.violet:T.muted,fontSize:12,fontWeight:800,cursor:'pointer',transition:'background .18s,border-color .18s,color .18s'}}>{days} days</button>)}</div>
            <div style={{display:'flex',background:T.slate,borderRadius:18,padding:4,marginBottom:20}}>
              {[{id:'bar',l:'📊 Bar'},{id:'donut',l:'🍩 Donut'},{id:'funnel',l:'🔻 Funnel'}].map(v=><button key={v.id} aria-pressed={aView===v.id} onClick={()=>setAView(v.id)} style={{flex:1,padding:'9px 4px',border:'none',borderRadius:14,background:aView===v.id?T.card:'none',fontSize:12,fontWeight:700,color:aView===v.id?T.violet:T.muted,cursor:'pointer',transition:'all .25s',boxShadow:aView===v.id?'0 2px 8px rgba(108,92,231,.12)':'none'}}>{v.l}</button>)}
            </div>
            <div style={{background:T.card,borderRadius:26,padding:'22px 18px',marginBottom:22,border:`1px solid ${T.bdr}`,boxShadow:'0 14px 38px rgba(12,18,32,.045)'}}>
              {aView==='bar'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Daily spending — last {aRange} days</div>
                {analyticsTotal===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No expense records in this period yet. Add an expense and the chart will update automatically.</div>:<ResponsiveContainer width="100%" height={220}><BarChart data={barData} barSize={aRange===7?28:12} margin={{top:4,right:12,bottom:0,left:0}}>
                  <XAxis dataKey="name" tick={{fontSize:10,fill:T.muted}} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fontSize:9,fill:T.muted}} axisLine={false} tickLine={false} tickFormatter={v=>`${sym}${v}`} width={42}/>
                  <Tooltip formatter={v=>[f(v,sym),'Spent']} contentStyle={{borderRadius:14,border:`1px solid ${T.bdr}`,fontSize:12,background:T.card,color:T.text}}/>
                  <Bar dataKey="spend" radius={[8,8,0,0]}>{barData.map((e,i)=><Cell key={i} fill={e.isToday?T.violet:T.violet+'77'}/>)}</Bar>
                </BarChart></ResponsiveContainer>}</>}
              {aView==='donut'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Spending by category</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending yet. Your breakdown will appear here.</div>:<ResponsiveContainer width="100%" height={220}><PieChart><Pie data={catTotals} cx="50%" cy="50%" innerRadius={55} outerRadius={82} dataKey="value" paddingAngle={3}>{catTotals.map((_,i)=><Cell key={i} fill={C6[i%C6.length]}/>)}</Pie><Tooltip content={<PremiumChartTooltip sym={sym}/>} cursor={false} wrapperStyle={{zIndex:40,outline:'none'}}/></PieChart></ResponsiveContainer>}
                <div style={{display:'flex',flexWrap:'wrap',gap:8,padding:'0 8px'}}>{catTotals.map((c,i)=><div key={c.name} style={{display:'flex',alignItems:'center',gap:4}}><div style={{width:8,height:8,borderRadius:'50%',background:C6[i%C6.length]}}/><span style={{fontSize:11,color:T.muted}}>{c.name}</span></div>)}</div></>}
              {aView==='funnel'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:14,paddingLeft:8}}>Spending pyramid</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending to display yet.</div>:catTotals.map((cat,i)=>{const tot=catTotals.reduce((s,c)=>s+c.value,0);const w=Math.max(15,(cat.value/(catTotals[0]?.value||1))*100);const col=C6[i%C6.length];
                  return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:56,fontSize:11,fontWeight:600,color:T.muted,textAlign:'right',flexShrink:0}}>{CAT[cat.name]?.e} {cat.name}</div>
                    <div style={{flex:1,height:28,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${w}%`,background:`linear-gradient(90deg,${col}66,${col})`,borderRadius:8,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:8,transition:'width .8s cubic-bezier(.4,0,.2,1)'}}><span style={{fontSize:10,fontWeight:700,color:'#fff'}}>{f(cat.value,sym)}</span></div></div>
                    <div style={{width:32,fontSize:11,fontWeight:800,color:col,flexShrink:0,textAlign:'right'}}>{Math.round((cat.value/tot)*100)}%</div>
                  </div>;})}
              </>}
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:14}}><div><div style={{fontSize:10,fontWeight:850,letterSpacing:1.8,color:T.violet,marginBottom:5}}>SPENDING BREAKDOWN</div><div style={{fontSize:18,fontWeight:850,color:T.text,letterSpacing:'-.4px'}}>Top categories</div></div><div style={{fontSize:11,color:T.muted}}>{catTotals.length} categories</div></div>
            {catTotals.slice(0,5).map(cat=>{const cfg=CAT[cat.name]||CAT.Other;const tot=catTotals.reduce((s,c)=>s+c.value,0);return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',marginBottom:8,background:T.card,borderRadius:20,border:`1px solid ${T.bdr}`}}>
              <div style={{width:40,height:40,borderRadius:13,background:cfg.a,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18}}>{cfg.e}</div>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:T.text}}>{cat.name}</div><div style={{height:4,background:T.slate,borderRadius:4,marginTop:5}}><div style={{height:'100%',width:`${Math.round((cat.value/catTotals[0].value)*100)}%`,background:cfg.c,borderRadius:4}}/></div></div>
              <div style={{textAlign:'right'}}><div style={{fontSize:14,fontWeight:800,color:T.text}}>{f(cat.value,sym)}</div><div style={{fontSize:11,color:T.muted}}>{Math.round((cat.value/tot)*100)}%</div></div>
            </div>;})}
          </div>}

          {/* ── PROFILE ── */}
          {tab==='profile'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{borderRadius:30,padding:'30px 26px',marginBottom:18,color:'#fff',textAlign:'center',position:'relative'}}>
              <button onClick={()=>setModal('editProfile')} style={{position:'absolute',top:16,right:16,background:'rgba(255,255,255,.2)',border:'1px solid rgba(255,255,255,.3)',borderRadius:12,padding:'6px 12px',color:'#fff',fontSize:12,fontWeight:700,cursor:'pointer'}}>✏️ Edit</button>
              {userAvatar
                ? <img src={userAvatar} alt="avatar" style={{width:76,height:76,borderRadius:'50%',border:'3px solid rgba(255,255,255,.3)',margin:'0 auto 12px',display:'block'}}/>
                : <div style={{width:76,height:76,borderRadius:'50%',background:'rgba(255,255,255,.18)',border:'3px solid rgba(255,255,255,.3)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:38,margin:'0 auto 12px'}}>🎓</div>}
              <div style={{fontSize:22,fontWeight:900}}>{settings?.name||userEmail?.split('@')[0]||'Your profile'}</div>
              <div style={{fontSize:13,opacity:.82,marginTop:3}}>{settings?.course} {settings?.branch?`· ${settings.branch}`:''}</div>
              <div style={{display:'inline-block',background:'rgba(255,255,255,.18)',borderRadius:22,padding:'6px 18px',marginTop:14,fontSize:13,fontWeight:700}}>Level {Math.min(15,Math.floor(totalSaved/1000)+1)} Campus Saver ✨</div>
              <div style={{marginTop:12}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:11,opacity:.75,marginBottom:6}}><span>{totalSaved%1000} XP</span><span>1,000 → Level {Math.min(15,Math.floor(totalSaved/1000)+2)}</span></div>
                <div style={{height:7,background:'rgba(255,255,255,.18)',borderRadius:4}}><div style={{height:'100%',width:`${((totalSaved%1000)/1000)*100}%`,background:'rgba(255,255,255,.85)',borderRadius:4,transition:'width 1s'}}/></div>
              </div>
            </div>
            <div className="profile-stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:10,marginBottom:22}}>
              <StatCard emoji="🔥" label="Day Streak" value={streak} color={T.amber} T={T}/>
              <StatCard emoji="💰" label="Total Saved" value={f(totalSaved,sym)} color={T.mint} T={T}/>
              <StatCard emoji="🏆" label="Badges" value={`${mergedBadges.filter(b=>b.earned).length}/${mergedBadges.length}`} color={T.violet} T={T}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>🏅 Achievements</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:20}}>
              {(showAllBadges?mergedBadges:mergedBadges.slice(0,3)).map(b=><button key={b.id} onClick={()=>setModal({type:'badge',badge:{badge_id:b.id,progress:b.progress,earned_at:b.earned?new Date().toISOString():null}})} style={{background:b.earned?T.card:T.slate,borderRadius:20,padding:'14px 8px',textAlign:'center',border:`1.5px solid ${b.earned?T.violet+'2A':T.bdr}`,opacity:b.earned?1:.58,boxShadow:b.earned?`0 3px 14px ${T.violet}12`:'none',cursor:'pointer',position:'relative'}}>
                <div style={{fontSize:28,marginBottom:5,filter:b.earned?'none':'grayscale(.6)'}}>{b.e}</div>
                <div style={{fontSize:10,fontWeight:700,color:b.earned?T.text:T.muted,lineHeight:1.3,marginBottom:b.earned?0:6}}>{b.name}</div>
                {!b.earned&&<div style={{height:4,background:T.bdr,borderRadius:4,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.round((b.progress/(b.goal||1))*100)}%`,background:T.violet,borderRadius:4}}/></div>}
                {b.earned&&<div style={{position:'absolute',top:6,right:6,width:16,height:16,borderRadius:'50%',background:T.mint,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,color:'#003D2E',fontWeight:800}}>✓</div>}
              </button>)}
            </div>
            {mergedBadges.length>3&&<button onClick={()=>setShowAllBadges(v=>!v)} style={{width:'100%',marginTop:-8,marginBottom:20,padding:'11px 14px',borderRadius:14,border:`1px solid ${T.violet}44`,background:T.violetA,color:T.violet,fontSize:13,fontWeight:800,cursor:'pointer'}}>{showAllBadges?'Show less':`View all ${mergedBadges.length} achievements ↓`}</button>}
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>⚙️ Preferences</div>
            <div style={{background:T.card,borderRadius:18,padding:16,marginBottom:10,border:`1px solid ${T.bdr}`}}><div style={{fontSize:11,fontWeight:800,color:T.muted,marginBottom:10}}>APPEARANCE</div><div style={{display:'flex',gap:7}}>{[{id:'light',label:'☀️ Light'},{id:'dark',label:'🌙 Dark'},{id:'system',label:'🖥 System'}].map(opt=><button key={opt.id} onClick={()=>setThemePreference(opt.id)} style={{flex:1,padding:'10px 5px',background:themePreference===opt.id?T.violet:T.slate,color:themePreference===opt.id?'#fff':T.muted,border:`1.5px solid ${themePreference===opt.id?T.violet:T.bdr}`,borderRadius:13,fontSize:11,fontWeight:700,cursor:'pointer'}}>{opt.label}</button>)}</div><div style={{fontSize:11,color:T.muted,marginTop:8}}>System follows your device appearance setting.</div></div>
            <SettingRow label="Daily Budget Limit" field="daily_limit" type="number" value={dailyLimit} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Monthly Budget" field="monthly_budget" type="number" value={settings?.monthly_budget??15000} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow field="currency" type="currency" value={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Notifications" field="notifications" type="toggle" value={settings?.notifications??true} T={T} onChange={handleSettingChange}/>
            {/* Sign out */}
            <button onClick={onSignOut} style={{width:'100%',marginTop:20,padding:'14px',background:'none',border:`1.5px solid ${T.coral}44`,borderRadius:18,fontSize:14,fontWeight:700,color:T.coral,cursor:'pointer'}}>Sign Out</button>
            <div style={{fontSize:11,color:T.muted,textAlign:'center',marginTop:10}}>{userEmail}</div>
          </div>}

        </div>

        {/* FAB */}
        <button className="app-fab" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})} style={{position:'fixed',bottom:78,right:'max(16px, calc((100vw - 430px)/2 + 16px))',width:50,height:50,borderRadius:'50%',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',color:'#fff',fontSize:23,cursor:'pointer',boxShadow:`0 6px 24px ${T.violet}66`,zIndex:90,display:'flex',alignItems:'center',justifyContent:'center'}}>＋</button>
        <BottomNav tab={tab} setTab={setTab} T={T}/>

        {/* ── MODALS ── */}
        {modal?.type==='limitReached'&&<COverlay onClose={()=>setModal(null)}><div style={{background:T.card,width:'100%',maxWidth:380,borderRadius:28,padding:24,animation:'popIn .3s ease'}} onClick={e=>e.stopPropagation()}><div style={{fontSize:38,textAlign:'center',marginBottom:8}}>🪙</div><div style={{fontSize:19,fontWeight:900,color:T.text,textAlign:'center',marginBottom:8}}>Daily limit reached</div><div style={{fontSize:13,color:T.muted,textAlign:'center',lineHeight:1.6,marginBottom:16}}>You have used all your available money for today. Add money to your daily budget before recording another expense.</div><div style={{background:T.inBg,borderRadius:14,padding:12,marginBottom:16,textAlign:'center'}}><div style={{fontSize:10,color:T.muted,fontWeight:700}}>AVAILABLE TODAY</div><div style={{fontSize:22,fontWeight:900,color:T.coral}}>{sym}{Math.round(safe*100)/100}</div></div><button onClick={()=>setModal({type:'txn',initCat:'Income',initLbl:'Money added'})} style={{width:'100%',padding:14,background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:16,fontSize:14,fontWeight:800,color:'#fff',cursor:'pointer',marginBottom:8}}>＋ Add money first</button><button onClick={()=>setModal(null)} style={{width:'100%',padding:11,background:'none',border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:13,color:T.muted,cursor:'pointer'}}>Cancel</button></div></COverlay>}
        {modal?.type==='txn'&&<TxnModal onClose={()=>setModal(null)} onAdd={handleAddTxn} T={T} sym={sym} initCat={modal.initCat} initAmt={modal.initAmt} initLbl={modal.initLbl}/>} 
        {modal==='sweep'&&<SweepModal safe={safe} jars={jars} onSweep={handleSweep} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal?.type==='deposit'&&<DepositModal jar={modal.jar} onDeposit={handleDeposit} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal==='createJar'&&<CreateJarModal onClose={()=>setModal(null)} onCreate={handleCreateJar} T={T}/>}
        {modal?.type==='editQL'&&<QLEditModal item={modal.item} onSave={handleSaveQL} onDelete={handleDeleteQL} onClose={()=>setModal(null)} T={T}/>}
        {modal?.type==='badge'&&<BadgeModal badge={modal.badge} meta={BADGES_META.find(m=>m.id===modal.badge.badge_id)} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editProfile'&&<ProfileEditModal settings={settings} onSave={p=>{updateSettings(p);toast2('Profile saved!');}} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editLimit'&&<LimitModal current={dailyLimit} onSave={(lim,boost)=>{handleSaveLimitBoost(lim,boost);setModal(null);}} onClose={()=>setModal(null)} T={T} sym={sym}/>}
        {modal==='timeline'&&<div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'flex-end'}} onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)',margin:'0 auto'}}>
            <MHead title="Today's Timeline" onClose={()=>setModal(null)} T={T}/>
            <div style={{padding:'0 20px 36px',maxHeight:'60vh',overflowY:'auto'}}>
              {txns.filter(t=>isToday(t.created_at||t.ts)).sort((a,b)=>new Date(a.created_at||a.ts)-new Date(b.created_at||b.ts)).map((t,i,arr)=>{const cfg=CAT[t.category||t.cat]||CAT.Other;return <div key={t.id} style={{display:'flex',gap:12,position:'relative',marginBottom:i===arr.length-1?0:16}}>
                {i<arr.length-1&&<div style={{position:'absolute',left:19,top:42,bottom:-16,width:2,background:T.bdr}}/>}
                <div style={{width:40,height:40,borderRadius:13,background:cfg.a,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,zIndex:1}}>{cfg.e}</div>
                <div style={{flex:1}}><div style={{display:'flex',justifyContent:'space-between'}}><span style={{fontSize:14,fontWeight:600,color:T.text}}>{t.label}</span><span style={{fontSize:14,fontWeight:800,color:t.type==='expense'?T.coral:T.mint}}>{t.type==='expense'?'-':'+'}{sym}{t.amount||t.amt}</span></div><div style={{fontSize:11,color:T.muted}}>{t.category||t.cat} · {hm(t.created_at||t.ts)}</div></div>
              </div>;})}
            </div>
          </div>
        </div>}

        {!settings?.onboarded&&<Onboarding settings={settings} onDone={p=>updateSettings(p)} T={T}/>}
        {confetti&&<Confetti milestone={confetti.milestone} onDone={()=>setConfetti(null)}/>}
        {toast&&<Toast msg={toast} T={T} onDone={()=>setToast(null)}/>}
      </div>
    </div>
  </>;
}
,sym:'CAfunction SettingRow({label,value,prefix='',field,type,T,onChange}){
  const [editing,setEditing]=useState(false);const [val,setVal]=useState(String(value));
  if(type==='currency')return <CurrencyPicker value={value} T={T} onSelect={sym=>onChange(field,sym)}/>;
  if(type==='toggle')return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${T.bdr}`}}>
    <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
    <button onClick={()=>onChange(field,!value)} style={{width:48,height:26,borderRadius:13,border:'none',cursor:'pointer',background:value?T.mint:'#CCC',position:'relative',transition:'background .3s'}}><div style={{position:'absolute',top:3,left:value?22:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .3s'}}/></button>
  </div>;
  return <div style={{padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${editing?T.violet:T.bdr}`,transition:'border .2s'}}>
    {editing?<div style={{display:'flex',gap:8,alignItems:'center'}}><div style={{flex:1}}><div style={{fontSize:10,fontWeight:700,color:T.violet,marginBottom:4}}>{label?.toUpperCase()}</div><input type={type||'text'} value={val} onChange={e=>setVal(e.target.value)} autoFocus style={{width:'100%',padding:'8px 0',background:'none',border:'none',fontSize:18,fontWeight:800,color:T.violet,outline:'none'}}/></div>
      <button onClick={()=>{const n=type==='number'?parseFloat(val):val;if(n)onChange(field,n);setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.mintA,border:`1px solid ${T.mint}33`,color:'#007A5E',fontSize:18,cursor:'pointer'}}>✓</button>
      <button onClick={()=>{setVal(String(value));setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.coralA,border:`1px solid ${T.coral}33`,color:T.coral,fontSize:18,cursor:'pointer'}}>✕</button>
    </div>:<div onClick={()=>setEditing(true)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',cursor:'pointer'}}>
      <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
      <div style={{display:'flex',alignItems:'center',gap:6}}><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{prefix}{value}</span><span style={{fontSize:11,color:T.muted}}>✏️</span></div>
    </div>}
  </div>;
}

/* ── FIRST-RUN WELCOME (shown once per new account) ─────────── */
function Onboarding({settings,onDone,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const [limit,setLimit]=useState(String(settings?.daily_limit||500));
  const [monthly,setMonthly]=useState(String(settings?.monthly_budget||15000));
  const [currency,setCurrency]=useState(settings?.currency||'₹');
  const ok=name.trim()&&parseFloat(limit)>0&&parseFloat(monthly)>0;
  const box={width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'};
  const lbl={fontSize:10,fontWeight:700,color:T.muted,marginBottom:5};
  return <div style={{position:'fixed',inset:0,zIndex:300,background:T.bg,overflowY:'auto'}}>
    <div style={{maxWidth:430,margin:'0 auto',padding:'48px 20px 40px'}}>
      <div style={{fontSize:44,marginBottom:8}}>👋</div>
      <div style={{fontSize:24,fontWeight:900,color:T.text}}>Welcome! Let's set you up</div>
      <div style={{fontSize:14,color:T.muted,margin:'6px 0 22px'}}>Your account starts fresh — only you can see this data.</div>
      <div style={{display:'flex',flexDirection:'column',gap:14}}>
        <div><div style={lbl}>YOUR NAME</div><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={box}/></div>
        <div style={{display:'flex',gap:10}}>
          <div style={{flex:1}}><div style={lbl}>COURSE</div><input value={course} onChange={e=>setCourse(e.target.value)} placeholder="BTech" style={box}/></div>
          <div style={{flex:1}}><div style={lbl}>BRANCH</div><input value={branch} onChange={e=>setBranch(e.target.value)} placeholder="Data Science" style={box}/></div>
        </div>
        <div><div style={lbl}>CURRENCY</div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{CURRENCIES.map(c=><button key={c.sym} onClick={()=>setCurrency(c.sym)} style={{padding:'8px 14px',background:currency===c.sym?T.violet:T.slate,color:currency===c.sym?'#fff':T.muted,border:`1.5px solid ${currency===c.sym?T.violet:T.bdr}`,borderRadius:14,fontSize:13,fontWeight:700,cursor:'pointer'}}>{c.label}</button>)}</div></div>
        <div><div style={lbl}>DAILY SPENDING LIMIT</div><input type="number" value={limit} onChange={e=>setLimit(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <div><div style={lbl}>MONTHLY BUDGET</div><input type="number" value={monthly} onChange={e=>setMonthly(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <button disabled={!ok} onClick={()=>onDone({name:name.trim(),course:course.trim(),branch:branch.trim(),currency,daily_limit:parseFloat(limit),monthly_budget:parseFloat(monthly),onboarded:true})} style={{marginTop:6,padding:'16px',background:ok?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#ccc',border:'none',borderRadius:20,fontSize:16,fontWeight:700,color:ok?'#fff':'#999',cursor:ok?'pointer':'not-allowed'}}>Start saving 🚀</button>
      </div>
    </div>
  </div>;
}

/* ── MODAL: PROFILE EDIT ────────────────────────────────────── */
function ProfileEditModal({settings,onSave,onClose,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const fields=[{lbl:'FULL NAME',v:name,set:setName,ph:'Your name'},{lbl:'COURSE',v:course,set:setCourse,ph:'e.g. BTech, BSc'},{lbl:'BRANCH / MAJOR',v:branch,set:setBranch,ph:'e.g. Data Science, CS'}];
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 36px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="Edit Profile" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px',display:'flex',flexDirection:'column',gap:14}}>
      {fields.map(r=><div key={r.lbl}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>{r.lbl}</div>
        <input placeholder={r.ph} value={r.v} onChange={e=>r.set(e.target.value)} style={{width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>)}
      <button onClick={()=>{onSave({name:name.trim(),course:course.trim(),branch:branch.trim()});onClose();}} style={{padding:'15px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer'}}>Save Profile</button>
    </div>
  </div></BSOverlay>;
}

function PremiumChartTooltip({ active, payload, sym }) {
  if (!active || !payload?.length) return null;
  const point = payload[0];
  return <div style={{minWidth:116,padding:'11px 14px',borderRadius:13,background:'#10131A',border:'1px solid rgba(255,255,255,.16)',boxShadow:'0 12px 32px rgba(0,0,0,.42)',color:'#F7F7FB',pointerEvents:'none'}}>
    <div style={{fontSize:11,fontWeight:700,color:'#C8C3D8',marginBottom:5}}>{point.name || point.payload?.name || 'Category'}</div>
    <div style={{fontSize:15,fontWeight:850,color:'#FFFFFF',fontVariantNumeric:'tabular-nums'}}>{f(point.value,sym)}</div>
  </div>;
}

/* ══════════════════════════════════════════════════════════════
   MAIN APP COMPONENT
══════════════════════════════════════════════════════════════ */
export default function MainApp({ onSignOut, userEmail, userAvatar, accountCreatedAt }) {
  /* ── store ── */
  const { txns, jars, quickLogs, settings,
          addTxn, deleteTxn, addJar, deleteJar, saveSavings,
          setQuickLogs, updateSettings, error, clearError } = useStore();

  /* ── local UI state ── */
  const [themePreference, setThemePreference] = useState(() => localStorage.getItem('sst-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const dark = themePreference === 'dark' || (themePreference === 'system' && systemDark);
  const [tab,     setTab    ] = useState('home');
  const [modal,   setModal  ] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingsLock = useRef(false);
  const [aView,   setAView  ] = useState('bar');
  const [aRange, setARange] = useState(7);
  const [tapped,  setTapped ] = useState(null);
  const [confetti,setConfetti]= useState(null);
  const [toast,   setToast  ] = useState(null);
  const [showAllBadges, setShowAllBadges] = useState(false);
  const [localDayKey, setLocalDayKey] = useState(() => dateKey(new Date()));

  // Refresh the budget boundary at local midnight, and when a sleeping tab wakes.
  useEffect(() => {
    const refreshDay = () => setLocalDayKey(dateKey(new Date()));
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(refreshDay, Math.max(250, nextMidnight.getTime() - now.getTime() + 250));
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [localDayKey]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = e => setSystemDark(e.matches);
    setSystemDark(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => { localStorage.setItem('sst-theme', themePreference); }, [themePreference]);

  const T   = useMemo(() => makeT(dark), [dark]);
  const sym = settings?.currency ?? '₹';

  /* ── computed ── */
  const dailyLimit = settings?.daily_limit ?? 500;
  const budget = useMemo(() => calculateDailyBudget({
    transactions: txns,
    dailyLimit,
    accountCreatedAt,
    settingsCreatedAt: settings?.created_at,
    now: new Date(),
  }), [txns,dailyLimit,accountCreatedAt,settings?.created_at,localDayKey]);
  const todaySpend = budget.todaySpend;
  const todayIncome = budget.todayIncome;
  const rolloverBalance = budget.rolloverBalance;
  const availableBudget = budget.availableBudget;
  const safe = budget.remaining;
  const { streak, zeroDay } = useMemo(()=>{
    const ex = txns.filter(t=>t.type==='expense');
    if(!ex.length) return {streak:0,zeroDay:false};
    const first = new Date(Math.min(...ex.map(t=>new Date(t.created_at||t.ts).getTime()))); first.setHours(0,0,0,0);
    const spentOn = d => ex.filter(t=>dayOf(t.created_at||t.ts)===d.toDateString()).reduce((a,t)=>a+(t.amount||0),0);
    let n=0, zero=false;
    for(let i=0;i<365;i++){
      const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      if(d<first) break;
      const sp=spentOn(d);
      if(i>0 && sp===0) zero=true;
      if(sp<=dailyLimit*0.5) n++;
      else if(i===0) continue;   // today still in progress — don't break the streak yet
      else break;
    }
    return {streak:n,zeroDay:zero};
  },[txns,dailyLimit]);
  const totalSaved = useMemo(() => jars.reduce((s,j) => s+(j.current_balance||0), 0), [jars]);
  const totalTarget= useMemo(() => jars.reduce((s,j) => s+(j.target_amount||0), 0), [jars]);
  const vaultPct   = useMemo(() => totalTarget>0 ? (totalSaved/totalTarget)*100 : 0, [totalSaved,totalTarget]);

  const expenseTxns=useMemo(()=>txns.filter(t=>t.type==='expense'),[txns]);
  // One shared date-filtered dataset drives every analytics visualization and KPI.
  const periodAnalytics=useMemo(()=>buildPeriodAnalytics(expenseTxns,aRange,new Date()),[expenseTxns,aRange,localDayKey]);
  const catTotals=periodAnalytics.catTotals;
  const barData=periodAnalytics.barData;
  const analyticsTotal=periodAnalytics.total;
  const txnGroups = useMemo(()=>{
    const g={};txns.slice(0,40).forEach(t=>{const l=dayLabel(t.created_at||t.ts);(g[l]=g[l]||[]).push(t);});
    return Object.entries(g);
  },[txns]);
  const forecast = useMemo(()=>{
    const now=new Date();const dom=now.getDate();const dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    const mSpend=txns.filter(t=>{const d=new Date(t.created_at||t.ts);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()&&t.type==='expense';}).reduce((s,t)=>s+(t.amount||t.amt||0),0);
    if(!dom||!mSpend)return null;const avg=mSpend/dom;const projected=Math.round(mSpend+avg*(dim-dom));
    const monthlyBudget=settings?.monthly_budget??15000;
    if(projected<=monthlyBudget)return {text:`On track to save ${sym}${monthlyBudget-projected} this month 🎯`,isGood:true};
    return {text:`At this rate, you'll overspend by ${sym}${projected-monthlyBudget} this month ⚠️`,isGood:false};
  },[txns,settings]);

  /* ── merged badges (meta + store) ── */
  const mergedBadges = useMemo(() => {
    const expenses = txns.filter(t=>t.type==='expense');
    const sweeps = txns.filter(t=>t.type==='eodSweep');
    const categories = new Set(expenses.map(t=>t.category||t.cat));
    const hasDeposit = txns.some(t=>t.type==='vaultDeposit');
    const monthlySpend = expenses.filter(t=>{const d=new Date(t.created_at||t.ts),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).reduce((sum,t)=>sum+(t.amount||t.amt||0),0);
    const prog = {
      b1:expenses.length?1:0,b2:Math.min(3,streak),b3:jars.length?1:0,b4:zeroDay?1:0,
      b5:Math.min(5,sweeps.length),b6:Math.min(7,streak),b7:Math.min(10,expenses.length),
      b8:Math.min(50,expenses.length),b9:Math.min(500,totalSaved),b10:Math.min(5000,totalSaved),
      b11:Math.min(4,categories.size),b12:Math.min(3,jars.length),
      b13:jars.some(j=>(j.current_balance||0)>=(j.target_amount||Infinity))?1:0,
      b14:Math.min(10,sweeps.length),b15:Math.min(30,streak),b16:Math.min(100,expenses.length),
      b17:hasDeposit?1:0,b18:settings?.monthly_budget>0&&expenses.length>0&&monthlySpend<=settings.monthly_budget?1:0,
    };
    return BADGES_META.map(m=>({...m,progress:Math.min(m.goal,prog[m.id]||0),earned:(prog[m.id]||0)>=m.goal}));
  },[txns,jars,streak,zeroDay,totalSaved,settings]);

  /* ── actions ── */
  const toast2 = msg => { setToast(msg); setTimeout(()=>setToast(null),2800); };
  useEffect(()=>{ if(error){ toast2(error); clearError(); } },[error]);
  const openSweep = () => { if(!jars.length){ toast2('Create a savings jar first'); return; } if(safe<=0){ toast2('Nothing left to sweep today'); return; } setModal('sweep'); };

  const lpTimer = useRef(null); const lpFired = useRef(false);
  const tileDown = item => { lpFired.current=false; lpTimer.current=setTimeout(()=>{ lpFired.current=true; setModal({type:'txn',initCat:item.category||item.cat,initAmt:String(item.amount||item.amt),initLbl:item.label}); },600); };
  const tileUp   = item => { clearTimeout(lpTimer.current); if(!lpFired.current) { const ok=handleAddTxn({amount:item.amount||item.amt,category:item.category||item.cat,label:item.label,type:'expense'}); if(ok){setTapped(item.id);setTimeout(()=>setTapped(null),400);} } };

  const checkMilestones = (jarId, oldBal, newBal, target) => {
    for(const ms of [25,50,75,100]){
      if(Math.floor((oldBal/target)*100)<ms && Math.floor((newBal/target)*100)>=ms){
        setConfetti({milestone:ms}); break;
      }
    }
  };

  const handleAddTxn = data => {
    if(data.type==='expense' && data.amount>safe){
      setModal({type:'limitReached',attemptedAmount:data.amount});
      return false;
    }
    addTxn(data);
    if(data.type==='income') toast2(`💵 ${sym}${data.amount} added to today's budget!`);
    else toast2(`✅ ${sym}${data.amount} logged to ${data.category}`);
    return true;
  };
  const commitSavings = async (kind, entries, reverseId, onSaved) => {
    if (savingsLock.current) return;
    savingsLock.current = true;
    setSaving(true);
    try {
      const result = await saveSavings(kind, entries, reverseId);
      for (const saved of result.jars) {
        const previous = jars.find(j => j.id === saved.id);
        if (previous && kind !== 'reverse') {
          checkMilestones(saved.id, previous.current_balance, Number(saved.current_balance), saved.target_amount);
        }
      }
      onSaved();
    } catch {
      toast2('Could not confirm the save. Refresh and check your jar before retrying.');
    } finally {
      setSaving(false);
      savingsLock.current = false;
    }
  };
  const handleDeposit = (jarId, amount) => {
    if (!Number.isFinite(amount) || amount < 0.01) return;
    commitSavings('vaultDeposit', [{jar_id:jarId, amount}], null, () => {
      setModal(null);
      toast2(f(amount,sym) + ' added to your jar.');
    });
  };
  const handleSweep = amounts => {
    const entries = Object.entries(amounts).filter(([,value]) => Number(value) > 0)
      .map(([jar_id,value]) => ({jar_id, amount:Number(value)}));
    const total = entries.reduce((sum,entry) => sum + Math.round(entry.amount * 100), 0) / 100;
    if (!entries.length || total > Math.round(safe * 100) / 100) return;
    commitSavings('eodSweep', entries, null, () => {
      setModal(null);
      toast2(f(total,sym) + ' saved across your jars. You can undo it today.');
    });
  };
  const handleReverseSweep = sweep => {
    if (!sweep.jar_id || !isToday(sweep.created_at || sweep.ts)) {
      toast2('Only today’s sweeps can be reversed.');
      return;
    }
    commitSavings('reverse', [], sweep.id, () => toast2(f(sweep.amount,sym) + ' returned to today’s budget.'));
  };
  const handleDeleteJar = jar => {
    if(!window.confirm(`Delete “${jar.name}”? Its saved balance (${sym}${jar.current_balance||0}) will be removed from this tracker. This cannot be undone.`))return;
    deleteJar(jar.id);toast2(`“${jar.name}” deleted.`);
  };
  const handleSaveQL = updated => {
    const next = updated.id
      ? quickLogs.map(q => q.id===updated.id ? {...q,...updated} : q)
      : [...quickLogs, {...updated, id:crypto.randomUUID()}];
    setQuickLogs(next); toast2('Quick log saved!'); setModal(null);
  };
  const handleDeleteQL = id => { setQuickLogs(quickLogs.filter(q=>q.id!==id)); setModal(null); toast2('Shortcut deleted'); };
  const handleCreateJar = jar => { addJar({...jar,id:crypto.randomUUID(),position:jars.length}); toast2('✨ New jar created!'); };
  const handleSaveLimitBoost = (newLimit, boost) => {
    updateSettings({daily_limit:newLimit});
    if(boost>0) addTxn({amount:boost,category:'Income',label:'Income boost',type:'income'});
    toast2('Daily limit updated!');
  };
  const handleSettingChange = (field, value) => { updateSettings({[field]:value}); toast2('Setting updated!'); };

  /* ── RENDER TABS ── */
  const pct = availableBudget>0?Math.round((safe/availableBudget)*100):0;
  const lpTimerRef = useRef(null);

  return <>
    <style>{CSS}</style>
    <div style={{background:T.bg,minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center'}}>
      <div className="app-shell" style={{'--app-bg':T.bg,'--app-accent':T.violet,'--ui-border':T.bdr,'--ui-radius-card':'16px','--ui-radius-control':'11px','--ui-control-height':'42px','--ui-text-xs':'11px','--ui-space-1':'4px','--ui-space-2':'8px','--ui-space-3':'12px','--ui-space-4':'16px','--ui-shadow-card':'0 8px 24px rgba(10,18,30,.035)',width:'100%',minHeight:'100dvh',position:'relative',background:T.bg}}>
        <DesktopNav tab={tab} setTab={setTab} T={T}/>
        <div className="app-content">

          {/* ── HOME ── */}
          {tab==='home'&&<div className="app-page" style={{background:T.bg,minHeight:'100vh'}}>
            <div className="home-dashboard-grid">
            <div className="home-hero home-financial-hero" style={{padding:'38px 22px 0',background:`radial-gradient(ellipse at 12% 0%,${T.violet}20,transparent 44%),radial-gradient(ellipse at 92% 12%,${T.mint}15,transparent 38%)`}}>
              {/* Time + dark mode */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <span style={{fontSize:18,fontWeight:800,background:`linear-gradient(135deg,${T.violet},${T.mint})`,WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}</span>
                  <button onClick={()=>setModal('timeline')} style={{background:T.slate,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:T.muted}}>📋 Timeline</button>
                </div>
                <button onClick={()=>setThemePreference(dark?'light':'dark')} style={{width:36,height:36,borderRadius:12,background:T.slate,border:`1px solid ${T.bdr}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,cursor:'pointer'}}>{dark?'☀️':'🌙'}</button>
              </div>
              {/* Greeting */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
                <div>
                  <div style={{fontSize:12,color:T.muted,fontWeight:500}}>{new Date().toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'})}</div>
                  <div style={{fontSize:20,fontWeight:800,color:T.text}}>👋 Hey, {settings?.name?.split(' ')[0]||'there'}!</div>
                </div>
                <div style={{display:'flex',gap:7,marginTop:4}}>
                  <div style={{background:T.amber+'1C',border:`1.5px solid ${T.amber}44`,borderRadius:20,padding:'5px 11px',fontSize:13,fontWeight:700,color:'#A36A00',display:'flex',alignItems:'center',gap:3}}>🔥{streak}</div>
                  <button onClick={openSweep} style={{background:T.mint+'1C',border:`1.5px solid ${T.mint}44`,borderRadius:20,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:'#007A5E'}}>💸 Sweep</button>
                </div>
              </div>
              {/* Gauge card */}
              <div style={{background:T.card,borderRadius:28,padding:'18px 16px 20px',boxShadow:'0 4px 28px rgba(108,92,231,.10)',border:`1px solid ${T.bdr}`,marginBottom:16}}>
                <div className="today-brief">
                  <div className="today-brief-top">
                    <div>
                      <p className="today-eyebrow">YOUR DAILY SPENDING PLAN</p>
                      <h1>Safe to spend today</h1>
                    </div>
                    <span className="today-percent">{pct}% left</span>
                  </div>
                  <div className="today-amount">{f(safe,sym)}</div>
                  <div className="today-meter" role="progressbar" aria-label="Daily budget remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,pct))}><span style={{width:Math.max(0,Math.min(100,pct))+'%'}}/></div>
                  <div className="today-details">
                    <span>{f(todaySpend,sym)} used</span>
                    <span>{f(availableBudget,sym)} available today</span>
                  </div>
                  <button className="today-action" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})}>
                    <span aria-hidden="true">＋</span> Log expense
                  </button>
                </div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'9px 12px',marginTop:2,marginBottom:8,borderRadius:13,background:rolloverBalance>0?T.mintA:rolloverBalance<0?T.amberA:T.slate,border:`1px solid ${rolloverBalance>0?T.mint+'30':rolloverBalance<0?T.amber+'30':T.bdr}`}}>
                  <span style={{fontSize:11,fontWeight:650,color:T.muted}}>{rolloverBalance>0?'Carried forward from previous days':rolloverBalance<0?'Previous-day overspend adjustment':'Previous-day balance'}</span>
                  <span style={{fontSize:12,fontWeight:850,color:rolloverBalance>0?T.mint:rolloverBalance<0?T.amber:T.muted,fontVariantNumeric:'tabular-nums'}}>{rolloverBalance>0?'+':rolloverBalance<0?'−':''}{f(Math.abs(rolloverBalance),sym)}</span>
                </div>
                {forecast&&<div style={{marginTop:12,padding:'8px 14px',background:forecast.isGood?T.mintA:T.amberA,borderRadius:14,border:`1px solid ${forecast.isGood?T.mint+'33':T.amber+'33'}`,fontSize:12,fontWeight:600,color:forecast.isGood?'#007A5E':'#A36A00'}}>📈 {forecast.text}</div>}
                <div style={{display:'flex',gap:10,marginTop:14}}>
                  <Pill label="Spent Today" value={f(todaySpend,sym)} color={T.coral} T={T}/>
                  <Pill label="Daily Limit ✏️" value={f(dailyLimit,sym)} color={T.violet} T={T} onClick={()=>setModal('editLimit')}/>
                  <Pill label="Remaining" value={`${pct}%`} color={T.mint} T={T}/>
                </div>
              </div>
            </div>
            {/* Quick Log */}
            <div className="home-quicklog" style={{padding:'24px 22px 22px',marginBottom:20,background:T.card,border:`1px solid ${T.bdr}`,borderRadius:24,boxShadow:'0 14px 40px rgba(24,35,28,.045)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div><div style={{fontSize:15,fontWeight:800,color:T.text}}>⚡ Quick Log</div><div style={{fontSize:10,color:T.muted,marginTop:1}}>Tap · Hold for custom amount</div></div>
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:T.violetA,border:`1px solid ${T.violet}33`,borderRadius:14,padding:'6px 12px',fontSize:11,fontWeight:700,color:T.violet,cursor:'pointer'}}>✏️ Edit All</button>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
                {quickLogs.map(item=>{const hit=tapped===item.id;return <div key={item.id} style={{position:'relative'}}>
                  <button className="quick-log-tile" onPointerDown={()=>tileDown(item)} onPointerUp={()=>tileUp(item)} onPointerLeave={()=>clearTimeout(lpTimer.current)} style={{width:'100%',background:hit?CAT[item.category||item.cat]?.a:T.card,border:`1.5px solid ${hit?CAT[item.category||item.cat]?.c+'88':T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,transform:hit?'scale(.9)':'scale(1)',transition:'all .15s cubic-bezier(.4,0,.2,1)'}}>
                    <span className="quick-log-icon" style={{fontSize:20,lineHeight:1.2}}>{item.emoji||item.e}</span>
                    <span style={{fontSize:11,fontWeight:700,color:T.text,lineHeight:1.2}}>{item.label}</span>
                    <span style={{fontSize:11,color:T.muted}}>{sym}{item.amount||item.amt}</span>
                  </button>
                  <button onClick={e=>{e.stopPropagation();setModal({type:'editQL',item});}} style={{position:'absolute',top:-5,right:-5,width:22,height:22,borderRadius:'50%',background:T.violet,border:'none',color:'#fff',fontSize:9,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(108,92,231,.5)',zIndex:2}}>✏️</button>
                </div>;})}
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:'none',border:`1.5px dashed ${T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.muted}}><span style={{fontSize:24}}>＋</span><span style={{fontSize:11,fontWeight:600}}>Add</span></button>
              </div>
            </div>
            {/* Recent */}
            <div className="home-recent" style={{padding:'22px 20px',borderRadius:24,background:T.card,border:`1px solid ${T.bdr}`}}>
              <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:4}}>🕐 Recent</div>
              <div style={{fontSize:10,color:T.muted,marginBottom:12}}>Tap a row to reveal delete</div>
              {txnGroups.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13}}><div style={{fontSize:30,marginBottom:6}}>🧾</div>No spends yet — tap a Quick Log tile or ＋ to log your first one</div>}
              {txnGroups.map(([grp,items])=><div key={grp} style={{marginBottom:18}}>
                <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:2,marginBottom:8}}>{grp.toUpperCase()}</div>
                {items.map(t=><TxnRow key={t.id} t={t} onDelete={async id=>{if(await deleteTxn(id))toast2('Transaction deleted');}} sym={sym} T={T}/>)}
              </div>)}
            </div>
            </div>
          </div>}

          {/* ── JARS ── */}
          {tab==='jars'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <div><div className="savings-page-kicker">YOUR GOALS, MADE TANGIBLE</div><div style={{fontSize:26,fontWeight:850,color:T.text,letterSpacing:'-1px'}}>Savings <span style={{color:T.violet}}>Jars</span></div><div style={{fontSize:13,color:T.muted,marginTop:5}}>{f(totalSaved,sym)} saved <span style={{opacity:.55}}>·</span> {f(totalTarget,sym)} target</div></div>
              {safe>0&&<button onClick={openSweep} style={{background:`linear-gradient(135deg,${T.mint},#00C98E)`,border:'none',borderRadius:20,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#003D2E',cursor:'pointer'}}>💸 {f(safe,sym)}</button>}
            </div>
            {txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).length>0&&<div style={{background:T.card,borderRadius:20,padding:14,marginBottom:14,border:`1px solid ${T.mint}44`}}><div style={{fontSize:13,fontWeight:800,color:T.text,marginBottom:8}}>↩️ Today’s sweeps · reversible until midnight</div>{txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).map(t=><div key={t.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:`1px solid ${T.bdr}`}}><div style={{flex:1,fontSize:12,color:T.muted}}>{t.label} · {sym}{t.amount}</div><button disabled={saving} onClick={()=>handleReverseSweep(t)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:12,padding:'6px 10px',fontSize:11,fontWeight:700,color:T.coral,cursor:'pointer'}}>Undo sweep</button></div>)}</div>}
            <div style={{background:T.card,borderRadius:22,padding:'16px 18px',marginBottom:18,border:`1px solid ${T.bdr}`}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:10,alignItems:'center'}}><span style={{fontSize:13,fontWeight:600,color:T.muted}}>Overall progress</span><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{Math.round(vaultPct)}%</span></div>
              <div style={{height:10,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${vaultPct}%`,background:`linear-gradient(90deg,${T.violet},#9B8FFB)`,borderRadius:8,transition:'width 1s'}}/></div>
            </div>
            {jars.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13,marginBottom:14}}><div style={{fontSize:30,marginBottom:6}}>🏦</div>No jars yet — create your first savings goal below</div>}
            {jars.map(j=>{const bal=j.current_balance||0;const tgt=j.target_amount||1;const pct2=Math.min(100,Math.round((bal/tgt)*100));const done=pct2>=100;const daysLeft=Math.max(0,Math.ceil((new Date(j.target_date)-new Date())/864e5));const dailyNeed=daysLeft>0?Math.ceil((tgt-bal)/daysLeft):0;
              return <div key={j.id} className="signature-jar-card" style={{background:T.card,borderRadius:26,padding:22,marginBottom:16,border:`1px solid ${done?j.color+'77':T.bdr}`,boxShadow:done?`0 12px 34px ${j.color}20`:'0 12px 34px rgba(20,24,38,.045)'}}>
                {done&&<div style={{background:j.color+'14',border:`1px solid ${j.color}33`,borderRadius:14,padding:'7px 14px',marginBottom:12,fontSize:13,fontWeight:700,color:j.color}}>🎉 Goal Reached! Congratulations!</div>}
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
                  <div className="signature-jar-icon" style={{width:58,height:58,borderRadius:20,background:`linear-gradient(145deg,${j.color}2B,${j.color}0C)`,border:`1px solid ${j.color}55`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:29,boxShadow:`inset 0 1px rgba(255,255,255,.16),0 8px 22px ${j.color}16`}}>{j.icon}</div>
                  <div style={{flex:1}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{j.name}</div><div style={{fontSize:12,color:T.muted}}>{done?'🏆 Target reached!':daysLeft>0?`🗓 ${daysLeft} days left`:'⚠️ Past target'}</div></div>
                  <div style={{background:done?j.color:j.color+'18',border:`1px solid ${j.color}3A`,borderRadius:14,padding:'5px 12px',fontSize:16,fontWeight:900,color:done?'#fff':j.color}}>{pct2}%</div>
                </div>
                <div style={{height:14,background:T.slate,borderRadius:10,overflow:'hidden',marginBottom:10}}>
                  <div style={{height:'100%',width:`${pct2}%`,background:`linear-gradient(90deg,${j.color}88,${j.color})`,borderRadius:10,position:'relative',overflow:'hidden',transition:'width 1.2s cubic-bezier(.4,0,.2,1)'}}>
                    <div style={{position:'absolute',inset:0,background:'linear-gradient(90deg,transparent 35%,rgba(255,255,255,.42) 52%,transparent 68%)',backgroundSize:'200% 100%',animation:'shimmer 2.6s infinite linear'}}/>
                  </div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
                  <div><div style={{fontSize:17,fontWeight:800,color:j.color}}>{f(bal,sym)}</div><div style={{fontSize:11,color:T.muted}}>saved</div></div>
                  <div style={{textAlign:'right'}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{f(tgt,sym)}</div><div style={{fontSize:11,color:T.muted}}>goal</div></div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>{!done&&daysLeft>0&&dailyNeed>0&&<span style={{background:T.violetA,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'4px 10px',fontSize:11,fontWeight:600,color:T.violet}}>{sym}{dailyNeed}/day</span>}</div>
                  <div style={{display:'flex',gap:8}}>{!done&&<button onClick={()=>setModal({type:'deposit',jar:j})} style={{background:`linear-gradient(135deg,${j.color},${j.color}CC)`,border:'none',borderRadius:16,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#fff',cursor:'pointer'}}>＋ Add</button>}<button onClick={()=>handleDeleteJar(j)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:16,padding:'9px 12px',fontSize:12,fontWeight:700,color:T.coral,cursor:'pointer'}}>🗑 Delete</button></div>
                </div>
              </div>;})}
            <button onClick={()=>setModal('createJar')} style={{width:'100%',padding:'16px',background:'none',border:`2px dashed ${T.bdr}`,borderRadius:24,fontSize:14,fontWeight:600,color:T.muted,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>✨ Create New Jar</button>
          </div>}

          {/* ── ANALYTICS ── */}
          {tab==='analytics'&&<div className="app-page analytics-page" style={{padding:'42px 24px 32px',background:T.bg,minHeight:'100vh',maxWidth:1180,margin:'0 auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:22}}>
              <div><div style={{fontSize:10,fontWeight:850,letterSpacing:2.4,color:T.violet,marginBottom:8}}>YOUR MONEY, IN FOCUS</div><div style={{fontSize:30,fontWeight:900,color:T.text,letterSpacing:'-1.2px',lineHeight:1.1}}>Spending insights</div><div style={{fontSize:13,color:T.muted,marginTop:8}}>Understand your habits. Make every rupee count.</div></div>
              <div style={{padding:'12px 16px',borderRadius:16,background:T.card,border:`1px solid ${T.bdr}`,minWidth:150}}><div style={{fontSize:10,fontWeight:800,letterSpacing:1.2,color:T.muted}}>SELECTED PERIOD</div><div style={{fontSize:20,fontWeight:900,color:T.text,marginTop:4}}>{aRange} days</div></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginBottom:20}}>
              <div style={{padding:'18px 20px',borderRadius:22,background:`linear-gradient(135deg,${T.violet}18,${T.card})`,border:`1px solid ${T.violet}35`,position:'relative',overflow:'hidden'}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>TOTAL SPENDING</div><div style={{fontSize:27,fontWeight:900,letterSpacing:'-.8px',color:T.text,marginTop:8}}>{f(analyticsTotal,sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Across the selected period</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>CATEGORIES USED</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{catTotals.length}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Where your money went</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>DAILY AVERAGE</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{f(analyticsTotal/Math.max(1,aRange),sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Average per calendar day</div></div>
            </div>
            <div style={{fontSize:12,color:T.muted,marginBottom:10}}>Choose a time window · figures update with your transactions</div><div style={{display:'flex',gap:7,marginBottom:18}}>{[7,30,90].map(days=><button key={days} type="button" aria-pressed={aRange===days} onClick={()=>setARange(days)} style={{flex:1,minHeight:42,padding:'9px 8px',borderRadius:12,border:`1px solid ${aRange===days?T.violet:T.bdr}`,background:aRange===days?T.violetA:T.card,color:aRange===days?T.violet:T.muted,fontSize:12,fontWeight:800,cursor:'pointer',transition:'background .18s,border-color .18s,color .18s'}}>{days} days</button>)}</div>
            <div style={{display:'flex',background:T.slate,borderRadius:18,padding:4,marginBottom:20}}>
              {[{id:'bar',l:'📊 Bar'},{id:'donut',l:'🍩 Donut'},{id:'funnel',l:'🔻 Funnel'}].map(v=><button key={v.id} aria-pressed={aView===v.id} onClick={()=>setAView(v.id)} style={{flex:1,padding:'9px 4px',border:'none',borderRadius:14,background:aView===v.id?T.card:'none',fontSize:12,fontWeight:700,color:aView===v.id?T.violet:T.muted,cursor:'pointer',transition:'all .25s',boxShadow:aView===v.id?'0 2px 8px rgba(108,92,231,.12)':'none'}}>{v.l}</button>)}
            </div>
            <div style={{background:T.card,borderRadius:26,padding:'22px 18px',marginBottom:22,border:`1px solid ${T.bdr}`,boxShadow:'0 14px 38px rgba(12,18,32,.045)'}}>
              {aView==='bar'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Daily spending — last {aRange} days</div>
                {analyticsTotal===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No expense records in this period yet. Add an expense and the chart will update automatically.</div>:<ResponsiveContainer width="100%" height={220}><BarChart data={barData} barSize={aRange===7?28:12} margin={{top:4,right:12,bottom:0,left:0}}>
                  <XAxis dataKey="name" tick={{fontSize:10,fill:T.muted}} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fontSize:9,fill:T.muted}} axisLine={false} tickLine={false} tickFormatter={v=>`${sym}${v}`} width={42}/>
                  <Tooltip formatter={v=>[f(v,sym),'Spent']} contentStyle={{borderRadius:14,border:`1px solid ${T.bdr}`,fontSize:12,background:T.card,color:T.text}}/>
                  <Bar dataKey="spend" radius={[8,8,0,0]}>{barData.map((e,i)=><Cell key={i} fill={e.isToday?T.violet:T.violet+'77'}/>)}</Bar>
                </BarChart></ResponsiveContainer>}</>}
              {aView==='donut'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Spending by category</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending yet. Your breakdown will appear here.</div>:<ResponsiveContainer width="100%" height={220}><PieChart><Pie data={catTotals} cx="50%" cy="50%" innerRadius={55} outerRadius={82} dataKey="value" paddingAngle={3}>{catTotals.map((_,i)=><Cell key={i} fill={C6[i%C6.length]}/>)}</Pie><Tooltip content={<PremiumChartTooltip sym={sym}/>} cursor={false} wrapperStyle={{zIndex:40,outline:'none'}}/></PieChart></ResponsiveContainer>}
                <div style={{display:'flex',flexWrap:'wrap',gap:8,padding:'0 8px'}}>{catTotals.map((c,i)=><div key={c.name} style={{display:'flex',alignItems:'center',gap:4}}><div style={{width:8,height:8,borderRadius:'50%',background:C6[i%C6.length]}}/><span style={{fontSize:11,color:T.muted}}>{c.name}</span></div>)}</div></>}
              {aView==='funnel'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:14,paddingLeft:8}}>Spending pyramid</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending to display yet.</div>:catTotals.map((cat,i)=>{const tot=catTotals.reduce((s,c)=>s+c.value,0);const w=Math.max(15,(cat.value/(catTotals[0]?.value||1))*100);const col=C6[i%C6.length];
                  return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:56,fontSize:11,fontWeight:600,color:T.muted,textAlign:'right',flexShrink:0}}>{CAT[cat.name]?.e} {cat.name}</div>
                    <div style={{flex:1,height:28,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${w}%`,background:`linear-gradient(90deg,${col}66,${col})`,borderRadius:8,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:8,transition:'width .8s cubic-bezier(.4,0,.2,1)'}}><span style={{fontSize:10,fontWeight:700,color:'#fff'}}>{f(cat.value,sym)}</span></div></div>
                    <div style={{width:32,fontSize:11,fontWeight:800,color:col,flexShrink:0,textAlign:'right'}}>{Math.round((cat.value/tot)*100)}%</div>
                  </div>;})}
              </>}
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:14}}><div><div style={{fontSize:10,fontWeight:850,letterSpacing:1.8,color:T.violet,marginBottom:5}}>SPENDING BREAKDOWN</div><div style={{fontSize:18,fontWeight:850,color:T.text,letterSpacing:'-.4px'}}>Top categories</div></div><div style={{fontSize:11,color:T.muted}}>{catTotals.length} categories</div></div>
            {catTotals.slice(0,5).map(cat=>{const cfg=CAT[cat.name]||CAT.Other;const tot=catTotals.reduce((s,c)=>s+c.value,0);return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',marginBottom:8,background:T.card,borderRadius:20,border:`1px solid ${T.bdr}`}}>
              <div style={{width:40,height:40,borderRadius:13,background:cfg.a,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18}}>{cfg.e}</div>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:T.text}}>{cat.name}</div><div style={{height:4,background:T.slate,borderRadius:4,marginTop:5}}><div style={{height:'100%',width:`${Math.round((cat.value/catTotals[0].value)*100)}%`,background:cfg.c,borderRadius:4}}/></div></div>
              <div style={{textAlign:'right'}}><div style={{fontSize:14,fontWeight:800,color:T.text}}>{f(cat.value,sym)}</div><div style={{fontSize:11,color:T.muted}}>{Math.round((cat.value/tot)*100)}%</div></div>
            </div>;})}
          </div>}

          {/* ── PROFILE ── */}
          {tab==='profile'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{borderRadius:30,padding:'30px 26px',marginBottom:18,color:'#fff',textAlign:'center',position:'relative'}}>
              <button onClick={()=>setModal('editProfile')} style={{position:'absolute',top:16,right:16,background:'rgba(255,255,255,.2)',border:'1px solid rgba(255,255,255,.3)',borderRadius:12,padding:'6px 12px',color:'#fff',fontSize:12,fontWeight:700,cursor:'pointer'}}>✏️ Edit</button>
              {userAvatar
                ? <img src={userAvatar} alt="avatar" style={{width:76,height:76,borderRadius:'50%',border:'3px solid rgba(255,255,255,.3)',margin:'0 auto 12px',display:'block'}}/>
                : <div style={{width:76,height:76,borderRadius:'50%',background:'rgba(255,255,255,.18)',border:'3px solid rgba(255,255,255,.3)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:38,margin:'0 auto 12px'}}>🎓</div>}
              <div style={{fontSize:22,fontWeight:900}}>{settings?.name||userEmail?.split('@')[0]||'Your profile'}</div>
              <div style={{fontSize:13,opacity:.82,marginTop:3}}>{settings?.course} {settings?.branch?`· ${settings.branch}`:''}</div>
              <div style={{display:'inline-block',background:'rgba(255,255,255,.18)',borderRadius:22,padding:'6px 18px',marginTop:14,fontSize:13,fontWeight:700}}>Level {Math.min(15,Math.floor(totalSaved/1000)+1)} Campus Saver ✨</div>
              <div style={{marginTop:12}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:11,opacity:.75,marginBottom:6}}><span>{totalSaved%1000} XP</span><span>1,000 → Level {Math.min(15,Math.floor(totalSaved/1000)+2)}</span></div>
                <div style={{height:7,background:'rgba(255,255,255,.18)',borderRadius:4}}><div style={{height:'100%',width:`${((totalSaved%1000)/1000)*100}%`,background:'rgba(255,255,255,.85)',borderRadius:4,transition:'width 1s'}}/></div>
              </div>
            </div>
            <div className="profile-stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:10,marginBottom:22}}>
              <StatCard emoji="🔥" label="Day Streak" value={streak} color={T.amber} T={T}/>
              <StatCard emoji="💰" label="Total Saved" value={f(totalSaved,sym)} color={T.mint} T={T}/>
              <StatCard emoji="🏆" label="Badges" value={`${mergedBadges.filter(b=>b.earned).length}/${mergedBadges.length}`} color={T.violet} T={T}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>🏅 Achievements</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:20}}>
              {(showAllBadges?mergedBadges:mergedBadges.slice(0,3)).map(b=><button key={b.id} onClick={()=>setModal({type:'badge',badge:{badge_id:b.id,progress:b.progress,earned_at:b.earned?new Date().toISOString():null}})} style={{background:b.earned?T.card:T.slate,borderRadius:20,padding:'14px 8px',textAlign:'center',border:`1.5px solid ${b.earned?T.violet+'2A':T.bdr}`,opacity:b.earned?1:.58,boxShadow:b.earned?`0 3px 14px ${T.violet}12`:'none',cursor:'pointer',position:'relative'}}>
                <div style={{fontSize:28,marginBottom:5,filter:b.earned?'none':'grayscale(.6)'}}>{b.e}</div>
                <div style={{fontSize:10,fontWeight:700,color:b.earned?T.text:T.muted,lineHeight:1.3,marginBottom:b.earned?0:6}}>{b.name}</div>
                {!b.earned&&<div style={{height:4,background:T.bdr,borderRadius:4,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.round((b.progress/(b.goal||1))*100)}%`,background:T.violet,borderRadius:4}}/></div>}
                {b.earned&&<div style={{position:'absolute',top:6,right:6,width:16,height:16,borderRadius:'50%',background:T.mint,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,color:'#003D2E',fontWeight:800}}>✓</div>}
              </button>)}
            </div>
            {mergedBadges.length>3&&<button onClick={()=>setShowAllBadges(v=>!v)} style={{width:'100%',marginTop:-8,marginBottom:20,padding:'11px 14px',borderRadius:14,border:`1px solid ${T.violet}44`,background:T.violetA,color:T.violet,fontSize:13,fontWeight:800,cursor:'pointer'}}>{showAllBadges?'Show less':`View all ${mergedBadges.length} achievements ↓`}</button>}
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>⚙️ Preferences</div>
            <div style={{background:T.card,borderRadius:18,padding:16,marginBottom:10,border:`1px solid ${T.bdr}`}}><div style={{fontSize:11,fontWeight:800,color:T.muted,marginBottom:10}}>APPEARANCE</div><div style={{display:'flex',gap:7}}>{[{id:'light',label:'☀️ Light'},{id:'dark',label:'🌙 Dark'},{id:'system',label:'🖥 System'}].map(opt=><button key={opt.id} onClick={()=>setThemePreference(opt.id)} style={{flex:1,padding:'10px 5px',background:themePreference===opt.id?T.violet:T.slate,color:themePreference===opt.id?'#fff':T.muted,border:`1.5px solid ${themePreference===opt.id?T.violet:T.bdr}`,borderRadius:13,fontSize:11,fontWeight:700,cursor:'pointer'}}>{opt.label}</button>)}</div><div style={{fontSize:11,color:T.muted,marginTop:8}}>System follows your device appearance setting.</div></div>
            <SettingRow label="Daily Budget Limit" field="daily_limit" type="number" value={dailyLimit} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Monthly Budget" field="monthly_budget" type="number" value={settings?.monthly_budget??15000} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow field="currency" type="currency" value={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Notifications" field="notifications" type="toggle" value={settings?.notifications??true} T={T} onChange={handleSettingChange}/>
            {/* Sign out */}
            <button onClick={onSignOut} style={{width:'100%',marginTop:20,padding:'14px',background:'none',border:`1.5px solid ${T.coral}44`,borderRadius:18,fontSize:14,fontWeight:700,color:T.coral,cursor:'pointer'}}>Sign Out</button>
            <div style={{fontSize:11,color:T.muted,textAlign:'center',marginTop:10}}>{userEmail}</div>
          </div>}

        </div>

        {/* FAB */}
        <button className="app-fab" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})} style={{position:'fixed',bottom:78,right:'max(16px, calc((100vw - 430px)/2 + 16px))',width:50,height:50,borderRadius:'50%',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',color:'#fff',fontSize:23,cursor:'pointer',boxShadow:`0 6px 24px ${T.violet}66`,zIndex:90,display:'flex',alignItems:'center',justifyContent:'center'}}>＋</button>
        <BottomNav tab={tab} setTab={setTab} T={T}/>

        {/* ── MODALS ── */}
        {modal?.type==='limitReached'&&<COverlay onClose={()=>setModal(null)}><div style={{background:T.card,width:'100%',maxWidth:380,borderRadius:28,padding:24,animation:'popIn .3s ease'}} onClick={e=>e.stopPropagation()}><div style={{fontSize:38,textAlign:'center',marginBottom:8}}>🪙</div><div style={{fontSize:19,fontWeight:900,color:T.text,textAlign:'center',marginBottom:8}}>Daily limit reached</div><div style={{fontSize:13,color:T.muted,textAlign:'center',lineHeight:1.6,marginBottom:16}}>You have used all your available money for today. Add money to your daily budget before recording another expense.</div><div style={{background:T.inBg,borderRadius:14,padding:12,marginBottom:16,textAlign:'center'}}><div style={{fontSize:10,color:T.muted,fontWeight:700}}>AVAILABLE TODAY</div><div style={{fontSize:22,fontWeight:900,color:T.coral}}>{sym}{Math.round(safe*100)/100}</div></div><button onClick={()=>setModal({type:'txn',initCat:'Income',initLbl:'Money added'})} style={{width:'100%',padding:14,background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:16,fontSize:14,fontWeight:800,color:'#fff',cursor:'pointer',marginBottom:8}}>＋ Add money first</button><button onClick={()=>setModal(null)} style={{width:'100%',padding:11,background:'none',border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:13,color:T.muted,cursor:'pointer'}}>Cancel</button></div></COverlay>}
        {modal?.type==='txn'&&<TxnModal onClose={()=>setModal(null)} onAdd={handleAddTxn} T={T} sym={sym} initCat={modal.initCat} initAmt={modal.initAmt} initLbl={modal.initLbl}/>} 
        {modal==='sweep'&&<SweepModal safe={safe} jars={jars} onSweep={handleSweep} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal?.type==='deposit'&&<DepositModal jar={modal.jar} onDeposit={handleDeposit} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal==='createJar'&&<CreateJarModal onClose={()=>setModal(null)} onCreate={handleCreateJar} T={T}/>}
        {modal?.type==='editQL'&&<QLEditModal item={modal.item} onSave={handleSaveQL} onDelete={handleDeleteQL} onClose={()=>setModal(null)} T={T}/>}
        {modal?.type==='badge'&&<BadgeModal badge={modal.badge} meta={BADGES_META.find(m=>m.id===modal.badge.badge_id)} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editProfile'&&<ProfileEditModal settings={settings} onSave={p=>{updateSettings(p);toast2('Profile saved!');}} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editLimit'&&<LimitModal current={dailyLimit} onSave={(lim,boost)=>{handleSaveLimitBoost(lim,boost);setModal(null);}} onClose={()=>setModal(null)} T={T} sym={sym}/>}
        {modal==='timeline'&&<div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'flex-end'}} onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)',margin:'0 auto'}}>
            <MHead title="Today's Timeline" onClose={()=>setModal(null)} T={T}/>
            <div style={{padding:'0 20px 36px',maxHeight:'60vh',overflowY:'auto'}}>
              {txns.filter(t=>isToday(t.created_at||t.ts)).sort((a,b)=>new Date(a.created_at||a.ts)-new Date(b.created_at||b.ts)).map((t,i,arr)=>{const cfg=CAT[t.category||t.cat]||CAT.Other;return <div key={t.id} style={{display:'flex',gap:12,position:'relative',marginBottom:i===arr.length-1?0:16}}>
                {i<arr.length-1&&<div style={{position:'absolute',left:19,top:42,bottom:-16,width:2,background:T.bdr}}/>}
                <div style={{width:40,height:40,borderRadius:13,background:cfg.a,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,zIndex:1}}>{cfg.e}</div>
                <div style={{flex:1}}><div style={{display:'flex',justifyContent:'space-between'}}><span style={{fontSize:14,fontWeight:600,color:T.text}}>{t.label}</span><span style={{fontSize:14,fontWeight:800,color:t.type==='expense'?T.coral:T.mint}}>{t.type==='expense'?'-':'+'}{sym}{t.amount||t.amt}</span></div><div style={{fontSize:11,color:T.muted}}>{t.category||t.cat} · {hm(t.created_at||t.ts)}</div></div>
              </div>;})}
            </div>
          </div>
        </div>}

        {!settings?.onboarded&&<Onboarding settings={settings} onDone={p=>updateSettings(p)} T={T}/>}
        {confetti&&<Confetti milestone={confetti.milestone} onDone={()=>setConfetti(null)}/>}
        {toast&&<Toast msg={toast} T={T} onDone={()=>setToast(null)}/>}
      </div>
    </div>
  </>;
}
},{label:'AUD Afunction SettingRow({label,value,prefix='',field,type,T,onChange}){
  const [editing,setEditing]=useState(false);const [val,setVal]=useState(String(value));
  if(type==='currency')return <CurrencyPicker value={value} T={T} onSelect={sym=>onChange(field,sym)}/>;
  if(type==='toggle')return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${T.bdr}`}}>
    <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
    <button onClick={()=>onChange(field,!value)} style={{width:48,height:26,borderRadius:13,border:'none',cursor:'pointer',background:value?T.mint:'#CCC',position:'relative',transition:'background .3s'}}><div style={{position:'absolute',top:3,left:value?22:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .3s'}}/></button>
  </div>;
  return <div style={{padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${editing?T.violet:T.bdr}`,transition:'border .2s'}}>
    {editing?<div style={{display:'flex',gap:8,alignItems:'center'}}><div style={{flex:1}}><div style={{fontSize:10,fontWeight:700,color:T.violet,marginBottom:4}}>{label?.toUpperCase()}</div><input type={type||'text'} value={val} onChange={e=>setVal(e.target.value)} autoFocus style={{width:'100%',padding:'8px 0',background:'none',border:'none',fontSize:18,fontWeight:800,color:T.violet,outline:'none'}}/></div>
      <button onClick={()=>{const n=type==='number'?parseFloat(val):val;if(n)onChange(field,n);setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.mintA,border:`1px solid ${T.mint}33`,color:'#007A5E',fontSize:18,cursor:'pointer'}}>✓</button>
      <button onClick={()=>{setVal(String(value));setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.coralA,border:`1px solid ${T.coral}33`,color:T.coral,fontSize:18,cursor:'pointer'}}>✕</button>
    </div>:<div onClick={()=>setEditing(true)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',cursor:'pointer'}}>
      <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
      <div style={{display:'flex',alignItems:'center',gap:6}}><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{prefix}{value}</span><span style={{fontSize:11,color:T.muted}}>✏️</span></div>
    </div>}
  </div>;
}

/* ── FIRST-RUN WELCOME (shown once per new account) ─────────── */
function Onboarding({settings,onDone,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const [limit,setLimit]=useState(String(settings?.daily_limit||500));
  const [monthly,setMonthly]=useState(String(settings?.monthly_budget||15000));
  const [currency,setCurrency]=useState(settings?.currency||'₹');
  const ok=name.trim()&&parseFloat(limit)>0&&parseFloat(monthly)>0;
  const box={width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'};
  const lbl={fontSize:10,fontWeight:700,color:T.muted,marginBottom:5};
  return <div style={{position:'fixed',inset:0,zIndex:300,background:T.bg,overflowY:'auto'}}>
    <div style={{maxWidth:430,margin:'0 auto',padding:'48px 20px 40px'}}>
      <div style={{fontSize:44,marginBottom:8}}>👋</div>
      <div style={{fontSize:24,fontWeight:900,color:T.text}}>Welcome! Let's set you up</div>
      <div style={{fontSize:14,color:T.muted,margin:'6px 0 22px'}}>Your account starts fresh — only you can see this data.</div>
      <div style={{display:'flex',flexDirection:'column',gap:14}}>
        <div><div style={lbl}>YOUR NAME</div><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={box}/></div>
        <div style={{display:'flex',gap:10}}>
          <div style={{flex:1}}><div style={lbl}>COURSE</div><input value={course} onChange={e=>setCourse(e.target.value)} placeholder="BTech" style={box}/></div>
          <div style={{flex:1}}><div style={lbl}>BRANCH</div><input value={branch} onChange={e=>setBranch(e.target.value)} placeholder="Data Science" style={box}/></div>
        </div>
        <div><div style={lbl}>CURRENCY</div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{CURRENCIES.map(c=><button key={c.sym} onClick={()=>setCurrency(c.sym)} style={{padding:'8px 14px',background:currency===c.sym?T.violet:T.slate,color:currency===c.sym?'#fff':T.muted,border:`1.5px solid ${currency===c.sym?T.violet:T.bdr}`,borderRadius:14,fontSize:13,fontWeight:700,cursor:'pointer'}}>{c.label}</button>)}</div></div>
        <div><div style={lbl}>DAILY SPENDING LIMIT</div><input type="number" value={limit} onChange={e=>setLimit(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <div><div style={lbl}>MONTHLY BUDGET</div><input type="number" value={monthly} onChange={e=>setMonthly(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <button disabled={!ok} onClick={()=>onDone({name:name.trim(),course:course.trim(),branch:branch.trim(),currency,daily_limit:parseFloat(limit),monthly_budget:parseFloat(monthly),onboarded:true})} style={{marginTop:6,padding:'16px',background:ok?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#ccc',border:'none',borderRadius:20,fontSize:16,fontWeight:700,color:ok?'#fff':'#999',cursor:ok?'pointer':'not-allowed'}}>Start saving 🚀</button>
      </div>
    </div>
  </div>;
}

/* ── MODAL: PROFILE EDIT ────────────────────────────────────── */
function ProfileEditModal({settings,onSave,onClose,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const fields=[{lbl:'FULL NAME',v:name,set:setName,ph:'Your name'},{lbl:'COURSE',v:course,set:setCourse,ph:'e.g. BTech, BSc'},{lbl:'BRANCH / MAJOR',v:branch,set:setBranch,ph:'e.g. Data Science, CS'}];
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 36px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="Edit Profile" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px',display:'flex',flexDirection:'column',gap:14}}>
      {fields.map(r=><div key={r.lbl}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>{r.lbl}</div>
        <input placeholder={r.ph} value={r.v} onChange={e=>r.set(e.target.value)} style={{width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>)}
      <button onClick={()=>{onSave({name:name.trim(),course:course.trim(),branch:branch.trim()});onClose();}} style={{padding:'15px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer'}}>Save Profile</button>
    </div>
  </div></BSOverlay>;
}

function PremiumChartTooltip({ active, payload, sym }) {
  if (!active || !payload?.length) return null;
  const point = payload[0];
  return <div style={{minWidth:116,padding:'11px 14px',borderRadius:13,background:'#10131A',border:'1px solid rgba(255,255,255,.16)',boxShadow:'0 12px 32px rgba(0,0,0,.42)',color:'#F7F7FB',pointerEvents:'none'}}>
    <div style={{fontSize:11,fontWeight:700,color:'#C8C3D8',marginBottom:5}}>{point.name || point.payload?.name || 'Category'}</div>
    <div style={{fontSize:15,fontWeight:850,color:'#FFFFFF',fontVariantNumeric:'tabular-nums'}}>{f(point.value,sym)}</div>
  </div>;
}

/* ══════════════════════════════════════════════════════════════
   MAIN APP COMPONENT
══════════════════════════════════════════════════════════════ */
export default function MainApp({ onSignOut, userEmail, userAvatar, accountCreatedAt }) {
  /* ── store ── */
  const { txns, jars, quickLogs, settings,
          addTxn, deleteTxn, addJar, deleteJar, saveSavings,
          setQuickLogs, updateSettings, error, clearError } = useStore();

  /* ── local UI state ── */
  const [themePreference, setThemePreference] = useState(() => localStorage.getItem('sst-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const dark = themePreference === 'dark' || (themePreference === 'system' && systemDark);
  const [tab,     setTab    ] = useState('home');
  const [modal,   setModal  ] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingsLock = useRef(false);
  const [aView,   setAView  ] = useState('bar');
  const [aRange, setARange] = useState(7);
  const [tapped,  setTapped ] = useState(null);
  const [confetti,setConfetti]= useState(null);
  const [toast,   setToast  ] = useState(null);
  const [showAllBadges, setShowAllBadges] = useState(false);
  const [localDayKey, setLocalDayKey] = useState(() => dateKey(new Date()));

  // Refresh the budget boundary at local midnight, and when a sleeping tab wakes.
  useEffect(() => {
    const refreshDay = () => setLocalDayKey(dateKey(new Date()));
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(refreshDay, Math.max(250, nextMidnight.getTime() - now.getTime() + 250));
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [localDayKey]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = e => setSystemDark(e.matches);
    setSystemDark(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => { localStorage.setItem('sst-theme', themePreference); }, [themePreference]);

  const T   = useMemo(() => makeT(dark), [dark]);
  const sym = settings?.currency ?? '₹';

  /* ── computed ── */
  const dailyLimit = settings?.daily_limit ?? 500;
  const budget = useMemo(() => calculateDailyBudget({
    transactions: txns,
    dailyLimit,
    accountCreatedAt,
    settingsCreatedAt: settings?.created_at,
    now: new Date(),
  }), [txns,dailyLimit,accountCreatedAt,settings?.created_at,localDayKey]);
  const todaySpend = budget.todaySpend;
  const todayIncome = budget.todayIncome;
  const rolloverBalance = budget.rolloverBalance;
  const availableBudget = budget.availableBudget;
  const safe = budget.remaining;
  const { streak, zeroDay } = useMemo(()=>{
    const ex = txns.filter(t=>t.type==='expense');
    if(!ex.length) return {streak:0,zeroDay:false};
    const first = new Date(Math.min(...ex.map(t=>new Date(t.created_at||t.ts).getTime()))); first.setHours(0,0,0,0);
    const spentOn = d => ex.filter(t=>dayOf(t.created_at||t.ts)===d.toDateString()).reduce((a,t)=>a+(t.amount||0),0);
    let n=0, zero=false;
    for(let i=0;i<365;i++){
      const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      if(d<first) break;
      const sp=spentOn(d);
      if(i>0 && sp===0) zero=true;
      if(sp<=dailyLimit*0.5) n++;
      else if(i===0) continue;   // today still in progress — don't break the streak yet
      else break;
    }
    return {streak:n,zeroDay:zero};
  },[txns,dailyLimit]);
  const totalSaved = useMemo(() => jars.reduce((s,j) => s+(j.current_balance||0), 0), [jars]);
  const totalTarget= useMemo(() => jars.reduce((s,j) => s+(j.target_amount||0), 0), [jars]);
  const vaultPct   = useMemo(() => totalTarget>0 ? (totalSaved/totalTarget)*100 : 0, [totalSaved,totalTarget]);

  const expenseTxns=useMemo(()=>txns.filter(t=>t.type==='expense'),[txns]);
  // One shared date-filtered dataset drives every analytics visualization and KPI.
  const periodAnalytics=useMemo(()=>buildPeriodAnalytics(expenseTxns,aRange,new Date()),[expenseTxns,aRange,localDayKey]);
  const catTotals=periodAnalytics.catTotals;
  const barData=periodAnalytics.barData;
  const analyticsTotal=periodAnalytics.total;
  const txnGroups = useMemo(()=>{
    const g={};txns.slice(0,40).forEach(t=>{const l=dayLabel(t.created_at||t.ts);(g[l]=g[l]||[]).push(t);});
    return Object.entries(g);
  },[txns]);
  const forecast = useMemo(()=>{
    const now=new Date();const dom=now.getDate();const dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    const mSpend=txns.filter(t=>{const d=new Date(t.created_at||t.ts);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()&&t.type==='expense';}).reduce((s,t)=>s+(t.amount||t.amt||0),0);
    if(!dom||!mSpend)return null;const avg=mSpend/dom;const projected=Math.round(mSpend+avg*(dim-dom));
    const monthlyBudget=settings?.monthly_budget??15000;
    if(projected<=monthlyBudget)return {text:`On track to save ${sym}${monthlyBudget-projected} this month 🎯`,isGood:true};
    return {text:`At this rate, you'll overspend by ${sym}${projected-monthlyBudget} this month ⚠️`,isGood:false};
  },[txns,settings]);

  /* ── merged badges (meta + store) ── */
  const mergedBadges = useMemo(() => {
    const expenses = txns.filter(t=>t.type==='expense');
    const sweeps = txns.filter(t=>t.type==='eodSweep');
    const categories = new Set(expenses.map(t=>t.category||t.cat));
    const hasDeposit = txns.some(t=>t.type==='vaultDeposit');
    const monthlySpend = expenses.filter(t=>{const d=new Date(t.created_at||t.ts),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).reduce((sum,t)=>sum+(t.amount||t.amt||0),0);
    const prog = {
      b1:expenses.length?1:0,b2:Math.min(3,streak),b3:jars.length?1:0,b4:zeroDay?1:0,
      b5:Math.min(5,sweeps.length),b6:Math.min(7,streak),b7:Math.min(10,expenses.length),
      b8:Math.min(50,expenses.length),b9:Math.min(500,totalSaved),b10:Math.min(5000,totalSaved),
      b11:Math.min(4,categories.size),b12:Math.min(3,jars.length),
      b13:jars.some(j=>(j.current_balance||0)>=(j.target_amount||Infinity))?1:0,
      b14:Math.min(10,sweeps.length),b15:Math.min(30,streak),b16:Math.min(100,expenses.length),
      b17:hasDeposit?1:0,b18:settings?.monthly_budget>0&&expenses.length>0&&monthlySpend<=settings.monthly_budget?1:0,
    };
    return BADGES_META.map(m=>({...m,progress:Math.min(m.goal,prog[m.id]||0),earned:(prog[m.id]||0)>=m.goal}));
  },[txns,jars,streak,zeroDay,totalSaved,settings]);

  /* ── actions ── */
  const toast2 = msg => { setToast(msg); setTimeout(()=>setToast(null),2800); };
  useEffect(()=>{ if(error){ toast2(error); clearError(); } },[error]);
  const openSweep = () => { if(!jars.length){ toast2('Create a savings jar first'); return; } if(safe<=0){ toast2('Nothing left to sweep today'); return; } setModal('sweep'); };

  const lpTimer = useRef(null); const lpFired = useRef(false);
  const tileDown = item => { lpFired.current=false; lpTimer.current=setTimeout(()=>{ lpFired.current=true; setModal({type:'txn',initCat:item.category||item.cat,initAmt:String(item.amount||item.amt),initLbl:item.label}); },600); };
  const tileUp   = item => { clearTimeout(lpTimer.current); if(!lpFired.current) { const ok=handleAddTxn({amount:item.amount||item.amt,category:item.category||item.cat,label:item.label,type:'expense'}); if(ok){setTapped(item.id);setTimeout(()=>setTapped(null),400);} } };

  const checkMilestones = (jarId, oldBal, newBal, target) => {
    for(const ms of [25,50,75,100]){
      if(Math.floor((oldBal/target)*100)<ms && Math.floor((newBal/target)*100)>=ms){
        setConfetti({milestone:ms}); break;
      }
    }
  };

  const handleAddTxn = data => {
    if(data.type==='expense' && data.amount>safe){
      setModal({type:'limitReached',attemptedAmount:data.amount});
      return false;
    }
    addTxn(data);
    if(data.type==='income') toast2(`💵 ${sym}${data.amount} added to today's budget!`);
    else toast2(`✅ ${sym}${data.amount} logged to ${data.category}`);
    return true;
  };
  const commitSavings = async (kind, entries, reverseId, onSaved) => {
    if (savingsLock.current) return;
    savingsLock.current = true;
    setSaving(true);
    try {
      const result = await saveSavings(kind, entries, reverseId);
      for (const saved of result.jars) {
        const previous = jars.find(j => j.id === saved.id);
        if (previous && kind !== 'reverse') {
          checkMilestones(saved.id, previous.current_balance, Number(saved.current_balance), saved.target_amount);
        }
      }
      onSaved();
    } catch {
      toast2('Could not confirm the save. Refresh and check your jar before retrying.');
    } finally {
      setSaving(false);
      savingsLock.current = false;
    }
  };
  const handleDeposit = (jarId, amount) => {
    if (!Number.isFinite(amount) || amount < 0.01) return;
    commitSavings('vaultDeposit', [{jar_id:jarId, amount}], null, () => {
      setModal(null);
      toast2(f(amount,sym) + ' added to your jar.');
    });
  };
  const handleSweep = amounts => {
    const entries = Object.entries(amounts).filter(([,value]) => Number(value) > 0)
      .map(([jar_id,value]) => ({jar_id, amount:Number(value)}));
    const total = entries.reduce((sum,entry) => sum + Math.round(entry.amount * 100), 0) / 100;
    if (!entries.length || total > Math.round(safe * 100) / 100) return;
    commitSavings('eodSweep', entries, null, () => {
      setModal(null);
      toast2(f(total,sym) + ' saved across your jars. You can undo it today.');
    });
  };
  const handleReverseSweep = sweep => {
    if (!sweep.jar_id || !isToday(sweep.created_at || sweep.ts)) {
      toast2('Only today’s sweeps can be reversed.');
      return;
    }
    commitSavings('reverse', [], sweep.id, () => toast2(f(sweep.amount,sym) + ' returned to today’s budget.'));
  };
  const handleDeleteJar = jar => {
    if(!window.confirm(`Delete “${jar.name}”? Its saved balance (${sym}${jar.current_balance||0}) will be removed from this tracker. This cannot be undone.`))return;
    deleteJar(jar.id);toast2(`“${jar.name}” deleted.`);
  };
  const handleSaveQL = updated => {
    const next = updated.id
      ? quickLogs.map(q => q.id===updated.id ? {...q,...updated} : q)
      : [...quickLogs, {...updated, id:crypto.randomUUID()}];
    setQuickLogs(next); toast2('Quick log saved!'); setModal(null);
  };
  const handleDeleteQL = id => { setQuickLogs(quickLogs.filter(q=>q.id!==id)); setModal(null); toast2('Shortcut deleted'); };
  const handleCreateJar = jar => { addJar({...jar,id:crypto.randomUUID(),position:jars.length}); toast2('✨ New jar created!'); };
  const handleSaveLimitBoost = (newLimit, boost) => {
    updateSettings({daily_limit:newLimit});
    if(boost>0) addTxn({amount:boost,category:'Income',label:'Income boost',type:'income'});
    toast2('Daily limit updated!');
  };
  const handleSettingChange = (field, value) => { updateSettings({[field]:value}); toast2('Setting updated!'); };

  /* ── RENDER TABS ── */
  const pct = availableBudget>0?Math.round((safe/availableBudget)*100):0;
  const lpTimerRef = useRef(null);

  return <>
    <style>{CSS}</style>
    <div style={{background:T.bg,minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center'}}>
      <div className="app-shell" style={{'--app-bg':T.bg,'--app-accent':T.violet,'--ui-border':T.bdr,'--ui-radius-card':'16px','--ui-radius-control':'11px','--ui-control-height':'42px','--ui-text-xs':'11px','--ui-space-1':'4px','--ui-space-2':'8px','--ui-space-3':'12px','--ui-space-4':'16px','--ui-shadow-card':'0 8px 24px rgba(10,18,30,.035)',width:'100%',minHeight:'100dvh',position:'relative',background:T.bg}}>
        <DesktopNav tab={tab} setTab={setTab} T={T}/>
        <div className="app-content">

          {/* ── HOME ── */}
          {tab==='home'&&<div className="app-page" style={{background:T.bg,minHeight:'100vh'}}>
            <div className="home-dashboard-grid">
            <div className="home-hero home-financial-hero" style={{padding:'38px 22px 0',background:`radial-gradient(ellipse at 12% 0%,${T.violet}20,transparent 44%),radial-gradient(ellipse at 92% 12%,${T.mint}15,transparent 38%)`}}>
              {/* Time + dark mode */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <span style={{fontSize:18,fontWeight:800,background:`linear-gradient(135deg,${T.violet},${T.mint})`,WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}</span>
                  <button onClick={()=>setModal('timeline')} style={{background:T.slate,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:T.muted}}>📋 Timeline</button>
                </div>
                <button onClick={()=>setThemePreference(dark?'light':'dark')} style={{width:36,height:36,borderRadius:12,background:T.slate,border:`1px solid ${T.bdr}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,cursor:'pointer'}}>{dark?'☀️':'🌙'}</button>
              </div>
              {/* Greeting */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
                <div>
                  <div style={{fontSize:12,color:T.muted,fontWeight:500}}>{new Date().toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'})}</div>
                  <div style={{fontSize:20,fontWeight:800,color:T.text}}>👋 Hey, {settings?.name?.split(' ')[0]||'there'}!</div>
                </div>
                <div style={{display:'flex',gap:7,marginTop:4}}>
                  <div style={{background:T.amber+'1C',border:`1.5px solid ${T.amber}44`,borderRadius:20,padding:'5px 11px',fontSize:13,fontWeight:700,color:'#A36A00',display:'flex',alignItems:'center',gap:3}}>🔥{streak}</div>
                  <button onClick={openSweep} style={{background:T.mint+'1C',border:`1.5px solid ${T.mint}44`,borderRadius:20,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:'#007A5E'}}>💸 Sweep</button>
                </div>
              </div>
              {/* Gauge card */}
              <div style={{background:T.card,borderRadius:28,padding:'18px 16px 20px',boxShadow:'0 4px 28px rgba(108,92,231,.10)',border:`1px solid ${T.bdr}`,marginBottom:16}}>
                <div className="today-brief">
                  <div className="today-brief-top">
                    <div>
                      <p className="today-eyebrow">YOUR DAILY SPENDING PLAN</p>
                      <h1>Safe to spend today</h1>
                    </div>
                    <span className="today-percent">{pct}% left</span>
                  </div>
                  <div className="today-amount">{f(safe,sym)}</div>
                  <div className="today-meter" role="progressbar" aria-label="Daily budget remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,pct))}><span style={{width:Math.max(0,Math.min(100,pct))+'%'}}/></div>
                  <div className="today-details">
                    <span>{f(todaySpend,sym)} used</span>
                    <span>{f(availableBudget,sym)} available today</span>
                  </div>
                  <button className="today-action" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})}>
                    <span aria-hidden="true">＋</span> Log expense
                  </button>
                </div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'9px 12px',marginTop:2,marginBottom:8,borderRadius:13,background:rolloverBalance>0?T.mintA:rolloverBalance<0?T.amberA:T.slate,border:`1px solid ${rolloverBalance>0?T.mint+'30':rolloverBalance<0?T.amber+'30':T.bdr}`}}>
                  <span style={{fontSize:11,fontWeight:650,color:T.muted}}>{rolloverBalance>0?'Carried forward from previous days':rolloverBalance<0?'Previous-day overspend adjustment':'Previous-day balance'}</span>
                  <span style={{fontSize:12,fontWeight:850,color:rolloverBalance>0?T.mint:rolloverBalance<0?T.amber:T.muted,fontVariantNumeric:'tabular-nums'}}>{rolloverBalance>0?'+':rolloverBalance<0?'−':''}{f(Math.abs(rolloverBalance),sym)}</span>
                </div>
                {forecast&&<div style={{marginTop:12,padding:'8px 14px',background:forecast.isGood?T.mintA:T.amberA,borderRadius:14,border:`1px solid ${forecast.isGood?T.mint+'33':T.amber+'33'}`,fontSize:12,fontWeight:600,color:forecast.isGood?'#007A5E':'#A36A00'}}>📈 {forecast.text}</div>}
                <div style={{display:'flex',gap:10,marginTop:14}}>
                  <Pill label="Spent Today" value={f(todaySpend,sym)} color={T.coral} T={T}/>
                  <Pill label="Daily Limit ✏️" value={f(dailyLimit,sym)} color={T.violet} T={T} onClick={()=>setModal('editLimit')}/>
                  <Pill label="Remaining" value={`${pct}%`} color={T.mint} T={T}/>
                </div>
              </div>
            </div>
            {/* Quick Log */}
            <div className="home-quicklog" style={{padding:'24px 22px 22px',marginBottom:20,background:T.card,border:`1px solid ${T.bdr}`,borderRadius:24,boxShadow:'0 14px 40px rgba(24,35,28,.045)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div><div style={{fontSize:15,fontWeight:800,color:T.text}}>⚡ Quick Log</div><div style={{fontSize:10,color:T.muted,marginTop:1}}>Tap · Hold for custom amount</div></div>
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:T.violetA,border:`1px solid ${T.violet}33`,borderRadius:14,padding:'6px 12px',fontSize:11,fontWeight:700,color:T.violet,cursor:'pointer'}}>✏️ Edit All</button>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
                {quickLogs.map(item=>{const hit=tapped===item.id;return <div key={item.id} style={{position:'relative'}}>
                  <button className="quick-log-tile" onPointerDown={()=>tileDown(item)} onPointerUp={()=>tileUp(item)} onPointerLeave={()=>clearTimeout(lpTimer.current)} style={{width:'100%',background:hit?CAT[item.category||item.cat]?.a:T.card,border:`1.5px solid ${hit?CAT[item.category||item.cat]?.c+'88':T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,transform:hit?'scale(.9)':'scale(1)',transition:'all .15s cubic-bezier(.4,0,.2,1)'}}>
                    <span className="quick-log-icon" style={{fontSize:20,lineHeight:1.2}}>{item.emoji||item.e}</span>
                    <span style={{fontSize:11,fontWeight:700,color:T.text,lineHeight:1.2}}>{item.label}</span>
                    <span style={{fontSize:11,color:T.muted}}>{sym}{item.amount||item.amt}</span>
                  </button>
                  <button onClick={e=>{e.stopPropagation();setModal({type:'editQL',item});}} style={{position:'absolute',top:-5,right:-5,width:22,height:22,borderRadius:'50%',background:T.violet,border:'none',color:'#fff',fontSize:9,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(108,92,231,.5)',zIndex:2}}>✏️</button>
                </div>;})}
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:'none',border:`1.5px dashed ${T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.muted}}><span style={{fontSize:24}}>＋</span><span style={{fontSize:11,fontWeight:600}}>Add</span></button>
              </div>
            </div>
            {/* Recent */}
            <div className="home-recent" style={{padding:'22px 20px',borderRadius:24,background:T.card,border:`1px solid ${T.bdr}`}}>
              <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:4}}>🕐 Recent</div>
              <div style={{fontSize:10,color:T.muted,marginBottom:12}}>Tap a row to reveal delete</div>
              {txnGroups.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13}}><div style={{fontSize:30,marginBottom:6}}>🧾</div>No spends yet — tap a Quick Log tile or ＋ to log your first one</div>}
              {txnGroups.map(([grp,items])=><div key={grp} style={{marginBottom:18}}>
                <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:2,marginBottom:8}}>{grp.toUpperCase()}</div>
                {items.map(t=><TxnRow key={t.id} t={t} onDelete={async id=>{if(await deleteTxn(id))toast2('Transaction deleted');}} sym={sym} T={T}/>)}
              </div>)}
            </div>
            </div>
          </div>}

          {/* ── JARS ── */}
          {tab==='jars'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <div><div className="savings-page-kicker">YOUR GOALS, MADE TANGIBLE</div><div style={{fontSize:26,fontWeight:850,color:T.text,letterSpacing:'-1px'}}>Savings <span style={{color:T.violet}}>Jars</span></div><div style={{fontSize:13,color:T.muted,marginTop:5}}>{f(totalSaved,sym)} saved <span style={{opacity:.55}}>·</span> {f(totalTarget,sym)} target</div></div>
              {safe>0&&<button onClick={openSweep} style={{background:`linear-gradient(135deg,${T.mint},#00C98E)`,border:'none',borderRadius:20,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#003D2E',cursor:'pointer'}}>💸 {f(safe,sym)}</button>}
            </div>
            {txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).length>0&&<div style={{background:T.card,borderRadius:20,padding:14,marginBottom:14,border:`1px solid ${T.mint}44`}}><div style={{fontSize:13,fontWeight:800,color:T.text,marginBottom:8}}>↩️ Today’s sweeps · reversible until midnight</div>{txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).map(t=><div key={t.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:`1px solid ${T.bdr}`}}><div style={{flex:1,fontSize:12,color:T.muted}}>{t.label} · {sym}{t.amount}</div><button disabled={saving} onClick={()=>handleReverseSweep(t)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:12,padding:'6px 10px',fontSize:11,fontWeight:700,color:T.coral,cursor:'pointer'}}>Undo sweep</button></div>)}</div>}
            <div style={{background:T.card,borderRadius:22,padding:'16px 18px',marginBottom:18,border:`1px solid ${T.bdr}`}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:10,alignItems:'center'}}><span style={{fontSize:13,fontWeight:600,color:T.muted}}>Overall progress</span><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{Math.round(vaultPct)}%</span></div>
              <div style={{height:10,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${vaultPct}%`,background:`linear-gradient(90deg,${T.violet},#9B8FFB)`,borderRadius:8,transition:'width 1s'}}/></div>
            </div>
            {jars.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13,marginBottom:14}}><div style={{fontSize:30,marginBottom:6}}>🏦</div>No jars yet — create your first savings goal below</div>}
            {jars.map(j=>{const bal=j.current_balance||0;const tgt=j.target_amount||1;const pct2=Math.min(100,Math.round((bal/tgt)*100));const done=pct2>=100;const daysLeft=Math.max(0,Math.ceil((new Date(j.target_date)-new Date())/864e5));const dailyNeed=daysLeft>0?Math.ceil((tgt-bal)/daysLeft):0;
              return <div key={j.id} className="signature-jar-card" style={{background:T.card,borderRadius:26,padding:22,marginBottom:16,border:`1px solid ${done?j.color+'77':T.bdr}`,boxShadow:done?`0 12px 34px ${j.color}20`:'0 12px 34px rgba(20,24,38,.045)'}}>
                {done&&<div style={{background:j.color+'14',border:`1px solid ${j.color}33`,borderRadius:14,padding:'7px 14px',marginBottom:12,fontSize:13,fontWeight:700,color:j.color}}>🎉 Goal Reached! Congratulations!</div>}
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
                  <div className="signature-jar-icon" style={{width:58,height:58,borderRadius:20,background:`linear-gradient(145deg,${j.color}2B,${j.color}0C)`,border:`1px solid ${j.color}55`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:29,boxShadow:`inset 0 1px rgba(255,255,255,.16),0 8px 22px ${j.color}16`}}>{j.icon}</div>
                  <div style={{flex:1}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{j.name}</div><div style={{fontSize:12,color:T.muted}}>{done?'🏆 Target reached!':daysLeft>0?`🗓 ${daysLeft} days left`:'⚠️ Past target'}</div></div>
                  <div style={{background:done?j.color:j.color+'18',border:`1px solid ${j.color}3A`,borderRadius:14,padding:'5px 12px',fontSize:16,fontWeight:900,color:done?'#fff':j.color}}>{pct2}%</div>
                </div>
                <div style={{height:14,background:T.slate,borderRadius:10,overflow:'hidden',marginBottom:10}}>
                  <div style={{height:'100%',width:`${pct2}%`,background:`linear-gradient(90deg,${j.color}88,${j.color})`,borderRadius:10,position:'relative',overflow:'hidden',transition:'width 1.2s cubic-bezier(.4,0,.2,1)'}}>
                    <div style={{position:'absolute',inset:0,background:'linear-gradient(90deg,transparent 35%,rgba(255,255,255,.42) 52%,transparent 68%)',backgroundSize:'200% 100%',animation:'shimmer 2.6s infinite linear'}}/>
                  </div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
                  <div><div style={{fontSize:17,fontWeight:800,color:j.color}}>{f(bal,sym)}</div><div style={{fontSize:11,color:T.muted}}>saved</div></div>
                  <div style={{textAlign:'right'}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{f(tgt,sym)}</div><div style={{fontSize:11,color:T.muted}}>goal</div></div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>{!done&&daysLeft>0&&dailyNeed>0&&<span style={{background:T.violetA,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'4px 10px',fontSize:11,fontWeight:600,color:T.violet}}>{sym}{dailyNeed}/day</span>}</div>
                  <div style={{display:'flex',gap:8}}>{!done&&<button onClick={()=>setModal({type:'deposit',jar:j})} style={{background:`linear-gradient(135deg,${j.color},${j.color}CC)`,border:'none',borderRadius:16,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#fff',cursor:'pointer'}}>＋ Add</button>}<button onClick={()=>handleDeleteJar(j)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:16,padding:'9px 12px',fontSize:12,fontWeight:700,color:T.coral,cursor:'pointer'}}>🗑 Delete</button></div>
                </div>
              </div>;})}
            <button onClick={()=>setModal('createJar')} style={{width:'100%',padding:'16px',background:'none',border:`2px dashed ${T.bdr}`,borderRadius:24,fontSize:14,fontWeight:600,color:T.muted,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>✨ Create New Jar</button>
          </div>}

          {/* ── ANALYTICS ── */}
          {tab==='analytics'&&<div className="app-page analytics-page" style={{padding:'42px 24px 32px',background:T.bg,minHeight:'100vh',maxWidth:1180,margin:'0 auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:22}}>
              <div><div style={{fontSize:10,fontWeight:850,letterSpacing:2.4,color:T.violet,marginBottom:8}}>YOUR MONEY, IN FOCUS</div><div style={{fontSize:30,fontWeight:900,color:T.text,letterSpacing:'-1.2px',lineHeight:1.1}}>Spending insights</div><div style={{fontSize:13,color:T.muted,marginTop:8}}>Understand your habits. Make every rupee count.</div></div>
              <div style={{padding:'12px 16px',borderRadius:16,background:T.card,border:`1px solid ${T.bdr}`,minWidth:150}}><div style={{fontSize:10,fontWeight:800,letterSpacing:1.2,color:T.muted}}>SELECTED PERIOD</div><div style={{fontSize:20,fontWeight:900,color:T.text,marginTop:4}}>{aRange} days</div></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginBottom:20}}>
              <div style={{padding:'18px 20px',borderRadius:22,background:`linear-gradient(135deg,${T.violet}18,${T.card})`,border:`1px solid ${T.violet}35`,position:'relative',overflow:'hidden'}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>TOTAL SPENDING</div><div style={{fontSize:27,fontWeight:900,letterSpacing:'-.8px',color:T.text,marginTop:8}}>{f(analyticsTotal,sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Across the selected period</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>CATEGORIES USED</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{catTotals.length}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Where your money went</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>DAILY AVERAGE</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{f(analyticsTotal/Math.max(1,aRange),sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Average per calendar day</div></div>
            </div>
            <div style={{fontSize:12,color:T.muted,marginBottom:10}}>Choose a time window · figures update with your transactions</div><div style={{display:'flex',gap:7,marginBottom:18}}>{[7,30,90].map(days=><button key={days} type="button" aria-pressed={aRange===days} onClick={()=>setARange(days)} style={{flex:1,minHeight:42,padding:'9px 8px',borderRadius:12,border:`1px solid ${aRange===days?T.violet:T.bdr}`,background:aRange===days?T.violetA:T.card,color:aRange===days?T.violet:T.muted,fontSize:12,fontWeight:800,cursor:'pointer',transition:'background .18s,border-color .18s,color .18s'}}>{days} days</button>)}</div>
            <div style={{display:'flex',background:T.slate,borderRadius:18,padding:4,marginBottom:20}}>
              {[{id:'bar',l:'📊 Bar'},{id:'donut',l:'🍩 Donut'},{id:'funnel',l:'🔻 Funnel'}].map(v=><button key={v.id} aria-pressed={aView===v.id} onClick={()=>setAView(v.id)} style={{flex:1,padding:'9px 4px',border:'none',borderRadius:14,background:aView===v.id?T.card:'none',fontSize:12,fontWeight:700,color:aView===v.id?T.violet:T.muted,cursor:'pointer',transition:'all .25s',boxShadow:aView===v.id?'0 2px 8px rgba(108,92,231,.12)':'none'}}>{v.l}</button>)}
            </div>
            <div style={{background:T.card,borderRadius:26,padding:'22px 18px',marginBottom:22,border:`1px solid ${T.bdr}`,boxShadow:'0 14px 38px rgba(12,18,32,.045)'}}>
              {aView==='bar'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Daily spending — last {aRange} days</div>
                {analyticsTotal===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No expense records in this period yet. Add an expense and the chart will update automatically.</div>:<ResponsiveContainer width="100%" height={220}><BarChart data={barData} barSize={aRange===7?28:12} margin={{top:4,right:12,bottom:0,left:0}}>
                  <XAxis dataKey="name" tick={{fontSize:10,fill:T.muted}} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fontSize:9,fill:T.muted}} axisLine={false} tickLine={false} tickFormatter={v=>`${sym}${v}`} width={42}/>
                  <Tooltip formatter={v=>[f(v,sym),'Spent']} contentStyle={{borderRadius:14,border:`1px solid ${T.bdr}`,fontSize:12,background:T.card,color:T.text}}/>
                  <Bar dataKey="spend" radius={[8,8,0,0]}>{barData.map((e,i)=><Cell key={i} fill={e.isToday?T.violet:T.violet+'77'}/>)}</Bar>
                </BarChart></ResponsiveContainer>}</>}
              {aView==='donut'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Spending by category</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending yet. Your breakdown will appear here.</div>:<ResponsiveContainer width="100%" height={220}><PieChart><Pie data={catTotals} cx="50%" cy="50%" innerRadius={55} outerRadius={82} dataKey="value" paddingAngle={3}>{catTotals.map((_,i)=><Cell key={i} fill={C6[i%C6.length]}/>)}</Pie><Tooltip content={<PremiumChartTooltip sym={sym}/>} cursor={false} wrapperStyle={{zIndex:40,outline:'none'}}/></PieChart></ResponsiveContainer>}
                <div style={{display:'flex',flexWrap:'wrap',gap:8,padding:'0 8px'}}>{catTotals.map((c,i)=><div key={c.name} style={{display:'flex',alignItems:'center',gap:4}}><div style={{width:8,height:8,borderRadius:'50%',background:C6[i%C6.length]}}/><span style={{fontSize:11,color:T.muted}}>{c.name}</span></div>)}</div></>}
              {aView==='funnel'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:14,paddingLeft:8}}>Spending pyramid</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending to display yet.</div>:catTotals.map((cat,i)=>{const tot=catTotals.reduce((s,c)=>s+c.value,0);const w=Math.max(15,(cat.value/(catTotals[0]?.value||1))*100);const col=C6[i%C6.length];
                  return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:56,fontSize:11,fontWeight:600,color:T.muted,textAlign:'right',flexShrink:0}}>{CAT[cat.name]?.e} {cat.name}</div>
                    <div style={{flex:1,height:28,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${w}%`,background:`linear-gradient(90deg,${col}66,${col})`,borderRadius:8,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:8,transition:'width .8s cubic-bezier(.4,0,.2,1)'}}><span style={{fontSize:10,fontWeight:700,color:'#fff'}}>{f(cat.value,sym)}</span></div></div>
                    <div style={{width:32,fontSize:11,fontWeight:800,color:col,flexShrink:0,textAlign:'right'}}>{Math.round((cat.value/tot)*100)}%</div>
                  </div>;})}
              </>}
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:14}}><div><div style={{fontSize:10,fontWeight:850,letterSpacing:1.8,color:T.violet,marginBottom:5}}>SPENDING BREAKDOWN</div><div style={{fontSize:18,fontWeight:850,color:T.text,letterSpacing:'-.4px'}}>Top categories</div></div><div style={{fontSize:11,color:T.muted}}>{catTotals.length} categories</div></div>
            {catTotals.slice(0,5).map(cat=>{const cfg=CAT[cat.name]||CAT.Other;const tot=catTotals.reduce((s,c)=>s+c.value,0);return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',marginBottom:8,background:T.card,borderRadius:20,border:`1px solid ${T.bdr}`}}>
              <div style={{width:40,height:40,borderRadius:13,background:cfg.a,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18}}>{cfg.e}</div>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:T.text}}>{cat.name}</div><div style={{height:4,background:T.slate,borderRadius:4,marginTop:5}}><div style={{height:'100%',width:`${Math.round((cat.value/catTotals[0].value)*100)}%`,background:cfg.c,borderRadius:4}}/></div></div>
              <div style={{textAlign:'right'}}><div style={{fontSize:14,fontWeight:800,color:T.text}}>{f(cat.value,sym)}</div><div style={{fontSize:11,color:T.muted}}>{Math.round((cat.value/tot)*100)}%</div></div>
            </div>;})}
          </div>}

          {/* ── PROFILE ── */}
          {tab==='profile'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{borderRadius:30,padding:'30px 26px',marginBottom:18,color:'#fff',textAlign:'center',position:'relative'}}>
              <button onClick={()=>setModal('editProfile')} style={{position:'absolute',top:16,right:16,background:'rgba(255,255,255,.2)',border:'1px solid rgba(255,255,255,.3)',borderRadius:12,padding:'6px 12px',color:'#fff',fontSize:12,fontWeight:700,cursor:'pointer'}}>✏️ Edit</button>
              {userAvatar
                ? <img src={userAvatar} alt="avatar" style={{width:76,height:76,borderRadius:'50%',border:'3px solid rgba(255,255,255,.3)',margin:'0 auto 12px',display:'block'}}/>
                : <div style={{width:76,height:76,borderRadius:'50%',background:'rgba(255,255,255,.18)',border:'3px solid rgba(255,255,255,.3)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:38,margin:'0 auto 12px'}}>🎓</div>}
              <div style={{fontSize:22,fontWeight:900}}>{settings?.name||userEmail?.split('@')[0]||'Your profile'}</div>
              <div style={{fontSize:13,opacity:.82,marginTop:3}}>{settings?.course} {settings?.branch?`· ${settings.branch}`:''}</div>
              <div style={{display:'inline-block',background:'rgba(255,255,255,.18)',borderRadius:22,padding:'6px 18px',marginTop:14,fontSize:13,fontWeight:700}}>Level {Math.min(15,Math.floor(totalSaved/1000)+1)} Campus Saver ✨</div>
              <div style={{marginTop:12}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:11,opacity:.75,marginBottom:6}}><span>{totalSaved%1000} XP</span><span>1,000 → Level {Math.min(15,Math.floor(totalSaved/1000)+2)}</span></div>
                <div style={{height:7,background:'rgba(255,255,255,.18)',borderRadius:4}}><div style={{height:'100%',width:`${((totalSaved%1000)/1000)*100}%`,background:'rgba(255,255,255,.85)',borderRadius:4,transition:'width 1s'}}/></div>
              </div>
            </div>
            <div className="profile-stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:10,marginBottom:22}}>
              <StatCard emoji="🔥" label="Day Streak" value={streak} color={T.amber} T={T}/>
              <StatCard emoji="💰" label="Total Saved" value={f(totalSaved,sym)} color={T.mint} T={T}/>
              <StatCard emoji="🏆" label="Badges" value={`${mergedBadges.filter(b=>b.earned).length}/${mergedBadges.length}`} color={T.violet} T={T}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>🏅 Achievements</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:20}}>
              {(showAllBadges?mergedBadges:mergedBadges.slice(0,3)).map(b=><button key={b.id} onClick={()=>setModal({type:'badge',badge:{badge_id:b.id,progress:b.progress,earned_at:b.earned?new Date().toISOString():null}})} style={{background:b.earned?T.card:T.slate,borderRadius:20,padding:'14px 8px',textAlign:'center',border:`1.5px solid ${b.earned?T.violet+'2A':T.bdr}`,opacity:b.earned?1:.58,boxShadow:b.earned?`0 3px 14px ${T.violet}12`:'none',cursor:'pointer',position:'relative'}}>
                <div style={{fontSize:28,marginBottom:5,filter:b.earned?'none':'grayscale(.6)'}}>{b.e}</div>
                <div style={{fontSize:10,fontWeight:700,color:b.earned?T.text:T.muted,lineHeight:1.3,marginBottom:b.earned?0:6}}>{b.name}</div>
                {!b.earned&&<div style={{height:4,background:T.bdr,borderRadius:4,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.round((b.progress/(b.goal||1))*100)}%`,background:T.violet,borderRadius:4}}/></div>}
                {b.earned&&<div style={{position:'absolute',top:6,right:6,width:16,height:16,borderRadius:'50%',background:T.mint,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,color:'#003D2E',fontWeight:800}}>✓</div>}
              </button>)}
            </div>
            {mergedBadges.length>3&&<button onClick={()=>setShowAllBadges(v=>!v)} style={{width:'100%',marginTop:-8,marginBottom:20,padding:'11px 14px',borderRadius:14,border:`1px solid ${T.violet}44`,background:T.violetA,color:T.violet,fontSize:13,fontWeight:800,cursor:'pointer'}}>{showAllBadges?'Show less':`View all ${mergedBadges.length} achievements ↓`}</button>}
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>⚙️ Preferences</div>
            <div style={{background:T.card,borderRadius:18,padding:16,marginBottom:10,border:`1px solid ${T.bdr}`}}><div style={{fontSize:11,fontWeight:800,color:T.muted,marginBottom:10}}>APPEARANCE</div><div style={{display:'flex',gap:7}}>{[{id:'light',label:'☀️ Light'},{id:'dark',label:'🌙 Dark'},{id:'system',label:'🖥 System'}].map(opt=><button key={opt.id} onClick={()=>setThemePreference(opt.id)} style={{flex:1,padding:'10px 5px',background:themePreference===opt.id?T.violet:T.slate,color:themePreference===opt.id?'#fff':T.muted,border:`1.5px solid ${themePreference===opt.id?T.violet:T.bdr}`,borderRadius:13,fontSize:11,fontWeight:700,cursor:'pointer'}}>{opt.label}</button>)}</div><div style={{fontSize:11,color:T.muted,marginTop:8}}>System follows your device appearance setting.</div></div>
            <SettingRow label="Daily Budget Limit" field="daily_limit" type="number" value={dailyLimit} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Monthly Budget" field="monthly_budget" type="number" value={settings?.monthly_budget??15000} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow field="currency" type="currency" value={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Notifications" field="notifications" type="toggle" value={settings?.notifications??true} T={T} onChange={handleSettingChange}/>
            {/* Sign out */}
            <button onClick={onSignOut} style={{width:'100%',marginTop:20,padding:'14px',background:'none',border:`1.5px solid ${T.coral}44`,borderRadius:18,fontSize:14,fontWeight:700,color:T.coral,cursor:'pointer'}}>Sign Out</button>
            <div style={{fontSize:11,color:T.muted,textAlign:'center',marginTop:10}}>{userEmail}</div>
          </div>}

        </div>

        {/* FAB */}
        <button className="app-fab" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})} style={{position:'fixed',bottom:78,right:'max(16px, calc((100vw - 430px)/2 + 16px))',width:50,height:50,borderRadius:'50%',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',color:'#fff',fontSize:23,cursor:'pointer',boxShadow:`0 6px 24px ${T.violet}66`,zIndex:90,display:'flex',alignItems:'center',justifyContent:'center'}}>＋</button>
        <BottomNav tab={tab} setTab={setTab} T={T}/>

        {/* ── MODALS ── */}
        {modal?.type==='limitReached'&&<COverlay onClose={()=>setModal(null)}><div style={{background:T.card,width:'100%',maxWidth:380,borderRadius:28,padding:24,animation:'popIn .3s ease'}} onClick={e=>e.stopPropagation()}><div style={{fontSize:38,textAlign:'center',marginBottom:8}}>🪙</div><div style={{fontSize:19,fontWeight:900,color:T.text,textAlign:'center',marginBottom:8}}>Daily limit reached</div><div style={{fontSize:13,color:T.muted,textAlign:'center',lineHeight:1.6,marginBottom:16}}>You have used all your available money for today. Add money to your daily budget before recording another expense.</div><div style={{background:T.inBg,borderRadius:14,padding:12,marginBottom:16,textAlign:'center'}}><div style={{fontSize:10,color:T.muted,fontWeight:700}}>AVAILABLE TODAY</div><div style={{fontSize:22,fontWeight:900,color:T.coral}}>{sym}{Math.round(safe*100)/100}</div></div><button onClick={()=>setModal({type:'txn',initCat:'Income',initLbl:'Money added'})} style={{width:'100%',padding:14,background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:16,fontSize:14,fontWeight:800,color:'#fff',cursor:'pointer',marginBottom:8}}>＋ Add money first</button><button onClick={()=>setModal(null)} style={{width:'100%',padding:11,background:'none',border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:13,color:T.muted,cursor:'pointer'}}>Cancel</button></div></COverlay>}
        {modal?.type==='txn'&&<TxnModal onClose={()=>setModal(null)} onAdd={handleAddTxn} T={T} sym={sym} initCat={modal.initCat} initAmt={modal.initAmt} initLbl={modal.initLbl}/>} 
        {modal==='sweep'&&<SweepModal safe={safe} jars={jars} onSweep={handleSweep} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal?.type==='deposit'&&<DepositModal jar={modal.jar} onDeposit={handleDeposit} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal==='createJar'&&<CreateJarModal onClose={()=>setModal(null)} onCreate={handleCreateJar} T={T}/>}
        {modal?.type==='editQL'&&<QLEditModal item={modal.item} onSave={handleSaveQL} onDelete={handleDeleteQL} onClose={()=>setModal(null)} T={T}/>}
        {modal?.type==='badge'&&<BadgeModal badge={modal.badge} meta={BADGES_META.find(m=>m.id===modal.badge.badge_id)} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editProfile'&&<ProfileEditModal settings={settings} onSave={p=>{updateSettings(p);toast2('Profile saved!');}} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editLimit'&&<LimitModal current={dailyLimit} onSave={(lim,boost)=>{handleSaveLimitBoost(lim,boost);setModal(null);}} onClose={()=>setModal(null)} T={T} sym={sym}/>}
        {modal==='timeline'&&<div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'flex-end'}} onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)',margin:'0 auto'}}>
            <MHead title="Today's Timeline" onClose={()=>setModal(null)} T={T}/>
            <div style={{padding:'0 20px 36px',maxHeight:'60vh',overflowY:'auto'}}>
              {txns.filter(t=>isToday(t.created_at||t.ts)).sort((a,b)=>new Date(a.created_at||a.ts)-new Date(b.created_at||b.ts)).map((t,i,arr)=>{const cfg=CAT[t.category||t.cat]||CAT.Other;return <div key={t.id} style={{display:'flex',gap:12,position:'relative',marginBottom:i===arr.length-1?0:16}}>
                {i<arr.length-1&&<div style={{position:'absolute',left:19,top:42,bottom:-16,width:2,background:T.bdr}}/>}
                <div style={{width:40,height:40,borderRadius:13,background:cfg.a,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,zIndex:1}}>{cfg.e}</div>
                <div style={{flex:1}}><div style={{display:'flex',justifyContent:'space-between'}}><span style={{fontSize:14,fontWeight:600,color:T.text}}>{t.label}</span><span style={{fontSize:14,fontWeight:800,color:t.type==='expense'?T.coral:T.mint}}>{t.type==='expense'?'-':'+'}{sym}{t.amount||t.amt}</span></div><div style={{fontSize:11,color:T.muted}}>{t.category||t.cat} · {hm(t.created_at||t.ts)}</div></div>
              </div>;})}
            </div>
          </div>
        </div>}

        {!settings?.onboarded&&<Onboarding settings={settings} onDone={p=>updateSettings(p)} T={T}/>}
        {confetti&&<Confetti milestone={confetti.milestone} onDone={()=>setConfetti(null)}/>}
        {toast&&<Toast msg={toast} T={T} onDone={()=>setToast(null)}/>}
      </div>
    </div>
  </>;
}
,sym:'Afunction SettingRow({label,value,prefix='',field,type,T,onChange}){
  const [editing,setEditing]=useState(false);const [val,setVal]=useState(String(value));
  if(type==='currency')return <CurrencyPicker value={value} T={T} onSelect={sym=>onChange(field,sym)}/>;
  if(type==='toggle')return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${T.bdr}`}}>
    <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
    <button onClick={()=>onChange(field,!value)} style={{width:48,height:26,borderRadius:13,border:'none',cursor:'pointer',background:value?T.mint:'#CCC',position:'relative',transition:'background .3s'}}><div style={{position:'absolute',top:3,left:value?22:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .3s'}}/></button>
  </div>;
  return <div style={{padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${editing?T.violet:T.bdr}`,transition:'border .2s'}}>
    {editing?<div style={{display:'flex',gap:8,alignItems:'center'}}><div style={{flex:1}}><div style={{fontSize:10,fontWeight:700,color:T.violet,marginBottom:4}}>{label?.toUpperCase()}</div><input type={type||'text'} value={val} onChange={e=>setVal(e.target.value)} autoFocus style={{width:'100%',padding:'8px 0',background:'none',border:'none',fontSize:18,fontWeight:800,color:T.violet,outline:'none'}}/></div>
      <button onClick={()=>{const n=type==='number'?parseFloat(val):val;if(n)onChange(field,n);setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.mintA,border:`1px solid ${T.mint}33`,color:'#007A5E',fontSize:18,cursor:'pointer'}}>✓</button>
      <button onClick={()=>{setVal(String(value));setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.coralA,border:`1px solid ${T.coral}33`,color:T.coral,fontSize:18,cursor:'pointer'}}>✕</button>
    </div>:<div onClick={()=>setEditing(true)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',cursor:'pointer'}}>
      <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
      <div style={{display:'flex',alignItems:'center',gap:6}}><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{prefix}{value}</span><span style={{fontSize:11,color:T.muted}}>✏️</span></div>
    </div>}
  </div>;
}

/* ── FIRST-RUN WELCOME (shown once per new account) ─────────── */
function Onboarding({settings,onDone,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const [limit,setLimit]=useState(String(settings?.daily_limit||500));
  const [monthly,setMonthly]=useState(String(settings?.monthly_budget||15000));
  const [currency,setCurrency]=useState(settings?.currency||'₹');
  const ok=name.trim()&&parseFloat(limit)>0&&parseFloat(monthly)>0;
  const box={width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'};
  const lbl={fontSize:10,fontWeight:700,color:T.muted,marginBottom:5};
  return <div style={{position:'fixed',inset:0,zIndex:300,background:T.bg,overflowY:'auto'}}>
    <div style={{maxWidth:430,margin:'0 auto',padding:'48px 20px 40px'}}>
      <div style={{fontSize:44,marginBottom:8}}>👋</div>
      <div style={{fontSize:24,fontWeight:900,color:T.text}}>Welcome! Let's set you up</div>
      <div style={{fontSize:14,color:T.muted,margin:'6px 0 22px'}}>Your account starts fresh — only you can see this data.</div>
      <div style={{display:'flex',flexDirection:'column',gap:14}}>
        <div><div style={lbl}>YOUR NAME</div><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={box}/></div>
        <div style={{display:'flex',gap:10}}>
          <div style={{flex:1}}><div style={lbl}>COURSE</div><input value={course} onChange={e=>setCourse(e.target.value)} placeholder="BTech" style={box}/></div>
          <div style={{flex:1}}><div style={lbl}>BRANCH</div><input value={branch} onChange={e=>setBranch(e.target.value)} placeholder="Data Science" style={box}/></div>
        </div>
        <div><div style={lbl}>CURRENCY</div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{CURRENCIES.map(c=><button key={c.sym} onClick={()=>setCurrency(c.sym)} style={{padding:'8px 14px',background:currency===c.sym?T.violet:T.slate,color:currency===c.sym?'#fff':T.muted,border:`1.5px solid ${currency===c.sym?T.violet:T.bdr}`,borderRadius:14,fontSize:13,fontWeight:700,cursor:'pointer'}}>{c.label}</button>)}</div></div>
        <div><div style={lbl}>DAILY SPENDING LIMIT</div><input type="number" value={limit} onChange={e=>setLimit(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <div><div style={lbl}>MONTHLY BUDGET</div><input type="number" value={monthly} onChange={e=>setMonthly(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <button disabled={!ok} onClick={()=>onDone({name:name.trim(),course:course.trim(),branch:branch.trim(),currency,daily_limit:parseFloat(limit),monthly_budget:parseFloat(monthly),onboarded:true})} style={{marginTop:6,padding:'16px',background:ok?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#ccc',border:'none',borderRadius:20,fontSize:16,fontWeight:700,color:ok?'#fff':'#999',cursor:ok?'pointer':'not-allowed'}}>Start saving 🚀</button>
      </div>
    </div>
  </div>;
}

/* ── MODAL: PROFILE EDIT ────────────────────────────────────── */
function ProfileEditModal({settings,onSave,onClose,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const fields=[{lbl:'FULL NAME',v:name,set:setName,ph:'Your name'},{lbl:'COURSE',v:course,set:setCourse,ph:'e.g. BTech, BSc'},{lbl:'BRANCH / MAJOR',v:branch,set:setBranch,ph:'e.g. Data Science, CS'}];
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 36px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="Edit Profile" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px',display:'flex',flexDirection:'column',gap:14}}>
      {fields.map(r=><div key={r.lbl}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>{r.lbl}</div>
        <input placeholder={r.ph} value={r.v} onChange={e=>r.set(e.target.value)} style={{width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>)}
      <button onClick={()=>{onSave({name:name.trim(),course:course.trim(),branch:branch.trim()});onClose();}} style={{padding:'15px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer'}}>Save Profile</button>
    </div>
  </div></BSOverlay>;
}

function PremiumChartTooltip({ active, payload, sym }) {
  if (!active || !payload?.length) return null;
  const point = payload[0];
  return <div style={{minWidth:116,padding:'11px 14px',borderRadius:13,background:'#10131A',border:'1px solid rgba(255,255,255,.16)',boxShadow:'0 12px 32px rgba(0,0,0,.42)',color:'#F7F7FB',pointerEvents:'none'}}>
    <div style={{fontSize:11,fontWeight:700,color:'#C8C3D8',marginBottom:5}}>{point.name || point.payload?.name || 'Category'}</div>
    <div style={{fontSize:15,fontWeight:850,color:'#FFFFFF',fontVariantNumeric:'tabular-nums'}}>{f(point.value,sym)}</div>
  </div>;
}

/* ══════════════════════════════════════════════════════════════
   MAIN APP COMPONENT
══════════════════════════════════════════════════════════════ */
export default function MainApp({ onSignOut, userEmail, userAvatar, accountCreatedAt }) {
  /* ── store ── */
  const { txns, jars, quickLogs, settings,
          addTxn, deleteTxn, addJar, deleteJar, saveSavings,
          setQuickLogs, updateSettings, error, clearError } = useStore();

  /* ── local UI state ── */
  const [themePreference, setThemePreference] = useState(() => localStorage.getItem('sst-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const dark = themePreference === 'dark' || (themePreference === 'system' && systemDark);
  const [tab,     setTab    ] = useState('home');
  const [modal,   setModal  ] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingsLock = useRef(false);
  const [aView,   setAView  ] = useState('bar');
  const [aRange, setARange] = useState(7);
  const [tapped,  setTapped ] = useState(null);
  const [confetti,setConfetti]= useState(null);
  const [toast,   setToast  ] = useState(null);
  const [showAllBadges, setShowAllBadges] = useState(false);
  const [localDayKey, setLocalDayKey] = useState(() => dateKey(new Date()));

  // Refresh the budget boundary at local midnight, and when a sleeping tab wakes.
  useEffect(() => {
    const refreshDay = () => setLocalDayKey(dateKey(new Date()));
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(refreshDay, Math.max(250, nextMidnight.getTime() - now.getTime() + 250));
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [localDayKey]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = e => setSystemDark(e.matches);
    setSystemDark(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => { localStorage.setItem('sst-theme', themePreference); }, [themePreference]);

  const T   = useMemo(() => makeT(dark), [dark]);
  const sym = settings?.currency ?? '₹';

  /* ── computed ── */
  const dailyLimit = settings?.daily_limit ?? 500;
  const budget = useMemo(() => calculateDailyBudget({
    transactions: txns,
    dailyLimit,
    accountCreatedAt,
    settingsCreatedAt: settings?.created_at,
    now: new Date(),
  }), [txns,dailyLimit,accountCreatedAt,settings?.created_at,localDayKey]);
  const todaySpend = budget.todaySpend;
  const todayIncome = budget.todayIncome;
  const rolloverBalance = budget.rolloverBalance;
  const availableBudget = budget.availableBudget;
  const safe = budget.remaining;
  const { streak, zeroDay } = useMemo(()=>{
    const ex = txns.filter(t=>t.type==='expense');
    if(!ex.length) return {streak:0,zeroDay:false};
    const first = new Date(Math.min(...ex.map(t=>new Date(t.created_at||t.ts).getTime()))); first.setHours(0,0,0,0);
    const spentOn = d => ex.filter(t=>dayOf(t.created_at||t.ts)===d.toDateString()).reduce((a,t)=>a+(t.amount||0),0);
    let n=0, zero=false;
    for(let i=0;i<365;i++){
      const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      if(d<first) break;
      const sp=spentOn(d);
      if(i>0 && sp===0) zero=true;
      if(sp<=dailyLimit*0.5) n++;
      else if(i===0) continue;   // today still in progress — don't break the streak yet
      else break;
    }
    return {streak:n,zeroDay:zero};
  },[txns,dailyLimit]);
  const totalSaved = useMemo(() => jars.reduce((s,j) => s+(j.current_balance||0), 0), [jars]);
  const totalTarget= useMemo(() => jars.reduce((s,j) => s+(j.target_amount||0), 0), [jars]);
  const vaultPct   = useMemo(() => totalTarget>0 ? (totalSaved/totalTarget)*100 : 0, [totalSaved,totalTarget]);

  const expenseTxns=useMemo(()=>txns.filter(t=>t.type==='expense'),[txns]);
  // One shared date-filtered dataset drives every analytics visualization and KPI.
  const periodAnalytics=useMemo(()=>buildPeriodAnalytics(expenseTxns,aRange,new Date()),[expenseTxns,aRange,localDayKey]);
  const catTotals=periodAnalytics.catTotals;
  const barData=periodAnalytics.barData;
  const analyticsTotal=periodAnalytics.total;
  const txnGroups = useMemo(()=>{
    const g={};txns.slice(0,40).forEach(t=>{const l=dayLabel(t.created_at||t.ts);(g[l]=g[l]||[]).push(t);});
    return Object.entries(g);
  },[txns]);
  const forecast = useMemo(()=>{
    const now=new Date();const dom=now.getDate();const dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    const mSpend=txns.filter(t=>{const d=new Date(t.created_at||t.ts);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()&&t.type==='expense';}).reduce((s,t)=>s+(t.amount||t.amt||0),0);
    if(!dom||!mSpend)return null;const avg=mSpend/dom;const projected=Math.round(mSpend+avg*(dim-dom));
    const monthlyBudget=settings?.monthly_budget??15000;
    if(projected<=monthlyBudget)return {text:`On track to save ${sym}${monthlyBudget-projected} this month 🎯`,isGood:true};
    return {text:`At this rate, you'll overspend by ${sym}${projected-monthlyBudget} this month ⚠️`,isGood:false};
  },[txns,settings]);

  /* ── merged badges (meta + store) ── */
  const mergedBadges = useMemo(() => {
    const expenses = txns.filter(t=>t.type==='expense');
    const sweeps = txns.filter(t=>t.type==='eodSweep');
    const categories = new Set(expenses.map(t=>t.category||t.cat));
    const hasDeposit = txns.some(t=>t.type==='vaultDeposit');
    const monthlySpend = expenses.filter(t=>{const d=new Date(t.created_at||t.ts),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).reduce((sum,t)=>sum+(t.amount||t.amt||0),0);
    const prog = {
      b1:expenses.length?1:0,b2:Math.min(3,streak),b3:jars.length?1:0,b4:zeroDay?1:0,
      b5:Math.min(5,sweeps.length),b6:Math.min(7,streak),b7:Math.min(10,expenses.length),
      b8:Math.min(50,expenses.length),b9:Math.min(500,totalSaved),b10:Math.min(5000,totalSaved),
      b11:Math.min(4,categories.size),b12:Math.min(3,jars.length),
      b13:jars.some(j=>(j.current_balance||0)>=(j.target_amount||Infinity))?1:0,
      b14:Math.min(10,sweeps.length),b15:Math.min(30,streak),b16:Math.min(100,expenses.length),
      b17:hasDeposit?1:0,b18:settings?.monthly_budget>0&&expenses.length>0&&monthlySpend<=settings.monthly_budget?1:0,
    };
    return BADGES_META.map(m=>({...m,progress:Math.min(m.goal,prog[m.id]||0),earned:(prog[m.id]||0)>=m.goal}));
  },[txns,jars,streak,zeroDay,totalSaved,settings]);

  /* ── actions ── */
  const toast2 = msg => { setToast(msg); setTimeout(()=>setToast(null),2800); };
  useEffect(()=>{ if(error){ toast2(error); clearError(); } },[error]);
  const openSweep = () => { if(!jars.length){ toast2('Create a savings jar first'); return; } if(safe<=0){ toast2('Nothing left to sweep today'); return; } setModal('sweep'); };

  const lpTimer = useRef(null); const lpFired = useRef(false);
  const tileDown = item => { lpFired.current=false; lpTimer.current=setTimeout(()=>{ lpFired.current=true; setModal({type:'txn',initCat:item.category||item.cat,initAmt:String(item.amount||item.amt),initLbl:item.label}); },600); };
  const tileUp   = item => { clearTimeout(lpTimer.current); if(!lpFired.current) { const ok=handleAddTxn({amount:item.amount||item.amt,category:item.category||item.cat,label:item.label,type:'expense'}); if(ok){setTapped(item.id);setTimeout(()=>setTapped(null),400);} } };

  const checkMilestones = (jarId, oldBal, newBal, target) => {
    for(const ms of [25,50,75,100]){
      if(Math.floor((oldBal/target)*100)<ms && Math.floor((newBal/target)*100)>=ms){
        setConfetti({milestone:ms}); break;
      }
    }
  };

  const handleAddTxn = data => {
    if(data.type==='expense' && data.amount>safe){
      setModal({type:'limitReached',attemptedAmount:data.amount});
      return false;
    }
    addTxn(data);
    if(data.type==='income') toast2(`💵 ${sym}${data.amount} added to today's budget!`);
    else toast2(`✅ ${sym}${data.amount} logged to ${data.category}`);
    return true;
  };
  const commitSavings = async (kind, entries, reverseId, onSaved) => {
    if (savingsLock.current) return;
    savingsLock.current = true;
    setSaving(true);
    try {
      const result = await saveSavings(kind, entries, reverseId);
      for (const saved of result.jars) {
        const previous = jars.find(j => j.id === saved.id);
        if (previous && kind !== 'reverse') {
          checkMilestones(saved.id, previous.current_balance, Number(saved.current_balance), saved.target_amount);
        }
      }
      onSaved();
    } catch {
      toast2('Could not confirm the save. Refresh and check your jar before retrying.');
    } finally {
      setSaving(false);
      savingsLock.current = false;
    }
  };
  const handleDeposit = (jarId, amount) => {
    if (!Number.isFinite(amount) || amount < 0.01) return;
    commitSavings('vaultDeposit', [{jar_id:jarId, amount}], null, () => {
      setModal(null);
      toast2(f(amount,sym) + ' added to your jar.');
    });
  };
  const handleSweep = amounts => {
    const entries = Object.entries(amounts).filter(([,value]) => Number(value) > 0)
      .map(([jar_id,value]) => ({jar_id, amount:Number(value)}));
    const total = entries.reduce((sum,entry) => sum + Math.round(entry.amount * 100), 0) / 100;
    if (!entries.length || total > Math.round(safe * 100) / 100) return;
    commitSavings('eodSweep', entries, null, () => {
      setModal(null);
      toast2(f(total,sym) + ' saved across your jars. You can undo it today.');
    });
  };
  const handleReverseSweep = sweep => {
    if (!sweep.jar_id || !isToday(sweep.created_at || sweep.ts)) {
      toast2('Only today’s sweeps can be reversed.');
      return;
    }
    commitSavings('reverse', [], sweep.id, () => toast2(f(sweep.amount,sym) + ' returned to today’s budget.'));
  };
  const handleDeleteJar = jar => {
    if(!window.confirm(`Delete “${jar.name}”? Its saved balance (${sym}${jar.current_balance||0}) will be removed from this tracker. This cannot be undone.`))return;
    deleteJar(jar.id);toast2(`“${jar.name}” deleted.`);
  };
  const handleSaveQL = updated => {
    const next = updated.id
      ? quickLogs.map(q => q.id===updated.id ? {...q,...updated} : q)
      : [...quickLogs, {...updated, id:crypto.randomUUID()}];
    setQuickLogs(next); toast2('Quick log saved!'); setModal(null);
  };
  const handleDeleteQL = id => { setQuickLogs(quickLogs.filter(q=>q.id!==id)); setModal(null); toast2('Shortcut deleted'); };
  const handleCreateJar = jar => { addJar({...jar,id:crypto.randomUUID(),position:jars.length}); toast2('✨ New jar created!'); };
  const handleSaveLimitBoost = (newLimit, boost) => {
    updateSettings({daily_limit:newLimit});
    if(boost>0) addTxn({amount:boost,category:'Income',label:'Income boost',type:'income'});
    toast2('Daily limit updated!');
  };
  const handleSettingChange = (field, value) => { updateSettings({[field]:value}); toast2('Setting updated!'); };

  /* ── RENDER TABS ── */
  const pct = availableBudget>0?Math.round((safe/availableBudget)*100):0;
  const lpTimerRef = useRef(null);

  return <>
    <style>{CSS}</style>
    <div style={{background:T.bg,minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center'}}>
      <div className="app-shell" style={{'--app-bg':T.bg,'--app-accent':T.violet,'--ui-border':T.bdr,'--ui-radius-card':'16px','--ui-radius-control':'11px','--ui-control-height':'42px','--ui-text-xs':'11px','--ui-space-1':'4px','--ui-space-2':'8px','--ui-space-3':'12px','--ui-space-4':'16px','--ui-shadow-card':'0 8px 24px rgba(10,18,30,.035)',width:'100%',minHeight:'100dvh',position:'relative',background:T.bg}}>
        <DesktopNav tab={tab} setTab={setTab} T={T}/>
        <div className="app-content">

          {/* ── HOME ── */}
          {tab==='home'&&<div className="app-page" style={{background:T.bg,minHeight:'100vh'}}>
            <div className="home-dashboard-grid">
            <div className="home-hero home-financial-hero" style={{padding:'38px 22px 0',background:`radial-gradient(ellipse at 12% 0%,${T.violet}20,transparent 44%),radial-gradient(ellipse at 92% 12%,${T.mint}15,transparent 38%)`}}>
              {/* Time + dark mode */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <span style={{fontSize:18,fontWeight:800,background:`linear-gradient(135deg,${T.violet},${T.mint})`,WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}</span>
                  <button onClick={()=>setModal('timeline')} style={{background:T.slate,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:T.muted}}>📋 Timeline</button>
                </div>
                <button onClick={()=>setThemePreference(dark?'light':'dark')} style={{width:36,height:36,borderRadius:12,background:T.slate,border:`1px solid ${T.bdr}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,cursor:'pointer'}}>{dark?'☀️':'🌙'}</button>
              </div>
              {/* Greeting */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
                <div>
                  <div style={{fontSize:12,color:T.muted,fontWeight:500}}>{new Date().toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'})}</div>
                  <div style={{fontSize:20,fontWeight:800,color:T.text}}>👋 Hey, {settings?.name?.split(' ')[0]||'there'}!</div>
                </div>
                <div style={{display:'flex',gap:7,marginTop:4}}>
                  <div style={{background:T.amber+'1C',border:`1.5px solid ${T.amber}44`,borderRadius:20,padding:'5px 11px',fontSize:13,fontWeight:700,color:'#A36A00',display:'flex',alignItems:'center',gap:3}}>🔥{streak}</div>
                  <button onClick={openSweep} style={{background:T.mint+'1C',border:`1.5px solid ${T.mint}44`,borderRadius:20,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:'#007A5E'}}>💸 Sweep</button>
                </div>
              </div>
              {/* Gauge card */}
              <div style={{background:T.card,borderRadius:28,padding:'18px 16px 20px',boxShadow:'0 4px 28px rgba(108,92,231,.10)',border:`1px solid ${T.bdr}`,marginBottom:16}}>
                <div className="today-brief">
                  <div className="today-brief-top">
                    <div>
                      <p className="today-eyebrow">YOUR DAILY SPENDING PLAN</p>
                      <h1>Safe to spend today</h1>
                    </div>
                    <span className="today-percent">{pct}% left</span>
                  </div>
                  <div className="today-amount">{f(safe,sym)}</div>
                  <div className="today-meter" role="progressbar" aria-label="Daily budget remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,pct))}><span style={{width:Math.max(0,Math.min(100,pct))+'%'}}/></div>
                  <div className="today-details">
                    <span>{f(todaySpend,sym)} used</span>
                    <span>{f(availableBudget,sym)} available today</span>
                  </div>
                  <button className="today-action" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})}>
                    <span aria-hidden="true">＋</span> Log expense
                  </button>
                </div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'9px 12px',marginTop:2,marginBottom:8,borderRadius:13,background:rolloverBalance>0?T.mintA:rolloverBalance<0?T.amberA:T.slate,border:`1px solid ${rolloverBalance>0?T.mint+'30':rolloverBalance<0?T.amber+'30':T.bdr}`}}>
                  <span style={{fontSize:11,fontWeight:650,color:T.muted}}>{rolloverBalance>0?'Carried forward from previous days':rolloverBalance<0?'Previous-day overspend adjustment':'Previous-day balance'}</span>
                  <span style={{fontSize:12,fontWeight:850,color:rolloverBalance>0?T.mint:rolloverBalance<0?T.amber:T.muted,fontVariantNumeric:'tabular-nums'}}>{rolloverBalance>0?'+':rolloverBalance<0?'−':''}{f(Math.abs(rolloverBalance),sym)}</span>
                </div>
                {forecast&&<div style={{marginTop:12,padding:'8px 14px',background:forecast.isGood?T.mintA:T.amberA,borderRadius:14,border:`1px solid ${forecast.isGood?T.mint+'33':T.amber+'33'}`,fontSize:12,fontWeight:600,color:forecast.isGood?'#007A5E':'#A36A00'}}>📈 {forecast.text}</div>}
                <div style={{display:'flex',gap:10,marginTop:14}}>
                  <Pill label="Spent Today" value={f(todaySpend,sym)} color={T.coral} T={T}/>
                  <Pill label="Daily Limit ✏️" value={f(dailyLimit,sym)} color={T.violet} T={T} onClick={()=>setModal('editLimit')}/>
                  <Pill label="Remaining" value={`${pct}%`} color={T.mint} T={T}/>
                </div>
              </div>
            </div>
            {/* Quick Log */}
            <div className="home-quicklog" style={{padding:'24px 22px 22px',marginBottom:20,background:T.card,border:`1px solid ${T.bdr}`,borderRadius:24,boxShadow:'0 14px 40px rgba(24,35,28,.045)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div><div style={{fontSize:15,fontWeight:800,color:T.text}}>⚡ Quick Log</div><div style={{fontSize:10,color:T.muted,marginTop:1}}>Tap · Hold for custom amount</div></div>
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:T.violetA,border:`1px solid ${T.violet}33`,borderRadius:14,padding:'6px 12px',fontSize:11,fontWeight:700,color:T.violet,cursor:'pointer'}}>✏️ Edit All</button>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
                {quickLogs.map(item=>{const hit=tapped===item.id;return <div key={item.id} style={{position:'relative'}}>
                  <button className="quick-log-tile" onPointerDown={()=>tileDown(item)} onPointerUp={()=>tileUp(item)} onPointerLeave={()=>clearTimeout(lpTimer.current)} style={{width:'100%',background:hit?CAT[item.category||item.cat]?.a:T.card,border:`1.5px solid ${hit?CAT[item.category||item.cat]?.c+'88':T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,transform:hit?'scale(.9)':'scale(1)',transition:'all .15s cubic-bezier(.4,0,.2,1)'}}>
                    <span className="quick-log-icon" style={{fontSize:20,lineHeight:1.2}}>{item.emoji||item.e}</span>
                    <span style={{fontSize:11,fontWeight:700,color:T.text,lineHeight:1.2}}>{item.label}</span>
                    <span style={{fontSize:11,color:T.muted}}>{sym}{item.amount||item.amt}</span>
                  </button>
                  <button onClick={e=>{e.stopPropagation();setModal({type:'editQL',item});}} style={{position:'absolute',top:-5,right:-5,width:22,height:22,borderRadius:'50%',background:T.violet,border:'none',color:'#fff',fontSize:9,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(108,92,231,.5)',zIndex:2}}>✏️</button>
                </div>;})}
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:'none',border:`1.5px dashed ${T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.muted}}><span style={{fontSize:24}}>＋</span><span style={{fontSize:11,fontWeight:600}}>Add</span></button>
              </div>
            </div>
            {/* Recent */}
            <div className="home-recent" style={{padding:'22px 20px',borderRadius:24,background:T.card,border:`1px solid ${T.bdr}`}}>
              <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:4}}>🕐 Recent</div>
              <div style={{fontSize:10,color:T.muted,marginBottom:12}}>Tap a row to reveal delete</div>
              {txnGroups.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13}}><div style={{fontSize:30,marginBottom:6}}>🧾</div>No spends yet — tap a Quick Log tile or ＋ to log your first one</div>}
              {txnGroups.map(([grp,items])=><div key={grp} style={{marginBottom:18}}>
                <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:2,marginBottom:8}}>{grp.toUpperCase()}</div>
                {items.map(t=><TxnRow key={t.id} t={t} onDelete={async id=>{if(await deleteTxn(id))toast2('Transaction deleted');}} sym={sym} T={T}/>)}
              </div>)}
            </div>
            </div>
          </div>}

          {/* ── JARS ── */}
          {tab==='jars'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <div><div className="savings-page-kicker">YOUR GOALS, MADE TANGIBLE</div><div style={{fontSize:26,fontWeight:850,color:T.text,letterSpacing:'-1px'}}>Savings <span style={{color:T.violet}}>Jars</span></div><div style={{fontSize:13,color:T.muted,marginTop:5}}>{f(totalSaved,sym)} saved <span style={{opacity:.55}}>·</span> {f(totalTarget,sym)} target</div></div>
              {safe>0&&<button onClick={openSweep} style={{background:`linear-gradient(135deg,${T.mint},#00C98E)`,border:'none',borderRadius:20,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#003D2E',cursor:'pointer'}}>💸 {f(safe,sym)}</button>}
            </div>
            {txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).length>0&&<div style={{background:T.card,borderRadius:20,padding:14,marginBottom:14,border:`1px solid ${T.mint}44`}}><div style={{fontSize:13,fontWeight:800,color:T.text,marginBottom:8}}>↩️ Today’s sweeps · reversible until midnight</div>{txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).map(t=><div key={t.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:`1px solid ${T.bdr}`}}><div style={{flex:1,fontSize:12,color:T.muted}}>{t.label} · {sym}{t.amount}</div><button disabled={saving} onClick={()=>handleReverseSweep(t)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:12,padding:'6px 10px',fontSize:11,fontWeight:700,color:T.coral,cursor:'pointer'}}>Undo sweep</button></div>)}</div>}
            <div style={{background:T.card,borderRadius:22,padding:'16px 18px',marginBottom:18,border:`1px solid ${T.bdr}`}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:10,alignItems:'center'}}><span style={{fontSize:13,fontWeight:600,color:T.muted}}>Overall progress</span><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{Math.round(vaultPct)}%</span></div>
              <div style={{height:10,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${vaultPct}%`,background:`linear-gradient(90deg,${T.violet},#9B8FFB)`,borderRadius:8,transition:'width 1s'}}/></div>
            </div>
            {jars.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13,marginBottom:14}}><div style={{fontSize:30,marginBottom:6}}>🏦</div>No jars yet — create your first savings goal below</div>}
            {jars.map(j=>{const bal=j.current_balance||0;const tgt=j.target_amount||1;const pct2=Math.min(100,Math.round((bal/tgt)*100));const done=pct2>=100;const daysLeft=Math.max(0,Math.ceil((new Date(j.target_date)-new Date())/864e5));const dailyNeed=daysLeft>0?Math.ceil((tgt-bal)/daysLeft):0;
              return <div key={j.id} className="signature-jar-card" style={{background:T.card,borderRadius:26,padding:22,marginBottom:16,border:`1px solid ${done?j.color+'77':T.bdr}`,boxShadow:done?`0 12px 34px ${j.color}20`:'0 12px 34px rgba(20,24,38,.045)'}}>
                {done&&<div style={{background:j.color+'14',border:`1px solid ${j.color}33`,borderRadius:14,padding:'7px 14px',marginBottom:12,fontSize:13,fontWeight:700,color:j.color}}>🎉 Goal Reached! Congratulations!</div>}
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
                  <div className="signature-jar-icon" style={{width:58,height:58,borderRadius:20,background:`linear-gradient(145deg,${j.color}2B,${j.color}0C)`,border:`1px solid ${j.color}55`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:29,boxShadow:`inset 0 1px rgba(255,255,255,.16),0 8px 22px ${j.color}16`}}>{j.icon}</div>
                  <div style={{flex:1}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{j.name}</div><div style={{fontSize:12,color:T.muted}}>{done?'🏆 Target reached!':daysLeft>0?`🗓 ${daysLeft} days left`:'⚠️ Past target'}</div></div>
                  <div style={{background:done?j.color:j.color+'18',border:`1px solid ${j.color}3A`,borderRadius:14,padding:'5px 12px',fontSize:16,fontWeight:900,color:done?'#fff':j.color}}>{pct2}%</div>
                </div>
                <div style={{height:14,background:T.slate,borderRadius:10,overflow:'hidden',marginBottom:10}}>
                  <div style={{height:'100%',width:`${pct2}%`,background:`linear-gradient(90deg,${j.color}88,${j.color})`,borderRadius:10,position:'relative',overflow:'hidden',transition:'width 1.2s cubic-bezier(.4,0,.2,1)'}}>
                    <div style={{position:'absolute',inset:0,background:'linear-gradient(90deg,transparent 35%,rgba(255,255,255,.42) 52%,transparent 68%)',backgroundSize:'200% 100%',animation:'shimmer 2.6s infinite linear'}}/>
                  </div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
                  <div><div style={{fontSize:17,fontWeight:800,color:j.color}}>{f(bal,sym)}</div><div style={{fontSize:11,color:T.muted}}>saved</div></div>
                  <div style={{textAlign:'right'}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{f(tgt,sym)}</div><div style={{fontSize:11,color:T.muted}}>goal</div></div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>{!done&&daysLeft>0&&dailyNeed>0&&<span style={{background:T.violetA,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'4px 10px',fontSize:11,fontWeight:600,color:T.violet}}>{sym}{dailyNeed}/day</span>}</div>
                  <div style={{display:'flex',gap:8}}>{!done&&<button onClick={()=>setModal({type:'deposit',jar:j})} style={{background:`linear-gradient(135deg,${j.color},${j.color}CC)`,border:'none',borderRadius:16,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#fff',cursor:'pointer'}}>＋ Add</button>}<button onClick={()=>handleDeleteJar(j)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:16,padding:'9px 12px',fontSize:12,fontWeight:700,color:T.coral,cursor:'pointer'}}>🗑 Delete</button></div>
                </div>
              </div>;})}
            <button onClick={()=>setModal('createJar')} style={{width:'100%',padding:'16px',background:'none',border:`2px dashed ${T.bdr}`,borderRadius:24,fontSize:14,fontWeight:600,color:T.muted,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>✨ Create New Jar</button>
          </div>}

          {/* ── ANALYTICS ── */}
          {tab==='analytics'&&<div className="app-page analytics-page" style={{padding:'42px 24px 32px',background:T.bg,minHeight:'100vh',maxWidth:1180,margin:'0 auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:22}}>
              <div><div style={{fontSize:10,fontWeight:850,letterSpacing:2.4,color:T.violet,marginBottom:8}}>YOUR MONEY, IN FOCUS</div><div style={{fontSize:30,fontWeight:900,color:T.text,letterSpacing:'-1.2px',lineHeight:1.1}}>Spending insights</div><div style={{fontSize:13,color:T.muted,marginTop:8}}>Understand your habits. Make every rupee count.</div></div>
              <div style={{padding:'12px 16px',borderRadius:16,background:T.card,border:`1px solid ${T.bdr}`,minWidth:150}}><div style={{fontSize:10,fontWeight:800,letterSpacing:1.2,color:T.muted}}>SELECTED PERIOD</div><div style={{fontSize:20,fontWeight:900,color:T.text,marginTop:4}}>{aRange} days</div></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginBottom:20}}>
              <div style={{padding:'18px 20px',borderRadius:22,background:`linear-gradient(135deg,${T.violet}18,${T.card})`,border:`1px solid ${T.violet}35`,position:'relative',overflow:'hidden'}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>TOTAL SPENDING</div><div style={{fontSize:27,fontWeight:900,letterSpacing:'-.8px',color:T.text,marginTop:8}}>{f(analyticsTotal,sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Across the selected period</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>CATEGORIES USED</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{catTotals.length}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Where your money went</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>DAILY AVERAGE</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{f(analyticsTotal/Math.max(1,aRange),sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Average per calendar day</div></div>
            </div>
            <div style={{fontSize:12,color:T.muted,marginBottom:10}}>Choose a time window · figures update with your transactions</div><div style={{display:'flex',gap:7,marginBottom:18}}>{[7,30,90].map(days=><button key={days} type="button" aria-pressed={aRange===days} onClick={()=>setARange(days)} style={{flex:1,minHeight:42,padding:'9px 8px',borderRadius:12,border:`1px solid ${aRange===days?T.violet:T.bdr}`,background:aRange===days?T.violetA:T.card,color:aRange===days?T.violet:T.muted,fontSize:12,fontWeight:800,cursor:'pointer',transition:'background .18s,border-color .18s,color .18s'}}>{days} days</button>)}</div>
            <div style={{display:'flex',background:T.slate,borderRadius:18,padding:4,marginBottom:20}}>
              {[{id:'bar',l:'📊 Bar'},{id:'donut',l:'🍩 Donut'},{id:'funnel',l:'🔻 Funnel'}].map(v=><button key={v.id} aria-pressed={aView===v.id} onClick={()=>setAView(v.id)} style={{flex:1,padding:'9px 4px',border:'none',borderRadius:14,background:aView===v.id?T.card:'none',fontSize:12,fontWeight:700,color:aView===v.id?T.violet:T.muted,cursor:'pointer',transition:'all .25s',boxShadow:aView===v.id?'0 2px 8px rgba(108,92,231,.12)':'none'}}>{v.l}</button>)}
            </div>
            <div style={{background:T.card,borderRadius:26,padding:'22px 18px',marginBottom:22,border:`1px solid ${T.bdr}`,boxShadow:'0 14px 38px rgba(12,18,32,.045)'}}>
              {aView==='bar'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Daily spending — last {aRange} days</div>
                {analyticsTotal===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No expense records in this period yet. Add an expense and the chart will update automatically.</div>:<ResponsiveContainer width="100%" height={220}><BarChart data={barData} barSize={aRange===7?28:12} margin={{top:4,right:12,bottom:0,left:0}}>
                  <XAxis dataKey="name" tick={{fontSize:10,fill:T.muted}} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fontSize:9,fill:T.muted}} axisLine={false} tickLine={false} tickFormatter={v=>`${sym}${v}`} width={42}/>
                  <Tooltip formatter={v=>[f(v,sym),'Spent']} contentStyle={{borderRadius:14,border:`1px solid ${T.bdr}`,fontSize:12,background:T.card,color:T.text}}/>
                  <Bar dataKey="spend" radius={[8,8,0,0]}>{barData.map((e,i)=><Cell key={i} fill={e.isToday?T.violet:T.violet+'77'}/>)}</Bar>
                </BarChart></ResponsiveContainer>}</>}
              {aView==='donut'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Spending by category</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending yet. Your breakdown will appear here.</div>:<ResponsiveContainer width="100%" height={220}><PieChart><Pie data={catTotals} cx="50%" cy="50%" innerRadius={55} outerRadius={82} dataKey="value" paddingAngle={3}>{catTotals.map((_,i)=><Cell key={i} fill={C6[i%C6.length]}/>)}</Pie><Tooltip content={<PremiumChartTooltip sym={sym}/>} cursor={false} wrapperStyle={{zIndex:40,outline:'none'}}/></PieChart></ResponsiveContainer>}
                <div style={{display:'flex',flexWrap:'wrap',gap:8,padding:'0 8px'}}>{catTotals.map((c,i)=><div key={c.name} style={{display:'flex',alignItems:'center',gap:4}}><div style={{width:8,height:8,borderRadius:'50%',background:C6[i%C6.length]}}/><span style={{fontSize:11,color:T.muted}}>{c.name}</span></div>)}</div></>}
              {aView==='funnel'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:14,paddingLeft:8}}>Spending pyramid</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending to display yet.</div>:catTotals.map((cat,i)=>{const tot=catTotals.reduce((s,c)=>s+c.value,0);const w=Math.max(15,(cat.value/(catTotals[0]?.value||1))*100);const col=C6[i%C6.length];
                  return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:56,fontSize:11,fontWeight:600,color:T.muted,textAlign:'right',flexShrink:0}}>{CAT[cat.name]?.e} {cat.name}</div>
                    <div style={{flex:1,height:28,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${w}%`,background:`linear-gradient(90deg,${col}66,${col})`,borderRadius:8,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:8,transition:'width .8s cubic-bezier(.4,0,.2,1)'}}><span style={{fontSize:10,fontWeight:700,color:'#fff'}}>{f(cat.value,sym)}</span></div></div>
                    <div style={{width:32,fontSize:11,fontWeight:800,color:col,flexShrink:0,textAlign:'right'}}>{Math.round((cat.value/tot)*100)}%</div>
                  </div>;})}
              </>}
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:14}}><div><div style={{fontSize:10,fontWeight:850,letterSpacing:1.8,color:T.violet,marginBottom:5}}>SPENDING BREAKDOWN</div><div style={{fontSize:18,fontWeight:850,color:T.text,letterSpacing:'-.4px'}}>Top categories</div></div><div style={{fontSize:11,color:T.muted}}>{catTotals.length} categories</div></div>
            {catTotals.slice(0,5).map(cat=>{const cfg=CAT[cat.name]||CAT.Other;const tot=catTotals.reduce((s,c)=>s+c.value,0);return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',marginBottom:8,background:T.card,borderRadius:20,border:`1px solid ${T.bdr}`}}>
              <div style={{width:40,height:40,borderRadius:13,background:cfg.a,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18}}>{cfg.e}</div>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:T.text}}>{cat.name}</div><div style={{height:4,background:T.slate,borderRadius:4,marginTop:5}}><div style={{height:'100%',width:`${Math.round((cat.value/catTotals[0].value)*100)}%`,background:cfg.c,borderRadius:4}}/></div></div>
              <div style={{textAlign:'right'}}><div style={{fontSize:14,fontWeight:800,color:T.text}}>{f(cat.value,sym)}</div><div style={{fontSize:11,color:T.muted}}>{Math.round((cat.value/tot)*100)}%</div></div>
            </div>;})}
          </div>}

          {/* ── PROFILE ── */}
          {tab==='profile'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{borderRadius:30,padding:'30px 26px',marginBottom:18,color:'#fff',textAlign:'center',position:'relative'}}>
              <button onClick={()=>setModal('editProfile')} style={{position:'absolute',top:16,right:16,background:'rgba(255,255,255,.2)',border:'1px solid rgba(255,255,255,.3)',borderRadius:12,padding:'6px 12px',color:'#fff',fontSize:12,fontWeight:700,cursor:'pointer'}}>✏️ Edit</button>
              {userAvatar
                ? <img src={userAvatar} alt="avatar" style={{width:76,height:76,borderRadius:'50%',border:'3px solid rgba(255,255,255,.3)',margin:'0 auto 12px',display:'block'}}/>
                : <div style={{width:76,height:76,borderRadius:'50%',background:'rgba(255,255,255,.18)',border:'3px solid rgba(255,255,255,.3)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:38,margin:'0 auto 12px'}}>🎓</div>}
              <div style={{fontSize:22,fontWeight:900}}>{settings?.name||userEmail?.split('@')[0]||'Your profile'}</div>
              <div style={{fontSize:13,opacity:.82,marginTop:3}}>{settings?.course} {settings?.branch?`· ${settings.branch}`:''}</div>
              <div style={{display:'inline-block',background:'rgba(255,255,255,.18)',borderRadius:22,padding:'6px 18px',marginTop:14,fontSize:13,fontWeight:700}}>Level {Math.min(15,Math.floor(totalSaved/1000)+1)} Campus Saver ✨</div>
              <div style={{marginTop:12}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:11,opacity:.75,marginBottom:6}}><span>{totalSaved%1000} XP</span><span>1,000 → Level {Math.min(15,Math.floor(totalSaved/1000)+2)}</span></div>
                <div style={{height:7,background:'rgba(255,255,255,.18)',borderRadius:4}}><div style={{height:'100%',width:`${((totalSaved%1000)/1000)*100}%`,background:'rgba(255,255,255,.85)',borderRadius:4,transition:'width 1s'}}/></div>
              </div>
            </div>
            <div className="profile-stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:10,marginBottom:22}}>
              <StatCard emoji="🔥" label="Day Streak" value={streak} color={T.amber} T={T}/>
              <StatCard emoji="💰" label="Total Saved" value={f(totalSaved,sym)} color={T.mint} T={T}/>
              <StatCard emoji="🏆" label="Badges" value={`${mergedBadges.filter(b=>b.earned).length}/${mergedBadges.length}`} color={T.violet} T={T}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>🏅 Achievements</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:20}}>
              {(showAllBadges?mergedBadges:mergedBadges.slice(0,3)).map(b=><button key={b.id} onClick={()=>setModal({type:'badge',badge:{badge_id:b.id,progress:b.progress,earned_at:b.earned?new Date().toISOString():null}})} style={{background:b.earned?T.card:T.slate,borderRadius:20,padding:'14px 8px',textAlign:'center',border:`1.5px solid ${b.earned?T.violet+'2A':T.bdr}`,opacity:b.earned?1:.58,boxShadow:b.earned?`0 3px 14px ${T.violet}12`:'none',cursor:'pointer',position:'relative'}}>
                <div style={{fontSize:28,marginBottom:5,filter:b.earned?'none':'grayscale(.6)'}}>{b.e}</div>
                <div style={{fontSize:10,fontWeight:700,color:b.earned?T.text:T.muted,lineHeight:1.3,marginBottom:b.earned?0:6}}>{b.name}</div>
                {!b.earned&&<div style={{height:4,background:T.bdr,borderRadius:4,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.round((b.progress/(b.goal||1))*100)}%`,background:T.violet,borderRadius:4}}/></div>}
                {b.earned&&<div style={{position:'absolute',top:6,right:6,width:16,height:16,borderRadius:'50%',background:T.mint,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,color:'#003D2E',fontWeight:800}}>✓</div>}
              </button>)}
            </div>
            {mergedBadges.length>3&&<button onClick={()=>setShowAllBadges(v=>!v)} style={{width:'100%',marginTop:-8,marginBottom:20,padding:'11px 14px',borderRadius:14,border:`1px solid ${T.violet}44`,background:T.violetA,color:T.violet,fontSize:13,fontWeight:800,cursor:'pointer'}}>{showAllBadges?'Show less':`View all ${mergedBadges.length} achievements ↓`}</button>}
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>⚙️ Preferences</div>
            <div style={{background:T.card,borderRadius:18,padding:16,marginBottom:10,border:`1px solid ${T.bdr}`}}><div style={{fontSize:11,fontWeight:800,color:T.muted,marginBottom:10}}>APPEARANCE</div><div style={{display:'flex',gap:7}}>{[{id:'light',label:'☀️ Light'},{id:'dark',label:'🌙 Dark'},{id:'system',label:'🖥 System'}].map(opt=><button key={opt.id} onClick={()=>setThemePreference(opt.id)} style={{flex:1,padding:'10px 5px',background:themePreference===opt.id?T.violet:T.slate,color:themePreference===opt.id?'#fff':T.muted,border:`1.5px solid ${themePreference===opt.id?T.violet:T.bdr}`,borderRadius:13,fontSize:11,fontWeight:700,cursor:'pointer'}}>{opt.label}</button>)}</div><div style={{fontSize:11,color:T.muted,marginTop:8}}>System follows your device appearance setting.</div></div>
            <SettingRow label="Daily Budget Limit" field="daily_limit" type="number" value={dailyLimit} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Monthly Budget" field="monthly_budget" type="number" value={settings?.monthly_budget??15000} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow field="currency" type="currency" value={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Notifications" field="notifications" type="toggle" value={settings?.notifications??true} T={T} onChange={handleSettingChange}/>
            {/* Sign out */}
            <button onClick={onSignOut} style={{width:'100%',marginTop:20,padding:'14px',background:'none',border:`1.5px solid ${T.coral}44`,borderRadius:18,fontSize:14,fontWeight:700,color:T.coral,cursor:'pointer'}}>Sign Out</button>
            <div style={{fontSize:11,color:T.muted,textAlign:'center',marginTop:10}}>{userEmail}</div>
          </div>}

        </div>

        {/* FAB */}
        <button className="app-fab" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})} style={{position:'fixed',bottom:78,right:'max(16px, calc((100vw - 430px)/2 + 16px))',width:50,height:50,borderRadius:'50%',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',color:'#fff',fontSize:23,cursor:'pointer',boxShadow:`0 6px 24px ${T.violet}66`,zIndex:90,display:'flex',alignItems:'center',justifyContent:'center'}}>＋</button>
        <BottomNav tab={tab} setTab={setTab} T={T}/>

        {/* ── MODALS ── */}
        {modal?.type==='limitReached'&&<COverlay onClose={()=>setModal(null)}><div style={{background:T.card,width:'100%',maxWidth:380,borderRadius:28,padding:24,animation:'popIn .3s ease'}} onClick={e=>e.stopPropagation()}><div style={{fontSize:38,textAlign:'center',marginBottom:8}}>🪙</div><div style={{fontSize:19,fontWeight:900,color:T.text,textAlign:'center',marginBottom:8}}>Daily limit reached</div><div style={{fontSize:13,color:T.muted,textAlign:'center',lineHeight:1.6,marginBottom:16}}>You have used all your available money for today. Add money to your daily budget before recording another expense.</div><div style={{background:T.inBg,borderRadius:14,padding:12,marginBottom:16,textAlign:'center'}}><div style={{fontSize:10,color:T.muted,fontWeight:700}}>AVAILABLE TODAY</div><div style={{fontSize:22,fontWeight:900,color:T.coral}}>{sym}{Math.round(safe*100)/100}</div></div><button onClick={()=>setModal({type:'txn',initCat:'Income',initLbl:'Money added'})} style={{width:'100%',padding:14,background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:16,fontSize:14,fontWeight:800,color:'#fff',cursor:'pointer',marginBottom:8}}>＋ Add money first</button><button onClick={()=>setModal(null)} style={{width:'100%',padding:11,background:'none',border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:13,color:T.muted,cursor:'pointer'}}>Cancel</button></div></COverlay>}
        {modal?.type==='txn'&&<TxnModal onClose={()=>setModal(null)} onAdd={handleAddTxn} T={T} sym={sym} initCat={modal.initCat} initAmt={modal.initAmt} initLbl={modal.initLbl}/>} 
        {modal==='sweep'&&<SweepModal safe={safe} jars={jars} onSweep={handleSweep} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal?.type==='deposit'&&<DepositModal jar={modal.jar} onDeposit={handleDeposit} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal==='createJar'&&<CreateJarModal onClose={()=>setModal(null)} onCreate={handleCreateJar} T={T}/>}
        {modal?.type==='editQL'&&<QLEditModal item={modal.item} onSave={handleSaveQL} onDelete={handleDeleteQL} onClose={()=>setModal(null)} T={T}/>}
        {modal?.type==='badge'&&<BadgeModal badge={modal.badge} meta={BADGES_META.find(m=>m.id===modal.badge.badge_id)} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editProfile'&&<ProfileEditModal settings={settings} onSave={p=>{updateSettings(p);toast2('Profile saved!');}} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editLimit'&&<LimitModal current={dailyLimit} onSave={(lim,boost)=>{handleSaveLimitBoost(lim,boost);setModal(null);}} onClose={()=>setModal(null)} T={T} sym={sym}/>}
        {modal==='timeline'&&<div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'flex-end'}} onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)',margin:'0 auto'}}>
            <MHead title="Today's Timeline" onClose={()=>setModal(null)} T={T}/>
            <div style={{padding:'0 20px 36px',maxHeight:'60vh',overflowY:'auto'}}>
              {txns.filter(t=>isToday(t.created_at||t.ts)).sort((a,b)=>new Date(a.created_at||a.ts)-new Date(b.created_at||b.ts)).map((t,i,arr)=>{const cfg=CAT[t.category||t.cat]||CAT.Other;return <div key={t.id} style={{display:'flex',gap:12,position:'relative',marginBottom:i===arr.length-1?0:16}}>
                {i<arr.length-1&&<div style={{position:'absolute',left:19,top:42,bottom:-16,width:2,background:T.bdr}}/>}
                <div style={{width:40,height:40,borderRadius:13,background:cfg.a,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,zIndex:1}}>{cfg.e}</div>
                <div style={{flex:1}}><div style={{display:'flex',justifyContent:'space-between'}}><span style={{fontSize:14,fontWeight:600,color:T.text}}>{t.label}</span><span style={{fontSize:14,fontWeight:800,color:t.type==='expense'?T.coral:T.mint}}>{t.type==='expense'?'-':'+'}{sym}{t.amount||t.amt}</span></div><div style={{fontSize:11,color:T.muted}}>{t.category||t.cat} · {hm(t.created_at||t.ts)}</div></div>
              </div>;})}
            </div>
          </div>
        </div>}

        {!settings?.onboarded&&<Onboarding settings={settings} onDone={p=>updateSettings(p)} T={T}/>}
        {confetti&&<Confetti milestone={confetti.milestone} onDone={()=>setConfetti(null)}/>}
        {toast&&<Toast msg={toast} T={T} onDone={()=>setToast(null)}/>}
      </div>
    </div>
  </>;
}
},
  {label:'SGD Sfunction SettingRow({label,value,prefix='',field,type,T,onChange}){
  const [editing,setEditing]=useState(false);const [val,setVal]=useState(String(value));
  if(type==='currency')return <CurrencyPicker value={value} T={T} onSelect={sym=>onChange(field,sym)}/>;
  if(type==='toggle')return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${T.bdr}`}}>
    <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
    <button onClick={()=>onChange(field,!value)} style={{width:48,height:26,borderRadius:13,border:'none',cursor:'pointer',background:value?T.mint:'#CCC',position:'relative',transition:'background .3s'}}><div style={{position:'absolute',top:3,left:value?22:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .3s'}}/></button>
  </div>;
  return <div style={{padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${editing?T.violet:T.bdr}`,transition:'border .2s'}}>
    {editing?<div style={{display:'flex',gap:8,alignItems:'center'}}><div style={{flex:1}}><div style={{fontSize:10,fontWeight:700,color:T.violet,marginBottom:4}}>{label?.toUpperCase()}</div><input type={type||'text'} value={val} onChange={e=>setVal(e.target.value)} autoFocus style={{width:'100%',padding:'8px 0',background:'none',border:'none',fontSize:18,fontWeight:800,color:T.violet,outline:'none'}}/></div>
      <button onClick={()=>{const n=type==='number'?parseFloat(val):val;if(n)onChange(field,n);setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.mintA,border:`1px solid ${T.mint}33`,color:'#007A5E',fontSize:18,cursor:'pointer'}}>✓</button>
      <button onClick={()=>{setVal(String(value));setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.coralA,border:`1px solid ${T.coral}33`,color:T.coral,fontSize:18,cursor:'pointer'}}>✕</button>
    </div>:<div onClick={()=>setEditing(true)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',cursor:'pointer'}}>
      <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
      <div style={{display:'flex',alignItems:'center',gap:6}}><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{prefix}{value}</span><span style={{fontSize:11,color:T.muted}}>✏️</span></div>
    </div>}
  </div>;
}

/* ── FIRST-RUN WELCOME (shown once per new account) ─────────── */
function Onboarding({settings,onDone,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const [limit,setLimit]=useState(String(settings?.daily_limit||500));
  const [monthly,setMonthly]=useState(String(settings?.monthly_budget||15000));
  const [currency,setCurrency]=useState(settings?.currency||'₹');
  const ok=name.trim()&&parseFloat(limit)>0&&parseFloat(monthly)>0;
  const box={width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'};
  const lbl={fontSize:10,fontWeight:700,color:T.muted,marginBottom:5};
  return <div style={{position:'fixed',inset:0,zIndex:300,background:T.bg,overflowY:'auto'}}>
    <div style={{maxWidth:430,margin:'0 auto',padding:'48px 20px 40px'}}>
      <div style={{fontSize:44,marginBottom:8}}>👋</div>
      <div style={{fontSize:24,fontWeight:900,color:T.text}}>Welcome! Let's set you up</div>
      <div style={{fontSize:14,color:T.muted,margin:'6px 0 22px'}}>Your account starts fresh — only you can see this data.</div>
      <div style={{display:'flex',flexDirection:'column',gap:14}}>
        <div><div style={lbl}>YOUR NAME</div><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={box}/></div>
        <div style={{display:'flex',gap:10}}>
          <div style={{flex:1}}><div style={lbl}>COURSE</div><input value={course} onChange={e=>setCourse(e.target.value)} placeholder="BTech" style={box}/></div>
          <div style={{flex:1}}><div style={lbl}>BRANCH</div><input value={branch} onChange={e=>setBranch(e.target.value)} placeholder="Data Science" style={box}/></div>
        </div>
        <div><div style={lbl}>CURRENCY</div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{CURRENCIES.map(c=><button key={c.sym} onClick={()=>setCurrency(c.sym)} style={{padding:'8px 14px',background:currency===c.sym?T.violet:T.slate,color:currency===c.sym?'#fff':T.muted,border:`1.5px solid ${currency===c.sym?T.violet:T.bdr}`,borderRadius:14,fontSize:13,fontWeight:700,cursor:'pointer'}}>{c.label}</button>)}</div></div>
        <div><div style={lbl}>DAILY SPENDING LIMIT</div><input type="number" value={limit} onChange={e=>setLimit(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <div><div style={lbl}>MONTHLY BUDGET</div><input type="number" value={monthly} onChange={e=>setMonthly(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <button disabled={!ok} onClick={()=>onDone({name:name.trim(),course:course.trim(),branch:branch.trim(),currency,daily_limit:parseFloat(limit),monthly_budget:parseFloat(monthly),onboarded:true})} style={{marginTop:6,padding:'16px',background:ok?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#ccc',border:'none',borderRadius:20,fontSize:16,fontWeight:700,color:ok?'#fff':'#999',cursor:ok?'pointer':'not-allowed'}}>Start saving 🚀</button>
      </div>
    </div>
  </div>;
}

/* ── MODAL: PROFILE EDIT ────────────────────────────────────── */
function ProfileEditModal({settings,onSave,onClose,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const fields=[{lbl:'FULL NAME',v:name,set:setName,ph:'Your name'},{lbl:'COURSE',v:course,set:setCourse,ph:'e.g. BTech, BSc'},{lbl:'BRANCH / MAJOR',v:branch,set:setBranch,ph:'e.g. Data Science, CS'}];
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 36px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="Edit Profile" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px',display:'flex',flexDirection:'column',gap:14}}>
      {fields.map(r=><div key={r.lbl}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>{r.lbl}</div>
        <input placeholder={r.ph} value={r.v} onChange={e=>r.set(e.target.value)} style={{width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>)}
      <button onClick={()=>{onSave({name:name.trim(),course:course.trim(),branch:branch.trim()});onClose();}} style={{padding:'15px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer'}}>Save Profile</button>
    </div>
  </div></BSOverlay>;
}

function PremiumChartTooltip({ active, payload, sym }) {
  if (!active || !payload?.length) return null;
  const point = payload[0];
  return <div style={{minWidth:116,padding:'11px 14px',borderRadius:13,background:'#10131A',border:'1px solid rgba(255,255,255,.16)',boxShadow:'0 12px 32px rgba(0,0,0,.42)',color:'#F7F7FB',pointerEvents:'none'}}>
    <div style={{fontSize:11,fontWeight:700,color:'#C8C3D8',marginBottom:5}}>{point.name || point.payload?.name || 'Category'}</div>
    <div style={{fontSize:15,fontWeight:850,color:'#FFFFFF',fontVariantNumeric:'tabular-nums'}}>{f(point.value,sym)}</div>
  </div>;
}

/* ══════════════════════════════════════════════════════════════
   MAIN APP COMPONENT
══════════════════════════════════════════════════════════════ */
export default function MainApp({ onSignOut, userEmail, userAvatar, accountCreatedAt }) {
  /* ── store ── */
  const { txns, jars, quickLogs, settings,
          addTxn, deleteTxn, addJar, deleteJar, saveSavings,
          setQuickLogs, updateSettings, error, clearError } = useStore();

  /* ── local UI state ── */
  const [themePreference, setThemePreference] = useState(() => localStorage.getItem('sst-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const dark = themePreference === 'dark' || (themePreference === 'system' && systemDark);
  const [tab,     setTab    ] = useState('home');
  const [modal,   setModal  ] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingsLock = useRef(false);
  const [aView,   setAView  ] = useState('bar');
  const [aRange, setARange] = useState(7);
  const [tapped,  setTapped ] = useState(null);
  const [confetti,setConfetti]= useState(null);
  const [toast,   setToast  ] = useState(null);
  const [showAllBadges, setShowAllBadges] = useState(false);
  const [localDayKey, setLocalDayKey] = useState(() => dateKey(new Date()));

  // Refresh the budget boundary at local midnight, and when a sleeping tab wakes.
  useEffect(() => {
    const refreshDay = () => setLocalDayKey(dateKey(new Date()));
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(refreshDay, Math.max(250, nextMidnight.getTime() - now.getTime() + 250));
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [localDayKey]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = e => setSystemDark(e.matches);
    setSystemDark(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => { localStorage.setItem('sst-theme', themePreference); }, [themePreference]);

  const T   = useMemo(() => makeT(dark), [dark]);
  const sym = settings?.currency ?? '₹';

  /* ── computed ── */
  const dailyLimit = settings?.daily_limit ?? 500;
  const budget = useMemo(() => calculateDailyBudget({
    transactions: txns,
    dailyLimit,
    accountCreatedAt,
    settingsCreatedAt: settings?.created_at,
    now: new Date(),
  }), [txns,dailyLimit,accountCreatedAt,settings?.created_at,localDayKey]);
  const todaySpend = budget.todaySpend;
  const todayIncome = budget.todayIncome;
  const rolloverBalance = budget.rolloverBalance;
  const availableBudget = budget.availableBudget;
  const safe = budget.remaining;
  const { streak, zeroDay } = useMemo(()=>{
    const ex = txns.filter(t=>t.type==='expense');
    if(!ex.length) return {streak:0,zeroDay:false};
    const first = new Date(Math.min(...ex.map(t=>new Date(t.created_at||t.ts).getTime()))); first.setHours(0,0,0,0);
    const spentOn = d => ex.filter(t=>dayOf(t.created_at||t.ts)===d.toDateString()).reduce((a,t)=>a+(t.amount||0),0);
    let n=0, zero=false;
    for(let i=0;i<365;i++){
      const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      if(d<first) break;
      const sp=spentOn(d);
      if(i>0 && sp===0) zero=true;
      if(sp<=dailyLimit*0.5) n++;
      else if(i===0) continue;   // today still in progress — don't break the streak yet
      else break;
    }
    return {streak:n,zeroDay:zero};
  },[txns,dailyLimit]);
  const totalSaved = useMemo(() => jars.reduce((s,j) => s+(j.current_balance||0), 0), [jars]);
  const totalTarget= useMemo(() => jars.reduce((s,j) => s+(j.target_amount||0), 0), [jars]);
  const vaultPct   = useMemo(() => totalTarget>0 ? (totalSaved/totalTarget)*100 : 0, [totalSaved,totalTarget]);

  const expenseTxns=useMemo(()=>txns.filter(t=>t.type==='expense'),[txns]);
  // One shared date-filtered dataset drives every analytics visualization and KPI.
  const periodAnalytics=useMemo(()=>buildPeriodAnalytics(expenseTxns,aRange,new Date()),[expenseTxns,aRange,localDayKey]);
  const catTotals=periodAnalytics.catTotals;
  const barData=periodAnalytics.barData;
  const analyticsTotal=periodAnalytics.total;
  const txnGroups = useMemo(()=>{
    const g={};txns.slice(0,40).forEach(t=>{const l=dayLabel(t.created_at||t.ts);(g[l]=g[l]||[]).push(t);});
    return Object.entries(g);
  },[txns]);
  const forecast = useMemo(()=>{
    const now=new Date();const dom=now.getDate();const dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    const mSpend=txns.filter(t=>{const d=new Date(t.created_at||t.ts);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()&&t.type==='expense';}).reduce((s,t)=>s+(t.amount||t.amt||0),0);
    if(!dom||!mSpend)return null;const avg=mSpend/dom;const projected=Math.round(mSpend+avg*(dim-dom));
    const monthlyBudget=settings?.monthly_budget??15000;
    if(projected<=monthlyBudget)return {text:`On track to save ${sym}${monthlyBudget-projected} this month 🎯`,isGood:true};
    return {text:`At this rate, you'll overspend by ${sym}${projected-monthlyBudget} this month ⚠️`,isGood:false};
  },[txns,settings]);

  /* ── merged badges (meta + store) ── */
  const mergedBadges = useMemo(() => {
    const expenses = txns.filter(t=>t.type==='expense');
    const sweeps = txns.filter(t=>t.type==='eodSweep');
    const categories = new Set(expenses.map(t=>t.category||t.cat));
    const hasDeposit = txns.some(t=>t.type==='vaultDeposit');
    const monthlySpend = expenses.filter(t=>{const d=new Date(t.created_at||t.ts),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).reduce((sum,t)=>sum+(t.amount||t.amt||0),0);
    const prog = {
      b1:expenses.length?1:0,b2:Math.min(3,streak),b3:jars.length?1:0,b4:zeroDay?1:0,
      b5:Math.min(5,sweeps.length),b6:Math.min(7,streak),b7:Math.min(10,expenses.length),
      b8:Math.min(50,expenses.length),b9:Math.min(500,totalSaved),b10:Math.min(5000,totalSaved),
      b11:Math.min(4,categories.size),b12:Math.min(3,jars.length),
      b13:jars.some(j=>(j.current_balance||0)>=(j.target_amount||Infinity))?1:0,
      b14:Math.min(10,sweeps.length),b15:Math.min(30,streak),b16:Math.min(100,expenses.length),
      b17:hasDeposit?1:0,b18:settings?.monthly_budget>0&&expenses.length>0&&monthlySpend<=settings.monthly_budget?1:0,
    };
    return BADGES_META.map(m=>({...m,progress:Math.min(m.goal,prog[m.id]||0),earned:(prog[m.id]||0)>=m.goal}));
  },[txns,jars,streak,zeroDay,totalSaved,settings]);

  /* ── actions ── */
  const toast2 = msg => { setToast(msg); setTimeout(()=>setToast(null),2800); };
  useEffect(()=>{ if(error){ toast2(error); clearError(); } },[error]);
  const openSweep = () => { if(!jars.length){ toast2('Create a savings jar first'); return; } if(safe<=0){ toast2('Nothing left to sweep today'); return; } setModal('sweep'); };

  const lpTimer = useRef(null); const lpFired = useRef(false);
  const tileDown = item => { lpFired.current=false; lpTimer.current=setTimeout(()=>{ lpFired.current=true; setModal({type:'txn',initCat:item.category||item.cat,initAmt:String(item.amount||item.amt),initLbl:item.label}); },600); };
  const tileUp   = item => { clearTimeout(lpTimer.current); if(!lpFired.current) { const ok=handleAddTxn({amount:item.amount||item.amt,category:item.category||item.cat,label:item.label,type:'expense'}); if(ok){setTapped(item.id);setTimeout(()=>setTapped(null),400);} } };

  const checkMilestones = (jarId, oldBal, newBal, target) => {
    for(const ms of [25,50,75,100]){
      if(Math.floor((oldBal/target)*100)<ms && Math.floor((newBal/target)*100)>=ms){
        setConfetti({milestone:ms}); break;
      }
    }
  };

  const handleAddTxn = data => {
    if(data.type==='expense' && data.amount>safe){
      setModal({type:'limitReached',attemptedAmount:data.amount});
      return false;
    }
    addTxn(data);
    if(data.type==='income') toast2(`💵 ${sym}${data.amount} added to today's budget!`);
    else toast2(`✅ ${sym}${data.amount} logged to ${data.category}`);
    return true;
  };
  const commitSavings = async (kind, entries, reverseId, onSaved) => {
    if (savingsLock.current) return;
    savingsLock.current = true;
    setSaving(true);
    try {
      const result = await saveSavings(kind, entries, reverseId);
      for (const saved of result.jars) {
        const previous = jars.find(j => j.id === saved.id);
        if (previous && kind !== 'reverse') {
          checkMilestones(saved.id, previous.current_balance, Number(saved.current_balance), saved.target_amount);
        }
      }
      onSaved();
    } catch {
      toast2('Could not confirm the save. Refresh and check your jar before retrying.');
    } finally {
      setSaving(false);
      savingsLock.current = false;
    }
  };
  const handleDeposit = (jarId, amount) => {
    if (!Number.isFinite(amount) || amount < 0.01) return;
    commitSavings('vaultDeposit', [{jar_id:jarId, amount}], null, () => {
      setModal(null);
      toast2(f(amount,sym) + ' added to your jar.');
    });
  };
  const handleSweep = amounts => {
    const entries = Object.entries(amounts).filter(([,value]) => Number(value) > 0)
      .map(([jar_id,value]) => ({jar_id, amount:Number(value)}));
    const total = entries.reduce((sum,entry) => sum + Math.round(entry.amount * 100), 0) / 100;
    if (!entries.length || total > Math.round(safe * 100) / 100) return;
    commitSavings('eodSweep', entries, null, () => {
      setModal(null);
      toast2(f(total,sym) + ' saved across your jars. You can undo it today.');
    });
  };
  const handleReverseSweep = sweep => {
    if (!sweep.jar_id || !isToday(sweep.created_at || sweep.ts)) {
      toast2('Only today’s sweeps can be reversed.');
      return;
    }
    commitSavings('reverse', [], sweep.id, () => toast2(f(sweep.amount,sym) + ' returned to today’s budget.'));
  };
  const handleDeleteJar = jar => {
    if(!window.confirm(`Delete “${jar.name}”? Its saved balance (${sym}${jar.current_balance||0}) will be removed from this tracker. This cannot be undone.`))return;
    deleteJar(jar.id);toast2(`“${jar.name}” deleted.`);
  };
  const handleSaveQL = updated => {
    const next = updated.id
      ? quickLogs.map(q => q.id===updated.id ? {...q,...updated} : q)
      : [...quickLogs, {...updated, id:crypto.randomUUID()}];
    setQuickLogs(next); toast2('Quick log saved!'); setModal(null);
  };
  const handleDeleteQL = id => { setQuickLogs(quickLogs.filter(q=>q.id!==id)); setModal(null); toast2('Shortcut deleted'); };
  const handleCreateJar = jar => { addJar({...jar,id:crypto.randomUUID(),position:jars.length}); toast2('✨ New jar created!'); };
  const handleSaveLimitBoost = (newLimit, boost) => {
    updateSettings({daily_limit:newLimit});
    if(boost>0) addTxn({amount:boost,category:'Income',label:'Income boost',type:'income'});
    toast2('Daily limit updated!');
  };
  const handleSettingChange = (field, value) => { updateSettings({[field]:value}); toast2('Setting updated!'); };

  /* ── RENDER TABS ── */
  const pct = availableBudget>0?Math.round((safe/availableBudget)*100):0;
  const lpTimerRef = useRef(null);

  return <>
    <style>{CSS}</style>
    <div style={{background:T.bg,minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center'}}>
      <div className="app-shell" style={{'--app-bg':T.bg,'--app-accent':T.violet,'--ui-border':T.bdr,'--ui-radius-card':'16px','--ui-radius-control':'11px','--ui-control-height':'42px','--ui-text-xs':'11px','--ui-space-1':'4px','--ui-space-2':'8px','--ui-space-3':'12px','--ui-space-4':'16px','--ui-shadow-card':'0 8px 24px rgba(10,18,30,.035)',width:'100%',minHeight:'100dvh',position:'relative',background:T.bg}}>
        <DesktopNav tab={tab} setTab={setTab} T={T}/>
        <div className="app-content">

          {/* ── HOME ── */}
          {tab==='home'&&<div className="app-page" style={{background:T.bg,minHeight:'100vh'}}>
            <div className="home-dashboard-grid">
            <div className="home-hero home-financial-hero" style={{padding:'38px 22px 0',background:`radial-gradient(ellipse at 12% 0%,${T.violet}20,transparent 44%),radial-gradient(ellipse at 92% 12%,${T.mint}15,transparent 38%)`}}>
              {/* Time + dark mode */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <span style={{fontSize:18,fontWeight:800,background:`linear-gradient(135deg,${T.violet},${T.mint})`,WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}</span>
                  <button onClick={()=>setModal('timeline')} style={{background:T.slate,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:T.muted}}>📋 Timeline</button>
                </div>
                <button onClick={()=>setThemePreference(dark?'light':'dark')} style={{width:36,height:36,borderRadius:12,background:T.slate,border:`1px solid ${T.bdr}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,cursor:'pointer'}}>{dark?'☀️':'🌙'}</button>
              </div>
              {/* Greeting */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
                <div>
                  <div style={{fontSize:12,color:T.muted,fontWeight:500}}>{new Date().toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'})}</div>
                  <div style={{fontSize:20,fontWeight:800,color:T.text}}>👋 Hey, {settings?.name?.split(' ')[0]||'there'}!</div>
                </div>
                <div style={{display:'flex',gap:7,marginTop:4}}>
                  <div style={{background:T.amber+'1C',border:`1.5px solid ${T.amber}44`,borderRadius:20,padding:'5px 11px',fontSize:13,fontWeight:700,color:'#A36A00',display:'flex',alignItems:'center',gap:3}}>🔥{streak}</div>
                  <button onClick={openSweep} style={{background:T.mint+'1C',border:`1.5px solid ${T.mint}44`,borderRadius:20,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:'#007A5E'}}>💸 Sweep</button>
                </div>
              </div>
              {/* Gauge card */}
              <div style={{background:T.card,borderRadius:28,padding:'18px 16px 20px',boxShadow:'0 4px 28px rgba(108,92,231,.10)',border:`1px solid ${T.bdr}`,marginBottom:16}}>
                <div className="today-brief">
                  <div className="today-brief-top">
                    <div>
                      <p className="today-eyebrow">YOUR DAILY SPENDING PLAN</p>
                      <h1>Safe to spend today</h1>
                    </div>
                    <span className="today-percent">{pct}% left</span>
                  </div>
                  <div className="today-amount">{f(safe,sym)}</div>
                  <div className="today-meter" role="progressbar" aria-label="Daily budget remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,pct))}><span style={{width:Math.max(0,Math.min(100,pct))+'%'}}/></div>
                  <div className="today-details">
                    <span>{f(todaySpend,sym)} used</span>
                    <span>{f(availableBudget,sym)} available today</span>
                  </div>
                  <button className="today-action" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})}>
                    <span aria-hidden="true">＋</span> Log expense
                  </button>
                </div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'9px 12px',marginTop:2,marginBottom:8,borderRadius:13,background:rolloverBalance>0?T.mintA:rolloverBalance<0?T.amberA:T.slate,border:`1px solid ${rolloverBalance>0?T.mint+'30':rolloverBalance<0?T.amber+'30':T.bdr}`}}>
                  <span style={{fontSize:11,fontWeight:650,color:T.muted}}>{rolloverBalance>0?'Carried forward from previous days':rolloverBalance<0?'Previous-day overspend adjustment':'Previous-day balance'}</span>
                  <span style={{fontSize:12,fontWeight:850,color:rolloverBalance>0?T.mint:rolloverBalance<0?T.amber:T.muted,fontVariantNumeric:'tabular-nums'}}>{rolloverBalance>0?'+':rolloverBalance<0?'−':''}{f(Math.abs(rolloverBalance),sym)}</span>
                </div>
                {forecast&&<div style={{marginTop:12,padding:'8px 14px',background:forecast.isGood?T.mintA:T.amberA,borderRadius:14,border:`1px solid ${forecast.isGood?T.mint+'33':T.amber+'33'}`,fontSize:12,fontWeight:600,color:forecast.isGood?'#007A5E':'#A36A00'}}>📈 {forecast.text}</div>}
                <div style={{display:'flex',gap:10,marginTop:14}}>
                  <Pill label="Spent Today" value={f(todaySpend,sym)} color={T.coral} T={T}/>
                  <Pill label="Daily Limit ✏️" value={f(dailyLimit,sym)} color={T.violet} T={T} onClick={()=>setModal('editLimit')}/>
                  <Pill label="Remaining" value={`${pct}%`} color={T.mint} T={T}/>
                </div>
              </div>
            </div>
            {/* Quick Log */}
            <div className="home-quicklog" style={{padding:'24px 22px 22px',marginBottom:20,background:T.card,border:`1px solid ${T.bdr}`,borderRadius:24,boxShadow:'0 14px 40px rgba(24,35,28,.045)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div><div style={{fontSize:15,fontWeight:800,color:T.text}}>⚡ Quick Log</div><div style={{fontSize:10,color:T.muted,marginTop:1}}>Tap · Hold for custom amount</div></div>
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:T.violetA,border:`1px solid ${T.violet}33`,borderRadius:14,padding:'6px 12px',fontSize:11,fontWeight:700,color:T.violet,cursor:'pointer'}}>✏️ Edit All</button>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
                {quickLogs.map(item=>{const hit=tapped===item.id;return <div key={item.id} style={{position:'relative'}}>
                  <button className="quick-log-tile" onPointerDown={()=>tileDown(item)} onPointerUp={()=>tileUp(item)} onPointerLeave={()=>clearTimeout(lpTimer.current)} style={{width:'100%',background:hit?CAT[item.category||item.cat]?.a:T.card,border:`1.5px solid ${hit?CAT[item.category||item.cat]?.c+'88':T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,transform:hit?'scale(.9)':'scale(1)',transition:'all .15s cubic-bezier(.4,0,.2,1)'}}>
                    <span className="quick-log-icon" style={{fontSize:20,lineHeight:1.2}}>{item.emoji||item.e}</span>
                    <span style={{fontSize:11,fontWeight:700,color:T.text,lineHeight:1.2}}>{item.label}</span>
                    <span style={{fontSize:11,color:T.muted}}>{sym}{item.amount||item.amt}</span>
                  </button>
                  <button onClick={e=>{e.stopPropagation();setModal({type:'editQL',item});}} style={{position:'absolute',top:-5,right:-5,width:22,height:22,borderRadius:'50%',background:T.violet,border:'none',color:'#fff',fontSize:9,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(108,92,231,.5)',zIndex:2}}>✏️</button>
                </div>;})}
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:'none',border:`1.5px dashed ${T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.muted}}><span style={{fontSize:24}}>＋</span><span style={{fontSize:11,fontWeight:600}}>Add</span></button>
              </div>
            </div>
            {/* Recent */}
            <div className="home-recent" style={{padding:'22px 20px',borderRadius:24,background:T.card,border:`1px solid ${T.bdr}`}}>
              <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:4}}>🕐 Recent</div>
              <div style={{fontSize:10,color:T.muted,marginBottom:12}}>Tap a row to reveal delete</div>
              {txnGroups.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13}}><div style={{fontSize:30,marginBottom:6}}>🧾</div>No spends yet — tap a Quick Log tile or ＋ to log your first one</div>}
              {txnGroups.map(([grp,items])=><div key={grp} style={{marginBottom:18}}>
                <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:2,marginBottom:8}}>{grp.toUpperCase()}</div>
                {items.map(t=><TxnRow key={t.id} t={t} onDelete={async id=>{if(await deleteTxn(id))toast2('Transaction deleted');}} sym={sym} T={T}/>)}
              </div>)}
            </div>
            </div>
          </div>}

          {/* ── JARS ── */}
          {tab==='jars'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <div><div className="savings-page-kicker">YOUR GOALS, MADE TANGIBLE</div><div style={{fontSize:26,fontWeight:850,color:T.text,letterSpacing:'-1px'}}>Savings <span style={{color:T.violet}}>Jars</span></div><div style={{fontSize:13,color:T.muted,marginTop:5}}>{f(totalSaved,sym)} saved <span style={{opacity:.55}}>·</span> {f(totalTarget,sym)} target</div></div>
              {safe>0&&<button onClick={openSweep} style={{background:`linear-gradient(135deg,${T.mint},#00C98E)`,border:'none',borderRadius:20,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#003D2E',cursor:'pointer'}}>💸 {f(safe,sym)}</button>}
            </div>
            {txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).length>0&&<div style={{background:T.card,borderRadius:20,padding:14,marginBottom:14,border:`1px solid ${T.mint}44`}}><div style={{fontSize:13,fontWeight:800,color:T.text,marginBottom:8}}>↩️ Today’s sweeps · reversible until midnight</div>{txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).map(t=><div key={t.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:`1px solid ${T.bdr}`}}><div style={{flex:1,fontSize:12,color:T.muted}}>{t.label} · {sym}{t.amount}</div><button disabled={saving} onClick={()=>handleReverseSweep(t)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:12,padding:'6px 10px',fontSize:11,fontWeight:700,color:T.coral,cursor:'pointer'}}>Undo sweep</button></div>)}</div>}
            <div style={{background:T.card,borderRadius:22,padding:'16px 18px',marginBottom:18,border:`1px solid ${T.bdr}`}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:10,alignItems:'center'}}><span style={{fontSize:13,fontWeight:600,color:T.muted}}>Overall progress</span><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{Math.round(vaultPct)}%</span></div>
              <div style={{height:10,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${vaultPct}%`,background:`linear-gradient(90deg,${T.violet},#9B8FFB)`,borderRadius:8,transition:'width 1s'}}/></div>
            </div>
            {jars.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13,marginBottom:14}}><div style={{fontSize:30,marginBottom:6}}>🏦</div>No jars yet — create your first savings goal below</div>}
            {jars.map(j=>{const bal=j.current_balance||0;const tgt=j.target_amount||1;const pct2=Math.min(100,Math.round((bal/tgt)*100));const done=pct2>=100;const daysLeft=Math.max(0,Math.ceil((new Date(j.target_date)-new Date())/864e5));const dailyNeed=daysLeft>0?Math.ceil((tgt-bal)/daysLeft):0;
              return <div key={j.id} className="signature-jar-card" style={{background:T.card,borderRadius:26,padding:22,marginBottom:16,border:`1px solid ${done?j.color+'77':T.bdr}`,boxShadow:done?`0 12px 34px ${j.color}20`:'0 12px 34px rgba(20,24,38,.045)'}}>
                {done&&<div style={{background:j.color+'14',border:`1px solid ${j.color}33`,borderRadius:14,padding:'7px 14px',marginBottom:12,fontSize:13,fontWeight:700,color:j.color}}>🎉 Goal Reached! Congratulations!</div>}
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
                  <div className="signature-jar-icon" style={{width:58,height:58,borderRadius:20,background:`linear-gradient(145deg,${j.color}2B,${j.color}0C)`,border:`1px solid ${j.color}55`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:29,boxShadow:`inset 0 1px rgba(255,255,255,.16),0 8px 22px ${j.color}16`}}>{j.icon}</div>
                  <div style={{flex:1}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{j.name}</div><div style={{fontSize:12,color:T.muted}}>{done?'🏆 Target reached!':daysLeft>0?`🗓 ${daysLeft} days left`:'⚠️ Past target'}</div></div>
                  <div style={{background:done?j.color:j.color+'18',border:`1px solid ${j.color}3A`,borderRadius:14,padding:'5px 12px',fontSize:16,fontWeight:900,color:done?'#fff':j.color}}>{pct2}%</div>
                </div>
                <div style={{height:14,background:T.slate,borderRadius:10,overflow:'hidden',marginBottom:10}}>
                  <div style={{height:'100%',width:`${pct2}%`,background:`linear-gradient(90deg,${j.color}88,${j.color})`,borderRadius:10,position:'relative',overflow:'hidden',transition:'width 1.2s cubic-bezier(.4,0,.2,1)'}}>
                    <div style={{position:'absolute',inset:0,background:'linear-gradient(90deg,transparent 35%,rgba(255,255,255,.42) 52%,transparent 68%)',backgroundSize:'200% 100%',animation:'shimmer 2.6s infinite linear'}}/>
                  </div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
                  <div><div style={{fontSize:17,fontWeight:800,color:j.color}}>{f(bal,sym)}</div><div style={{fontSize:11,color:T.muted}}>saved</div></div>
                  <div style={{textAlign:'right'}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{f(tgt,sym)}</div><div style={{fontSize:11,color:T.muted}}>goal</div></div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>{!done&&daysLeft>0&&dailyNeed>0&&<span style={{background:T.violetA,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'4px 10px',fontSize:11,fontWeight:600,color:T.violet}}>{sym}{dailyNeed}/day</span>}</div>
                  <div style={{display:'flex',gap:8}}>{!done&&<button onClick={()=>setModal({type:'deposit',jar:j})} style={{background:`linear-gradient(135deg,${j.color},${j.color}CC)`,border:'none',borderRadius:16,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#fff',cursor:'pointer'}}>＋ Add</button>}<button onClick={()=>handleDeleteJar(j)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:16,padding:'9px 12px',fontSize:12,fontWeight:700,color:T.coral,cursor:'pointer'}}>🗑 Delete</button></div>
                </div>
              </div>;})}
            <button onClick={()=>setModal('createJar')} style={{width:'100%',padding:'16px',background:'none',border:`2px dashed ${T.bdr}`,borderRadius:24,fontSize:14,fontWeight:600,color:T.muted,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>✨ Create New Jar</button>
          </div>}

          {/* ── ANALYTICS ── */}
          {tab==='analytics'&&<div className="app-page analytics-page" style={{padding:'42px 24px 32px',background:T.bg,minHeight:'100vh',maxWidth:1180,margin:'0 auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:22}}>
              <div><div style={{fontSize:10,fontWeight:850,letterSpacing:2.4,color:T.violet,marginBottom:8}}>YOUR MONEY, IN FOCUS</div><div style={{fontSize:30,fontWeight:900,color:T.text,letterSpacing:'-1.2px',lineHeight:1.1}}>Spending insights</div><div style={{fontSize:13,color:T.muted,marginTop:8}}>Understand your habits. Make every rupee count.</div></div>
              <div style={{padding:'12px 16px',borderRadius:16,background:T.card,border:`1px solid ${T.bdr}`,minWidth:150}}><div style={{fontSize:10,fontWeight:800,letterSpacing:1.2,color:T.muted}}>SELECTED PERIOD</div><div style={{fontSize:20,fontWeight:900,color:T.text,marginTop:4}}>{aRange} days</div></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginBottom:20}}>
              <div style={{padding:'18px 20px',borderRadius:22,background:`linear-gradient(135deg,${T.violet}18,${T.card})`,border:`1px solid ${T.violet}35`,position:'relative',overflow:'hidden'}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>TOTAL SPENDING</div><div style={{fontSize:27,fontWeight:900,letterSpacing:'-.8px',color:T.text,marginTop:8}}>{f(analyticsTotal,sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Across the selected period</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>CATEGORIES USED</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{catTotals.length}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Where your money went</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>DAILY AVERAGE</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{f(analyticsTotal/Math.max(1,aRange),sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Average per calendar day</div></div>
            </div>
            <div style={{fontSize:12,color:T.muted,marginBottom:10}}>Choose a time window · figures update with your transactions</div><div style={{display:'flex',gap:7,marginBottom:18}}>{[7,30,90].map(days=><button key={days} type="button" aria-pressed={aRange===days} onClick={()=>setARange(days)} style={{flex:1,minHeight:42,padding:'9px 8px',borderRadius:12,border:`1px solid ${aRange===days?T.violet:T.bdr}`,background:aRange===days?T.violetA:T.card,color:aRange===days?T.violet:T.muted,fontSize:12,fontWeight:800,cursor:'pointer',transition:'background .18s,border-color .18s,color .18s'}}>{days} days</button>)}</div>
            <div style={{display:'flex',background:T.slate,borderRadius:18,padding:4,marginBottom:20}}>
              {[{id:'bar',l:'📊 Bar'},{id:'donut',l:'🍩 Donut'},{id:'funnel',l:'🔻 Funnel'}].map(v=><button key={v.id} aria-pressed={aView===v.id} onClick={()=>setAView(v.id)} style={{flex:1,padding:'9px 4px',border:'none',borderRadius:14,background:aView===v.id?T.card:'none',fontSize:12,fontWeight:700,color:aView===v.id?T.violet:T.muted,cursor:'pointer',transition:'all .25s',boxShadow:aView===v.id?'0 2px 8px rgba(108,92,231,.12)':'none'}}>{v.l}</button>)}
            </div>
            <div style={{background:T.card,borderRadius:26,padding:'22px 18px',marginBottom:22,border:`1px solid ${T.bdr}`,boxShadow:'0 14px 38px rgba(12,18,32,.045)'}}>
              {aView==='bar'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Daily spending — last {aRange} days</div>
                {analyticsTotal===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No expense records in this period yet. Add an expense and the chart will update automatically.</div>:<ResponsiveContainer width="100%" height={220}><BarChart data={barData} barSize={aRange===7?28:12} margin={{top:4,right:12,bottom:0,left:0}}>
                  <XAxis dataKey="name" tick={{fontSize:10,fill:T.muted}} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fontSize:9,fill:T.muted}} axisLine={false} tickLine={false} tickFormatter={v=>`${sym}${v}`} width={42}/>
                  <Tooltip formatter={v=>[f(v,sym),'Spent']} contentStyle={{borderRadius:14,border:`1px solid ${T.bdr}`,fontSize:12,background:T.card,color:T.text}}/>
                  <Bar dataKey="spend" radius={[8,8,0,0]}>{barData.map((e,i)=><Cell key={i} fill={e.isToday?T.violet:T.violet+'77'}/>)}</Bar>
                </BarChart></ResponsiveContainer>}</>}
              {aView==='donut'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Spending by category</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending yet. Your breakdown will appear here.</div>:<ResponsiveContainer width="100%" height={220}><PieChart><Pie data={catTotals} cx="50%" cy="50%" innerRadius={55} outerRadius={82} dataKey="value" paddingAngle={3}>{catTotals.map((_,i)=><Cell key={i} fill={C6[i%C6.length]}/>)}</Pie><Tooltip content={<PremiumChartTooltip sym={sym}/>} cursor={false} wrapperStyle={{zIndex:40,outline:'none'}}/></PieChart></ResponsiveContainer>}
                <div style={{display:'flex',flexWrap:'wrap',gap:8,padding:'0 8px'}}>{catTotals.map((c,i)=><div key={c.name} style={{display:'flex',alignItems:'center',gap:4}}><div style={{width:8,height:8,borderRadius:'50%',background:C6[i%C6.length]}}/><span style={{fontSize:11,color:T.muted}}>{c.name}</span></div>)}</div></>}
              {aView==='funnel'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:14,paddingLeft:8}}>Spending pyramid</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending to display yet.</div>:catTotals.map((cat,i)=>{const tot=catTotals.reduce((s,c)=>s+c.value,0);const w=Math.max(15,(cat.value/(catTotals[0]?.value||1))*100);const col=C6[i%C6.length];
                  return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:56,fontSize:11,fontWeight:600,color:T.muted,textAlign:'right',flexShrink:0}}>{CAT[cat.name]?.e} {cat.name}</div>
                    <div style={{flex:1,height:28,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${w}%`,background:`linear-gradient(90deg,${col}66,${col})`,borderRadius:8,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:8,transition:'width .8s cubic-bezier(.4,0,.2,1)'}}><span style={{fontSize:10,fontWeight:700,color:'#fff'}}>{f(cat.value,sym)}</span></div></div>
                    <div style={{width:32,fontSize:11,fontWeight:800,color:col,flexShrink:0,textAlign:'right'}}>{Math.round((cat.value/tot)*100)}%</div>
                  </div>;})}
              </>}
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:14}}><div><div style={{fontSize:10,fontWeight:850,letterSpacing:1.8,color:T.violet,marginBottom:5}}>SPENDING BREAKDOWN</div><div style={{fontSize:18,fontWeight:850,color:T.text,letterSpacing:'-.4px'}}>Top categories</div></div><div style={{fontSize:11,color:T.muted}}>{catTotals.length} categories</div></div>
            {catTotals.slice(0,5).map(cat=>{const cfg=CAT[cat.name]||CAT.Other;const tot=catTotals.reduce((s,c)=>s+c.value,0);return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',marginBottom:8,background:T.card,borderRadius:20,border:`1px solid ${T.bdr}`}}>
              <div style={{width:40,height:40,borderRadius:13,background:cfg.a,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18}}>{cfg.e}</div>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:T.text}}>{cat.name}</div><div style={{height:4,background:T.slate,borderRadius:4,marginTop:5}}><div style={{height:'100%',width:`${Math.round((cat.value/catTotals[0].value)*100)}%`,background:cfg.c,borderRadius:4}}/></div></div>
              <div style={{textAlign:'right'}}><div style={{fontSize:14,fontWeight:800,color:T.text}}>{f(cat.value,sym)}</div><div style={{fontSize:11,color:T.muted}}>{Math.round((cat.value/tot)*100)}%</div></div>
            </div>;})}
          </div>}

          {/* ── PROFILE ── */}
          {tab==='profile'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{borderRadius:30,padding:'30px 26px',marginBottom:18,color:'#fff',textAlign:'center',position:'relative'}}>
              <button onClick={()=>setModal('editProfile')} style={{position:'absolute',top:16,right:16,background:'rgba(255,255,255,.2)',border:'1px solid rgba(255,255,255,.3)',borderRadius:12,padding:'6px 12px',color:'#fff',fontSize:12,fontWeight:700,cursor:'pointer'}}>✏️ Edit</button>
              {userAvatar
                ? <img src={userAvatar} alt="avatar" style={{width:76,height:76,borderRadius:'50%',border:'3px solid rgba(255,255,255,.3)',margin:'0 auto 12px',display:'block'}}/>
                : <div style={{width:76,height:76,borderRadius:'50%',background:'rgba(255,255,255,.18)',border:'3px solid rgba(255,255,255,.3)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:38,margin:'0 auto 12px'}}>🎓</div>}
              <div style={{fontSize:22,fontWeight:900}}>{settings?.name||userEmail?.split('@')[0]||'Your profile'}</div>
              <div style={{fontSize:13,opacity:.82,marginTop:3}}>{settings?.course} {settings?.branch?`· ${settings.branch}`:''}</div>
              <div style={{display:'inline-block',background:'rgba(255,255,255,.18)',borderRadius:22,padding:'6px 18px',marginTop:14,fontSize:13,fontWeight:700}}>Level {Math.min(15,Math.floor(totalSaved/1000)+1)} Campus Saver ✨</div>
              <div style={{marginTop:12}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:11,opacity:.75,marginBottom:6}}><span>{totalSaved%1000} XP</span><span>1,000 → Level {Math.min(15,Math.floor(totalSaved/1000)+2)}</span></div>
                <div style={{height:7,background:'rgba(255,255,255,.18)',borderRadius:4}}><div style={{height:'100%',width:`${((totalSaved%1000)/1000)*100}%`,background:'rgba(255,255,255,.85)',borderRadius:4,transition:'width 1s'}}/></div>
              </div>
            </div>
            <div className="profile-stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:10,marginBottom:22}}>
              <StatCard emoji="🔥" label="Day Streak" value={streak} color={T.amber} T={T}/>
              <StatCard emoji="💰" label="Total Saved" value={f(totalSaved,sym)} color={T.mint} T={T}/>
              <StatCard emoji="🏆" label="Badges" value={`${mergedBadges.filter(b=>b.earned).length}/${mergedBadges.length}`} color={T.violet} T={T}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>🏅 Achievements</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:20}}>
              {(showAllBadges?mergedBadges:mergedBadges.slice(0,3)).map(b=><button key={b.id} onClick={()=>setModal({type:'badge',badge:{badge_id:b.id,progress:b.progress,earned_at:b.earned?new Date().toISOString():null}})} style={{background:b.earned?T.card:T.slate,borderRadius:20,padding:'14px 8px',textAlign:'center',border:`1.5px solid ${b.earned?T.violet+'2A':T.bdr}`,opacity:b.earned?1:.58,boxShadow:b.earned?`0 3px 14px ${T.violet}12`:'none',cursor:'pointer',position:'relative'}}>
                <div style={{fontSize:28,marginBottom:5,filter:b.earned?'none':'grayscale(.6)'}}>{b.e}</div>
                <div style={{fontSize:10,fontWeight:700,color:b.earned?T.text:T.muted,lineHeight:1.3,marginBottom:b.earned?0:6}}>{b.name}</div>
                {!b.earned&&<div style={{height:4,background:T.bdr,borderRadius:4,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.round((b.progress/(b.goal||1))*100)}%`,background:T.violet,borderRadius:4}}/></div>}
                {b.earned&&<div style={{position:'absolute',top:6,right:6,width:16,height:16,borderRadius:'50%',background:T.mint,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,color:'#003D2E',fontWeight:800}}>✓</div>}
              </button>)}
            </div>
            {mergedBadges.length>3&&<button onClick={()=>setShowAllBadges(v=>!v)} style={{width:'100%',marginTop:-8,marginBottom:20,padding:'11px 14px',borderRadius:14,border:`1px solid ${T.violet}44`,background:T.violetA,color:T.violet,fontSize:13,fontWeight:800,cursor:'pointer'}}>{showAllBadges?'Show less':`View all ${mergedBadges.length} achievements ↓`}</button>}
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>⚙️ Preferences</div>
            <div style={{background:T.card,borderRadius:18,padding:16,marginBottom:10,border:`1px solid ${T.bdr}`}}><div style={{fontSize:11,fontWeight:800,color:T.muted,marginBottom:10}}>APPEARANCE</div><div style={{display:'flex',gap:7}}>{[{id:'light',label:'☀️ Light'},{id:'dark',label:'🌙 Dark'},{id:'system',label:'🖥 System'}].map(opt=><button key={opt.id} onClick={()=>setThemePreference(opt.id)} style={{flex:1,padding:'10px 5px',background:themePreference===opt.id?T.violet:T.slate,color:themePreference===opt.id?'#fff':T.muted,border:`1.5px solid ${themePreference===opt.id?T.violet:T.bdr}`,borderRadius:13,fontSize:11,fontWeight:700,cursor:'pointer'}}>{opt.label}</button>)}</div><div style={{fontSize:11,color:T.muted,marginTop:8}}>System follows your device appearance setting.</div></div>
            <SettingRow label="Daily Budget Limit" field="daily_limit" type="number" value={dailyLimit} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Monthly Budget" field="monthly_budget" type="number" value={settings?.monthly_budget??15000} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow field="currency" type="currency" value={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Notifications" field="notifications" type="toggle" value={settings?.notifications??true} T={T} onChange={handleSettingChange}/>
            {/* Sign out */}
            <button onClick={onSignOut} style={{width:'100%',marginTop:20,padding:'14px',background:'none',border:`1.5px solid ${T.coral}44`,borderRadius:18,fontSize:14,fontWeight:700,color:T.coral,cursor:'pointer'}}>Sign Out</button>
            <div style={{fontSize:11,color:T.muted,textAlign:'center',marginTop:10}}>{userEmail}</div>
          </div>}

        </div>

        {/* FAB */}
        <button className="app-fab" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})} style={{position:'fixed',bottom:78,right:'max(16px, calc((100vw - 430px)/2 + 16px))',width:50,height:50,borderRadius:'50%',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',color:'#fff',fontSize:23,cursor:'pointer',boxShadow:`0 6px 24px ${T.violet}66`,zIndex:90,display:'flex',alignItems:'center',justifyContent:'center'}}>＋</button>
        <BottomNav tab={tab} setTab={setTab} T={T}/>

        {/* ── MODALS ── */}
        {modal?.type==='limitReached'&&<COverlay onClose={()=>setModal(null)}><div style={{background:T.card,width:'100%',maxWidth:380,borderRadius:28,padding:24,animation:'popIn .3s ease'}} onClick={e=>e.stopPropagation()}><div style={{fontSize:38,textAlign:'center',marginBottom:8}}>🪙</div><div style={{fontSize:19,fontWeight:900,color:T.text,textAlign:'center',marginBottom:8}}>Daily limit reached</div><div style={{fontSize:13,color:T.muted,textAlign:'center',lineHeight:1.6,marginBottom:16}}>You have used all your available money for today. Add money to your daily budget before recording another expense.</div><div style={{background:T.inBg,borderRadius:14,padding:12,marginBottom:16,textAlign:'center'}}><div style={{fontSize:10,color:T.muted,fontWeight:700}}>AVAILABLE TODAY</div><div style={{fontSize:22,fontWeight:900,color:T.coral}}>{sym}{Math.round(safe*100)/100}</div></div><button onClick={()=>setModal({type:'txn',initCat:'Income',initLbl:'Money added'})} style={{width:'100%',padding:14,background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:16,fontSize:14,fontWeight:800,color:'#fff',cursor:'pointer',marginBottom:8}}>＋ Add money first</button><button onClick={()=>setModal(null)} style={{width:'100%',padding:11,background:'none',border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:13,color:T.muted,cursor:'pointer'}}>Cancel</button></div></COverlay>}
        {modal?.type==='txn'&&<TxnModal onClose={()=>setModal(null)} onAdd={handleAddTxn} T={T} sym={sym} initCat={modal.initCat} initAmt={modal.initAmt} initLbl={modal.initLbl}/>} 
        {modal==='sweep'&&<SweepModal safe={safe} jars={jars} onSweep={handleSweep} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal?.type==='deposit'&&<DepositModal jar={modal.jar} onDeposit={handleDeposit} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal==='createJar'&&<CreateJarModal onClose={()=>setModal(null)} onCreate={handleCreateJar} T={T}/>}
        {modal?.type==='editQL'&&<QLEditModal item={modal.item} onSave={handleSaveQL} onDelete={handleDeleteQL} onClose={()=>setModal(null)} T={T}/>}
        {modal?.type==='badge'&&<BadgeModal badge={modal.badge} meta={BADGES_META.find(m=>m.id===modal.badge.badge_id)} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editProfile'&&<ProfileEditModal settings={settings} onSave={p=>{updateSettings(p);toast2('Profile saved!');}} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editLimit'&&<LimitModal current={dailyLimit} onSave={(lim,boost)=>{handleSaveLimitBoost(lim,boost);setModal(null);}} onClose={()=>setModal(null)} T={T} sym={sym}/>}
        {modal==='timeline'&&<div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'flex-end'}} onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)',margin:'0 auto'}}>
            <MHead title="Today's Timeline" onClose={()=>setModal(null)} T={T}/>
            <div style={{padding:'0 20px 36px',maxHeight:'60vh',overflowY:'auto'}}>
              {txns.filter(t=>isToday(t.created_at||t.ts)).sort((a,b)=>new Date(a.created_at||a.ts)-new Date(b.created_at||b.ts)).map((t,i,arr)=>{const cfg=CAT[t.category||t.cat]||CAT.Other;return <div key={t.id} style={{display:'flex',gap:12,position:'relative',marginBottom:i===arr.length-1?0:16}}>
                {i<arr.length-1&&<div style={{position:'absolute',left:19,top:42,bottom:-16,width:2,background:T.bdr}}/>}
                <div style={{width:40,height:40,borderRadius:13,background:cfg.a,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,zIndex:1}}>{cfg.e}</div>
                <div style={{flex:1}}><div style={{display:'flex',justifyContent:'space-between'}}><span style={{fontSize:14,fontWeight:600,color:T.text}}>{t.label}</span><span style={{fontSize:14,fontWeight:800,color:t.type==='expense'?T.coral:T.mint}}>{t.type==='expense'?'-':'+'}{sym}{t.amount||t.amt}</span></div><div style={{fontSize:11,color:T.muted}}>{t.category||t.cat} · {hm(t.created_at||t.ts)}</div></div>
              </div>;})}
            </div>
          </div>
        </div>}

        {!settings?.onboarded&&<Onboarding settings={settings} onDone={p=>updateSettings(p)} T={T}/>}
        {confetti&&<Confetti milestone={confetti.milestone} onDone={()=>setConfetti(null)}/>}
        {toast&&<Toast msg={toast} T={T} onDone={()=>setToast(null)}/>}
      </div>
    </div>
  </>;
}
,sym:'Sfunction SettingRow({label,value,prefix='',field,type,T,onChange}){
  const [editing,setEditing]=useState(false);const [val,setVal]=useState(String(value));
  if(type==='currency')return <CurrencyPicker value={value} T={T} onSelect={sym=>onChange(field,sym)}/>;
  if(type==='toggle')return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${T.bdr}`}}>
    <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
    <button onClick={()=>onChange(field,!value)} style={{width:48,height:26,borderRadius:13,border:'none',cursor:'pointer',background:value?T.mint:'#CCC',position:'relative',transition:'background .3s'}}><div style={{position:'absolute',top:3,left:value?22:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .3s'}}/></button>
  </div>;
  return <div style={{padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${editing?T.violet:T.bdr}`,transition:'border .2s'}}>
    {editing?<div style={{display:'flex',gap:8,alignItems:'center'}}><div style={{flex:1}}><div style={{fontSize:10,fontWeight:700,color:T.violet,marginBottom:4}}>{label?.toUpperCase()}</div><input type={type||'text'} value={val} onChange={e=>setVal(e.target.value)} autoFocus style={{width:'100%',padding:'8px 0',background:'none',border:'none',fontSize:18,fontWeight:800,color:T.violet,outline:'none'}}/></div>
      <button onClick={()=>{const n=type==='number'?parseFloat(val):val;if(n)onChange(field,n);setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.mintA,border:`1px solid ${T.mint}33`,color:'#007A5E',fontSize:18,cursor:'pointer'}}>✓</button>
      <button onClick={()=>{setVal(String(value));setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.coralA,border:`1px solid ${T.coral}33`,color:T.coral,fontSize:18,cursor:'pointer'}}>✕</button>
    </div>:<div onClick={()=>setEditing(true)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',cursor:'pointer'}}>
      <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
      <div style={{display:'flex',alignItems:'center',gap:6}}><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{prefix}{value}</span><span style={{fontSize:11,color:T.muted}}>✏️</span></div>
    </div>}
  </div>;
}

/* ── FIRST-RUN WELCOME (shown once per new account) ─────────── */
function Onboarding({settings,onDone,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const [limit,setLimit]=useState(String(settings?.daily_limit||500));
  const [monthly,setMonthly]=useState(String(settings?.monthly_budget||15000));
  const [currency,setCurrency]=useState(settings?.currency||'₹');
  const ok=name.trim()&&parseFloat(limit)>0&&parseFloat(monthly)>0;
  const box={width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'};
  const lbl={fontSize:10,fontWeight:700,color:T.muted,marginBottom:5};
  return <div style={{position:'fixed',inset:0,zIndex:300,background:T.bg,overflowY:'auto'}}>
    <div style={{maxWidth:430,margin:'0 auto',padding:'48px 20px 40px'}}>
      <div style={{fontSize:44,marginBottom:8}}>👋</div>
      <div style={{fontSize:24,fontWeight:900,color:T.text}}>Welcome! Let's set you up</div>
      <div style={{fontSize:14,color:T.muted,margin:'6px 0 22px'}}>Your account starts fresh — only you can see this data.</div>
      <div style={{display:'flex',flexDirection:'column',gap:14}}>
        <div><div style={lbl}>YOUR NAME</div><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={box}/></div>
        <div style={{display:'flex',gap:10}}>
          <div style={{flex:1}}><div style={lbl}>COURSE</div><input value={course} onChange={e=>setCourse(e.target.value)} placeholder="BTech" style={box}/></div>
          <div style={{flex:1}}><div style={lbl}>BRANCH</div><input value={branch} onChange={e=>setBranch(e.target.value)} placeholder="Data Science" style={box}/></div>
        </div>
        <div><div style={lbl}>CURRENCY</div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{CURRENCIES.map(c=><button key={c.sym} onClick={()=>setCurrency(c.sym)} style={{padding:'8px 14px',background:currency===c.sym?T.violet:T.slate,color:currency===c.sym?'#fff':T.muted,border:`1.5px solid ${currency===c.sym?T.violet:T.bdr}`,borderRadius:14,fontSize:13,fontWeight:700,cursor:'pointer'}}>{c.label}</button>)}</div></div>
        <div><div style={lbl}>DAILY SPENDING LIMIT</div><input type="number" value={limit} onChange={e=>setLimit(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <div><div style={lbl}>MONTHLY BUDGET</div><input type="number" value={monthly} onChange={e=>setMonthly(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <button disabled={!ok} onClick={()=>onDone({name:name.trim(),course:course.trim(),branch:branch.trim(),currency,daily_limit:parseFloat(limit),monthly_budget:parseFloat(monthly),onboarded:true})} style={{marginTop:6,padding:'16px',background:ok?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#ccc',border:'none',borderRadius:20,fontSize:16,fontWeight:700,color:ok?'#fff':'#999',cursor:ok?'pointer':'not-allowed'}}>Start saving 🚀</button>
      </div>
    </div>
  </div>;
}

/* ── MODAL: PROFILE EDIT ────────────────────────────────────── */
function ProfileEditModal({settings,onSave,onClose,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const fields=[{lbl:'FULL NAME',v:name,set:setName,ph:'Your name'},{lbl:'COURSE',v:course,set:setCourse,ph:'e.g. BTech, BSc'},{lbl:'BRANCH / MAJOR',v:branch,set:setBranch,ph:'e.g. Data Science, CS'}];
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 36px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="Edit Profile" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px',display:'flex',flexDirection:'column',gap:14}}>
      {fields.map(r=><div key={r.lbl}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>{r.lbl}</div>
        <input placeholder={r.ph} value={r.v} onChange={e=>r.set(e.target.value)} style={{width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>)}
      <button onClick={()=>{onSave({name:name.trim(),course:course.trim(),branch:branch.trim()});onClose();}} style={{padding:'15px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer'}}>Save Profile</button>
    </div>
  </div></BSOverlay>;
}

function PremiumChartTooltip({ active, payload, sym }) {
  if (!active || !payload?.length) return null;
  const point = payload[0];
  return <div style={{minWidth:116,padding:'11px 14px',borderRadius:13,background:'#10131A',border:'1px solid rgba(255,255,255,.16)',boxShadow:'0 12px 32px rgba(0,0,0,.42)',color:'#F7F7FB',pointerEvents:'none'}}>
    <div style={{fontSize:11,fontWeight:700,color:'#C8C3D8',marginBottom:5}}>{point.name || point.payload?.name || 'Category'}</div>
    <div style={{fontSize:15,fontWeight:850,color:'#FFFFFF',fontVariantNumeric:'tabular-nums'}}>{f(point.value,sym)}</div>
  </div>;
}

/* ══════════════════════════════════════════════════════════════
   MAIN APP COMPONENT
══════════════════════════════════════════════════════════════ */
export default function MainApp({ onSignOut, userEmail, userAvatar, accountCreatedAt }) {
  /* ── store ── */
  const { txns, jars, quickLogs, settings,
          addTxn, deleteTxn, addJar, deleteJar, saveSavings,
          setQuickLogs, updateSettings, error, clearError } = useStore();

  /* ── local UI state ── */
  const [themePreference, setThemePreference] = useState(() => localStorage.getItem('sst-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const dark = themePreference === 'dark' || (themePreference === 'system' && systemDark);
  const [tab,     setTab    ] = useState('home');
  const [modal,   setModal  ] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingsLock = useRef(false);
  const [aView,   setAView  ] = useState('bar');
  const [aRange, setARange] = useState(7);
  const [tapped,  setTapped ] = useState(null);
  const [confetti,setConfetti]= useState(null);
  const [toast,   setToast  ] = useState(null);
  const [showAllBadges, setShowAllBadges] = useState(false);
  const [localDayKey, setLocalDayKey] = useState(() => dateKey(new Date()));

  // Refresh the budget boundary at local midnight, and when a sleeping tab wakes.
  useEffect(() => {
    const refreshDay = () => setLocalDayKey(dateKey(new Date()));
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(refreshDay, Math.max(250, nextMidnight.getTime() - now.getTime() + 250));
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [localDayKey]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = e => setSystemDark(e.matches);
    setSystemDark(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => { localStorage.setItem('sst-theme', themePreference); }, [themePreference]);

  const T   = useMemo(() => makeT(dark), [dark]);
  const sym = settings?.currency ?? '₹';

  /* ── computed ── */
  const dailyLimit = settings?.daily_limit ?? 500;
  const budget = useMemo(() => calculateDailyBudget({
    transactions: txns,
    dailyLimit,
    accountCreatedAt,
    settingsCreatedAt: settings?.created_at,
    now: new Date(),
  }), [txns,dailyLimit,accountCreatedAt,settings?.created_at,localDayKey]);
  const todaySpend = budget.todaySpend;
  const todayIncome = budget.todayIncome;
  const rolloverBalance = budget.rolloverBalance;
  const availableBudget = budget.availableBudget;
  const safe = budget.remaining;
  const { streak, zeroDay } = useMemo(()=>{
    const ex = txns.filter(t=>t.type==='expense');
    if(!ex.length) return {streak:0,zeroDay:false};
    const first = new Date(Math.min(...ex.map(t=>new Date(t.created_at||t.ts).getTime()))); first.setHours(0,0,0,0);
    const spentOn = d => ex.filter(t=>dayOf(t.created_at||t.ts)===d.toDateString()).reduce((a,t)=>a+(t.amount||0),0);
    let n=0, zero=false;
    for(let i=0;i<365;i++){
      const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      if(d<first) break;
      const sp=spentOn(d);
      if(i>0 && sp===0) zero=true;
      if(sp<=dailyLimit*0.5) n++;
      else if(i===0) continue;   // today still in progress — don't break the streak yet
      else break;
    }
    return {streak:n,zeroDay:zero};
  },[txns,dailyLimit]);
  const totalSaved = useMemo(() => jars.reduce((s,j) => s+(j.current_balance||0), 0), [jars]);
  const totalTarget= useMemo(() => jars.reduce((s,j) => s+(j.target_amount||0), 0), [jars]);
  const vaultPct   = useMemo(() => totalTarget>0 ? (totalSaved/totalTarget)*100 : 0, [totalSaved,totalTarget]);

  const expenseTxns=useMemo(()=>txns.filter(t=>t.type==='expense'),[txns]);
  // One shared date-filtered dataset drives every analytics visualization and KPI.
  const periodAnalytics=useMemo(()=>buildPeriodAnalytics(expenseTxns,aRange,new Date()),[expenseTxns,aRange,localDayKey]);
  const catTotals=periodAnalytics.catTotals;
  const barData=periodAnalytics.barData;
  const analyticsTotal=periodAnalytics.total;
  const txnGroups = useMemo(()=>{
    const g={};txns.slice(0,40).forEach(t=>{const l=dayLabel(t.created_at||t.ts);(g[l]=g[l]||[]).push(t);});
    return Object.entries(g);
  },[txns]);
  const forecast = useMemo(()=>{
    const now=new Date();const dom=now.getDate();const dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    const mSpend=txns.filter(t=>{const d=new Date(t.created_at||t.ts);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()&&t.type==='expense';}).reduce((s,t)=>s+(t.amount||t.amt||0),0);
    if(!dom||!mSpend)return null;const avg=mSpend/dom;const projected=Math.round(mSpend+avg*(dim-dom));
    const monthlyBudget=settings?.monthly_budget??15000;
    if(projected<=monthlyBudget)return {text:`On track to save ${sym}${monthlyBudget-projected} this month 🎯`,isGood:true};
    return {text:`At this rate, you'll overspend by ${sym}${projected-monthlyBudget} this month ⚠️`,isGood:false};
  },[txns,settings]);

  /* ── merged badges (meta + store) ── */
  const mergedBadges = useMemo(() => {
    const expenses = txns.filter(t=>t.type==='expense');
    const sweeps = txns.filter(t=>t.type==='eodSweep');
    const categories = new Set(expenses.map(t=>t.category||t.cat));
    const hasDeposit = txns.some(t=>t.type==='vaultDeposit');
    const monthlySpend = expenses.filter(t=>{const d=new Date(t.created_at||t.ts),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).reduce((sum,t)=>sum+(t.amount||t.amt||0),0);
    const prog = {
      b1:expenses.length?1:0,b2:Math.min(3,streak),b3:jars.length?1:0,b4:zeroDay?1:0,
      b5:Math.min(5,sweeps.length),b6:Math.min(7,streak),b7:Math.min(10,expenses.length),
      b8:Math.min(50,expenses.length),b9:Math.min(500,totalSaved),b10:Math.min(5000,totalSaved),
      b11:Math.min(4,categories.size),b12:Math.min(3,jars.length),
      b13:jars.some(j=>(j.current_balance||0)>=(j.target_amount||Infinity))?1:0,
      b14:Math.min(10,sweeps.length),b15:Math.min(30,streak),b16:Math.min(100,expenses.length),
      b17:hasDeposit?1:0,b18:settings?.monthly_budget>0&&expenses.length>0&&monthlySpend<=settings.monthly_budget?1:0,
    };
    return BADGES_META.map(m=>({...m,progress:Math.min(m.goal,prog[m.id]||0),earned:(prog[m.id]||0)>=m.goal}));
  },[txns,jars,streak,zeroDay,totalSaved,settings]);

  /* ── actions ── */
  const toast2 = msg => { setToast(msg); setTimeout(()=>setToast(null),2800); };
  useEffect(()=>{ if(error){ toast2(error); clearError(); } },[error]);
  const openSweep = () => { if(!jars.length){ toast2('Create a savings jar first'); return; } if(safe<=0){ toast2('Nothing left to sweep today'); return; } setModal('sweep'); };

  const lpTimer = useRef(null); const lpFired = useRef(false);
  const tileDown = item => { lpFired.current=false; lpTimer.current=setTimeout(()=>{ lpFired.current=true; setModal({type:'txn',initCat:item.category||item.cat,initAmt:String(item.amount||item.amt),initLbl:item.label}); },600); };
  const tileUp   = item => { clearTimeout(lpTimer.current); if(!lpFired.current) { const ok=handleAddTxn({amount:item.amount||item.amt,category:item.category||item.cat,label:item.label,type:'expense'}); if(ok){setTapped(item.id);setTimeout(()=>setTapped(null),400);} } };

  const checkMilestones = (jarId, oldBal, newBal, target) => {
    for(const ms of [25,50,75,100]){
      if(Math.floor((oldBal/target)*100)<ms && Math.floor((newBal/target)*100)>=ms){
        setConfetti({milestone:ms}); break;
      }
    }
  };

  const handleAddTxn = data => {
    if(data.type==='expense' && data.amount>safe){
      setModal({type:'limitReached',attemptedAmount:data.amount});
      return false;
    }
    addTxn(data);
    if(data.type==='income') toast2(`💵 ${sym}${data.amount} added to today's budget!`);
    else toast2(`✅ ${sym}${data.amount} logged to ${data.category}`);
    return true;
  };
  const commitSavings = async (kind, entries, reverseId, onSaved) => {
    if (savingsLock.current) return;
    savingsLock.current = true;
    setSaving(true);
    try {
      const result = await saveSavings(kind, entries, reverseId);
      for (const saved of result.jars) {
        const previous = jars.find(j => j.id === saved.id);
        if (previous && kind !== 'reverse') {
          checkMilestones(saved.id, previous.current_balance, Number(saved.current_balance), saved.target_amount);
        }
      }
      onSaved();
    } catch {
      toast2('Could not confirm the save. Refresh and check your jar before retrying.');
    } finally {
      setSaving(false);
      savingsLock.current = false;
    }
  };
  const handleDeposit = (jarId, amount) => {
    if (!Number.isFinite(amount) || amount < 0.01) return;
    commitSavings('vaultDeposit', [{jar_id:jarId, amount}], null, () => {
      setModal(null);
      toast2(f(amount,sym) + ' added to your jar.');
    });
  };
  const handleSweep = amounts => {
    const entries = Object.entries(amounts).filter(([,value]) => Number(value) > 0)
      .map(([jar_id,value]) => ({jar_id, amount:Number(value)}));
    const total = entries.reduce((sum,entry) => sum + Math.round(entry.amount * 100), 0) / 100;
    if (!entries.length || total > Math.round(safe * 100) / 100) return;
    commitSavings('eodSweep', entries, null, () => {
      setModal(null);
      toast2(f(total,sym) + ' saved across your jars. You can undo it today.');
    });
  };
  const handleReverseSweep = sweep => {
    if (!sweep.jar_id || !isToday(sweep.created_at || sweep.ts)) {
      toast2('Only today’s sweeps can be reversed.');
      return;
    }
    commitSavings('reverse', [], sweep.id, () => toast2(f(sweep.amount,sym) + ' returned to today’s budget.'));
  };
  const handleDeleteJar = jar => {
    if(!window.confirm(`Delete “${jar.name}”? Its saved balance (${sym}${jar.current_balance||0}) will be removed from this tracker. This cannot be undone.`))return;
    deleteJar(jar.id);toast2(`“${jar.name}” deleted.`);
  };
  const handleSaveQL = updated => {
    const next = updated.id
      ? quickLogs.map(q => q.id===updated.id ? {...q,...updated} : q)
      : [...quickLogs, {...updated, id:crypto.randomUUID()}];
    setQuickLogs(next); toast2('Quick log saved!'); setModal(null);
  };
  const handleDeleteQL = id => { setQuickLogs(quickLogs.filter(q=>q.id!==id)); setModal(null); toast2('Shortcut deleted'); };
  const handleCreateJar = jar => { addJar({...jar,id:crypto.randomUUID(),position:jars.length}); toast2('✨ New jar created!'); };
  const handleSaveLimitBoost = (newLimit, boost) => {
    updateSettings({daily_limit:newLimit});
    if(boost>0) addTxn({amount:boost,category:'Income',label:'Income boost',type:'income'});
    toast2('Daily limit updated!');
  };
  const handleSettingChange = (field, value) => { updateSettings({[field]:value}); toast2('Setting updated!'); };

  /* ── RENDER TABS ── */
  const pct = availableBudget>0?Math.round((safe/availableBudget)*100):0;
  const lpTimerRef = useRef(null);

  return <>
    <style>{CSS}</style>
    <div style={{background:T.bg,minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center'}}>
      <div className="app-shell" style={{'--app-bg':T.bg,'--app-accent':T.violet,'--ui-border':T.bdr,'--ui-radius-card':'16px','--ui-radius-control':'11px','--ui-control-height':'42px','--ui-text-xs':'11px','--ui-space-1':'4px','--ui-space-2':'8px','--ui-space-3':'12px','--ui-space-4':'16px','--ui-shadow-card':'0 8px 24px rgba(10,18,30,.035)',width:'100%',minHeight:'100dvh',position:'relative',background:T.bg}}>
        <DesktopNav tab={tab} setTab={setTab} T={T}/>
        <div className="app-content">

          {/* ── HOME ── */}
          {tab==='home'&&<div className="app-page" style={{background:T.bg,minHeight:'100vh'}}>
            <div className="home-dashboard-grid">
            <div className="home-hero home-financial-hero" style={{padding:'38px 22px 0',background:`radial-gradient(ellipse at 12% 0%,${T.violet}20,transparent 44%),radial-gradient(ellipse at 92% 12%,${T.mint}15,transparent 38%)`}}>
              {/* Time + dark mode */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <span style={{fontSize:18,fontWeight:800,background:`linear-gradient(135deg,${T.violet},${T.mint})`,WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}</span>
                  <button onClick={()=>setModal('timeline')} style={{background:T.slate,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:T.muted}}>📋 Timeline</button>
                </div>
                <button onClick={()=>setThemePreference(dark?'light':'dark')} style={{width:36,height:36,borderRadius:12,background:T.slate,border:`1px solid ${T.bdr}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,cursor:'pointer'}}>{dark?'☀️':'🌙'}</button>
              </div>
              {/* Greeting */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
                <div>
                  <div style={{fontSize:12,color:T.muted,fontWeight:500}}>{new Date().toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'})}</div>
                  <div style={{fontSize:20,fontWeight:800,color:T.text}}>👋 Hey, {settings?.name?.split(' ')[0]||'there'}!</div>
                </div>
                <div style={{display:'flex',gap:7,marginTop:4}}>
                  <div style={{background:T.amber+'1C',border:`1.5px solid ${T.amber}44`,borderRadius:20,padding:'5px 11px',fontSize:13,fontWeight:700,color:'#A36A00',display:'flex',alignItems:'center',gap:3}}>🔥{streak}</div>
                  <button onClick={openSweep} style={{background:T.mint+'1C',border:`1.5px solid ${T.mint}44`,borderRadius:20,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:'#007A5E'}}>💸 Sweep</button>
                </div>
              </div>
              {/* Gauge card */}
              <div style={{background:T.card,borderRadius:28,padding:'18px 16px 20px',boxShadow:'0 4px 28px rgba(108,92,231,.10)',border:`1px solid ${T.bdr}`,marginBottom:16}}>
                <div className="today-brief">
                  <div className="today-brief-top">
                    <div>
                      <p className="today-eyebrow">YOUR DAILY SPENDING PLAN</p>
                      <h1>Safe to spend today</h1>
                    </div>
                    <span className="today-percent">{pct}% left</span>
                  </div>
                  <div className="today-amount">{f(safe,sym)}</div>
                  <div className="today-meter" role="progressbar" aria-label="Daily budget remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,pct))}><span style={{width:Math.max(0,Math.min(100,pct))+'%'}}/></div>
                  <div className="today-details">
                    <span>{f(todaySpend,sym)} used</span>
                    <span>{f(availableBudget,sym)} available today</span>
                  </div>
                  <button className="today-action" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})}>
                    <span aria-hidden="true">＋</span> Log expense
                  </button>
                </div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'9px 12px',marginTop:2,marginBottom:8,borderRadius:13,background:rolloverBalance>0?T.mintA:rolloverBalance<0?T.amberA:T.slate,border:`1px solid ${rolloverBalance>0?T.mint+'30':rolloverBalance<0?T.amber+'30':T.bdr}`}}>
                  <span style={{fontSize:11,fontWeight:650,color:T.muted}}>{rolloverBalance>0?'Carried forward from previous days':rolloverBalance<0?'Previous-day overspend adjustment':'Previous-day balance'}</span>
                  <span style={{fontSize:12,fontWeight:850,color:rolloverBalance>0?T.mint:rolloverBalance<0?T.amber:T.muted,fontVariantNumeric:'tabular-nums'}}>{rolloverBalance>0?'+':rolloverBalance<0?'−':''}{f(Math.abs(rolloverBalance),sym)}</span>
                </div>
                {forecast&&<div style={{marginTop:12,padding:'8px 14px',background:forecast.isGood?T.mintA:T.amberA,borderRadius:14,border:`1px solid ${forecast.isGood?T.mint+'33':T.amber+'33'}`,fontSize:12,fontWeight:600,color:forecast.isGood?'#007A5E':'#A36A00'}}>📈 {forecast.text}</div>}
                <div style={{display:'flex',gap:10,marginTop:14}}>
                  <Pill label="Spent Today" value={f(todaySpend,sym)} color={T.coral} T={T}/>
                  <Pill label="Daily Limit ✏️" value={f(dailyLimit,sym)} color={T.violet} T={T} onClick={()=>setModal('editLimit')}/>
                  <Pill label="Remaining" value={`${pct}%`} color={T.mint} T={T}/>
                </div>
              </div>
            </div>
            {/* Quick Log */}
            <div className="home-quicklog" style={{padding:'24px 22px 22px',marginBottom:20,background:T.card,border:`1px solid ${T.bdr}`,borderRadius:24,boxShadow:'0 14px 40px rgba(24,35,28,.045)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div><div style={{fontSize:15,fontWeight:800,color:T.text}}>⚡ Quick Log</div><div style={{fontSize:10,color:T.muted,marginTop:1}}>Tap · Hold for custom amount</div></div>
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:T.violetA,border:`1px solid ${T.violet}33`,borderRadius:14,padding:'6px 12px',fontSize:11,fontWeight:700,color:T.violet,cursor:'pointer'}}>✏️ Edit All</button>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
                {quickLogs.map(item=>{const hit=tapped===item.id;return <div key={item.id} style={{position:'relative'}}>
                  <button className="quick-log-tile" onPointerDown={()=>tileDown(item)} onPointerUp={()=>tileUp(item)} onPointerLeave={()=>clearTimeout(lpTimer.current)} style={{width:'100%',background:hit?CAT[item.category||item.cat]?.a:T.card,border:`1.5px solid ${hit?CAT[item.category||item.cat]?.c+'88':T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,transform:hit?'scale(.9)':'scale(1)',transition:'all .15s cubic-bezier(.4,0,.2,1)'}}>
                    <span className="quick-log-icon" style={{fontSize:20,lineHeight:1.2}}>{item.emoji||item.e}</span>
                    <span style={{fontSize:11,fontWeight:700,color:T.text,lineHeight:1.2}}>{item.label}</span>
                    <span style={{fontSize:11,color:T.muted}}>{sym}{item.amount||item.amt}</span>
                  </button>
                  <button onClick={e=>{e.stopPropagation();setModal({type:'editQL',item});}} style={{position:'absolute',top:-5,right:-5,width:22,height:22,borderRadius:'50%',background:T.violet,border:'none',color:'#fff',fontSize:9,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(108,92,231,.5)',zIndex:2}}>✏️</button>
                </div>;})}
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:'none',border:`1.5px dashed ${T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.muted}}><span style={{fontSize:24}}>＋</span><span style={{fontSize:11,fontWeight:600}}>Add</span></button>
              </div>
            </div>
            {/* Recent */}
            <div className="home-recent" style={{padding:'22px 20px',borderRadius:24,background:T.card,border:`1px solid ${T.bdr}`}}>
              <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:4}}>🕐 Recent</div>
              <div style={{fontSize:10,color:T.muted,marginBottom:12}}>Tap a row to reveal delete</div>
              {txnGroups.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13}}><div style={{fontSize:30,marginBottom:6}}>🧾</div>No spends yet — tap a Quick Log tile or ＋ to log your first one</div>}
              {txnGroups.map(([grp,items])=><div key={grp} style={{marginBottom:18}}>
                <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:2,marginBottom:8}}>{grp.toUpperCase()}</div>
                {items.map(t=><TxnRow key={t.id} t={t} onDelete={async id=>{if(await deleteTxn(id))toast2('Transaction deleted');}} sym={sym} T={T}/>)}
              </div>)}
            </div>
            </div>
          </div>}

          {/* ── JARS ── */}
          {tab==='jars'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <div><div className="savings-page-kicker">YOUR GOALS, MADE TANGIBLE</div><div style={{fontSize:26,fontWeight:850,color:T.text,letterSpacing:'-1px'}}>Savings <span style={{color:T.violet}}>Jars</span></div><div style={{fontSize:13,color:T.muted,marginTop:5}}>{f(totalSaved,sym)} saved <span style={{opacity:.55}}>·</span> {f(totalTarget,sym)} target</div></div>
              {safe>0&&<button onClick={openSweep} style={{background:`linear-gradient(135deg,${T.mint},#00C98E)`,border:'none',borderRadius:20,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#003D2E',cursor:'pointer'}}>💸 {f(safe,sym)}</button>}
            </div>
            {txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).length>0&&<div style={{background:T.card,borderRadius:20,padding:14,marginBottom:14,border:`1px solid ${T.mint}44`}}><div style={{fontSize:13,fontWeight:800,color:T.text,marginBottom:8}}>↩️ Today’s sweeps · reversible until midnight</div>{txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).map(t=><div key={t.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:`1px solid ${T.bdr}`}}><div style={{flex:1,fontSize:12,color:T.muted}}>{t.label} · {sym}{t.amount}</div><button disabled={saving} onClick={()=>handleReverseSweep(t)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:12,padding:'6px 10px',fontSize:11,fontWeight:700,color:T.coral,cursor:'pointer'}}>Undo sweep</button></div>)}</div>}
            <div style={{background:T.card,borderRadius:22,padding:'16px 18px',marginBottom:18,border:`1px solid ${T.bdr}`}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:10,alignItems:'center'}}><span style={{fontSize:13,fontWeight:600,color:T.muted}}>Overall progress</span><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{Math.round(vaultPct)}%</span></div>
              <div style={{height:10,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${vaultPct}%`,background:`linear-gradient(90deg,${T.violet},#9B8FFB)`,borderRadius:8,transition:'width 1s'}}/></div>
            </div>
            {jars.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13,marginBottom:14}}><div style={{fontSize:30,marginBottom:6}}>🏦</div>No jars yet — create your first savings goal below</div>}
            {jars.map(j=>{const bal=j.current_balance||0;const tgt=j.target_amount||1;const pct2=Math.min(100,Math.round((bal/tgt)*100));const done=pct2>=100;const daysLeft=Math.max(0,Math.ceil((new Date(j.target_date)-new Date())/864e5));const dailyNeed=daysLeft>0?Math.ceil((tgt-bal)/daysLeft):0;
              return <div key={j.id} className="signature-jar-card" style={{background:T.card,borderRadius:26,padding:22,marginBottom:16,border:`1px solid ${done?j.color+'77':T.bdr}`,boxShadow:done?`0 12px 34px ${j.color}20`:'0 12px 34px rgba(20,24,38,.045)'}}>
                {done&&<div style={{background:j.color+'14',border:`1px solid ${j.color}33`,borderRadius:14,padding:'7px 14px',marginBottom:12,fontSize:13,fontWeight:700,color:j.color}}>🎉 Goal Reached! Congratulations!</div>}
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
                  <div className="signature-jar-icon" style={{width:58,height:58,borderRadius:20,background:`linear-gradient(145deg,${j.color}2B,${j.color}0C)`,border:`1px solid ${j.color}55`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:29,boxShadow:`inset 0 1px rgba(255,255,255,.16),0 8px 22px ${j.color}16`}}>{j.icon}</div>
                  <div style={{flex:1}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{j.name}</div><div style={{fontSize:12,color:T.muted}}>{done?'🏆 Target reached!':daysLeft>0?`🗓 ${daysLeft} days left`:'⚠️ Past target'}</div></div>
                  <div style={{background:done?j.color:j.color+'18',border:`1px solid ${j.color}3A`,borderRadius:14,padding:'5px 12px',fontSize:16,fontWeight:900,color:done?'#fff':j.color}}>{pct2}%</div>
                </div>
                <div style={{height:14,background:T.slate,borderRadius:10,overflow:'hidden',marginBottom:10}}>
                  <div style={{height:'100%',width:`${pct2}%`,background:`linear-gradient(90deg,${j.color}88,${j.color})`,borderRadius:10,position:'relative',overflow:'hidden',transition:'width 1.2s cubic-bezier(.4,0,.2,1)'}}>
                    <div style={{position:'absolute',inset:0,background:'linear-gradient(90deg,transparent 35%,rgba(255,255,255,.42) 52%,transparent 68%)',backgroundSize:'200% 100%',animation:'shimmer 2.6s infinite linear'}}/>
                  </div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
                  <div><div style={{fontSize:17,fontWeight:800,color:j.color}}>{f(bal,sym)}</div><div style={{fontSize:11,color:T.muted}}>saved</div></div>
                  <div style={{textAlign:'right'}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{f(tgt,sym)}</div><div style={{fontSize:11,color:T.muted}}>goal</div></div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>{!done&&daysLeft>0&&dailyNeed>0&&<span style={{background:T.violetA,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'4px 10px',fontSize:11,fontWeight:600,color:T.violet}}>{sym}{dailyNeed}/day</span>}</div>
                  <div style={{display:'flex',gap:8}}>{!done&&<button onClick={()=>setModal({type:'deposit',jar:j})} style={{background:`linear-gradient(135deg,${j.color},${j.color}CC)`,border:'none',borderRadius:16,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#fff',cursor:'pointer'}}>＋ Add</button>}<button onClick={()=>handleDeleteJar(j)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:16,padding:'9px 12px',fontSize:12,fontWeight:700,color:T.coral,cursor:'pointer'}}>🗑 Delete</button></div>
                </div>
              </div>;})}
            <button onClick={()=>setModal('createJar')} style={{width:'100%',padding:'16px',background:'none',border:`2px dashed ${T.bdr}`,borderRadius:24,fontSize:14,fontWeight:600,color:T.muted,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>✨ Create New Jar</button>
          </div>}

          {/* ── ANALYTICS ── */}
          {tab==='analytics'&&<div className="app-page analytics-page" style={{padding:'42px 24px 32px',background:T.bg,minHeight:'100vh',maxWidth:1180,margin:'0 auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:22}}>
              <div><div style={{fontSize:10,fontWeight:850,letterSpacing:2.4,color:T.violet,marginBottom:8}}>YOUR MONEY, IN FOCUS</div><div style={{fontSize:30,fontWeight:900,color:T.text,letterSpacing:'-1.2px',lineHeight:1.1}}>Spending insights</div><div style={{fontSize:13,color:T.muted,marginTop:8}}>Understand your habits. Make every rupee count.</div></div>
              <div style={{padding:'12px 16px',borderRadius:16,background:T.card,border:`1px solid ${T.bdr}`,minWidth:150}}><div style={{fontSize:10,fontWeight:800,letterSpacing:1.2,color:T.muted}}>SELECTED PERIOD</div><div style={{fontSize:20,fontWeight:900,color:T.text,marginTop:4}}>{aRange} days</div></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginBottom:20}}>
              <div style={{padding:'18px 20px',borderRadius:22,background:`linear-gradient(135deg,${T.violet}18,${T.card})`,border:`1px solid ${T.violet}35`,position:'relative',overflow:'hidden'}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>TOTAL SPENDING</div><div style={{fontSize:27,fontWeight:900,letterSpacing:'-.8px',color:T.text,marginTop:8}}>{f(analyticsTotal,sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Across the selected period</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>CATEGORIES USED</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{catTotals.length}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Where your money went</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>DAILY AVERAGE</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{f(analyticsTotal/Math.max(1,aRange),sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Average per calendar day</div></div>
            </div>
            <div style={{fontSize:12,color:T.muted,marginBottom:10}}>Choose a time window · figures update with your transactions</div><div style={{display:'flex',gap:7,marginBottom:18}}>{[7,30,90].map(days=><button key={days} type="button" aria-pressed={aRange===days} onClick={()=>setARange(days)} style={{flex:1,minHeight:42,padding:'9px 8px',borderRadius:12,border:`1px solid ${aRange===days?T.violet:T.bdr}`,background:aRange===days?T.violetA:T.card,color:aRange===days?T.violet:T.muted,fontSize:12,fontWeight:800,cursor:'pointer',transition:'background .18s,border-color .18s,color .18s'}}>{days} days</button>)}</div>
            <div style={{display:'flex',background:T.slate,borderRadius:18,padding:4,marginBottom:20}}>
              {[{id:'bar',l:'📊 Bar'},{id:'donut',l:'🍩 Donut'},{id:'funnel',l:'🔻 Funnel'}].map(v=><button key={v.id} aria-pressed={aView===v.id} onClick={()=>setAView(v.id)} style={{flex:1,padding:'9px 4px',border:'none',borderRadius:14,background:aView===v.id?T.card:'none',fontSize:12,fontWeight:700,color:aView===v.id?T.violet:T.muted,cursor:'pointer',transition:'all .25s',boxShadow:aView===v.id?'0 2px 8px rgba(108,92,231,.12)':'none'}}>{v.l}</button>)}
            </div>
            <div style={{background:T.card,borderRadius:26,padding:'22px 18px',marginBottom:22,border:`1px solid ${T.bdr}`,boxShadow:'0 14px 38px rgba(12,18,32,.045)'}}>
              {aView==='bar'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Daily spending — last {aRange} days</div>
                {analyticsTotal===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No expense records in this period yet. Add an expense and the chart will update automatically.</div>:<ResponsiveContainer width="100%" height={220}><BarChart data={barData} barSize={aRange===7?28:12} margin={{top:4,right:12,bottom:0,left:0}}>
                  <XAxis dataKey="name" tick={{fontSize:10,fill:T.muted}} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fontSize:9,fill:T.muted}} axisLine={false} tickLine={false} tickFormatter={v=>`${sym}${v}`} width={42}/>
                  <Tooltip formatter={v=>[f(v,sym),'Spent']} contentStyle={{borderRadius:14,border:`1px solid ${T.bdr}`,fontSize:12,background:T.card,color:T.text}}/>
                  <Bar dataKey="spend" radius={[8,8,0,0]}>{barData.map((e,i)=><Cell key={i} fill={e.isToday?T.violet:T.violet+'77'}/>)}</Bar>
                </BarChart></ResponsiveContainer>}</>}
              {aView==='donut'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Spending by category</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending yet. Your breakdown will appear here.</div>:<ResponsiveContainer width="100%" height={220}><PieChart><Pie data={catTotals} cx="50%" cy="50%" innerRadius={55} outerRadius={82} dataKey="value" paddingAngle={3}>{catTotals.map((_,i)=><Cell key={i} fill={C6[i%C6.length]}/>)}</Pie><Tooltip content={<PremiumChartTooltip sym={sym}/>} cursor={false} wrapperStyle={{zIndex:40,outline:'none'}}/></PieChart></ResponsiveContainer>}
                <div style={{display:'flex',flexWrap:'wrap',gap:8,padding:'0 8px'}}>{catTotals.map((c,i)=><div key={c.name} style={{display:'flex',alignItems:'center',gap:4}}><div style={{width:8,height:8,borderRadius:'50%',background:C6[i%C6.length]}}/><span style={{fontSize:11,color:T.muted}}>{c.name}</span></div>)}</div></>}
              {aView==='funnel'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:14,paddingLeft:8}}>Spending pyramid</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending to display yet.</div>:catTotals.map((cat,i)=>{const tot=catTotals.reduce((s,c)=>s+c.value,0);const w=Math.max(15,(cat.value/(catTotals[0]?.value||1))*100);const col=C6[i%C6.length];
                  return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:56,fontSize:11,fontWeight:600,color:T.muted,textAlign:'right',flexShrink:0}}>{CAT[cat.name]?.e} {cat.name}</div>
                    <div style={{flex:1,height:28,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${w}%`,background:`linear-gradient(90deg,${col}66,${col})`,borderRadius:8,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:8,transition:'width .8s cubic-bezier(.4,0,.2,1)'}}><span style={{fontSize:10,fontWeight:700,color:'#fff'}}>{f(cat.value,sym)}</span></div></div>
                    <div style={{width:32,fontSize:11,fontWeight:800,color:col,flexShrink:0,textAlign:'right'}}>{Math.round((cat.value/tot)*100)}%</div>
                  </div>;})}
              </>}
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:14}}><div><div style={{fontSize:10,fontWeight:850,letterSpacing:1.8,color:T.violet,marginBottom:5}}>SPENDING BREAKDOWN</div><div style={{fontSize:18,fontWeight:850,color:T.text,letterSpacing:'-.4px'}}>Top categories</div></div><div style={{fontSize:11,color:T.muted}}>{catTotals.length} categories</div></div>
            {catTotals.slice(0,5).map(cat=>{const cfg=CAT[cat.name]||CAT.Other;const tot=catTotals.reduce((s,c)=>s+c.value,0);return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',marginBottom:8,background:T.card,borderRadius:20,border:`1px solid ${T.bdr}`}}>
              <div style={{width:40,height:40,borderRadius:13,background:cfg.a,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18}}>{cfg.e}</div>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:T.text}}>{cat.name}</div><div style={{height:4,background:T.slate,borderRadius:4,marginTop:5}}><div style={{height:'100%',width:`${Math.round((cat.value/catTotals[0].value)*100)}%`,background:cfg.c,borderRadius:4}}/></div></div>
              <div style={{textAlign:'right'}}><div style={{fontSize:14,fontWeight:800,color:T.text}}>{f(cat.value,sym)}</div><div style={{fontSize:11,color:T.muted}}>{Math.round((cat.value/tot)*100)}%</div></div>
            </div>;})}
          </div>}

          {/* ── PROFILE ── */}
          {tab==='profile'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{borderRadius:30,padding:'30px 26px',marginBottom:18,color:'#fff',textAlign:'center',position:'relative'}}>
              <button onClick={()=>setModal('editProfile')} style={{position:'absolute',top:16,right:16,background:'rgba(255,255,255,.2)',border:'1px solid rgba(255,255,255,.3)',borderRadius:12,padding:'6px 12px',color:'#fff',fontSize:12,fontWeight:700,cursor:'pointer'}}>✏️ Edit</button>
              {userAvatar
                ? <img src={userAvatar} alt="avatar" style={{width:76,height:76,borderRadius:'50%',border:'3px solid rgba(255,255,255,.3)',margin:'0 auto 12px',display:'block'}}/>
                : <div style={{width:76,height:76,borderRadius:'50%',background:'rgba(255,255,255,.18)',border:'3px solid rgba(255,255,255,.3)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:38,margin:'0 auto 12px'}}>🎓</div>}
              <div style={{fontSize:22,fontWeight:900}}>{settings?.name||userEmail?.split('@')[0]||'Your profile'}</div>
              <div style={{fontSize:13,opacity:.82,marginTop:3}}>{settings?.course} {settings?.branch?`· ${settings.branch}`:''}</div>
              <div style={{display:'inline-block',background:'rgba(255,255,255,.18)',borderRadius:22,padding:'6px 18px',marginTop:14,fontSize:13,fontWeight:700}}>Level {Math.min(15,Math.floor(totalSaved/1000)+1)} Campus Saver ✨</div>
              <div style={{marginTop:12}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:11,opacity:.75,marginBottom:6}}><span>{totalSaved%1000} XP</span><span>1,000 → Level {Math.min(15,Math.floor(totalSaved/1000)+2)}</span></div>
                <div style={{height:7,background:'rgba(255,255,255,.18)',borderRadius:4}}><div style={{height:'100%',width:`${((totalSaved%1000)/1000)*100}%`,background:'rgba(255,255,255,.85)',borderRadius:4,transition:'width 1s'}}/></div>
              </div>
            </div>
            <div className="profile-stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:10,marginBottom:22}}>
              <StatCard emoji="🔥" label="Day Streak" value={streak} color={T.amber} T={T}/>
              <StatCard emoji="💰" label="Total Saved" value={f(totalSaved,sym)} color={T.mint} T={T}/>
              <StatCard emoji="🏆" label="Badges" value={`${mergedBadges.filter(b=>b.earned).length}/${mergedBadges.length}`} color={T.violet} T={T}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>🏅 Achievements</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:20}}>
              {(showAllBadges?mergedBadges:mergedBadges.slice(0,3)).map(b=><button key={b.id} onClick={()=>setModal({type:'badge',badge:{badge_id:b.id,progress:b.progress,earned_at:b.earned?new Date().toISOString():null}})} style={{background:b.earned?T.card:T.slate,borderRadius:20,padding:'14px 8px',textAlign:'center',border:`1.5px solid ${b.earned?T.violet+'2A':T.bdr}`,opacity:b.earned?1:.58,boxShadow:b.earned?`0 3px 14px ${T.violet}12`:'none',cursor:'pointer',position:'relative'}}>
                <div style={{fontSize:28,marginBottom:5,filter:b.earned?'none':'grayscale(.6)'}}>{b.e}</div>
                <div style={{fontSize:10,fontWeight:700,color:b.earned?T.text:T.muted,lineHeight:1.3,marginBottom:b.earned?0:6}}>{b.name}</div>
                {!b.earned&&<div style={{height:4,background:T.bdr,borderRadius:4,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.round((b.progress/(b.goal||1))*100)}%`,background:T.violet,borderRadius:4}}/></div>}
                {b.earned&&<div style={{position:'absolute',top:6,right:6,width:16,height:16,borderRadius:'50%',background:T.mint,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,color:'#003D2E',fontWeight:800}}>✓</div>}
              </button>)}
            </div>
            {mergedBadges.length>3&&<button onClick={()=>setShowAllBadges(v=>!v)} style={{width:'100%',marginTop:-8,marginBottom:20,padding:'11px 14px',borderRadius:14,border:`1px solid ${T.violet}44`,background:T.violetA,color:T.violet,fontSize:13,fontWeight:800,cursor:'pointer'}}>{showAllBadges?'Show less':`View all ${mergedBadges.length} achievements ↓`}</button>}
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>⚙️ Preferences</div>
            <div style={{background:T.card,borderRadius:18,padding:16,marginBottom:10,border:`1px solid ${T.bdr}`}}><div style={{fontSize:11,fontWeight:800,color:T.muted,marginBottom:10}}>APPEARANCE</div><div style={{display:'flex',gap:7}}>{[{id:'light',label:'☀️ Light'},{id:'dark',label:'🌙 Dark'},{id:'system',label:'🖥 System'}].map(opt=><button key={opt.id} onClick={()=>setThemePreference(opt.id)} style={{flex:1,padding:'10px 5px',background:themePreference===opt.id?T.violet:T.slate,color:themePreference===opt.id?'#fff':T.muted,border:`1.5px solid ${themePreference===opt.id?T.violet:T.bdr}`,borderRadius:13,fontSize:11,fontWeight:700,cursor:'pointer'}}>{opt.label}</button>)}</div><div style={{fontSize:11,color:T.muted,marginTop:8}}>System follows your device appearance setting.</div></div>
            <SettingRow label="Daily Budget Limit" field="daily_limit" type="number" value={dailyLimit} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Monthly Budget" field="monthly_budget" type="number" value={settings?.monthly_budget??15000} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow field="currency" type="currency" value={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Notifications" field="notifications" type="toggle" value={settings?.notifications??true} T={T} onChange={handleSettingChange}/>
            {/* Sign out */}
            <button onClick={onSignOut} style={{width:'100%',marginTop:20,padding:'14px',background:'none',border:`1.5px solid ${T.coral}44`,borderRadius:18,fontSize:14,fontWeight:700,color:T.coral,cursor:'pointer'}}>Sign Out</button>
            <div style={{fontSize:11,color:T.muted,textAlign:'center',marginTop:10}}>{userEmail}</div>
          </div>}

        </div>

        {/* FAB */}
        <button className="app-fab" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})} style={{position:'fixed',bottom:78,right:'max(16px, calc((100vw - 430px)/2 + 16px))',width:50,height:50,borderRadius:'50%',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',color:'#fff',fontSize:23,cursor:'pointer',boxShadow:`0 6px 24px ${T.violet}66`,zIndex:90,display:'flex',alignItems:'center',justifyContent:'center'}}>＋</button>
        <BottomNav tab={tab} setTab={setTab} T={T}/>

        {/* ── MODALS ── */}
        {modal?.type==='limitReached'&&<COverlay onClose={()=>setModal(null)}><div style={{background:T.card,width:'100%',maxWidth:380,borderRadius:28,padding:24,animation:'popIn .3s ease'}} onClick={e=>e.stopPropagation()}><div style={{fontSize:38,textAlign:'center',marginBottom:8}}>🪙</div><div style={{fontSize:19,fontWeight:900,color:T.text,textAlign:'center',marginBottom:8}}>Daily limit reached</div><div style={{fontSize:13,color:T.muted,textAlign:'center',lineHeight:1.6,marginBottom:16}}>You have used all your available money for today. Add money to your daily budget before recording another expense.</div><div style={{background:T.inBg,borderRadius:14,padding:12,marginBottom:16,textAlign:'center'}}><div style={{fontSize:10,color:T.muted,fontWeight:700}}>AVAILABLE TODAY</div><div style={{fontSize:22,fontWeight:900,color:T.coral}}>{sym}{Math.round(safe*100)/100}</div></div><button onClick={()=>setModal({type:'txn',initCat:'Income',initLbl:'Money added'})} style={{width:'100%',padding:14,background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:16,fontSize:14,fontWeight:800,color:'#fff',cursor:'pointer',marginBottom:8}}>＋ Add money first</button><button onClick={()=>setModal(null)} style={{width:'100%',padding:11,background:'none',border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:13,color:T.muted,cursor:'pointer'}}>Cancel</button></div></COverlay>}
        {modal?.type==='txn'&&<TxnModal onClose={()=>setModal(null)} onAdd={handleAddTxn} T={T} sym={sym} initCat={modal.initCat} initAmt={modal.initAmt} initLbl={modal.initLbl}/>} 
        {modal==='sweep'&&<SweepModal safe={safe} jars={jars} onSweep={handleSweep} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal?.type==='deposit'&&<DepositModal jar={modal.jar} onDeposit={handleDeposit} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal==='createJar'&&<CreateJarModal onClose={()=>setModal(null)} onCreate={handleCreateJar} T={T}/>}
        {modal?.type==='editQL'&&<QLEditModal item={modal.item} onSave={handleSaveQL} onDelete={handleDeleteQL} onClose={()=>setModal(null)} T={T}/>}
        {modal?.type==='badge'&&<BadgeModal badge={modal.badge} meta={BADGES_META.find(m=>m.id===modal.badge.badge_id)} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editProfile'&&<ProfileEditModal settings={settings} onSave={p=>{updateSettings(p);toast2('Profile saved!');}} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editLimit'&&<LimitModal current={dailyLimit} onSave={(lim,boost)=>{handleSaveLimitBoost(lim,boost);setModal(null);}} onClose={()=>setModal(null)} T={T} sym={sym}/>}
        {modal==='timeline'&&<div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'flex-end'}} onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)',margin:'0 auto'}}>
            <MHead title="Today's Timeline" onClose={()=>setModal(null)} T={T}/>
            <div style={{padding:'0 20px 36px',maxHeight:'60vh',overflowY:'auto'}}>
              {txns.filter(t=>isToday(t.created_at||t.ts)).sort((a,b)=>new Date(a.created_at||a.ts)-new Date(b.created_at||b.ts)).map((t,i,arr)=>{const cfg=CAT[t.category||t.cat]||CAT.Other;return <div key={t.id} style={{display:'flex',gap:12,position:'relative',marginBottom:i===arr.length-1?0:16}}>
                {i<arr.length-1&&<div style={{position:'absolute',left:19,top:42,bottom:-16,width:2,background:T.bdr}}/>}
                <div style={{width:40,height:40,borderRadius:13,background:cfg.a,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,zIndex:1}}>{cfg.e}</div>
                <div style={{flex:1}}><div style={{display:'flex',justifyContent:'space-between'}}><span style={{fontSize:14,fontWeight:600,color:T.text}}>{t.label}</span><span style={{fontSize:14,fontWeight:800,color:t.type==='expense'?T.coral:T.mint}}>{t.type==='expense'?'-':'+'}{sym}{t.amount||t.amt}</span></div><div style={{fontSize:11,color:T.muted}}>{t.category||t.cat} · {hm(t.created_at||t.ts)}</div></div>
              </div>;})}
            </div>
          </div>
        </div>}

        {!settings?.onboarded&&<Onboarding settings={settings} onDone={p=>updateSettings(p)} T={T}/>}
        {confetti&&<Confetti milestone={confetti.milestone} onDone={()=>setConfetti(null)}/>}
        {toast&&<Toast msg={toast} T={T} onDone={()=>setToast(null)}/>}
      </div>
    </div>
  </>;
}
},{label:'JPY ¥',sym:'¥'},
  {label:'SAR',sym:'SAR '},{label:'BDT ৳',sym:'৳'},
  {label:'NPR रू',sym:'रू'},
];

function CurrencyPicker({value,T,onSelect}){
  const selected=PROFILE_CURRENCIES.find(c=>c.sym===value);
  const currencyButton=c=>{
    const active=c.sym===value;
    return <button key={c.sym} type="button" aria-pressed={active} onClick={()=>onSelect(c.sym)}
      style={{minHeight:44,padding:'8px 6px',background:active?T.violetA:T.slate,color:active?T.violet:T.text,border:`1.5px solid ${active?T.violet:T.bdr}`,borderRadius:12,fontSize:12,fontWeight:750,cursor:'pointer'}}>
      {c.label}
    </button>;
  };
  return <div style={{padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${T.bdr}`}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:10}}>
      <span style={{fontSize:11,fontWeight:800,color:T.text}}>CURRENCY</span>
      <span style={{fontSize:11,color:T.text}}>Selected: {selected?.label.split(' ')[0] ?? value}</span>
    </div>
    <div role="group" aria-label="Common currencies" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:7}}>
      {PROFILE_CURRENCIES.slice(0,3).map(currencyButton)}
    </div>
    <details style={{marginTop:7}}>
      <summary style={{minHeight:44,alignContent:'center',padding:'0 3px',cursor:'pointer',fontSize:13,fontWeight:750,color:T.text}}> More currencies</summary>
      <div role="group" aria-label="Additional currencies" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(66px,1fr))',gap:7}}>
        {PROFILE_CURRENCIES.slice(3).map(currencyButton)}
      </div>
    </details>
    <p style={{fontSize:11,color:T.text,marginTop:5}}>Changes the displayed currency; amounts are not converted.</p>
  </div>;
}

/* ── SETTING ROW ────────────────────────────────────────────── */
function SettingRow({label,value,prefix='',field,type,T,onChange}){
  const [editing,setEditing]=useState(false);const [val,setVal]=useState(String(value));
  if(type==='currency')return <CurrencyPicker value={value} T={T} onSelect={sym=>onChange(field,sym)}/>;
  if(type==='toggle')return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${T.bdr}`}}>
    <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
    <button onClick={()=>onChange(field,!value)} style={{width:48,height:26,borderRadius:13,border:'none',cursor:'pointer',background:value?T.mint:'#CCC',position:'relative',transition:'background .3s'}}><div style={{position:'absolute',top:3,left:value?22:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .3s'}}/></button>
  </div>;
  return <div style={{padding:'14px 16px',background:T.card,borderRadius:18,marginBottom:8,border:`1px solid ${editing?T.violet:T.bdr}`,transition:'border .2s'}}>
    {editing?<div style={{display:'flex',gap:8,alignItems:'center'}}><div style={{flex:1}}><div style={{fontSize:10,fontWeight:700,color:T.violet,marginBottom:4}}>{label?.toUpperCase()}</div><input type={type||'text'} value={val} onChange={e=>setVal(e.target.value)} autoFocus style={{width:'100%',padding:'8px 0',background:'none',border:'none',fontSize:18,fontWeight:800,color:T.violet,outline:'none'}}/></div>
      <button onClick={()=>{const n=type==='number'?parseFloat(val):val;if(n)onChange(field,n);setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.mintA,border:`1px solid ${T.mint}33`,color:'#007A5E',fontSize:18,cursor:'pointer'}}>✓</button>
      <button onClick={()=>{setVal(String(value));setEditing(false);}} style={{width:36,height:36,borderRadius:12,background:T.coralA,border:`1px solid ${T.coral}33`,color:T.coral,fontSize:18,cursor:'pointer'}}>✕</button>
    </div>:<div onClick={()=>setEditing(true)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',cursor:'pointer'}}>
      <span style={{fontSize:14,color:T.text,fontWeight:500}}>{label}</span>
      <div style={{display:'flex',alignItems:'center',gap:6}}><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{prefix}{value}</span><span style={{fontSize:11,color:T.muted}}>✏️</span></div>
    </div>}
  </div>;
}

/* ── FIRST-RUN WELCOME (shown once per new account) ─────────── */
function Onboarding({settings,onDone,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const [limit,setLimit]=useState(String(settings?.daily_limit||500));
  const [monthly,setMonthly]=useState(String(settings?.monthly_budget||15000));
  const [currency,setCurrency]=useState(settings?.currency||'₹');
  const ok=name.trim()&&parseFloat(limit)>0&&parseFloat(monthly)>0;
  const box={width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'};
  const lbl={fontSize:10,fontWeight:700,color:T.muted,marginBottom:5};
  return <div style={{position:'fixed',inset:0,zIndex:300,background:T.bg,overflowY:'auto'}}>
    <div style={{maxWidth:430,margin:'0 auto',padding:'48px 20px 40px'}}>
      <div style={{fontSize:44,marginBottom:8}}>👋</div>
      <div style={{fontSize:24,fontWeight:900,color:T.text}}>Welcome! Let's set you up</div>
      <div style={{fontSize:14,color:T.muted,margin:'6px 0 22px'}}>Your account starts fresh — only you can see this data.</div>
      <div style={{display:'flex',flexDirection:'column',gap:14}}>
        <div><div style={lbl}>YOUR NAME</div><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={box}/></div>
        <div style={{display:'flex',gap:10}}>
          <div style={{flex:1}}><div style={lbl}>COURSE</div><input value={course} onChange={e=>setCourse(e.target.value)} placeholder="BTech" style={box}/></div>
          <div style={{flex:1}}><div style={lbl}>BRANCH</div><input value={branch} onChange={e=>setBranch(e.target.value)} placeholder="Data Science" style={box}/></div>
        </div>
        <div><div style={lbl}>CURRENCY</div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{CURRENCIES.map(c=><button key={c.sym} onClick={()=>setCurrency(c.sym)} style={{padding:'8px 14px',background:currency===c.sym?T.violet:T.slate,color:currency===c.sym?'#fff':T.muted,border:`1.5px solid ${currency===c.sym?T.violet:T.bdr}`,borderRadius:14,fontSize:13,fontWeight:700,cursor:'pointer'}}>{c.label}</button>)}</div></div>
        <div><div style={lbl}>DAILY SPENDING LIMIT</div><input type="number" value={limit} onChange={e=>setLimit(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <div><div style={lbl}>MONTHLY BUDGET</div><input type="number" value={monthly} onChange={e=>setMonthly(e.target.value)} style={{...box,fontSize:20,fontWeight:800,color:T.violet}}/></div>
        <button disabled={!ok} onClick={()=>onDone({name:name.trim(),course:course.trim(),branch:branch.trim(),currency,daily_limit:parseFloat(limit),monthly_budget:parseFloat(monthly),onboarded:true})} style={{marginTop:6,padding:'16px',background:ok?`linear-gradient(135deg,${T.violet},#9B8FFB)`:'#ccc',border:'none',borderRadius:20,fontSize:16,fontWeight:700,color:ok?'#fff':'#999',cursor:ok?'pointer':'not-allowed'}}>Start saving 🚀</button>
      </div>
    </div>
  </div>;
}

/* ── MODAL: PROFILE EDIT ────────────────────────────────────── */
function ProfileEditModal({settings,onSave,onClose,T}){
  const [name,setName]=useState(settings?.name||'');
  const [course,setCourse]=useState(settings?.course||'');
  const [branch,setBranch]=useState(settings?.branch||'');
  const fields=[{lbl:'FULL NAME',v:name,set:setName,ph:'Your name'},{lbl:'COURSE',v:course,set:setCourse,ph:'e.g. BTech, BSc'},{lbl:'BRANCH / MAJOR',v:branch,set:setBranch,ph:'e.g. Data Science, CS'}];
  return <BSOverlay onClose={onClose}><div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',padding:'0 0 36px',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)'}}>
    <MHead title="Edit Profile" onClose={onClose} T={T}/>
    <div style={{padding:'0 20px',display:'flex',flexDirection:'column',gap:14}}>
      {fields.map(r=><div key={r.lbl}><div style={{fontSize:10,fontWeight:700,color:T.muted,marginBottom:5}}>{r.lbl}</div>
        <input placeholder={r.ph} value={r.v} onChange={e=>r.set(e.target.value)} style={{width:'100%',padding:'13px 14px',background:T.inBg,border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:15,outline:'none',color:T.text,boxSizing:'border-box'}}/></div>)}
      <button onClick={()=>{onSave({name:name.trim(),course:course.trim(),branch:branch.trim()});onClose();}} style={{padding:'15px',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:18,fontSize:15,fontWeight:700,color:'#fff',cursor:'pointer'}}>Save Profile</button>
    </div>
  </div></BSOverlay>;
}

function PremiumChartTooltip({ active, payload, sym }) {
  if (!active || !payload?.length) return null;
  const point = payload[0];
  return <div style={{minWidth:116,padding:'11px 14px',borderRadius:13,background:'#10131A',border:'1px solid rgba(255,255,255,.16)',boxShadow:'0 12px 32px rgba(0,0,0,.42)',color:'#F7F7FB',pointerEvents:'none'}}>
    <div style={{fontSize:11,fontWeight:700,color:'#C8C3D8',marginBottom:5}}>{point.name || point.payload?.name || 'Category'}</div>
    <div style={{fontSize:15,fontWeight:850,color:'#FFFFFF',fontVariantNumeric:'tabular-nums'}}>{f(point.value,sym)}</div>
  </div>;
}

/* ══════════════════════════════════════════════════════════════
   MAIN APP COMPONENT
══════════════════════════════════════════════════════════════ */
export default function MainApp({ onSignOut, userEmail, userAvatar, accountCreatedAt }) {
  /* ── store ── */
  const { txns, jars, quickLogs, settings,
          addTxn, deleteTxn, addJar, deleteJar, saveSavings,
          setQuickLogs, updateSettings, error, clearError } = useStore();

  /* ── local UI state ── */
  const [themePreference, setThemePreference] = useState(() => localStorage.getItem('sst-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const dark = themePreference === 'dark' || (themePreference === 'system' && systemDark);
  const [tab,     setTab    ] = useState('home');
  const [modal,   setModal  ] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingsLock = useRef(false);
  const [aView,   setAView  ] = useState('bar');
  const [aRange, setARange] = useState(7);
  const [tapped,  setTapped ] = useState(null);
  const [confetti,setConfetti]= useState(null);
  const [toast,   setToast  ] = useState(null);
  const [showAllBadges, setShowAllBadges] = useState(false);
  const [localDayKey, setLocalDayKey] = useState(() => dateKey(new Date()));

  // Refresh the budget boundary at local midnight, and when a sleeping tab wakes.
  useEffect(() => {
    const refreshDay = () => setLocalDayKey(dateKey(new Date()));
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(refreshDay, Math.max(250, nextMidnight.getTime() - now.getTime() + 250));
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [localDayKey]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = e => setSystemDark(e.matches);
    setSystemDark(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => { localStorage.setItem('sst-theme', themePreference); }, [themePreference]);

  const T   = useMemo(() => makeT(dark), [dark]);
  const sym = settings?.currency ?? '₹';

  /* ── computed ── */
  const dailyLimit = settings?.daily_limit ?? 500;
  const budget = useMemo(() => calculateDailyBudget({
    transactions: txns,
    dailyLimit,
    accountCreatedAt,
    settingsCreatedAt: settings?.created_at,
    now: new Date(),
  }), [txns,dailyLimit,accountCreatedAt,settings?.created_at,localDayKey]);
  const todaySpend = budget.todaySpend;
  const todayIncome = budget.todayIncome;
  const rolloverBalance = budget.rolloverBalance;
  const availableBudget = budget.availableBudget;
  const safe = budget.remaining;
  const { streak, zeroDay } = useMemo(()=>{
    const ex = txns.filter(t=>t.type==='expense');
    if(!ex.length) return {streak:0,zeroDay:false};
    const first = new Date(Math.min(...ex.map(t=>new Date(t.created_at||t.ts).getTime()))); first.setHours(0,0,0,0);
    const spentOn = d => ex.filter(t=>dayOf(t.created_at||t.ts)===d.toDateString()).reduce((a,t)=>a+(t.amount||0),0);
    let n=0, zero=false;
    for(let i=0;i<365;i++){
      const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      if(d<first) break;
      const sp=spentOn(d);
      if(i>0 && sp===0) zero=true;
      if(sp<=dailyLimit*0.5) n++;
      else if(i===0) continue;   // today still in progress — don't break the streak yet
      else break;
    }
    return {streak:n,zeroDay:zero};
  },[txns,dailyLimit]);
  const totalSaved = useMemo(() => jars.reduce((s,j) => s+(j.current_balance||0), 0), [jars]);
  const totalTarget= useMemo(() => jars.reduce((s,j) => s+(j.target_amount||0), 0), [jars]);
  const vaultPct   = useMemo(() => totalTarget>0 ? (totalSaved/totalTarget)*100 : 0, [totalSaved,totalTarget]);

  const expenseTxns=useMemo(()=>txns.filter(t=>t.type==='expense'),[txns]);
  // One shared date-filtered dataset drives every analytics visualization and KPI.
  const periodAnalytics=useMemo(()=>buildPeriodAnalytics(expenseTxns,aRange,new Date()),[expenseTxns,aRange,localDayKey]);
  const catTotals=periodAnalytics.catTotals;
  const barData=periodAnalytics.barData;
  const analyticsTotal=periodAnalytics.total;
  const txnGroups = useMemo(()=>{
    const g={};txns.slice(0,40).forEach(t=>{const l=dayLabel(t.created_at||t.ts);(g[l]=g[l]||[]).push(t);});
    return Object.entries(g);
  },[txns]);
  const forecast = useMemo(()=>{
    const now=new Date();const dom=now.getDate();const dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    const mSpend=txns.filter(t=>{const d=new Date(t.created_at||t.ts);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()&&t.type==='expense';}).reduce((s,t)=>s+(t.amount||t.amt||0),0);
    if(!dom||!mSpend)return null;const avg=mSpend/dom;const projected=Math.round(mSpend+avg*(dim-dom));
    const monthlyBudget=settings?.monthly_budget??15000;
    if(projected<=monthlyBudget)return {text:`On track to save ${sym}${monthlyBudget-projected} this month 🎯`,isGood:true};
    return {text:`At this rate, you'll overspend by ${sym}${projected-monthlyBudget} this month ⚠️`,isGood:false};
  },[txns,settings]);

  /* ── merged badges (meta + store) ── */
  const mergedBadges = useMemo(() => {
    const expenses = txns.filter(t=>t.type==='expense');
    const sweeps = txns.filter(t=>t.type==='eodSweep');
    const categories = new Set(expenses.map(t=>t.category||t.cat));
    const hasDeposit = txns.some(t=>t.type==='vaultDeposit');
    const monthlySpend = expenses.filter(t=>{const d=new Date(t.created_at||t.ts),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).reduce((sum,t)=>sum+(t.amount||t.amt||0),0);
    const prog = {
      b1:expenses.length?1:0,b2:Math.min(3,streak),b3:jars.length?1:0,b4:zeroDay?1:0,
      b5:Math.min(5,sweeps.length),b6:Math.min(7,streak),b7:Math.min(10,expenses.length),
      b8:Math.min(50,expenses.length),b9:Math.min(500,totalSaved),b10:Math.min(5000,totalSaved),
      b11:Math.min(4,categories.size),b12:Math.min(3,jars.length),
      b13:jars.some(j=>(j.current_balance||0)>=(j.target_amount||Infinity))?1:0,
      b14:Math.min(10,sweeps.length),b15:Math.min(30,streak),b16:Math.min(100,expenses.length),
      b17:hasDeposit?1:0,b18:settings?.monthly_budget>0&&expenses.length>0&&monthlySpend<=settings.monthly_budget?1:0,
    };
    return BADGES_META.map(m=>({...m,progress:Math.min(m.goal,prog[m.id]||0),earned:(prog[m.id]||0)>=m.goal}));
  },[txns,jars,streak,zeroDay,totalSaved,settings]);

  /* ── actions ── */
  const toast2 = msg => { setToast(msg); setTimeout(()=>setToast(null),2800); };
  useEffect(()=>{ if(error){ toast2(error); clearError(); } },[error]);
  const openSweep = () => { if(!jars.length){ toast2('Create a savings jar first'); return; } if(safe<=0){ toast2('Nothing left to sweep today'); return; } setModal('sweep'); };

  const lpTimer = useRef(null); const lpFired = useRef(false);
  const tileDown = item => { lpFired.current=false; lpTimer.current=setTimeout(()=>{ lpFired.current=true; setModal({type:'txn',initCat:item.category||item.cat,initAmt:String(item.amount||item.amt),initLbl:item.label}); },600); };
  const tileUp   = item => { clearTimeout(lpTimer.current); if(!lpFired.current) { const ok=handleAddTxn({amount:item.amount||item.amt,category:item.category||item.cat,label:item.label,type:'expense'}); if(ok){setTapped(item.id);setTimeout(()=>setTapped(null),400);} } };

  const checkMilestones = (jarId, oldBal, newBal, target) => {
    for(const ms of [25,50,75,100]){
      if(Math.floor((oldBal/target)*100)<ms && Math.floor((newBal/target)*100)>=ms){
        setConfetti({milestone:ms}); break;
      }
    }
  };

  const handleAddTxn = data => {
    if(data.type==='expense' && data.amount>safe){
      setModal({type:'limitReached',attemptedAmount:data.amount});
      return false;
    }
    addTxn(data);
    if(data.type==='income') toast2(`💵 ${sym}${data.amount} added to today's budget!`);
    else toast2(`✅ ${sym}${data.amount} logged to ${data.category}`);
    return true;
  };
  const commitSavings = async (kind, entries, reverseId, onSaved) => {
    if (savingsLock.current) return;
    savingsLock.current = true;
    setSaving(true);
    try {
      const result = await saveSavings(kind, entries, reverseId);
      for (const saved of result.jars) {
        const previous = jars.find(j => j.id === saved.id);
        if (previous && kind !== 'reverse') {
          checkMilestones(saved.id, previous.current_balance, Number(saved.current_balance), saved.target_amount);
        }
      }
      onSaved();
    } catch {
      toast2('Could not confirm the save. Refresh and check your jar before retrying.');
    } finally {
      setSaving(false);
      savingsLock.current = false;
    }
  };
  const handleDeposit = (jarId, amount) => {
    if (!Number.isFinite(amount) || amount < 0.01) return;
    commitSavings('vaultDeposit', [{jar_id:jarId, amount}], null, () => {
      setModal(null);
      toast2(f(amount,sym) + ' added to your jar.');
    });
  };
  const handleSweep = amounts => {
    const entries = Object.entries(amounts).filter(([,value]) => Number(value) > 0)
      .map(([jar_id,value]) => ({jar_id, amount:Number(value)}));
    const total = entries.reduce((sum,entry) => sum + Math.round(entry.amount * 100), 0) / 100;
    if (!entries.length || total > Math.round(safe * 100) / 100) return;
    commitSavings('eodSweep', entries, null, () => {
      setModal(null);
      toast2(f(total,sym) + ' saved across your jars. You can undo it today.');
    });
  };
  const handleReverseSweep = sweep => {
    if (!sweep.jar_id || !isToday(sweep.created_at || sweep.ts)) {
      toast2('Only today’s sweeps can be reversed.');
      return;
    }
    commitSavings('reverse', [], sweep.id, () => toast2(f(sweep.amount,sym) + ' returned to today’s budget.'));
  };
  const handleDeleteJar = jar => {
    if(!window.confirm(`Delete “${jar.name}”? Its saved balance (${sym}${jar.current_balance||0}) will be removed from this tracker. This cannot be undone.`))return;
    deleteJar(jar.id);toast2(`“${jar.name}” deleted.`);
  };
  const handleSaveQL = updated => {
    const next = updated.id
      ? quickLogs.map(q => q.id===updated.id ? {...q,...updated} : q)
      : [...quickLogs, {...updated, id:crypto.randomUUID()}];
    setQuickLogs(next); toast2('Quick log saved!'); setModal(null);
  };
  const handleDeleteQL = id => { setQuickLogs(quickLogs.filter(q=>q.id!==id)); setModal(null); toast2('Shortcut deleted'); };
  const handleCreateJar = jar => { addJar({...jar,id:crypto.randomUUID(),position:jars.length}); toast2('✨ New jar created!'); };
  const handleSaveLimitBoost = (newLimit, boost) => {
    updateSettings({daily_limit:newLimit});
    if(boost>0) addTxn({amount:boost,category:'Income',label:'Income boost',type:'income'});
    toast2('Daily limit updated!');
  };
  const handleSettingChange = (field, value) => { updateSettings({[field]:value}); toast2('Setting updated!'); };

  /* ── RENDER TABS ── */
  const pct = availableBudget>0?Math.round((safe/availableBudget)*100):0;
  const lpTimerRef = useRef(null);

  return <>
    <style>{CSS}</style>
    <div style={{background:T.bg,minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center'}}>
      <div className="app-shell" style={{'--app-bg':T.bg,'--app-accent':T.violet,'--ui-border':T.bdr,'--ui-radius-card':'16px','--ui-radius-control':'11px','--ui-control-height':'42px','--ui-text-xs':'11px','--ui-space-1':'4px','--ui-space-2':'8px','--ui-space-3':'12px','--ui-space-4':'16px','--ui-shadow-card':'0 8px 24px rgba(10,18,30,.035)',width:'100%',minHeight:'100dvh',position:'relative',background:T.bg}}>
        <DesktopNav tab={tab} setTab={setTab} T={T}/>
        <div className="app-content">

          {/* ── HOME ── */}
          {tab==='home'&&<div className="app-page" style={{background:T.bg,minHeight:'100vh'}}>
            <div className="home-dashboard-grid">
            <div className="home-hero home-financial-hero" style={{padding:'38px 22px 0',background:`radial-gradient(ellipse at 12% 0%,${T.violet}20,transparent 44%),radial-gradient(ellipse at 92% 12%,${T.mint}15,transparent 38%)`}}>
              {/* Time + dark mode */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <span style={{fontSize:18,fontWeight:800,background:`linear-gradient(135deg,${T.violet},${T.mint})`,WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}</span>
                  <button onClick={()=>setModal('timeline')} style={{background:T.slate,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:T.muted}}>📋 Timeline</button>
                </div>
                <button onClick={()=>setThemePreference(dark?'light':'dark')} style={{width:36,height:36,borderRadius:12,background:T.slate,border:`1px solid ${T.bdr}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,cursor:'pointer'}}>{dark?'☀️':'🌙'}</button>
              </div>
              {/* Greeting */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
                <div>
                  <div style={{fontSize:12,color:T.muted,fontWeight:500}}>{new Date().toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'})}</div>
                  <div style={{fontSize:20,fontWeight:800,color:T.text}}>👋 Hey, {settings?.name?.split(' ')[0]||'there'}!</div>
                </div>
                <div style={{display:'flex',gap:7,marginTop:4}}>
                  <div style={{background:T.amber+'1C',border:`1.5px solid ${T.amber}44`,borderRadius:20,padding:'5px 11px',fontSize:13,fontWeight:700,color:'#A36A00',display:'flex',alignItems:'center',gap:3}}>🔥{streak}</div>
                  <button onClick={openSweep} style={{background:T.mint+'1C',border:`1.5px solid ${T.mint}44`,borderRadius:20,padding:'5px 11px',cursor:'pointer',fontSize:11,fontWeight:700,color:'#007A5E'}}>💸 Sweep</button>
                </div>
              </div>
              {/* Gauge card */}
              <div style={{background:T.card,borderRadius:28,padding:'18px 16px 20px',boxShadow:'0 4px 28px rgba(108,92,231,.10)',border:`1px solid ${T.bdr}`,marginBottom:16}}>
                <div className="today-brief">
                  <div className="today-brief-top">
                    <div>
                      <p className="today-eyebrow">YOUR DAILY SPENDING PLAN</p>
                      <h1>Safe to spend today</h1>
                    </div>
                    <span className="today-percent">{pct}% left</span>
                  </div>
                  <div className="today-amount">{f(safe,sym)}</div>
                  <div className="today-meter" role="progressbar" aria-label="Daily budget remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,pct))}><span style={{width:Math.max(0,Math.min(100,pct))+'%'}}/></div>
                  <div className="today-details">
                    <span>{f(todaySpend,sym)} used</span>
                    <span>{f(availableBudget,sym)} available today</span>
                  </div>
                  <button className="today-action" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})}>
                    <span aria-hidden="true">＋</span> Log expense
                  </button>
                </div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'9px 12px',marginTop:2,marginBottom:8,borderRadius:13,background:rolloverBalance>0?T.mintA:rolloverBalance<0?T.amberA:T.slate,border:`1px solid ${rolloverBalance>0?T.mint+'30':rolloverBalance<0?T.amber+'30':T.bdr}`}}>
                  <span style={{fontSize:11,fontWeight:650,color:T.muted}}>{rolloverBalance>0?'Carried forward from previous days':rolloverBalance<0?'Previous-day overspend adjustment':'Previous-day balance'}</span>
                  <span style={{fontSize:12,fontWeight:850,color:rolloverBalance>0?T.mint:rolloverBalance<0?T.amber:T.muted,fontVariantNumeric:'tabular-nums'}}>{rolloverBalance>0?'+':rolloverBalance<0?'−':''}{f(Math.abs(rolloverBalance),sym)}</span>
                </div>
                {forecast&&<div style={{marginTop:12,padding:'8px 14px',background:forecast.isGood?T.mintA:T.amberA,borderRadius:14,border:`1px solid ${forecast.isGood?T.mint+'33':T.amber+'33'}`,fontSize:12,fontWeight:600,color:forecast.isGood?'#007A5E':'#A36A00'}}>📈 {forecast.text}</div>}
                <div style={{display:'flex',gap:10,marginTop:14}}>
                  <Pill label="Spent Today" value={f(todaySpend,sym)} color={T.coral} T={T}/>
                  <Pill label="Daily Limit ✏️" value={f(dailyLimit,sym)} color={T.violet} T={T} onClick={()=>setModal('editLimit')}/>
                  <Pill label="Remaining" value={`${pct}%`} color={T.mint} T={T}/>
                </div>
              </div>
            </div>
            {/* Quick Log */}
            <div className="home-quicklog" style={{padding:'24px 22px 22px',marginBottom:20,background:T.card,border:`1px solid ${T.bdr}`,borderRadius:24,boxShadow:'0 14px 40px rgba(24,35,28,.045)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                <div><div style={{fontSize:15,fontWeight:800,color:T.text}}>⚡ Quick Log</div><div style={{fontSize:10,color:T.muted,marginTop:1}}>Tap · Hold for custom amount</div></div>
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:T.violetA,border:`1px solid ${T.violet}33`,borderRadius:14,padding:'6px 12px',fontSize:11,fontWeight:700,color:T.violet,cursor:'pointer'}}>✏️ Edit All</button>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
                {quickLogs.map(item=>{const hit=tapped===item.id;return <div key={item.id} style={{position:'relative'}}>
                  <button className="quick-log-tile" onPointerDown={()=>tileDown(item)} onPointerUp={()=>tileUp(item)} onPointerLeave={()=>clearTimeout(lpTimer.current)} style={{width:'100%',background:hit?CAT[item.category||item.cat]?.a:T.card,border:`1.5px solid ${hit?CAT[item.category||item.cat]?.c+'88':T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,transform:hit?'scale(.9)':'scale(1)',transition:'all .15s cubic-bezier(.4,0,.2,1)'}}>
                    <span className="quick-log-icon" style={{fontSize:20,lineHeight:1.2}}>{item.emoji||item.e}</span>
                    <span style={{fontSize:11,fontWeight:700,color:T.text,lineHeight:1.2}}>{item.label}</span>
                    <span style={{fontSize:11,color:T.muted}}>{sym}{item.amount||item.amt}</span>
                  </button>
                  <button onClick={e=>{e.stopPropagation();setModal({type:'editQL',item});}} style={{position:'absolute',top:-5,right:-5,width:22,height:22,borderRadius:'50%',background:T.violet,border:'none',color:'#fff',fontSize:9,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 2px 8px rgba(108,92,231,.5)',zIndex:2}}>✏️</button>
                </div>;})}
                <button onClick={()=>setModal({type:'editQL',item:{id:null,label:'',amount:30,category:'Food',emoji:'⭐'}})} style={{background:'none',border:`1.5px dashed ${T.bdr}`,borderRadius:20,padding:'14px 6px',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.muted}}><span style={{fontSize:24}}>＋</span><span style={{fontSize:11,fontWeight:600}}>Add</span></button>
              </div>
            </div>
            {/* Recent */}
            <div className="home-recent" style={{padding:'22px 20px',borderRadius:24,background:T.card,border:`1px solid ${T.bdr}`}}>
              <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:4}}>🕐 Recent</div>
              <div style={{fontSize:10,color:T.muted,marginBottom:12}}>Tap a row to reveal delete</div>
              {txnGroups.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13}}><div style={{fontSize:30,marginBottom:6}}>🧾</div>No spends yet — tap a Quick Log tile or ＋ to log your first one</div>}
              {txnGroups.map(([grp,items])=><div key={grp} style={{marginBottom:18}}>
                <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:2,marginBottom:8}}>{grp.toUpperCase()}</div>
                {items.map(t=><TxnRow key={t.id} t={t} onDelete={async id=>{if(await deleteTxn(id))toast2('Transaction deleted');}} sym={sym} T={T}/>)}
              </div>)}
            </div>
            </div>
          </div>}

          {/* ── JARS ── */}
          {tab==='jars'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <div><div className="savings-page-kicker">YOUR GOALS, MADE TANGIBLE</div><div style={{fontSize:26,fontWeight:850,color:T.text,letterSpacing:'-1px'}}>Savings <span style={{color:T.violet}}>Jars</span></div><div style={{fontSize:13,color:T.muted,marginTop:5}}>{f(totalSaved,sym)} saved <span style={{opacity:.55}}>·</span> {f(totalTarget,sym)} target</div></div>
              {safe>0&&<button onClick={openSweep} style={{background:`linear-gradient(135deg,${T.mint},#00C98E)`,border:'none',borderRadius:20,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#003D2E',cursor:'pointer'}}>💸 {f(safe,sym)}</button>}
            </div>
            {txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).length>0&&<div style={{background:T.card,borderRadius:20,padding:14,marginBottom:14,border:`1px solid ${T.mint}44`}}><div style={{fontSize:13,fontWeight:800,color:T.text,marginBottom:8}}>↩️ Today’s sweeps · reversible until midnight</div>{txns.filter(t=>t.type==='eodSweep'&&isToday(t.created_at||t.ts)&&t.jar_id).map(t=><div key={t.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:`1px solid ${T.bdr}`}}><div style={{flex:1,fontSize:12,color:T.muted}}>{t.label} · {sym}{t.amount}</div><button disabled={saving} onClick={()=>handleReverseSweep(t)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:12,padding:'6px 10px',fontSize:11,fontWeight:700,color:T.coral,cursor:'pointer'}}>Undo sweep</button></div>)}</div>}
            <div style={{background:T.card,borderRadius:22,padding:'16px 18px',marginBottom:18,border:`1px solid ${T.bdr}`}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:10,alignItems:'center'}}><span style={{fontSize:13,fontWeight:600,color:T.muted}}>Overall progress</span><span style={{fontSize:14,fontWeight:800,color:T.violet}}>{Math.round(vaultPct)}%</span></div>
              <div style={{height:10,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${vaultPct}%`,background:`linear-gradient(90deg,${T.violet},#9B8FFB)`,borderRadius:8,transition:'width 1s'}}/></div>
            </div>
            {jars.length===0&&<div style={{padding:'28px 16px',textAlign:'center',background:T.card,borderRadius:20,border:`1px dashed ${T.bdr}`,color:T.muted,fontSize:13,marginBottom:14}}><div style={{fontSize:30,marginBottom:6}}>🏦</div>No jars yet — create your first savings goal below</div>}
            {jars.map(j=>{const bal=j.current_balance||0;const tgt=j.target_amount||1;const pct2=Math.min(100,Math.round((bal/tgt)*100));const done=pct2>=100;const daysLeft=Math.max(0,Math.ceil((new Date(j.target_date)-new Date())/864e5));const dailyNeed=daysLeft>0?Math.ceil((tgt-bal)/daysLeft):0;
              return <div key={j.id} className="signature-jar-card" style={{background:T.card,borderRadius:26,padding:22,marginBottom:16,border:`1px solid ${done?j.color+'77':T.bdr}`,boxShadow:done?`0 12px 34px ${j.color}20`:'0 12px 34px rgba(20,24,38,.045)'}}>
                {done&&<div style={{background:j.color+'14',border:`1px solid ${j.color}33`,borderRadius:14,padding:'7px 14px',marginBottom:12,fontSize:13,fontWeight:700,color:j.color}}>🎉 Goal Reached! Congratulations!</div>}
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
                  <div className="signature-jar-icon" style={{width:58,height:58,borderRadius:20,background:`linear-gradient(145deg,${j.color}2B,${j.color}0C)`,border:`1px solid ${j.color}55`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:29,boxShadow:`inset 0 1px rgba(255,255,255,.16),0 8px 22px ${j.color}16`}}>{j.icon}</div>
                  <div style={{flex:1}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{j.name}</div><div style={{fontSize:12,color:T.muted}}>{done?'🏆 Target reached!':daysLeft>0?`🗓 ${daysLeft} days left`:'⚠️ Past target'}</div></div>
                  <div style={{background:done?j.color:j.color+'18',border:`1px solid ${j.color}3A`,borderRadius:14,padding:'5px 12px',fontSize:16,fontWeight:900,color:done?'#fff':j.color}}>{pct2}%</div>
                </div>
                <div style={{height:14,background:T.slate,borderRadius:10,overflow:'hidden',marginBottom:10}}>
                  <div style={{height:'100%',width:`${pct2}%`,background:`linear-gradient(90deg,${j.color}88,${j.color})`,borderRadius:10,position:'relative',overflow:'hidden',transition:'width 1.2s cubic-bezier(.4,0,.2,1)'}}>
                    <div style={{position:'absolute',inset:0,background:'linear-gradient(90deg,transparent 35%,rgba(255,255,255,.42) 52%,transparent 68%)',backgroundSize:'200% 100%',animation:'shimmer 2.6s infinite linear'}}/>
                  </div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
                  <div><div style={{fontSize:17,fontWeight:800,color:j.color}}>{f(bal,sym)}</div><div style={{fontSize:11,color:T.muted}}>saved</div></div>
                  <div style={{textAlign:'right'}}><div style={{fontSize:17,fontWeight:800,color:T.text}}>{f(tgt,sym)}</div><div style={{fontSize:11,color:T.muted}}>goal</div></div>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>{!done&&daysLeft>0&&dailyNeed>0&&<span style={{background:T.violetA,border:`1px solid ${T.bdr}`,borderRadius:12,padding:'4px 10px',fontSize:11,fontWeight:600,color:T.violet}}>{sym}{dailyNeed}/day</span>}</div>
                  <div style={{display:'flex',gap:8}}>{!done&&<button onClick={()=>setModal({type:'deposit',jar:j})} style={{background:`linear-gradient(135deg,${j.color},${j.color}CC)`,border:'none',borderRadius:16,padding:'9px 16px',fontSize:13,fontWeight:700,color:'#fff',cursor:'pointer'}}>＋ Add</button>}<button onClick={()=>handleDeleteJar(j)} style={{background:T.coralA,border:`1px solid ${T.coral}44`,borderRadius:16,padding:'9px 12px',fontSize:12,fontWeight:700,color:T.coral,cursor:'pointer'}}>🗑 Delete</button></div>
                </div>
              </div>;})}
            <button onClick={()=>setModal('createJar')} style={{width:'100%',padding:'16px',background:'none',border:`2px dashed ${T.bdr}`,borderRadius:24,fontSize:14,fontWeight:600,color:T.muted,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>✨ Create New Jar</button>
          </div>}

          {/* ── ANALYTICS ── */}
          {tab==='analytics'&&<div className="app-page analytics-page" style={{padding:'42px 24px 32px',background:T.bg,minHeight:'100vh',maxWidth:1180,margin:'0 auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:22}}>
              <div><div style={{fontSize:10,fontWeight:850,letterSpacing:2.4,color:T.violet,marginBottom:8}}>YOUR MONEY, IN FOCUS</div><div style={{fontSize:30,fontWeight:900,color:T.text,letterSpacing:'-1.2px',lineHeight:1.1}}>Spending insights</div><div style={{fontSize:13,color:T.muted,marginTop:8}}>Understand your habits. Make every rupee count.</div></div>
              <div style={{padding:'12px 16px',borderRadius:16,background:T.card,border:`1px solid ${T.bdr}`,minWidth:150}}><div style={{fontSize:10,fontWeight:800,letterSpacing:1.2,color:T.muted}}>SELECTED PERIOD</div><div style={{fontSize:20,fontWeight:900,color:T.text,marginTop:4}}>{aRange} days</div></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginBottom:20}}>
              <div style={{padding:'18px 20px',borderRadius:22,background:`linear-gradient(135deg,${T.violet}18,${T.card})`,border:`1px solid ${T.violet}35`,position:'relative',overflow:'hidden'}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>TOTAL SPENDING</div><div style={{fontSize:27,fontWeight:900,letterSpacing:'-.8px',color:T.text,marginTop:8}}>{f(analyticsTotal,sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Across the selected period</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>CATEGORIES USED</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{catTotals.length}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Where your money went</div></div>
              <div style={{padding:'18px 20px',borderRadius:22,background:T.card,border:`1px solid ${T.bdr}`}}><div style={{fontSize:10,fontWeight:850,letterSpacing:1.4,color:T.muted}}>DAILY AVERAGE</div><div style={{fontSize:27,fontWeight:900,color:T.text,marginTop:8}}>{f(analyticsTotal/Math.max(1,aRange),sym)}</div><div style={{fontSize:11,color:T.muted,marginTop:5}}>Average per calendar day</div></div>
            </div>
            <div style={{fontSize:12,color:T.muted,marginBottom:10}}>Choose a time window · figures update with your transactions</div><div style={{display:'flex',gap:7,marginBottom:18}}>{[7,30,90].map(days=><button key={days} type="button" aria-pressed={aRange===days} onClick={()=>setARange(days)} style={{flex:1,minHeight:42,padding:'9px 8px',borderRadius:12,border:`1px solid ${aRange===days?T.violet:T.bdr}`,background:aRange===days?T.violetA:T.card,color:aRange===days?T.violet:T.muted,fontSize:12,fontWeight:800,cursor:'pointer',transition:'background .18s,border-color .18s,color .18s'}}>{days} days</button>)}</div>
            <div style={{display:'flex',background:T.slate,borderRadius:18,padding:4,marginBottom:20}}>
              {[{id:'bar',l:'📊 Bar'},{id:'donut',l:'🍩 Donut'},{id:'funnel',l:'🔻 Funnel'}].map(v=><button key={v.id} aria-pressed={aView===v.id} onClick={()=>setAView(v.id)} style={{flex:1,padding:'9px 4px',border:'none',borderRadius:14,background:aView===v.id?T.card:'none',fontSize:12,fontWeight:700,color:aView===v.id?T.violet:T.muted,cursor:'pointer',transition:'all .25s',boxShadow:aView===v.id?'0 2px 8px rgba(108,92,231,.12)':'none'}}>{v.l}</button>)}
            </div>
            <div style={{background:T.card,borderRadius:26,padding:'22px 18px',marginBottom:22,border:`1px solid ${T.bdr}`,boxShadow:'0 14px 38px rgba(12,18,32,.045)'}}>
              {aView==='bar'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Daily spending — last {aRange} days</div>
                {analyticsTotal===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No expense records in this period yet. Add an expense and the chart will update automatically.</div>:<ResponsiveContainer width="100%" height={220}><BarChart data={barData} barSize={aRange===7?28:12} margin={{top:4,right:12,bottom:0,left:0}}>
                  <XAxis dataKey="name" tick={{fontSize:10,fill:T.muted}} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fontSize:9,fill:T.muted}} axisLine={false} tickLine={false} tickFormatter={v=>`${sym}${v}`} width={42}/>
                  <Tooltip formatter={v=>[f(v,sym),'Spent']} contentStyle={{borderRadius:14,border:`1px solid ${T.bdr}`,fontSize:12,background:T.card,color:T.text}}/>
                  <Bar dataKey="spend" radius={[8,8,0,0]}>{barData.map((e,i)=><Cell key={i} fill={e.isToday?T.violet:T.violet+'77'}/>)}</Bar>
                </BarChart></ResponsiveContainer>}</>}
              {aView==='donut'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:12,paddingLeft:8}}>Spending by category</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending yet. Your breakdown will appear here.</div>:<ResponsiveContainer width="100%" height={220}><PieChart><Pie data={catTotals} cx="50%" cy="50%" innerRadius={55} outerRadius={82} dataKey="value" paddingAngle={3}>{catTotals.map((_,i)=><Cell key={i} fill={C6[i%C6.length]}/>)}</Pie><Tooltip content={<PremiumChartTooltip sym={sym}/>} cursor={false} wrapperStyle={{zIndex:40,outline:'none'}}/></PieChart></ResponsiveContainer>}
                <div style={{display:'flex',flexWrap:'wrap',gap:8,padding:'0 8px'}}>{catTotals.map((c,i)=><div key={c.name} style={{display:'flex',alignItems:'center',gap:4}}><div style={{width:8,height:8,borderRadius:'50%',background:C6[i%C6.length]}}/><span style={{fontSize:11,color:T.muted}}>{c.name}</span></div>)}</div></>}
              {aView==='funnel'&&<><div style={{fontSize:13,fontWeight:700,color:T.text,marginBottom:14,paddingLeft:8}}>Spending pyramid</div>
                {catTotals.length===0?<div className="chart-empty" style={{'--chart-muted':T.muted}}>No category spending to display yet.</div>:catTotals.map((cat,i)=>{const tot=catTotals.reduce((s,c)=>s+c.value,0);const w=Math.max(15,(cat.value/(catTotals[0]?.value||1))*100);const col=C6[i%C6.length];
                  return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:56,fontSize:11,fontWeight:600,color:T.muted,textAlign:'right',flexShrink:0}}>{CAT[cat.name]?.e} {cat.name}</div>
                    <div style={{flex:1,height:28,background:T.slate,borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${w}%`,background:`linear-gradient(90deg,${col}66,${col})`,borderRadius:8,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:8,transition:'width .8s cubic-bezier(.4,0,.2,1)'}}><span style={{fontSize:10,fontWeight:700,color:'#fff'}}>{f(cat.value,sym)}</span></div></div>
                    <div style={{width:32,fontSize:11,fontWeight:800,color:col,flexShrink:0,textAlign:'right'}}>{Math.round((cat.value/tot)*100)}%</div>
                  </div>;})}
              </>}
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:14}}><div><div style={{fontSize:10,fontWeight:850,letterSpacing:1.8,color:T.violet,marginBottom:5}}>SPENDING BREAKDOWN</div><div style={{fontSize:18,fontWeight:850,color:T.text,letterSpacing:'-.4px'}}>Top categories</div></div><div style={{fontSize:11,color:T.muted}}>{catTotals.length} categories</div></div>
            {catTotals.slice(0,5).map(cat=>{const cfg=CAT[cat.name]||CAT.Other;const tot=catTotals.reduce((s,c)=>s+c.value,0);return <div key={cat.name} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',marginBottom:8,background:T.card,borderRadius:20,border:`1px solid ${T.bdr}`}}>
              <div style={{width:40,height:40,borderRadius:13,background:cfg.a,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18}}>{cfg.e}</div>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:T.text}}>{cat.name}</div><div style={{height:4,background:T.slate,borderRadius:4,marginTop:5}}><div style={{height:'100%',width:`${Math.round((cat.value/catTotals[0].value)*100)}%`,background:cfg.c,borderRadius:4}}/></div></div>
              <div style={{textAlign:'right'}}><div style={{fontSize:14,fontWeight:800,color:T.text}}>{f(cat.value,sym)}</div><div style={{fontSize:11,color:T.muted}}>{Math.round((cat.value/tot)*100)}%</div></div>
            </div>;})}
          </div>}

          {/* ── PROFILE ── */}
          {tab==='profile'&&<div className="app-page" style={{padding:'52px 20px 20px',background:T.bg,minHeight:'100vh'}}>
            <div style={{borderRadius:30,padding:'30px 26px',marginBottom:18,color:'#fff',textAlign:'center',position:'relative'}}>
              <button onClick={()=>setModal('editProfile')} style={{position:'absolute',top:16,right:16,background:'rgba(255,255,255,.2)',border:'1px solid rgba(255,255,255,.3)',borderRadius:12,padding:'6px 12px',color:'#fff',fontSize:12,fontWeight:700,cursor:'pointer'}}>✏️ Edit</button>
              {userAvatar
                ? <img src={userAvatar} alt="avatar" style={{width:76,height:76,borderRadius:'50%',border:'3px solid rgba(255,255,255,.3)',margin:'0 auto 12px',display:'block'}}/>
                : <div style={{width:76,height:76,borderRadius:'50%',background:'rgba(255,255,255,.18)',border:'3px solid rgba(255,255,255,.3)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:38,margin:'0 auto 12px'}}>🎓</div>}
              <div style={{fontSize:22,fontWeight:900}}>{settings?.name||userEmail?.split('@')[0]||'Your profile'}</div>
              <div style={{fontSize:13,opacity:.82,marginTop:3}}>{settings?.course} {settings?.branch?`· ${settings.branch}`:''}</div>
              <div style={{display:'inline-block',background:'rgba(255,255,255,.18)',borderRadius:22,padding:'6px 18px',marginTop:14,fontSize:13,fontWeight:700}}>Level {Math.min(15,Math.floor(totalSaved/1000)+1)} Campus Saver ✨</div>
              <div style={{marginTop:12}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:11,opacity:.75,marginBottom:6}}><span>{totalSaved%1000} XP</span><span>1,000 → Level {Math.min(15,Math.floor(totalSaved/1000)+2)}</span></div>
                <div style={{height:7,background:'rgba(255,255,255,.18)',borderRadius:4}}><div style={{height:'100%',width:`${((totalSaved%1000)/1000)*100}%`,background:'rgba(255,255,255,.85)',borderRadius:4,transition:'width 1s'}}/></div>
              </div>
            </div>
            <div className="profile-stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:10,marginBottom:22}}>
              <StatCard emoji="🔥" label="Day Streak" value={streak} color={T.amber} T={T}/>
              <StatCard emoji="💰" label="Total Saved" value={f(totalSaved,sym)} color={T.mint} T={T}/>
              <StatCard emoji="🏆" label="Badges" value={`${mergedBadges.filter(b=>b.earned).length}/${mergedBadges.length}`} color={T.violet} T={T}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>🏅 Achievements</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:20}}>
              {(showAllBadges?mergedBadges:mergedBadges.slice(0,3)).map(b=><button key={b.id} onClick={()=>setModal({type:'badge',badge:{badge_id:b.id,progress:b.progress,earned_at:b.earned?new Date().toISOString():null}})} style={{background:b.earned?T.card:T.slate,borderRadius:20,padding:'14px 8px',textAlign:'center',border:`1.5px solid ${b.earned?T.violet+'2A':T.bdr}`,opacity:b.earned?1:.58,boxShadow:b.earned?`0 3px 14px ${T.violet}12`:'none',cursor:'pointer',position:'relative'}}>
                <div style={{fontSize:28,marginBottom:5,filter:b.earned?'none':'grayscale(.6)'}}>{b.e}</div>
                <div style={{fontSize:10,fontWeight:700,color:b.earned?T.text:T.muted,lineHeight:1.3,marginBottom:b.earned?0:6}}>{b.name}</div>
                {!b.earned&&<div style={{height:4,background:T.bdr,borderRadius:4,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.round((b.progress/(b.goal||1))*100)}%`,background:T.violet,borderRadius:4}}/></div>}
                {b.earned&&<div style={{position:'absolute',top:6,right:6,width:16,height:16,borderRadius:'50%',background:T.mint,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,color:'#003D2E',fontWeight:800}}>✓</div>}
              </button>)}
            </div>
            {mergedBadges.length>3&&<button onClick={()=>setShowAllBadges(v=>!v)} style={{width:'100%',marginTop:-8,marginBottom:20,padding:'11px 14px',borderRadius:14,border:`1px solid ${T.violet}44`,background:T.violetA,color:T.violet,fontSize:13,fontWeight:800,cursor:'pointer'}}>{showAllBadges?'Show less':`View all ${mergedBadges.length} achievements ↓`}</button>}
            <div style={{fontSize:15,fontWeight:800,color:T.text,marginBottom:12}}>⚙️ Preferences</div>
            <div style={{background:T.card,borderRadius:18,padding:16,marginBottom:10,border:`1px solid ${T.bdr}`}}><div style={{fontSize:11,fontWeight:800,color:T.muted,marginBottom:10}}>APPEARANCE</div><div style={{display:'flex',gap:7}}>{[{id:'light',label:'☀️ Light'},{id:'dark',label:'🌙 Dark'},{id:'system',label:'🖥 System'}].map(opt=><button key={opt.id} onClick={()=>setThemePreference(opt.id)} style={{flex:1,padding:'10px 5px',background:themePreference===opt.id?T.violet:T.slate,color:themePreference===opt.id?'#fff':T.muted,border:`1.5px solid ${themePreference===opt.id?T.violet:T.bdr}`,borderRadius:13,fontSize:11,fontWeight:700,cursor:'pointer'}}>{opt.label}</button>)}</div><div style={{fontSize:11,color:T.muted,marginTop:8}}>System follows your device appearance setting.</div></div>
            <SettingRow label="Daily Budget Limit" field="daily_limit" type="number" value={dailyLimit} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Monthly Budget" field="monthly_budget" type="number" value={settings?.monthly_budget??15000} prefix={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow field="currency" type="currency" value={sym} T={T} onChange={handleSettingChange}/>
            <SettingRow label="Notifications" field="notifications" type="toggle" value={settings?.notifications??true} T={T} onChange={handleSettingChange}/>
            {/* Sign out */}
            <button onClick={onSignOut} style={{width:'100%',marginTop:20,padding:'14px',background:'none',border:`1.5px solid ${T.coral}44`,borderRadius:18,fontSize:14,fontWeight:700,color:T.coral,cursor:'pointer'}}>Sign Out</button>
            <div style={{fontSize:11,color:T.muted,textAlign:'center',marginTop:10}}>{userEmail}</div>
          </div>}

        </div>

        {/* FAB */}
        <button className="app-fab" onClick={()=>setModal({type:'txn',initCat:'Food',initAmt:'',initLbl:''})} style={{position:'fixed',bottom:78,right:'max(16px, calc((100vw - 430px)/2 + 16px))',width:50,height:50,borderRadius:'50%',background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',color:'#fff',fontSize:23,cursor:'pointer',boxShadow:`0 6px 24px ${T.violet}66`,zIndex:90,display:'flex',alignItems:'center',justifyContent:'center'}}>＋</button>
        <BottomNav tab={tab} setTab={setTab} T={T}/>

        {/* ── MODALS ── */}
        {modal?.type==='limitReached'&&<COverlay onClose={()=>setModal(null)}><div style={{background:T.card,width:'100%',maxWidth:380,borderRadius:28,padding:24,animation:'popIn .3s ease'}} onClick={e=>e.stopPropagation()}><div style={{fontSize:38,textAlign:'center',marginBottom:8}}>🪙</div><div style={{fontSize:19,fontWeight:900,color:T.text,textAlign:'center',marginBottom:8}}>Daily limit reached</div><div style={{fontSize:13,color:T.muted,textAlign:'center',lineHeight:1.6,marginBottom:16}}>You have used all your available money for today. Add money to your daily budget before recording another expense.</div><div style={{background:T.inBg,borderRadius:14,padding:12,marginBottom:16,textAlign:'center'}}><div style={{fontSize:10,color:T.muted,fontWeight:700}}>AVAILABLE TODAY</div><div style={{fontSize:22,fontWeight:900,color:T.coral}}>{sym}{Math.round(safe*100)/100}</div></div><button onClick={()=>setModal({type:'txn',initCat:'Income',initLbl:'Money added'})} style={{width:'100%',padding:14,background:`linear-gradient(135deg,${T.violet},#9B8FFB)`,border:'none',borderRadius:16,fontSize:14,fontWeight:800,color:'#fff',cursor:'pointer',marginBottom:8}}>＋ Add money first</button><button onClick={()=>setModal(null)} style={{width:'100%',padding:11,background:'none',border:`1px solid ${T.bdr}`,borderRadius:14,fontSize:13,color:T.muted,cursor:'pointer'}}>Cancel</button></div></COverlay>}
        {modal?.type==='txn'&&<TxnModal onClose={()=>setModal(null)} onAdd={handleAddTxn} T={T} sym={sym} initCat={modal.initCat} initAmt={modal.initAmt} initLbl={modal.initLbl}/>} 
        {modal==='sweep'&&<SweepModal safe={safe} jars={jars} onSweep={handleSweep} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal?.type==='deposit'&&<DepositModal jar={modal.jar} onDeposit={handleDeposit} busy={saving} onClose={()=>{if(!saving)setModal(null);}} T={T} sym={sym}/>}
        {modal==='createJar'&&<CreateJarModal onClose={()=>setModal(null)} onCreate={handleCreateJar} T={T}/>}
        {modal?.type==='editQL'&&<QLEditModal item={modal.item} onSave={handleSaveQL} onDelete={handleDeleteQL} onClose={()=>setModal(null)} T={T}/>}
        {modal?.type==='badge'&&<BadgeModal badge={modal.badge} meta={BADGES_META.find(m=>m.id===modal.badge.badge_id)} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editProfile'&&<ProfileEditModal settings={settings} onSave={p=>{updateSettings(p);toast2('Profile saved!');}} onClose={()=>setModal(null)} T={T}/>}
        {modal==='editLimit'&&<LimitModal current={dailyLimit} onSave={(lim,boost)=>{handleSaveLimitBoost(lim,boost);setModal(null);}} onClose={()=>setModal(null)} T={T} sym={sym}/>}
        {modal==='timeline'&&<div style={{position:'fixed',inset:0,zIndex:200,background:'rgba(10,10,30,.55)',display:'flex',alignItems:'flex-end'}} onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div style={{background:T.card,width:'100%',maxWidth:430,borderRadius:'28px 28px 0 0',animation:'slideUp .35s cubic-bezier(.4,0,.2,1)',margin:'0 auto'}}>
            <MHead title="Today's Timeline" onClose={()=>setModal(null)} T={T}/>
            <div style={{padding:'0 20px 36px',maxHeight:'60vh',overflowY:'auto'}}>
              {txns.filter(t=>isToday(t.created_at||t.ts)).sort((a,b)=>new Date(a.created_at||a.ts)-new Date(b.created_at||b.ts)).map((t,i,arr)=>{const cfg=CAT[t.category||t.cat]||CAT.Other;return <div key={t.id} style={{display:'flex',gap:12,position:'relative',marginBottom:i===arr.length-1?0:16}}>
                {i<arr.length-1&&<div style={{position:'absolute',left:19,top:42,bottom:-16,width:2,background:T.bdr}}/>}
                <div style={{width:40,height:40,borderRadius:13,background:cfg.a,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,zIndex:1}}>{cfg.e}</div>
                <div style={{flex:1}}><div style={{display:'flex',justifyContent:'space-between'}}><span style={{fontSize:14,fontWeight:600,color:T.text}}>{t.label}</span><span style={{fontSize:14,fontWeight:800,color:t.type==='expense'?T.coral:T.mint}}>{t.type==='expense'?'-':'+'}{sym}{t.amount||t.amt}</span></div><div style={{fontSize:11,color:T.muted}}>{t.category||t.cat} · {hm(t.created_at||t.ts)}</div></div>
              </div>;})}
            </div>
          </div>
        </div>}

        {!settings?.onboarded&&<Onboarding settings={settings} onDone={p=>updateSettings(p)} T={T}/>}
        {confetti&&<Confetti milestone={confetti.milestone} onDone={()=>setConfetti(null)}/>}
        {toast&&<Toast msg={toast} T={T} onDone={()=>setToast(null)}/>}
      </div>
    </div>
  </>;
}
