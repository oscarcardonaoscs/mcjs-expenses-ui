import { useEffect, useMemo, useRef, useState } from "react";

// Search by any part of the name, email, or phone; selection always writes a client ID.
export default function ClientAutocomplete({ clients, value, disabled, onChange }) {
  const root = useRef(null);
  const selected = clients.find((c) => String(c.id) === String(value));
  const [query, setQuery] = useState(selected?.name || "");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);

  useEffect(() => { setQuery(selected?.name || (value ? `Client #${value}` : "")); }, [value, selected?.name]);
  useEffect(() => {
    const close = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const matches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return clients.slice(0, 30);
    return clients.filter((c) => [c.name, c.email, c.phone].some((x) => String(x || "").toLocaleLowerCase().includes(term))).slice(0, 40);
  }, [clients, query]);
  const choose = (c) => { onChange(String(c.id)); setQuery(c.name); setOpen(false); };

  return <div className="ops-client-search" ref={root}>
    <input type="text" className="form-control" role="combobox" aria-expanded={open} aria-autocomplete="list" aria-controls="ops-client-results"
      placeholder="Search by first name, last name, phone or email"
      disabled={disabled} value={query}
      onFocus={() => { setOpen(true); setHighlight(0); }}
      onChange={(e) => { setQuery(e.target.value); setOpen(true); setHighlight(0); if (value) onChange(""); }}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHighlight((i) => Math.min(matches.length - 1, i + 1)); }
        if (e.key === "ArrowUp") { e.preventDefault(); setHighlight((i) => Math.max(0, i - 1)); }
        if (e.key === "Enter" && open && matches.length) { e.preventDefault(); choose(matches[highlight] || matches[0]); }
        if (e.key === "Escape") { e.stopPropagation(); setOpen(false); }
      }} />
    {open && !disabled && <div className="ops-client-options" id="ops-client-results" role="listbox">
      {matches.length ? matches.map((c, i) => <button type="button" role="option" aria-selected={i === highlight}
        className={`ops-client-option ${i === highlight ? "is-highlighted" : ""}`} key={c.id}
        onMouseDown={(e) => e.preventDefault()} onClick={() => choose(c)}>
        <strong>{c.name}</strong><small>{[c.phone, c.email].filter(Boolean).join(" · ")}</small>
      </button>) : <div className="p-3 text-muted small">No matching clients.</div>}
    </div>}
  </div>;
}
