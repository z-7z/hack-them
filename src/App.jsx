import WorldPixelCanvas from './home/WorldPixelCanvas.jsx';
import './home/home.css';

const NAV = ['Platform', 'Languages', 'Anti Tamper', 'Docs', 'Pricing'];
const PLUS = [
  [4, 18], [4, 42], [4, 66], [4, 90],
  [96, 18], [96, 42], [96, 66], [96, 90],
  [24, 4], [50, 4], [76, 4], [24, 96], [50, 96], [76, 96],
];

export default function App() {
  return (
    <main className="page">
      <div className="ascii-field" aria-hidden="true" />
      <div className="grid-lines" aria-hidden="true" />
      {PLUS.map(([x, y]) => (
        <span
          key={`${x}-${y}`}
          className="plus"
          style={{ left: `${x}%`, top: `${y}%` }}
          aria-hidden="true"
        >
          +
        </span>
      ))}

      <p className="hero-tag"><span>*</span> ZEOX&nbsp;&nbsp;HERO</p>

      <section className="panel">
        <WorldPixelCanvas />
        <div className="panel-glow" aria-hidden="true" />

        <header className="topbar">
          <a className="brand" href="/">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z" />
                <path d="M9 9h6l-6 6h6" />
              </svg>
            </span>
            Zeox
          </a>
          <nav className="nav" aria-label="Primary">
            {NAV.map((item) => (
              <a key={item} href="#">{item}</a>
            ))}
          </nav>
          <div className="top-actions">
            <span className="mono-dim" aria-hidden="true">⌕&nbsp;&nbsp;EN</span>
            <a className="btn-white" href="/dashboard">Open Dashboard</a>
          </div>
        </header>

        <p className="corner corner-left">[ LUAU · LUA · LUAJIT · FIVEM ]</p>
        <p className="corner corner-right">
          Built for script owners
          <br />
          who ship protected builds.
        </p>

        <div className="divider" aria-hidden="true" />
        <div className="v-divider" aria-hidden="true" />

        <div className="lower">
          <div className="headline-block">
            <h1>
              Autonomous protection
              <br />
              for every script.
            </h1>
            <p className="supported">Supported by</p>
            <div className="support-row">
              <span className="support-name">Discord <em>Partner</em></span>
              <span className="support-name">▲ Vercel <em>Free support plan</em></span>
            </div>
          </div>

          <div className="copy-block">
            <span className="shield" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z" />
                <path d="M9.5 12l2 2 3.5-4" />
              </svg>
            </span>
            <p>
              One lightweight engine protects every Luau, Lua, LuaJIT and
              FiveM build — then isolates tampering before it turns into a
              leaked source.
            </p>
            <div className="cta-row">
              <a className="btn-blue" href="/dashboard">Start protecting&nbsp;→</a>
              <a className="btn-dark" href="#docs">Talk to us&nbsp;↗</a>
            </div>
          </div>
        </div>

        <p className="mono-foot">
          ZEOX&nbsp;&nbsp;EN&nbsp;&nbsp;0&nbsp;406&nbsp;&nbsp;24/12/2026
          <br />
          VM&nbsp;2&nbsp;TYPE&nbsp;II&nbsp;&nbsp;ISO&nbsp;27001
        </p>
      </section>
    </main>
  );
}
