import { useEffect } from "react";

export default function ModalShell({ title, subtitle, children, onClose, large = false }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="ops-overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className={`ops-dialog ${large ? "ops-dialog-lg" : ""}`} role="dialog" aria-modal="true" aria-labelledby="ops-dialog-title">
        <header className="ops-dialog-header">
          <div><h2 id="ops-dialog-title" className="h5 fw-bold mb-1">{title}</h2>{subtitle && <div className="small text-muted">{subtitle}</div>}</div>
          <button type="button" aria-label="Close" className="btn-close" onClick={onClose} />
        </header>
        {children}
      </section>
    </div>
  );
}
