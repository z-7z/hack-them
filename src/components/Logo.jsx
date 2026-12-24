// هوية Zeox: جناح هندسي حاد بثلاث شفرات تلتقي في نقطة واحدة،
// مرسوم من لوغو المستخدم بخلفية شفافة ولون يتبع الثيم (currentColor):
// أسود في الضوئي وأبيض في الداكن عبر color في CSS.
export function ZeoxLogo({ className = 'zeox-logo' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 42"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2 3.5 19.5 11l2 2.2L54 23l8 9-13-5.2L13.5 18.5 2 3.5Z" />
      <path d="M7.5 21.5 24 25l2.2 1.6 23.3 1.2L21.5 34.5 7.5 21.5Z" />
      <path d="M15.5 37 28 33.2l2.2 1.4 19.8-6.3L36.5 39.5 15.5 37Z" />
    </svg>
  );
}
