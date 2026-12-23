import { useEffect, useRef } from 'react';
import { LANGUAGES, UPDATES, formatDate } from '../dashboard/data.js';
import { CountUp, Icon } from '../dashboard/shared.jsx';
import { DiscordIcon, InternalLink } from '../components/ui.jsx';

// بطاقة تظهر عند التمرير إليها (IntersectionObserver) مع spotlight عند hover
function RevealCard({ index = 0, className = '', children }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.classList.add('reveal-show');
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-show');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <section ref={ref} className={`dash-card spot-card reveal-card ${className}`} style={{ '--i': index }}>
      {children}
    </section>
  );
}

function HomeSectionHead({ id, eyebrow, muted, strong, sub }) {
  return (
    <header className="home-section-head" id={id}>
      {eyebrow ? <span className="section-eyebrow">{eyebrow}</span> : null}
      <h2 className="section-title">
        <span className="headline-muted">{muted}</span>{' '}
        <span className="headline-strong">{strong}</span>
      </h2>
      {sub ? <p className="section-sub">{sub}</p> : null}
    </header>
  );
}

function PointList({ points }) {
  return (
    <ul className="point-list">
      {points.map((point) => (
        <li key={point}>
          <Icon name="check" className="dash-icon dash-icon-sm" />
          <span>{point}</span>
        </li>
      ))}
    </ul>
  );
}

const FEATURES = [
  {
    icon: 'layers', title: 'VM Virtualization', wide: true,
    text: 'Your script is compiled into a custom virtual machine with its own instruction set, so there is no readable source left to copy, dump or resell.',
    points: ['Custom opcode map per build', 'Control flow flattened into the VM', 'Constants folded into the VM key'],
  },
  {
    icon: 'protection', title: 'Anti-Tamper',
    text: 'Integrity canaries and hook detection watch the runtime while your file executes.',
    points: ['Dump and logger detection', 'Print / buffer hook checks', 'Tamper response built in'],
  },
  {
    icon: 'key', title: 'String Encryption',
    text: 'Every string constant is encrypted with its own keystream, so names, URLs and keys never sit in plain text.',
    points: ['Per-string keystream', 'No shared fixed key', 'Decoded only at runtime'],
  },
  {
    icon: 'agent', title: 'Zeox Agent',
    text: 'An in-site AI that edits your files, explains protection in plain words and protects on request.',
    points: ['Attach a script and ask', 'Clean-ups before protection', 'Strength advice per file'],
  },
  {
    icon: 'chart', title: 'Dashboard & History', wide: true,
    text: 'Every build is saved to your account: activity, success rate, plan usage, language mix and your latest protected files — searchable, filterable and downloadable.',
    points: ['Real per-user statistics', 'Latest files with signed downloads', 'Settings synced across devices'],
  },
  {
    icon: 'zap', title: 'API Access',
    text: 'Automate protection from your own bot or pipeline through api.zeox.xyz with hashed API keys.',
    points: ['Hashed keys, shown once', 'Plan limits enforced', 'Queued builds with status'],
  },
];

const STRENGTHS = [
  {
    name: 'Maximum', tag: 'Strongest',
    text: 'Everything on: VM virtualization, Anti-Tamper, string encryption and a random VM build. For paid scripts and anything you cannot afford to leak.',
    points: ['VM + Anti-Tamper + encryption', 'Random opcode map', 'Largest output, hardest to reverse'],
  },
  {
    name: 'Normal', tag: 'Balanced',
    text: 'The everyday choice. Full VM and encryption with a lighter integrity layer, keeping output size and start-up time sensible.',
    points: ['VM + string encryption', 'Core integrity checks', 'Balanced size and safety'],
  },
  {
    name: 'Minimum', tag: 'Smallest',
    text: 'Light protection for small utilities and loaders where size matters more than depth. Still no plain-text source.',
    points: ['Light VM wrapping', 'Encrypted constants', 'Smallest output'],
  },
];

const LANGUAGE_DETAILS = {
  luau: {
    text: 'Built for Luau first: typed code, Roblox APIs and executor runtimes are handled by the pipeline.',
    points: ['.luau files, auto-detected', 'Maximum / Normal / Minimum', 'VM + Anti-Tamper options'],
  },
  lua: {
    text: 'Plain Lua scripts get the same dashboard, strengths and history as Luau — one workflow for both.',
    points: ['.lua files, auto-detected', 'Same protection options', 'Saved to Latest with status'],
  },
  luajit: {
    text: 'LuaJIT support is in the works. The dashboard already reserves its place — it unlocks here the day the engine lands.',
    points: ['Engine in development', 'Same strengths planned', 'No action needed from you'],
  },
};

const STEPS = [
  {
    title: 'Upload your file',
    text: 'Drag & drop a .luau or .lua script into Protection. Zeox reads the file, detects the language from the extension and checks your plan limits before anything runs.',
    points: ['Drag & drop or browse', 'Automatic language detection', 'Clear errors for unsupported files'],
  },
  {
    title: 'Choose strength & options',
    text: 'Pick Maximum, Normal or Minimum, then toggle Anti-Tamper, VM Virtualization, String Encryption and Random VM Build. Your defaults are remembered in Settings.',
    points: ['Three strengths, explained', 'Four protection options', 'Defaults saved to your account'],
  },
  {
    title: 'Download protected',
    text: 'The build is queued, protected by the engine and saved to Latest with its status, size and language — ready to download through a private signed link.',
    points: ['Queued → processing → protected', 'Private signed downloads', 'Full history in Latest'],
  },
];

const FAQS = [
  ['Which languages does Zeox support?',
   'Luau (.luau) and Lua (.lua) are available now, with automatic detection from the file extension. LuaJIT support is coming soon and already has its place reserved in the dashboard.'],
  ['What is the difference between strengths?',
   'Maximum turns everything on — VM virtualization, Anti-Tamper, string encryption and a random VM build — for the hardest output to reverse. Normal balances size and safety for everyday scripts. Minimum keeps output smallest with light protection for utilities and loaders.'],
  ['Is my source code stored?',
   'Your uploaded file and its protected output are stored privately under your account so you can download them again from Latest. Storage is private, access is restricted to your user, and downloads use short-lived signed links.'],
  ['What does the Agent do?',
   'The Zeox Agent lives inside the dashboard: attach a script and ask it to edit the code, explain protection options in plain words, or protect the file for you with a chosen strength.'],
  ['How do I start?',
   'Create an account with Discord or email, open the dashboard, and protect your first file from the Protection tab. The Free plan includes 100 files a month up to 5 MB each.'],
  ['Can I automate protection?',
   'Yes — create an API key in the dashboard and call api.zeox.xyz from your bot or pipeline. Keys are stored hashed and shown only once at creation.'],
];

export default function HomeSections({ navigate, user }) {
  const dashTarget = user ? '/dashboard' : '/login';
  const handleSpotlight = (event) => {
    const card = event.target.closest?.('.spot-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    card.style.setProperty('--my', `${event.clientY - rect.top}px`);
  };

  return (
    <div className="home-sections" onMouseMove={handleSpotlight}>
      {/* معاينة Dashboard حقيقية الشكل تحت الـhero مباشرة */}
      <RevealCard index={0} className="hero-preview">
        <div className="hero-preview-bar" aria-hidden="true">
          <span className="preview-dot" /><span className="preview-dot" /><span className="preview-dot" />
          <span className="hero-preview-url">zeox.xyz/dashboard</span>
        </div>
        <div className="hero-preview-body">
          <aside className="hero-preview-side" aria-hidden="true">
            <strong>Zeox</strong>
            <span className="preview-nav preview-nav-active">Dashboard</span>
            <span className="preview-nav">Settings</span>
            <span className="preview-nav">Protection</span>
            <span className="preview-nav">Latest</span>
            <span className="preview-nav">Agent</span>
          </aside>
          <div className="hero-preview-main">
            <div className="mini-stats">
              <span><strong><CountUp value={128} /></strong>files protected</span>
              <span><strong><CountUp value={96} suffix="%" /></strong>success rate</span>
              <span><strong>Luau · Lua</strong>languages live</span>
            </div>
            <div className="mini-bars" aria-hidden="true">
              {[42, 68, 50, 84, 60, 96, 74, 88, 56, 100, 70, 92, 64, 80].map((height, index) => (
                <span key={index} style={{ '--h': height / 100, '--i': index }} />
              ))}
            </div>
            <ul className="preview-files" aria-hidden="true">
              <li><span>main.zeox.luau</span><em>Protected · Maximum</em></li>
              <li><span>loader.zeox.lua</span><em>Protected · Normal</em></li>
            </ul>
          </div>
        </div>
      </RevealCard>

      {/* Features — bento */}
      <HomeSectionHead
        id="features" eyebrow="Features"
        muted="Built to" strong="Protect."
        sub="Everything you need to ship scripts without giving away the source — protection, history, an Agent and an API in one dashboard."
      />
      <div className="bento-grid">
        {FEATURES.map((feature, index) => (
          <RevealCard key={feature.title} index={index % 3} className={`feature-card${feature.wide ? ' bento-wide' : ''}`}>
            <span className="stat-icon"><Icon name={feature.icon} /></span>
            <h3 className="card-title">{feature.title}</h3>
            <p className="card-text">{feature.text}</p>
            <PointList points={feature.points} />
          </RevealCard>
        ))}
      </div>

      {/* Protection strengths */}
      <HomeSectionHead
        id="protection" eyebrow="Protection"
        muted="Choose your" strong="Strength."
        sub="Three strengths, four options — from the smallest loader to a paid script that must never leak."
      />
      <div className="dash-grid-3 home-grid">
        {STRENGTHS.map((strength, index) => (
          <RevealCard key={strength.name} index={index} className={`strength-card${index === 0 ? ' strength-card-hero' : ''}`}>
            <div className="card-head">
              <h3 className="card-title">{strength.name}</h3>
              <span className="chip chip-static">{strength.tag}</span>
            </div>
            <p className="card-text">{strength.text}</p>
            <PointList points={strength.points} />
            <InternalLink to={user ? '/dashboard/protection' : '/login'} navigate={navigate} className="text-link">
              Protect with {strength.name} →
            </InternalLink>
          </RevealCard>
        ))}
      </div>

      {/* Languages */}
      <HomeSectionHead
        id="languages" eyebrow="Languages"
        muted="Two" strong="Languages."
        sub="Luau and Lua today — LuaJIT is coming soon."
      />
      <div className="language-grid">
        {LANGUAGES.map((lang, index) => (
          <RevealCard key={lang.id} index={index} className={`language-card${lang.comingSoon ? ' language-card-soon' : ''}`}>
            <span className="language-ext">{lang.ext}</span>
            <h3 className="card-title">{lang.label}</h3>
            {lang.comingSoon ? <span className="coming-soon-badge">Coming Soon</span> : <span className="chip chip-static">Available</span>}
            <p className="card-text">{LANGUAGE_DETAILS[lang.id].text}</p>
            <PointList points={LANGUAGE_DETAILS[lang.id].points} />
          </RevealCard>
        ))}
      </div>

      {/* How it works */}
      <HomeSectionHead
        id="how" eyebrow="Workflow"
        muted="How it" strong="Works."
        sub="Three steps from raw source to a protected file — no setup, no local tools."
      />
      <div className="dash-grid-3 home-grid">
        {STEPS.map((step, index) => (
          <RevealCard key={step.title} index={index} className="step-card">
            <span className="step-number">{index + 1}</span>
            <h3 className="card-title">{step.title}</h3>
            <p className="card-text">{step.text}</p>
            <PointList points={step.points} />
          </RevealCard>
        ))}
      </div>

      {/* Dashboard / Agent */}
      <HomeSectionHead
        id="agent" eyebrow="Inside Zeox"
        muted="Dashboard &" strong="Agent."
        sub="A dashboard for your files, and an Agent that works on them with you."
      />
      <div className="dash-grid-2 home-grid">
        <RevealCard index={0} className="preview-card">
          <div className="card-head">
            <h3>Your protection, at a glance</h3>
            <span className="chip chip-static">Dashboard</span>
          </div>
          <p className="card-text">
            Real per-user statistics from your account: files protected, this month against your
            plan limit, success rate, protected size, activity over 7 or 30 days and your
            Luau/Lua mix — plus recent builds with live status.
          </p>
          <PointList points={['Activity chart and plan usage', 'Latest files, searchable and filterable', 'Settings synced across devices']} />
          <InternalLink to={dashTarget} navigate={navigate} className="btn btn-dark btn-small dash-cta">
            Open Dashboard
          </InternalLink>
        </RevealCard>

        <RevealCard index={1} className="preview-card">
          <div className="card-head">
            <h3>Zeox Agent</h3>
            <span className="chip chip-static">AI</span>
          </div>
          <div className="mini-chat">
            <p className="mini-msg mini-msg-user">Edit my script and protect it with Maximum.</p>
            <p className="mini-msg">Done — cleaned the code, applied VM + Anti-Tamper, and saved it to Latest.</p>
            <p className="mini-msg mini-msg-user">Which strength should I choose?</p>
            <p className="mini-msg">Maximum for paid scripts, Normal for everyday builds, Minimum for small loaders.</p>
          </div>
          <div className="agent-chips" aria-hidden="true">
            <span>Protect with Maximum</span><span>Explain Anti-Tamper</span><span>Edit my script</span>
          </div>
          <InternalLink to={user ? '/dashboard/agent' : '/login'} navigate={navigate} className="btn btn-light btn-small">
            <Icon name="agent" className="dash-icon dash-icon-sm" /> Try the Agent
          </InternalLink>
        </RevealCard>
      </div>

      {/* Updates */}
      <HomeSectionHead
        id="updates" eyebrow="Changelog"
        muted="Latest" strong="Updates."
        sub="The protection engine keeps getting stronger."
      />
      <div className="dash-grid-3 home-grid">
        {UPDATES.slice(0, 3).map((update, index) => (
          <RevealCard key={update.version} index={index} className="update-card">
            <div className="timeline-meta">
              <span className="version-pill">{update.version}</span>
              <span className="chip chip-static">{update.tag}</span>
              <time dateTime={update.date}>{formatDate(update.date)}</time>
            </div>
            <h3 className="card-title">{update.title}</h3>
            <PointList points={update.changes} />
          </RevealCard>
        ))}
      </div>

      {/* FAQ */}
      <HomeSectionHead id="faq" eyebrow="FAQ" muted="Questions," strong="Answered." />
      <RevealCard index={0} className="faq-card">
        <div className="faq-list">
          {FAQS.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </RevealCard>

      {/* Final CTA */}
      <RevealCard index={0} className="final-cta">
        <span className="section-eyebrow">Get started</span>
        <h2 className="section-title">
          <span className="headline-muted">Protect your</span>{' '}
          <span className="headline-strong">Files Today.</span>
        </h2>
        <p className="section-sub final-cta-sub">
          Join Zeox, open the dashboard, and protect your first Luau or Lua file in minutes.
          Free plan included — 100 files a month, no card required.
        </p>
        <div className="final-cta-actions">
          <InternalLink to={dashTarget} navigate={navigate} className="btn btn-dark btn-cta final-cta-btn">
            Open Dashboard
          </InternalLink>
          <a className="btn btn-light btn-cta final-cta-btn btn-discord" href="#">
            <DiscordIcon className="discord-icon" />
            Join Discord
          </a>
        </div>
      </RevealCard>
    </div>
  );
}
