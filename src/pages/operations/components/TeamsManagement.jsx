import { useMemo, useState } from "react";
import { fullName } from "../utils";

export default function TeamsManagement({ teams, people, onEdit, onNew, onReactivate, busy }) {
  const [showInactive, setShowInactive] = useState(true);
  const [query, setQuery] = useState("");
  const names = useMemo(() => Object.fromEntries(people.map(p => [p.id, fullName(p)])), [people]);
  const visible = teams.filter(team => (showInactive || team.is_active) &&
    `${team.team_name} ${team.member_person_ids.map(id => names[id] || "").join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  return <section className="ops-team-management">
    <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap mb-3">
      <div><h2 className="h6 mb-1">Reusable teams</h2><div className="text-muted small">Combinations are permanent. Change members by creating a new team.</div></div>
      <div className="d-flex gap-2 align-items-center"><input aria-label="Search teams" className="form-control form-control-sm" placeholder="Search team or member" value={query} onChange={e => setQuery(e.target.value)} /><button className="btn btn-outline-secondary btn-sm text-nowrap" onClick={() => setShowInactive(x => !x)}>{showInactive ? "Active only" : "Show inactive"}</button><button className="btn btn-primary btn-sm text-nowrap" onClick={onNew}>+ New team</button></div>
    </div>
    <div className="row g-3">{visible.map(team => <div key={team.id} className="col-12 col-lg-6"><article className="ops-team-card"><div className="d-flex justify-content-between align-items-center gap-2"><h3 className="h6 mb-0">{team.team_name}</h3><span className={`badge ${team.is_active ? "text-bg-success" : "text-bg-secondary"}`}>{team.is_active ? "Active" : "Inactive"}</span></div><div className="small text-muted mt-2">Leader: {names[team.leader_person_id] || "Unknown"}</div><div className="small mt-2">{team.member_person_ids.map(id => names[id] || `Person #${id}`).join(" · ")}</div>{!team.is_active && team.inactive_reason && <div className="text-muted small mt-2">Reason: {team.inactive_reason}</div>}<div className="d-flex justify-content-end gap-2 mt-3"><button className="btn btn-outline-secondary btn-sm" onClick={() => onEdit(team)}>Details {team.is_active ? "/ Edit" : ""}</button>{!team.is_active && <button className="btn btn-outline-primary btn-sm" disabled={busy} onClick={() => { if(window.confirm(`Reactivate ${team.team_name}? All its members must be active.`)) onReactivate(team.id); }}>Reactivate</button>}</div></article></div>)}{!visible.length && <p className="text-muted">No teams match the current filters.</p>}</div>
  </section>;
}
