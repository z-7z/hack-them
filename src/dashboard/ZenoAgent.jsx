import { useEffect, useMemo, useRef, useState } from 'react';
import { AGENT_SUGGESTIONS, formatBytes } from './data.js';

/* ================= Zeno — Zeox AI Agent (Preview) =================
   واجهة محادثة كاملة بروح الصورة المرجعية. الردود محلية تجريبية
   حتى يُربط نموذج حقيقي، واسم الـAgent هو Zeno وبدون لوغو. */

const MODELS = [
  {
    id: 'zen-s',
    name: 'Zen S',
    tag: 'Small',
    price: 'Free',
    desc: 'Fast everyday answers. Light on credits.',
    cost: 1,
    locked: false,
  },
  {
    id: 'zen-b',
    name: 'Zen B',
    tag: 'Basic',
    price: 'Free',
    desc: 'Smarter reasoning — credits burn fast.',
    cost: 10,
    locked: false,
  },
  {
    id: 'zen-u',
    name: 'Zen U',
    tag: 'Ultra',
    price: 'Paid',
    desc: 'The strongest model. Deepest reasoning and code.',
    cost: 0,
    locked: true,
  },
];

const MODES = [
  { id: 'quick', label: 'Quick answer', icon: 'bolt' },
  { id: 'balanced', label: 'Balanced', icon: 'scales' },
  { id: 'deep', label: 'DeepThink', icon: 'bulb' },
  { id: 'research', label: 'Research', icon: 'flask' },
];

const STYLES = [
  { id: 'normal', label: 'Normal' },
  { id: 'concise', label: 'Concise' },
  { id: 'detailed', label: 'Detailed' },
  { id: 'creative', label: 'Creative' },
];

function ZIcon({ name, className = 'zeno-icon' }) {
  const paths = {
    plus: <path d="M12 5v14M5 12h14" />,
    chevron: <path d="M6 9.5l6 6 6-6" />,
    feather: (
      <path d="M20 4c-6 0-12 5-13.5 12L4 20l.8-2.6C6.5 10.5 12.5 4.5 20 4Zm0 0c.5 6-3.5 11-9.5 12M4 20l6-6" />
    ),
    bolt: <path d="M13 2.5L4.5 13.5H11L9.8 21.5 18.5 10H12l1-7.5Z" />,
    scales: (
      <path d="M12 4v13M6 20h12M12 6H5m7 0h7M5 6l-2.2 5a3.4 3.4 0 0 0 4.4 0L5 6Zm14 0l-2.2 5a3.4 3.4 0 0 0 4.4 0L19 6Z" />
    ),
    bulb: (
      <path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 1 3.6 10.8c-.6.5-1 1.2-1.1 2.2h-5c-.1-1-.5-1.7-1.1-2.2A6 6 0 0 1 12 3Z" />
    ),
    flask: (
      <path d="M10 3h4M10.5 3v5.2L5 18a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5.5-9.8V3M7.5 14h9" />
    ),
    mic: (
      <path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Zm-6.5 8a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    ),
    send: <path d="M12 19V5m0 0l-6 6m6-6l6 6" />,
    stop: <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none" />,
    lock: (
      <path d="M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13v-9Zm6.5 4v2.5" />
    ),
    check: <path d="M4.5 12.5l5 5L19.5 7" />,
    spark: (
      <path d="M12 3l1.7 4.6L18.5 9l-4.8 1.4L12 15l-1.7-4.6L5.5 9l4.8-1.4L12 3Z" />
    ),
    file: <path d="M6 3.5h8L19 8.5v12H6v-17ZM13.5 3.5v5.5H19" />,
    x: <path d="M6 6l12 12M18 6L6 18" />,
    copy: (
      <path d="M9 9h10v11H9V9ZM5 15H4V4h10v1" />
    ),
    refresh: <path d="M20 12a8 8 0 1 1-2.3-5.6M20 3.5v4h-4" />,
    edit: <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z" />,
    history: <path d="M4.5 12a7.5 7.5 0 1 1 2.2 5.3M4.5 12H2.8m1.7 0l.4-3.4M12 8v4.4l3 1.8" />,
    trash: <path d="M4.5 6.5h15M9.5 6V4h5v2m-7.5.5l.8 13h8.4l.8-13M10 10.5v6m4-6v6" />,
    search: <path d="M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm4.5 10.5L20 20" />,
    chat: <path d="M4 5.5h16v10H9l-5 4v-14Z" />,
    shield: <path d="M12 3l7 2.6v5.2c0 4.6-3 8-7 9.7-4-1.7-7-5.1-7-9.7V5.6L12 3Z" />,
    code: <path d="M8 7l-5 5 5 5m8-10l5 5-5 5" />,
    book: <path d="M5 4h13v16H5zM5 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2" />,
  };
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}

/* ردود محلية ذكية الشكل حتى يُربط النموذج الحقيقي */
function localReply(prompt, model, mode, style, attachment) {
  const text = prompt.toLowerCase();
  const head = attachment
    ? `I can see **${attachment.name}** (${formatBytes(attachment.size)}). `
    : '';
  let body;
  if (/anti.?tamper|tamper|حماية|مضاد/.test(text)) {
    body =
      'Anti-Tamper watches your script while it runs. Integrity canaries check that the VM, its handlers and the encrypted blob were not modified, and hook detection spots dumpers trying to read constants at runtime.\n\nIf anything is touched, decoding breaks on purpose and the payload never runs — that is what makes Maximum strength hard to dump.';
  } else if (/protect|obfuscat|encrypt|maximum|strength|تشفير|احمي/.test(text)) {
    body =
      'Here is the cleanest way to protect a file in Zeox:\n\n1. Open **Protection** and drop your script.\n2. Pick the language that matches your runtime — Luau, Lua, LuaJIT or FiveM.\n3. Choose **Maximum** for VM virtualization + Anti-Tamper, or Normal for a smaller output.\n4. Hit **Protect** and download the result from **Latest**.\n\nWant me to protect the attached file for you once the model is connected?';
  } else if (/language|luau|lua|fivem|لغة/.test(text)) {
    body =
      'Pick by runtime:\n\n- **Luau** — Roblox scripts and executors.\n- **Lua** — plain Lua 5.1 to 5.4 environments.\n- **LuaJIT** — fastest output, native bit library.\n- **FiveM** — CitizenFX resources, client and server, with backtick hashes supported.\n\nAll four share the same strengths and Anti-Tamper.';
  } else if (/code|script|function|اكتب|كود/.test(text)) {
    body =
      'Here is a small Luau example you can protect right away:\n\n```lua\nlocal Players = game:GetService("Players")\nlocal player = Players.LocalPlayer\n\nlocal function greet(name)\n    print("Hello, " .. name)\nend\n\ngreet(player.Name)\n```\n\nAttach your real script and I will edit it, then protect it with your chosen strength.';
  } else if (/price|plan|paid|ultra|zen u|سعر|مدفوع/.test(text)) {
    body =
      '**Zen S** (Small) and **Zen B** (Basic) are free — Zen B is smarter but burns credits fast. **Zen U** (Ultra) is the strongest model and is part of the paid plan.';
  } else if (/^(hi|hello|hey|سلام|هلا|مرحبا)/.test(text)) {
    body =
      'Hey, I am **Zeno**. I can edit your scripts, explain protection in simple words, and protect files without leaving Zeox. What are we building?';
  } else {
    body =
      'Got it. In the full version I will handle that end to end — editing code, explaining options, and protecting files from this chat.\n\nTry asking me about **Anti-Tamper**, **Maximum strength**, or which **language** to choose.';
  }
  if (style === 'concise') body = body.split('\n\n')[0];
  if (mode === 'research') {
    body += '\n\n— Researched across Zeox docs, protection options and language runtimes.';
  } else if (mode === 'deep') {
    body += `\n\n— Thought through with ${model.name} DeepThink.`;
  }
  return head + body;
}

/* عرض بسيط: فقرات + **عريض** + كتل كود */
function renderRich(text) {
  return text.split('\n\n').map((block, i) => {
    if (block.startsWith('```')) {
      const code = block.replace(/^```\w*\n?/, '').replace(/```$/, '');
      return (
        <pre key={i} className="zeno-code">
          {code}
        </pre>
      );
    }
    const lines = block.split('\n');
    return (
      <p key={i}>
        {lines.map((line, j) => (
          <span key={j}>
            {line.split(/(\*\*[^*]+\*\*)/g).map((part, k) =>
              part.startsWith('**') ? (
                <strong key={k}>{part.slice(2, -2)}</strong>
              ) : (
                part
              ),
            )}
            {j < lines.length - 1 ? <br /> : null}
          </span>
        ))}
      </p>
    );
  });
}

const MATRIX =
  'X7K2 9QW4 ZEN0 3F8A K1M9 5R2T 8B6N Q0P4 7H3J 2D9S 6V1C 4L8X 9N3K 0Z5M 7A2Q';

/* ---------- المحادثات السابقة: حفظ محلي في المتصفح ---------- */
const STORAGE_KEY = 'zeox-zeno-conversations-v1';
const CREDITS_KEY = 'zeox-zeno-credits-v1';

const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

function blankConversation() {
  const now = Date.now();
  return {
    id: uid(),
    title: 'New chat',
    createdAt: now,
    updatedAt: now,
    messages: [],
    modelId: 'zen-s',
    modeId: 'deep',
    styleId: 'normal',
  };
}

function loadConversations() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed?.conversations?.length) {
      const conversations = parsed.conversations.filter(
        (c) => c && c.id && Array.isArray(c.messages),
      );
      if (conversations.length) {
        const activeId = conversations.some((c) => c.id === parsed.activeId)
          ? parsed.activeId
          : conversations[0].id;
        return { conversations, activeId };
      }
    }
  } catch {
    /* تخزين غير متاح: نبدأ بمحادثة فارغة */
  }
  const first = blankConversation();
  return { conversations: [first], activeId: first.id };
}

function loadCredits() {
  try {
    const raw = window.localStorage.getItem(CREDITS_KEY);
    if (raw === null) return 100;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : 100;
  } catch {
    return 100;
  }
}

function formatChatDate(timestamp) {
  const date = new Date(timestamp);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (sameDay) return `Today · ${time}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday · ${time}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${time}`;
}

export function AgentSection() {
  const [stored] = useState(loadConversations);
  const [conversations, setConversations] = useState(stored.conversations);
  const [activeId, setActiveId] = useState(stored.activeId);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [busyChatId, setBusyChatId] = useState(null);
  const [credits, setCredits] = useState(loadCredits);
  const [openMenu, setOpenMenu] = useState(null);
  const [notice, setNotice] = useState(null);
  const [listening, setListening] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');

  const fileRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const timers = useRef([]);

  const active =
    conversations.find((c) => c.id === activeId) || conversations[0];
  const messages = active.messages;
  const modelId = MODELS.some((m) => m.id === active.modelId && !m.locked)
    ? active.modelId
    : 'zen-s';
  const modeId = MODES.some((m) => m.id === active.modeId) ? active.modeId : 'deep';
  const styleId = STYLES.some((s) => s.id === active.styleId)
    ? active.styleId
    : 'normal';
  const model = MODELS.find((m) => m.id === modelId);
  const mode = MODES.find((m) => m.id === modeId);
  const style = STYLES.find((s) => s.id === styleId);
  const busy = thinking || streaming;
  const thinkingHere = thinking && busyChatId === active.id;

  /* حفظ تلقائي: المحادثات والموديل والوضع لكل محادثة، والـCredits */
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ conversations, activeId }),
      );
    } catch {
      /* تجاهل: التخزين ممتلئ أو محجوب */
    }
  }, [conversations, activeId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CREDITS_KEY, String(credits));
    } catch {
      /* تجاهل */
    }
  }, [credits]);

  const patchConversation = (id, patch) => {
    setConversations((current) =>
      current.map((c) =>
        c.id === id
          ? {
              ...c,
              ...(typeof patch === 'function' ? patch(c) : patch),
              updatedAt: Date.now(),
            }
          : c,
      ),
    );
  };

  const setChatMessages = (id, updater) => {
    patchConversation(id, (c) => ({
      messages: typeof updater === 'function' ? updater(c.messages) : updater,
    }));
  };

  const matrixRows = useMemo(
    () => Array.from({ length: 7 }, (_, i) => MATRIX.slice(i * 9) + ' ' + MATRIX.slice(0, i * 9)),
    [],
  );

  useEffect(() => {
    if (messages.length === 0 && !thinkingHere) return;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, thinkingHere, active.id]);

  useEffect(() => {
    const close = (event) => {
      if (!event.target.closest('[data-zeno-menu]')) setOpenMenu(null);
    };
    const escape = (event) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setHistoryOpen(false);
        setRenamingId(null);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
      timers.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const later = (fn, ms) => {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
    return t;
  };

  const stopAll = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setThinking(false);
    setStreaming(false);
    setBusyChatId(null);
  };

  const send = (rawText) => {
    const text = (rawText ?? input).trim();
    if ((!text && !attachment) || busy) return;
    if (credits < model.cost) {
      setNotice(
        `Out of credits for ${model.name}. Switch to Zen S or wait for your credits to refill.`,
      );
      return;
    }
    setNotice(null);
    setCredits((c) => Math.max(0, c - model.cost));
    const sentAttachment = attachment;
    const chatId = active.id;
    const isFirst = messages.length === 0;
    patchConversation(chatId, (c) => ({
      title: isFirst
        ? (text || sentAttachment?.name || 'New chat').slice(0, 48)
        : c.title,
      messages: [
        ...c.messages,
        {
          id: uid(),
          role: 'user',
          text: text || 'Please look at my file.',
          attachment: sentAttachment
            ? { name: sentAttachment.name, size: sentAttachment.size }
            : null,
        },
      ],
    }));
    setInput('');
    setAttachment(null);
    setOpenMenu(null);
    setBusyChatId(chatId);
    setThinking(true);

    const thinkMs =
      modeId === 'quick' ? 700 : modeId === 'balanced' ? 1200 : modeId === 'research' ? 2400 : 1800;
    const full = localReply(text, model, mode, styleId, sentAttachment);
    later(() => {
      setThinking(false);
      setStreaming(true);
      const replyId = uid();
      setChatMessages(chatId, (current) => [
        ...current,
        { id: replyId, role: 'zeno', text: '', model: model.name },
      ]);
      const words = full.split(/(?<=\s)/);
      let shown = 0;
      const step = () => {
        shown = Math.min(words.length, shown + 4);
        const partial = words.slice(0, shown).join('');
        setChatMessages(chatId, (current) =>
          current.map((m) => (m.id === replyId ? { ...m, text: partial } : m)),
        );
        if (shown < words.length) {
          later(step, 28);
        } else {
          setStreaming(false);
          setBusyChatId(null);
        }
      };
      step();
    }, thinkMs);
  };

  const pickModel = (candidate) => {
    if (candidate.locked) {
      setOpenMenu(null);
      setNotice(
        'Zen U (Ultra) is the strongest model and is paid. Upgrade your plan to unlock it — Zen S and Zen B stay free.',
      );
      return;
    }
    patchConversation(active.id, { modelId: candidate.id });
    setNotice(null);
    setOpenMenu(null);
  };

  const newChat = () => {
    if (messages.length === 0) {
      setHistoryOpen(false);
      inputRef.current?.focus();
      return;
    }
    const fresh = blankConversation();
    fresh.modelId = modelId;
    fresh.modeId = modeId;
    fresh.styleId = styleId;
    setConversations((current) => [fresh, ...current]);
    setActiveId(fresh.id);
    setInput('');
    setAttachment(null);
    setNotice(null);
    setHistoryOpen(false);
    inputRef.current?.focus();
  };

  const openChat = (id) => {
    setActiveId(id);
    setInput('');
    setAttachment(null);
    setNotice(null);
    setHistoryOpen(false);
    setRenamingId(null);
  };

  const deleteChat = (id) => {
    if (busyChatId === id) stopAll();
    const rest = conversations.filter((c) => c.id !== id);
    if (rest.length === 0) {
      const fresh = blankConversation();
      setConversations([fresh]);
      setActiveId(fresh.id);
    } else {
      setConversations(rest);
      if (id === activeId) {
        const next = [...rest].sort((a, b) => b.updatedAt - a.updatedAt)[0];
        setActiveId(next.id);
      }
    }
    setRenamingId(null);
  };

  const commitRename = (id) => {
    const title = renameText.trim().slice(0, 60);
    if (title) patchConversation(id, { title });
    setRenamingId(null);
  };

  const visibleChats = [...conversations]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .filter((c) => {
      const query = historySearch.trim().toLowerCase();
      if (!query) return true;
      return (
        c.title.toLowerCase().includes(query) ||
        c.messages.some((m) => m.text.toLowerCase().includes(query))
      );
    });

  const voice = () => {
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setNotice('Voice input is not supported in this browser yet.');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join('');
      setInput(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.start();
  };

  const copyMessage = async (message) => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopiedId(message.id);
      later(() => setCopiedId(null), 1400);
    } catch {
      setNotice('Copy is not available in this browser.');
    }
  };

  const menuButton = (menu, label, icon) => (
    <button
      type="button"
      className={`zeno-pill${openMenu === menu ? ' zeno-pill-open' : ''}`}
      aria-haspopup="menu"
      aria-expanded={openMenu === menu}
      onClick={() => setOpenMenu(openMenu === menu ? null : menu)}
    >
      {icon ? <ZIcon name={icon} className="zeno-icon zeno-icon-sm" /> : null}
      <span>{label}</span>
      <ZIcon name="chevron" className="zeno-icon zeno-icon-xs zeno-chevron" />
    </button>
  );

  return (
    <section className="zeno" aria-label="Zeno, the Zeox AI Agent">
      <header className="zeno-head">
        <div className="zeno-title">
          <strong>Zeno</strong>
          <span className="zeno-preview">Preview</span>
        </div>

        <div className="zeno-head-actions">
          <button
            type="button"
            className="zeno-history-btn"
            aria-label="Previous chats"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((open) => !open)}
          >
            <ZIcon name="history" className="zeno-icon zeno-icon-sm" />
            <span>History</span>
          </button>
          <span className="zeno-credits" title="Credits left">
            {credits} credits
          </span>
          <div className="zeno-menu-wrap" data-zeno-menu>
            <button
              type="button"
              className="zeno-model-btn"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'model'}
              onClick={() => setOpenMenu(openMenu === 'model' ? null : 'model')}
            >
              <ZIcon name="spark" className="zeno-icon zeno-icon-sm" />
              <span>{model.name}</span>
              <small>{model.tag}</small>
              <ZIcon name="chevron" className="zeno-icon zeno-icon-xs zeno-chevron" />
            </button>
            {openMenu === 'model' ? (
              <div className="zeno-menu zeno-menu-models" role="menu" aria-label="Choose a model">
                {MODELS.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    role="menuitem"
                    className={`zeno-menu-item zeno-model-item${
                      candidate.id === modelId ? ' zeno-menu-active' : ''
                    }`}
                    onClick={() => pickModel(candidate)}
                  >
                    <span className="zeno-model-main">
                      <span className="zeno-model-name">
                        {candidate.name}
                        <small>{candidate.tag}</small>
                        <span
                          className={`zeno-badge${candidate.locked ? ' zeno-badge-paid' : ''}`}
                        >
                          {candidate.price}
                        </span>
                      </span>
                      <span className="zeno-model-desc">{candidate.desc}</span>
                    </span>
                    {candidate.locked ? (
                      <ZIcon name="lock" className="zeno-icon zeno-icon-sm zeno-lock" />
                    ) : candidate.id === modelId ? (
                      <ZIcon name="check" className="zeno-icon zeno-icon-sm" />
                    ) : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button type="button" className="zeno-new" onClick={newChat}>
            <ZIcon name="edit" className="zeno-icon zeno-icon-sm" />
            <span>New chat</span>
          </button>
        </div>
      </header>

      {historyOpen ? (
        <>
          <button
            type="button"
            className="zeno-history-scrim"
            aria-label="Close previous chats"
            onClick={() => setHistoryOpen(false)}
          />
          <aside className="zeno-history" aria-label="Previous chats">
            <div className="zeno-history-head">
              <strong>Previous chats</strong>
              <button
                type="button"
                className="zeno-history-close"
                aria-label="Close"
                onClick={() => setHistoryOpen(false)}
              >
                <ZIcon name="x" className="zeno-icon zeno-icon-sm" />
              </button>
            </div>
            <button type="button" className="zeno-history-new" onClick={newChat}>
              <ZIcon name="edit" className="zeno-icon zeno-icon-sm" />
              <span>New chat</span>
            </button>
            <label className="zeno-history-search">
              <ZIcon name="search" className="zeno-icon zeno-icon-sm" />
              <input
                type="search"
                value={historySearch}
                placeholder="Search chats..."
                aria-label="Search previous chats"
                onChange={(event) => setHistorySearch(event.target.value)}
              />
            </label>
            <div className="zeno-history-list">
              {visibleChats.length === 0 ? (
                <p className="zeno-history-empty">No chats match your search.</p>
              ) : (
                visibleChats.map((chat) => (
                  <div
                    key={chat.id}
                    className={`zeno-history-item${
                      chat.id === active.id ? ' zeno-history-active' : ''
                    }`}
                  >
                    {renamingId === chat.id ? (
                      <form
                        className="zeno-history-rename"
                        onSubmit={(event) => {
                          event.preventDefault();
                          commitRename(chat.id);
                        }}
                      >
                        <input
                          value={renameText}
                          autoFocus
                          maxLength={60}
                          aria-label="Chat title"
                          onChange={(event) => setRenameText(event.target.value)}
                          onBlur={() => commitRename(chat.id)}
                        />
                        <button type="submit" aria-label="Save title">
                          <ZIcon name="check" className="zeno-icon zeno-icon-sm" />
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="zeno-history-open"
                          onClick={() => openChat(chat.id)}
                        >
                          <ZIcon name="chat" className="zeno-icon zeno-icon-sm" />
                          <span className="zeno-history-text">
                            <span className="zeno-history-title">{chat.title}</span>
                            <small>
                              {formatChatDate(chat.updatedAt)} ·{' '}
                              {MODELS.find((m) => m.id === chat.modelId)?.name || 'Zen S'}
                            </small>
                          </span>
                        </button>
                        <span className="zeno-history-tools">
                          <button
                            type="button"
                            aria-label={`Rename ${chat.title}`}
                            onClick={() => {
                              setRenamingId(chat.id);
                              setRenameText(chat.title);
                            }}
                          >
                            <ZIcon name="edit" className="zeno-icon zeno-icon-sm" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${chat.title}`}
                            onClick={() => deleteChat(chat.id)}
                          >
                            <ZIcon name="trash" className="zeno-icon zeno-icon-sm" />
                          </button>
                        </span>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
            <p className="zeno-history-foot">
              Chats are saved on this device.
            </p>
          </aside>
        </>
      ) : null}

      {notice ? (
        <div className="zeno-notice" role="status">
          <ZIcon name="lock" className="zeno-icon zeno-icon-sm" />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}>
            <ZIcon name="x" className="zeno-icon zeno-icon-sm" />
          </button>
        </div>
      ) : null}

      <div className="zeno-scroll" ref={scrollRef} aria-live="polite">
        {messages.length === 0 && !thinkingHere ? (
          <div className="zeno-empty">
            <h1>
              How can <span>Zeno</span> help?
            </h1>
            <p>
              Edit scripts, explain protection in simple words, or protect a
              file — without leaving Zeox.
            </p>
            <div className="zeno-suggestions">
              {AGENT_SUGGESTIONS.map((suggestion, index) => (
                <button
                  key={suggestion}
                  type="button"
                  className="zeno-suggestion"
                  onClick={() => send(suggestion)}
                >
                  <ZIcon
                    name={['shield', 'book', 'code', 'spark'][index % 4]}
                    className="zeno-icon"
                  />
                  <span>{suggestion}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="zeno-thread">
            {messages.map((message) =>
              message.role === 'user' ? (
                <div key={message.id} className="zeno-msg zeno-msg-user">
                  <div className="zeno-user-bubble">
                    {message.attachment ? (
                      <span className="zeno-attachment">
                        <ZIcon name="file" className="zeno-icon zeno-icon-sm" />
                        {message.attachment.name} · {formatBytes(message.attachment.size)}
                      </span>
                    ) : null}
                    <p>{message.text}</p>
                  </div>
                </div>
              ) : (
                <div key={message.id} className="zeno-msg zeno-msg-zeno">
                  <div className="zeno-zeno-head">
                    <span className="zeno-zeno-name">Zeno</span>
                    {message.model ? <small>{message.model}</small> : null}
                  </div>
                  <div className="zeno-zeno-body">{renderRich(message.text)}</div>
                  {message.text && !(streaming && busyChatId === active.id) ? (
                    <div className="zeno-msg-actions">
                      <button
                        type="button"
                        aria-label="Copy reply"
                        onClick={() => copyMessage(message)}
                      >
                        <ZIcon
                          name={copiedId === message.id ? 'check' : 'copy'}
                          className="zeno-icon zeno-icon-sm"
                        />
                      </button>
                    </div>
                  ) : null}
                </div>
              ),
            )}
            {thinkingHere ? (
              <div className="zeno-msg zeno-msg-zeno">
                <div className="zeno-zeno-head">
                  <span className="zeno-zeno-name">Zeno</span>
                  <small>{model.name}</small>
                </div>
                <p className="zeno-thinking" aria-label="Zeno is thinking">
                  <span className="zeno-thinking-text">Zeno Thinking...</span>
                  <span className="zeno-thinking-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                </p>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="zeno-composer-zone">
        <div className="zeno-matrix" aria-hidden="true">
          {matrixRows.map((row, i) => (
            <span key={i}>{row}</span>
          ))}
        </div>

        {attachment ? (
          <div className="zeno-attached">
            <ZIcon name="file" className="zeno-icon zeno-icon-sm" />
            <span>
              {attachment.name} · {formatBytes(attachment.size)}
            </span>
            <button
              type="button"
              aria-label="Remove attachment"
              onClick={() => setAttachment(null)}
            >
              <ZIcon name="x" className="zeno-icon zeno-icon-sm" />
            </button>
          </div>
        ) : null}

        <form
          className="zeno-composer"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <textarea
            ref={inputRef}
            value={input}
            rows={1}
            placeholder="Ask anything..."
            aria-label="Ask Zeno anything"
            onChange={(event) => {
              setInput(event.target.value);
              event.target.style.height = 'auto';
              event.target.style.height = `${Math.min(event.target.scrollHeight, 140)}px`;
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
          />
          <div className="zeno-composer-row">
            <div className="zeno-composer-left">
              <button
                type="button"
                className="zeno-round"
                aria-label="Attach a file"
                onClick={() => fileRef.current?.click()}
              >
                <ZIcon name="plus" className="zeno-icon" />
              </button>
              <input
                ref={fileRef}
                type="file"
                className="visually-hidden"
                accept=".lua,.luau,.txt"
                aria-label="Attach a file for Zeno"
                onChange={(event) => setAttachment(event.target.files?.[0] || null)}
              />

              <div className="zeno-menu-wrap" data-zeno-menu>
                {menuButton('style', style.label, 'feather')}
                {openMenu === 'style' ? (
                  <div className="zeno-menu zeno-menu-up" role="menu" aria-label="Answer style">
                    {STYLES.map((candidate) => (
                      <button
                        key={candidate.id}
                        type="button"
                        role="menuitem"
                        className={`zeno-menu-item${
                          candidate.id === styleId ? ' zeno-menu-active' : ''
                        }`}
                        onClick={() => {
                          patchConversation(active.id, { styleId: candidate.id });
                          setOpenMenu(null);
                        }}
                      >
                        <ZIcon name="feather" className="zeno-icon zeno-icon-sm" />
                        <span>{candidate.label}</span>
                        {candidate.id === styleId ? (
                          <ZIcon name="check" className="zeno-icon zeno-icon-sm zeno-menu-check" />
                        ) : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="zeno-menu-wrap" data-zeno-menu>
                {menuButton('mode', mode.label, mode.icon)}
                {openMenu === 'mode' ? (
                  <div className="zeno-menu zeno-menu-up" role="menu" aria-label="Thinking mode">
                    {MODES.map((candidate) => (
                      <button
                        key={candidate.id}
                        type="button"
                        role="menuitem"
                        className={`zeno-menu-item${
                          candidate.id === modeId ? ' zeno-menu-active' : ''
                        }`}
                        onClick={() => {
                          patchConversation(active.id, { modeId: candidate.id });
                          setOpenMenu(null);
                        }}
                      >
                        <ZIcon name={candidate.icon} className="zeno-icon zeno-icon-sm" />
                        <span>{candidate.label}</span>
                        {candidate.id === modeId ? (
                          <ZIcon name="check" className="zeno-icon zeno-icon-sm zeno-menu-check" />
                        ) : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="zeno-composer-right">
              <button
                type="button"
                className={`zeno-pill zeno-voice${listening ? ' zeno-pill-live' : ''}`}
                aria-pressed={listening}
                onClick={voice}
              >
                <ZIcon name="mic" className="zeno-icon zeno-icon-sm" />
                <span>{listening ? 'Listening' : 'Voice'}</span>
              </button>
              {busy ? (
                <button
                  type="button"
                  className="zeno-send zeno-send-stop"
                  aria-label="Stop generating"
                  onClick={stopAll}
                >
                  <ZIcon name="stop" className="zeno-icon" />
                </button>
              ) : (
                <button
                  type="submit"
                  className="zeno-send"
                  aria-label="Send message"
                  disabled={!input.trim() && !attachment}
                >
                  <ZIcon name="send" className="zeno-icon" />
                </button>
              )}
            </div>
          </div>
        </form>
        <p className="zeno-foot">
          Zeno is in Preview — replies are local until the model is connected.
        </p>
      </div>
    </section>
  );
}
