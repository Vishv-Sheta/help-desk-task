import { useEffect, useState } from "react";
import TicketDetails from "./components/TicketDetails";
import Modal from "./components/Modal";
import {
  getTickets,
  getTicket,
  createTicket,
  updateTicketStatus,
  addComment,
} from "./api";
import "./App.css";

const initialForm = {
  title: "",
  description: "",
  requesterEmail: "",
  priority: "medium",
};

function App() {
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch tickets when search or status filter changes.
  useEffect(() => {
    let ignore = false;

    async function loadTickets() {
      try {
        setLoading(true);
        setError("");

        const data = await getTickets({
          search: debouncedSearch,
          status: statusFilter,
        });

        if (!ignore) {
          setTickets(data);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadTickets();

    return () => {
      ignore = true;
    };
  }, [debouncedSearch, statusFilter]);

  // Fetch details when a ticket is selected.
  useEffect(() => {
    if (!selectedTicketId) {
      setSelectedTicket(null);
      return;
    }

    let ignore = false;

    async function loadDetails() {
      try {
        setDetailsLoading(true);
        setSelectedTicket(null);

        const data = await getTicket(selectedTicketId);

        if (!ignore) {
          setSelectedTicket(data);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message);
          setSelectedTicketId(null);
        }
      } finally {
        if (!ignore) {
          setDetailsLoading(false);
        }
      }
    }

    loadDetails();

    return () => {
      ignore = true;
    };
  }, [selectedTicketId]);

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleCreateTicket(event) {
  event.preventDefault();

  if (!form.title.trim()) {
    setError("Please enter a ticket title.");
    return;
  }

  if (form.title.trim().length < 3 || form.title.trim().length > 100) {
    setError("Title must be between 3 and 100 characters.");
    return;
  }

  if (!form.description.trim()) {
    setError("Please enter a description.");
    return;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(form.requesterEmail.trim())) {
    setError("Please enter a valid email address.");
    return;
  }

  try {
    setSubmitting(true);
    setError("");

    const newTicket = await createTicket(form);

    setForm(initialForm);
    setShowCreateForm(false);

    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setTickets((current) => [newTicket, ...current]);
  } catch (err) {
    setError(err.message);
  } finally {
    setSubmitting(false);
  }
}

  async function handleStatusChange(ticketId, newStatus) {
    try {
      setError("");

      const updatedTicket = await updateTicketStatus(ticketId, newStatus);

      setSelectedTicket((current) => ({
        ...updatedTicket,
        comments: current?.comments || [],
      }));

      setTickets((current) =>
        current.map((ticket) =>
          ticket.id === ticketId
            ? { ...ticket, status: updatedTicket.status }
            : ticket
        )
      );

      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function handleAddComment(ticketId, content) {
    try {
      setError("");

      const newComment = await addComment(ticketId, content);

      setSelectedTicket((current) => ({
        ...current,
        comments: [...current.comments, newComment],
      }));

      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  function closeDetails() {
    setSelectedTicketId(null);
    setSelectedTicket(null);
    setError("");
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1>Mini Help Desk</h1>
          <p>Manage and track support tickets.</p>
        </div>

        <button onClick={() => {
          setForm(initialForm);
          setError("");
          setShowCreateForm(true);
        }}>
          + Create Ticket
        </button>
      </header>

      {error && !showCreateForm && !selectedTicketId && (
        <div className="error-message">
          {error}
          <button
            type="button"
            className="error-close"
            onClick={() => setError("")}
          >
            &#10006;
          </button>
        </div>
      )}

      {showCreateForm && (
        <Modal
          title="Create a Ticket"
          subtitle="Enter the details of the issue."
          onClose={() => {
            setShowCreateForm(false);
            setForm(initialForm);
            setError("");
          }}
        >
          {error && (
            <div className="error-message">
              {error}
              <button
                type="button"
                className="error-close"
                onClick={() => setError("")}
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
                value={form.requesterEmail}
                onChange={handleFormChange}
                placeholder="customer@example.com"
                required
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
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowCreateForm(false)}
              >
                Cancel
              </button>

              <button type="submit" disabled={submitting}>
                {submitting ? "Creating..." : "Create Ticket"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <section className="ticket-list-section">
        <div className="section-heading">
          <div>
            <h2>Tickets</h2>
            <p>{tickets.length} tickets found</p>
          </div>
        </div>

        <div className="filters">
          <input
            type="search"
            placeholder="Search tickets by title..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        {loading && tickets.length === 0 ? (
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
            {loading && <p className="loading-text">Updating tickets...</p>}

            <div className="ticket-list">
              {tickets.map((ticket) => (
                <article className="ticket-item" key={ticket.id}>
                  <div className="ticket-main">
                    <div>
                      <h3>{ticket.title}</h3>
                      <p>{ticket.requesterEmail}</p>
                    </div>

                    <button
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

      {selectedTicketId && (
        <TicketDetails
          ticket={selectedTicket}
          loading={detailsLoading}
          error={error}
          setError={setError}
          onStatusChange={handleStatusChange}
          onAddComment={handleAddComment}
          onClose={closeDetails}
        />
      )}
    </main>
  );
}

export default App;
