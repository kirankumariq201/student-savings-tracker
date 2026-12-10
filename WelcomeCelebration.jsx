import { useEffect } from 'react';

const MONEY = Array.from({ length: 26 }, (_, i) => ({
  id: i,
  left: (i * 37 + 11) % 100,
  delay: (i % 9) * 0.19,
  duration: 2.8 + (i % 5) * 0.42,
  rotate: (i * 29) % 70 - 35,
  symbol: i % 3 === 0 ? '🪙' : i % 3 === 1 ? '💵' : '₹',
}));

export default function WelcomeCelebration({ name, onDone }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 3400);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Welcome to your money manager" style={{
      position: 'fixed', inset: 0, zIndex: 10000, overflow: 'hidden',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24, textAlign: 'center', color: '#FFF8E7',
      background: 'radial-gradient(ellipse at 50% 35%, #245B42 0%, #103A2C 48%, #071F19 100%)',
      animation: 'welcomeFadeIn .35s ease-out both',
    }}>
      <style>{`
        @keyframes welcomeFadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes moneyRain {
          0% { transform: translate3d(0,-15vh,0) rotate(var(--turn)); opacity: 0 }
          12% { opacity: .95 }
          100% { transform: translate3d(24px,115vh,0) rotate(calc(var(--turn) + 300deg)); opacity: 0 }
        }
        @keyframes welcomeCard {
          0% { transform: translateY(18px) scale(.96); opacity: 0 }
          100% { transform: translateY(0) scale(1); opacity: 1 }
        }
        @keyframes goldGlow {
          0%,100% { box-shadow: 0 0 24px rgba(245,201,103,.12) }
          50% { box-shadow: 0 0 48px rgba(245,201,103,.3) }
        }
        @media (prefers-reduced-motion: reduce) {
          .welcome-money { animation: none !important; opacity: .18 !important; }
          .welcome-card { animation: none !important; }
        }
      `}</style>
      {MONEY.map(item => (
        <span key={item.id} className="welcome-money" aria-hidden="true" style={{
          position: 'absolute', top: '-12vh', left: item.left + '%',
          fontSize: item.symbol === '₹' ? 24 : 28,
          color: '#F5C967', opacity: 0,
          textShadow: '0 3px 12px rgba(0,0,0,.25)',
          animation: `moneyRain ${item.duration}s ${item.delay}s linear infinite`,
          '--turn': item.rotate + 'deg',
        }}>{item.symbol}</span>
      ))}
      <div className="welcome-card" style={{
        position: 'relative', zIndex: 1, width: 'min(100%, 520px)',
        padding: '42px 28px', borderRadius: 30,
        border: '1px solid rgba(245,201,103,.35)',
        background: 'linear-gradient(145deg, rgba(255,255,255,.13), rgba(255,255,255,.055))',
        backdropFilter: 'blur(12px)', animation: 'welcomeCard .65s cubic-bezier(.2,.8,.2,1) both, goldGlow 2.4s ease-in-out infinite',
      }}>
        <div style={{ fontSize: 58, marginBottom: 16 }}>💰</div>
        <div style={{ color: '#F5C967', fontSize: 11, fontWeight: 900, letterSpacing: 3, marginBottom: 12 }}>A FRESH START</div>
        <h1 style={{ fontSize: 'clamp(26px, 6vw, 38px)', lineHeight: 1.15, fontWeight: 900, margin: '0 0 12px' }}>
          Welcome to Your Money Manager!
        </h1>
        <p style={{ fontSize: 17, color: '#E7EAD9', margin: '0 0 10px' }}>Glad you're here, {name}.</p>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: '#D1DDCF', margin: 0 }}>
          Your money journey starts here. Save with purpose, spend with confidence, and celebrate every little win.
        </p>
        <div style={{ marginTop: 26, color: '#F5C967', fontSize: 13, fontWeight: 800, letterSpacing: 1 }}>LET'S GROW YOUR SAVINGS ✨</div>
        <button onClick={onDone} style={{
          marginTop: 26, border: 0, borderRadius: 999, padding: '11px 24px',
          background: 'linear-gradient(135deg,#F5C967,#E5A93D)', color: '#173326',
          fontSize: 13, fontWeight: 900, cursor: 'pointer',
        }}>Continue to dashboard</button>
      </div>
    </div>
  );
}
