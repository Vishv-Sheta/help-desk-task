import { useEffect, useState, type FormEvent } from "react";

import { updateAdminSettings } from "../api";

import { useAppSettings } from "../context/AppSettingsContext";

import type { TicketPriority } from "../types";
import { X } from "lucide-react";

function AdminSettingsPage() {
  const { settings, loading, setSettings } = useAppSettings();
  const [applicationName, setApplicationName] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [defaultPriority, setDefaultPriority] =
    useState<TicketPriority>("medium");
  const [customerTicketEditing, setCustomerTicketEditing] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!settings) return;

    setApplicationName(settings.application_name);
    setSupportEmail(settings.support_email ?? "");
    setDefaultPriority(settings.default_ticket_priority);
    setCustomerTicketEditing(settings.customer_ticket_editing);
  }, [settings]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const updated = await updateAdminSettings({
        application_name: applicationName.trim(),
        support_email: supportEmail.trim() || null,
        default_ticket_priority: defaultPriority,
        customer_ticket_editing: customerTicketEditing,
      });

      setSettings(updated);
      setSuccess("Settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save settings",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p>Loading settings...</p>;
  }

  if (!settings) {
    return <p>{error || "Could not load settings."}</p>;
  }

  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Manage application and ticket configuration.</p>
        </div>
      </div>

      {error && (
        <div className="error-message">
          <span>{error}</span>
          <button
            type="button"
            className="error-close"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}
      {success && (
        <div className="success-message">
          <span>{success}</span>
          <button
            type="button"
            className="success-close"
            onClick={() => setSuccess("")}
            aria-label="Dismiss success"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <form className="settings-form" onSubmit={handleSubmit}>
        <section className="settings-section">
          <h2>General</h2>
          <p>Configure the basic application information.</p>

          <div className="form-group">
            <label htmlFor="application-name">Application name</label>
            <input
              id="application-name"
              type="text"
              value={applicationName}
              onChange={(event) => setApplicationName(event.target.value)}
              minLength={2}
              maxLength={60}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="support-email">Support email</label>
            <input
              id="support-email"
              type="email"
              value={supportEmail}
              onChange={(event) => setSupportEmail(event.target.value)}
              placeholder="support@example.com"
            />
          </div>
        </section>

        <section className="settings-section">
          <h2>Ticket configuration</h2>
          <p>Control default ticket behavior.</p>

          <div className="form-group">
            <label htmlFor="default-priority">
              Default ticket priority
            </label>
            <select
              id="default-priority"
              value={defaultPriority}
              onChange={(event) =>
                setDefaultPriority(event.target.value as TicketPriority)
              }
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="settings-toggle">
            <div>
              <label htmlFor="customer-ticket-editing">
                Customer ticket editing
              </label>
              <p>Allow customers to edit their own open tickets.</p>
            </div>

            <input
              id="customer-ticket-editing"
              type="checkbox"
              checked={customerTicketEditing}
              onChange={(event) =>
                setCustomerTicketEditing(event.target.checked)
              }
            />
          </div>
        </section>

        <div className="settings-actions">
          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AdminSettingsPage;