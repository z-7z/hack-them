import { useEffect, useRef, useState } from 'react';
import { useConfirm } from '../components/controls.jsx';
import { AGENT_SUGGESTIONS, DOCS, LANGUAGES, PLAN, formatBytes } from './data.js';
import { Card, Icon, PreviewBadge, SectionHead } from './shared.jsx';
import { DiscordIcon, InternalLink } from '../components/ui.jsx';
import {
  fetchApiKeys,
  createApiKey,
  revokeApiKey,
  deleteApiKey,
  fetchSupportTickets,
  createSupportTicket,
} from '../lib/zeoxApi.js';

/* ================= About Us ================= */

export function AboutSection({ ctx }) {
  const { navigate } = ctx;
  const pillars = [
    {
      icon: 'protection',
      title: 'VM Virtualization',
      text: 'Your code is compiled into a custom virtual machine with a unique opcode map per build, flattened control flow and constants folded into the VM key — there is no readable source left to steal.',
    },
    {
      icon: 'zap',
      title: 'Anti-Tamper',
      text: 'Integrity canaries and hook detection watch the runtime, stopping dumpers and loggers from reading your protected files while they execute.',
    },
    {
      icon: 'layers',
      title: 'Luau, Lua & LuaJIT',
      text: 'Luau, Lua and LuaJIT protected from one dashboard with the same strengths, options and history.',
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
{ "language": "luau", "strength": "maximum" }`}</pre>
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
        <div className="agent-identity">
          <span className="agent-identity-mark" aria-hidden="true">
            <Icon name="agent" className="agent-identity-logo" />
          </span>
          <span>
            <strong>Zeox Agent</strong>
            <small>Edits, explains and protects your files</small>
          </span>
          <span className="agent-identity-status">Preview</span>
        </div>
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

export function ApiKeysSection({ ctx }) {
  const { settings, user } = ctx;
  const [confirmElement, askConfirm] = useConfirm();
  const userId = user?.id ?? null;
  const [keys, setKeys] = useState([]);
  const [name, setName] = useState('');
  const [notice, setNotice] = useState(null);
  const [createdKey, setCreatedKey] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;
    let mounted = true;
    fetchApiKeys(userId)
      .then((rows) => {
        if (mounted) setKeys(rows);
      })
      .catch((error) => {
        if (mounted) setNotice({ type: 'error', text: error.message || 'Could not load API keys.' });
      });
    return () => {
      mounted = false;
    };
  }, [userId]);

  const createKey = async (event) => {
    event.preventDefault();
    if (busy || !userId) return;
    setBusy(true);
    setNotice(null);
    try {
      const { rawKey, key } = await createApiKey(userId, name.trim() || 'Untitled key');
      setKeys((current) => [key, ...current]);
      setCreatedKey(rawKey);
      setName('');
      setNotice({ type: 'success', text: 'Key created — copy it now. It will not be shown again.' });
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Could not create the key.' });
    } finally {
      setBusy(false);
    }
  };

  const revokeKey = async (key) => {
    if (settings.confirmDelete && !(await askConfirm({ title: 'Revoke API key?', body: `Revoke API key "${key.name}"? Apps using it will stop working.`, confirmLabel: 'Revoke' }))) return;
    try {
      const updated = await revokeApiKey(key.id);
      setKeys((current) => current.map((item) => (item.id === key.id ? updated : item)));
      setNotice({ type: 'success', text: `Revoked "${key.name}".` });
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Revoke failed.' });
    }
  };

  const removeKey = async (key) => {
    if (settings.confirmDelete && !(await askConfirm({ title: 'Delete API key?', body: `Delete API key "${key.name}"? This cannot be undone.`, confirmLabel: 'Delete' }))) return;
    try {
      await deleteApiKey(key.id);
      setKeys((current) => current.filter((item) => item.id !== key.id));
      setNotice({ type: 'success', text: `Deleted "${key.name}".` });
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Delete failed.' });
    }
  };

  return (
    <>
      <SectionHead
        muted="API"
        strong="Keys."
        sub="Keys for api.zeox.xyz. The raw key is shown once at creation — only its hash is stored."
      />
      {confirmElement}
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
          <button type="submit" className="btn btn-dark btn-small dash-cta" disabled={busy}>
            <Icon name="key" className="dash-icon dash-icon-sm" /> {busy ? 'Creating…' : 'Create key'}
          </button>
        </form>
        {notice ? (
          <p className={`auth-status auth-status-${notice.type || 'info'}`} role="status">
            {notice.text}
          </p>
        ) : null}
        {createdKey ? (
          <div>
            <p className="card-text">
              Save this key now — for your security it is stored only as a hash and cannot be shown again:
            </p>
            <pre className="code-block">{createdKey}</pre>
            <button type="button" className="btn btn-light btn-small" onClick={() => setCreatedKey(null)}>
              I have saved it
            </button>
          </div>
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
                <code>{key.prefix}</code>
                {' · '}Created {key.created}
                {key.lastUsedAt ? ` · Last used ${key.lastUsedAt.slice(0, 10)}` : ' · Never used'}
              </span>
            </span>
            {key.revokedAt ? (
              <span className="chip chip-static">Revoked</span>
            ) : (
              <button type="button" className="btn btn-light btn-small" onClick={() => revokeKey(key)}>
                Revoke
              </button>
            )}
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
            <p>Create your first key above — copy it when it is shown once.</p>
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
    features: [`${PLAN.monthlyLimit} files / month`, `Up to ${PLAN.maxFileMb} MB per file`, 'Luau, Lua & LuaJIT protection', 'Maximum strength included', 'Anti-Tamper & VM options', 'Agent access', 'Community support'],
    current: true,
  },
  {
    name: 'Pro',
    price: '$9',
    period: 'per month',
    features: ['1,000 files / month', 'Up to 25 MB per file', 'Random VM builds', 'API access with hashed keys', 'Priority queue', 'Priority support'],
    current: false,
  },
  {
    name: 'Team',
    price: '$29',
    period: 'per month',
    features: ['5,000 files / month', 'Up to 100 MB per file', 'Everything in Pro', 'Shared workspace & keys', 'Team API limits', 'Priority support on Discord'],
    current: false,
  },
];

export function BillingSection({ ctx }) {
  const [notice, setNotice] = useState(null);
  const currentPlan = String(ctx?.planInfo?.name || ctx?.profile?.plan || 'Free').toLowerCase();
  const plans = PLANS.map((plan) => ({ ...plan, current: plan.name.toLowerCase() === currentPlan }));
  return (
    <>
      <SectionHead
        muted="Billing &"
        strong="Plan."
        sub="Compare plans. Payments connect later — upgrading is a preview for now."
      />
      <div className="dash-grid-3">
        {plans.map((plan, index) => (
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

export function SupportSection({ ctx }) {
  const { user } = ctx;
  const userId = user?.id ?? null;
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;
    let mounted = true;
    fetchSupportTickets(userId)
      .then((rows) => {
        if (mounted) setTickets(rows);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [userId]);

  const submitTicket = async (event) => {
    event.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setNotice({ type: 'error', text: 'Add a subject and a message first.' });
      return;
    }
    if (!userId || sending) return;
    setSending(true);
    setNotice(null);
    try {
      const ticket = await createSupportTicket(userId, subject.trim(), message.trim());
      setTickets((current) => [ticket, ...current]);
      setSubject('');
      setMessage('');
      setNotice({ type: 'success', text: 'Ticket received — track its status below.' });
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Could not send the ticket.' });
    } finally {
      setSending(false);
    }
  };

  const faqs = [
    ['My protected file does not run', 'Try Normal strength first, and make sure the language matches your runtime (Luau vs Lua).'],
    ['A build failed', 'Check Latest for the failed status, then re-upload the original file. Very large files may need Pro.'],
    ['How do I get API access?', 'Create a key in API Keys and use it with api.zeox.xyz once the API launches.'],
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
            <button type="submit" className="btn btn-dark btn-auth dash-cta" disabled={sending}>
              {sending ? 'Sending…' : 'Send ticket'}
            </button>
          </form>
          <p
            className={`auth-status${notice ? ` auth-status-${notice.type}` : ''}`}
            role="status"
            aria-live="polite"
          >
            {notice ? notice.text : ' '}
          </p>
          {tickets.length > 0 ? (
            <>
              <h3 className="mini-title">Your tickets</h3>
              <ul className="file-rows">
                {tickets.map((ticket) => (
                  <li key={ticket.id}>
                    <span className="file-main">
                      <span className="file-name">{ticket.subject}</span>
                      <span className="file-meta">{ticket.message}</span>
                      <span className="file-meta">
                        {new Date(ticket.createdAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </span>
                    <span className="chip chip-static">
                      {ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Card>
      </div>
    </>
  );
}
