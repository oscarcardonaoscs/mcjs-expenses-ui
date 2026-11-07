import { useEffect, useMemo, useState } from "react";
import ModalShell from "./ModalShell";
import ClientAutocomplete from "./ClientAutocomplete";
import TimeSelect15min from "./TimeSelect15min";
import { blankEvent, EVENT_STATES, fullName, SERVICE_TYPES } from "../utils";

const plusHour = (time) => {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  const next = h * 60 + m + 60;
  return next >= 1440 ? "23:45" : `${String(Math.floor(next / 60)).padStart(2, "0")}:${String(next % 60).padStart(2, "0")}`;
};
const initial = (event, day, initialStart = "") => event ? {
  work_date: event.work_date,
  planning_status: event.planning_status || "Draft",
  client_id: event.client_id ?? "",
  location_id: event.location_id ?? "",
  scheduled_start: (event.scheduled_start || "").slice(0,5),
  scheduled_end: (event.scheduled_end || "").slice(0,5),
  team_id: event.team_id ?? "",
  service_type: event.service_type || "Regular",
  estimated_amount: event.estimated_amount ?? "",
  notes: event.notes || "",
} : { ...blankEvent(day), scheduled_start: initialStart, scheduled_end: plusHour(initialStart) };

export default function EventModal({ event, day, initialStart, suggestedTeamId, people, teams, clients, locations, clientCatalogError, locationCatalogError, onClientChange, onSave, onDelete, onCreateTeam, onClose, busy }) {
  const [form, setForm] = useState(() => initial(event, day, initialStart));
  const [error, setError] = useState("");
  const [showConfirmCancel, setShowConfirmCancel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const activeTeams = useMemo(() => teams.filter((t) => t.is_active), [teams]);
  const teamMap = useMemo(() => Object.fromEntries(teams.map((t) => [t.id, t])), [teams]);
  const peopleMap = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);
  const selectedTeam = teamMap[Number(form.team_id)];
  useEffect(() => { setForm(initial(event, day, initialStart)); setError(""); }, [event, day]);
  useEffect(() => { if (locations.filter((l) => l.is_active !== false).length === 1 && form.client_id && !form.location_id) { setForm((prev) => ({ ...prev, location_id: String(locations.find((l) => l.is_active !== false).id) })); } }, [locations, form.client_id, form.location_id]);
  useEffect(() => { if (suggestedTeamId) { setForm((prev) => ({...prev, team_id: String(suggestedTeamId)})); } }, [suggestedTeamId]);
  function update(key, value) { setForm((prev) => ({ ...prev, [key]: value, ...(key === "client_id" ? { location_id: "" } : {}) })); if (key === "client_id") onClientChange(value); }
  function submit(e) {
    e.preventDefault(); setError("");
    if (!form.client_id) return setError("Please select a client.");
    if (!form.location_id) return setError("Please select a location.");
    if (form.scheduled_start && form.scheduled_end && form.scheduled_end <= form.scheduled_start) return setError("End time must be later than start time.");
    if (form.team_id && !selectedTeam?.is_active) return setError("Select an active team.");
    // Automatically copy members for a new event or when its team changes.
    // Existing individual overrides are preserved if the team stays the same.
    const syncMembers = Boolean(form.team_id) && (
      !event || Number(form.team_id) !== Number(event.team_id || 0)
    );
    onSave({
      client_id: form.client_id ? Number(form.client_id) : null,
      location_id: form.location_id ? Number(form.location_id) : null,
      work_date: form.work_date,
      scheduled_start: form.scheduled_start || null,
      scheduled_end: form.scheduled_end || null,
      team_id: form.team_id ? Number(form.team_id) : null,
      daily_team_id: null,
      service_type: form.service_type || null,
      estimated_amount: form.estimated_amount === "" ? null : form.estimated_amount,
      planning_status: form.planning_status,
      notes: form.notes || null,
    }, { syncMembers, selectedTeam });
  }
  const locked = event && event.execution_status !== "Not Started";
  return <ModalShell large title={event ? `Edit planned event #${event.id}` : "Add planned event"} subtitle={`Planning only · ${event ? "Update this service" : "Create a future or tentative service"}`} onClose={onClose}>
    <form onSubmit={submit}>
      <div className="ops-dialog-body">
        {locked && <div className="alert alert-warning small py-2">Execution has already begun. This event cannot be rescheduled.</div>}
        {error && <div className="alert alert-warning small py-2">{error}</div>}
        <div className="row g-3">
          <div className="col-sm-6"><label className="form-label">Service date</label><input type="date" className="form-control" required value={form.work_date} disabled={locked} onChange={(e)=>update("work_date",e.target.value)} /></div>
          <div className="col-sm-6"><label className="form-label">Status</label><select className="form-select" value={form.planning_status} disabled={locked} onChange={(e)=>update("planning_status",e.target.value)}>{EVENT_STATES.map((s)=><option key={s}>{s}</option>)}</select></div>
          <div className="col-sm-6"><label className="form-label">Client</label>
            {clients.length ? <ClientAutocomplete clients={clients} value={form.client_id} disabled={locked} onChange={(id) => update("client_id", id)} /> :
              <input className="form-control" type="number" min="1" placeholder="Client ID" value={form.client_id} disabled={locked} onChange={(e) => update("client_id", e.target.value)} />}
            {!clients.length && clientCatalogError && <div className="form-text">Client catalog unavailable; ID fallback enabled.</div>}
          </div>
          <div className="col-sm-6"><label className="form-label">Location</label>
            {locations.length ? <select className="form-select" value={form.location_id} disabled={locked} onChange={(e) => update("location_id", e.target.value)}>
              <option value="">Select location</option>
              {locations.filter((l) => l.is_active !== false).map((l) => <option key={l.id} value={l.id}>{l.location_name || l.street_line1 || `Location #${l.id}`}{l.street_line1 ? ` · ${l.street_line1}` : ""}</option>)}
              {form.location_id && !locations.some((l) => String(l.id) === String(form.location_id)) && <option value={form.location_id}>Location #{form.location_id} (saved)</option>}
            </select> : <input className="form-control" type="number" min="1" placeholder="Location ID" value={form.location_id} disabled={locked} onChange={(e) => update("location_id", e.target.value)} />}
            {!locations.length && locationCatalogError && <div className="form-text">Location catalog unavailable; ID fallback enabled.</div>}
          </div>
          <div className="col-sm-6"><label className="form-label">Start time</label><TimeSelect15min ariaLabel="Start time" value={form.scheduled_start} disabled={locked} onChange={(v) => update("scheduled_start", v)} /></div>
          <div className="col-sm-6"><label className="form-label">End time</label><TimeSelect15min ariaLabel="End time" value={form.scheduled_end} disabled={locked} onChange={(v) => update("scheduled_end", v)} /></div>
        </div>
        <div className="ops-form-section">
          <h3 className="h6 fw-bold">Assignment & service</h3>
          <label className="form-label">Reusable team</label>
          <div className="d-flex gap-2"><select className="form-select" value={form.team_id} disabled={locked} onChange={(e)=>update("team_id",e.target.value)}><option value="">Unassigned</option>{activeTeams.map((t)=><option key={t.id} value={t.id}>{t.team_name} · {t.member_person_ids.length} members</option>)}{selectedTeam && !selectedTeam.is_active && <option value={selectedTeam.id}>{selectedTeam.team_name} (inactive — reassign)</option>}</select><button type="button" disabled={locked} className="btn btn-outline-primary text-nowrap" onClick={onCreateTeam}>+ Team</button></div>
          {selectedTeam && <div className="ops-team-preview mt-2"><strong>{selectedTeam.team_name}</strong> · {selectedTeam.member_person_ids.map((id)=>fullName(peopleMap[id])).join(" · ")}{!selectedTeam.is_active && <span className="text-danger ms-2">Inactive</span>}</div>}
          <p className="form-text mt-2 mb-3">Team members are assigned automatically when creating an event or changing its team. Individual changes can be made through Participants after saving.</p>
          <div className="row g-3"><div className="col-sm-6"><label className="form-label">Service</label><select className="form-select" value={form.service_type} disabled={locked} onChange={(e)=>update("service_type",e.target.value)}>{SERVICE_TYPES.map((s)=><option key={s}>{s}</option>)}</select></div><div className="col-sm-6"><label className="form-label">Price ($)</label><input className="form-control" type="number" min="0" step="0.01" value={form.estimated_amount} disabled={locked} onChange={(e)=>update("estimated_amount",e.target.value)} /></div><div className="col-12"><label className="form-label">Notes</label><textarea className="form-control" rows={3} value={form.notes} disabled={locked} onChange={(e)=>update("notes",e.target.value)} placeholder="Access instructions, cleaning details, or scheduling notes" /></div></div>
        </div>
      </div>
      {confirmDelete && <div className="ops-delete-confirm mx-4 mb-2" role="alertdialog" aria-label="Confirm deletion"><strong>Delete this planned event permanently?</strong><div className="small mt-1">This cannot be undone. Only Draft and Tentative events that have not started can be deleted.</div><div className="d-flex gap-2 mt-2"><button type="button" className="btn btn-sm btn-outline-secondary" onClick={()=>setConfirmDelete(false)}>Keep event</button><button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={()=>onDelete(event)}>Yes, delete event</button></div></div>}
      <footer className="ops-dialog-footer justify-content-between"><div className="d-flex gap-3 align-items-center flex-wrap">{event && !locked && ["Draft", "Tentative"].includes(event.planning_status) && <button type="button" className="btn btn-link text-danger p-0" onClick={()=>setConfirmDelete(x=>!x)}>Delete event</button>}{event?.planning_status === "Confirmed" && !locked && <button type="button" className="btn btn-link text-danger p-0" onClick={()=>setShowConfirmCancel(true)}>Cancel event</button>}{showConfirmCancel && <div className="ops-inline-note mt-2 small">Cancel this confirmed service? <button type="button" className="btn btn-sm btn-outline-danger ms-1" onClick={()=>{setShowConfirmCancel(false);setForm((x)=>({...x,planning_status:"Cancelled"}));}}>Set Cancelled</button></div>}</div><div className="d-flex gap-2"><button type="button" className="btn btn-outline-secondary" onClick={onClose}>Close</button><button type="submit" className="btn btn-primary" disabled={busy || locked}>{busy ? "Saving…" : "Save event"}</button></div></footer>
    </form>
  </ModalShell>;
}
