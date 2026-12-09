import { useAuth }      from './hooks/useAuth.js';
import { useSync }      from './hooks/useSync.js';
import { useStore }     from './store/useStore.js';
import LoginScreen      from './components/Auth/LoginScreen.jsx';
import MainApp          from './components/MainApp.jsx';

/* ── Splash / loading screen ─────────────────────────────── */
function Splash({ text = 'Loading…' }) {
  return (
    <div style={{
      minHeight:      '100dvh',
      display:        'flex',
      flexDirection:  'column',
      alignItems:     'center',
      justifyContent: 'center',
      gap:            16,
      background:     '#ECEEF9',
    }}>
      <div style={{
        width:          72,
        height:         72,
        borderRadius:   24,
        background:     'linear-gradient(135deg,#6C5CE7,#9B8FFB)',
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'center',
        fontSize:       36,
        boxShadow:      '0 8px 28px rgba(108,92,231,.30)',
        animation:      'pulse 1.4s ease-in-out infinite',
      }}>💰</div>
      <p style={{ color: '#8892A4', fontSize: 14, fontWeight: 600 }}>{text}</p>
      <style>{`
        @keyframes pulse {
          0%,100% { transform: scale(1);    opacity: 1;   }
          50%      { transform: scale(1.07); opacity: 0.8; }
        }
      `}</style>
    </div>
  );
}

/* ── Root component ──────────────────────────────────────── */
export default function App() {
  const { user, loading: authLoading, signInWithGoogle, signOut } = useAuth();
  const dataLoading = useStore(s => s.loading);

  // Register online/offline re-sync listener
  useSync();

  if (authLoading)              return <Splash text="Checking session…" />;
  if (!user)                    return <LoginScreen onSignIn={signInWithGoogle} />;
  if (dataLoading)              return <Splash text="Loading your data…" />;

  return <MainApp onSignOut={signOut} userEmail={user.email} userAvatar={user.user_metadata?.avatar_url} />;
}
