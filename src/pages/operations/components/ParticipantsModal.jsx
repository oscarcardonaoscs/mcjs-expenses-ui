import { useState } from "react";
import ModalShell from "./ModalShell";
import { fullName } from "../utils";
export default function ParticipantsModal({ event, people, initialIds, onSave, onClose, busy }) {
  const [ids, setIds] = useState(initialIds);
  function toggle(id) { setIds((old)=>old.includes(id)?old.filter((x)=>x!==id):[...old,id]); }
  return <ModalShell title="Event participants" subtitle={`Event #${event.id} · Individual assignment overrides`} onClose={onClose}>
    <div className="ops-dialog-body"><p className="small text-muted">Select who will actually work at this house. Adding a person here does not alter the reusable team.</p><div className="ops-checklist">{people.filter(p=>p.is_active).map((p)=><label key={p.id} className="ops-person-check"><input className="form-check-input" type="checkbox" checked={ids.includes(p.id)} onChange={()=>toggle(p.id)} /><span className="ops-avatar">{fullName(p).slice(0,2).toUpperCase()}</span><span>{fullName(p)} <small className="text-muted">({p.person_type})</small></span></label>)}</div></div>
    <footer className="ops-dialog-footer"><button type="button" className="btn btn-outline-secondary" onClick={onClose}>Close</button><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>onSave(ids)}>{busy?"Saving…":"Save participants"}</button></footer>
  </ModalShell>;
}
