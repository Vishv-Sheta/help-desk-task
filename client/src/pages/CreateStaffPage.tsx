import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, LogOut, UserPlus } from "lucide-react";

import { createAdminStaff } from "../api";
import { useAuth } from "../context/AuthContext";

import "../App.css";

const initialForm = {
  name: "",
  email: "",
  password: "",
};

function CreateStaffPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
      setSuccess("");

      await createAdminStaff({ name, email, password: form.password });

      setForm(initialForm);
      setSuccess("Staff account created successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create staff account.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log out.");
    }
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1>Mini Help Desk</h1>
          <p>Admin Dashboard</p>
          <p>Welcome, {user?.name}</p>
        </div>

        <div className="header-actions">
          <button type="button" onClick={() => navigate("/admin")}>
            <ArrowLeft size={16} /> Back to Admin
          </button>

          <button type="button" onClick={handleLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      <section className="ticket-list-section staff-create-section">
        <div className="section-heading">
          <div>
            <h2>Create Staff Account</h2>
            <p>Create an account for a support staff member.</p>
          </div>
        </div>

        {error && (
          <div className="error-message">
            {error}
            <button
              type="button"
              className="error-close"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              &#10006;
            </button>
          </div>
        )}

        {success && (
          <div className="success-message">
            {success}
            <button
              type="button"
              className="success-close"
              onClick={() => setSuccess("")}
              aria-label="Dismiss error"
            >
              &#10006;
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
              onClick={() => navigate("/admin")}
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
    </main>
  );
}

export default CreateStaffPage;