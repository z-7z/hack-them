import { useEffect, useMemo, useRef, useState } from 'react';
import { AGENT_SUGGESTIONS, formatBytes } from './data.js';
import {
  ZENO_API_HOST,
  zenoChat,
  zenoCreateFile,
  zenoEditFile,
  zenoFetchFile,
  zenoReadFile,
  zenoSearch,
  zenoShell,
  zenoTests,
  zenoThinking,
} from '../lib/zenoApi.js';

/* ================= Zeno — Zeox AI Agent =================
   Agent حقيقي: كل خطوة استدعاء فعلي لـ api.zeox.xyz/agent/v1/*
   وتظهر كسطر نصي بسيط بلا بطاقات. عند أي خطأ يظهر بصدق مع إعادة
   محاولة — لا ردود مزيفة محلية أبدًا. */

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
    terminal: <path d="M4 5.5h16v13H4v-13Zm3.5 3.5L11 12l-3.5 3M13.5 15.5H17" />,
    download: <path d="M12 4v10m0 0l-4-4m4 4l4-4M5 19.5h14" />,
    eye: <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />,
    thumbsUp: <path d="M7 11v9H4v-9h3Zm0 0l4.2-7.2c1.8 0 2.8 1.1 2.5 2.9L13 10h6.2a2 2 0 0 1 2 2.4l-1.1 5.4a2 2 0 0 1-2 1.6H7" />,
    thumbsDown: <path d="M7 13V4H4v9h3Zm0 0l4.2 7.2c1.8 0 2.8-1.1 2.5-2.9L13 14h6.2a2 2 0 0 0 2-2.4l-1.1-5.4a2 2 0 0 0-2-1.6H7" />,
    plan: <path d="M9 6h11M9 12h11M9 18h11M4.5 6l1 1 2-2M4.5 12l1 1 2-2M4.5 18l1 1 2-2" />,
    alert: <path d="M12 4L2.8 20h18.4L12 4Zm0 6v4.5m0 2.8v.2" />,
    braces: <path d="M8 4c-2 0-2.5 1.2-2.5 3v3c0 1-.5 2-2 2 1.5 0 2 1 2 2v3c0 1.8.5 3 2.5 3M16 4c2 0 2.5 1.2 2.5 3v3c0 1 .5 2 2 2-1.5 0-2 1-2 2v3c0 1.8-.5 3-2.5 3" />,
    image: <path d="M4 5h16v14H4V5Zm3 11l4.5-5 3 3.5L17 12l3 4M9 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />,
    folder: <path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7Z" />,
    panel: <path d="M4 5h16v14H4V5Zm10 0v14" />,
    layers: <path d="M12 3.5l9 4.5-9 4.5-9-4.5 9-4.5Zm-9 9l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5" />,
    zap: <path d="M13 2.5L4.5 13.5H11L9.8 21.5 18.5 10H12l1-7.5Z" />,
    paperclip: <path d="M19 12.5l-7.8 7.8a5 5 0 0 1-7-7L12 5.5a3.3 3.3 0 0 1 4.7 4.7l-7.8 7.8a1.7 1.7 0 0 1-2.4-2.4l7-7" />,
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


/* ---------- خطوات المهمة: قائمة نصية بسيطة بلا بطاقات ----------
   سطر لكل خطوة: أيقونة صغيرة + اسم + حالة + مدة، والتفاصيل
   مطوية خفيفة عند الضغط بلا إطار. */
const STEP_META = {
  thinking: { label: 'Thinking', icon: 'bulb' },
  plan: { label: 'Plan', icon: 'plan' },
  fetch: { label: 'Fetching file', icon: 'download' },
  read: { label: 'Reading file', icon: 'eye' },
  edit: { label: 'Editing file', icon: 'edit' },
  create: { label: 'Creating file', icon: 'paperclip' },
  search: { label: 'Searching files', icon: 'search' },
  shell: { label: 'Running command', icon: 'terminal' },
  test: { label: 'Running tests', icon: 'flask' },
  chat: { label: 'Writing reply', icon: 'spark' },
};

const STEP_STATE = {
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
  pending: 'Queued',
};

function StepRow({ step }) {
  const [open, setOpen] = useState(false);
  const meta = STEP_META[step.kind] || STEP_META.plan;
  const hasDetail = Boolean(step.output || step.error);
  return (
    <li className={`zeno-step zeno-step-${step.status}`}>
      <button
        type="button"
        className="zeno-step-line"
        aria-expanded={hasDetail ? open : undefined}
        disabled={!hasDetail}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="zeno-step-icon" aria-hidden="true">
          {step.status === 'running' ? (
            <span className="zeno-spinner" />
          ) : step.status === 'done' ? (
            <ZIcon name="check" className="zeno-icon zeno-icon-sm zeno-step-check" />
          ) : step.status === 'failed' ? (
            <ZIcon name="alert" className="zeno-icon zeno-icon-sm zeno-step-alert" />
          ) : (
            <ZIcon name={meta.icon} className="zeno-icon zeno-icon-sm" />
          )}
        </span>
        <span className="zeno-step-label">{step.label || meta.label}</span>
        {step.detail ? <span className="zeno-step-detail">{step.detail}</span> : null}
        <span className="zeno-step-state">
          {STEP_STATE[step.status] || step.status}
          {step.ms != null && step.status !== 'running'
            ? ` · ${(step.ms / 1000).toFixed(1)}s`
            : ''}
        </span>
        {hasDetail ? (
          <ZIcon name="chevron" className="zeno-icon zeno-icon-xs zeno-step-chevron" />
        ) : null}
      </button>
      {open && hasDetail ? (
        <pre className={`zeno-step-output${step.error ? ' zeno-step-output-error' : ''}`}>
          {step.error || step.output}
        </pre>
      ) : null}
    </li>
  );
}

function StepList({ steps }) {
  if (!steps?.length) return null;
  return (
    <ul className="zeno-steps" aria-label="Task steps">
      {steps.map((step) => (
        <StepRow key={step.id} step={step} />
      ))}
    </ul>
  );
}

/* محادثات قديمة خزّنت tools — نعرضها بنفس قائمة الخطوات النصية */
function stepsOf(message) {
  if (message.steps?.length) return message.steps;
  if (message.tools?.length) {
    return message.tools.map((tool) => ({
      id: tool.id,
      kind: tool.kind === 'write' ? 'chat' : tool.kind,
      detail: tool.detail,
      output: tool.output,
      ms: tool.ms,
      status: tool.status === 'pending' ? 'failed' : tool.status,
    }));
  }
  return null;
}

/* ---------- فهم الطلب: أي أدوات حقيقية يحتاج؟ ---------- */
const URL_RE = /https?:\/\/[^\s<>"')\]]+/i;
const FILE_RE = /[\w.-]+\.(?:lua|luau|txt|md|json|js|ts)\b/i;
const SEARCH_RE = /\b(search|find|grep|look for)\b|ابحث|بحث|دور على/i;
const TEST_RE = /\b(test|tests|check|compile|verify|run it)\b|فحص|اختبر|تحقق/i;
const SHELL_RE = /\b(run|execute|shell|command|terminal)\b|شغّل|شغل|أمر|امر/i;

/* ---------- كشف نية الملفات (واسع، عربي/إنجليزي) ----------
   طلب إنشاء/تعديل حقيقي يجب أن يستدعي أداة الملف فعليًا قبل أي رد
   نصي، والرد النهائي يُبنى حتميًا من نتيجة الأداة — لا من chat.
   نطبّع العربية (همزات/تشكيل/تطويل) حتى لا تفلت صيغ مثل «سوّي». */
function normalizePrompt(prompt = '') {
  return String(prompt)
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase();
}

const CREATE_VERB_RE =
  /(?:^|\s)(?:ابني|ابن|تبني|سوي|سو|تسوي|اكتب|تكتب|اصنع|تصنع|انشئ|انشا|اعمل|جهز|ضيف|تضيف|اضف|ارفق|ارسل|ابعت|حط|ولد|صمم|برمج|ابدا|ابغي|ابغا|اريد|عطني|اعطني|هات|ودي|احتاج|نحتاج|ابي)(?:لي|لنا)?(?:\s|$)|\b(create|make|build|write|generate|add|attach|send|give me|code|develop|implement|design|i want|i need|want a|need a)\b/;
const CREATE_STRONG_NOUN_RE =
  /(ملف|سكربت|نظام|مورد|مشروع|مكتبه)|\b(file|script|system|resource|project|library)\b/;
const CREATE_NOUN_RE =
  /(ملف|سكربت|كود|نظام|مورد|مشروع|داله|واجهه|قائمه|متجر|لعبه|تطبيق|بوت|خاصيه|زر|مكتبه|نافذه|سلايدر|ثيم|كلاس|موديول|هب|بانل|كومبوننت)|\b(file|script|code|system|resource|project|function|module|menu|gui|ui|library|hub|panel|window|slider|theme|class|component|shop|game|app|bot|feature|button|luau|lua|fivem)\b/;
/* توليد كود بلا فعل صريح: «مكتبة UI بلغة Luau» طلب إنشاء ملف، لا محادثة */
const CODE_GEN_NOUN_RE =
  /(مكتبه|سكربت|كود|نظام|واجهه)|\b(library|script|code|ui|gui|module)\b/;
const CODE_LANG_RE = /\b(luau|lua|luajit|fivem|roblox)\b|روبلوكس/;
const EDIT_VERB_RE =
  /(?:^|\s)(?:ضيف|تضيف|اضف|احذف|امسح|شيل|غير|بدل|اصلح|تصلح|حسن|طور|عدل|تعدل|حدث|رتب|نظف|اكمل|كمل|خليه|خليها)(?:ه|ها|لي)?(?:\s|$)|\b(add|remove|delete|change|fix|improve|edit|modify|update|refactor|rewrite|optimi[sz]e|complete|clean up)\b/;
const EXPLICIT_NEW_RE =
  /(ملف جديد|سكربت جديد|نظام جديد|مورد جديد|من الصفر|ملف ثاني|ملف اخر)|\b(new file|new script|new system|new resource|another file|from scratch)\b/;
const EXISTING_REF_RE =
  /(الملف المفتوح|هذا الملف|الملف الحالي|في الملف|علي الملف|على الملف|داخل الملف|نفس الملف)|\b(open file|this file|the file|current file)\b/;
const EDITOR_REF_RE = /(في المحرر|داخل المحرر|للمحرر)|\b(in the editor|into the editor|to the editor)\b/;
const QUESTION_RE =
  /^(كيف|ما هو|ما هي|ماهو|اشرح|ليه|لماذا|وش يعني|ايش يعني)|\b(how does|how do|what is|what does|why does|explain)\b|اشرح لي|فهمني/;
const FIVEM_RE = /\bfivem\b|citizenfx|فايف ?ام|فايفم/;

/**
 * يقرر: إنشاء ملف جديد، أم تعديل هدف موجود (ملف مفتوح حتى لو فارغ،
 * أو مرفق، أو كود داخل الرسالة)، أم طلب عادي يذهب للمحادثة.
 * «ضيف نظام/مورد/ملف» إنشاء، و«ضيف زر/خاصية» على ملف مفتوح تعديل.
 */
export function detectZenoFileIntent(prompt, { hasTarget = false } = {}) {
  const t = normalizePrompt(prompt);
  const fivemResource =
    FIVEM_RE.test(t) &&
    (/(مورد|نظام|سكربت)/.test(t) ||
      /\b(resource|system|script)\b/.test(t) ||
      (CREATE_VERB_RE.test(t) && /\b(client|server|fxmanifest)\b|كلاينت|سيرفر/.test(t)));
  const explicitNew = EXPLICIT_NEW_RE.test(t) || fivemResource;
  const createVerb = CREATE_VERB_RE.test(t);
  const strongNoun = CREATE_STRONG_NOUN_RE.test(t);
  const noun = CREATE_NOUN_RE.test(t);
  const editVerb = EDIT_VERB_RE.test(t);
  const editorRef = EDITOR_REF_RE.test(t);
  const existingRef = EXISTING_REF_RE.test(t);
  const attachAsk = /(ارفق|مرفق|للتنزيل)/.test(t) || /\b(attach|downloadable)\b/.test(t);

  /* سؤال/شرح بلا طلب ملف صريح: محادثة عادية، لا أداة ملف */
  if (QUESTION_RE.test(t) && !editorRef && !attachAsk && !explicitNew) {
    return { kind: null, fivemResource: false };
  }
  if (fivemResource && (createVerb || explicitNew)) {
    return { kind: 'create', fivemResource: true };
  }
  if (explicitNew && (createVerb || noun || editorRef)) {
    return { kind: 'create', fivemResource };
  }
  /* إشارة لملف موجود + هدف فعلي: تعديل (Diff معلّق)، لا ملف جديد */
  if (hasTarget && existingRef && (editVerb || createVerb)) {
    return { kind: 'edit', fivemResource: false };
  }
  if (hasTarget && editVerb && !(createVerb && strongNoun)) {
    return { kind: 'edit', fivemResource: false };
  }
  if (
    (createVerb && (noun || editorRef || attachAsk)) ||
    (editorRef && noun) ||
    attachAsk
  ) {
    return { kind: 'create', fivemResource };
  }
  if (hasTarget && editVerb) return { kind: 'edit', fivemResource: false };
  /* «مكتبة واجهة UI بلغة Luau...» بلا فعل: توليد كود = ملف فعلي */
  if (CODE_GEN_NOUN_RE.test(t) && (CODE_LANG_RE.test(t) || /\bui\b|واجهه|مكتبه/.test(t))) {
    return { kind: 'create', fivemResource };
  }
  return { kind: null, fivemResource: false };
}

/* خطة الملفات: مورد FiveM = fxmanifest + server + client (يُفتح client أخيرًا) */
function plannedFiles(prompt, intent, workspaceLanguage = 'luau') {
  if (intent?.fivemResource) {
    return [
      { name: 'fxmanifest.lua', role: 'the FiveM fxmanifest.lua manifest (fx_version, game, client_scripts and server_scripts listing client.lua and server.lua)' },
      { name: 'server.lua', role: 'the FiveM server-side server.lua' },
      { name: 'client.lua', role: 'the FiveM client-side client.lua' },
    ];
  }
  return [{ name: suggestedFileName(prompt, workspaceLanguage), role: '' }];
}

/* استخراج ملفات حقيقية من رد createfile بأشكاله الشائعة.
   لا محتوى فعلي = لا ملف، ولا ندّعي غير ذلك. */
function createdFilesFrom(data, fallbackName) {
  const raw = Array.isArray(data?.files)
    ? data.files
    : data?.file
      ? [data.file]
      : data && (typeof data.content === 'string' || typeof data.code === 'string')
        ? [data]
        : [];
  return raw
    .map((file) => {
      const content =
        typeof file?.content === 'string'
          ? file.content
          : typeof file?.code === 'string'
            ? file.code
            : '';
      const name = file?.name || file?.filename || fallbackName;
      if (!name || !content.trim()) return null;
      return {
        name,
        content,
        bytes: file.bytes ?? new Blob([content]).size,
        mime: file.mime || 'text/plain',
        language: file.language || languageOf(name),
      };
    })
    .filter(Boolean);
}

/* Diff محلي بسيط إن لم يرجع الخادم diff — حتى يراجع المستخدم قبل Accept */
function makeLineDiff(before = '', after = '') {
  const a = String(before).split('\n');
  const b = String(after).split('\n');
  if (a.length > 500 || b.length > 500) {
    return `--- before (${a.length} lines)\n+++ after (${b.length} lines)`;
  }
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out.push(`  ${a[i]}`); i += 1; j += 1; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(`- ${a[i]}`); i += 1; }
    else { out.push(`+ ${b[j]}`); j += 1; }
  }
  while (i < a.length) { out.push(`- ${a[i]}`); i += 1; }
  while (j < b.length) { out.push(`+ ${b[j]}`); j += 1; }
  return out.join('\n');
}

/* حماية أخيرة: رد chat عادي لا يجوز أن يدّعي إنشاء/تعديل لم يحدث */
const FALSE_CLAIM_RE =
  /(انشات|تم انشاء|ارفقت|تم ارفاق|عدلت الملف|تم تعديل الملف|طبقت التعديل|ساقوم بانشاء|ساقوم بعمل|سانشئ|سانشا|سارفق|جاري انشاء|جاري عمل|جاري تجهيز|سوف انشئ|سوف ارفق|ارفاقه لك|مرفق لك|الملف جاهز|انشئ لك|سويته لك)|\b(i(?:'ve| have)? (?:created|attached|edited|updated) (?:the|a|your) file|created and attached|attached above|file (?:has been|was) (?:created|attached|updated)|i(?:'ll| will) (?:now )?(?:create|attach|generate|make) (?:the|a|your) file|creating (?:the|your) file|generating (?:the|your) file|file is ready)\b/i;
function claimsFileAction(text) {
  return FALSE_CLAIM_RE.test(text || '') || FALSE_CLAIM_RE.test(normalizePrompt(text || ''));
}

function suggestedFileName(prompt, workspaceLanguage = 'luau') {
  const named = prompt.match(/[\w.-]+\.(?:luau|lua|txt|md|json|js|ts|html|css|csv|xml|ya?ml|toml|cfg|ini)\b/i);
  if (named) return named[0];
  if (/\bjson\b/i.test(prompt)) return 'zeno-file.json';
  if (/\b(markdown|readme)\b/i.test(prompt)) return 'zeno-file.md';
  if (/\bfivem\b|citizenfx|فايف ?ام/i.test(prompt) || workspaceLanguage === 'fivem') return 'client.lua';
  if (/ui[_ ]?library|مكتبه.*(واجهه|ui)|library.*\bui\b|\bui\b.*library/i.test(normalizePrompt(prompt))) return 'ui_library.luau';
  if (/luau/i.test(prompt)) return 'main.luau';
  if (/\blua\b|luajit/i.test(prompt)) return 'main.lua';
  if (workspaceLanguage === 'lua' || workspaceLanguage === 'luajit') return 'main.lua';
  return 'main.luau';
}

/* أوامر آمنة فقط من المتصفح — أي شيء آخر يُرفض قبل الإرسال */
const SAFE_COMMANDS = new Set([
  'ls', 'pwd', 'echo', 'date', 'whoami', 'hostname', 'uname', 'cat', 'head',
  'tail', 'wc', 'luau', 'lua', 'luac', 'stylua', 'selene',
]);

function extractCommand(prompt) {
  const fenced = prompt.match(/`([^`\n]+)`/);
  if (fenced) return fenced[1].trim();
  const labelled = prompt.match(
    /(?:run|execute|shell|command|شغّل|شغل)(?:\s+command)?\s*[:：]\s*(.+)$/i,
  );
  if (labelled) return labelled[1].trim();
  const after = prompt.match(/(?:run|execute|shell|command|شغّل|شغل)\s+(.+)$/i);
  return after ? after[1].trim() : null;
}

function shellVerdict(command) {
  if (!command) return { ok: false, reason: 'No command was given to run.' };
  if (/[;&|><$`\n]|\$\(|\.\.\//.test(command)) {
    return {
      ok: false,
      reason: `Blocked for safety: "${command}" uses shell operators or paths Zeno will not run from the browser.`,
    };
  }
  const [bin] = command.split(/\s+/);
  if (!SAFE_COMMANDS.has(bin)) {
    return {
      ok: false,
      reason: `Blocked for safety: "${bin}" is not in Zeno's safe command list (${[...SAFE_COMMANDS].join(', ')}).`,
    };
  }
  return { ok: true };
}

function codeBlockOf(prompt) {
  const match = prompt.match(/```(\w*)\n([\s\S]*?)```/);
  return match ? { language: match[1] || 'luau', code: match[2] } : null;
}

function languageOf(name = '', fallback = 'luau') {
  if (/\.luau$/i.test(name)) return 'luau';
  if (/\.lua$/i.test(name)) return 'lua';
  return fallback;
}

function summaryOf(data, keys) {
  if (!data) return '';
  if (typeof data === 'string') return data;
  for (const key of keys) {
    if (typeof data[key] === 'string' && data[key].trim()) return data[key];
  }
  return '';
}

/* اقتراحات متابعة محلية حسب الموضوع (ليست ردًا) */
function followUps(prompt) {
  const text = prompt.toLowerCase();
  if (/code|script|function|اكتب|كود/.test(text))
    return ['Protect this script with Maximum', 'Explain the code line by line', 'Make it work in FiveM'];
  if (/protect|obfuscat|maximum|تشفير|احمي/.test(text))
    return ['What does Anti-Tamper check?', 'Maximum vs Normal — which one?', 'Protect a FiveM resource'];
  if (/anti.?tamper|tamper|حماية/.test(text))
    return ['How strong is Maximum?', 'Can dumpers read my constants?', 'Protect my script now'];
  return ['How do I protect a file?', 'What is Anti-Tamper?', 'Which language should I pick?'];
}

function CodeBlock({ code, lang }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="zeno-codeblock">
      <div className="zeno-code-head">
        <span>{lang || 'code'}</span>
        <button
          type="button"
          aria-label="Copy code"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            } catch {
              /* الحافظة غير متاحة */
            }
          }}
        >
          <ZIcon name={copied ? 'check' : 'copy'} className="zeno-icon zeno-icon-sm" />
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="zeno-code">{code}</pre>
    </div>
  );
}

/* عرض Markdown أنيق: عناوين وقوائم وجداول وروابط وكود مضمّن */
function renderInline(line, keyBase) {
  return line
    .split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g)
    .filter(Boolean)
    .map((seg, m) => {
      const key = `${keyBase}-${m}`;
      if (seg.startsWith('**')) return <strong key={key}>{seg.slice(2, -2)}</strong>;
      if (seg.startsWith('`')) return <code key={key} className="zeno-inline-code">{seg.slice(1, -1)}</code>;
      const link = seg.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (link && /^https?:\/\//i.test(link[2])) {
        return (
          <a key={key} href={link[2]} target="_blank" rel="noreferrer noopener" className="zeno-link">
            {link[1]}
          </a>
        );
      }
      return seg;
    });
}

function renderRich(text) {
  const parts = text.split(/(```\w*\n[\s\S]*?(?:```|$))/g).filter(Boolean);
  return parts.flatMap((part, i) => {
    if (part.startsWith('```')) {
      const lang = (part.match(/^```(\w+)/) || [])[1] || 'code';
      const code = part.replace(/^```\w*\n?/, '').replace(/```$/, '');
      return [<CodeBlock key={i} code={code} lang={lang} />];
    }
    const lines = part.split('\n');
    const out = [];
    let list = null;
    let table = null;
    const flushList = () => {
      if (!list) return;
      const Tag = list.ordered ? 'ol' : 'ul';
      out.push(
        <Tag key={`l-${out.length}`} className="zeno-md-list">
          {list.items.map((item, j) => (
            <li key={j}>{renderInline(item, `li-${out.length}-${j}`)}</li>
          ))}
        </Tag>,
      );
      list = null;
    };
    const flushTable = () => {
      if (!table) return;
      out.push(
        <div key={`t-${out.length}`} className="zeno-table-wrap">
          <table className="zeno-table">
            <thead>
              <tr>{table.head.map((cell, j) => <th key={j}>{renderInline(cell, `th-${j}`)}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((row, r) => (
                <tr key={r}>{row.map((cell, j) => <td key={j}>{renderInline(cell, `td-${r}-${j}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      table = null;
    };
    const cellsOf = (line) =>
      line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    for (let n = 0; n < lines.length; n += 1) {
      const line = lines[n];
      const trimmed = line.trim();
      if (!trimmed) { flushList(); flushTable(); continue; }
      const heading = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        flushList(); flushTable();
        const level = Math.min(heading[1].length + 2, 6);
        const Tag = `h${level}`;
        out.push(<Tag key={`h-${n}`} className="zeno-md-heading">{renderInline(heading[2], `h-${n}`)}</Tag>);
        continue;
      }
      if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
        flushList(); flushTable();
        out.push(<hr key={`hr-${n}`} className="zeno-md-hr" />);
        continue;
      }
      if (trimmed.startsWith('> ')) {
        flushList(); flushTable();
        out.push(<blockquote key={`q-${n}`} className="zeno-md-quote">{renderInline(trimmed.slice(2), `q-${n}`)}</blockquote>);
        continue;
      }
      if (trimmed.startsWith('|') && /^\|?[\s:|-]+\|?$/.test(lines[n + 1]?.trim() || '') && lines[n + 1]?.includes('-')) {
        flushList();
        table = { head: cellsOf(trimmed), rows: [] };
        n += 1;
        continue;
      }
      if (table && trimmed.startsWith('|')) { table.rows.push(cellsOf(trimmed)); continue; }
      flushTable();
      const bullet = trimmed.match(/^[-*]\s+(.*)$/);
      const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
      if (bullet || numbered) {
        const ordered = Boolean(numbered);
        if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] }; }
        list.items.push((bullet || numbered)[1]);
        continue;
      }
      flushList();
      out.push(<p key={`p-${n}`}>{renderInline(trimmed, `p-${n}`)}</p>);
    }
    flushList(); flushTable();
    return out;
  });
}

/* صندوق المتغيرات داخل رسالة المستخدم */
function VariablesBoxView({ variables }) {
  if (!variables?.length) return null;
  return (
    <div className="zeno-vars-view" aria-label="Variables sent with this message">
      <span className="zeno-vars-view-head">
        <ZIcon name="braces" className="zeno-icon zeno-icon-sm" />
        Variables
      </span>
      <dl>
        {variables.map((v) => (
          <div key={v.id || v.name} className="zeno-vars-view-row">
            <dt>{v.name}</dt>
            <dd>{v.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function AttachmentView({ attachment, onOpen }) {
  if (!attachment) return null;
  if (attachment.kind === 'image' && attachment.dataUrl) {
    return (
      <figure className="zeno-attachment-image">
        <img src={attachment.dataUrl} alt={attachment.name} loading="lazy" />
        <figcaption>{attachment.name} · {formatBytes(attachment.size)}</figcaption>
      </figure>
    );
  }
  return (
    <span className="zeno-attachment">
      <ZIcon name={attachment.kind === 'image' ? 'image' : 'file'} className="zeno-icon zeno-icon-sm" />
      <span className="zeno-attachment-name">{attachment.name}</span>
      <small>{formatBytes(attachment.size)}{attachment.type ? ` · ${attachment.type.split('/').pop()}` : ''}</small>
      {onOpen && attachment.content ? (
        <button type="button" className="zeno-open-editor" onClick={() => onOpen(attachment)}>
          Open in editor
        </button>
      ) : null}
    </span>
  );
}

/* نتيجة تعديل ملف: diff + النسخة المعدلة مع نسخ/تنزيل */
function EditResult({ edit, onAccept, onReject, onOpen }) {
  const [copied, setCopied] = useState(false);
  if (!edit) return null;
  const download = () => {
    const blob = new Blob([edit.content || ''], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = edit.name || 'edited.lua';
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="zeno-edit-result">
      <p className="zeno-edit-title">
        <ZIcon name="edit" className="zeno-icon zeno-icon-sm" />
        <span>
          Proposed edit to <code>{edit.name}</code>
          {edit.status === 'pending' ? ' — not applied yet' : ''}
        </span>
        <span className="zeno-edit-actions-inline">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(edit.content || '');
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1400);
              } catch {
                /* الحافظة غير متاحة */
              }
            }}
          >
            <ZIcon name={copied ? 'check' : 'copy'} className="zeno-icon zeno-icon-sm" />
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" onClick={download}>
            <ZIcon name="download" className="zeno-icon zeno-icon-sm" />
            Download
          </button>
        </span>
      </p>
      {edit.status === 'pending' ? (
        <span className="zeno-diff-actions">
          <button type="button" className="zeno-diff-accept" onClick={() => onAccept?.(edit)}>
            <ZIcon name="check" className="zeno-icon zeno-icon-sm" /> Accept
          </button>
          <button type="button" onClick={() => onReject?.(edit)}>
            <ZIcon name="x" className="zeno-icon zeno-icon-sm" /> Reject
          </button>
          {onOpen ? <button type="button" onClick={() => onOpen({ ...edit, content: edit.before ?? '' })}>Open original in editor</button> : null}
        </span>
      ) : edit.status ? (
        <span className="zeno-diff-status">{edit.status === 'accepted' ? 'Accepted into workspace' : 'Rejected — file unchanged'}</span>
      ) : null}
      {edit.diff ? <pre className="zeno-diff">{edit.diff}</pre> : null}
      {edit.content ? (
        <CodeBlock code={edit.content} lang={languageOf(edit.name)} />
      ) : null}
    </div>
  );
}

/* ملفات أنشأها Zeno وأرفقها في رده: تنزيل حقيقي + نسخ + معاينة */
function GeneratedFile({ file, onOpen }) {
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState(false);
  if (!file?.content) return null;
  const size = file.bytes ?? new Blob([file.content]).size;
  const download = () => {
    const blob = new Blob([file.content], { type: file.mime || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name || 'zeno-file.txt';
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="zeno-generated-file">
      <span className="zeno-generated-file-icon" aria-hidden="true">
        <ZIcon name="file" className="zeno-icon" />
      </span>
      <span className="zeno-generated-file-meta">
        <strong>{file.name}</strong>
        <small>
          {formatBytes(size)}
          {file.language ? ` · ${file.language}` : ''}
        </small>
      </span>
      <span className="zeno-generated-file-actions">
        {onOpen ? (
          <button type="button" onClick={() => onOpen(file)}>
            <ZIcon name="code" className="zeno-icon zeno-icon-sm" /> Editor
          </button>
        ) : null}
        <button type="button" onClick={() => setPreview((v) => !v)} aria-expanded={preview}>
          <ZIcon name="eye" className="zeno-icon zeno-icon-sm" />
          {preview ? 'Hide' : 'Preview'}
        </button>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(file.content);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            } catch {
              /* الحافظة غير متاحة */
            }
          }}
        >
          <ZIcon name={copied ? 'check' : 'copy'} className="zeno-icon zeno-icon-sm" />
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="zeno-generated-file-download" onClick={download}>
          <ZIcon name="download" className="zeno-icon zeno-icon-sm" />
          Download
        </button>
      </span>
      {preview ? (
        <div className="zeno-generated-file-preview">
          <CodeBlock code={file.content} lang={file.language || languageOf(file.name)} />
        </div>
      ) : null}
    </div>
  );
}

function GeneratedFiles({ files, onOpen }) {
  if (!files?.length) return null;
  return (
    <div className="zeno-generated-files" aria-label="Files attached by Zeno">
      {files.map((file, index) => (
        <GeneratedFile key={`${file.name}-${index}`} file={file} onOpen={onOpen} />
      ))}
    </div>
  );
}


/* ---------- مساحة العمل: ملفات + محرر كود بروح OpenHands ---------- */
const LANGUAGES = [
  { id: 'luau', label: 'Luau', ext: 'luau' },
  { id: 'lua', label: 'Lua', ext: 'lua' },
  { id: 'fivem', label: 'FiveM', ext: 'lua' },
  { id: 'luajit', label: 'LuaJIT', ext: 'lua' },
];

const TEMPLATES = [
  {
    id: 'luau-system', language: 'luau', name: 'main.luau', label: 'Luau system',
    prompt: 'Build a Luau system in the open file and explain it briefly.',
    content: '-- Luau system\nlocal Players = game:GetService("Players")\n\nlocal function onPlayerAdded(player)\n\tprint("Welcome", player.Name)\nend\n\nPlayers.PlayerAdded:Connect(onPlayerAdded)\n',
  },
  {
    id: 'fivem-resource', language: 'fivem', name: 'client.lua', label: 'FiveM resource',
    prompt: 'Create a FiveM resource with client and server files in this workspace.',
    content: '-- FiveM client\nRegisterNetEvent("zeox:notify", function(message)\n\tprint(message)\nend)\n\nCreateThread(function()\n\twhile true do\n\t\tWait(1000)\n\tend\nend)\n',
  },
  {
    id: 'luajit-fix', language: 'luajit', name: 'main.lua', label: 'LuaJIT script',
    prompt: 'Fix and optimize the open LuaJIT file, then show the diff.',
    content: '-- LuaJIT\nlocal bit = require("bit")\n\nlocal function flags(value)\n\treturn bit.band(value, 0xff)\nend\n\nprint(flags(511))\n',
  },
  {
    id: 'lua-protect', language: 'lua', name: 'script.lua', label: 'Lua script',
    prompt: 'Improve the open Lua file and prepare it for Maximum protection.',
    content: '-- Lua script\nlocal M = {}\n\nfunction M.start()\n\tprint("Zeox")\nend\n\nreturn M\n',
  },
];

function workspaceFile(name, content = '', language = 'luau') {
  return { id: uid(), name, content, language, updatedAt: Date.now() };
}

function highlightCode(code) {
  const pattern = /(--\[\[[\s\S]*?\]\]|--[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(local|function|end|if|then|else|elseif|for|while|do|return|break|repeat|until|in|and|or|not|nil|true|false|continue|export|type)\b|\b(\d+(?:\.\d+)?)\b|\b(game|workspace|script|print|warn|require|pairs|ipairs|tostring|tonumber|Instance|Vector3|CFrame|Color3|UDim2|Enum|task|math|string|table|bit32|buffer|coroutine|pcall|xpcall|typeof|select|unpack|setmetatable|getmetatable)\b/g;
  const out = [];
  let last = 0;
  let match;
  let key = 0;
  while ((match = pattern.exec(code)) !== null) {
    if (match.index > last) out.push(code.slice(last, match.index));
    const cls = match[1] ? 'tok-comment' : match[2] ? 'tok-string' : match[3] ? 'tok-keyword' : match[4] ? 'tok-number' : 'tok-builtin';
    out.push(<span key={key++} className={cls}>{match[0]}</span>);
    last = match.index + match[0].length;
    if (match[0].length === 0) pattern.lastIndex += 1;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

function CodeEditor({ files, activeFile, language, pendingEdit, onSelect, onChange, onRename, onNew, onCloseFile, onClosePanel, onLanguage, onAccept, onReject }) {
  const [copied, setCopied] = useState(false);
  const areaRef = useRef(null);
  const preRef = useRef(null);
  const gutterRef = useRef(null);
  const content = activeFile?.content || '';
  const lines = Math.max(1, content.split('\n').length);
  const sync = () => {
    const area = areaRef.current;
    if (!area) return;
    if (preRef.current) { preRef.current.scrollTop = area.scrollTop; preRef.current.scrollLeft = area.scrollLeft; }
    if (gutterRef.current) gutterRef.current.scrollTop = area.scrollTop;
  };
  const download = () => {
    if (!activeFile) return;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.name || 'main.luau';
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <aside className="zeno-editor" aria-label="Code editor">
      <div className="zeno-editor-head">
        <span className="zeno-editor-title"><ZIcon name="code" className="zeno-icon zeno-icon-sm" /> Editor</span>
        <label className="zeno-editor-lang">
          <span className="visually-hidden">Language</span>
          <select value={language} onChange={(e) => onLanguage(e.target.value)} aria-label="Workspace language">
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </label>
        <button type="button" aria-label="New file" title="New file" onClick={onNew}><ZIcon name="plus" className="zeno-icon zeno-icon-sm" /></button>
        <button type="button" aria-label="Copy file" title="Copy file" disabled={!activeFile} onClick={async () => {
          try { await navigator.clipboard.writeText(content); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { /* ignore */ }
        }}><ZIcon name={copied ? 'check' : 'copy'} className="zeno-icon zeno-icon-sm" /></button>
        <button type="button" aria-label="Download file" title="Download file" disabled={!activeFile} onClick={download}><ZIcon name="download" className="zeno-icon zeno-icon-sm" /></button>
        <button type="button" aria-label="Close editor" title="Close editor" onClick={onClosePanel}><ZIcon name="x" className="zeno-icon zeno-icon-sm" /></button>
      </div>
      <div className="zeno-editor-tabs" role="tablist" aria-label="Open files">
        {files.map((file) => (
          <span key={file.id} className={`zeno-editor-tab${file.id === activeFile?.id ? ' zeno-editor-tab-active' : ''}`}>
            <button type="button" role="tab" aria-selected={file.id === activeFile?.id} onClick={() => onSelect(file.id)}>
              <ZIcon name="file" className="zeno-icon zeno-icon-xs" />{file.name}
            </button>
            <button type="button" aria-label={`Close ${file.name}`} onClick={() => onCloseFile(file.id)}><ZIcon name="x" className="zeno-icon zeno-icon-xs" /></button>
          </span>
        ))}
        <button type="button" className="zeno-editor-tab-new" onClick={onNew} aria-label="Create a new file"><ZIcon name="plus" className="zeno-icon zeno-icon-xs" /></button>
      </div>
      {activeFile ? (
        <>
          <div className="zeno-editor-filebar">
            <input value={activeFile.name} aria-label="File name" onChange={(e) => onRename(e.target.value)} />
            <small>{formatBytes(new Blob([content]).size)} · {lines} lines · saved locally</small>
          </div>
          {pendingEdit ? (
            <div className="zeno-editor-diffbar" role="status">
              <span>Zeno proposed an edit to <code>{pendingEdit.name}</code> — not applied yet. Review the diff in chat.</span>
              <button type="button" className="zeno-diff-accept" onClick={() => onAccept(pendingEdit)}>Accept</button>
              <button type="button" onClick={() => onReject(pendingEdit)}>Reject</button>
            </div>
          ) : null}
          <div className="zeno-editor-body">
            <div className="zeno-editor-gutter" ref={gutterRef} aria-hidden="true">
              {Array.from({ length: lines }, (_, i) => <span key={i}>{i + 1}</span>)}
            </div>
            <div className="zeno-editor-codewrap">
              <pre ref={preRef} className="zeno-editor-highlight" aria-hidden="true"><code>{highlightCode(content)}{'\n'}</code></pre>
              <textarea
                ref={areaRef}
                className="zeno-editor-textarea"
                value={content}
                spellCheck={false}
                aria-label={`Edit ${activeFile.name}`}
                placeholder="Write Luau, Lua, FiveM or LuaJIT code..."
                onScroll={sync}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const area = e.currentTarget;
                    const next = `${content.slice(0, area.selectionStart)}\t${content.slice(area.selectionEnd)}`;
                    onChange(next);
                    window.requestAnimationFrame(() => { area.selectionStart = area.selectionEnd = area.selectionStart + 1; });
                  }
                }}
              />
            </div>
          </div>
        </>
      ) : (
        <div className="zeno-editor-empty">
          <ZIcon name="folder" className="zeno-icon" />
          <p>No file open. Create one, attach a file, or ask Zeno to create it.</p>
          <button type="button" onClick={onNew}>New file</button>
        </div>
      )}
    </aside>
  );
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
    variables: [],
    files: [],
    activeFileId: null,
    languageId: 'luau',
    editorOpen: false,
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
  const [attachments, setAttachments] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [varsOpen, setVarsOpen] = useState(false);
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
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');

  const fileRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const timers = useRef([]);
  const abortRef = useRef(null);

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
  const variables = Array.isArray(active.variables) ? active.variables : [];
  const workspaceFiles = Array.isArray(active.files) ? active.files : [];
  const activeFile =
    workspaceFiles.find((f) => f.id === active.activeFileId) || workspaceFiles[0] || null;
  const languageId = LANGUAGES.some((l) => l.id === active.languageId)
    ? active.languageId
    : 'luau';
  const editorOpen = Boolean(active.editorOpen);
  const pendingEdit =
    [...messages].reverse().find((m) => m.edit?.status === 'pending')?.edit || null;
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


  const upsertWorkspaceFile = (chatId, incoming, { open = true } = {}) => {
    if (!incoming?.name) return null;
    let fileId = incoming.id || null;
    patchConversation(chatId, (c) => {
      const files = Array.isArray(c.files) ? [...c.files] : [];
      const index = files.findIndex(
        (f) => (incoming.id && f.id === incoming.id) || f.name === incoming.name,
      );
      const file = {
        id: index >= 0 ? files[index].id : incoming.id || uid(),
        name: incoming.name,
        content: incoming.content || '',
        language: incoming.language || c.languageId || 'luau',
        updatedAt: Date.now(),
      };
      fileId = file.id;
      if (index >= 0) files[index] = file;
      else files.push(file);
      return {
        files,
        activeFileId: open ? file.id : c.activeFileId,
        editorOpen: open ? true : c.editorOpen,
        languageId: file.language || c.languageId,
      };
    });
    return fileId;
  };

  const openInEditor = (file) => {
    if (!file) return;
    upsertWorkspaceFile(active.id, {
      name: file.name || 'main.luau',
      content: file.content || '',
      language: file.language || languageOf(file.name, languageId),
    });
  };

  const newWorkspaceFile = (template = null) => {
    const lang = template?.language || languageId;
    const ext = LANGUAGES.find((l) => l.id === lang)?.ext || 'luau';
    let name = template?.name || `main.${ext}`;
    if (workspaceFiles.some((f) => f.name === name) && !template) {
      let n = 2;
      while (workspaceFiles.some((f) => f.name === `main-${n}.${ext}`)) n += 1;
      name = `main-${n}.${ext}`;
    }
    const existing = template && workspaceFiles.find((f) => f.name === name);
    if (existing) {
      patchConversation(active.id, { activeFileId: existing.id, editorOpen: true, languageId: lang });
    } else {
      upsertWorkspaceFile(active.id, {
        name,
        content: template?.content || `-- ${name}\n`,
        language: lang,
      });
    }
    if (template?.prompt) setInput(template.prompt);
  };

  const decideEdit = (edit, accepted) => {
    if (!edit) return;
    if (accepted && edit.content != null) {
      upsertWorkspaceFile(active.id, {
        name: edit.name,
        content: edit.content,
        language: languageOf(edit.name, languageId),
      });
    }
    setChatMessages(active.id, (current) =>
      current.map((m) =>
        m.edit &&
        m.edit.status === 'pending' &&
        (edit.id ? m.edit.id === edit.id : m.edit.name === edit.name)
          ? { ...m, edit: { ...m.edit, status: accepted ? 'accepted' : 'rejected' } }
          : m,
      ),
    );
    setNotice(
      accepted
        ? `${edit.name} updated in the editor.`
        : `${edit.name} left unchanged.`,
    );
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
    abortRef.current?.abort();
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    if (busyChatId) {
      setChatMessages(busyChatId, (current) =>
        current.map((m) =>
          m.steps
            ? {
                ...m,
                steps: m.steps.map((step) =>
                  step.status === 'running' || step.status === 'pending'
                    ? { ...step, status: 'failed', error: step.error || 'Stopped.' }
                    : step,
                ),
              }
            : m,
        ),
      );
    }
    setThinking(false);
    setStreaming(false);
    setBusyChatId(null);
  };

  /* تجهيز المرفقات: نصوص تُقرأ للـAPI، وصور تُعرض وتُرسل كبيانات */
  const MAX_FILES = 8;
  const MAX_FILE_BYTES = 4 * 1024 * 1024;
  const TEXT_EXT = /\.(lua|luau|txt|md|json|js|ts|jsx|tsx|css|html|xml|csv|log|cfg|ini|ya?ml)$/i;

  const readAsDataUrl = (file) =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });

  const addFiles = async (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    const room = MAX_FILES - attachments.length;
    if (room <= 0) {
      setNotice(`You can attach up to ${MAX_FILES} files per message.`);
      return;
    }
    const accepted = [];
    for (const file of incoming.slice(0, room)) {
      if (file.size > MAX_FILE_BYTES) {
        setNotice(`"${file.name}" is larger than 4 MB and was skipped.`);
        continue;
      }
      const isImage = file.type.startsWith('image/');
      const isText = file.type.startsWith('text/') || TEXT_EXT.test(file.name) || !file.type;
      if (!isImage && !isText) {
        setNotice(`"${file.name}" is not a text or image file Zeno can read yet.`);
        continue;
      }
      accepted.push({
        id: uid(),
        name: file.name,
        size: file.size,
        type: file.type || 'text/plain',
        kind: isImage ? 'image' : 'file',
        content: isText ? (await file.text().catch(() => '')).slice(0, 300000) : '',
        dataUrl: isImage ? await readAsDataUrl(file) : '',
      });
    }
    if (incoming.length > room) {
      setNotice(`Only the first ${room} file(s) were attached (max ${MAX_FILES}).`);
    }
    if (accepted.length) setAttachments((current) => [...current, ...accepted]);
  };

  const runReply = async (chatId, prompt, sentAttachments, historyMessages = [], sentVariables = [], workspaceSnapshot = null) => {
    const apiMode = modeId === 'deep' ? 'deepthink' : modeId;
    const replyId = uid();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setBusyChatId(chatId);
    setThinking(true);
    setStreaming(false);

    const steps = [];
    const contextParts = [];
    let editResult = null;
    let generatedFiles = [];
    const publish = (patch = {}) =>
      setChatMessages(chatId, (current) =>
        current.map((m) =>
          m.id === replyId
            ? { ...m, steps: steps.map((step) => ({ ...step })), ...patch }
            : m,
        ),
      );
    setChatMessages(chatId, (current) => [
      ...current,
      {
        id: replyId,
        role: 'zeno',
        text: '',
        model: model.name,
        steps: [],
        followUps: [],
        rating: null,
        error: null,
        edit: null,
      },
    ]);

    let planClock = performance.now();
    const advancePlan = () => {
      const next = steps.find((step) => step.kind === 'plan' && step.status === 'pending');
      if (next) {
        next.status = 'done';
        next.ms = Math.max(0, Math.round(performance.now() - planClock));
        planClock = performance.now();
      }
    };

    /* خطوة واحدة = استدعاء API حقيقي واحد، بمدة وحالة صادقة */
    const runStep = async (kind, detail, call, describe) => {
      const step = {
        id: uid(),
        kind,
        detail: detail || '',
        status: 'running',
        ms: null,
        output: '',
        error: '',
      };
      steps.push(step);
      publish();
      const started = performance.now();
      try {
        const data = await call();
        step.ms = Math.round(performance.now() - started);
        step.status = 'done';
        step.output = describe ? describe(data) || '' : '';
        if (kind !== 'plan') advancePlan();
        publish();
        return data;
      } catch (error) {
        step.ms = Math.round(performance.now() - started);
        step.status = 'failed';
        step.error =
          error?.name === 'AbortError'
            ? 'Stopped.'
            : error?.message || 'Something went wrong.';
        publish();
        throw error;
      }
    };

    const history = historyMessages
      .filter((m) => m.text)
      .slice(-10)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));

    const snapshotFiles = workspaceSnapshot?.files || [];
    const snapshotActive =
      snapshotFiles.find((f) => f.id === workspaceSnapshot?.activeFileId) ||
      snapshotFiles[0] ||
      null;
    if (snapshotFiles.length) {
      contextParts.push(
        `Workspace files: ${snapshotFiles.map((f) => f.name).join(', ')}. `
          + `Active language: ${workspaceSnapshot?.languageId || 'luau'}. `
          + 'You can edit the open file and create new files in this workspace.',
      );
      if (snapshotActive?.content) {
        contextParts.push(
          `Open file ${snapshotActive.name} content:
${snapshotActive.content.slice(0, 60000)}`,
        );
      }
    }

    /* نية الملف تُحسم قبل أي خطوة: طلب ملف = أداة فعليًا أولًا،
       بلا thinking يسبقها أو يوقفها أو يستهلكها، وبلا رد chat بعدها */
    const sentFiles = (Array.isArray(sentAttachments)
      ? sentAttachments
      : sentAttachments
        ? [sentAttachments]
        : []
    ).filter(Boolean);
    const inlineCodeEarly = codeBlockOf(prompt);
    const mentionedName = prompt.match(FILE_RE)?.[0] || null;
    const mentionedWorkspace = mentionedName
      ? snapshotFiles.find(
          (f) => f.name.toLowerCase() === mentionedName.toLowerCase(),
        ) || null
      : null;
    const attachedTarget =
      sentFiles.find((f) => f.kind !== 'image' && f.name && typeof f.content === 'string') ||
      null;
    /* الملف المفتوح هدف تعديل حتى لو فارغ تمامًا */
    const editTargetCandidate = mentionedWorkspace
      ? { name: mentionedWorkspace.name, content: mentionedWorkspace.content || '' }
      : attachedTarget
        ? { name: attachedTarget.name, content: attachedTarget.content || '' }
        : inlineCodeEarly
          ? {
              name: suggestedFileName(prompt, workspaceSnapshot?.languageId || 'luau'),
              content: inlineCodeEarly.code,
            }
          : snapshotActive
            ? { name: snapshotActive.name, content: snapshotActive.content || '' }
            : null;
    const intent = detectZenoFileIntent(prompt, {
      hasTarget: Boolean(editTargetCandidate),
    });
    const arabicReply = /[\u0600-\u06FF]/.test(prompt);
    const toolContext = [
      ...contextParts,
      ...(sentVariables.length
        ? [
            `User variables (use these exact values):\n${sentVariables
              .map((v) => `${v.name} = ${v.value}`)
              .join('\n')}`,
          ]
        : []),
      ...sentFiles
        .filter((f) => f.content)
        .map((f) => `Attached file ${f.name} content:\n${f.content.slice(0, 60000)}`),
    ].join('\n\n');

    try {
      /* 0) طلب ملف: createfile/editfile فعليًا قبل أي نص، والرد حتمي
            من نتيجة الأداة بعد فتح الملف في المحرر فعليًا */
      if (intent.kind === 'create') {
        const plan = plannedFiles(prompt, intent, workspaceSnapshot?.languageId || 'luau');
        /* اسم غير مذكور صراحة لا يدهس ملفًا موجودًا */
        if (plan.length === 1 && !mentionedName) {
          let name = plan[0].name;
          if (snapshotFiles.some((f) => f.name === name)) {
            const dot = name.lastIndexOf('.');
            const base = dot > 0 ? name.slice(0, dot) : name;
            const ext = dot > 0 ? name.slice(dot) : '';
            let n = 2;
            while (snapshotFiles.some((f) => f.name === `${base}-${n}${ext}`)) n += 1;
            name = `${base}-${n}${ext}`;
          }
          plan[0] = { ...plan[0], name };
        }
        const failCreate = (item, message, code) => {
          const done = generatedFiles.map((f) => f.name);
          const error = new Error(
            arabicReply
              ? `فشل إنشاء ${item.name}: ${message}${done.length ? ` الملفات التي أُنشئت فعليًا قبل الفشل: ${done.join('، ')}.` : ' لم يُنشأ أي ملف.'}`
              : `Creating ${item.name} failed: ${message}${done.length ? ` Files actually created before the failure: ${done.join(', ')}.` : ' No file was created.'}`,
          );
          error.code = code || null;
          return error;
        };
        for (const item of plan) {
          if (generatedFiles.some((f) => f.name === item.name)) continue;
          let created;
          try {
            created = await runStep(
              'create',
              item.name,
              () =>
                zenoCreateFile(
                  {
                    instruction: item.role
                      ? `${prompt}\n\nCreate only ${item.role}. The file name must be exactly ${item.name}. Return the complete file content.`
                      : prompt,
                    name: item.name,
                    model: modelId,
                    context: toolContext,
                  },
                  { signal },
                ),
              (data) => {
                const files = createdFilesFrom(data, item.name);
                return files.length
                  ? files
                      .map((f) => `Created ${f.name} · ${formatBytes(f.bytes)}`)
                      .join('\n')
                  : 'Server returned no file content.';
              },
            );
          } catch (error) {
            if (error?.name === 'AbortError' || signal.aborted) throw error;
            throw failCreate(item, error?.message || 'Something went wrong.', error?.code);
          }
          const files = createdFilesFrom(created, item.name);
          if (!files.length) {
            throw failCreate(
              item,
              arabicReply
                ? 'رجع الخادم بدون محتوى ملف فعلي.'
                : 'The server returned no actual file content.',
              'EMPTY_FILE',
            );
          }
          for (const file of files) {
            const existingIndex = generatedFiles.findIndex((f) => f.name === file.name);
            if (existingIndex >= 0) generatedFiles[existingIndex] = file;
            else generatedFiles.push(file);
            /* فتح فعلي في المحرر قبل أي ادعاء في النص */
            upsertWorkspaceFile(chatId, {
              name: file.name,
              content: file.content,
              language: file.language || languageOf(file.name, workspaceSnapshot?.languageId || 'luau'),
            });
          }
          publish({ files: [...generatedFiles] });
        }
        /* الملف الرئيسي أخيرًا في الواجهة (client في مورد FiveM) */
        const lastPlanned = [...plan]
          .reverse()
          .find((item) => generatedFiles.some((f) => f.name === item.name));
        if (lastPlanned) {
          const main = generatedFiles.find((f) => f.name === lastPlanned.name);
          upsertWorkspaceFile(chatId, {
            name: main.name,
            content: main.content,
            language: main.language || languageOf(main.name, workspaceSnapshot?.languageId || 'luau'),
          });
        }
        if (model.cost > 0) {
          setCredits((current) => Math.max(0, current - model.cost));
        }
        const names = generatedFiles.map((f) => `\`${f.name}\``).join(arabicReply ? ' و' : ', ');
        publish({
          files: [...generatedFiles],
          text:
            generatedFiles.length === 1
              ? arabicReply
                ? `تم إنشاء الملف ${names} وفتحه في المحرر.`
                : `Created ${names} and opened it in the editor.`
              : arabicReply
                ? `تم إنشاء الملفات ${names} وفتحها في المحرر.`
                : `Created ${names} and opened them in the editor.`,
          followUps: followUps(prompt),
        });
        return;
      }

      if (intent.kind === 'edit' && editTargetCandidate) {
        const { name, content } = editTargetCandidate;
        let edited;
        try {
          edited = await runStep(
            'edit',
            name,
            () =>
              zenoEditFile(
                { name, content, instruction: prompt, model: modelId },
                { signal },
              ),
            (data) =>
              summaryOf(data, ['summary', 'explanation', 'text']) ||
              `Proposed edit for ${name} ready for review.`,
          );
        } catch (error) {
          if (error?.name === 'AbortError' || signal.aborted) throw error;
          const wrapped = new Error(
            arabicReply
              ? `فشل تعديل ${name}، ولم يتغير الملف: ${error?.message || 'حدث خطأ.'}`
              : `Editing ${name} failed and the file was left unchanged: ${error?.message || 'Something went wrong.'}`,
          );
          wrapped.code = error?.code || null;
          throw wrapped;
        }
        const editedContent =
          summaryOf(edited, ['content', 'edited', 'code', 'result']) ||
          (typeof edited?.file?.content === 'string' ? edited.file.content : '');
        if (!editedContent.trim()) {
          const error = new Error(
            arabicReply
              ? `فشل تعديل ${name}: رجع الخادم بدون محتوى معدّل، فلم يتغير الملف.`
              : `Editing ${name} failed: the server returned no edited content, so the file was left unchanged.`,
          );
          error.code = 'EMPTY_EDIT';
          throw error;
        }
        if (editedContent === content) {
          publish({
            text: arabicReply
              ? `رجع الخادم بنفس محتوى \`${name}\`، فلا يوجد تغيير مقترح ولم يتغير الملف.`
              : `The server returned \`${name}\` unchanged, so there is no proposed change and the file was left as-is.`,
            followUps: followUps(prompt),
          });
          return;
        }
        editResult = {
          id: uid(),
          name,
          content: editedContent,
          diff: summaryOf(edited, ['diff']) || makeLineDiff(content, editedContent),
          before: content,
          status: 'pending',
        };
        /* الأصل يُفتح في المحرر كما هو؛ التعديل معلّق حتى Accept */
        upsertWorkspaceFile(chatId, {
          name,
          content,
          language: languageOf(name, workspaceSnapshot?.languageId || 'luau'),
        });
        if (model.cost > 0) {
          setCredits((current) => Math.max(0, current - model.cost));
        }
        publish({
          edit: editResult,
          text: arabicReply
            ? `جهّزت تعديلًا مقترحًا على \`${name}\` — لم يُطبق بعد. راجع الـDiff واضغط Accept لتطبيقه في المحرر أو Reject لرفضه.`
            : `Prepared a proposed edit to \`${name}\` — it is not applied yet. Review the diff and press Accept to apply it in the editor, or Reject to discard it.`,
          followUps: followUps(prompt),
        });
        return;
      }

      /* 1) التفكير والخطة — للطلبات العادية، وفشلها لا يوقف الرد */
      let thinkingData = {};
      try {
        thinkingData = await runStep(
          'thinking',
        `${model.name} · ${mode.label}`,
        () =>
          zenoThinking(
            { prompt, model: modelId, mode: apiMode, history },
            { signal },
          ),
          (data) =>
            summaryOf(data, ['thinking', 'analysis', 'summary', 'text']) ||
            'Plan ready.',
        );
      } catch (error) {
        if (error?.name === 'AbortError' || signal.aborted) throw error;
        /* خطوة التفكير فشلت وظاهرة كذلك؛ الرد العادي يكمل بدونها */
        thinkingData = {};
      }
      const planItems =
        thinkingData.plan || thinkingData.steps || thinkingData.thinking?.plan || [];
      if (Array.isArray(planItems)) {
        for (const item of planItems.slice(0, 8)) {
          const label =
            typeof item === 'string'
              ? item
              : item?.title || item?.label || item?.step || item?.description || '';
          if (label) {
            steps.push({
              id: uid(),
              kind: 'plan',
              label,
              detail: '',
              status: 'pending',
              ms: null,
              output: '',
              error: '',
            });
          }
        }
        publish();
      }
      const planText = summaryOf(thinkingData, ['thinking', 'analysis', 'summary']);
      if (planText) contextParts.push(`Thinking plan:\n${planText}`);
      if (planItems.length) {
        contextParts.push(
          `Plan steps:\n${planItems
            .map((item) => `- ${typeof item === 'string' ? item : item?.title || item?.label || ''}`)
            .join('\n')}`,
        );
      }

      /* 2) رابط في الطلب: جلب الملف ثم قراءته عند الحاجة */
      let file = attachedTarget?.content
        ? { name: attachedTarget.name, content: attachedTarget.content }
        : null;
      if (sentVariables.length) {
        contextParts.push(
          `User variables (use these exact values):
${sentVariables
            .map((v) => `${v.name} = ${v.value}`)
            .join('\n')}`,
        );
      }
      for (const image of sentFiles.filter((f) => f.kind === 'image')) {
        contextParts.push(
          `User attached an image named "${image.name}" (${formatBytes(image.size)}). If you cannot see image pixels, say so honestly and ask what to check in it.`,
        );
      }
      /* خطوات مساعدة (جلب/قراءة/بحث/فحص) ليست قاتلة أبدًا:
         فشلها يظهر في الخطوات ويكمل الرد، ولا يلغي ملفًا أُنشئ فعلًا.
         أصل عطل SpeedTest.lua: قراءة ملف مذكور بمحتوى فارغ فشل
         بـ MISSING_CONTENT وأوقف كل شيء قبل الإنشاء. */
      const bestEffort = async (fn) => {
        try {
          return await fn();
        } catch (error) {
          if (error?.name === 'AbortError' || signal.aborted) throw error;
          return null;
        }
      };
      const url = prompt.match(URL_RE)?.[0];
      if (url) {
        const fetched = await bestEffort(() =>
          runStep(
            'fetch',
            url,
            () => zenoFetchFile({ url }, { signal }),
            (data) => {
              const content = summaryOf(data, ['content', 'text', 'body']);
              return `Fetched ${data.name || data.filename || url}${
                content ? ` · ${formatBytes(new Blob([content]).size)}` : ''
              }`;
            },
          ),
        );
        const fetchedContent = fetched
          ? summaryOf(fetched, ['content', 'text', 'body'])
          : '';
        if (fetchedContent) {
          file = {
            name:
              fetched.name ||
              fetched.filename ||
              url.split('/').pop()?.split('?')[0] ||
              'fetched.txt',
            content: fetchedContent,
          };
        } else if (!fetched) {
          contextParts.push(
            `Fetching ${url} failed; do not claim its content was read.`,
          );
        }
      }

      /* 3) قراءة ملفات ذات محتوى فعلي فقط. ملف مذكور غير موجود في
            مساحة العمل أو فارغ: لا نستدعي readfile بمحتوى فارغ
            (MISSING_CONTENT) ولا نجعله خطوة قاتلة — طلب الإنشاء
            أصلًا ذهب لفرع createfile قبل هنا. */
      const mentionedFile = mentionedName;
      const readTargets = sentFiles.filter((f) => f.content).slice(0, 4);
      if (!readTargets.length && file?.content) readTargets.push(file);
      if (!readTargets.length && mentionedFile) {
        if (mentionedWorkspace?.content) {
          readTargets.push({
            name: mentionedWorkspace.name,
            content: mentionedWorkspace.content,
          });
        } else {
          contextParts.push(
            mentionedWorkspace
              ? `File ${mentionedFile} exists in the workspace but is empty; it was not sent to readfile.`
              : `File ${mentionedFile} was mentioned but is not in the workspace and has no content to read; it was not sent to readfile. Do not claim it was read.`,
          );
        }
      }
      for (const target of readTargets) {
        if (!target.content) continue;
        const read = await bestEffort(() =>
          runStep(
            'read',
            target.name,
            () =>
              zenoReadFile(
                { name: target.name, content: target.content, question: prompt, model: modelId },
                { signal },
              ),
            (data) =>
              summaryOf(data, ['summary', 'analysis', 'text', 'result']) ||
              `Read ${target.name}.`,
          ),
        );
        const readSummary = read
          ? summaryOf(read, ['summary', 'analysis', 'text', 'result'])
          : '';
        if (readSummary) contextParts.push(`File ${target.name}:\n${readSummary}`);
        if (!read) {
          contextParts.push(
            `Reading ${target.name} via readfile failed; use its content below directly and do not claim the read step succeeded.`,
          );
        }
        contextParts.push(
          `File ${target.name} content:\n${target.content.slice(0, 60000)}`,
        );
        if (!file && read && summaryOf(read, ['content'])) {
          file = { name: target.name, content: read.content };
        }
      }

      /* 4) بحث داخل الملفات المرفقة */
      const documents = [
        ...(file ? [{ name: file.name, content: file.content }] : []),
        ...historyMessages.flatMap((m) =>
          (m.attachments || (m.attachment ? [m.attachment] : []))
            .filter((a) => a?.content)
            .map((a) => ({ name: a.name, content: a.content })),
        ),
        ...sentFiles
          .filter((f) => f.content)
          .map((f) => ({ name: f.name, content: f.content })),
      ].filter(
        (doc, index, all) =>
          all.findIndex((other) => other.name === doc.name) === index,
      );
      if (SEARCH_RE.test(prompt) && documents.length) {
        const found = await bestEffort(() =>
          runStep(
          'search',
          prompt.slice(0, 60),
          () => zenoSearch({ query: prompt, documents }, { signal }),
          (data) => {
            const text = summaryOf(data, ['summary', 'text', 'result']);
            if (text) return text;
            if (Array.isArray(data.results)) {
              return data.results.length
                ? data.results
                    .map(
                      (r) =>
                        `${r.name || r.file || 'file'}${r.line ? `:${r.line}` : ''} — ${r.snippet || r.text || ''}`,
                    )
                    .join('\n')
                : 'No matches found.';
            }
              return 'Search finished.';
            },
          ),
        );
        const searchText = found
          ? summaryOf(found, ['summary', 'text', 'result'])
          : '';
        if (searchText) contextParts.push(`Search results:\n${searchText}`);
        else if (found && Array.isArray(found.results) && found.results.length) {
          contextParts.push(
            `Search results:\n${found.results
              .map((r) => `${r.name || r.file || ''}:${r.line || ''} ${r.snippet || r.text || ''}`)
              .join('\n')}`,
          );
        }
      }

      /* 5) التعديل عولج في الفرع 0 قبل التفكير — لا تعديل من chat */
      const inlineCode = inlineCodeEarly;

      /* 6) أمر آمن أو فحص كود */
      const command = SHELL_RE.test(prompt) ? extractCommand(prompt) : null;
      if (command) {
        const verdict = shellVerdict(command);
        if (!verdict.ok) {
          const step = {
            id: uid(),
            kind: 'shell',
            detail: command,
            status: 'failed',
            ms: 0,
            output: '',
            error: verdict.reason,
          };
          steps.push(step);
          publish();
          throw new Error(verdict.reason);
        }
        const shellData = await runStep(
          'shell',
          command,
          () => zenoShell({ command }, { signal }),
          (data) =>
            summaryOf(data, ['output', 'stdout', 'text', 'result']) ||
            `Exit code ${data.exitCode ?? data.exit_code ?? 0}`,
        );
        const shellOutput = summaryOf(shellData, ['output', 'stdout', 'text', 'result']);
        contextParts.push(
          `Command \`${command}\` output:\n${shellOutput || '(no output)'}`,
        );
      }

      const testCode = file?.content || inlineCode?.code || '';
      if (TEST_RE.test(prompt) && testCode) {
        const language = languageOf(file?.name || '', inlineCode?.language || 'luau');
        const testData = await bestEffort(() =>
          runStep(
          'test',
          `${file?.name || 'code'} · ${language}`,
          () => zenoTests({ code: testCode, language }, { signal }),
          (data) => {
            const text = summaryOf(data, ['output', 'summary', 'text', 'result']);
            const passed = data.passed ?? data.ok ?? data.success;
              return `${passed === false ? 'Tests failed.' : passed === true ? 'Tests passed.' : 'Tests finished.'}${text ? `\n${text}` : ''}`;
            },
          ),
        );
        if (testData) {
          const testText = summaryOf(testData, ['output', 'summary', 'text', 'result']);
          contextParts.push(
            `Test results (${language}): ${testText || JSON.stringify(testData).slice(0, 2000)}`,
          );
        } else {
          contextParts.push(
            'Running tests failed; do not claim the code was tested.',
          );
        }
      }

      /* 7) الإنشاء عولج في الفرع 0 — فشل الأداة خطأ صادق،
            ولا fallback يستخرج كودًا من رد chat كمرفق مخترع */

      /* 8) الرد النهائي */
      steps
        .filter((step) => step.kind === 'plan' && step.status === 'pending')
        .forEach((step) => {
          step.status = 'done';
          step.ms = Math.max(0, Math.round(performance.now() - planClock));
          planClock = performance.now();
        });
      if (styleId !== 'normal') {
        contextParts.push(`Answer style: ${style.label}.`);
      }
      const chatStep = {
        id: uid(),
        kind: 'chat',
        detail: model.name,
        status: 'running',
        ms: null,
        output: '',
        error: '',
      };
      steps.push(chatStep);
      publish();
      const chatStarted = performance.now();
      let streamedText = '';
      const chatResult = await zenoChat(
        {
          messages: [...history, { role: 'user', content: prompt }],
          model: modelId,
          mode: apiMode,
          context: contextParts.join('\n\n'),
        },
        {
          signal,
          onDelta: (_chunk, full) => {
            streamedText = full;
            setThinking(false);
            setStreaming(true);
            publish({ text: full });
          },
        },
      ).catch((error) => {
        chatStep.ms = Math.round(performance.now() - chatStarted);
        chatStep.status = 'failed';
        chatStep.error =
          error?.name === 'AbortError' ? 'Stopped.' : error?.message || '';
        publish();
        throw error;
      });
      chatStep.ms = Math.round(performance.now() - chatStarted);
      chatStep.status = 'done';
      chatStep.output = chatResult.streamed
        ? 'Streamed from the server.'
        : 'Received from the server.';
      publish();

      /* عرض تدريجي محلي إن وصل الرد دفعة واحدة (لا ندّعي تدفقًا خادميًا) */
      setThinking(false);
      if (!chatResult.streamed) {
        setStreaming(true);
        const words = chatResult.text.split(/(?<=\s)/);
        let shown = 0;
        await new Promise((resolve) => {
          const tick = () => {
            if (signal.aborted) return resolve();
            shown = Math.min(words.length, shown + 4);
            publish({ text: words.slice(0, shown).join('') });
            if (shown < words.length) later(tick, 28);
            else resolve();
          };
          tick();
        });
        if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
      }

      /* حارس الادعاء: رد chat ادّعى إنشاء/إرفاق ملف دون أداة ناجحة
         لا يمر أبدًا — نستدعي createfile فعليًا من الطلب الأصلي
         ونفتح النتيجة في المحرر، أو نفشل بصدق دون أي ادعاء. */
      if (claimsFileAction(chatResult.text) && !generatedFiles.length && !editResult) {
        const claimName = suggestedFileName(prompt, workspaceSnapshot?.languageId || 'luau');
        let created;
        try {
          created = await runStep(
            'create',
            claimName,
            () =>
              zenoCreateFile(
                { instruction: prompt, name: claimName, model: modelId, context: toolContext },
                { signal },
              ),
            (data) => {
              const files = createdFilesFrom(data, claimName);
              return files.length
                ? files.map((f) => `Created ${f.name} · ${formatBytes(f.bytes)}`).join('\n')
                : 'Server returned no file content.';
            },
          );
        } catch (error) {
          if (error?.name === 'AbortError' || signal.aborted) throw error;
          const wrapped = new Error(
            arabicReply
              ? `لم يُنشأ أي ملف: فشلت أداة إنشاء الملف (${error?.message || 'حدث خطأ.'}). أعد المحاولة.`
              : `No file was created: the file tool failed (${error?.message || 'Something went wrong.'}). Please retry.`,
          );
          wrapped.code = error?.code || null;
          throw wrapped;
        }
        const files = createdFilesFrom(created, claimName);
        if (!files.length) {
          const error = new Error(
            arabicReply
              ? 'لم يُنشأ أي ملف: رجع الخادم بدون محتوى ملف فعلي. أعد المحاولة.'
              : 'No file was created: the server returned no actual file content. Please retry.',
          );
          error.code = 'EMPTY_FILE';
          throw error;
        }
        for (const file of files) {
          generatedFiles.push(file);
          upsertWorkspaceFile(chatId, {
            name: file.name,
            content: file.content,
            language: file.language || languageOf(file.name, workspaceSnapshot?.languageId || 'luau'),
          });
        }
        if (model.cost > 0) {
          setCredits((current) => Math.max(0, current - model.cost));
        }
        const names = generatedFiles.map((f) => `\`${f.name}\``).join(arabicReply ? ' و' : ', ');
        publish({
          files: [...generatedFiles],
          text: arabicReply
            ? `تم إنشاء الملف ${names} وفتحه في المحرر.`
            : `Created ${names} and opened it in the editor.`,
          followUps: followUps(prompt),
        });
        return;
      }

      /* النجاح فقط ينقص الـCredits */
      if (model.cost > 0) {
        setCredits((current) => Math.max(0, current - model.cost));
      }
      publish({
        text: chatResult.text,
        followUps:
          chatResult.data?.followUps?.length
            ? chatResult.data.followUps
            : followUps(prompt),
      });
    } catch (error) {
      const aborted = error?.name === 'AbortError' || signal.aborted;
      steps
        .filter((step) => step.status === 'running' || step.status === 'pending')
        .forEach((step) => {
          step.status = 'failed';
          if (!step.error) step.error = aborted ? 'Stopped.' : error?.message || '';
        });
      publish({
        ...(generatedFiles.length ? { files: [...generatedFiles] } : {}),
        ...(aborted
          ? {}
          : {
              error: {
                message: error?.message || 'Something went wrong.',
                code: error?.code || null,
              },
            }),
      });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setThinking(false);
      setStreaming(false);
      setBusyChatId(null);
    }
  };

  const send = async (rawText) => {
    const text = (rawText ?? input).trim();
    if ((!text && !attachments.length) || busy) return;
    if (credits < model.cost) {
      setNotice(
        `Out of credits for ${model.name}. Switch to Zen S or wait for your credits to refill.`,
      );
      return;
    }
    setNotice(null);
    const sentAttachments = attachments;
    const sentVariables = variables.filter((v) => v.name.trim());
    const chatId = active.id;
    const isFirst = messages.length === 0;
    const historyMessages = messages;
    const fallbackText = sentAttachments.length
      ? 'Please look at my attached file(s).'
      : 'Hello';
    patchConversation(chatId, (c) => ({
      title: isFirst
        ? (text || sentAttachments[0]?.name || 'New chat').slice(0, 48)
        : c.title,
      messages: [
        ...c.messages,
        {
          id: uid(),
          role: 'user',
          text: text || fallbackText,
          attachments: sentAttachments.map((a) => ({
            id: a.id,
            name: a.name,
            size: a.size,
            type: a.type,
            kind: a.kind,
            /* المحتوى محفوظ محليًا حتى تعمل إعادة المحاولة والتوليد */
            content: a.content?.slice(0, 120000) || '',
            /* الصور الصغيرة فقط تُحفظ حتى لا يمتلئ التخزين */
            dataUrl: a.dataUrl && a.dataUrl.length < 400000 ? a.dataUrl : '',
          })),
          variables: sentVariables.map((v) => ({ ...v })),
        },
      ],
    }));
    setInput('');
    setAttachments([]);
    setOpenMenu(null);
    runReply(chatId, text || fallbackText, sentAttachments, historyMessages, sentVariables, { files: workspaceFiles, activeFileId: active.activeFileId, languageId });
  };

  const regenerate = (message) => {
    if (busy) return;
    const index = messages.findIndex((m) => m.id === message.id);
    const promptIndex = messages
      .slice(0, index)
      .map((m, i) => (m.role === 'user' ? i : -1))
      .filter((i) => i >= 0)
      .pop();
    if (promptIndex === undefined) return;
    const promptMsg = messages[promptIndex];
    if (credits < model.cost) {
      setNotice(`Out of credits for ${model.name}. Switch to Zen S or wait for a refill.`);
      return;
    }
    setChatMessages(active.id, (current) => current.filter((m) => m.id !== message.id));
    runReply(
      active.id,
      promptMsg.text,
      promptMsg.attachments || (promptMsg.attachment ? [promptMsg.attachment] : []),
      messages.slice(0, promptIndex),
      promptMsg.variables || variables,
      { files: workspaceFiles, activeFileId: active.activeFileId, languageId },
    );
  };

  /* إعادة محاولة بعد خطأ صادق — نفس الطلب والمرفق */
  const retry = (message) => regenerate(message);

  const submitEdit = (message) => {
    const text = editText.trim();
    if (!text || busy) return;
    const index = messages.findIndex((m) => m.id === message.id);
    setEditingId(null);
    patchConversation(active.id, (c) => ({
      messages: [
        ...c.messages.slice(0, index),
        { ...message, text },
      ],
    }));
    if (credits < model.cost) {
      setNotice(`Out of credits for ${model.name}. Switch to Zen S or wait for a refill.`);
      return;
    }
    runReply(active.id, text, message.attachments || (message.attachment ? [message.attachment] : []), messages.slice(0, index), message.variables || variables, { files: workspaceFiles, activeFileId: active.activeFileId, languageId });
  };

  const rate = (message, value) => {
    setChatMessages(active.id, (current) =>
      current.map((m) =>
        m.id === message.id ? { ...m, rating: m.rating === value ? null : value } : m,
      ),
    );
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
    fresh.languageId = languageId;
    setConversations((current) => [fresh, ...current]);
    setActiveId(fresh.id);
    setInput('');
    setAttachments([]);
    setNotice(null);
    setHistoryOpen(false);
    inputRef.current?.focus();
  };

  const openChat = (id) => {
    setActiveId(id);
    setInput('');
    setAttachments([]);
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
    <section
      className={`zeno zeno-workspace${editorOpen ? ' zeno-editor-open' : ''}${dragging ? ' zeno-dragging' : ''}`}
      aria-label="Zeno, the Zeox AI Agent"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        addFiles(event.dataTransfer.files);
      }}
    >
      {dragging ? (
        <div className="zeno-drop-overlay" aria-hidden="true">
          <ZIcon name="paperclip" className="zeno-icon" />
          <span>Drop files for Zeno</span>
          <small>Scripts, text files and images — up to 8 files, 4 MB each</small>
        </div>
      ) : null}

      <aside className="zeno-rail" aria-label="Workspace">
        <button type="button" className="zeno-rail-new" onClick={newChat}>
          <ZIcon name="edit" className="zeno-icon zeno-icon-sm" /> New chat
        </button>
        <p className="zeno-rail-label">Templates</p>
        <div className="zeno-rail-templates">
          {TEMPLATES.map((template) => (
            <button key={template.id} type="button" onClick={() => newWorkspaceFile(template)}>
              <ZIcon name="code" className="zeno-icon zeno-icon-sm" />
              <span>{template.label}</span>
              <small>{LANGUAGES.find((l) => l.id === template.language)?.label}</small>
            </button>
          ))}
        </div>
        <p className="zeno-rail-label">Files</p>
        <div className="zeno-rail-files">
          {workspaceFiles.length === 0 ? (
            <p className="zeno-rail-empty">No files yet</p>
          ) : workspaceFiles.map((file) => (
            <button
              key={file.id}
              type="button"
              className={file.id === activeFile?.id ? 'zeno-rail-active' : ''}
              onClick={() => patchConversation(active.id, { activeFileId: file.id, editorOpen: true })}
            >
              <ZIcon name="file" className="zeno-icon zeno-icon-sm" />
              <span>{file.name}</span>
            </button>
          ))}
          <button type="button" className="zeno-rail-add" onClick={() => newWorkspaceFile()}>
            <ZIcon name="plus" className="zeno-icon zeno-icon-sm" /> New file
          </button>
        </div>
        <p className="zeno-rail-label">Chats</p>
        <div className="zeno-rail-chats">
          {visibleChats.slice(0, 12).map((chat) => (
            <button
              key={chat.id}
              type="button"
              className={chat.id === active.id ? 'zeno-rail-active' : ''}
              onClick={() => openChat(chat.id)}
            >
              <span className="zeno-rail-dot" aria-hidden="true" />
              <span className="zeno-rail-chat-text">
                <strong>{chat.title}</strong>
                <small>{formatChatDate(chat.updatedAt)}</small>
              </span>
            </button>
          ))}
        </div>
      </aside>

      <header className="zeno-head">
        <div className="zeno-title">
          <strong>Zeno</strong>
        </div>

        <div className="zeno-head-actions">
          <button
            type="button"
            className="zeno-history-btn zeno-editor-toggle"
            aria-label="Toggle code editor"
            aria-expanded={editorOpen}
            onClick={() =>
              patchConversation(active.id, (c) => ({
                editorOpen: !c.editorOpen,
                files: c.files?.length
                  ? c.files
                  : [workspaceFile(`main.${LANGUAGES.find((l) => l.id === languageId)?.ext || 'luau'}`, `-- ${LANGUAGES.find((l) => l.id === languageId)?.label || 'Luau'}
`, languageId)],
                activeFileId: c.activeFileId || c.files?.[0]?.id || null,
              }))
            }
          >
            <ZIcon name="panel" className="zeno-icon zeno-icon-sm" />
            <span>Editor</span>
          </button>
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
              Your AI Agent specialized in Luau, Lua, FiveM and LuaJIT.
              Build systems, edit attached files, fix errors, create
              downloadable files — then protect them without leaving Zeox.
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
                    name={['code', 'layers', 'zap', 'shield'][index % 4]}
                    className="zeno-icon"
                  />
                  <span>{suggestion}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="zeno-thread">
            {messages.map((message, messageIndex) =>
              message.role === 'user' ? (
                <div key={message.id} className="zeno-msg zeno-msg-user">
                  {editingId === message.id ? (
                    <form
                      className="zeno-edit-box"
                      onSubmit={(event) => {
                        event.preventDefault();
                        submitEdit(message);
                      }}
                    >
                      <textarea
                        value={editText}
                        autoFocus
                        rows={3}
                        aria-label="Edit your message"
                        onChange={(event) => setEditText(event.target.value)}
                      />
                      <div className="zeno-edit-actions">
                        <button type="button" onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                        <button type="submit" className="zeno-edit-save">
                          Save &amp; resend
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="zeno-user-bubble">
                        {(message.attachments || (message.attachment ? [message.attachment] : [])).map(
                          (att) => (
                            <AttachmentView key={att.id || att.name} attachment={att} onOpen={openInEditor} />
                          ),
                        )}
                        <VariablesBoxView variables={message.variables} />
                        <p>{message.text}</p>
                      </div>
                      {!busy ? (
                        <div className="zeno-msg-actions zeno-user-actions">
                          <button
                            type="button"
                            aria-label="Edit message"
                            title="Edit message"
                            onClick={() => {
                              setEditingId(message.id);
                              setEditText(message.text);
                            }}
                          >
                            <ZIcon name="edit" className="zeno-icon zeno-icon-sm" />
                          </button>
                          <button
                            type="button"
                            aria-label="Copy message"
                            title="Copy message"
                            onClick={() => copyMessage(message)}
                          >
                            <ZIcon
                              name={copiedId === message.id ? 'check' : 'copy'}
                              className="zeno-icon zeno-icon-sm"
                            />
                          </button>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              ) : (
                <div key={message.id} className="zeno-msg zeno-msg-zeno">
                  <div className="zeno-zeno-head">
                    <span className="zeno-zeno-name">Zeno</span>
                    {message.model ? <small>{message.model}</small> : null}
                  </div>
                  <StepList steps={stepsOf(message)} />
                  <EditResult edit={message.edit} onAccept={(edit) => decideEdit(edit, true)} onReject={(edit) => decideEdit(edit, false)} onOpen={openInEditor} />
                  <GeneratedFiles files={message.files} onOpen={openInEditor} />
                  {message.error ? (
                    <div className="zeno-error" role="alert">
                      <ZIcon name="alert" className="zeno-icon zeno-icon-sm" />
                      <p>
                        {message.error.message}
                        {message.error.code ? (
                          <small> ({message.error.code})</small>
                        ) : null}
                      </p>
                      <button
                        type="button"
                        className="zeno-retry"
                        disabled={busy}
                        onClick={() => retry(message)}
                      >
                        <ZIcon name="refresh" className="zeno-icon zeno-icon-sm" />
                        Retry
                      </button>
                    </div>
                  ) : null}
                  {thinkingHere && messageIndex === messages.length - 1 && !message.text ? (
                    <p className="zeno-thinking" aria-label="Zeno is thinking">
                      <span className="zeno-thinking-text">Zeno Thinking...</span>
                      <span className="zeno-thinking-dots" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                    </p>
                  ) : null}
                  {message.text ? (
                    <div className="zeno-zeno-body">{renderRich(message.text)}</div>
                  ) : null}
                  {(message.text || message.error) && !(busy && busyChatId === active.id && messageIndex === messages.length - 1) ? (
                    <>
                      <div className="zeno-msg-actions">
                        <button
                          type="button"
                          aria-label="Copy reply"
                          title="Copy reply"
                          onClick={() => copyMessage(message)}
                        >
                          <ZIcon
                            name={copiedId === message.id ? 'check' : 'copy'}
                            className="zeno-icon zeno-icon-sm"
                          />
                        </button>
                        <button
                          type="button"
                          aria-label="Regenerate reply"
                          title="Regenerate"
                          onClick={() => regenerate(message)}
                        >
                          <ZIcon name="refresh" className="zeno-icon zeno-icon-sm" />
                        </button>
                        <button
                          type="button"
                          aria-label="Good reply"
                          title="Good reply"
                          aria-pressed={message.rating === 'up'}
                          className={message.rating === 'up' ? 'zeno-rate-active' : ''}
                          onClick={() => rate(message, 'up')}
                        >
                          <ZIcon name="thumbsUp" className="zeno-icon zeno-icon-sm" />
                        </button>
                        <button
                          type="button"
                          aria-label="Bad reply"
                          title="Bad reply"
                          aria-pressed={message.rating === 'down'}
                          className={message.rating === 'down' ? 'zeno-rate-active' : ''}
                          onClick={() => rate(message, 'down')}
                        >
                          <ZIcon name="thumbsDown" className="zeno-icon zeno-icon-sm" />
                        </button>
                      </div>
                      {messageIndex === messages.length - 1 && message.followUps?.length ? (
                        <div className="zeno-followups" aria-label="Suggested follow-ups">
                          {message.followUps.map((item) => (
                            <button
                              key={item}
                              type="button"
                              className="zeno-followup"
                              onClick={() => send(item)}
                            >
                              <ZIcon name="spark" className="zeno-icon zeno-icon-sm" />
                              <span>{item}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
              ),
            )}
          </div>
        )}
      </div>

      <div className="zeno-composer-zone">
        <div className="zeno-matrix" aria-hidden="true">
          {matrixRows.map((row, i) => (
            <span key={i}>{row}</span>
          ))}
        </div>

        {attachments.length ? (
          <div className="zeno-attach-tray" aria-label="Attached files">
            {attachments.map((att) => (
              <span key={att.id} className="zeno-attach-chip">
                {att.kind === 'image' && att.dataUrl ? (
                  <img src={att.dataUrl} alt="" className="zeno-attach-thumb" />
                ) : (
                  <ZIcon name={att.kind === 'image' ? 'image' : 'file'} className="zeno-icon zeno-icon-sm" />
                )}
                <span className="zeno-attach-meta">
                  <span className="zeno-attachment-name">{att.name}</span>
                  <small>{formatBytes(att.size)} · {(att.type || 'file').split('/').pop()}</small>
                </span>
                {att.content ? (
                  <button type="button" className="zeno-open-editor" onClick={() => openInEditor(att)}>
                    Editor
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label={`Remove ${att.name}`}
                  onClick={() =>
                    setAttachments((current) => current.filter((a) => a.id !== att.id))
                  }
                >
                  <ZIcon name="x" className="zeno-icon zeno-icon-sm" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        {varsOpen ? (
          <div className="zeno-vars-panel" aria-label="Variables box">
            <div className="zeno-vars-head">
              <span>
                <ZIcon name="braces" className="zeno-icon zeno-icon-sm" />
                Variables Box
              </span>
              <small>Sent with every message in this chat</small>
              <button type="button" aria-label="Close variables" onClick={() => setVarsOpen(false)}>
                <ZIcon name="x" className="zeno-icon zeno-icon-sm" />
              </button>
            </div>
            {variables.length === 0 ? (
              <p className="zeno-vars-empty">No variables yet. Add one, like <code>PlaceId</code> = <code>123456</code>.</p>
            ) : (
              variables.map((variable) => (
                <div key={variable.id} className="zeno-vars-row">
                  <input
                    value={variable.name}
                    placeholder="Name"
                    aria-label="Variable name"
                    onChange={(event) =>
                      patchConversation(active.id, {
                        variables: variables.map((v) =>
                          v.id === variable.id ? { ...v, name: event.target.value } : v,
                        ),
                      })
                    }
                  />
                  <span aria-hidden="true">=</span>
                  <input
                    value={variable.value}
                    placeholder="Value"
                    aria-label="Variable value"
                    onChange={(event) =>
                      patchConversation(active.id, {
                        variables: variables.map((v) =>
                          v.id === variable.id ? { ...v, value: event.target.value } : v,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label={`Delete variable ${variable.name || ''}`}
                    onClick={() =>
                      patchConversation(active.id, {
                        variables: variables.filter((v) => v.id !== variable.id),
                      })
                    }
                  >
                    <ZIcon name="trash" className="zeno-icon zeno-icon-sm" />
                  </button>
                </div>
              ))
            )}
            <button
              type="button"
              className="zeno-vars-add"
              onClick={() =>
                patchConversation(active.id, {
                  variables: [...variables, { id: uid(), name: '', value: '' }],
                })
              }
            >
              <ZIcon name="plus" className="zeno-icon zeno-icon-sm" />
              Add variable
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
            onPaste={(event) => {
              const files = Array.from(event.clipboardData?.files || []);
              if (files.length) {
                event.preventDefault();
                addFiles(files);
              }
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
                multiple
                className="visually-hidden"
                accept=".lua,.luau,.txt,.md,.json,.js,.ts,.jsx,.tsx,.css,.html,.csv,.log,image/*"
                aria-label="Attach files for Zeno"
                onChange={(event) => {
                  addFiles(event.target.files);
                  event.target.value = '';
                }}
              />
              <button
                type="button"
                className={`zeno-round zeno-vars-toggle${varsOpen || variables.length ? ' zeno-vars-toggle-on' : ''}`}
                aria-label="Variables box"
                aria-expanded={varsOpen}
                title="Variables Box"
                onClick={() => setVarsOpen((open) => !open)}
              >
                <ZIcon name="braces" className="zeno-icon" />
                {variables.length ? <small>{variables.length}</small> : null}
              </button>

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
                  disabled={!input.trim() && !attachments.length}
                >
                  <ZIcon name="send" className="zeno-icon" />
                </button>
              )}
            </div>
          </div>
        </form>
        <p className="zeno-foot">
          Zeno runs on {ZENO_API_HOST} — check important code before you ship it.
        </p>
      </div>

      {editorOpen ? (
        <CodeEditor
          files={workspaceFiles}
          activeFile={activeFile}
          language={languageId}
          pendingEdit={pendingEdit}
          onSelect={(id) => patchConversation(active.id, { activeFileId: id })}
          onChange={(content) =>
            activeFile &&
            patchConversation(active.id, (c) => ({
              files: (c.files || []).map((f) =>
                f.id === activeFile.id ? { ...f, content, updatedAt: Date.now() } : f,
              ),
            }))
          }
          onRename={(name) =>
            activeFile &&
            patchConversation(active.id, (c) => ({
              files: (c.files || []).map((f) =>
                f.id === activeFile.id ? { ...f, name } : f,
              ),
            }))
          }
          onNew={() => newWorkspaceFile()}
          onCloseFile={(id) =>
            patchConversation(active.id, (c) => {
              const files = (c.files || []).filter((f) => f.id !== id);
              return {
                files,
                activeFileId:
                  c.activeFileId === id ? files[0]?.id || null : c.activeFileId,
              };
            })
          }
          onClosePanel={() => patchConversation(active.id, { editorOpen: false })}
          onLanguage={(next) =>
            patchConversation(active.id, (c) => ({
              languageId: next,
              files: (c.files || []).map((f) =>
                f.id === activeFile?.id ? { ...f, language: next } : f,
              ),
            }))
          }
          onAccept={(edit) => decideEdit(edit, true)}
          onReject={(edit) => decideEdit(edit, false)}
        />
      ) : null}
    </section>
  );
}
