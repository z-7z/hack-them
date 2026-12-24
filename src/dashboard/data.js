// ============================================================
// بيانات Zeox التجريبية (Preview) — مصدر واحد للحقيقة محليًا.
// كل أرقام الـDashboard مشتقة من DEMO_FILES حتى تتسق مع Latest.
// عند ربط قاعدة البيانات (Supabase) تُستبدل هذه البيانات
// باستعلامات حقيقية دون تغيير واجهات الأقسام.
// ============================================================

// لغات Zeno وأدوات الحماية: Luau وLua وFiveM وLuaJIT.
export const LANGUAGES = [
  { id: 'luau', label: 'Luau', ext: '.luau' },
  { id: 'lua', label: 'Lua', ext: '.lua' },
  { id: 'fivem', label: 'FiveM', ext: '.lua' },
  { id: 'luajit', label: 'LuaJIT', ext: '.lua' },
];

export const AVAILABLE_LANGUAGES = LANGUAGES.filter((lang) => !lang.comingSoon);

export const languageLabel = (id) =>
  LANGUAGES.find((lang) => lang.id === id)?.label || id;

export const detectLanguage = (fileName = '') => {
  const ext = fileName.toLowerCase().split('.').pop();
  if (ext === 'luau') return 'luau';
  if (ext === 'lua') return 'lua';
  return null;
};

export const STRENGTHS = ['Maximum', 'Normal', 'Minimum'];

const BASE_NAMES = [
  ['main', 'luau'], ['loader', 'luau'], ['hub_ui', 'luau'], ['combat', 'luau'],
  ['movement', 'luau'], ['esp_module', 'luau'], ['autofarm', 'luau'], ['quest_system', 'luau'],
  ['inventory', 'lua'], ['pathfinding', 'lua'], ['anti_afk', 'lua'], ['speed_engine', 'lua'],
  ['webhook_bot', 'luau'], ['key_system', 'lua'], ['discord_bridge', 'luau'],
  ['api_client', 'lua'], ['config', 'luau'], ['teleport', 'luau'], ['aim_assist', 'luau'],
  ['shop_gui', 'luau'], ['data_store', 'lua'], ['event_bus', 'lua'], ['updater', 'luau'],
  ['kill_aura', 'luau'],
];

const EXT = { luau: 'luau', lua: 'lua' };

// توليد حتمي: 48 ملفًا موزعة على آخر ~55 يومًا من تاريخ اليوم
function buildDemoFiles() {
  const files = [];
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  for (let i = 0; i < 48; i += 1) {
    const [base, language] = BASE_NAMES[i % BASE_NAMES.length];
    const round = Math.floor(i / BASE_NAMES.length);
    const name = `${base}${round ? `_v${round + 1}` : ''}.${EXT[language]}`;
    const daysAgo = i < 3 ? i : Math.round((55 * ((i * 29) % 48)) / 47);
    const date = new Date(today.getTime() - daysAgo * 86400000 - (i % 9) * 3600000);
    const sizeKb = 18 + ((i * 137) % 940);
    files.push({
      id: `demo-${i + 1}`,
      name,
      language,
      sizeBytes: sizeKb * 1024,
      strength: STRENGTHS[i % 3],
      status: i === 5 || i === 23 ? 'failed' : i === 1 ? 'processing' : 'success',
      protectedAt: date.toISOString(),
      outputName: name.replace(/(\.[^.]+)$/, '.zeox$1'),
    });
  }
  return files.sort((a, b) => new Date(b.protectedAt) - new Date(a.protectedAt));
}

export const DEMO_FILES = buildDemoFiles();

export const PLAN = {
  name: 'Free',
  monthlyLimit: 100,
  maxFileMb: 5,
};

// حدود الخطة الحقيقية (تُفرض قبل القبول في Protection وتُعرض في الـDashboard)
// Free: 100 ملف/شهر و5MB — Pro: 1000 و25MB — Team: 5000 و100MB
export const PLAN_LIMITS = {
  free: { name: 'Free', monthlyLimit: 100, maxFileMb: 5 },
  pro: { name: 'Pro', monthlyLimit: 1000, maxFileMb: 25 },
  team: { name: 'Team', monthlyLimit: 5000, maxFileMb: 100 },
};

export const planInfoFor = (plan) =>
  PLAN_LIMITS[String(plan || 'free').toLowerCase()] || PLAN_LIMITS.free;

// الواجهة تعرض قيم قوة مكتوبة بأحرف كبيرة (Maximum...)، والقاعدة تحفظها صغيرة
export const strengthToDb = (strength) => String(strength || 'maximum').toLowerCase();

const STRENGTH_LABELS = { maximum: 'Maximum', normal: 'Normal', minimum: 'Minimum' };
export const dbToStrengthLabel = (strength) =>
  STRENGTH_LABELS[String(strength || '').toLowerCase()] || String(strength || 'Maximum');

export const UPDATES = [
  {
    version: 'v3.0.0',
    date: '2026-12-24',
    tag: 'Zeno',
    title: 'Zeno becomes the product',
    changes: [
      'AI Agent specialized in Luau, Lua, FiveM and LuaJIT',
      'Protection is now a built-in tool inside the Agent experience',
      'Attach files, Variables Box and downloadable file replies',
    ],
  },
  {
    version: 'v2.4.0',
    date: '2026-12-20',
    tag: 'Protection',
    title: 'Stronger Anti-Tamper checks',
    changes: [
      'New integrity canaries folded into the VM key',
      'Hook detection for print / buffer tampering',
      'Smaller output for large Luau files',
    ],
  },
  {
    version: 'v2.3.0',
    date: '2026-12-12',
    tag: 'Languages',
    title: 'Lua protection',
    changes: [
      'Lua (.lua) pipeline added alongside Luau',
      'Automatic language detection from file extension',
      'LuaJIT support is ready',
    ],
  },
  {
    version: 'v2.2.1',
    date: '2026-12-05',
    tag: 'Fix',
    title: 'VM stability fixes',
    changes: [
      'Fixed rare coroutine resume issue in Maximum mode',
      'Faster builds for files under 100 KB',
    ],
  },
  {
    version: 'v2.2.0',
    date: '2026-11-28',
    tag: 'Protection',
    title: 'Random VM builds',
    changes: [
      'Every build gets a unique opcode map',
      'Per-string keystream encryption',
    ],
  },
  {
    version: 'v2.1.0',
    date: '2026-11-18',
    tag: 'Dashboard',
    title: 'Latest files & history',
    changes: ['Search and filter your protected files', 'Usage statistics on the dashboard'],
  },
];

export const DOCS = [
  {
    id: 'getting-started',
    title: 'Getting started',
    body: 'Create an account with Discord or email and open Zeno. Ask for a Luau, Lua, FiveM or LuaJIT script, attach existing files, use the Variables Box for exact values, and download files Zeno creates. When the script is ready, protect it with the built-in Protection tool and find the build in Latest.',
  },
  {
    id: 'uploading',
    title: 'Uploading a file',
    body: 'Attach files to Zeno by picker, drag & drop or paste, or upload to the Protection tool. Luau (.luau), Lua, FiveM and LuaJIT (.lua) are supported; pick FiveM or LuaJIT explicitly when the extension alone cannot tell. Plan limits are checked before protection builds.',
  },
  {
    id: 'languages',
    title: 'Supported languages',
    body: 'Zeno specializes in Luau, Lua, FiveM (CitizenFX client/server resources) and LuaJIT. The same four languages are available in the built-in Protection tool.'
  },
  {
    id: 'strength',
    title: 'Protection strength',
    body: 'Maximum turns everything on — VM virtualization, Anti-Tamper, string encryption and a random VM build — for paid scripts that must never leak. Normal balances output size and safety for everyday builds. Minimum keeps output smallest with light protection for utilities and loaders. You can also toggle Anti-Tamper, VM Virtualization, String Encryption and Random VM Build individually on every build.',
  },
  {
    id: 'api',
    title: 'API',
    body: 'The Zeox API lives at api.zeox.xyz, including Zeno Agent endpoints under /agent/v1/ and protection endpoints for Luau, Lua, FiveM and LuaJIT. Create a key in API Keys (shown once, stored hashed) for your bot or pipeline.',
  },
  {
    id: 'faq',
    title: 'FAQ',
    body: 'Is my source stored? Your upload and protected output are stored privately under your account so you can download them again; downloads use short-lived signed links. Can I re-protect a file? Yes — upload the original again with new options. What if a build fails? Check Latest for the status, confirm the language matches your runtime, and try Normal strength. How do I change my password? Sign out and use Forgot password on the login page.',
  },
];

export const AGENT_SUGGESTIONS = [
  'Build a Luau system and attach the files',
  'Create a FiveM resource with client and server',
  'Fix my LuaJIT script and explain the error',
  'Protect my Lua file with Maximum strength',
];

export const DEFAULT_SETTINGS = {
  displayName: 'Zeox User',
  theme: null,
  defaultLanguage: 'luau',
  defaultStrength: 'Maximum',
  notifications: true,
  emailReports: false,
  confirmDelete: true,
  autoDownload: false,
};

export const SETTINGS_KEY = 'zeox-settings';

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      if (!AVAILABLE_LANGUAGES.some((lang) => lang.id === settings.defaultLanguage)) {
        settings.defaultLanguage = DEFAULT_SETTINGS.defaultLanguage;
      }
      return settings;
    }
  } catch (e) {}
  return { ...DEFAULT_SETTINGS };
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(iso) {
  const date = new Date(iso);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}
