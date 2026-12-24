/**
 * Aether brand footer shared by the on-screen preview sheet (ResumeSheet) and
 * the printed CV (@page bottom-right margin box in PrintResume). One SVG source
 * keeps the mark identical in the preview and the output.
 */
export const BRAND_FOOT_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 32 32" fill="none">' +
  '<defs><linearGradient id="g" x1="4" y1="28" x2="28" y2="4" gradientUnits="userSpaceOnUse">' +
  '<stop stop-color="#6366F1"/><stop offset="1" stop-color="#38BDF8"/></linearGradient></defs>' +
  '<path d="M7.5 24.5 16 7l8.5 17.5" stroke="url(#g)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M11.3 19.2h9.4" stroke="#6366F1" stroke-width="2" stroke-linecap="round"/>' +
  '<circle cx="16" cy="7" r="2.1" fill="#38BDF8"/>' +
  "</svg>";

export function BrandFoot() {
  return (
    <div className="rv-brand-foot" aria-hidden="true">
      <svg className="rv-brand-mark" width={12} height={12} viewBox="0 0 32 32" fill="none">
        <defs>
          <linearGradient id="rv-brand-grad" x1="4" y1="28" x2="28" y2="4" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6366F1" />
            <stop offset="1" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <path
          d="M7.5 24.5 16 7l8.5 17.5"
          stroke="url(#rv-brand-grad)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M11.3 19.2h9.4" stroke="#6366F1" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="7" r="2.1" fill="#38BDF8" />
      </svg>
      <span>AETHER // CV</span>
    </div>
  );
}
