import { useMemo } from "react";
import { shortTime } from "../utils";

const OPTIONS = Array.from({ length: 96 }, (_, index) => {
  const hour = String(Math.floor(index / 4)).padStart(2, "0");
  const minute = String((index % 4) * 15).padStart(2, "0");
  const value = `${hour}:${minute}`;
  return { value, label: shortTime(value) };
});

export default function TimeSelect15min({ value, onChange, disabled, ariaLabel }) {
  const options = useMemo(() => {
    if (!value || OPTIONS.some((option) => option.value === value)) return OPTIONS;
    // Existing appointments may use non-quarter-hour times: preserve them until edited.
    return [...OPTIONS, { value, label: `${shortTime(value)} (existing)` }].sort((a, b) => a.value.localeCompare(b.value));
  }, [value]);
  return <select className="form-select" aria-label={ariaLabel} value={value || ""} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
    <option value="">Choose time</option>
    {options.map((o) => <option value={o.value} key={o.value}>{o.label}</option>)}
  </select>;
}
