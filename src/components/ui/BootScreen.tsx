import { BrandMark } from "./BrandMark";

export function BootScreen() {
  return (
    <div className="boot" role="status" aria-live="polite" aria-busy="true">
      <div className="boot-brand">
        <BrandMark size={40} />
        <span className="boot-wordmark">AETHER // CV</span>
      </div>
      <p className="boot-sub">Restoring your local workspace</p>
      <div className="boot-bar" aria-hidden="true">
        <span className="boot-bar-fill" />
      </div>
    </div>
  );
}
