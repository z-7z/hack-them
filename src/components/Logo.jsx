// هوية Zeox: حرف Z هندسي داخل درع، مع بكسل صغير يربطه بالحماية والبكسل.
// نسخة Agent تضيف نقطة مدارية فقط، حتى تبقى العائلة البصرية واحدة.
export function ZeoxLogo({ className = 'zeox-logo' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M24 3.5 39 8.7v12.1c0 10.4-6.2 18.6-15 23.2C15.2 39.4 9 31.2 9 20.8V8.7L24 3.5Z"
        fill="currentColor"
      />
      <path
        d="M17.2 15.2h13.6v3.7l-8.7 9.4h8.7v3.8H17.2v-3.8l8.7-9.4h-8.7v-3.7Z"
        fill="var(--logo-cutout, #fff)"
      />
      <rect x="31.8" y="12.2" width="3.2" height="3.2" rx="0.7" fill="#7c6cf2" />
    </svg>
  );
}

export function AgentLogo({ className = 'agent-logo' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M24 5.5 37.5 10v10.8c0 9.3-5.5 16.7-13.5 20.9C16 37.5 10.5 30.1 10.5 20.8V10L24 5.5Z"
        fill="currentColor"
      />
      <path
        d="M17.8 16.4h12.4v3.4l-7.9 8.5h7.9v3.5H17.8v-3.5l7.9-8.5h-7.9v-3.4Z"
        fill="var(--logo-cutout, #fff)"
      />
      <circle cx="38.5" cy="9.5" r="3.4" fill="#7c6cf2" />
      <circle cx="38.5" cy="9.5" r="1.25" fill="#fff" />
    </svg>
  );
}
