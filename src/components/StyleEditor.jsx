import { useState } from 'react';
import { updateLinkStyle } from '../data.js';
import {
  applyPreset,
  buildCustomHtmlSrcDoc,
  CUSTOM_HTML_SANDBOX,
  CUSTOMIZABLE_PARTS,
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
  VISITOR_WARNING,
} from '../link-style.js';
import { BrandMark } from './ui.jsx';

/* Custom Link Style: full-page design layer editor + live preview.
   Custom HTML renders only in a sandboxed, pointer-events-none frame
   behind the fixed warning and sign-in/consent card. */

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

export function VisitorWarning() {
  return (
    <p className="visitor-warning" role="note">
      <strong>Warning:</strong> {VISITOR_WARNING}
    </p>
  );
}

export function StylePreview({ style, serverName, requestEmail }) {
  const checked = validateStyle(style);
  const preview = checked.style;
  const hasCustom = Boolean(preview.custom_html && preview.custom_html.trim());
  return (
    <div
      className="style-preview verify-themed"
      style={{
        ...styleCssVars(preview),
        backgroundColor: preview.background,
        backgroundImage: preview.background_image_url ? `url(${preview.background_image_url})` : undefined,
      }}
    >
      {/* Full-page design layer: fills the whole preview frame, exactly
          like it fills the visitor's viewport, behind the fixed parts. */}
      {hasCustom ? (
        <CustomHtmlFrame
          html={preview.custom_html}
          className="custom-html-frame preview-frame-full"
          placeholders={{
            server_name: serverName || 'your server',
            title: preview.title || `Verify for ${serverName || 'your server'}`,
            description: preview.description || 'Register below to complete your verification.',
          }}
        />
      ) : (
        <div className="preview-custom-empty">
          Your full-page design will fill this whole frame, behind the
          warning and card. Insert the starter template or write HTML/CSS.
        </div>
      )}
      <div className="preview-overlay">
        <PreviewPart label="Fixed: warning" fixed>
          <VisitorWarning />
        </PreviewPart>
        <span className="preview-part-label">Your full-page design</span>
        <div className="preview-spacer" />
        <PreviewPart label="Fixed: sign-in & consent" fixed>
          <div className="style-preview-card">
            {preview.logo_url ? (
              <img className="verify-logo" src={preview.logo_url} alt="" />
            ) : (
              <BrandMark variant={!isLightColor(preview.card) ? 'light' : 'dark'} large />
            )}
            <h3>{preview.title || `Verify for ${serverName || 'your server'}`}</h3>
            <p className="muted">{preview.description || 'Register below to complete your verification.'}</p>
            {requestEmail ? (
              <div className="preview-consent">
                <strong>{EMAIL_ACCESS_TITLE}</strong>
                <span>{EMAIL_ACCESS_TEXT}</span>
                <span className="preview-consent-actions">
                  <span className="btn btn-primary btn-sm">Agree</span>
                  <span className="btn btn-secondary btn-sm">Disagree</span>
                </span>
              </div>
            ) : (
              <p className="muted small">Email access is off for this link: no consent screen, and the email stays “Not shared”.</p>
            )}
            <span className="btn btn-primary btn-block">{preview.button_text || 'Continue'}</span>
          </div>
        </PreviewPart>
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
              Fixed parts are rendered by Verify above your full-page design layer.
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
            ))} — replaced with your server name, title, and description.
            Fills the whole page behind the card, in a sandboxed frame with no
            scripts. It cannot hide the visitor warning or the sign-in / consent card.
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
