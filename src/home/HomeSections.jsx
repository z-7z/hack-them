import { useEffect, useRef } from 'react';
import { LANGUAGES, UPDATES, formatDate } from '../dashboard/data.js';
import { CountUp, Icon } from '../dashboard/shared.jsx';
import { DiscordIcon, InternalLink } from '../components/ui.jsx';

// بطاقة مسطحة تظهر عند التمرير إليها (IntersectionObserver)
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
    <section ref={ref} className={`dash-card reveal-card ${className}`} style={{ '--i': index }}>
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
    icon: 'agent', title: 'Zeno — Lua AI Agent', wide: true,
    text: 'A specialized AI Agent for Luau, Lua, FiveM and LuaJIT: write systems, edit attached files, explain errors, create downloadable files and plan your next step.',
    points: ['Luau, Lua, FiveM & LuaJIT specialist', 'Attach files, Variables Box, file replies', 'Zen S, Zen B and Zen U models'],
  },
  {
    icon: 'layers', title: 'VM Virtualization',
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
    icon: 'chart', title: 'Dashboard & History', wide: true,
    text: 'Your Zeno workspace keeps chats, files and builds together: activity, plan usage, language mix and latest protected files — searchable, filterable and downloadable.',
    points: ['Real per-user statistics', 'Latest files with signed downloads', 'Settings synced across devices'],
  },
  {
    icon: 'zap', title: 'API Access',
    text: 'Automate Zeno and protection tools from your own bot or pipeline through api.zeox.xyz with hashed API keys.',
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
    text: 'Typed Luau, Roblox APIs, services, remotes and executor runtimes — Zeno writes it and the protection tool ships it.',
    points: ['.luau files, auto-detected', 'Maximum / Normal / Minimum', 'VM + Anti-Tamper options'],
  },
  lua: {
    text: 'Plain Lua across 5.1–5.4 with the same Zeno workspace, strengths and history — one workflow for every runtime.',
    points: ['.lua files, auto-detected', 'Same protection options', 'Saved to Latest with status'],
  },
  fivem: {
    text: 'FiveM resources with CitizenFX natives, exports, events and client/server structure — Zeno builds them and the protection tool keeps the host environment intact.',
    points: ['Client & server resources', 'CitizenFX natives and exports', 'Backtick hash syntax supported'],
  },
  luajit: {
    text: 'LuaJIT scripts with the bit library and FFI-aware guidance, plus the same protection strengths and Anti-Tamper.',
    points: ['.lua files for LuaJIT', 'Native bit library awareness', 'Maximum / Normal / Minimum'],
  },
};

const STEPS = [
  {
    title: 'Ask Zeno',
    text: 'Describe the Luau, Lua, FiveM or LuaJIT system you want, or attach existing files and variables. Zeno plans the work and shows each task as it runs.',
    points: ['Attach files or paste code', 'Variables Box for exact values', 'Visible task steps, no black box'],
  },
  {
    title: 'Edit & create files',
    text: 'Zeno writes and edits code, explains errors, creates downloadable files and iterates with you until the script does what you asked.',
    points: ['Edits with diffs you can review', 'Downloadable file replies', 'Follow-ups and history saved'],
  },
  {
    title: 'Protect & ship',
    text: 'When the script is ready, use the built-in Protection tool — VM virtualization, Anti-Tamper and string encryption — and download from Latest.',
    points: ['Maximum / Normal / Minimum', 'Four languages, one workspace', 'Private signed downloads'],
  },
];

const FAQS = [
  ['Which languages does Zeno specialize in?',
   'Luau, Lua, FiveM (CitizenFX) and LuaJIT. Zeno writes, edits and explains code for all four, and the built-in Protection tool protects files for each runtime.'],
  ['What is the difference between strengths?',
   'Maximum turns everything on — VM virtualization, Anti-Tamper, string encryption and a random VM build — for the hardest output to reverse. Normal balances size and safety for everyday scripts. Minimum keeps output smallest with light protection for utilities and loaders.'],
  ['Is my source code stored?',
   'Your uploaded file and its protected output are stored privately under your account so you can download them again from Latest. Storage is private, access is restricted to your user, and downloads use short-lived signed links.'],
  ['What does Zeno do?',
   'Zeno is the main product: a specialized AI Agent that writes Luau, Lua, FiveM and LuaJIT systems, edits attached files, explains errors, creates downloadable files and uses the Protection tool when you are ready to ship.'],
  ['How do I start?',
   'Create an account with Discord or email and open Zeno. Ask for a script, attach a file, or protect a build with the built-in tools. The Free plan is included.'],
  ['Can I automate protection?',
   'Yes — create an API key in the dashboard and call the Zeno and protection APIs at api.zeox.xyz from your bot or pipeline. Keys are stored hashed and shown only once at creation.'],
];

export default function HomeSections({ navigate, user }) {
  const dashTarget = user ? '/dashboard' : '/login';
  return (
    <div className="home-sections">
      {/* معاينة Dashboard حقيقية الشكل تحت الـhero مباشرة */}
      <RevealCard index={0} className="hero-preview">
        <div className="hero-preview-bar" aria-hidden="true">
          <span className="preview-dot" /><span className="preview-dot" /><span className="preview-dot" />
          <span className="hero-preview-url">zeox.xyz/dashboard</span>
        </div>
        <div className="hero-preview-body">
          <aside className="hero-preview-side" aria-hidden="true">
            <strong>Zeox</strong>
            <span className="preview-nav preview-nav-active">Zeno</span>
            <span className="preview-nav">Dashboard</span>
            <span className="preview-nav">Protection</span>
            <span className="preview-nav">Latest</span>
            <span className="preview-nav">Settings</span>
          </aside>
          <div className="hero-preview-main">
            <div className="mini-stats">
              <span><strong><CountUp value={128} /></strong>scripts built &amp; protected</span>
              <span><strong><CountUp value={96} suffix="%" /></strong>success rate</span>
              <span><strong>Luau · Lua · FiveM · LuaJIT</strong>specialist languages</span>
            </div>
            <div className="mini-bars" aria-hidden="true">
              {[42, 68, 50, 84, 60, 96, 74, 88, 56, 100, 70, 92, 64, 80].map((height, index) => (
                <span key={index} style={{ '--h': height / 100, '--i': index }} />
              ))}
            </div>
            <ul className="preview-files" aria-hidden="true">
              <li><span>main.zeox.luau</span><em>Protected · Maximum</em></li>
              <li><span>client.zeox.lua</span><em>FiveM · Protected</em></li>
            </ul>
          </div>
        </div>
      </RevealCard>

      {/* Features — bento */}
      <HomeSectionHead
        id="features" eyebrow="Features"
        muted="Built to" strong="Build."
        sub="Zeno first: a specialized Agent for Luau, Lua, FiveM and LuaJIT, with protection, history and an API as built-in tools."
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
        id="protection" eyebrow="Protection tool"
        muted="Choose your" strong="Strength."
        sub="A built-in tool inside the Agent experience — three strengths and four options, from the smallest loader to a paid script that must never leak."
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
        muted="Four" strong="Languages."
        sub="Luau, Lua, FiveM and LuaJIT — Zeno specializes in all four."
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
        sub="Three steps from an idea to a shipped script — ask, edit, then protect."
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
        muted="Meet" strong="Zeno."
        sub="The Agent is the product. The dashboard and Protection are its tools."
      />
      <div className="dash-grid-2 home-grid">
        <RevealCard index={0} className="preview-card">
          <div className="card-head">
            <h3>Your workspace, at a glance</h3>
            <span className="chip chip-static">Dashboard</span>
          </div>
          <p className="card-text">
            Real per-user statistics from your account: files protected, this month against your
            plan limit, success rate, protected size, activity over 7 or 30 days and your
            Luau/Lua/FiveM/LuaJIT mix — plus recent builds with live status.
          </p>
          <PointList points={['Activity chart and plan usage', 'Latest files, searchable and filterable', 'Settings synced across devices']} />
          <InternalLink to={dashTarget} navigate={navigate} className="btn btn-dark btn-small dash-cta">
            Open Dashboard
          </InternalLink>
        </RevealCard>

        <RevealCard index={1} className="preview-card">
          <div className="card-head">
            <h3 className="agent-card-title">
              <span className="agent-title-mark" aria-hidden="true">
                <Icon name="agent" className="agent-title-logo" />
              </span>
              Zeno
            </h3>
            <span className="chip chip-static">AI</span>
          </div>
          <div className="mini-chat">
            <p className="mini-msg mini-msg-user">Build a FiveM garage system and attach the files.</p>
            <p className="mini-msg">Done — created client.lua and server.lua, tested the events, and attached both files.</p>
            <p className="mini-msg mini-msg-user">Now protect it with Maximum.</p>
            <p className="mini-msg">Protected with VM + Anti-Tamper and saved to Latest for download.</p>
          </div>
          <div className="agent-chips" aria-hidden="true">
            <span>Build a Luau system</span><span>Fix my FiveM resource</span><span>Protect with Maximum</span>
          </div>
          <InternalLink to={user ? '/dashboard/agent' : '/login'} navigate={navigate} className="btn btn-light btn-small">
            <Icon name="agent" className="dash-icon dash-icon-sm" /> Try Zeno
          </InternalLink>
        </RevealCard>
      </div>

      {/* Updates */}
      <HomeSectionHead
        id="updates" eyebrow="Changelog"
        muted="Latest" strong="Updates."
        sub="Zeno and its tools keep getting stronger."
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
          <span className="headline-muted">Build with</span>{' '}
          <span className="headline-strong">Zeno Today.</span>
        </h2>
        <p className="section-sub final-cta-sub">
          Join Zeox and ask Zeno for your first Luau, Lua, FiveM or LuaJIT script in minutes.
          Free plan included — no card required.
        </p>
        <div className="final-cta-actions">
          <InternalLink to={user ? '/dashboard/agent' : '/login'} navigate={navigate} className="btn btn-dark btn-cta final-cta-btn">
            Try Zeno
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
