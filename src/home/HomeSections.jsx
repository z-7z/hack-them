import { useEffect, useRef } from 'react';
import { DEMO_FILES, LANGUAGES, UPDATES, formatDate } from '../dashboard/data.js';
import { CountUp, Icon, PreviewBadge } from '../dashboard/shared.jsx';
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
      { threshold: 0.18 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <section
      ref={ref}
      className={`dash-card spot-card reveal-card ${className}`}
      style={{ '--i': index }}
    >
      {children}
    </section>
  );
}

function HomeSectionHead({ id, muted, strong, sub }) {
  return (
    <header className="home-section-head" id={id}>
      <h2 className="section-title">
        <span className="headline-muted">{muted}</span>{' '}
        <span className="headline-strong">{strong}</span>
      </h2>
      {sub ? <p className="section-sub">{sub}</p> : null}
    </header>
  );
}

const FEATURES = [
  {
    icon: 'layers',
    title: 'VM Virtualization',
    text: 'Your script is compiled into a custom virtual machine — there is no readable source left to steal.',
  },
  {
    icon: 'protection',
    title: 'Anti-Tamper',
    text: 'Integrity canaries and hook detection stop dumpers, loggers and tampering at runtime.',
  },
  {
    icon: 'file',
    title: 'Luau & Lua',
    text: 'Luau and Lua protected from one dashboard — LuaJIT is coming soon.',
  },
  {
    icon: 'agent',
    title: 'Zeox Agent',
    text: 'An in-site AI that edits your files, explains protection and obfuscates on request.',
  },
  {
    icon: 'key',
    title: 'API Access',
    text: 'Automate protection from your own bot or pipeline through api.zeox.xyz.',
  },
  {
    icon: 'zap',
    title: 'Fast Builds',
    text: 'Small files protect in seconds, with output kept as compact as the strength allows.',
  },
];

const STEPS = [
  {
    title: 'Upload your file',
    text: 'Drag & drop your script. Zeox detects the language from the extension automatically.',
  },
  {
    title: 'Choose strength',
    text: 'Maximum, Normal or Minimum — with Anti-Tamper, VM and string encryption options.',
  },
  {
    title: 'Download protected',
    text: 'Your protected file lands in Latest, ready to share without exposing the source.',
  },
];

const FAQS = [
  [
    'Which languages does Zeox support?',
    'Luau (.luau) and Lua (.lua) are available now. LuaJIT support is coming soon.',
  ],
  [
    'What is the difference between strengths?',
    'Maximum adds VM virtualization, Anti-Tamper and the heaviest encryption. Normal balances size and safety. Minimum keeps output smallest with light protection.',
  ],
  [
    'Is my source code stored?',
    'Files are processed for protection only. Account and file storage connect with our database launch.',
  ],
  [
    'How do I start?',
    'Create an account with Discord or email, open the dashboard, and protect your first file from the Protection tab.',
  ],
];

export default function HomeSections({ navigate, user }) {
  const successRate = Math.round(
    (DEMO_FILES.filter((file) => file.status === 'success').length / DEMO_FILES.length) * 100,
  );

  const handleSpotlight = (event) => {
    const card = event.target.closest?.('.spot-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    card.style.setProperty('--my', `${event.clientY - rect.top}px`);
  };

  return (
    <div className="home-sections" onMouseMove={handleSpotlight}>
      {/* Features */}
      <HomeSectionHead
        id="features"
        muted="Built to"
        strong="Protect."
        sub="Everything you need to ship scripts without giving away the source."
      />
      <div className="dash-grid-3 home-grid">
        {FEATURES.map((feature, index) => (
          <RevealCard key={feature.title} index={index % 3}>
            <span className="stat-icon">
              <Icon name={feature.icon} />
            </span>
            <h3 className="card-title">{feature.title}</h3>
            <p className="card-text">{feature.text}</p>
          </RevealCard>
        ))}
      </div>

      {/* Languages */}
      <HomeSectionHead
        id="languages"
        muted="Two"
        strong="Languages."
        sub="Luau and Lua today — LuaJIT is coming soon."
      />
      <div className="language-grid">
        {LANGUAGES.map((lang, index) => (
          <RevealCard
            key={lang.id}
            index={index}
            className={`language-card${lang.comingSoon ? ' language-card-soon' : ''}`}
          >
            <span className="language-ext">{lang.ext}</span>
            <h3 className="card-title">{lang.label}</h3>
            {lang.comingSoon ? (
              <span className="coming-soon-badge">Coming Soon</span>
            ) : (
              <p className="card-text">
                {DEMO_FILES.filter((file) => file.language === lang.id).length} demo builds
              </p>
            )}
          </RevealCard>
        ))}
      </div>

      {/* How it works */}
      <HomeSectionHead
        id="how"
        muted="How it"
        strong="Works."
        sub="Three steps from raw source to a protected file."
      />
      <div className="dash-grid-3 home-grid">
        {STEPS.map((step, index) => (
          <RevealCard key={step.title} index={index} className="step-card">
            <span className="step-number">{index + 1}</span>
            <h3 className="card-title">{step.title}</h3>
            <p className="card-text">{step.text}</p>
          </RevealCard>
        ))}
      </div>

      {/* Dashboard / Agent preview */}
      <HomeSectionHead
        muted="Inside"
        strong="Zeox."
        sub="A dashboard for your files, and an Agent that works on them with you."
      />
      <div className="dash-grid-2 home-grid">
        <RevealCard index={0} className="preview-card">
          <div className="card-head">
            <h3>Dashboard</h3>
            <PreviewBadge />
          </div>
          <div className="mini-stats">
            <span>
              <strong>
                <CountUp value={DEMO_FILES.length} />
              </strong>
              files protected
            </span>
            <span>
              <strong>
                <CountUp value={successRate} suffix="%" />
              </strong>
              success rate
            </span>
            <span>
              <strong>
                <CountUp value={LANGUAGES.filter((lang) => !lang.comingSoon).length} />
              </strong>
              languages
            </span>
          </div>
          <div className="mini-bars" aria-hidden="true">
            {[42, 68, 50, 84, 60, 96, 74, 88, 56, 100, 70, 92].map((height, index) => (
              <span key={index} style={{ '--h': height / 100, '--i': index }} />
            ))}
          </div>
          <InternalLink
            to={user ? '/dashboard' : '/login'}
            navigate={navigate}
            className="btn btn-dark btn-small dash-cta"
          >
            Open Dashboard
          </InternalLink>
        </RevealCard>

        <RevealCard index={1} className="preview-card">
          <div className="card-head">
            <h3>Zeox Agent</h3>
            <PreviewBadge>AI</PreviewBadge>
          </div>
          <div className="mini-chat">
            <p className="mini-msg mini-msg-user">Edit my script and protect it with Maximum.</p>
            <p className="mini-msg">
              Done — cleaned the code, applied VM + Anti-Tamper, and saved it to Latest.
            </p>
          </div>
          <InternalLink
            to={user ? '/dashboard/agent' : '/login'}
            navigate={navigate}
            className="btn btn-light btn-small"
          >
            <Icon name="agent" className="dash-icon dash-icon-sm" /> Try the Agent
          </InternalLink>
        </RevealCard>
      </div>

      {/* Updates */}
      <HomeSectionHead
        id="updates"
        muted="Latest"
        strong="Updates."
        sub="The protection engine keeps getting stronger."
      />
      <div className="dash-grid-3 home-grid">
        {UPDATES.slice(0, 3).map((update, index) => (
          <RevealCard key={update.version} index={index}>
            <div className="timeline-meta">
              <span className="version-pill">{update.version}</span>
              <time dateTime={update.date}>{formatDate(update.date)}</time>
            </div>
            <h3 className="card-title">{update.title}</h3>
            <p className="card-text">{update.changes[0]}</p>
          </RevealCard>
        ))}
      </div>

      {/* FAQ */}
      <HomeSectionHead id="faq" muted="Questions," strong="Answered." />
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
        <h2 className="section-title">
          <span className="headline-muted">Protect your</span>{' '}
          <span className="headline-strong">Files Today.</span>
        </h2>
        <p className="section-sub final-cta-sub">
          Join Zeox, open the dashboard, and protect your first file in minutes.
        </p>
        <div className="final-cta-actions">
          <InternalLink
            to={user ? '/dashboard' : '/login'}
            navigate={navigate}
            className="btn btn-dark btn-cta final-cta-btn"
          >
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
