// Custom Link Site Style: per-link appearance for the public verify page.
//
// Safety model (public beta, until the planned AI code-scanner agent):
// - Colors / texts / image URLs are structured fields, validated here.
// - Custom HTML/CSS is a decorative FULL-PAGE design layer: it fills the
//   whole viewport inside a sandboxed iframe (sandbox="" — no scripts,
//   no same-origin access) with a strict CSP, fixed behind everything
//   with pointer-events disabled. The fixed visitor warning (bottom bar)
//   and the auth/consent card live OUTSIDE that iframe, layered above it,
//   so custom code cannot hide, overlay, replace, or click-capture them.
// - The MAIN card itself (background/opacity, border, radius, shadow,
//   blur), its buttons (Discord, verify, Agree, Disagree) and its
//   textboxes are styled through validated structured fields below —
//   never through custom code — so sign-in/consent stays functional.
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
  // Main card design. Optional colors are '' = follow the theme colors
  // above (accent/card/text), so old stored styles render unchanged.
  card_opacity: 100, // percent, 0-100
  card_border_color: '',
  card_border_width: 1, // px, 0-6
  card_radius: 16, // px, 0-40
  card_shadow: 35, // strength percent, 0-100
  card_blur: 0, // backdrop blur px, 0-30 (glass effect with opacity < 100)
  // Buttons: verify (email submit), Discord, Agree, Disagree.
  button_color: '',
  button_text_color: '',
  button_radius: 8, // px, 0-40
  discord_button_color: '',
  discord_button_text_color: '',
  discord_button_radius: 8,
  agree_button_color: '',
  agree_button_text_color: '',
  agree_button_radius: 8,
  disagree_button_color: '',
  disagree_button_text_color: '',
  disagree_button_radius: 8,
  // Textboxes (name/email inputs).
  input_background: '',
  input_text_color: '',
  input_border_color: '',
  input_radius: 8, // px, 0-40
  input_placeholder_color: '',
  input_focus_color: '',
  // Button + textbox SHAPE (shared by all card buttons).
  button_padding_y: 10, // px, 6-20 (button height)
  button_border_width: 1, // px, 0-4
  button_font_size: 15, // px, 12-20
  button_font_weight: 600, // 400-800, steps of 100
  button_width: 'full', // 'full' | 'auto'
  input_padding_y: 10, // px, 6-18 (textbox height)
  input_border_width: 1, // px, 0-4
  input_font_size: 15, // px, 12-20
  input_font_weight: 400, // 400-700, steps of 100
};

const COLOR_FIELDS = [
  ['accent', 'Accent color'],
  ['background', 'Background color'],
  ['card', 'Card color'],
  ['text', 'Text color'],
];

/** Optional hex colors: '' means "follow the theme" (backward compatible). */
const OPTIONAL_COLOR_FIELDS = [
  ['card_border_color', 'Card border color'],
  ['button_color', 'Verify button color'],
  ['button_text_color', 'Verify button text color'],
  ['discord_button_color', 'Discord button color'],
  ['discord_button_text_color', 'Discord button text color'],
  ['agree_button_color', 'Agree button color'],
  ['agree_button_text_color', 'Agree button text color'],
  ['disagree_button_color', 'Disagree button color'],
  ['disagree_button_text_color', 'Disagree button text color'],
  ['input_background', 'Textbox background color'],
  ['input_text_color', 'Textbox text color'],
  ['input_border_color', 'Textbox border color'],
  ['input_placeholder_color', 'Textbox placeholder color'],
  ['input_focus_color', 'Textbox focus border color'],
];

/** Numeric design fields: [field, label, min, max]. Values are clamped. */
export const NUMBER_FIELDS = [
  ['card_opacity', 'Card opacity', 0, 100],
  ['card_border_width', 'Card border width', 0, 6],
  ['card_radius', 'Card corner radius', 0, 40],
  ['card_shadow', 'Card shadow strength', 0, 100],
  ['card_blur', 'Card backdrop blur', 0, 30],
  ['button_radius', 'Verify button radius', 0, 40],
  ['discord_button_radius', 'Discord button radius', 0, 40],
  ['agree_button_radius', 'Agree button radius', 0, 40],
  ['disagree_button_radius', 'Disagree button radius', 0, 40],
  ['input_radius', 'Textbox radius', 0, 40],
  ['button_padding_y', 'Button height padding', 6, 20],
  ['button_border_width', 'Button border width', 0, 4],
  ['button_font_size', 'Button font size', 12, 20],
  ['button_font_weight', 'Button font weight', 400, 800],
  ['input_padding_y', 'Textbox height padding', 6, 18],
  ['input_border_width', 'Textbox border width', 0, 4],
  ['input_font_size', 'Textbox font size', 12, 20],
  ['input_font_weight', 'Textbox font weight', 400, 700],
];

export function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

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

  for (const [field, label] of OPTIONAL_COLOR_FIELDS) {
    const value = String(raw[field] ?? '').trim();
    if (!value) {
      style[field] = '';
    } else {
      const normalized = normalizeHexColor(value);
      if (!normalized) errors.push(`${label} must be a hex color like #111113, or empty to follow the theme.`);
      else style[field] = normalized;
    }
  }

  for (const [field, label, min, max] of NUMBER_FIELDS) {
    const value = raw[field];
    if (value === undefined || value === null || value === '') {
      style[field] = DEFAULT_STYLE[field];
    } else if (!Number.isFinite(Number(value))) {
      errors.push(`${label} must be a number between ${min} and ${max}.`);
    } else {
      style[field] = clampNumber(value, min, max, DEFAULT_STYLE[field]);
    }
  }

  style.button_font_weight = Math.round(style.button_font_weight / 100) * 100;
  style.input_font_weight = Math.round(style.input_font_weight / 100) * 100;
  const buttonWidth = String(raw.button_width || 'full').trim().toLowerCase();
  if (buttonWidth === 'full' || buttonWidth === 'auto') style.button_width = buttonWidth;
  else errors.push('Button width must be Full width or Auto width.');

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
    // Optional card/button/textbox colors follow the new preset theme;
    // numeric design (opacity, radius, shadow, blur) is kept.
    ...Object.fromEntries(OPTIONAL_COLOR_FIELDS.map(([field]) => [field, ''])),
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

/** Hex + opacity percent -> rgba() string. */
export function hexToRgba(hex, opacityPercent) {
  const normalized = normalizeHexColor(hex) || '#ffffff';
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(normalized.slice(i, i + 2), 16));
  const alpha = clampNumber(opacityPercent, 0, 100, 100) / 100;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** CSS variables for the verify page / preview, from a normalized style. */
export function styleCssVars(style) {
  const s = normalizeStyle(style);
  const shadowAlpha = (s.card_shadow / 100) * 0.45;
  const shadowBlur = Math.round((s.card_shadow / 100) * 70);
  return {
    '--link-accent': s.accent,
    '--link-accent-text': accentTextColor(s.accent),
    '--link-background': s.background,
    '--link-card': s.card,
    '--link-text': s.text,
    // Main card design.
    '--link-card-bg': hexToRgba(s.card, s.card_opacity),
    '--link-card-border-color': s.card_border_color || 'transparent',
    '--link-card-border-width': `${s.card_border_width}px`,
    '--link-card-radius': `${s.card_radius}px`,
    '--link-card-shadow': s.card_shadow === 0
      ? 'none'
      : `0 24px ${shadowBlur}px rgba(16, 16, 18, ${shadowAlpha.toFixed(3)})`,
    '--link-card-blur': `${s.card_blur}px`,
    // Buttons. Empty optional colors follow accent / theme text.
    '--link-button-bg': s.button_color || s.accent,
    '--link-button-text': s.button_text_color || accentTextColor(s.button_color || s.accent),
    '--link-button-radius': `${s.button_radius}px`,
    '--link-discord-bg': s.discord_button_color || 'transparent',
    '--link-discord-text': s.discord_button_text_color || s.text,
    '--link-discord-border': s.discord_button_color || s.accent,
    '--link-discord-radius': `${s.discord_button_radius}px`,
    '--link-agree-bg': s.agree_button_color || s.accent,
    '--link-agree-text': s.agree_button_text_color || accentTextColor(s.agree_button_color || s.accent),
    '--link-agree-radius': `${s.agree_button_radius}px`,
    '--link-disagree-bg': s.disagree_button_color || 'transparent',
    '--link-disagree-text': s.disagree_button_text_color || s.text,
    '--link-disagree-border': s.disagree_button_color || s.accent,
    '--link-disagree-radius': `${s.disagree_button_radius}px`,
    // Textboxes.
    '--link-input-bg': s.input_background || s.card,
    '--link-input-text': s.input_text_color || s.text,
    '--link-input-border': s.input_border_color || s.accent,
    '--link-input-radius': `${s.input_radius}px`,
    '--link-input-placeholder': s.input_placeholder_color || s.text,
    '--link-input-focus': s.input_focus_color || s.accent,
    // Button + textbox shape.
    '--link-button-padding-y': `${s.button_padding_y}px`,
    '--link-button-border-width': `${s.button_border_width}px`,
    '--link-button-font-size': `${s.button_font_size}px`,
    '--link-button-font-weight': String(s.button_font_weight),
    '--link-input-padding-y': `${s.input_padding_y}px`,
    '--link-input-border-width': `${s.input_border_width}px`,
    '--link-input-font-size': `${s.input_font_size}px`,
    '--link-input-font-weight': String(s.input_font_weight),
  };
}

/* --------------------- template guidance --------------------- */

/** Parts of the verify page the link owner fills in (editor guide). */
export const CUSTOMIZABLE_PARTS = [
  'Logo and background image (https URLs)',
  'Colors: accent, background, card, and text',
  'Main card design: opacity, border, corner radius, shadow, glass blur',
  'Buttons: Discord, verify, Agree, Disagree colors, radius (incl. pill), height, border, font, width',
  'Textboxes: colors, radius, height, border width, font size/weight, placeholder, focus',
  'Title, description, and button text',
  'Custom HTML/CSS full-page design layer (fills the whole page behind the card, sandboxed, no scripts)',
];

/** Parts Verify always renders itself; custom code cannot change them. */
export const FIXED_PARTS = [
  'Unknown-server warning bar fixed at the bottom of the page',
  'Discord / email sign-in form',
  'Request email access — Agree / Disagree consent',
  'Verification submit and duplicate checks',
];

/** Placeholders replaced (HTML-escaped) inside the custom HTML layer. */
export const TEMPLATE_PLACEHOLDERS = ['{{server_name}}', '{{title}}', '{{description}}', '{{card_bg}}', '{{accent}}'];

/**
 * Commented full-page starter template. The custom layer fills the
 * ENTIRE viewport (like a landing page background/hero), while Verify
 * renders the main sign-in / consent card (center) and the warning
 * bar (bottom) fixed above it. The card, its buttons and textboxes
 * are designed with the editor fields (see the MAIN CARD section in
 * the template) so sign-in/consent always stays functional.
 */
export const STARTER_TEMPLATE = `<!-- ============================================================
     FULL-PAGE design for {{server_name}}
     This code fills the WHOLE page, edge to edge, behind the
     main verification card. Verify always shows these fixed
     parts ABOVE your design, and you cannot hide or move them:
       - the main sign-in / consent card (center)
       - the unknown-server warning bar (bottom)
     Tip: keep the CENTER of the page calm and leave it empty:
     the main card floats there. Put your big visuals at the
     top, sides, and corners. Keep the very bottom clear too:
     the fixed warning bar sits there.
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
  .hero { padding: 64px 6vw 24px; max-width: 560px; }
  .hero h1 { font-size: clamp(34px, 5vw, 54px); line-height: 1.05; margin: 14px 0 12px; }
  .hero p { font-size: clamp(15px, 2vw, 19px); line-height: 1.6; opacity: .78; margin: 0; }
  .badge {
    display: inline-block; padding: 5px 12px; border: 1px solid {{accent}};
    border-radius: 999px; font-size: 12px; letter-spacing: .12em;
    text-transform: uppercase;
  }
  .spacer { flex: 1; } /* center space: the main card floats here */
  .footer {
    padding: 20px 6vw 120px; /* bottom space clears the fixed warning bar */
    display: flex; justify-content: space-between;
    gap: 16px; flex-wrap: wrap; font-size: 13px; opacity: .65;
  }
  @media (max-width: 640px) {
    .hero { padding: 28px 20px 8px; }
    .hero h1 { font-size: 26px; }
    .hero p { display: none; } /* card carries the description on mobile */
    .footer { padding: 16px 20px 140px; }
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
       image, event info. Keep the center calm: the main card
       (section 5) floats in the center above this layer. -->
  <div class="spacer"></div>

  <!-- 5) MAIN CARD (the real registration card, center)
       The card is NOT drawn by this HTML. Verify renders the real
       sign-in / consent card in the center so it always works.
       Design it with the editor fields next to this code:
         Card: color, opacity, border color/width, corner radius,
               shadow strength, glass backdrop blur
         Buttons: Discord / verify / Agree / Disagree colors,
               radius (40 = pill), height, border width,
               font size/weight, full or auto width
         Textboxes: background, text, border, radius, height,
               border width, font size/weight, placeholder
               color, focus border color
       Placeholders for matching this design to your card:
         {{card_bg}} = your card color, {{accent}} = accent color.
       Example: border: 1px solid {{accent}};
                background: {{card_bg}}; -->

  <!-- 6) FOOTER (above the fixed warning bar at the very bottom) -->
  <footer class="footer">
    <span>{{server_name}}</span>
    <span>Verify in the card above to unlock the server.</span>
  </footer>
</div>

<!-- NOT YOURS TO EDIT (fixed by Verify, layered above this design):
     - the main sign-in / consent card (its design fields are yours,
       its text and function are fixed)
     - Discord / email sign-in
     - Request email access (Agree / Disagree)
     - the verification submit button
     - the unknown-server warning bar (bottom) -->`;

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
 * Replace {{server_name}} / {{title}} / {{description}} / {{card_bg}} /
 * {{accent}} with
 * HTML-escaped values, so a server name like "<b>x</b>" can never
 * inject markup into the custom layer. Unknown placeholders are
 * left as written.
 */
export function fillTemplatePlaceholders(html, values = {}) {
  const map = {
    server_name: values.server_name,
    title: values.title,
    description: values.description,
    card_bg: normalizeHexColor(values.card_bg) || DEFAULT_STYLE.card,
    accent: normalizeHexColor(values.accent) || DEFAULT_STYLE.accent,
  };
  return String(html || '').replace(/\{\{(server_name|title|description|card_bg|accent)\}\}/g, (_, key) =>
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
