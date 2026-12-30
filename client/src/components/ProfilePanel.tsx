import { useState, type FormEvent } from "react";
import { Eye, EyeClosed, LucideIcon, Monitor, Moon, Pencil, Sun, UserRound, X } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { useTheme, type ThemePreference } from "../context/ThemeContext";

interface ProfilePanelProps {
  open: boolean;
  onClose: () => void;
}

function ProfilePanel({ open, onClose }: ProfilePanelProps) {
  const { user, updateProfile } = useAuth();
  const { theme, setTheme } = useTheme();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function startEditing() {
    setName(user?.name ?? "");
    setEmail(user?.email ?? "");
    setPassword("");
    setConfirmPassword("");
    setError("");
    setSuccess("");
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setName(user?.name ?? "");
    setEmail(user?.email ?? "");
    setPassword("");
    setConfirmPassword("");
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }

    if (trimmedName.length > 100) {
      setError("Name cannot exceed 100 characters.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password && password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      await updateProfile({
        name: trimmedName,
        email: trimmedEmail,
        ...(password ? { password } : {}),
      });

      setEditing(false);
      setPassword("");
      setConfirmPassword("");
      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update profile.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const themeOptions: { value: ThemePreference; label: string; Icon: LucideIcon }[] = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "system", label: "System", Icon: Monitor },
  ];

  return (
    <aside className={`profile-panel ${open ? "open" : ""}`} aria-hidden={!open}>
      <div className="profile-panel-header">
        <div>
          <h2>My Profile</h2>
          <p>Manage your account information</p>
        </div>

        <button
          type="button"
          className="profile-close-button"
          onClick={onClose}
          aria-label="Close profile"
        >
          <X size={20} />
        </button>
      </div>

      <div className="profile-panel-content">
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

        {!editing ? (
          <>
            <div className="profile-summary">
              <div className="profile-avatar">
                {user?.name?.charAt(0).toUpperCase() || "U"}
              </div>

              <h3>{user?.name}</h3>
              <p>{user?.role}</p>
            </div>

            <div className="profile-information">
              <div>
                <span>Full Name</span>
                <strong>{user?.name}</strong>
              </div>

              <div>
                <span>Email Address</span>
                <strong>{user?.email}</strong>
              </div>

              <div>
                <span>Account Role</span>
                <strong>{user?.role}</strong>
              </div>
            </div>

            <div className="profile-theme-section">
              <div className="profile-theme-heading">
                <h3>Appearance:</h3>
              </div>

              <div className="profile-theme-options">
                {themeOptions.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    className={`profile-theme-option ${theme === value ? "active" : ""}`}
                    onClick={() => setTheme(value)}
                    aria-pressed={theme === value}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {user?.role !== "admin" && (<button
              type="button"
              className="profile-edit-button"
              onClick={startEditing}
            >
              <Pencil size={16} /> Edit Profile
            </button>)}
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="profile-form-heading">
              <UserRound size={20} />
              <h3>Edit Account Details</h3>
            </div>

            <div className="form-group">
              <label htmlFor="profile-name">Full Name</label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter your name"
                maxLength={100}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="profile-email">Email</label>
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email"
                required
              />
            </div>

            <div className="profile-form-divider" />

            <p className="profile-password-note">
              Leave the password fields blank if you don't want to change your password.
            </p>

            <div className="form-group">
              <label htmlFor="profile-password">New Password</label>
              <div className="password-box">
                <input
                  id="profile-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeClosed size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="profile-confirm-password">
                Confirm New Password
              </label>
              <div className="password-box">
                <input
                  id="profile-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword((current) => !current)
                  }
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  {showConfirmPassword ? (
                    <EyeClosed size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            <div className="profile-form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={cancelEditing}
                disabled={submitting}
              >
                Cancel
              </button>

              <button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </aside>
  );
}

export default ProfilePanel;
