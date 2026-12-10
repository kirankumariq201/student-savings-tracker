import { useState } from 'react';
import { useAuth } from './useAuth.js';
import { useSync } from './useSync.js';
import { useStore } from './useStore.js';
import LoginScreen from './LoginScreen.jsx';
import MainApp from './MainApp.jsx';
import WelcomeCelebration from './WelcomeCelebration.jsx';

/* ── Splash / loading screen ─────────────────────────────── */
function Splash({ text = 'Loading…' }) {
  return (
    <div style={{
      minHeight: '100dvh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 16,
      background: '#ECEEF9',
    }}>
      <div style={{
        width: 72, height: 72, borderRadius: 24,
        background: 'linear-gradient(135deg,#6C5CE7,#9B8FFB)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 36, boxShadow: '0 8px 28px rgba(108,92,231,.30)',
        animation: 'pulse 1.4s ease-in-out infinite',
      }}>💰</div>
      <p style={{ color: '#8892A4', fontSize: 14, fontWeight: 600 }}>{text}</p>
      <style>{`
        @keyframes pulse {
          0%,100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.07); opacity: 0.8; }
        }
      `}</style>
    </div>
  );
}

export default function App() {
  const { user, loading: authLoading, signInWithGoogle, signOut } = useAuth();
  const dataLoading = useStore(s => s.loading);
  const [showWelcome, setShowWelcome] = useState(() => {
    try {
      const pending = sessionStorage.getItem('sst-google-login-pending') === '1';
      if (pending) sessionStorage.removeItem('sst-google-login-pending');
      return pending;
    } catch { return false; }
  });
  useSync();

  const handleGoogleSignIn = async () => {
    try {
      sessionStorage.setItem('sst-google-login-pending', '1');
      const result = await signInWithGoogle();
      if (result?.error) sessionStorage.removeItem('sst-google-login-pending');
    } catch (error) {
      sessionStorage.removeItem('sst-google-login-pending');
      throw error;
    }
  };

  if (authLoading) return <Splash text="Checking session…" />;
  if (!user) return <LoginScreen onSignIn={handleGoogleSignIn} />;
  if (dataLoading) return <Splash text="Loading your data…" />;

  return <>
    <MainApp onSignOut={signOut} userEmail={user.email} userAvatar={user.user_metadata?.avatar_url} />
    {showWelcome && <WelcomeCelebration
      name={user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'there'}
      onDone={() => setShowWelcome(false)}
    />}
  </>;
}
