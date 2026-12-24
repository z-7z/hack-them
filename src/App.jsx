import { useEffect, useRef, useState } from 'react';
import './home/home.css';

function MatrixField() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const chars = '01ABCDEF<>/\\|+=*#';
    let raf; let w; let h; let cols = [];
    const resize = () => {
      const r = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = r.width; h = r.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Array.from({ length: Math.floor(w / 15) }, (_, i) => ({
        x: i * 15 + 5, y: Math.random() * h, s: 0.25 + Math.random() * 0.7,
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '10px ui-monospace, monospace';
      for (const c of cols) {
        for (let j = 0; j < 14; j++) {
          const y = c.y - j * 16;
          if (y < -20 || y > h + 20) continue;
          ctx.fillStyle = `rgba(101,169,255,${0.5 - j * 0.032})`;
          ctx.fillText(chars[(Math.random() * chars.length) | 0], c.x, y);
        }
        c.y += c.s;
        if (c.y - 14 * 16 > h) { c.y = -Math.random() * 120; }
      }
      raf = requestAnimationFrame(draw);
    };
    resize(); draw();
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} className="matrix" aria-hidden="true" />;
}

const Shield = () => (
  <svg viewBox="0 0 24 24" className="shield" aria-hidden="true">
    <path d="M12 2.6 20 5.4v6.1c0 5-3.4 8.2-8 9.9-4.6-1.7-8-4.9-8-9.9V5.4Z" fill="#126BFF"/>
    <path d="M12 5.2 17.4 7v4.5c0 3.6-2.3 6-5.4 7.3-3.1-1.3-5.4-3.7-5.4-7.3V7Z" fill="#F5F5F7"/>
    <circle cx="12" cy="11" r="2.1" fill="#126BFF"/>
  </svg>
);

const Eth = () => (
  <svg viewBox="0 0 32 32" className="eth" aria-hidden="true">
    <path d="M16 3 25 16.2 16 21.4 7 16.2Z" fill="#F5F5F7"/>
    <path d="M16 23.4 25 18.2 16 29 7 18.2Z" fill="#c9d6ea"/>
  </svg>
);

const GlobeIcon = () => (
  <svg viewBox="0 0 40 40" className="globe" aria-hidden="true">
    <circle cx="20" cy="20" r="13" fill="none" stroke="#F5F5F7" strokeWidth="1.6"/>
    <ellipse cx="20" cy="20" rx="6" ry="13" fill="none" stroke="#F5F5F7" strokeWidth="1.2"/>
    <path d="M7.5 15h25M7.5 25h25" stroke="#F5F5F7" strokeWidth="1.2"/>
    {Array.from({length: 26}, (_, i) => {
      const a = i * 2.39996; const r = 3 + (i % 5) * 2.4;
      return <circle key={i} cx={20 + Math.cos(a) * r} cy={20 + Math.sin(a) * r} r="1.1" fill="#65A9FF"/>;
    })}
  </svg>
);

const CubeIcon = () => (
  <svg viewBox="0 0 40 40" className="cube" aria-hidden="true">
    <path d="M20 5 33 12.5v15L20 35 7 27.5v-15Z" fill="rgba(18,107,255,.18)" stroke="#65A9FF" strokeWidth="1.4"/>
    <path d="M7 12.5 20 20l13-7.5M20 20v15" fill="none" stroke="#F5F5F7" strokeWidth="1.2"/>
    <circle cx="20" cy="20" r="3" fill="#F5F5F7"/>
  </svg>
);

function DotsIcon({ variant }) {
  const pts = variant === 0
    ? [[14,6],[24,10],[10,18],[20,20],[30,24],[14,32],[26,34]]
    : variant === 1
      ? [[8,20],[16,10],[24,16],[32,8],[18,28],[30,30]]
      : [[20,6],[10,16],[30,16],[14,30],[27,31],[20,20]];
  return (
    <svg viewBox="0 0 40 40" className="dots" aria-hidden="true">
      {pts.map((p, i) => pts.slice(i + 1).map((q, j) => (
        <line key={`${i}-${j}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="rgba(101,169,255,.35)" strokeWidth=".7"/>
      )))}
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="1.7" fill="#c9d6ea"/>)}
    </svg>
  );
}

export default function App() {
  const [open, setOpen] = useState(false);
  const cards = [
    ['Standard Crypto Exchanges', 'Within an exchange, your wallet is likely to be a hot wallet and custodial…'],
    ['Decentralized Exchanges', 'Decentralized exchanges enable non-custodial wallets to be used…'],
    ['Hot Wallets & Cold Wallets', 'Hot wallets are generally referred to as software wallets because they are hosted on…'],
  ];
  return (
    <main className="page">
      <section className="shell">
        <div className="glow" aria-hidden="true" />
        <header className="nav">
          <a className="logo" href="#" aria-label="Home"><span className="logo-badge"><Shield /></span></a>
          <nav className="menu" aria-label="Primary">
            <a href="#" className="active">Home</a>
            <a href="#">Public Key</a>
            <span className="dropdown">
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
                Private Key <span className={open ? 'chev up' : 'chev'}>⌄</span>
              </button>
              {open && (
                <span className="drop-menu">
                  <a href="#">Recovery Phrase</a>
                  <a href="#">Keystore File</a>
                  <a href="#">Hardware Key</a>
                </span>
              )}
            </span>
            <a href="#">Community</a>
            <a href="#">Get</a>
          </nav>
          <div className="nav-actions">
            <a href="#">Register</a>
            <a href="#" className="wallet-btn">New Wallet</a>
          </div>
        </header>

        <div className="hero">
          <div className="hero-copy">
            <h1>In Web 3, Several Types<br />Of Wallets Exist<br />Within The Space.</h1>
            <p>Web3 Wallets Have Set A New Industry Standard In Creating New Ways To Own And Monetize Our Content, Identity, And Assets As We Move On Towards The Next Generation Of The Internet.</p>
            <div className="cta">
              <a href="#" className="btn btn-dark">Open Wallet <span>›</span></a>
              <a href="#" className="btn btn-light">Join the Community <span>›</span></a>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <MatrixField />
            <svg className="circuit" viewBox="0 0 560 420" preserveAspectRatio="none">
              <path d="M150 205 H330 L385 150 H455" />
              <path d="M150 225 H320 L380 285 H455" />
              <path d="M455 150 V285" />
              <circle cx="150" cy="215" r="3" /><circle cx="455" cy="150" r="3" /><circle cx="455" cy="285" r="3" />
            </svg>
            <div className="icon-card card-left"><CubeIcon /></div>
            <div className="icon-card card-eth"><Eth /></div>
            <div className="icon-card card-globe"><GlobeIcon /></div>
          </div>
        </div>

        <div className="bottom-cards">
          {cards.map(([title, text], i) => (
            <a href="#" className={`bottom-card tilt-${i}`} key={title}>
              <DotsIcon variant={i} />
              <span className="bc-text"><strong>{title}</strong><small>{text}</small></span>
              <span className="bc-arrow">›</span>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
