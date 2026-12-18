import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import Modal from "../components/Modal";
import List from "../components/List";

import {
  getAdminCustomers,
  getAdminCustomerTickets,
  createAdminCustomerTicket,
  type AdminCustomer,
} from "../api";

import { useAuth } from "../context/AuthContext";

import type { Ticket, TicketPriority } from "../types";

import "../App.css";

const initialForm = {
  title: "",
  description: "",
  priority: "medium" as TicketPriority,
};

function AdminPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [selectedCustomer, setSelectedCustomer] =
    useState<AdminCustomer | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [showCreateForm, setShowCreateForm] = useState(false);

  const [customersLoading, setCustomersLoading] = useState(true);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");

  const customersSectionRef = useRef<HTMLElement | null>(null);
  const ticketsSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  async function loadCustomers() {
    try {
      setCustomersLoading(true);
      setError("");

      const data = await getAdminCustomers(debouncedSearch);
      setCustomers(data);

      // Clear the selected customer if they are no longer in the search results.
      if (
        selectedCustomer &&
        !data.some((customer) => customer.id === selectedCustomer.id)
      ) {
        setSelectedCustomer(null);
        setTickets([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load customers.",
      );
    } finally {
      setCustomersLoading(false);
    }
  }

  useEffect(() => {
    void loadCustomers();
  }, [debouncedSearch]);

  async function loadCustomerTickets(customerId: number) {
    try {
      setTicketsLoading(true);
      setError("");

      const data = await getAdminCustomerTickets(customerId);
      setTickets(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load customer tickets.",
      );
      setTickets([]);
    } finally {
      setTicketsLoading(false);
    }
  }

  useEffect(() => {
    if (!selectedCustomer) {
      setTickets([]);
      return;
    }
    loadCustomerTickets(selectedCustomer.id);
    requestAnimationFrame(() => {
      ticketsSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, [selectedCustomer]);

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

    if (!selectedCustomer) return;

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

      await createAdminCustomerTicket(selectedCustomer.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
      });

      setForm(initialForm);
      setShowCreateForm(false);
      await loadCustomerTickets(selectedCustomer.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create ticket.",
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

  function closeCreateForm() {
    setShowCreateForm(false);
    setForm(initialForm);
    setError("");
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1>Admin Dashboard for Mini Help Desk</h1>
          <p>Welcome, {user?.name}</p>
          <p>{user?.email}</p>
        </div>

        <div className="header-actions">
          <button type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {error && !showCreateForm && (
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
      <section className="ticket-list-section" ref={customersSectionRef}>
        <div className="section-heading">
          <div>
            <h2>Registered Customers</h2>
            <p>Search and select a customer to view their tickets.</p>
          </div>
        </div>

        <div className="filters">
          <input
            type="search"
            placeholder="Search by customer name or email..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <List
          items={customers}
          keyExtractor={(customer) => customer.id}
          loading={customersLoading}
          loadingText="Loading customers..."
          emptyTitle="No customers found"
          emptyMessage="Try another name or email address."
          renderItem={(customer) => (
            <article className="ticket-item">
              <div className="ticket-main">
                <div>
                  <h3>{customer.name}</h3>
                  <p>{customer.email}</p>
                  <small>
                    Registered: {new Date(customer.created_at).toLocaleDateString()}
                  </small>
                </div>

                {selectedCustomer?.id === customer.id ? (
                  <span className="status in_progress">Currently Viewing</span>
                ) : (
                  <button type="button" onClick={() => setSelectedCustomer(customer)}>
                    View Tickets
                  </button>
                )}
              </div>
            </article>
          )}
        />
      </section>

      {selectedCustomer && (
        <section className="ticket-list-section" ref={ticketsSectionRef}>
          <div className="section-heading">
            <div>
              <h2>Tickets for {selectedCustomer.name}</h2>
              <p>{selectedCustomer.email}</p>
              <p>
                {tickets.length} tickets found.
              </p>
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

              <button 
                type="button"
                className="secondary-button"
                onClick={() => {
                  setSelectedCustomer(null);
    
                  requestAnimationFrame(() => {
                    customersSectionRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  });
                }}
              >
                Back to Customers
              </button>
            </div>
          </div>

          <List
            items={tickets}
            keyExtractor={(ticket) => ticket.id}
            loading={ticketsLoading}
            loadingText="Loading tickets..."
            emptyTitle="No tickets found"
            emptyMessage="This customer has not created any tickets yet."
            renderItem={(ticket) => (
              <article className="ticket-item">
                <div className="ticket-main">
                  <div>
                    <h3>{ticket.title}</h3>
                  </div>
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
            )}
          />
        </section>
      )}

      {showCreateForm && selectedCustomer && (
        <Modal
          title="Create a Ticket"
          subtitle={`Create a support request for ${selectedCustomer.name}.`}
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
                type="email"
                value={selectedCustomer.email}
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
    </main>
  );
}

export default AdminPage;