import API_BASE_URL from "./api";

const HELPER_TIME_ENTRIES_URL = `${API_BASE_URL}/helper-time-entries`;
const HELPER_WORK_EVENTS_URL = `${API_BASE_URL}/helper-work-events`;

async function handleResponse(response) {
  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail;

    const message =
      typeof detail === "string"
        ? detail
        : data?.message || `Request failed with status ${response.status}`;

    throw new Error(message);
  }

  return data;
}

// ---------------------------------------------------------
// TIME ENTRIES LIST
// ---------------------------------------------------------

export async function getHelperTimeEntries(filters = {}, { signal, allPages = false } = {}) {
  const params = new URLSearchParams();
  for (const key of ["date_from", "date_to", "helper_id", "payroll_status"]) {
    if (filters[key] !== undefined && filters[key] !== null && filters[key] !== "") {
      params.set(key, String(filters[key]));
    }
  }

  const limit = 500;
  const entries = [];
  let skip = 0;
  do {
    if (allPages) {
      params.set("skip", String(skip));
      params.set("limit", String(limit));
    }
    const query = params.toString();
    const response = await fetch(`${HELPER_TIME_ENTRIES_URL}/${query ? `?${query}` : ""}`, {
      method: "GET",
      signal,
    });
    const page = await handleResponse(response);
    if (!allPages) return page;
    if (!Array.isArray(page)) throw new Error("Invalid time entries response.");
    entries.push(...page);
    if (page.length < limit) return entries;
    skip += page.length;
  } while (allPages);
  return entries;
}

// ---------------------------------------------------------
// WORK EVENTS
// ---------------------------------------------------------

export async function createHelperTimeEntry(payload) {
  const response = await fetch(`${HELPER_WORK_EVENTS_URL}/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return handleResponse(response);
}

export async function getHelperWorkEvent(id) {
  const response = await fetch(`${HELPER_WORK_EVENTS_URL}/${id}`, {
    method: "GET",
  });

  return handleResponse(response);
}

export async function updateHelperWorkEvent(id, payload) {
  const response = await fetch(`${HELPER_WORK_EVENTS_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return handleResponse(response);
}

// ---------------------------------------------------------
// TIME ENTRY DELETE
// ---------------------------------------------------------

export async function deleteHelperTimeEntry(id) {
  const response = await fetch(`${HELPER_TIME_ENTRIES_URL}/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    let data = null;

    try {
      data = await response.json();
    } catch {
      data = null;
    }

    const message =
      data?.detail ||
      data?.message ||
      `Request failed with status ${response.status}`;

    throw new Error(message);
  }

  return true;
}
