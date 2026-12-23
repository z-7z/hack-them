import './home/home.css';

const NAV = ['Home', 'Features', 'Languages', 'API', 'Pricing', 'Support'];
const LANGS = ['Luau', 'Lua', 'LuaJIT', 'FiveM'];

function Logo() {
  return (
    <a className="logo" href="#top" aria-label="Zeox home">
      <span className="logo-mark">Z</span>
      <span className="logo-name">Zeox</span>
    </a>
  );
}

function Bars() {
  const heights = [34, 48, 40, 62, 54, 78, 92];
  return (
    <div className="bars" aria-hidden="true">
      {heights.map((h, i) => (
        <span key={i} style={{ height: `${h}%` }} className={i > 4 ? 'bar hot' : 'bar'} />
      ))}
    </div>
  );
}

function Wave() {
  return (
    <svg className="wave" viewBox="0 0 320 70" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="wg" x1="0" x2="1">
          <stop offset="0" stopColor="#1d4ed8" />
          <stop offset="0.55" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      {Array.from({ length: 42 }).map((_, i) => {
        const h = 12 + Math.abs(Math.sin(i * 0.55)) * 46;
        return <rect key={i} x={i * 7.6} y={(70 - h) / 2} width="3.4" height={h} rx="1.7" fill="url(#wg)" opacity={0.45 + (i % 5) * 0.12} />;
      })}
    </svg>
  );
}

function Donut({ value, label }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="donut-wrap">
      <svg className="donut" viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} className="donut-track" />
        <circle cx="42" cy="42" r={r} className="donut-value" strokeDasharray={`${(value / 100) * c} ${c}`} />
      </svg>
      <div className="donut-center"><strong>{value}%</strong><span>{label}</span></div>
    </div>
  );
}

/*
 * HeroShowcase — the single center showcase slot on the homepage.
 * To replace it with the upcoming site video, swap the <DashboardMock />
 * below for a <video> element (same .panel frame keeps the glow border).
 * This is the only place to change; nothing else references the mock.
 */
function HeroShowcase() {
  return <DashboardMock />;
}

function DashboardMock() {
  return (
    <div className="panel" role="img" aria-label="Zeox dashboard preview: file protection, languages and activity">
      <div className="panel-top">
        <span className="dots"><i /><i /><i /></span>
        <span className="panel-url">zeox.xyz/dashboard</span>
        <span className="panel-live">● Live</span>
      </div>
      <div className="panel-body">
        <aside className="panel-side" aria-hidden="true">
          <span className="side-logo">Z</span>
          {['▦', '⛨', '◷', '✦', '⚿', '⚙'].map((g, i) => (
            <span key={g} className={i === 1 ? 'side-item active' : 'side-item'}>{g}</span>
          ))}
        </aside>
        <div className="panel-main">
          <div className="panel-tabs">
            <span className="tab active">Protection</span>
            <span className="tab">Latest</span>
            <span className="tab">API Keys</span>
            <span className="panel-export">Protect a file</span>
          </div>
          <div className="panel-head">
            <div>
              <h3>Welcome to Zeox</h3>
              <p>Protection builds across every language you ship.</p>
            </div>
            <div className="panel-langs">
              {LANGS.map((l) => <span key={l} className="lang-chip">{l}</span>)}
            </div>
          </div>
          <div className="panel-grid">
            <div className="mini-card wide">
              <div className="mini-head"><span>Anti Tamper</span><span className="mini-x">×</span></div>
              <Wave />
              <div className="mini-input">
                <span>script.luau — Maximum strength</span>
                <span className="mini-go">↑</span>
              </div>
            </div>
            <div className="mini-card">
              <div className="mini-head"><span>Builds</span><span className="mini-badge">+18%</span></div>
              <Bars />
              <p className="mini-note">Protected this week</p>
            </div>
            <div className="mini-card center">
              <Donut value={92} label="integrity" />
              <p className="mini-note">Tamper checks passing</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { n: 'STEP 1', title: 'Sign Up & Get Started', text: 'Create your account in minutes and open your Zeox dashboard — no technical setup required.' },
  { n: 'STEP 2', title: 'Pick Language & Strength', text: 'Luau, Lua, LuaJIT or FiveM. Choose Maximum, Normal or Minimum protection for your file.' },
  { n: 'STEP 3', title: 'Protect & Ship', text: 'Download the protected build and ship it. Anti Tamper keeps dumpers out of your source.' },
];

const FEATURES = [
  { cls: 'feat tall', tag: 'Anti Tamper', title: 'Intelligent Protection Engine', text: 'Integrity-bound decoding, a real VM shell and distributed rechecks. Edit one handler and the file stops decoding — no payload, no source.' },
  { cls: 'feat', tag: 'Languages', title: 'Four Runtimes, One Panel', text: 'Luau, Lua 5.1–5.4, LuaJIT and FiveM, each with its own dedicated Zeox engine.' },
  { cls: 'feat', tag: 'API', title: 'Scalable Interface', text: 'Protect from your own site or bot with a simple API key. One endpoint per language.' },
  { cls: 'feat', tag: 'Dashboard', title: 'Effortless Onboarding', text: 'Upload, protect, download. Your builds, keys and activity live in one dark dashboard.' },
  { cls: 'feat', tag: 'Insights', title: 'Actionable Insights', text: 'Track every protected build and see exactly which language and strength your users ship.' },
];

export default function App() {
  return (
    <div className="page" id="top">
      <div className="glow glow-a" aria-hidden="true" />
      <div className="glow glow-b" aria-hidden="true" />

      <header className="topbar">
        <Logo />
        <nav className="nav" aria-label="Main">
          {NAV.map((item) => (
            <a key={item} href={item === 'Features' ? '#features' : item === 'Languages' ? '#languages' : '#top'}>{item}</a>
          ))}
        </nav>
        <a className="btn-white" href="#get-started">Open Dashboard <span aria-hidden="true">→</span></a>
      </header>

      <main>
        <section className="hero">
          <span className="badge">✦ Protect your scripts, everywhere</span>
          <h1>Stronger Protection<br />Faster Builds<br />Bigger Wins</h1>
          <p className="hero-sub">Zeox obfuscates Luau, Lua, LuaJIT and FiveM with a real VM and Anti Tamper — so your source stays yours.</p>
          <a className="btn-blue" href="#get-started">Get Started</a>
          <HeroShowcase />
          <p className="supported">Supported by <strong>Discord</strong> — Partner · <strong>Vercel</strong> — Free support plan</p>
        </section>

        <section className="section" id="get-started">
          <span className="badge small">◷ How It Works</span>
          <h2>Get Started In Just Few<br />Simple Steps</h2>
          <p className="section-sub">One platform to protect it all, so your team can focus on shipping, not leaking.</p>
          <div className="steps">
            {STEPS.map((s) => (
              <article className="step" key={s.n}>
                <span className="step-tag"><i />{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </article>
            ))}
          </div>
          <div className="cta-strip">
            <p>Setup So Simple, It Just Works — Let&apos;s Set Things Up!</p>
            <a className="btn-blue" href="#features">Get Started</a>
          </div>
        </section>

        <section className="section" id="features">
          <span className="badge small">✦ Features</span>
          <h2>The Smartest Way To<br />Protect Your Workflow</h2>
          <p className="section-sub">Integrate the dashboard or the API, and keep your source aligned effortlessly.</p>
          <div className="bento" id="languages">
            {FEATURES.map((f, i) => (
              <article className={f.cls} key={f.title}>
                <span className="feat-tag">{f.tag}</span>
                {i === 0 && <div className="orb" aria-hidden="true"><span /></div>}
                {i === 1 && <Bars />}
                {i === 2 && <div className="code-chip" aria-hidden="true">POST /api/v1/luau</div>}
                {i === 4 && <Wave />}
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="footer">
        <Logo />
        <p>Zeox — Obfuscator Files. Luau · Lua · LuaJIT · FiveM</p>
        <p className="footer-dim">Supported by Discord · Vercel</p>
      </footer>
    </div>
  );
}
