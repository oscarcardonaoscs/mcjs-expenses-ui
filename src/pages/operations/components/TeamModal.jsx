import { useEffect, useMemo, useState } from "react";
import ModalShell from "./ModalShell";
import { fullName } from "../utils";

export default function TeamModal({ team, people, teams, onSave, onDeactivate, onClose, busy }) {
  const editing = !!team;
  const [name, setName] = useState(team?.team_name || "");
  const [leader, setLeader] = useState(team ? String(team.leader_person_id) : "");
  const [members, setMembers] = useState(team?.member_person_ids || []);
  const [notes, setNotes] = useState(team?.notes || "");
  const [localError, setLocalError] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  useEffect(() => { setName(team?.team_name || ""); setLeader(team ? String(team.leader_person_id) : ""); setMembers(team?.member_person_ids || []); setNotes(team?.notes || ""); setLocalError(""); }, [team]);
  const activePeople = useMemo(() => people.filter((p) => p.is_active), [people]);
  const byId = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);
  const selectedKey = [...members].sort((a,b)=>a-b).join(",");
  const duplicate = !editing && teams.find((x) => x.is_active && [...x.member_person_ids].sort((a,b)=>a-b).join(",") === selectedKey && selectedKey);
  function toggle(id) {
    setMembers((previous) => previous.includes(id) ? previous.filter((p) => p !== id) : [...previous, id]);
    if (String(id) === leader) setLeader("");
  }
  function setLeaderAndMember(value) { setLeader(value); if (value) setMembers((prev) => Array.from(new Set([...prev, Number(value)]))); }
  function submit(e) {
    e.preventDefault(); setLocalError("");
    if (editing) return onSave({ team_name: name.trim(), notes: notes || null });
    if (!name.trim() || !leader || !members.length) return setLocalError("Choose a name, a leader, and at least one member.");
    if (duplicate) return setLocalError(`This combination already exists as ${duplicate.team_name}. Select the existing team instead.`);
    return onSave({ team_name: name.trim(), leader_person_id: Number(leader), member_person_ids: members, notes: notes || null });
  }
  return <ModalShell title={editing ? `Manage ${team.team_name}` : "Create reusable team"} subtitle={editing ? "Team composition is permanent. Create a new team for different members." : "Create once, then assign to services on any date."} onClose={onClose}>
    <form onSubmit={submit}>
      <div className="ops-dialog-body">
        {localError && <div className="alert alert-warning py-2 small">{localError}</div>}
        <div className="row g-3">
          <div className={editing ? "col-12" : "col-sm-6"}><label className="form-label">Team name</label><input required maxLength={100} className="form-control" value={name} onChange={(e)=>setName(e.target.value)} /></div>
          {!editing && <div className="col-sm-6"><label className="form-label">Leader</label><select required className="form-select" value={leader} onChange={(e)=>setLeaderAndMember(e.target.value)}><option value="">Select leader</option>{activePeople.map((p)=><option key={p.id} value={p.id}>{fullName(p)} ({p.person_type})</option>)}</select></div>}
          {editing && <div className="col-12"><div className="ops-inline-note">Leader: <strong>{fullName(byId[team.leader_person_id])}</strong><div className="mt-1">Members: {team.member_person_ids.map((id)=>fullName(byId[id])).join(" · ")}</div></div></div>}
          {!editing && <div className="col-12"><div className="d-flex justify-content-between mb-2"><label className="form-label mb-0">Available people</label><span className="text-muted small">{members.length} selected</span></div><div className="ops-checklist">{activePeople.map((p)=><label key={p.id} className="ops-person-check"><input type="checkbox" className="form-check-input" checked={members.includes(p.id)} onChange={()=>toggle(p.id)} /><span className="ops-avatar">{fullName(p).slice(0,2).toUpperCase()}</span><span><strong>{fullName(p)}</strong><small className="d-block text-muted">{p.person_type}{Number(leader)===p.id ? " · Leader" : ""}</small></span></label>)}</div>{duplicate && <p className="small text-warning mt-2 mb-0">Combination already saved: {duplicate.team_name}</p>}</div>}
          <div className="col-12"><label className="form-label">Notes (optional)</label><textarea className="form-control" rows={2} value={notes} onChange={(e)=>setNotes(e.target.value)} /></div>
        </div>
        {editing && team.is_active && <div className="mt-3"><button className="btn btn-link text-danger p-0 small" type="button" onClick={()=>setShowInactive((x)=>!x)}>Deactivate team</button>{showInactive && <div className="ops-inline-note mt-2"><p className="small mb-2">The team will no longer be assignable. Historical events remain unchanged.</p><button type="button" className="btn btn-outline-danger btn-sm" disabled={busy} onClick={()=>{const reason=window.prompt("Reason for deactivation:");if(reason?.trim())onDeactivate(team.id,reason.trim());}}>Confirm deactivation</button></div>}</div>}
      </div>
      <footer className="ops-dialog-footer"><button type="button" className="btn btn-outline-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={busy || !!duplicate || (editing && !team.is_active)}>{busy ? "Saving…" : editing ? "Save changes" : "Save team"}</button></footer>
    </form>
  </ModalShell>;
}
