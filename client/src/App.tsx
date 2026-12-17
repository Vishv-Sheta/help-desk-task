import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

import TicketDetails from "./components/TicketDetails";
import Modal from "./components/Modal";

import { getTickets, getTicket, createTicket, updateTicketStatus, addComment } from "./api";

import type { Ticket, TicketPriority, TicketStatus, CreateTicketInput } from "./types";

import "./App.css";

const initialForm: CreateTicketInput = {
  title: "",
  description: "",
  requesterEmail: "",
  priority: "medium",
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}

function App() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [form, setForm] = useState<CreateTicketInput>(initialForm);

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

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 350);

    return () => window.clearTimeout(timer);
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
          setError(getErrorMessage(err));
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    void loadTickets();

    return () => {
      ignore = true;
    };
  }, [debouncedSearch, statusFilter]);

  // Fetch details when a ticket is selected.
  useEffect(() => {
    if (selectedTicketId === null) {
      setSelectedTicket(null);
      return;
    }

    let ignore = false;

    async function loadDetails() {
      if (selectedTicketId === null) {
        return;
      }
      try {
        setDetailsLoading(true);
        setSelectedTicket(null);

        const data = await getTicket(selectedTicketId);

        if (!ignore) {
          setSelectedTicket(data);
        }
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err));
          setSelectedTicketId(null);
        }
      } finally {
        if (!ignore) {
          setDetailsLoading(false);
        }
      }
    }

    void loadDetails();

    return () => {
      ignore = true;
    };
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
    // setForm((current) => {
    //   switch (name) {
    //     case "title":
    //       return { ...current, title: value };

    //     case "description":
    //       return { ...current, description: value };

    //     case "requesterEmail":
    //       return { ...current, requesterEmail: value };

    //     case "priority":
    //       return {
    //         ...current,
    //         priority: value as TicketPriority,
    //       };

    //     default:
    //       return current;
    //   }
    // });
  }

  async function handleCreateTicket(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!form.title.trim()) {
      setError("Please enter a ticket title.");
      return;
    }

    if (
      form.title.trim().length < 3 || form.title.trim().length > 100
    ) {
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

      const newTicket = await createTicket({
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        requesterEmail: form.requesterEmail.trim(),
      });

      setForm(initialForm);
      setShowCreateForm(false);

      setSearch("");
      setDebouncedSearch("");
      setStatusFilter("all");
      setTickets((current) => [newTicket, ...current]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange( ticketId: number, newStatus: TicketStatus ): Promise<boolean> {
    try {
      setError("");

      const updatedTicket = await updateTicketStatus( ticketId, newStatus );

      setSelectedTicket((current) =>
        current
          ? {
              ...updatedTicket,
              comments: current.comments,
            }
          : current,
      );

      setTickets((current) =>
        current.map((ticket) =>
          ticket.id === ticketId
            ? { ...ticket, status: updatedTicket.status }
            : ticket,
        ),
      );

      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    }
  }

  async function handleAddComment( ticketId: number, content: string ): Promise<boolean> {
    try {
      setError("");

      const newComment = await addComment(ticketId, content);

      // Keep newest comments at the top.
      setSelectedTicket((current) =>
        current
          ? {
              ...current,
              comments: [newComment, ...current.comments],
            }
          : current,
      );

      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    }
  }

  function closeDetails() {
    setSelectedTicketId(null);
    setSelectedTicket(null);
    setError("");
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
          <h1>Mini Help Desk</h1>
          <p>Manage and track support tickets.</p>
        </div>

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

      {showCreateForm && (
        <Modal
          title="Create a Ticket"
          subtitle="Enter the details of the issue."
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
                onClick={closeCreateForm}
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
            onChange={(event) => setStatusFilter(event.target.value as TicketStatus | "all")}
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

      {selectedTicketId !== null && (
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
