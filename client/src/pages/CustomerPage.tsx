import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Plus, LogOut, Eye, X, UserRound } from "lucide-react";

import TicketDetails from "../components/TicketDetails";
import Modal from "../components/Modal";
import List from "../components/List";
import ProfilePanel from "../components/ProfilePanel";

import { getCustomerTickets, getCustomerTicket, createCustomerTicket, addCustomerComment } from "../api";

import { useAuth } from "../context/AuthContext";

import type { Ticket, TicketPriority, TicketStatus } from "../types";

import "../App.css";

const initialForm = {
  title: "",
  description: "",
  priority: "medium" as TicketPriority,
};

function CustomerPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const { ticketId } = useParams();

  const parsedTicketId = ticketId ? Number(ticketId) : null;

  const selectedTicketId = parsedTicketId !== null && Number.isInteger(parsedTicketId) && parsedTicketId > 0 ? parsedTicketId : null;

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "all">("all");
  const [prioritySort, setPrioritySort] = useState<"none" | "high" | "low">("none");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  
  const [profileOpen, setProfileOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [detailsError, setDetailsError] = useState("");

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => {}, 350);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch tickets when search or status filter changes.
  async function loadTickets() {
    try {
      setLoading(true);
      setError("");

      const data = await getCustomerTickets();
      setTickets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTickets();
  }, []);

  // Fetch ticket details when a ticket is selected using the ID from the URL.
  useEffect(() => {
    let active = true;

    if (selectedTicketId === null) {
      setSelectedTicket(null);
      setDetailsError("");
      setDetailsLoading(false);
      return;
    }

    async function loadTicket() {
      try {
        setDetailsLoading(true);
        setDetailsError("");

        const data = await getCustomerTicket(selectedTicketId!);
        if(active) setSelectedTicket(data);
      } catch (err) {
        if(active){
          setDetailsError(err instanceof Error ? err.message : "Failed to load ticket details.");
        }
      } finally {
        if(active) setDetailsLoading(false);
      }
    }

    void loadTicket();

    return () => {
      active = false;
    }
  }, [selectedTicketId]);

  const priorityOrder = { high: 3, medium: 2, low: 1 };

  const displayedTickets = [...tickets]
    .filter((ticket) =>{
      const matchesSearch = ticket.title.toLowerCase().includes(search.trim().toLowerCase());

      const matchesStatus = statusFilter === "all" || ticket.status === statusFilter;
      
      const matchesPriority = priorityFilter === "all" || ticket.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    })
    .sort((a, b) => {
      if (prioritySort === "none") return 0;

      const difference = priorityOrder[a.priority] - priorityOrder[b.priority];

      return prioritySort === "high" ? -difference : difference;
    });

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

      const newTicket = await createCustomerTicket({
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
      });

      setForm(initialForm);
      setShowCreateForm(false);

      setSearch("");
      setStatusFilter("all");
      setTickets((current) => [newTicket, ...current]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddComment( ticketId: number, content: string ): Promise<boolean> {
    try {
      setDetailsError("");

      const newComment = await addCustomerComment(ticketId, content);

      setSelectedTicket((current) => {
        if(!current || current.id !== ticketId) return current;
        return {
          ...current,
          comments: [newComment, ...(current.comments ?? [])],
        }
      });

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
    navigate("/customer");
    setSelectedTicket(null);
    setDetailsError("");
  }

  function closeCreateForm() {
    setShowCreateForm(false);
    setForm(initialForm);
    setError("");
  }

  return (
    <div className={`customer-dashboard ${profileOpen ? "profile-open" : ""}`}>
      <main className="container customer-dashboard-main">
        <header className="header">
          <div>
            <h1>Mini Help Desk</h1>
            <p>Customer Dashboard</p>
            <p>Welcome, {user?.name}</p>
          </div>

          <div className="header-actions">
            {selectedTicketId === null && (
              <button
              type="button"
              onClick={() => {
                setForm(initialForm);
                setError("");
                setShowCreateForm(true);
              }}
            >
              <Plus size={17} /> Create Ticket
            </button>
            )}

            <button type="button" onClick={() => setProfileOpen(true)}>
              <UserRound size={16} /> Profile
            </button>

            <button type="button" onClick={handleLogout}>
              <LogOut size={16} /> Logout
            </button>
          </div>
        </header>

        {error && !showCreateForm && selectedTicketId === null && (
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

        {selectedTicketId !== null ? (
          <TicketDetails
            ticket={selectedTicket}
            loading={detailsLoading}
            error={detailsError}
            setError={setDetailsError}
            onAddComment={handleAddComment}
            onClose={closeDetails}
            role="customer"
          />
        ) : (
          <>
            <section className="ticket-list-section">
              <div className="section-heading">
                <div>
                  <h2>Tickets Management Screen</h2>
                  <p>Total Ticket Count: {tickets.length}</p>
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

                <select
                  value={priorityFilter}
                  onChange={(event) =>
                    setPriorityFilter(event.target.value as TicketPriority | "all")
                  }
                >
                  <option value="all">All priorities</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>

                <select
                  value={prioritySort}
                  onChange={(event) =>
                    setPrioritySort(event.target.value as "none" | "high" | "low")
                  }
                >
                  <option value="none">Default order</option>
                  <option value="high">Priority: High to Low</option>
                  <option value="low">Priority: Low to High</option>
                </select>
              </div>

              <List
                key={`${search}-${statusFilter}`}
                items={displayedTickets}
                keyExtractor={(ticket) => ticket.id}
                loading={loading}
                loadingText="Loading tickets..."
                emptyTitle="No tickets found"
                emptyMessage={
                  search || statusFilter !== "all"
                    ? "Try changing your search or filter."
                    : "Create your first ticket to get started."
                }
                pageSize={4}
                renderItem={(ticket) => (
                  <article className="ticket-item">
                    <div className="ticket-main">
                      <div className="ticket-title-group">
                        <h3>{ticket.title}</h3>
                        <span className="ticket-date">
                          {new Date(ticket.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="secondary-button view-ticket-button"
                        onClick={() => navigate(`/customer/tickets/${ticket.id}`)}
                      >
                        <Eye size={15} /> View
                      </button>
                    </div>

                    <div className="ticket-meta">
                      <span className={`priority ${ticket.priority}`}>
                        {ticket.priority}
                      </span>

                      <span className={`status ${ticket.status}`}>
                        {ticket.status.replace("_", " ")}
                      </span>
                    </div>
                  </article>
                )}
              />
            </section>
          </>
        )}

        {showCreateForm && (
          <Modal
            title="Create a Ticket"
            subtitle="Submit a new support request."
            onClose={closeCreateForm}
          >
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
      </main>
      <ProfilePanel
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
      />
    </div>
  );
}

export default CustomerPage;
