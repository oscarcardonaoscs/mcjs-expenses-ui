import { useCallback, useEffect, useMemo, useState } from "react";
import {
  operationsApi as api,
  operationsCatalogApi as catalog,
} from "../../services/operationsService";
import EventModal from "./components/EventModal";
import TeamModal from "./components/TeamModal";
import ParticipantsModal from "./components/ParticipantsModal";
import DayCalendarGrid from "./components/DayCalendarGrid";
import {
  addDays,
  iso,
  monday,
  niceDate,
  shortTime,
  statusClass,
} from "./utils";
import TeamsManagement from "./components/TeamsManagement";
import "./operations.css";
const getError = (err) => (err instanceof Error ? err.message : String(err));
export default function OperationsPage() {
  const [week, setWeek] = useState(() => monday(iso(new Date())));
  const [day, setDay] = useState(() => iso(new Date()));
  const [calendar, setCalendar] = useState(null);
  const [people, setPeople] = useState([]);
  const [teams, setTeams] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [catalogError, setCatalogError] = useState("");
  const [locationsError, setLocationsError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [eventModal, setEventModal] = useState(null); // {event, day}
  const [teamModal, setTeamModal] = useState(null); // {team, fromEvent}
  const [participantsModal, setParticipantsModal] = useState(null); // {event, ids}
  const [statusFilter, setStatusFilter] = useState("All");
  const [teamFilter, setTeamFilter] = useState("All");
  const [section, setSection] = useState("planning");
  const [showWarnings, setShowWarnings] = useState(false);
  const [view, setView] = useState("calendar");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextCalendar, nextPeople, nextTeams] = await Promise.all([
        api.week(week),
        api.people(),
        api.permanentTeams(true),
      ]);
      setCalendar(nextCalendar);
      setPeople(nextPeople);
      setTeams(nextTeams);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  }, [week]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    catalog
      .clients()
      .then(setClients)
      .catch((err) => setCatalogError(getError(err)));
  }, []);
  const loadLocations = useCallback(async (clientId) => {
    setLocations([]);
    setLocationsError("");
    if (!clientId) return;
    try {
      setLocations(await catalog.locations(clientId));
    } catch (err) {
      setLocationsError(getError(err));
    }
  }, []);
  function openEvent(event = null, date = day, start = "") {
    setEventModal({ event, day: date, start });
    loadLocations(event?.client_id || null);
    setError("");
  }
  function closeEvent() {
    setEventModal(null);
  }
  function openTeam(team = null, fromEvent = false) {
    setTeamModal({ team, fromEvent });
    setError("");
  }
  function moveWeek(direction) {
    const next = addDays(week, direction * 7);
    setWeek(next);
    setDay(next);
  }
  function today() {
    const now = iso(new Date());
    setWeek(monday(now));
    setDay(now);
  }
  async function run(operation, success, after) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await operation();
      if (after) after(result);
      setNotice(success);
      await load();
      return result;
    } catch (err) {
      setError(getError(err));
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function saveTeam(payload) {
    if (!teamModal) return;
    const editing = teamModal.team;
    const fromEvent = teamModal.fromEvent;
    const result = await run(
      () =>
        editing
          ? api.renamePermanentTeam(editing.id, payload)
          : api.createPermanentTeam(payload),
      editing ? "Team details saved." : "Reusable team created.",
      (newTeam) => {
        setTeamModal(null);
        if (fromEvent && eventModal)
          setEventModal((prev) => ({ ...prev, suggestedTeamId: newTeam.id }));
      },
    );
    return result;
  }
  async function deactivateTeam(id, reason) {
    await run(
      () => api.deactivatePermanentTeam(id, reason),
      "Team deactivated. Future events should be reviewed.",
      () => setTeamModal(null),
    );
  }
  async function reactivateTeam(id) {
    return run(() => api.reactivatePermanentTeam(id), "Team reactivated.");
  }
  async function deleteEvent(event) {
    if (!event) return false;
    const result = await run(
      () => api.deleteEvent(event.id),
      "Draft or tentative event deleted.",
      closeEvent,
    );
    return result !== null;
  }
  async function saveEvent(payload, { syncMembers, selectedTeam }) {
    const original = eventModal?.event;
    const result = await run(
      async () => {
        const saved = original
          ? await api.updateEvent(original.id, payload)
          : await api.createEvent(payload);
        if (syncMembers && selectedTeam?.is_active && payload.team_id) {
          // Persist a snapshot of this team on the event. Do not change permanent membership.
          await api.updateEventAssignments(
            saved.id,
            selectedTeam.member_person_ids,
          );
        }
        return saved;
      },
      "Planned event saved. Payroll and legacy work events remain unchanged.",
      () => {
        closeEvent();
        setDay(payload.work_date);
        setWeek(monday(payload.work_date));
      },
    );
    return result;
  }
  async function openParticipants(event) {
    setError("");
    try {
      const saved = await api.eventAssignments(event.id);
      const team = teams.find((t) => t.id === event.team_id);
      setParticipantsModal({
        event,
        ids: saved.length
          ? saved.map((x) => x.person_id)
          : team?.member_person_ids || [],
      });
    } catch (err) {
      setError(getError(err));
    }
  }
  async function saveParticipants(ids) {
    if (!participantsModal) return;
    await run(
      () => api.updateEventAssignments(participantsModal.event.id, ids),
      "Participants updated for this event only.",
      () => setParticipantsModal(null),
    );
  }
  const days = calendar?.days || [];
  const selectedDay = days.find((d) => d.work_date === day) || {
    events: [],
    warnings: [],
  };
  const allEvents = days.flatMap((d) => d.events || []);
  const warnings = days.flatMap((d) => d.warnings || []);
  const teamsById = useMemo(
    () => Object.fromEntries(teams.map((t) => [t.id, t])),
    [teams],
  );
  const visibleEvents = selectedDay.events.filter(
    (e) =>
      (statusFilter === "All" || e.planning_status === statusFilter) &&
      (teamFilter === "All" ||
        (teamFilter === "Unassigned"
          ? !e.team_id
          : String(e.team_id) === teamFilter)),
  );
  const ordered = [...visibleEvents].sort((a, b) =>
    (a.scheduled_start || "99:99").localeCompare(b.scheduled_start || "99:99"),
  );
  const weekEnd = addDays(week, 6);
  const activeAssignments = allEvents.filter(
    (e) => e.planning_status !== "Cancelled" && e.team_id,
  ).length;
  const unassigned = allEvents.filter(
    (e) => e.planning_status !== "Cancelled" && !e.team_id,
  ).length;
  const fmtPeriod = `${niceDate(week, { month: "short", day: "numeric" })} – ${niceDate(weekEnd, { month: "short", day: "numeric", year: "numeric" })}`;
  return (
    <div className="operations-page">
      <div className="ops-page-heading d-flex justify-content-between align-items-center flex-wrap gap-2">
        <h1 className="h4 mb-0">
          {section === "teams" ? "Teams" : "Planning & Calendar"}
        </h1>
      </div>
      <nav
        className="ops-section-tabs d-flex gap-3 mb-3"
        aria-label="Operations sections"
      >
        <button
          type="button"
          className={`ops-section-tab ${section === "planning" ? "is-active" : ""}`}
          onClick={() => setSection("planning")}
        >
          Planning & Calendar
        </button>
        <button
          type="button"
          className={`ops-section-tab ${section === "teams" ? "is-active" : ""}`}
          onClick={() => setSection("teams")}
        >
          Teams
        </button>
      </nav>
      {error && (
        <div className="alert alert-danger d-flex justify-content-between align-items-start gap-3">
          <span>{error}</span>
          <button
            className="btn-close"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          />
        </div>
      )}
      {notice && (
        <div className="alert alert-success d-flex justify-content-between align-items-start gap-3">
          <span>{notice}</span>
          <button
            className="btn-close"
            aria-label="Dismiss message"
            onClick={() => setNotice("")}
          />
        </div>
      )}
      {section === "teams" ? (
        <TeamsManagement
          teams={teams}
          people={people}
          onEdit={(t) => openTeam(t)}
          onNew={() => openTeam()}
          onReactivate={reactivateTeam}
          busy={busy}
        />
      ) : (
        <>
          <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap mb-3">
            <div>
              <strong className="me-2">Week</strong>
              <span className="text-muted small">{fmtPeriod}</span>
            </div>
            <div className="d-flex gap-2 align-items-center">
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => moveWeek(-1)}
                aria-label="Previous week"
              >
                ←
              </button>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={today}
              >
                Today
              </button>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => moveWeek(1)}
                aria-label="Next week"
              >
                →
              </button>
            </div>
          </div>
          <div className="ops-daystrip mb-3">
            {Array.from({ length: 7 }, (_, i) => {
              const date = addDays(week, i);
              const row = days.find((d) => d.work_date === date);
              const count =
                row?.events?.filter((e) => e.planning_status !== "Cancelled")
                  .length || 0;
              return (
                <button
                  key={date}
                  type="button"
                  className={`ops-day ${day === date ? "is-selected" : ""}`}
                  onClick={() => setDay(date)}
                >
                  <span>{niceDate(date, { weekday: "short" })}</span>
                  <strong>{Number(date.slice(-2))}</strong>
                  <small>
                    {count} event{count === 1 ? "" : "s"}
                  </small>
                </button>
              );
            })}
          </div>
          {/* Day header: context and primary action */}
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
            <div>
              <h2 className="h6 fw-bold mb-1">{niceDate(day)}</h2>
              <div className="small text-muted">
                {ordered.length} services ·{" "}
                {loading
                  ? "Refreshing…"
                  : "Click an empty calendar slot to add an event"}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openEvent(null, day)}
            >
              + Add event
            </button>
          </div>

          {/* Day toolbar: view mode and filters */}
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div
              className="btn-group btn-group-sm"
              role="group"
              aria-label="Schedule display"
            >
              <button
                type="button"
                className={`btn ${view === "calendar" ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => setView("calendar")}
              >
                Calendar
              </button>
              <button
                type="button"
                className={`btn ${view === "list" ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => setView("list")}
              >
                List
              </button>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <select
                aria-label="Filter status"
                className="form-select form-select-sm"
                style={{ width: "auto", minWidth: 150 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All statuses</option>
                {["Draft", "Tentative", "Confirmed", "Cancelled"].map(
                  (status) => (
                    <option key={status}>{status}</option>
                  ),
                )}
              </select>
              <select
                aria-label="Filter team"
                className="form-select form-select-sm"
                style={{ width: "auto", minWidth: 150 }}
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
              >
                <option value="All">All teams</option>
                <option value="Unassigned">Unassigned</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.team_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {view === "calendar" ? (
            <DayCalendarGrid
              events={ordered}
              teams={teams}
              onEdit={(event) => openEvent(event, event.work_date)}
              onAdd={(start, teamId) => {
                openEvent(null, day, start);
                if (teamId)
                  setEventModal((prev) => ({
                    ...prev,
                    suggestedTeamId: teamId,
                  }));
              }}
            />
          ) : ordered.length ? (
            <div className="ops-agenda">
              {ordered.map((event) => {
                const team = teamsById[event.team_id];
                return (
                  <div className="ops-schedule-row" key={event.id}>
                    <div className="ops-time">
                      {shortTime(event.scheduled_start)}
                    </div>
                    <article
                      className={`ops-event ops-event-${statusClass(event.planning_status)}`}
                    >
                      <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap">
                        <div className="flex-grow-1">
                          <div className="ops-event-title">
                            {event.client_name ||
                              `Client #${event.client_id || "?"}`}{" "}
                            <span className="fw-normal text-muted small">
                              {event.service_type}
                            </span>
                          </div>
                          <div className="small text-muted mt-1">
                            {shortTime(event.scheduled_start)} –{" "}
                            {shortTime(event.scheduled_end)} ·{" "}
                            {event.location_name || "No location"} ·{" "}
                            {team?.team_name || "Unassigned"}
                          </div>
                          <div className="small text-muted mt-1">
                            {event.participants?.length || 0} participants
                          </div>
                        </div>
                        <span
                          className={`ops-status ops-status-${statusClass(event.planning_status)}`}
                        >
                          {event.planning_status}
                        </span>
                        <div className="d-flex gap-2">
                          <button
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => openParticipants(event)}
                          >
                            Participants
                          </button>
                          <button
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => openEvent(event, event.work_date)}
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ops-empty">
              No services matching the selected filters.{" "}
              <button
                className="btn btn-outline-primary btn-sm ms-2"
                onClick={() => openEvent(null, day)}
              >
                + Add event
              </button>
            </div>
          )}
          <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap mt-3 mb-3">
            <span className="text-muted small">
              Planning only · No payroll or work-time entries are generated.
            </span>
            <button
              className="btn btn-sm btn-link"
              onClick={() => setShowWarnings((x) => !x)}
            >
              {warnings.length} warnings {showWarnings ? "▲" : "▼"}
            </button>
          </div>
          {showWarnings && (
            <div className="ops-warning-list mb-3">
              {warnings.length ? (
                warnings.map((w, i) => (
                  <div className="ops-warning" key={`${w.code}-${i}`}>
                    <strong>{w.code}</strong>
                    <div>{w.description}</div>
                    <small>{niceDate(w.work_date)}</small>
                  </div>
                ))
              ) : (
                <p className="text-muted small mb-0">
                  No warnings for this week.
                </p>
              )}
            </div>
          )}
        </>
      )}
      {eventModal && (
        <EventModal
          key={`${eventModal.event?.id || "new"}-${eventModal.day}`}
          event={eventModal.event}
          day={eventModal.day}
          initialStart={eventModal.start}
          suggestedTeamId={eventModal.suggestedTeamId}
          people={people}
          teams={teams}
          clients={clients}
          locations={locations}
          clientCatalogError={catalogError}
          locationCatalogError={locationsError}
          onClientChange={loadLocations}
          onSave={saveEvent}
          onDelete={deleteEvent}
          onCreateTeam={() => openTeam(null, true)}
          onClose={closeEvent}
          busy={busy}
        />
      )}
      {teamModal && (
        <TeamModal
          team={teamModal.team}
          people={people}
          teams={teams}
          onSave={saveTeam}
          onDeactivate={deactivateTeam}
          onClose={() => setTeamModal(null)}
          busy={busy}
        />
      )}
      {participantsModal && (
        <ParticipantsModal
          key={participantsModal.event.id}
          event={participantsModal.event}
          people={people}
          initialIds={participantsModal.ids}
          onSave={saveParticipants}
          onClose={() => setParticipantsModal(null)}
          busy={busy}
        />
      )}
    </div>
  );
}
