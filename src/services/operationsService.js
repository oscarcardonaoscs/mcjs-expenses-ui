import API_BASE_URL from "./api";

const ROOT = `${API_BASE_URL}/operations`;

async function request(path, { method = "GET", body } = {}) {
  const response = await fetch(`${ROOT}${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data?.detail;
    throw new Error(typeof detail === "string" ? detail :
      Array.isArray(detail) ? detail.map((x) => `${(x.loc || []).join(".")}: ${x.msg}`).join("; ") :
      `Request failed (${response.status})`);
  }
  return data;
}
const qs = (params) => new URLSearchParams(params).toString();
export const operationsApi = {
  people: () => request("/people"),
  permanentTeams: (includeInactive = false) => request(`/permanent-teams?${qs({ include_inactive: includeInactive })}`),
  createPermanentTeam: (body) => request("/permanent-teams", { method: "POST", body }),
  renamePermanentTeam: (id, body) => request(`/permanent-teams/${id}`, { method: "PATCH", body }),
  deactivatePermanentTeam: (id, reason) => request(`/permanent-teams/${id}/deactivate`, { method: "POST", body: { reason } }),
  week: (date) => request(`/calendar/week?${qs({ week_start: date })}`),
  day: (date) => request(`/calendar/day?${qs({ work_date: date })}`),
  reactivatePermanentTeam: (id) => request(`/permanent-teams/${id}/reactivate`, { method: "POST" }),
  deleteEvent: (id) => request(`/planned-events/${id}`, { method: "DELETE" }),
  createEvent: (body) => request("/planned-events", { method: "POST", body }),
  updateEvent: (id, body) => request(`/planned-events/${id}`, { method: "PUT", body }),
  eventAssignments: (id) => request(`/planned-events/${id}/assignments`),
  updateEventAssignments: (id, personIds) => request(`/planned-events/${id}/assignments`, { method: "PUT", body: { person_ids: personIds } }),
};

async function catalogRequest(path) {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) throw new Error(`Catalog unavailable (${response.status})`);
  return response.json();
}
const items = (payload) => Array.isArray(payload) ? payload : payload?.items || [];
export const operationsCatalogApi = {
  clients: async () => items(await catalogRequest("/clients/?limit=500")),
  locations: async (clientId) => items(await catalogRequest(`/clients/${clientId}/locations/?limit=500`)),
};
