// هوية Zeox: حرف Z هندسي داخل درع، مع بكسل صغير يربطه بالحماية والبكسل.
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
