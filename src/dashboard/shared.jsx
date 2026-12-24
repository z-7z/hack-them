import { useEffect, useRef, useState } from 'react';
import { AgentLogo } from '../components/Logo.jsx';

// أيقونات SVG مرسومة بخط واحد موحّد
const PATHS = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
    </>
  ),
  protection: (
    <>
      <path d="M12 3l7 2.6v5.2c0 4.6-3 8-7 9.7-4-1.7-7-5.1-7-9.7V5.6L12 3Z" />
      <path d="M9.2 11.8l2 2 3.6-3.9" />
    </>
  ),
  latest: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  updates: (
    <>
      <path d="M12 20.5a8.5 8.5 0 1 1 8.5-8.5" />
      <path d="M20.5 4.5v4h-4M12 8v4.2l2.8 1.8" />
    </>
  ),
  about: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 7.8h.01" />
    </>
  ),
  docs: (
    <>
      <path d="M6 3.5h8L19 8.5v12H6v-17Z" />
      <path d="M13.5 3.5v5.5H19M9 13h6M9 16.5h6" />
    </>
  ),
  agent: (
    <>
      <path d="M12 3l1.7 4.6L18.5 9l-4.8 1.4L12 15l-1.7-4.6L5.5 9l4.8-1.4L12 3Z" />
      <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="14.5" r="4.5" />
      <path d="M11.2 11.3L20 2.5M16.5 6l3 3M13.8 8.7l2.4 2.4" />
    </>
  ),
  billing: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M3 10h18M6.5 15h4" />
    </>
  ),
  support: (
    <>
      <path d="M4 13a8 8 0 0 1 16 0" />
      <rect x="3" y="13" width="4" height="6.5" rx="2" />
      <rect x="17" y="13" width="4" height="6.5" rx="2" />
      <path d="M19 19.5c0 1.4-1.6 2-4 2" />
    </>
  ),
  file: (
    <>
      <path d="M6 3.5h8L19 8.5v12H6v-17Z" />
      <path d="M13.5 3.5v5.5H19" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V4.5M7 9l5-4.5L17 9" />
      <path d="M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13A1.5 1.5 0 0 0 20 19.5V17" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11.5M7 11l5 4.5L17 11" />
      <path d="M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13A1.5 1.5 0 0 0 20 19.5V17" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 6h15M9.5 6V4h5v2M6.5 6l1 14h9l1-14M10 10.5v6M14 10.5v6" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  logout: (
    <>
      <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13A1.5 1.5 0 0 1 18.5 20H14" />
      <path d="M4 12h11M11.5 7.5L16 12l-4.5 4.5" />
    </>
  ),
  check: <path d="M4.5 12.5l5 5L19.5 7" />,
  send: (
    <>
      <path d="M20.5 3.5L10 14M20.5 3.5L14 20.5l-4-6.5L3.5 10l17-6.5Z" />
    </>
  ),
  paperclip: (
    <path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7-7L13 4.5a3.3 3.3 0 0 1 4.7 4.7l-8 8a1.7 1.7 0 0 1-2.4-2.4l7.2-7.2" />
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10M9.3 20V4M14.6 20v-8M20 20V7" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3.5L21 8l-9 4.5L3 8l9-4.5Z" />
      <path d="M3.5 12.5L12 16.8l8.5-4.3M3.5 16.5L12 20.8l8.5-4.3" />
    </>
  ),
  zap: <path d="M13 2.5L4.5 13.5H11L9.8 21.5 18.5 10H12l1-7.5Z" />,
};

export function Icon({ name, className = 'dash-icon' }) {
  if (name === 'agent') return <AgentLogo className={`${className} agent-logo-icon`} />;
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
      {PATHS[name]}
    </svg>
  );
}

// بطاقة مسطحة: دخول متدرج هادئ، وhover يغيّر الحد والخلفية فقط
export function Card({ index = 0, className = '', children, as: Tag = 'section' }) {
  return (
    <Tag
      className={`dash-card anim-card ${className}`}
      style={{ '--i': index }}
    >
      {children}
    </Tag>
  );
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// عدّاد يعدّ تصاعديًا عند الظهور
export function CountUp({ value, suffix = '', decimals = 0, duration = 1100 }) {
  const [display, setDisplay] = useState(() =>
    prefersReducedMotion() ? value : 0,
  );
  const ref = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion()) {
      setDisplay(value);
      return undefined;
    }
    let frame;
    const run = () => {
      if (started.current) return;
      started.current = true;
      const start = performance.now();
      const tick = (now) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(value * eased);
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          run();
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  const text =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-US');
  return (
    <span ref={ref}>
      {text}
      {suffix}
    </span>
  );
}

// شريط تقدم يتحرك بـ transform فقط
export function ProgressBar({ percent, label }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin="0"
      aria-valuemax="100"
      aria-label={label}
    >
      <span className="progress-fill" style={{ '--fill': clamped / 100 }} />
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="toggle-row">
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        {description ? <span className="toggle-desc">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`switch${checked ? ' switch-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-knob" />
      </button>
    </label>
  );
}

export function SectionHead({ muted, strong, sub, children }) {
  return (
    <header className="section-head anim-card" style={{ '--i': 0 }}>
      <div>
        <h1 className="section-title">
          <span className="headline-muted">{muted}</span>{' '}
          <span className="headline-strong">{strong}</span>
        </h1>
        {sub ? <p className="section-sub">{sub}</p> : null}
      </div>
      {children}
    </header>
  );
}

export function PreviewBadge({ children = 'Preview' }) {
  return <span className="preview-badge">{children}</span>;
}

export function StatusPill({ status }) {
  const label =
    status === 'protected'
      ? 'Protected'
      : status === 'failed'
        ? 'Failed'
        : status === 'queued'
          ? 'Queued'
          : 'Processing';
  return <span className={`status-pill status-${status}`}>{label}</span>;
}
