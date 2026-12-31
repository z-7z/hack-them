import { useState } from 'react';
import { updateLinkStyle } from '../data.js';
import {
  applyPreset,
  buildCustomHtmlSrcDoc,
  CUSTOM_HTML_SANDBOX,
  CUSTOMIZABLE_PARTS,
  DEFAULT_STYLE,
  EMAIL_ACCESS_TEXT,
  EMAIL_ACCESS_TITLE,
  FIXED_PARTS,
  insertStarterTemplate,
  isLightColor,
  normalizeStyle,
  STYLE_PRESETS,
  styleCssVars,
  TEMPLATE_PLACEHOLDERS,
  validateStyle,
} from '../link-style.js';
import { BrandMark } from './ui.jsx';

/* Custom Link Style editor + live preview. Custom HTML renders only
   in a sandboxed, pointer-events-none full-page frame behind the main
   card; the card, buttons and textboxes are designed with validated
   editor fields. */

export function CustomHtmlFrame({ html, className = 'custom-html-frame custom-html-fullpage', placeholders }) {
  if (!html || !html.trim()) return null;
  return (
    <iframe
      className={className}
      title="Custom full-page design"
      sandbox={CUSTOM_HTML_SANDBOX}
      srcDoc={buildCustomHtmlSrcDoc(html, placeholders)}
      referrerPolicy="no-referrer"
      loading="lazy"
    />
  );
}

/* Editor-preview-only label naming each part of the page, so the owner
   sees which parts are theirs and which Verify fixes. Never rendered
   on the visitor page. */
function PreviewPart({ label, fixed, children }) {
  return (
    <div className="preview-part">
      <span className={fixed ? 'preview-part-label is-fixed' : 'preview-part-label'}>{label}</span>
      {children}
    </div>
  );
}

export function StylePreview({ style, serverName, requestEmail }) {
  const checked = validateStyle(style);
  const preview = checked.style;
  const hasCustom = Boolean(preview.custom_html && preview.custom_html.trim());
  return (
    <div
      className={`style-preview verify-themed buttons-${preview.button_width}`}
      style={{
        ...styleCssVars(preview),
        backgroundColor: preview.background,
        backgroundImage: preview.background_image_url ? `url(${preview.background_image_url})` : undefined,
      }}
    >
      {/* Full-page design layer: fills the whole preview frame, exactly
          like it fills the visitor's viewport, behind the main card. */}
      {hasCustom ? (
        <CustomHtmlFrame
          html={preview.custom_html}
          className="custom-html-frame preview-frame-full"
          placeholders={{
            server_name: serverName || 'your server',
            title: preview.title || `Verify for ${serverName || 'your server'}`,
            description: preview.description || 'Register below to complete your verification.',
            card_bg: preview.card,
            accent: preview.accent,
          }}
        />
      ) : (
        <div className="preview-custom-empty">
          Your full-page design will fill this whole frame, behind the
          main card. Insert the starter template or write HTML/CSS.
        </div>
      )}
      <div className="preview-overlay">
        <span className="preview-part-label">Your full-page design</span>
        <div className="preview-spacer" />
        <PreviewPart label="Your main card design" fixed={false}>
          <div className="style-preview-card">
            {preview.logo_url ? (
              <img className="verify-logo" src={preview.logo_url} alt="" />
            ) : (
              <BrandMark variant={!isLightColor(preview.card) ? 'light' : 'dark'} large />
            )}
            <h3>{preview.title || `Verify for ${serverName || 'your server'}`}</h3>
            <p className="muted">{preview.description || 'Register below to complete your verification.'}</p>
            <span className="btn btn-secondary btn-block btn-discord">Continue with Discord</span>
            <span className="preview-input">Your name</span>
            <span className="preview-input">you@example.com</span>
            {requestEmail ? (
              <div className="preview-consent">
                <strong>{EMAIL_ACCESS_TITLE}</strong>
                <span>{EMAIL_ACCESS_TEXT}</span>
                <span className="preview-consent-actions">
                  <span className="btn btn-primary btn-sm btn-agree">Agree</span>
                  <span className="btn btn-secondary btn-sm btn-disagree">Disagree</span>
                </span>
              </div>
            ) : (
              <p className="muted small">Email access is off for this link: no consent screen, and the email stays “Not shared”.</p>
            )}
            <span className="btn btn-primary btn-block btn-verify">{preview.button_text || 'Continue'}</span>
            <span className="preview-part-label is-fixed">Fixed: sign-in & consent</span>
          </div>
        </PreviewPart>
        <div className="preview-spacer" />
      </div>
    </div>
  );
}

const COLOR_FIELDS_UI = [
  ['accent', 'Accent color'],
  ['background', 'Background color'],
  ['card', 'Card color'],
  ['text', 'Text color'],
];

/* Optional color: empty follows the theme; "Theme" clears it again. */
function OptionalColorField({ label, value, fallback, onChange }) {
  const shown = /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="color-row">
        <input
          type="color"
          className="color-input"
          value={/^#[0-9a-f]{6}$/i.test(shown || '') ? shown : '#111113'}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
        />
        <input
          className="input mono"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="theme"
          maxLength={7}
          spellCheck={false}
        />
        {value ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')}>
            Theme
          </button>
        ) : null}
      </span>
    </label>
  );
}

/* Slider + number for clamped numeric design fields. */
function NumberField({ label, value, min, max, step = 1, unit = '', onChange }) {
  const shown = value === undefined || value === null || value === '' ? min : value;
  return (
    <label className="field">
      <span className="field-label">{label} <span className="muted">({shown}{unit})</span></span>
      <span className="range-row">
        <input
          type="range"
          className="range-input"
          min={min}
          max={max}
          step={step}
          value={shown}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
        />
        <input
          type="number"
          className="input range-number"
          min={min}
          max={max}
          step={step}
          value={shown}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          aria-label={`${label} value`}
        />
      </span>
    </label>
  );
}

function EditorSection({ title, hint, children }) {
  return (
    <fieldset className="style-section">
      <legend>{title}</legend>
      {hint ? <p className="muted small">{hint}</p> : null}
      {children}
    </fieldset>
  );
}

export function StyleEditor({ style, onChange, serverName, requestEmail }) {
  const checked = validateStyle(style);
  const set = (field, value) => onChange({ ...style, [field]: value });
  return (
    <div className="style-editor">
      <div className="style-editor-fields">
        <div className="style-guide">
          <div className="style-guide-col">
            <h4>What you can customize</h4>
            <ul>
              {CUSTOMIZABLE_PARTS.map((part) => <li key={part}>{part}</li>)}
            </ul>
          </div>
          <div className="style-guide-col">
            <h4>Fixed by Verify</h4>
            <ul>
              {FIXED_PARTS.map((part) => <li key={part}>{part}</li>)}
            </ul>
            <p className="muted small">
              Fixed parts are rendered by Verify above your full-page design layer; the warning bar is fixed at the bottom.
              Custom code cannot hide, move, or change them.
            </p>
          </div>
        </div>
        <div className="field">
          <span className="field-label">Preset</span>
          <div className="preset-row" role="group" aria-label="Style preset">
            {Object.entries(STYLE_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                className={style.preset === key ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm'}
                onClick={() => onChange(applyPreset(style, key))}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <div className="form-row">
          {COLOR_FIELDS_UI.map(([field, label]) => (
            <label className="field" key={field}>
              <span className="field-label">{label}</span>
              <span className="color-row">
                <input
                  type="color"
                  className="color-input"
                  value={/^#[0-9a-f]{6}$/i.test(style[field] || '') ? style[field] : '#111113'}
                  onChange={(e) => set(field, e.target.value)}
                  aria-label={label}
                />
                <input
                  className="input mono"
                  value={style[field] || ''}
                  onChange={(e) => set(field, e.target.value)}
                  placeholder="#111113"
                  maxLength={7}
                  spellCheck={false}
                />
              </span>
            </label>
          ))}
        </div>
        <div className="form-row">
          <label className="field">
            <span className="field-label">Logo URL <span className="muted">(https only)</span></span>
            <input className="input" value={style.logo_url} onChange={(e) => set('logo_url', e.target.value)} placeholder="https://example.com/logo.png" inputMode="url" />
          </label>
          <label className="field">
            <span className="field-label">Background image URL <span className="muted">(https only)</span></span>
            <input className="input" value={style.background_image_url} onChange={(e) => set('background_image_url', e.target.value)} placeholder="https://example.com/background.jpg" inputMode="url" />
          </label>
        </div>
        <div className="form-row">
          <label className="field">
            <span className="field-label">Custom title</span>
            <input className="input" value={style.title} onChange={(e) => set('title', e.target.value)} placeholder="Verify for my server" maxLength={80} />
          </label>
          <label className="field">
            <span className="field-label">Button text</span>
            <input className="input" value={style.button_text} onChange={(e) => set('button_text', e.target.value)} placeholder="Continue" maxLength={40} />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Description</span>
          <input className="input" value={style.description} onChange={(e) => set('description', e.target.value)} placeholder="Register below to complete your verification." maxLength={240} />
        </label>
        <div className="form-row">
          <label className="field">
            <span className="field-label">Discord embed title <span className="muted">(blank = page title)</span></span>
            <input className="input" value={style.embed_title || ''} onChange={(e) => set('embed_title', e.target.value)} placeholder="Verify for my server" maxLength={120} />
          </label>
          <label className="field">
            <span className="field-label">Discord embed image URL <span className="muted">(https, blank = logo)</span></span>
            <input className="input" value={style.embed_image_url || ''} onChange={(e) => set('embed_image_url', e.target.value)} placeholder="https://example.com/embed.png" inputMode="url" />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Discord embed description <span className="muted">(blank = page description)</span></span>
          <input className="input" value={style.embed_description || ''} onChange={(e) => set('embed_description', e.target.value)} placeholder="Tap to verify and get your role." maxLength={300} />
        </label>
        <EditorSection
          title="Main card design"
          hint="The real registration card in the center of the page. Opacity under 100 + blur makes a glass card over your full-page design."
        >
          <div className="form-row">
            <OptionalColorField label="Card border color" value={style.card_border_color} fallback={style.card} onChange={(v) => set('card_border_color', v)} />
            <NumberField label="Card opacity" unit="%" min={0} max={100} value={style.card_opacity ?? DEFAULT_STYLE.card_opacity} onChange={(v) => set('card_opacity', v)} />
          </div>
          <div className="form-row">
            <NumberField label="Card border width" unit="px" min={0} max={6} value={style.card_border_width ?? DEFAULT_STYLE.card_border_width} onChange={(v) => set('card_border_width', v)} />
            <NumberField label="Card corner radius" unit="px" min={0} max={40} value={style.card_radius ?? DEFAULT_STYLE.card_radius} onChange={(v) => set('card_radius', v)} />
          </div>
          <div className="form-row">
            <NumberField label="Card shadow strength" unit="%" min={0} max={100} value={style.card_shadow ?? DEFAULT_STYLE.card_shadow} onChange={(v) => set('card_shadow', v)} />
            <NumberField label="Card glass blur" unit="px" min={0} max={30} value={style.card_blur ?? DEFAULT_STYLE.card_blur} onChange={(v) => set('card_blur', v)} />
          </div>
        </EditorSection>
        <EditorSection
          title="Buttons"
          hint="Discord, verify, Agree and Disagree buttons. Radius 40 makes a pill. Empty colors follow the theme."
        >
          <div className="form-row">
            <OptionalColorField label="Discord button color" value={style.discord_button_color} fallback={style.accent} onChange={(v) => set('discord_button_color', v)} />
            <OptionalColorField label="Discord button text" value={style.discord_button_text_color} fallback={style.text} onChange={(v) => set('discord_button_text_color', v)} />
          </div>
          <div className="form-row">
            <OptionalColorField label="Verify button color" value={style.button_color} fallback={style.accent} onChange={(v) => set('button_color', v)} />
            <OptionalColorField label="Verify button text" value={style.button_text_color} fallback="#ffffff" onChange={(v) => set('button_text_color', v)} />
          </div>
          <div className="form-row">
            <OptionalColorField label="Agree button color" value={style.agree_button_color} fallback={style.accent} onChange={(v) => set('agree_button_color', v)} />
            <OptionalColorField label="Agree button text" value={style.agree_button_text_color} fallback="#ffffff" onChange={(v) => set('agree_button_text_color', v)} />
          </div>
          <div className="form-row">
            <OptionalColorField label="Disagree button color" value={style.disagree_button_color} fallback={style.accent} onChange={(v) => set('disagree_button_color', v)} />
            <OptionalColorField label="Disagree button text" value={style.disagree_button_text_color} fallback={style.text} onChange={(v) => set('disagree_button_text_color', v)} />
          </div>
          <div className="form-row">
            <NumberField label="Discord button radius" unit="px" min={0} max={40} value={style.discord_button_radius ?? DEFAULT_STYLE.discord_button_radius} onChange={(v) => set('discord_button_radius', v)} />
            <NumberField label="Verify button radius" unit="px" min={0} max={40} value={style.button_radius ?? DEFAULT_STYLE.button_radius} onChange={(v) => set('button_radius', v)} />
          </div>
          <div className="form-row">
            <NumberField label="Agree button radius" unit="px" min={0} max={40} value={style.agree_button_radius ?? DEFAULT_STYLE.agree_button_radius} onChange={(v) => set('agree_button_radius', v)} />
            <NumberField label="Disagree button radius" unit="px" min={0} max={40} value={style.disagree_button_radius ?? DEFAULT_STYLE.disagree_button_radius} onChange={(v) => set('disagree_button_radius', v)} />
          </div>
          <div className="form-row">
            <NumberField label="Button height (padding)" unit="px" min={6} max={20} value={style.button_padding_y ?? DEFAULT_STYLE.button_padding_y} onChange={(v) => set('button_padding_y', v)} />
            <NumberField label="Button border width" unit="px" min={0} max={4} value={style.button_border_width ?? DEFAULT_STYLE.button_border_width} onChange={(v) => set('button_border_width', v)} />
          </div>
          <div className="form-row">
            <NumberField label="Button font size" unit="px" min={12} max={20} value={style.button_font_size ?? DEFAULT_STYLE.button_font_size} onChange={(v) => set('button_font_size', v)} />
            <NumberField label="Button font weight" min={400} max={800} step={100} value={style.button_font_weight ?? DEFAULT_STYLE.button_font_weight} onChange={(v) => set('button_font_weight', v)} />
          </div>
          <div className="field">
            <span className="field-label">Button width</span>
            <div className="preset-row" role="group" aria-label="Button width">
              {[['full', 'Full width'], ['auto', 'Auto width']].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={(style.button_width || 'full') === key ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm'}
                  onClick={() => set('button_width', key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </EditorSection>
        <EditorSection
          title="Textboxes"
          hint="Name and email inputs on the main card. Empty colors follow the theme."
        >
          <div className="form-row">
            <OptionalColorField label="Textbox background" value={style.input_background} fallback={style.card} onChange={(v) => set('input_background', v)} />
            <OptionalColorField label="Textbox text color" value={style.input_text_color} fallback={style.text} onChange={(v) => set('input_text_color', v)} />
          </div>
          <div className="form-row">
            <OptionalColorField label="Textbox border color" value={style.input_border_color} fallback={style.accent} onChange={(v) => set('input_border_color', v)} />
            <OptionalColorField label="Focus border color" value={style.input_focus_color} fallback={style.accent} onChange={(v) => set('input_focus_color', v)} />
          </div>
          <div className="form-row">
            <OptionalColorField label="Placeholder color" value={style.input_placeholder_color} fallback={style.text} onChange={(v) => set('input_placeholder_color', v)} />
            <NumberField label="Textbox radius" unit="px" min={0} max={40} value={style.input_radius ?? DEFAULT_STYLE.input_radius} onChange={(v) => set('input_radius', v)} />
          </div>
          <div className="form-row">
            <NumberField label="Textbox height (padding)" unit="px" min={6} max={18} value={style.input_padding_y ?? DEFAULT_STYLE.input_padding_y} onChange={(v) => set('input_padding_y', v)} />
            <NumberField label="Textbox border width" unit="px" min={0} max={4} value={style.input_border_width ?? DEFAULT_STYLE.input_border_width} onChange={(v) => set('input_border_width', v)} />
          </div>
          <div className="form-row">
            <NumberField label="Textbox font size" unit="px" min={12} max={20} value={style.input_font_size ?? DEFAULT_STYLE.input_font_size} onChange={(v) => set('input_font_size', v)} />
            <NumberField label="Textbox font weight" min={400} max={700} step={100} value={style.input_font_weight ?? DEFAULT_STYLE.input_font_weight} onChange={(v) => set('input_font_weight', v)} />
          </div>
        </EditorSection>
        <div className="field">
          <span className="field-label">Custom HTML/CSS <span className="muted">(full-page design layer, sandboxed, max 20 KB)</span></span>
          <div className="template-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => set('custom_html', insertStarterTemplate(style.custom_html))}
            >
              Insert starter template
            </button>
            <span className="muted small">
              {style.custom_html && style.custom_html.trim()
                ? 'Your code stays: the template is added below it.'
                : 'A commented full-page template showing each section you fill in.'}
            </span>
          </div>
          <textarea
            className="input code-input"
            value={style.custom_html}
            onChange={(e) => set('custom_html', e.target.value)}
            placeholder={'<div style="min-height:100vh;width:100vw">Your full-page design</div>'}
            rows={10}
            spellCheck={false}
            aria-label="Custom HTML/CSS"
          />
          <span className="muted small">
            Placeholders you can use: {TEMPLATE_PLACEHOLDERS.map((p) => (
              <code key={p} className="placeholder-chip">{p}</code>
            ))} — replaced with your server name, title, description, card color, and accent color.
            Fills the whole page behind the card, in a sandboxed frame with no
            scripts. It cannot hide the bottom warning bar or the main sign-in / consent card; design that card with the fields above.
          </span>
        </div>
        {!checked.ok && (
          <p className="alert alert-error">{checked.errors.join(' ')}</p>
        )}
      </div>
      <div className="style-preview-wrap">
        <p className="field-label">Live preview</p>
        <StylePreview style={style} serverName={serverName} requestEmail={requestEmail} />
      </div>
    </div>
  );
}

export function CustomizeLinkModal({ link, onClose, onSaved }) {
  const [style, setStyle] = useState(() => normalizeStyle(link.style));
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError('');
    setSaved(false);
    const checked = validateStyle(style);
    if (!checked.ok) {
      setError(checked.errors.join(' '));
      return;
    }
    setBusy(true);
    try {
      const updated = await updateLinkStyle(link.id, checked.style);
      setSaved(true);
      if (onSaved) await onSaved(updated);
    } catch (e) {
      setError(e?.message || 'Could not save this style.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Custom Link Style">
        <div className="panel-head">
          <h2>Custom Link Style — {link.server_name}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
        </div>
        <StyleEditor
          style={style}
          onChange={setStyle}
          serverName={link.server_name}
          requestEmail={link.request_email}
        />
        {error && <p className="alert alert-error">{error}</p>}
        {saved && <p className="alert">Style saved. Visitors opening this link will see it now.</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
            {busy ? 'Saving…' : 'Save style'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
