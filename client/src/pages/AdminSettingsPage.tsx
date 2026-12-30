import { useEffect, useState, type FormEvent } from "react";

import {
  getAdminSettings,
  updateAdminSettings,
  type AdminAppSettings,
} from "../api";
import type { TicketPriority } from "../types";

function AdminSettingsPage() {
  const [settings, setSettings] = useState<AdminAppSettings | null>(null);
  const [applicationName, setApplicationName] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [defaultPriority, setDefaultPriority] =
    useState<TicketPriority>("medium");
  const [customerTicketEditing, setCustomerTicketEditing] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await getAdminSettings();

        setSettings(data);
        setApplicationName(data.application_name);
        setSupportEmail(data.support_email ?? "");
        setDefaultPriority(data.default_ticket_priority);
        setCustomerTicketEditing(data.customer_ticket_editing);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load settings",
        );
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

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
      setApplicationName(updated.application_name);
      setSupportEmail(updated.support_email ?? "");
      setDefaultPriority(updated.default_ticket_priority);
      setCustomerTicketEditing(updated.customer_ticket_editing);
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

      {error && <p className="error-message">{error}</p>}
      {success && <p className="success-message">{success}</p>}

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