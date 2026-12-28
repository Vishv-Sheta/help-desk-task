import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, UserPlus, X } from "lucide-react";
import { createAdminStaff } from "../api";

import "../App.css";

const initialForm = {
  name: "",
  email: "",
  password: "",
};

function CreateStaffPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();

    if (name.length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      await createAdminStaff({ name, email, password: form.password });

      navigate("/admin/staff", {
        replace: true,
        state: { success: "Staff account created successfully." },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create staff account.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="ticket-list-section staff-create-section">
        <div className="section-heading">
          <div>
            <button
              type="button"
              className="back-button"
              onClick={() => navigate("/admin/staff")}
            >
              <ArrowLeft size={15} /> Back to Staff
            </button>
            <h2>Create Staff Account</h2>
            <p>Create an account for a support staff member.</p>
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

        <form onSubmit={handleSubmit} className="staff-create-form" noValidate>
          <div className="form-group">
            <label htmlFor="staff-name">Full Name</label>
            <input
              id="staff-name"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Enter staff member's name"
              minLength={2}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="staff-email">Email Address</label>
            <input
              id="staff-email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Enter staff email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="staff-password">Temporary Password</label>
            <input
              id="staff-password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Minimum 8 characters"
              minLength={8}
              required
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => navigate("/admin/staff")}
            >
              Cancel
            </button>

            <button type="submit" disabled={submitting}>
              <UserPlus size={16} />
              {submitting ? "Creating..." : "Create Staff"}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}

export default CreateStaffPage;