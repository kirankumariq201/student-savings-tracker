import { lazy, Suspense, useState } from 'react';
import { useAuth } from './useAuth.js';
import { useSync } from './useSync.js';
import { useStore } from './useStore.js';
import LoginScreen from './LoginScreen.jsx';
import WelcomeCelebration from './WelcomeCelebration.jsx';

const MainApp = lazy(() => import('./MainApp.jsx'));

/* ── Savings-themed loading screen ──────────────────────── */
function Splash({ text = 'Getting things ready…' }) {
  return (
    <main className="savings-loading">
      <style>{`
        .savings-loading{--sl-ink:#f4f2fb;--sl-muted:#9693a5;min-height:100dvh;box-sizing:border-box;display:grid;place-items:center;overflow:hidden;position:relative;padding:28px;background:#090a10;color:var(--sl-ink);font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;isolation:isolate}
        .savings-loading:before,.savings-loading:after{content:"";position:absolute;z-index:-1;pointer-events:none;border-radius:50%;filter:blur(4px)}
        .savings-loading:before{width:520px;height:520px;left:calc(50% - 260px);top:calc(50% - 330px);background:radial-gradient(circle,rgba(124,101,237,.14),transparent 68%)}
        .savings-loading:after{width:500px;height:400px;left:calc(50% - 100px);top:calc(50% - 10px);background:radial-gradient(ellipse,rgba(66,176,133,.09),transparent 70%)}
        .sl-content{width:min(100%,360px);display:flex;align-items:center;flex-direction:column;text-align:center}
        .sl-brand{font-size:10px;font-weight:800;letter-spacing:2.8px;color:#aaa0e9;margin-bottom:38px}
        .sl-scene{height:142px;width:220px;position:relative;display:flex;align-items:center;justify-content:center;margin-bottom:25px}
        .sl-orbit{position:absolute;width:132px;height:132px;border:1px solid rgba(167,151,255,.17);border-radius:50%;animation:sl-orbit 8s linear infinite}
        .sl-orbit:before{content:"";position:absolute;inset:13px;border:1px dashed rgba(167,151,255,.18);border-radius:50%}
        .sl-jar{position:relative;width:82px;height:88px;display:grid;place-items:center;border:1px solid rgba(158,143,246,.48);border-radius:19px 19px 25px 25px;background:linear-gradient(145deg,rgba(133,112,244,.23),rgba(45,43,72,.55));box-shadow:0 15px 50px rgba(104,83,218,.18),inset 0 1px rgba(255,255,255,.13);animation:sl-float 2.8s ease-in-out infinite}
        .sl-jar:before{content:"";position:absolute;top:-6px;left:12px;right:12px;height:9px;border:1px solid rgba(185,174,255,.55);border-radius:5px;background:#24213b}
        .sl-jar svg{width:42px;height:48px;overflow:visible}
        .sl-coin{position:absolute;top:9px;left:calc(50% - 7px);width:14px;height:14px;border-radius:50%;border:1px solid #f3d58e;background:linear-gradient(135deg,#fff0b6,#bd8737);box-shadow:0 0 15px rgba(237,190,94,.32);animation:sl-deposit 2.1s ease-in infinite}
        .sl-spark{position:absolute;color:#d6caff;font-size:11px;animation:sl-twinkle 2s ease-in-out infinite}
        .sl-spark.a{top:20px;left:27px}.sl-spark.b{right:24px;bottom:24px;animation-delay:.8s}.sl-spark.c{right:42px;top:12px;animation-delay:1.2s}
        .sl-title{font-size:19px;font-weight:760;letter-spacing:-.45px;margin:0 0 8px;color:#f4f2fb}
        .sl-copy{font-size:12px;line-height:1.6;color:var(--sl-muted);margin:0;max-width:290px}
        .sl-track{width:118px;height:3px;border-radius:99px;background:rgba(255,255,255,.09);overflow:hidden;margin-top:25px}
        .sl-track:after{content:"";display:block;width:42%;height:100%;border-radius:99px;background:linear-gradient(90deg,#8e7bf1,#77d3ad);animation:sl-progress 1.5s ease-in-out infinite}
        @keyframes sl-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
        @keyframes sl-deposit{0%{transform:translateY(0) scale(1);opacity:0}18%{opacity:1}72%{transform:translateY(61px) scale(.72);opacity:1}86%,100%{transform:translateY(61px) scale(.55);opacity:0}}
        @keyframes sl-orbit{to{transform:rotate(360deg)}}
        @keyframes sl-twinkle{0%,100%{opacity:.25;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}
        @keyframes sl-progress{0%{transform:translateX(-110%)}100%{transform:translateX(280%)}}
        @media(prefers-reduced-motion:reduce){.sl-jar,.sl-coin,.sl-orbit,.sl-spark,.sl-track:after{animation:none!important}.sl-coin{opacity:.75;transform:translateY(42px)}}
      `}</style>
      <section className="sl-content" aria-live="polite" aria-busy="true">
        <div className="sl-brand">MONEY TRACKER</div>
        <div className="sl-scene" aria-hidden="true">
          <div className="sl-orbit"/>
          <span className="sl-spark a">✦</span><span className="sl-spark b">✧</span><span className="sl-spark c">✦</span>
          <div className="sl-jar">
            <svg viewBox="0 0 44 50" fill="none">
              <path d="M9 13h26l-2.2 29.5a4 4 0 0 1-4 3.5H15.2a4 4 0 0 1-4-3.5L9 13Z" fill="url(#jarFill)" stroke="#B8A9FF" strokeWidth="1.3"/>
              <path d="M8 12h28v4H8z" rx="2" fill="#A697F7"/>
              <path d="M17 26c1.2-2.2 8.8-2.2 10 0M22 21v14m-5 0c1.2 2.2 8.8 2.2 10 0" stroke="#E7DFFF" strokeWidth="1.5" strokeLinecap="round"/>
              <defs><linearGradient id="jarFill" x1="9" y1="13" x2="35" y2="46" gradientUnits="userSpaceOnUse"><stop stopColor="#8574E9" stopOpacity=".9"/><stop offset="1" stopColor="#30304A" stopOpacity=".85"/></linearGradient></defs>
            </svg>
          </div>
          <div className="sl-coin"/>
        </div>
        <h1 className="sl-title">{text}</h1>
        <p className="sl-copy">Every small step adds up. We're getting your savings space ready.</p>
        <div className="sl-track"/>
      </section>
    </main>
  );
}

export default function App() {
  const { user, loading: authLoading, signInWithGoogle, signOut } = useAuth();
  const dataLoading = useStore(s => s.loading);
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState('');
  const [showWelcome, setShowWelcome] = useState(() => {
    try {
      const pending = sessionStorage.getItem('sst-google-login-pending') === '1';
      if (pending) sessionStorage.removeItem('sst-google-login-pending');
      return pending;
    } catch { return false; }
  });
  useSync();

  const handleGoogleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setSignInError('');
    // The celebration flag is optional; blocked storage must not prevent sign-in.
    try { sessionStorage.setItem('sst-google-login-pending', '1'); } catch {}
    try {
      const result = await signInWithGoogle();
      if (result?.error) throw result.error;
    } catch {
      try { sessionStorage.removeItem('sst-google-login-pending'); } catch {}
      setSignInError('Could not start Google sign-in. Check your connection and try again.');
    } finally {
      setSigningIn(false);
    }
  };

  if (authLoading) return <Splash text="Checking session…" />;
  if (!user) return <LoginScreen onSignIn={handleGoogleSignIn} busy={signingIn} error={signInError} />;
  if (dataLoading) return <Splash text="Loading your data…" />;

  return <Suspense fallback={<Splash text="Opening your dashboard…" />}>
    <MainApp onSignOut={signOut} userEmail={user.email} userAvatar={user.user_metadata?.avatar_url} accountCreatedAt={user.created_at} />
    {showWelcome && <WelcomeCelebration
      name={user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'there'}
      onDone={() => setShowWelcome(false)}
    />}
  </Suspense>;
}
