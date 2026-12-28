import { useState } from 'react';

/* Shared small UI pieces + formatting helpers. */

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="empty">
      <p className="alert alert-error">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function fmtDate(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || '?';
}

export async function copyText(text, setCopied) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  setCopied(true);
  setTimeout(() => setCopied(false), 1600);
}

export function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={() => copyText(text, setCopied)}>
      {copied ? 'Copied' : label}
    </button>
  );
}

export function StatusPill({ status }) {
  const labels = {
    active: 'Active', disabled: 'Disabled', expired: 'Expired',
    exhausted: 'Limit reached', not_found: 'Not found',
  };
  return <span className={`pill pill-${status}`}>{labels[status] || status}</span>;
}

export function BrandMark({ variant = 'dark', large = false }) {
  return (
    <img
      className={large ? 'brand-logo brand-logo-large' : 'brand-logo'}
      src={variant === 'light' ? '/logo.svg' : '/logo-dark.svg'}
      alt=""
      aria-hidden="true"
    />
  );
}
