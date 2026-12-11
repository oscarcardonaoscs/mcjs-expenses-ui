import { useEffect, useState } from "react";
import HelperTimeEntryForm from "../../components/helperTimeEntries/HelperTimeEntryForm";
import HelperTimeEntriesTable from "../../components/helperTimeEntries/HelperTimeEntriesTable";
import { getHelpers } from "../../services/helpersService";
import { getClients } from "../../services/clientsService";
import {
  getHelperTimeEntries,
  createHelperTimeEntry,
  getHelperWorkEvent,
  updateHelperWorkEvent,
  deleteHelperTimeEntry,
} from "../../services/helperTimeEntriesService";
import "../../styles/mcj-ui.css";

function getDefaultFilters() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return {
    date_from: `${year}-${month}-01`,
    date_to: `${year}-${month}-${day}`,
    helper_id: "",
    payroll_status: "",
  };
}

function HelperTimeEntriesPage() {
  const [entries, setEntries] = useState([]);
  const [helpers, setHelpers] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [filters, setFilters] = useState(getDefaultFilters);
  const [refreshKey, setRefreshKey] = useState(0);
  const [listError, setListError] = useState("");
  const invalidRange = Boolean(filters.date_from && filters.date_to && filters.date_from > filters.date_to);
  const [formLoading, setFormLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getHelpers(), getClients()])
      .then(([helpersData, clientsData]) => {
        if (!active) return;
        setHelpers(Array.isArray(helpersData) ? helpersData : []);
        setClients(Array.isArray(clientsData) ? clientsData : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load helpers and clients.");
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setEntries([]);
    setListError("");
    if (invalidRange) {
      setLoading(false);
      return () => { active = false; controller.abort(); };
    }
    setLoading(true);
    getHelperTimeEntries(filters, { signal: controller.signal, allPages: true })
      .then((data) => {
        if (active) setEntries(data);
      })
      .catch((err) => {
        if (active && err.name !== "AbortError") {
          setListError(err.message || "Failed to load time entries.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; controller.abort(); };
  }, [filters, refreshKey, invalidRange]);

  const handleFilterChange = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const resetFilters = () => setFilters(getDefaultFilters());

  const reloadEntries = () => {
    setLoading(true);
    setRefreshKey((current) => current + 1);
  };

  const handleNew = () => {
    setEditingEntry(null);
    setShowForm(true);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEdit = async (entry) => {
    try {
      setFormLoading(true);
      setError("");

      if (!entry.work_event_id) {
        throw new Error("This time entry is not associated with a work event.");
      }

      const workEvent = await getHelperWorkEvent(entry.work_event_id);
      setEditingEntry(workEvent);
      setShowForm(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message || "Failed to load work event.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleCancel = () => {
    setEditingEntry(null);
    setShowForm(false);
    setError("");
  };

  const handleSubmit = async (payload) => {
    try {
      setFormLoading(true);
      setError("");

      if (editingEntry) {
        await updateHelperWorkEvent(editingEntry.id, payload);
      } else {
        await createHelperTimeEntry(payload);
      }

      reloadEntries();
      setShowForm(false);
      setEditingEntry(null);
    } catch (err) {
      setError(err.message || "Failed to save time entry.");
      throw err;
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (entry) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete this time entry for ${entry.work_date}?`,
    );

    if (!confirmed) return;

    try {
      setError("");
      setFormLoading(true);
      await deleteHelperTimeEntry(entry.id);
      reloadEntries();
    } catch (err) {
      setError(err.message || "Failed to delete time entry.");
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="w-100">
      <header className="mcj-page-header">
        <div>
          <h1 className="mcj-page-title">Helper Time Entries</h1>
          <p className="mcj-page-subtitle">
            Track work date, helper, client, and worked hours.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleNew}
            disabled={loading || catalogLoading || formLoading}
          >
            <span aria-hidden="true" className="me-1">
              +
            </span>
            New Time Entry
          </button>
        )}
      </header>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {showForm ? (
        <HelperTimeEntryForm
          helpers={helpers}
          clients={clients}
          initialData={editingEntry}
          loading={formLoading}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
        />
      ) : (
        <HelperTimeEntriesTable
          entries={entries}
          helpers={helpers}
          loading={loading}
          actionsDisabled={formLoading || catalogLoading}
          filters={filters}
          onFilterChange={handleFilterChange}
          onResetFilters={resetFilters}
          filterError={invalidRange ? "Date From must be on or before Date To." : listError}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}

export default HelperTimeEntriesPage;
