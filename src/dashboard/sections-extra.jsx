import { useEffect, useRef, useState } from 'react';
import { AGENT_SUGGESTIONS, DOCS, LANGUAGES, PLAN, formatBytes } from './data.js';
import { Card, Icon, PreviewBadge, SectionHead } from './shared.jsx';
import { DiscordIcon, InternalLink } from '../components/ui.jsx';

/* ================= About Us ================= */

export function AboutSection({ ctx }) {
  const { navigate } = ctx;
  const pillars = [
    {
      icon: 'protection',
      title: 'VM Virtualization',
      text: 'Your code is compiled into a custom virtual machine with a unique opcode map per build.',
    },
    {
      icon: 'zap',
      title: 'Anti-Tamper',
      text: 'Integrity canaries and hook detection stop dumpers from reading your protected files.',
    },
    {
      icon: 'layers',
      title: 'Luau & Lua',
      text: 'Luau and Lua protected from one dashboard — LuaJIT is coming soon.',
    },
  ];
  return (
    <>
      <SectionHead
        muted="About"
        strong="Zeox."
        sub="Zeox Obfuscator Files protects your scripts so you can share them without giving away the source."
      />
      <div className="dash-grid-3">
        {pillars.map((pillar, index) => (
          <Card key={pillar.title} index={index + 1}>
            <span className="stat-icon">
              <Icon name={pillar.icon} />
            </span>
            <h2 className="card-title">{pillar.title}</h2>
            <p className="card-text">{pillar.text}</p>
          </Card>
        ))}
      </div>
      <Card index={4}>
        <div className="card-head">
          <h2>Supported languages</h2>
        </div>
        <div className="chip-row">
          {LANGUAGES.map((lang) => (
            <span
              key={lang.id}
              className={`chip chip-static${lang.comingSoon ? ' chip-soon' : ''}`}
            >
              {lang.label} <span className="chip-ext">{lang.ext}</span>
              {lang.comingSoon ? <span className="chip-soon-badge">Coming Soon</span> : null}
            </span>
          ))}
        </div>
        <div className="about-links">
          <a href="https://zeox.xyz">zeox.xyz</a>
          <a href="https://get.zeox.xyz">get.zeox.xyz</a>
          <a href="https://api.zeox.xyz">api.zeox.xyz</a>
        </div>
        <div className="about-foot">
          <span className="powered-badge powered-badge-inline">
            <DiscordIcon className="discord-icon" />
            Powered by Discord
          </span>
          <InternalLink to="/dashboard/protection" navigate={navigate} className="btn btn-dark btn-small dash-cta">
            Protect a file
          </InternalLink>
        </div>
      </Card>
    </>
  );
}

/* ================= Docs ================= */

export function DocsSection() {
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState(DOCS[0].id);
  const visible = DOCS.filter(
    (doc) =>
      doc.title.toLowerCase().includes(query.toLowerCase()) ||
      doc.body.toLowerCase().includes(query.toLowerCase()),
  );
  const active = visible.find((doc) => doc.id === activeId) || visible[0];

  return (
    <>
      <SectionHead muted="Zeox" strong="Docs." sub="Everything you need to protect your first file." />
      <div className="docs-layout">
        <Card index={1} className="docs-nav-card">
          <label className="search-box">
            <Icon name="search" className="dash-icon dash-icon-sm" />
            <input
              type="search"
              placeholder="Search docs…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search docs"
            />
          </label>
          <nav className="docs-nav" aria-label="Documentation sections">
            {visible.map((doc) => (
              <button
                key={doc.id}
                type="button"
                className={active?.id === doc.id ? 'docs-nav-active' : ''}
                aria-current={active?.id === doc.id ? 'true' : undefined}
                onClick={() => setActiveId(doc.id)}
              >
                {doc.title}
              </button>
            ))}
            {visible.length === 0 ? <p className="card-text">No docs match your search.</p> : null}
          </nav>
        </Card>
        {active ? (
          <Card index={2} className="docs-body-card" key={active.id}>
            <h2 className="docs-title">{active.title}</h2>
            <p className="card-text docs-text">{active.body}</p>
            {active.id === 'api' ? (
              <pre className="code-block">{`POST https://api.zeox.xyz/protect
Authorization: Bearer <your-api-key>
{ "language": "luau", "strength": "Maximum" }`}</pre>
            ) : null}
            {active.id === 'strength' ? (
              <ul className="change-list">
                <li>Maximum — VM + Anti-Tamper + heaviest encryption</li>
                <li>Normal — balanced size and safety</li>
                <li>Minimum — smallest output, light protection</li>
              </ul>
            ) : null}
          </Card>
        ) : null}
      </div>
    </>
  );
}

/* ================= Agent ================= */

const AGENT_REPLY =
  'Preview — the Zeox Agent model is not connected yet. Once it launches I will be able to edit your files, explain protection options, and obfuscate scripts right from this chat.';

export function AgentSection() {
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'agent',
      text: 'Hi, I am the Zeox Agent. Attach a script and ask me to edit it, explain protection, or obfuscate it for you.',
    },
  ]);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [typing, setTyping] = useState(false);
  const fileRef = useRef(null);
  const scrollRef = useRef(null);
  const nextId = useRef(2);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  const send = (text) => {
    const trimmed = text.trim();
    if (!trimmed && !attachment) return;
    const userMessage = {
      id: nextId.current++,
      role: 'user',
      text: trimmed || 'Please look at my file.',
      attachment: attachment
        ? { name: attachment.name, size: attachment.size }
        : null,
    };
    setMessages((current) => [...current, userMessage]);
    setInput('');
    setAttachment(null);
    setTyping(true);
    window.setTimeout(() => {
      setTyping(false);
      setMessages((current) => [
        ...current,
        { id: nextId.current++, role: 'agent', text: AGENT_REPLY },
      ]);
    }, 900);
  };

  return (
    <>
      <SectionHead
        muted="Zeox"
        strong="Agent."
        sub="Your in-site AI for editing and protecting files. Model connection is coming soon."
      >
        <PreviewBadge>Model offline</PreviewBadge>
      </SectionHead>

      <Card index={1} className="agent-card">
        <div className="agent-messages" ref={scrollRef} aria-live="polite">
          {messages.map((message) => (
            <div key={message.id} className={`agent-msg agent-msg-${message.role}`}>
              {message.role === 'agent' ? (
                <span className="agent-avatar" aria-hidden="true">
                  <Icon name="agent" className="dash-icon dash-icon-sm" />
                </span>
              ) : null}
              <div className="agent-bubble">
                {message.attachment ? (
                  <span className="agent-attachment">
                    <Icon name="file" className="dash-icon dash-icon-sm" />
                    {message.attachment.name} · {formatBytes(message.attachment.size)}
                  </span>
                ) : null}
                <p>{message.text}</p>
              </div>
            </div>
          ))}
          {typing ? (
            <div className="agent-msg agent-msg-agent">
              <span className="agent-avatar" aria-hidden="true">
                <Icon name="agent" className="dash-icon dash-icon-sm" />
              </span>
              <div className="agent-bubble agent-typing" aria-label="Agent is typing">
                <span />
                <span />
                <span />
              </div>
            </div>
          ) : null}
        </div>

        <div className="chip-row agent-suggestions">
          {AGENT_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="chip"
              onClick={() => send(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>

        {attachment ? (
          <p className="agent-attached">
            <Icon name="file" className="dash-icon dash-icon-sm" />
            {attachment.name} · {formatBytes(attachment.size)}
            <button type="button" className="text-link" onClick={() => setAttachment(null)}>
              Remove
            </button>
          </p>
        ) : null}

        <form
          className="agent-input-row"
          onSubmit={(event) => {
            event.preventDefault();
            send(input);
          }}
        >
          <button
            type="button"
            className="icon-btn"
            aria-label="Attach a file"
            onClick={() => fileRef.current?.click()}
          >
            <Icon name="paperclip" />
          </button>
          <input
            ref={fileRef}
            type="file"
            className="visually-hidden"
            accept=".lua,.luau,.txt"
            aria-label="Attach a file for the agent"
            onChange={(event) => setAttachment(event.target.files?.[0] || null)}
          />
          <input
            type="text"
            value={input}
            placeholder="Ask the Agent to edit or protect a file…"
            aria-label="Message the Zeox Agent"
            onChange={(event) => setInput(event.target.value)}
          />
          <button type="submit" className="btn btn-dark btn-small dash-cta" aria-label="Send message">
            <Icon name="send" className="dash-icon dash-icon-sm" />
            <span className="send-label">Send</span>
          </button>
        </form>
        <p className="card-foot">
          Preview — replies are local placeholders until the Agent API is connected.
        </p>
      </Card>
    </>
  );
}

/* ================= API Keys ================= */

const DEMO_KEYS = [
  { id: 'key-1', name: 'Main bot', prefix: 'zeox_live_••••••••4f2a', created: '2026-12-10' },
  { id: 'key-2', name: 'Testing', prefix: 'zeox_test_••••••••9b71', created: '2026-12-18' },
];

export function ApiKeysSection({ ctx }) {
  const { settings } = ctx;
  const [keys, setKeys] = useState(DEMO_KEYS);
  const [name, setName] = useState('');
  const [revealed, setRevealed] = useState({});
  const [notice, setNotice] = useState(null);

  const createKey = (event) => {
    event.preventDefault();
    const label = name.trim() || 'Untitled key';
    const suffix = Math.random().toString(16).slice(2, 6);
    setKeys((current) => [
      {
        id: `key-${Date.now()}`,
        name: label,
        prefix: `zeox_live_••••••••${suffix}`,
        created: new Date().toISOString().slice(0, 10),
      },
      ...current,
    ]);
    setName('');
    setNotice('Preview key created locally — real keys are issued by api.zeox.xyz.');
  };

  const removeKey = (key) => {
    if (settings.confirmDelete && !window.confirm(`Delete API key "${key.name}"?`)) return;
    setKeys((current) => current.filter((item) => item.id !== key.id));
    setNotice(`Deleted "${key.name}" locally (Preview).`);
  };

  return (
    <>
      <SectionHead
        muted="API"
        strong="Keys."
        sub="Keys for api.zeox.xyz. Preview only — no real keys are issued yet."
      />
      <Card index={1}>
        <form className="inline-form" onSubmit={createKey}>
          <div className="field field-grow">
            <label htmlFor="key-name">New key name</label>
            <input
              id="key-name"
              type="text"
              placeholder="e.g. Production bot"
              value={name}
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-dark btn-small dash-cta">
            <Icon name="key" className="dash-icon dash-icon-sm" /> Create key
          </button>
        </form>
        {notice ? (
          <p className="auth-status auth-status-success" role="status">
            {notice}
          </p>
        ) : null}
      </Card>

      <div className="dash-stack">
        {keys.map((key, index) => (
          <Card key={key.id} index={index + 2} className="key-card">
            <span className="file-icon">
              <Icon name="key" />
            </span>
            <span className="file-main">
              <span className="file-name">{key.name}</span>
              <span className="file-meta">
                <code>{revealed[key.id] ? key.prefix.replace('••••••••', 'preview_') : key.prefix}</code>
                {' · '}Created {key.created}
              </span>
            </span>
            <PreviewBadge />
            <button
              type="button"
              className="icon-btn"
              aria-label={revealed[key.id] ? `Hide ${key.name}` : `Reveal ${key.name}`}
              aria-pressed={Boolean(revealed[key.id])}
              onClick={() =>
                setRevealed((current) => ({ ...current, [key.id]: !current[key.id] }))
              }
            >
              <Icon name="eye" className="dash-icon dash-icon-sm" />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-danger"
              aria-label={`Delete ${key.name}`}
              onClick={() => removeKey(key)}
            >
              <Icon name="trash" className="dash-icon dash-icon-sm" />
            </button>
          </Card>
        ))}
        {keys.length === 0 ? (
          <Card index={2} className="empty-card">
            <h2>No API keys</h2>
            <p>Create your first key above when the API launches.</p>
          </Card>
        ) : null}
      </div>
    </>
  );
}

/* ================= Billing / Plan ================= */

const PLANS = [
  {
    name: 'Free',
    price: '$0',
    period: 'forever',
    features: [`${PLAN.monthlyLimit} files / month`, `Up to ${PLAN.maxFileMb} MB per file`, 'Luau & Lua protection', 'Normal & Minimum strength'],
    current: true,
  },
  {
    name: 'Pro',
    price: '$9',
    period: 'per month',
    features: ['1,000 files / month', 'Up to 25 MB per file', 'Maximum strength + Random VM', 'API access & Agent priority'],
    current: false,
  },
  {
    name: 'Team',
    price: '$29',
    period: 'per month',
    features: ['5,000 files / month', 'Up to 100 MB per file', 'Shared workspace & keys', 'Priority support on Discord'],
    current: false,
  },
];

export function BillingSection() {
  const [notice, setNotice] = useState(null);
  return (
    <>
      <SectionHead
        muted="Billing &"
        strong="Plan."
        sub="Compare plans. Payments connect later — upgrading is a preview for now."
      />
      <div className="dash-grid-3">
        {PLANS.map((plan, index) => (
          <Card
            key={plan.name}
            index={index + 1}
            className={`plan-card${plan.current ? ' plan-current' : ''}`}
          >
            <div className="card-head">
              <h2>{plan.name}</h2>
              {plan.current ? <PreviewBadge>Current</PreviewBadge> : null}
            </div>
            <p className="plan-price">
              {plan.price} <span>{plan.period}</span>
            </p>
            <ul className="change-list">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <button
              type="button"
              className={`btn btn-small ${plan.current ? 'btn-light' : 'btn-dark dash-cta'}`}
              disabled={plan.current}
              onClick={() =>
                setNotice(`Preview — ${plan.name} checkout connects with payments later.`)
              }
            >
              {plan.current ? 'Your plan' : `Upgrade to ${plan.name}`}
            </button>
          </Card>
        ))}
      </div>
      {notice ? (
        <p className="auth-status auth-status-info" role="status">
          {notice}
        </p>
      ) : null}
    </>
  );
}

/* ================= Support ================= */

export function SupportSection() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState(null);

  const submitTicket = (event) => {
    event.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setNotice({ type: 'error', text: 'Add a subject and a message first.' });
      return;
    }
    setNotice({
      type: 'info',
      text: 'Preview — tickets connect with the database later. For now, reach us on Discord.',
    });
    setSubject('');
    setMessage('');
  };

  const faqs = [
    ['My protected file does not run', 'Try Normal strength first, and make sure the language matches your runtime (Luau vs Lua).'],
    ['A build failed', 'Check Latest for the failed status, then re-upload the original file. Very large files may need Pro.'],
    ['How do I get API access?', 'Create a key in API Keys — real keys activate when api.zeox.xyz launches.'],
  ];

  return (
    <>
      <SectionHead muted="Need" strong="Support?" sub="Discord is the fastest way to reach the Zeox team." />
      <div className="dash-grid-2">
        <Card index={1}>
          <span className="stat-icon">
            <DiscordIcon className="discord-icon" />
          </span>
          <h2 className="card-title">Discord community</h2>
          <p className="card-text">
            Ask questions, report build issues, and follow protection updates with other Zeox users.
          </p>
          <a className="btn btn-dark btn-small dash-cta" href="#">
            <DiscordIcon className="discord-icon discord-icon-small" /> Join Discord
          </a>
          <h3 className="mini-title">Common questions</h3>
          <div className="faq-list">
            {faqs.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </Card>

        <Card index={2}>
          <div className="card-head">
            <h2>Open a ticket</h2>
            <PreviewBadge />
          </div>
          <form className="auth-form" onSubmit={submitTicket}>
            <div className="field">
              <label htmlFor="ticket-subject">Subject</label>
              <input
                id="ticket-subject"
                type="text"
                placeholder="What do you need help with?"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="ticket-message">Message</label>
              <textarea
                id="ticket-message"
                rows="5"
                placeholder="Describe the issue, language and strength you used…"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-dark btn-auth dash-cta">
              Send ticket
            </button>
          </form>
          <p
            className={`auth-status${notice ? ` auth-status-${notice.type}` : ''}`}
            role="status"
            aria-live="polite"
          >
            {notice ? notice.text : ' '}
          </p>
        </Card>
      </div>
    </>
  );
}
