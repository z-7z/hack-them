// Custom Link Site Style: per-link appearance for the public verify page.
//
// Safety model (public beta, until the planned AI code-scanner agent):
// - Colors / texts / image URLs are structured fields, validated here.
// - Custom HTML/CSS is a decorative FULL-PAGE design layer: it fills the
//   whole viewport inside a sandboxed iframe (sandbox="" — no scripts,
//   no same-origin access) with a strict CSP, fixed behind everything
//   with pointer-events disabled. The fixed visitor warning and the
//   fixed auth/consent card live OUTSIDE that iframe, layered above it,
//   so custom code cannot hide, overlay, replace, or click-capture them.
// - Nothing is silently stripped: invalid values produce clear errors in
//   the editor; when rendering a stored style, invalid values fall back
//   to the defaults instead of breaking the verify page.

export const VISITOR_WARNING =
  'Only continue if you trust this server. Never enter your details on a verification link from an unknown server.';

export const EMAIL_ACCESS_TITLE = 'Request email access';
export const EMAIL_ACCESS_TEXT =
  'Visitors are asked for permission before their email is shared with you.';

export const MAX_CUSTOM_HTML_BYTES = 20 * 1024; // 20 KB

// The iframe gets NO sandbox tokens: scripts, forms, popups, top
// navigation and same-origin access are all disabled.
export const CUSTOM_HTML_SANDBOX = '';
export const CUSTOM_HTML_CSP =
  "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src https: data:; base-uri 'none'; form-action 'none'";

export const STYLE_PRESETS = {
  default: {
    label: 'Default',
    accent: '#111113',
    background: '#f6f6f7',
    card: '#ffffff',
    text: '#141416',
  },
  dark: {
    label: 'Dark',
    accent: '#ffffff',
    background: '#101012',
    card: '#1b1b1f',
    text: '#f4f4f5',
  },
  light: {
    label: 'Light',
    accent: '#111113',
    background: '#ffffff',
    card: '#f6f6f7',
    text: '#141416',
  },
};

export const DEFAULT_STYLE = {
  preset: 'default',
  accent: STYLE_PRESETS.default.accent,
  background: STYLE_PRESETS.default.background,
  card: STYLE_PRESETS.default.card,
  text: STYLE_PRESETS.default.text,
  logo_url: '',
  background_image_url: '',
  title: '',
  description: '',
  button_text: '',
  custom_html: '',
};

const COLOR_FIELDS = [
  ['accent', 'Accent color'],
  ['background', 'Background color'],
  ['card', 'Card color'],
  ['text', 'Text color'],
];

const TEXT_LIMITS = [
  ['title', 'Custom title', 80],
  ['description', 'Description', 240],
  ['button_text', 'Button text', 40],
];

const URL_FIELDS = [
  ['logo_url', 'Logo URL'],
  ['background_image_url', 'Background image URL'],
];

const MAX_URL_LENGTH = 500;

/** Normalize a hex color to #rrggbb, or return null when invalid. */
export function normalizeHexColor(value) {
  const s = String(value || '').trim().toLowerCase();
  const short = /^#([0-9a-f]{3})$/.exec(s);
  if (short) return `#${[...short[1]].map((c) => c + c).join('')}`;
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  return null;
}

/** Only absolute https:// URLs without embedded credentials are allowed. */
export function isValidHttpsUrl(value) {
  const s = String(value || '').trim();
  if (!s || s.length > MAX_URL_LENGTH) return false;
  try {
    const url = new URL(s);
    return url.protocol === 'https:' && !url.username && !url.password && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function customHtmlByteLength(html) {
  return new TextEncoder().encode(String(html || '')).length;
}

/**
 * Validate an editor style. Returns { ok, errors, style } where `style`
 * is the normalized value to store. Every problem is reported — nothing
 * is silently dropped or rewritten beyond trimming/hex normalization.
 */
export function validateStyle(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const errors = [];
  const style = { ...DEFAULT_STYLE };

  const preset = String(raw.preset || 'default').trim().toLowerCase();
  if (STYLE_PRESETS[preset]) style.preset = preset;
  else errors.push('Preset must be Default, Dark, or Light.');

  for (const [field, label] of COLOR_FIELDS) {
    const value = raw[field] === undefined || raw[field] === '' ? DEFAULT_STYLE[field] : raw[field];
    const normalized = normalizeHexColor(value);
    if (!normalized) errors.push(`${label} must be a hex color like #111113.`);
    else style[field] = normalized;
  }

  for (const [field, label] of URL_FIELDS) {
    const value = String(raw[field] || '').trim();
    if (value && !isValidHttpsUrl(value)) {
      errors.push(`${label} must be an https:// URL.`);
    } else {
      style[field] = value;
    }
  }

  for (const [field, label, limit] of TEXT_LIMITS) {
    const value = String(raw[field] || '').trim();
    if (value.length > limit) errors.push(`${label} must be ${limit} characters or less.`);
    else style[field] = value;
  }

  const html = String(raw.custom_html || '');
  if (customHtmlByteLength(html) > MAX_CUSTOM_HTML_BYTES) {
    errors.push(
      `Custom HTML/CSS is too large (${Math.ceil(customHtmlByteLength(html) / 1024)} KB). The limit is 20 KB.`,
    );
  } else {
    style.custom_html = html;
  }

  return { ok: errors.length === 0, errors, style };
}

/**
 * Lenient normalization for rendering a stored style: unknown/invalid
 * values fall back to defaults so a bad row can never break (or script)
 * the public verify page.
 */
export function normalizeStyle(input) {
  const { style } = validateStyle(input);
  const raw = input && typeof input === 'object' ? input : {};
  // validateStyle already substituted defaults for invalid colors and
  // dropped invalid URLs/texts; keep oversized HTML out of the page.
  if (customHtmlByteLength(raw.custom_html) > MAX_CUSTOM_HTML_BYTES) {
    style.custom_html = '';
  }
  return style;
}

/** Apply a preset's colors, keeping texts, URLs, and custom HTML. */
export function applyPreset(style, preset) {
  const base = normalizeStyle(style);
  const colors = STYLE_PRESETS[preset] || STYLE_PRESETS.default;
  return {
    ...base,
    preset: STYLE_PRESETS[preset] ? preset : 'default',
    accent: colors.accent,
    background: colors.background,
    card: colors.card,
    text: colors.text,
  };
}

function accentTextColor(hex) {
  const normalized = normalizeHexColor(hex) || DEFAULT_STYLE.accent;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(normalized.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.6 ? '#111113' : '#ffffff';
}

/** True when a hex color is light (for choosing logo variant on card). */
export function isLightColor(hex) {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return true;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(normalized.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
}

/** CSS variables for the verify page / preview, from a normalized style. */
export function styleCssVars(style) {
  const s = normalizeStyle(style);
  return {
    '--link-accent': s.accent,
    '--link-accent-text': accentTextColor(s.accent),
    '--link-background': s.background,
    '--link-card': s.card,
    '--link-text': s.text,
  };
}

/* --------------------- template guidance --------------------- */

/** Parts of the verify page the link owner fills in (editor guide). */
export const CUSTOMIZABLE_PARTS = [
  'Logo and background image (https URLs)',
  'Colors: accent, background, card, and text',
  'Title, description, and button text',
  'Custom HTML/CSS full-page design layer (fills the whole page behind the card, sandboxed, no scripts)',
];

/** Parts Verify always renders itself; custom code cannot change them. */
export const FIXED_PARTS = [
  'Unknown-server warning at the top of the page',
  'Discord / email sign-in form',
  'Request email access — Agree / Disagree consent',
  'Verification submit and duplicate checks',
];

/** Placeholders replaced (HTML-escaped) inside the custom HTML layer. */
export const TEMPLATE_PLACEHOLDERS = ['{{server_name}}', '{{title}}', '{{description}}'];

/**
 * Commented full-page starter template. The custom layer fills the
 * ENTIRE viewport (like a landing page background/hero), while Verify
 * renders the warning (top) and the sign-in / consent card (center)
 * fixed above it. Section comments show the client which part they
 * are editing; the verification parts are NOT in here on purpose.
 */
export const STARTER_TEMPLATE = `<!-- ============================================================
     FULL-PAGE design for {{server_name}}
     This code fills the WHOLE page, edge to edge, behind the
     verification card. Verify always shows these fixed parts
     ABOVE your design, and you cannot hide or move them:
       - the unknown-server warning (top)
       - the sign-in / consent card (center)
     Tip: keep the center of the page calm so the card stays
     readable. Put your big visuals at the top, sides, bottom.
     No scripts, forms, or submit buttons work in here.
     ============================================================ -->
<style>
  * { box-sizing: border-box; }
  .page {
    min-height: 100vh;
    width: 100vw;
    display: flex;
    flex-direction: column;
    background: #101012;
    color: #f4f4f5;
    overflow: hidden;
  }
  .hero { padding: 150px 6vw 24px; max-width: 760px; } /* top space clears the fixed warning */
  .hero h1 { font-size: clamp(34px, 6vw, 64px); line-height: 1.05; margin: 14px 0 12px; }
  .hero p { font-size: clamp(15px, 2vw, 19px); line-height: 1.6; opacity: .78; margin: 0; }
  .badge {
    display: inline-block; padding: 5px 12px; border: 1px solid #f4f4f5;
    border-radius: 999px; font-size: 12px; letter-spacing: .12em;
    text-transform: uppercase;
  }
  .spacer { flex: 1; }
  .footer {
    padding: 20px 6vw 28px; display: flex; justify-content: space-between;
    gap: 16px; flex-wrap: wrap; font-size: 13px; opacity: .65;
  }
  @media (max-width: 640px) {
    .hero { padding: 138px 20px 16px; }
    .hero h1 { font-size: 34px; }
    .footer { padding: 16px 20px 22px; }
  }
</style>

<div class="page">
  <!-- 1) HEADER / LOGO AREA (top of the page)
       Put your server logo image here (https link), or delete
       the img and keep the badge with your server name. -->
  <header class="hero">
    <!-- <img src="https://example.com/logo.png" alt="" style="width:72px;height:72px;object-fit:contain"> -->
    <span class="badge">{{server_name}}</span>

    <!-- 2) BIG TITLE
         {{title}} is replaced with your Custom title field. -->
    <h1>{{title}}</h1>

    <!-- 3) DESCRIPTION
         {{description}} is replaced with your Description field.
         Tell visitors what they unlock, e.g. which role. -->
    <p>{{description}}</p>
  </header>

  <!-- 4) YOUR CUSTOM CONTENT
       Decorative sections anywhere on the page: rules, a banner
       image, event info. The fixed verification card floats in
       the center above this layer. -->
  <div class="spacer"></div>

  <!-- 5) FOOTER (bottom of the page) -->
  <footer class="footer">
    <span>{{server_name}}</span>
    <span>Verify below to unlock the server.</span>
  </footer>
</div>

<!-- NOT YOURS TO EDIT (fixed by Verify, layered above this design):
     - the unknown-server warning
     - Discord / email sign-in
     - Request email access (Agree / Disagree)
     - the verification submit button -->`;

/**
 * Insert the starter template without destroying existing code: empty
 * textarea gets the template, otherwise it is appended below a comment
 * separator so nothing the client wrote is lost.
 */
export function insertStarterTemplate(current) {
  const existing = String(current || '');
  if (!existing.trim()) return STARTER_TEMPLATE;
  return `${existing.replace(/\s+$/, '')}\n\n<!-- ===== starter template added below (your code above is untouched) ===== -->\n\n${STARTER_TEMPLATE}`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Replace {{server_name}} / {{title}} / {{description}} with
 * HTML-escaped values, so a server name like "<b>x</b>" can never
 * inject markup into the custom layer. Unknown placeholders are
 * left as written.
 */
export function fillTemplatePlaceholders(html, values = {}) {
  const map = {
    server_name: values.server_name,
    title: values.title,
    description: values.description,
  };
  return String(html || '').replace(/\{\{(server_name|title|description)\}\}/g, (_, key) =>
    escapeHtml(map[key] ?? ''),
  );
}

/**
 * Build the sandboxed iframe document for custom HTML/CSS. The CSP
 * blocks scripts and network loads except https/data images and fonts;
 * combined with sandbox="" the layer is purely decorative.
 * `values` fills the {{...}} placeholders with escaped text.
 */
export function buildCustomHtmlSrcDoc(html, values = {}) {
  const body = fillTemplatePlaceholders(html, values);
  return [
    '<!DOCTYPE html>',
    '<html><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${CUSTOM_HTML_CSP}">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow-x:hidden;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}img{max-width:100%;}</style>',
    '</head><body>',
    body,
    '</body></html>',
  ].join('');
}
