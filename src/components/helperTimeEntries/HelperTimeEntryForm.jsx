import { useEffect, useMemo, useState } from "react";
import { getClientLocations } from "../../services/clientLocationsService";

const defaultFormData = {
  helper_ids: [],
  work_date: "",
  client_id: "",
  location_id: "",
  start_time: "",
  end_time: "",
  alma_work_minutes: "",
  oscar_work_minutes: "",
  service_amount: "",
  service_type: "",
  service_frequency: "",
  payment_method: "",
  payment_status: "Pending",
  payment_received_date: "",
  notes: "",
};

function formatDuration(startTime, endTime) {
  if (!startTime || !endTime) {
    return "";
  }

  const [startHour, startMinute] = startTime.split(":").map(Number);
  const [endHour, endMinute] = endTime.split(":").map(Number);

  if (
    Number.isNaN(startHour) ||
    Number.isNaN(startMinute) ||
    Number.isNaN(endHour) ||
    Number.isNaN(endMinute)
  ) {
    return "";
  }

  const startTotalMinutes = startHour * 60 + startMinute;
  const endTotalMinutes = endHour * 60 + endMinute;

  if (endTotalMinutes <= startTotalMinutes) {
    return "";
  }

  const diff = endTotalMinutes - startTotalMinutes;
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (hours > 0) {
    return `${hours}h`;
  }

  return `${minutes}m`;
}

function calculateWorkMinutes(startTime, endTime) {
  if (!startTime || !endTime) {
    return null;
  }

  const [startHour, startMinute] = startTime.split(":").map(Number);
  const [endHour, endMinute] = endTime.split(":").map(Number);

  if (
    Number.isNaN(startHour) ||
    Number.isNaN(startMinute) ||
    Number.isNaN(endHour) ||
    Number.isNaN(endMinute)
  ) {
    return null;
  }

  const startTotalMinutes = startHour * 60 + startMinute;
  const endTotalMinutes = endHour * 60 + endMinute;

  if (endTotalMinutes <= startTotalMinutes) {
    return null;
  }

  return endTotalMinutes - startTotalMinutes;
}

function getHelperFullName(helper) {
  return [helper.first_name, helper.last_name].filter(Boolean).join(" ");
}

function SearchableClientSelect({
  clients = [],
  value,
  onChange,
  disabled = false,
}) {
  const selectedClient = useMemo(
    () => clients.find((client) => String(client.id) === String(value)) || null,
    [clients, value],
  );

  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (selectedClient) {
      setSearch(selectedClient.name || "");
    } else if (!value) {
      setSearch("");
    }
  }, [selectedClient, value]);

  const filteredClients = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return clients.slice(0, 25);
    }

    return clients
      .filter((client) => client.name?.toLowerCase().includes(term))
      .slice(0, 25);
  }, [clients, search]);

  const handleSelectClient = (client) => {
    onChange(client.id);
    setSearch(client.name || "");
    setIsOpen(false);
  };

  const handleClear = () => {
    onChange("");
    setSearch("");
    setIsOpen(false);
  };

  return (
    <div className="position-relative">
      <div className="input-group">
        <input
          id="client_id"
          type="text"
          className="form-control"
          value={search}
          disabled={disabled}
          placeholder="Search client..."
          autoComplete="off"
          onChange={(e) => {
            setSearch(e.target.value);

            /*
             * Al escribir nuevamente, limpiamos el cliente
             * seleccionado y, por consecuencia, su location.
             */
            onChange("");

            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            setTimeout(() => {
              setIsOpen(false);

              if (selectedClient) {
                setSearch(selectedClient.name || "");
              } else if (!value) {
                setSearch("");
              }
            }, 150);
          }}
        />

        {value ? (
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={handleClear}
            disabled={disabled}
          >
            Clear
          </button>
        ) : null}
      </div>

      {isOpen && !disabled ? (
        <div
          className="list-group position-absolute w-100 shadow-sm"
          style={{
            zIndex: 1050,
            maxHeight: "240px",
            overflowY: "auto",
          }}
        >
          {filteredClients.length > 0 ? (
            filteredClients.map((client) => (
              <button
                key={client.id}
                type="button"
                className="list-group-item list-group-item-action"
                onMouseDown={() => handleSelectClient(client)}
              >
                {client.name}
              </button>
            ))
          ) : (
            <div className="list-group-item text-muted">No clients found</div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function HelperCheckboxList({
  helpers = [],
  selectedHelperIds = [],
  onChange,
  disabled = false,
}) {
  const activeHelpers = useMemo(() => {
    return helpers
      .filter((helper) => helper.is_active !== false && helper.is_active !== 0)
      .sort((a, b) => {
        const nameA = getHelperFullName(a).toLowerCase();
        const nameB = getHelperFullName(b).toLowerCase();

        return nameA.localeCompare(nameB);
      });
  }, [helpers]);

  const selectedSet = useMemo(
    () => new Set(selectedHelperIds.map((id) => String(id))),
    [selectedHelperIds],
  );

  const handleToggleHelper = (helperId) => {
    const helperIdString = String(helperId);

    if (selectedSet.has(helperIdString)) {
      onChange(selectedHelperIds.filter((id) => String(id) !== helperIdString));

      return;
    }

    onChange([...selectedHelperIds, helperIdString]);
  };

  if (activeHelpers.length === 0) {
    return (
      <div className="alert alert-warning mb-0" role="alert">
        No active helpers found.
      </div>
    );
  }

  return (
    <div className="border rounded p-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <span className="fw-semibold">Active Helpers</span>

        <span className="badge bg-primary">
          {selectedHelperIds.length} selected
        </span>
      </div>

      <div className="row g-2">
        {activeHelpers.map((helper) => {
          const helperId = String(helper.id);

          const helperName =
            getHelperFullName(helper) || `Helper #${helper.id}`;

          const inputId = `helper_${helper.id}`;

          return (
            <div key={helper.id} className="col-12 col-md-6 col-lg-4">
              <label
                htmlFor={inputId}
                className={`d-block border rounded px-3 py-2 h-100 ${
                  selectedSet.has(helperId) ? "border-primary" : ""
                }`}
                style={{
                  cursor: disabled ? "default" : "pointer",
                  backgroundColor: selectedSet.has(helperId)
                    ? "rgba(13, 110, 253, 0.06)"
                    : undefined,
                  opacity: disabled ? 0.65 : 1,
                }}
              >
                <span className="d-flex align-items-center gap-2">
                  <input
                    id={inputId}
                    type="checkbox"
                    className="form-check-input m-0 flex-shrink-0"
                    checked={selectedSet.has(helperId)}
                    disabled={disabled}
                    onChange={() => handleToggleHelper(helperId)}
                    aria-label={helperName}
                    style={{ cursor: disabled ? "default" : "pointer" }}
                  />
                  <span className="fw-semibold">{helperName}</span>
                </span>
                {helper.default_work_rate ? (
                  <small className="d-block text-muted mt-1">
                    Work rate: ${helper.default_work_rate}
                  </small>
                ) : null}
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HelperTimeEntryForm({
  helpers = [],
  clients = [],
  initialData = null,
  loading = false,
  onSubmit,
  onCancel,
}) {
  const [formData, setFormData] = useState(defaultFormData);

  const [ownerChecked, setOwnerChecked] = useState({
    alma: false,
    oscar: false,
  });

  const [locations, setLocations] = useState([]);

  const [locationsLoading, setLocationsLoading] = useState(false);

  const [locationLoadError, setLocationLoadError] = useState("");

  const [error, setError] = useState("");

  // ---------------------------------------------------------
  // Inicializar formulario
  // ---------------------------------------------------------
  useEffect(() => {
    if (initialData) {
      const initialHelpers = Array.isArray(initialData.helpers)
        ? initialData.helpers
        : Array.isArray(initialData.time_entries)
          ? initialData.time_entries
          : [];

      const initialHelperIds =
        initialHelpers.length > 0
          ? initialHelpers
              .map((item) => item.helper_id)
              .filter(Boolean)
              .map(String)
          : initialData.helper_id
            ? [String(initialData.helper_id)]
            : [];

      const almaWorkMinutes =
        initialData.alma_work_minutes != null
          ? String(initialData.alma_work_minutes)
          : "";

      const oscarWorkMinutes =
        initialData.oscar_work_minutes != null
          ? String(initialData.oscar_work_minutes)
          : "";

      setFormData({
        helper_ids: initialHelperIds,
        work_date: initialData.work_date ?? "",
        client_id: initialData.client_id ?? "",

        /*
         * Los registros históricos pueden tener
         * location_id = null.
         */
        location_id:
          initialData.location_id != null
            ? String(initialData.location_id)
            : "",

        start_time: initialData.start_time ?? "",
        end_time: initialData.end_time ?? "",

        /*
         * NULL significa que no tenemos información
         * histórica sobre el tiempo trabajado por el owner.
         */
        alma_work_minutes: almaWorkMinutes,
        oscar_work_minutes: oscarWorkMinutes,

        service_amount:
          initialData.service_amount != null
            ? String(initialData.service_amount)
            : "",

        service_type: initialData.service_type ?? "",
        service_frequency: initialData.service_frequency ?? "",
        payment_method: initialData.payment_method ?? "",
        payment_status: initialData.payment_status ?? "Pending",
        payment_received_date: initialData.payment_received_date ?? "",
        notes: initialData.notes ?? "",
      });

      setOwnerChecked({
        alma:
          almaWorkMinutes !== "" &&
          Number.isFinite(Number(almaWorkMinutes)) &&
          Number(almaWorkMinutes) > 0,

        oscar:
          oscarWorkMinutes !== "" &&
          Number.isFinite(Number(oscarWorkMinutes)) &&
          Number(oscarWorkMinutes) > 0,
      });
    } else {
      setFormData({
        ...defaultFormData,
        helper_ids: [],
      });

      setOwnerChecked({
        alma: false,
        oscar: false,
      });
    }

    setLocations([]);
    setLocationLoadError("");
    setError("");
  }, [initialData]);

  // ---------------------------------------------------------
  // Cargar locations cada vez que cambia el Client
  // ---------------------------------------------------------
  useEffect(() => {
    const clientId = formData.client_id;

    if (!clientId) {
      setLocations([]);
      setLocationLoadError("");
      setLocationsLoading(false);

      return;
    }

    let cancelled = false;

    const loadClientLocations = async () => {
      try {
        setLocationsLoading(true);
        setLocationLoadError("");

        const data = await getClientLocations(clientId);

        if (cancelled) {
          return;
        }

        /*
         * Soporta ambos formatos:
         *
         * [...]
         *
         * o:
         *
         * {
         *   items: [...]
         * }
         */
        const locationItems = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
            ? data.items
            : [];

        const activeLocations = locationItems.filter(
          (location) =>
            location.is_active !== false && location.is_active !== 0,
        );

        setLocations(activeLocations);

        setFormData((prev) => {
          /*
           * Si el usuario cambió rápidamente de cliente
           * mientras cargábamos, no modificamos el state.
           */
          if (String(prev.client_id) !== String(clientId)) {
            return prev;
          }

          /*
           * Si ya existe una location seleccionada y
           * todavía es válida para este cliente,
           * la conservamos.
           */
          const currentLocationIsValid = activeLocations.some(
            (location) => String(location.id) === String(prev.location_id),
          );

          if (currentLocationIsValid) {
            return prev;
          }

          /*
           * Una sola location activa:
           * autoseleccionarla.
           */
          if (activeLocations.length === 1) {
            return {
              ...prev,
              location_id: String(activeLocations[0].id),
            };
          }

          /*
           * Cero o múltiples locations:
           * el usuario debe seleccionar.
           */
          return {
            ...prev,
            location_id: "",
          };
        });
      } catch (err) {
        if (cancelled) {
          return;
        }

        setLocations([]);

        setLocationLoadError(
          err?.message || "Failed to load client locations.",
        );

        setFormData((prev) => ({
          ...prev,
          location_id: "",
        }));
      } finally {
        if (!cancelled) {
          setLocationsLoading(false);
        }
      }
    };

    loadClientLocations();

    return () => {
      cancelled = true;
    };
  }, [formData.client_id]);

  const duration = useMemo(
    () => formatDuration(formData.start_time, formData.end_time),
    [formData.start_time, formData.end_time],
  );

  const workMinutes = useMemo(
    () => calculateWorkMinutes(formData.start_time, formData.end_time),
    [formData.start_time, formData.end_time],
  );

  const handleChange = (e) => {
    const { name, value } = e.target;

    /*
     * Si los minutos de un owner se modifican manualmente,
     * mantenemos el checkbox sincronizado.
     */
    if (name === "alma_work_minutes") {
      setOwnerChecked((prev) => ({
        ...prev,
        alma:
          value !== "" && Number.isFinite(Number(value)) && Number(value) > 0,
      }));
    }

    if (name === "oscar_work_minutes") {
      setOwnerChecked((prev) => ({
        ...prev,
        oscar:
          value !== "" && Number.isFinite(Number(value)) && Number(value) > 0,
      }));
    }

    setFormData((prev) => {
      const next = {
        ...prev,
        [name]: value,
      };

      if (name === "work_date") {
        if (
          prev.payment_status === "Collected" &&
          (!prev.payment_received_date ||
            prev.payment_received_date === prev.work_date)
        ) {
          next.payment_received_date = value;
        }
      }

      if (name === "payment_status") {
        if (value === "Pending") {
          next.payment_method = "";
          next.payment_received_date = "";
        } else if (value === "Collected" && !prev.payment_received_date) {
          next.payment_received_date = prev.work_date || "";
        }
      }

      return next;
    });
  };

  const handleClientChange = (clientId) => {
    setFormData((prev) => ({
      ...prev,
      client_id: clientId,

      /*
       * Nunca conservar la location del cliente anterior.
       */
      location_id: "",
    }));

    setLocations([]);
    setLocationLoadError("");
  };

  const handleHelpersChange = (helperIds) => {
    setFormData((prev) => ({
      ...prev,
      helper_ids: helperIds,
    }));
  };

  // ---------------------------------------------------------
  // Owners
  // ---------------------------------------------------------
  const handleOwnerToggle = (owner) => {
    if (workMinutes === null) {
      return;
    }

    setOwnerChecked((prev) => {
      const nextChecked = !prev[owner];

      setFormData((currentFormData) => ({
        ...currentFormData,

        ...(owner === "alma"
          ? {
              alma_work_minutes: nextChecked ? String(workMinutes) : "0",
            }
          : {
              oscar_work_minutes: nextChecked ? String(workMinutes) : "0",
            }),
      }));

      return {
        ...prev,
        [owner]: nextChecked,
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");

    const hasHelpers = formData.helper_ids.length > 0;

    const hasAlma =
      formData.alma_work_minutes !== "" &&
      Number(formData.alma_work_minutes) > 0;

    const hasOscar =
      formData.oscar_work_minutes !== "" &&
      Number(formData.oscar_work_minutes) > 0;

    if (!hasHelpers && !hasAlma && !hasOscar) {
      setError(
        "Please select at least one team member (Alma, Oscar, or a helper).",
      );
      return;
    }

    if (!formData.work_date) {
      setError("Please select a work date.");

      return;
    }

    if (!formData.client_id) {
      setError("Please select a client.");

      return;
    }

    if (locationsLoading) {
      setError("Please wait while locations are loading.");

      return;
    }

    if (!formData.location_id) {
      setError("Please select a location.");

      return;
    }

    const hasStartTime = !!formData.start_time;
    const hasEndTime = !!formData.end_time;

    const serviceAmount =
      formData.service_amount === "" ? null : Number(formData.service_amount);

    const almaWorkMinutes =
      formData.alma_work_minutes === ""
        ? null
        : Number(formData.alma_work_minutes);

    const oscarWorkMinutes =
      formData.oscar_work_minutes === ""
        ? null
        : Number(formData.oscar_work_minutes);

    if (
      serviceAmount !== null &&
      (!Number.isFinite(serviceAmount) || serviceAmount < 0)
    ) {
      setError("Service amount must be a valid amount.");

      return;
    }

    if (
      almaWorkMinutes !== null &&
      (!Number.isInteger(almaWorkMinutes) || almaWorkMinutes < 0)
    ) {
      setError("Alma work minutes must be a valid number of minutes.");

      return;
    }

    if (
      oscarWorkMinutes !== null &&
      (!Number.isInteger(oscarWorkMinutes) || oscarWorkMinutes < 0)
    ) {
      setError("Oscar work minutes must be a valid number of minutes.");

      return;
    }

    if (!formData.service_type) {
      setError("Please select a service type.");

      return;
    }

    if (!formData.service_frequency) {
      setError("Please select a service frequency.");

      return;
    }

    if (formData.payment_status === "Collected" && !formData.payment_method) {
      setError("Please select the payment method.");

      return;
    }

    if (hasStartTime && !hasEndTime) {
      setError("End time is required when start time is provided.");

      return;
    }

    if (hasEndTime && !hasStartTime) {
      setError("Start time is required when end time is provided.");

      return;
    }

    if (
      hasStartTime &&
      hasEndTime &&
      formData.end_time <= formData.start_time
    ) {
      setError("End time must be later than start time.");

      return;
    }

    const payload = {
      work_date: formData.work_date,

      client_id: Number(formData.client_id),

      location_id: Number(formData.location_id),

      start_time: formData.start_time || null,

      end_time: formData.end_time || null,

      /*
       * Owner work time belongs to the work event,
       * not to helper_time_entries.
       *
       * null = unknown / not captured
       * 0    = did not work
       * > 0  = minutes worked
       */
      alma_work_minutes: almaWorkMinutes,

      oscar_work_minutes: oscarWorkMinutes,

      service_amount: serviceAmount,

      service_type: formData.service_type || null,

      service_frequency: formData.service_frequency || null,

      payment_method:
        formData.payment_status === "Collected"
          ? formData.payment_method || null
          : null,

      payment_status: formData.payment_status,

      payment_received_date:
        formData.payment_status === "Pending"
          ? null
          : formData.payment_received_date || null,

      notes: formData.notes?.trim() || "",

      helpers: formData.helper_ids.map((helperId) => ({
        helper_id: Number(helperId),

        work_minutes: workMinutes,

        travel_minutes: 0,

        notes: "",
      })),
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          "Failed to save work event.",
      );
    }
  };

  const noActiveLocations =
    !!formData.client_id &&
    !locationsLoading &&
    !locationLoadError &&
    locations.length === 0;

  return (
    <div className="card shadow-sm mb-4">
      <div className="card-header py-3">
        <h6 className="m-0 fw-bold text-primary">
          {initialData ? "Edit Work Event" : "New Work Event"}
        </h6>
      </div>

      <div className="card-body">
        {error ? (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            {/* Work Date */}
            <div className="col-12 col-md-6">
              <label htmlFor="work_date" className="form-label">
                Work Date
              </label>

              <input
                id="work_date"
                type="date"
                name="work_date"
                className="form-control"
                value={formData.work_date}
                onChange={handleChange}
                disabled={loading}
              />
            </div>

            <div className="d-none d-md-block col-md-6" aria-hidden="true" />

            {/* Client */}
            <div className="col-12 col-md-6">
              <label htmlFor="client_id" className="form-label">
                Client
              </label>

              <SearchableClientSelect
                clients={clients}
                value={formData.client_id}
                onChange={handleClientChange}
                disabled={loading}
              />
            </div>

            {/* Location */}
            <div className="col-12 col-md-6">
              <label htmlFor="location_id" className="form-label">
                Location
              </label>

              <select
                id="location_id"
                name="location_id"
                className="form-select"
                value={formData.location_id}
                onChange={handleChange}
                disabled={
                  loading ||
                  locationsLoading ||
                  !formData.client_id ||
                  locations.length === 0
                }
              >
                <option value="" disabled={locations.length === 1}>
                  {!formData.client_id
                    ? "Select a client first..."
                    : locationsLoading
                      ? "Loading locations..."
                      : locations.length === 0
                        ? "No active locations"
                        : "Select location..."}
                </option>

                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.location_name || `Location #${location.id}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Error cargando locations */}
            {locationLoadError ? (
              <div className="col-12">
                <div className="alert alert-danger mb-0" role="alert">
                  {locationLoadError}
                </div>
              </div>
            ) : null}

            {/* Cliente sin locations */}
            {noActiveLocations ? (
              <div className="col-12">
                <div className="alert alert-warning mb-0" role="alert">
                  This client does not have an active location. Add a location
                  before creating a work event.
                </div>
              </div>
            ) : null}

            {/* Helpers */}
            <div className="col-12">
              <label className="form-label">Helpers</label>

              <HelperCheckboxList
                helpers={helpers}
                selectedHelperIds={formData.helper_ids}
                onChange={handleHelpersChange}
                disabled={loading}
              />
            </div>

            {/* Times */}
            <div className="col-6">
              <label htmlFor="start_time" className="form-label">
                Start Time
              </label>

              <input
                id="start_time"
                type="time"
                name="start_time"
                className="form-control"
                value={formData.start_time}
                onChange={handleChange}
                disabled={loading}
              />
            </div>

            <div className="col-6">
              <label htmlFor="end_time" className="form-label">
                End Time
              </label>

              <input
                id="end_time"
                type="time"
                name="end_time"
                className="form-control"
                value={formData.end_time}
                onChange={handleChange}
                disabled={loading}
              />
            </div>

            {/* Duration + Owners */}
            <div className="col-12">
              <div className="alert alert-light border mb-0">
                <div className="mb-3">
                  <strong>Duration:</strong> {duration || "-"}
                </div>

                <div className="row g-3">
                  {/* Alma */}
                  <div className="col-12 col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <input
                        id="alma_worked"
                        type="checkbox"
                        className="form-check-input mt-0"
                        checked={ownerChecked.alma}
                        onChange={() => handleOwnerToggle("alma")}
                        disabled={loading || workMinutes === null}
                      />

                      <label
                        htmlFor="alma_worked"
                        className="form-check-label fw-semibold"
                      >
                        Alma worked
                      </label>
                    </div>

                    <div className="input-group">
                      <input
                        id="alma_work_minutes"
                        type="number"
                        name="alma_work_minutes"
                        className="form-control"
                        value={formData.alma_work_minutes}
                        onChange={handleChange}
                        min="0"
                        step="1"
                        inputMode="numeric"
                        disabled={loading}
                        placeholder="Minutes"
                      />

                      <span className="input-group-text">min</span>
                    </div>
                  </div>

                  {/* Oscar */}
                  <div className="col-12 col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <input
                        id="oscar_worked"
                        type="checkbox"
                        className="form-check-input mt-0"
                        checked={ownerChecked.oscar}
                        onChange={() => handleOwnerToggle("oscar")}
                        disabled={loading || workMinutes === null}
                      />

                      <label
                        htmlFor="oscar_worked"
                        className="form-check-label fw-semibold"
                      >
                        Oscar worked
                      </label>
                    </div>

                    <div className="input-group">
                      <input
                        id="oscar_work_minutes"
                        type="number"
                        name="oscar_work_minutes"
                        className="form-control"
                        value={formData.oscar_work_minutes}
                        onChange={handleChange}
                        min="0"
                        step="1"
                        inputMode="numeric"
                        disabled={loading}
                        placeholder="Minutes"
                      />

                      <span className="input-group-text">min</span>
                    </div>
                  </div>
                </div>

                {workMinutes === null ? (
                  <div className="form-text mt-2">
                    Enter Start Time and End Time to enable owner autofill.
                  </div>
                ) : (
                  <div className="form-text mt-2">
                    Checking an owner automatically fills the event duration.
                    You can edit the minutes afterward if needed.
                  </div>
                )}
              </div>
            </div>

            {/* Service Amount */}
            <div className="col-12 col-md-6">
              <label htmlFor="service_amount" className="form-label">
                Service Amount
              </label>

              <div className="input-group">
                <span className="input-group-text">$</span>

                <input
                  id="service_amount"
                  name="service_amount"
                  type="number"
                  className="form-control"
                  value={formData.service_amount}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  disabled={loading}
                />
              </div>

              <div className="form-text">
                Amount charged for this cleaning service.
              </div>
            </div>

            {/* Service Type */}
            <div className="col-12 col-md-6">
              <label htmlFor="service_type" className="form-label">
                Service Type
              </label>

              <select
                id="service_type"
                name="service_type"
                className="form-select"
                value={formData.service_type}
                onChange={handleChange}
                disabled={loading}
              >
                <option value="">Select service type...</option>
                <option value="Regular">Regular</option>
                <option value="Total">Total</option>
                <option value="Deep">Deep</option>
                <option value="Move In">Move In</option>
                <option value="Move Out">Move Out</option>
                <option value="Post Construction">Post Construction</option>
                <option value="Airbnb">Airbnb</option>
              </select>
            </div>

            {/* Service Frequency */}
            <div className="col-12 col-md-6">
              <label htmlFor="service_frequency" className="form-label">
                Frequency
              </label>

              <select
                id="service_frequency"
                name="service_frequency"
                className="form-select"
                value={formData.service_frequency}
                onChange={handleChange}
                disabled={loading}
              >
                <option value="">Select frequency...</option>
                <option value="Weekly">Weekly</option>
                <option value="Bi-weekly">Bi-weekly</option>
                <option value="Monthly">Monthly</option>
                <option value="One Time">One Time</option>
              </select>
            </div>

            {/* Payment Status */}
            <div className="col-12 col-md-4">
              <label htmlFor="payment_status" className="form-label">
                Payment Status
              </label>

              <select
                id="payment_status"
                name="payment_status"
                className="form-select"
                value={formData.payment_status}
                onChange={handleChange}
                disabled={loading}
              >
                <option value="Pending">Pending</option>
                <option value="Collected">Collected</option>
              </select>
            </div>

            {/* Payment Method */}
            <div className="col-12 col-md-4">
              <label htmlFor="payment_method" className="form-label">
                Payment Method
              </label>

              <select
                id="payment_method"
                name="payment_method"
                className="form-select"
                value={formData.payment_method}
                onChange={handleChange}
                disabled={loading || formData.payment_status === "Pending"}
              >
                <option value="">Select payment method...</option>
                <option value="Cash">Cash</option>
                <option value="Venmo">Venmo</option>
                <option value="Check">Check</option>
                <option value="Zelle">Zelle</option>
                <option value="Cash App">Cash App</option>
              </select>
            </div>

            {/* Payment Received Date */}
            <div className="col-12 col-md-4">
              <label htmlFor="payment_received_date" className="form-label">
                Payment Date
              </label>

              <input
                id="payment_received_date"
                type="date"
                name="payment_received_date"
                className="form-control"
                value={formData.payment_received_date}
                onChange={handleChange}
                disabled={loading || formData.payment_status === "Pending"}
              />
            </div>

            {/* Notes */}
            <div className="col-12">
              <label htmlFor="notes" className="form-label">
                Notes
              </label>

              <textarea
                id="notes"
                name="notes"
                className="form-control"
                rows="3"
                value={formData.notes}
                onChange={handleChange}
                disabled={loading}
                placeholder="Optional notes"
              />
            </div>
          </div>

          <div className="d-flex flex-column flex-sm-row gap-2 mt-4">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || locationsLoading || noActiveLocations}
            >
              {loading
                ? "Saving..."
                : initialData
                  ? "Update Work Event"
                  : "Save Work Event"}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
              disabled={loading}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default HelperTimeEntryForm;
