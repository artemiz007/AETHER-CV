export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="aether-mark-gradient" x1="4" y1="28" x2="28" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7" stroke="rgba(255,255,255,0.14)" />
      <path d="M7.5 24.5 16 7l8.5 17.5" stroke="url(#aether-mark-gradient)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.3 19.2h9.4" stroke="#F3F6FA" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="7" r="2.1" fill="#38BDF8" />
    </svg>
  );
}
