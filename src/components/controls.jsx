import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// ============================================================
// Zeox custom controls — لا قوائم متصفح أصلية أبدًا
// Dropdown: أنميشن، أيقونات/أوصاف، لوحة مفاتيح كاملة، ARIA
// ConfirmDialog: بديل window.confirm بهوية الموقع
// ============================================================

function ChevronIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function Dropdown({ id, value, onChange, options, ariaLabel, className = '' }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)));
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const selected = options.find((o) => o.value === value) || options[0];

  const close = useCallback((refocus = false) => {
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
      if (refocus) buttonRef.current?.focus();
    }, 150);
  }, []);

  const openMenu = useCallback(() => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }, [options, value]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) close();
    };
    const onKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); close(true); }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  useEffect(() => {
    if (open) listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const choose = (option) => {
    onChange(option.value);
    close(true);
  };

  const onKeyDown = (event) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    if (event.key === 'Escape') { event.preventDefault(); close(true); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); setActive((a) => (a + 1) % options.length); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((a) => (a - 1 + options.length) % options.length); }
    else if (event.key === 'Home') { event.preventDefault(); setActive(0); }
    else if (event.key === 'End') { event.preventDefault(); setActive(options.length - 1); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(options[active]); }
    else if (event.key === 'Tab') { close(); }
  };

  return (
    <div ref={rootRef} className={`zx-dropdown${open ? ' zx-dropdown-open' : ''} ${className}`}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        className="zx-dropdown-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKeyDown}
      >
        <span className="zx-dropdown-value">
          {selected?.icon ? <span className="zx-dropdown-icon">{selected.icon}</span> : null}
          <span>{selected?.label}</span>
        </span>
        <ChevronIcon className="zx-dropdown-chevron" />
      </button>
      {open ? (
        <ul
          ref={listRef}
          role="listbox"
          aria-label={ariaLabel}
          aria-activedescendant={`${id || 'zx'}-opt-${active}`}
          className={`zx-dropdown-menu${closing ? ' zx-dropdown-closing' : ''}`}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value} role="presentation">
                <button
                  id={`${id || 'zx'}-opt-${index}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-active={index === active}
                  className={`zx-dropdown-option${isSelected ? ' zx-dropdown-selected' : ''}${index === active ? ' zx-dropdown-active' : ''}`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(option)}
                >
                  {option.icon ? <span className="zx-dropdown-icon">{option.icon}</span> : null}
                  <span className="zx-dropdown-text">
                    <span className="zx-dropdown-label">{option.label}</span>
                    {option.desc ? <span className="zx-dropdown-desc">{option.desc}</span> : null}
                  </span>
                  {isSelected ? <CheckIcon className="zx-dropdown-check" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

// نافذة تأكيد مخصصة — useConfirm يعيد [العنصر، دالة تسأل وتعيد Promise<boolean>]
export function useConfirm() {
  const [state, setState] = useState(null);
  const resolverRef = useRef(null);
  const confirmBtnRef = useRef(null);

  const ask = useCallback((options) => new Promise((resolve) => {
    resolverRef.current = resolve;
    setState(options);
  }), []);

  const settle = useCallback((answer) => {
    setState(null);
    resolverRef.current?.(answer);
    resolverRef.current = null;
  }, []);

  useEffect(() => {
    if (!state) return undefined;
    confirmBtnRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => { if (event.key === 'Escape') settle(false); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [state, settle]);

  // Portal إلى body ضروري: المودال كان داخل بطاقة overflow:hidden
  // بأنميشن transform، فصارت position:fixed محصورة داخل البطاقة
  // وظهرت الخلفية مستطيلًا مقصوصًا بدل تغطية الشاشة كاملة.
  const element = state ? createPortal(
    <div className="zx-modal-backdrop" role="presentation" onPointerDown={(e) => { if (e.target === e.currentTarget) settle(false); }}>
      <div className="zx-modal" role="alertdialog" aria-modal="true" aria-labelledby="zx-modal-title" aria-describedby="zx-modal-body">
        <h2 id="zx-modal-title">{state.title}</h2>
        <p id="zx-modal-body">{state.body}</p>
        <div className="zx-modal-actions">
          <button type="button" className="btn btn-light btn-small" onClick={() => settle(false)}>
            {state.cancelLabel || 'Cancel'}
          </button>
          <button ref={confirmBtnRef} type="button" className="btn btn-dark btn-small dash-cta" onClick={() => settle(true)}>
            {state.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  ) : null;

  return [element, ask];
}
