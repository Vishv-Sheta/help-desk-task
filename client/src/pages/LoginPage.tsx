import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import "../App.css";
import { Eye, EyeClosed, X } from "lucide-react";

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [show, setShow] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setSubmitting(true);
      setError("");

      const loggedInUser = await login(email.trim(), password);

      navigate(
        loggedInUser.role === "admin" ? "/admin" : "/customer",
        { replace: true },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1>Mini Help Desk</h1>
          <p>Welcome back. Sign in to continue.</p>
        </div>
      </header>

      <section className="ticket-list-section">
        <div className="section-heading">
          <h2>Login</h2>
          <p>Enter your account details to access the help desk.</p>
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

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="password-box">
              <input
                id="password"
                type={show ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                onClick={() => setShow((current) => !current)}
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeClosed size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>

          <div className="modal-actions">
            <button type="submit" disabled={submitting}>
              {submitting ? "Logging in..." : "Login"}
            </button>
          </div>
        </form>

        <p>
          Don't have an account? <Link to="/register">Register here</Link>
        </p>
      </section>
    </main>
  );
}

export default LoginPage;