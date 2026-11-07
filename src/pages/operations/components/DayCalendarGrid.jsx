import { useMemo } from "react";
import { shortTime, statusClass } from "../utils";

const PX_PER_MINUTE = 1.2;
const mins = (s) => {
  if (!s) return null;
  const parts = s.split(":");
  const h = Number(parts[0]); const m = Number(parts[1]);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

// Within each team, overlapping intervals get side-by-side lanes.
function positionEvents(events) {
  const intervals = events.map((event) => ({ event, start: mins(event.scheduled_start), end: mins(event.scheduled_end) }))
    .filter((x) => x.start != null && x.end != null && x.end > x.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const groups = [];
  for (const event of intervals) {
    const previous = groups[groups.length - 1];
    if (previous && event.start < previous.end) { previous.events.push(event); previous.end = Math.max(previous.end, event.end); }
    else groups.push({ end: event.end, events: [event] });
  }
  const positioned = [];
  groups.forEach((group) => {
    const lanes = [];
    const assigned = group.events.map((item) => {
      let lane = lanes.findIndex((end) => end <= item.start);
      if (lane < 0) { lane = lanes.length; lanes.push(item.end); } else lanes[lane] = item.end;
      return { ...item, lane };
    });
    assigned.forEach((item) => positioned.push({ ...item, laneCount: lanes.length }));
  });
  return positioned;
}

export default function DayCalendarGrid({ events, teams, onEdit, onAdd }) {
  const columns = useMemo(() => {
    const ids = Array.from(new Set(events.map((event) => event.team_id || "unassigned")));
    if (!ids.length) ids.push("unassigned");
    return ids.map((id) => ({
      id, team: teams.find((t) => String(t.id) === String(id)),
      events: events.filter((event) => (event.team_id || "unassigned") === id),
    }));
  }, [events, teams]);
  const times = events.flatMap((event) => [mins(event.scheduled_start), mins(event.scheduled_end)]).filter((x) => x != null);
  const START = Math.min(6 * 60, ...times.map((t) => Math.floor(t / 60) * 60));
  const END = Math.max(20 * 60, ...times.map((t) => Math.ceil(t / 60) * 60));
  const HEIGHT = (END - START) * PX_PER_MINUTE;
  const rows = Array.from({ length: (END - START) / 60 + 1 }, (_, i) => START + i * 60);


  const columnsStyle = { gridTemplateColumns: `70px repeat(${columns.length}, minmax(190px, 1fr))`, minWidth: `${70 + columns.length * 190}px` };
  return <div className="ops-calendar-scroll" aria-label="Daily calendar grouped by reusable team">
    <div className="ops-calendar-columns" style={columnsStyle}>
      <div className="ops-calendar-corner">Local time</div>
      {columns.map((col) => <div className="ops-calendar-team-header" key={col.id}>
        <strong>{col.team?.team_name || (col.id === "unassigned" ? "Unassigned" : `Team #${col.id}`)}</strong>
        <span>{col.events.length} service{col.events.length === 1 ? "" : "s"}</span>
      </div>)}
      <div className="ops-calendar-axis" style={{ height: HEIGHT }}>
        {rows.map((time) => <div className="ops-calendar-axis-hour" key={time} style={{ top: (time - START) * PX_PER_MINUTE - 8 }}>{shortTime(`${String(Math.floor(time / 60)).padStart(2, "0")}:00`)}</div>)}
      </div>
      {columns.map((col) => <div className="ops-calendar-lane ops-calendar-clickable" style={{ height: HEIGHT }} key={col.id}
        title="Click an empty slot to add an event"
        onClick={(e) => {
          if (e.target.closest(".ops-calendar-event, .ops-calendar-unscheduled")) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const rawMinutes = START + (e.clientY - rect.top) / PX_PER_MINUTE;
          const rounded = Math.min(23 * 60 + 45, Math.max(0, Math.round(rawMinutes / 15) * 15));
          const start = `${String(Math.floor(rounded / 60)).padStart(2, "0")}:${String(rounded % 60).padStart(2, "0")}`;
          onAdd(start, col.id === "unassigned" ? null : Number(col.id));
        }}>
        {rows.map((time) => <div key={time} className="ops-calendar-hourline" style={{ top: (time - START) * PX_PER_MINUTE }} />)}
        {Array.from({ length: (END - START) / 30 }).map((_, index) => <div key={index} className="ops-calendar-halfline" style={{ top: index * 30 * PX_PER_MINUTE }} />)}
        {positionEvents(col.events).map(({ event, start, end, lane, laneCount }) => {
          const top = (clamp(start, START, END) - START) * PX_PER_MINUTE;
          const height = Math.max(18, (clamp(end, START, END) - clamp(start, START, END)) * PX_PER_MINUTE);
          if (start >= END || end <= START) return null;
          return <button type="button" title="Edit event" onClick={(e) => {e.stopPropagation(); onEdit(event);}} key={event.id}
            className={`ops-calendar-event ops-event-${statusClass(event.planning_status)}`}
            style={{ top, height, left: `calc(${lane * 100 / laneCount}% + 3px)`, width: `calc(${100 / laneCount}% - 6px)` }}>
            <strong>{event.client_name || `Client #${event.client_id || "?"}`}</strong>
            <span>{shortTime(event.scheduled_start)} – {shortTime(event.scheduled_end)}</span>
            <span>{event.service_type || "Service"} · {event.planning_status}</span>
            {height >= 82 && <span>{event.location_name || "No location"}</span>}
            {height >= 110 && <span className="ops-calendar-participants">{event.participants?.length || 0} participants</span>}
          </button>;
        })}
        {col.events.filter((event) => mins(event.scheduled_start) == null || mins(event.scheduled_end) == null).map((event, i) =>
          <button type="button" className="ops-calendar-unscheduled" style={{ top: 8 + i * 44 }} key={event.id} onClick={(e) => {e.stopPropagation(); onEdit(event);}}>
            Unscheduled · {event.client_name || `Client #${event.client_id || "?"}`}
          </button>)}
      </div>)}
    </div>
  </div>;
}
