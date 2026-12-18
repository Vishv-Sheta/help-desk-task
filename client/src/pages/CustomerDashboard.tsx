import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import TicketDetails from "../components/TicketDetails";
import Modal from "../components/Modal";
import { getCustomerTickets, getCustomerTicket, createCustomerTicket, addCustomerComment } from "../api";

import { useAuth } from "../context/AuthContext";

import type { Ticket, TicketPriority, TicketStatus } from "../types";

import "../App.css";

const initialForm = {
  title: "",
  description: "",
  priority: "medium" as TicketPriority,
};

function CustomerDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "all">("all");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [detailsError, setDetailsError] = useState("");

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch tickets when search or status filter changes.
  async function loadTickets() {
    try {
      setLoading(true);
      setError("");

      const data = await getCustomerTickets({
        search: debouncedSearch,
        status: statusFilter,
      });

      setTickets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTickets();
  }, [debouncedSearch, statusFilter]);

  // Fetch details when a ticket is selected.
  useEffect(() => {
    if (selectedTicketId === null) {
      setSelectedTicket(null);
      return;
    }

    async function loadTicket() {
      try {
        setDetailsLoading(true);
        setDetailsError("");

        const data = await getCustomerTicket(selectedTicketId!);
        setSelectedTicket(data);
      } catch (err) {
        setDetailsError(
          err instanceof Error ? err.message : "Failed to load ticket details.",
        );
      } finally {
        setDetailsLoading(false);
      }
    }

    void loadTicket();
  }, [selectedTicketId]);

  function handleFormChange(
      event: ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) {
      const { name, value } = event.target;
  
      setForm((current) => ({
        ...current,
        [name]: value,
      }));
    }

  async function handleCreateTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.title.trim() || form.title.trim().length < 3) {
      setError("Title must contain at least 3 characters.");
      return;
    }

    if (form.title.trim().length > 100) {
      setError("Title cannot exceed 100 characters.");
      return;
    }

    if (!form.description.trim()) {
      setError("Description is required.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      await createCustomerTicket({
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
      });

      setForm(initialForm);
      setShowCreateForm(false);

      setSearch("");
      setDebouncedSearch("");
      setStatusFilter("all");
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddComment( ticketId: number, content: string ): Promise<boolean> {
    try {
      setDetailsError("");

      await addCustomerComment(ticketId, content);

      const updatedTicket = await getCustomerTicket(ticketId);
      setSelectedTicket(updatedTicket);

      return true;
    } catch (err) {
      setDetailsError(
        err instanceof Error ? err.message : "Failed to add comment.",
      );
      return false;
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

  function closeDetails() {
    setSelectedTicketId(null);
    setSelectedTicket(null);
    setDetailsError("");
  }

  function closeCreateForm() {
    setShowCreateForm(false);
    setForm(initialForm);
    setError("");
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1>Customer Dashboard for Mini Help Desk</h1>
          <p>Welcome, {user?.name}</p>
          <p>{user?.email}</p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            onClick={() => {
              setForm(initialForm);
              setError("");
              setShowCreateForm(true);
            }}
          >
            + Create Ticket
          </button>

          <button type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {error && !showCreateForm && selectedTicketId === null && (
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

      <section className="ticket-list-section">
        <div className="section-heading">
          <div>
            <h2>Tickets</h2>
            <p>{tickets.length} tickets found. You can manage and track your support tickets.</p>
          </div>
        </div>

        <div className="filters">
          <input
            type="search"
            placeholder="Search tickets..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as TicketStatus | "all")
            }
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        {loading ? (
          <p className="empty-state">Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <div className="empty-state">
            <h3>No tickets found</h3>
            <p>
              {search || statusFilter !== "all"
                ? "Try changing your search or filter."
                : "Create your first ticket to get started."}
            </p>
          </div>
        ) : (
          <>
            <div className="tickets-list">
              {tickets.map((ticket) => (
                <article className="ticket-item" key={ticket.id}>
                  <div className="ticket-main">
                    <div>
                      <h3>{ticket.title}</h3>
                    </div>

                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setSelectedTicketId(ticket.id)}
                    >
                      View Details
                    </button>
                  </div>

                  <div className="ticket-meta">
                    <span className={`priority ${ticket.priority}`}>
                      {ticket.priority} priority
                    </span>

                    <span className={`status ${ticket.status}`}>
                      {ticket.status.replace("_", " ")}
                    </span>

                    <span>
                      {new Date(ticket.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {showCreateForm && (
        <Modal
          title="Create a Ticket"
          subtitle="Submit a new support request."
          onClose={closeCreateForm}
        >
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

          <form onSubmit={handleCreateTicket} noValidate>
            <div className="form-group">
              <label htmlFor="title">Title</label>
              <input
                id="title"
                name="title"
                value={form.title}
                onChange={handleFormChange}
                placeholder="Enter ticket title"
                minLength={3}
                maxLength={100}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                value={form.description}
                onChange={handleFormChange}
                placeholder="Describe the issue"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="requesterEmail">Requester Email</label>
              <input
                id="requesterEmail"
                name="requesterEmail"
                type="email"
                value={user?.email ?? ""}
                readOnly
              />
            </div>

            <div className="form-group">
              <label htmlFor="priority">Priority</label>
              <select
                id="priority"
                name="priority"
                value={form.priority}
                onChange={handleFormChange}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={closeCreateForm}>
                Cancel
              </button>
              <button type="submit" disabled={submitting}>
                {submitting ? "Creating..." : "Create Ticket"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {selectedTicketId !== null && (
        <TicketDetails
          ticket={selectedTicket}
          loading={detailsLoading}
          error={detailsError}
          setError={setDetailsError}
          onAddComment={handleAddComment}
          onClose={closeDetails}
        />
      )}
    </main>
  );
}

export default CustomerDashboard;
