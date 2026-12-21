import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import Modal from "../components/Modal";
import TicketDetails from "../components/TicketDetails";
import List from "../components/List";

import { getAdminCustomers, getAdminCustomerTickets, getAdminCustomerTicket, createAdminCustomerTicket, addAdminComment, updateAdminTicketStatus, type AdminCustomer } from "../api";

import { useAuth } from "../context/AuthContext";

import type { Ticket, TicketStatus, TicketPriority } from "../types";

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
  const [selectedCustomer, setSelectedCustomer] = useState<AdminCustomer | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [customerSort, setCustomerSort] = useState("most");

  const [showCreateForm, setShowCreateForm] = useState(false);

  const [customersLoading, setCustomersLoading] = useState(true);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [ticketDetailsLoading, setTicketDetailsLoading] = useState(false);
  const [ticketDetailsError, setTicketDetailsError] = useState("");

  const [error, setError] = useState("");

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
      // if (
      //   selectedCustomer &&
      //   !data.some((customer) => customer.id === selectedCustomer.id)
      // ) {
      //   setSelectedCustomer(null);
      //   setTickets([]);
      // }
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
  }, [selectedCustomer]);

  const sortedCustomers = [...customers].sort((a, b) => {
    if (customerSort === "most") {
      return b.ticketCount - a.ticketCount;
    }

    if (customerSort === "least") {
      return a.ticketCount - b.ticketCount;
    }

    if (customerSort === "newest") {
      return b.id - a.id;
    }

    return a.name.localeCompare(b.name);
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

  async function handleViewTicketDetails(ticketId: number) {
    if (!selectedCustomer) return;

    setSelectedTicketId(ticketId);
    setSelectedTicket(null);
    setTicketDetailsError("");
    setTicketDetailsLoading(true);

    try {
      const ticket = await getAdminCustomerTicket(
        selectedCustomer.id,
        ticketId,
      );

      setSelectedTicket(ticket);
    } catch (error) {
      setTicketDetailsError(
        error instanceof Error
          ? error.message
          : "Failed to load ticket details",
      );
    } finally {
      setTicketDetailsLoading(false);
    }
  }

  async function handleAdminStatusUpdate(ticketId: number, status: TicketStatus ): Promise<boolean> {
    if (!selectedCustomer) return false;

    try {
      const updatedTicket = await updateAdminTicketStatus(selectedCustomer.id, ticketId, status);

      setSelectedTicket(updatedTicket);

      setTickets((previousTickets) =>
        previousTickets.map((ticket) =>
          ticket.id === ticketId ? updatedTicket : ticket,
        ),
      );

      return true;
    } catch (error) {
      setTicketDetailsError(
        error instanceof Error ? error.message : "Failed to update status",
      );
      return false;
    }
  }

  async function handleAddAdminComment(ticketId: number, content: string): Promise<boolean> {
    if (!selectedCustomer) return false;

    try {
      await addAdminComment(selectedCustomer.id, ticketId, content);

      const updatedTicket = await getAdminCustomerTicket(selectedCustomer.id, ticketId);

      setSelectedTicket(updatedTicket);
      return true;
    } catch (error) {
      setTicketDetailsError(error instanceof Error ? error.message : "Failed to add comment");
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
      {!selectedCustomer ? (
        <section className="ticket-list-section">
          <div className="section-heading">
            <div>
              <h2>Registered Customers</h2>
              <p>Browse customers and view their support tickets.</p>
            </div>
          </div>

          <div className="filters">
            <input
              type="search"
              placeholder="Search by customer name or email..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={customerSort}
              onChange={(event) => setCustomerSort(event.target.value)}
            >
              <option value="most">Most tickets</option>
              <option value="least">Fewest tickets</option>
              <option value="newest">Newest registered</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>

          <List
            key={`${debouncedSearch}-${customerSort}`}
            items={sortedCustomers}
            keyExtractor={(customer) => customer.id}
            loading={customersLoading}
            loadingText="Loading customers..."
            emptyTitle="No customers found"
            emptyMessage="Try another name or email address."
            variant="table"
            pageSize={8}
            headers={
              <tr>
                <th>Customer</th>
                <th>Email</th>
                <th>Registered On</th>
                <th>Tickets</th>
                <th>Action</th>
              </tr>
            }
            renderItem={(customer) => (
              <>
                <td className="customer-name-cell">{customer.name}</td>
                <td>{customer.email}</td>
                <td>{new Date(customer.created_at).toLocaleDateString()}</td>
                <td>
                  <span className="status open">
                    {customer.ticketCount}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => setSelectedCustomer(customer)}
                  >
                    View Tickets
                  </button>
                </td>
              </>
            )}
          />
        </section>
      ) : (
        <section className="ticket-list-section">
          <div className="section-heading">
            <div>
              <h2>Tickets</h2>
              <p>
                Showing tickets for <strong>{selectedCustomer.name}</strong>
              </p>
              <p>{selectedCustomer.email}</p>
              <p>{tickets.length} tickets found.</p>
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
                onClick={() => setSelectedCustomer(null)}
              >
                Back to Customers
              </button>
            </div>
          </div>

          <List
            key={selectedCustomer.id}
            items={tickets}
            keyExtractor={(ticket) => ticket.id}
            loading={ticketsLoading}
            loadingText="Loading tickets..."
            emptyTitle="No tickets found"
            emptyMessage="This customer has not created any tickets yet."
            pageSize={8}
            renderItem={(ticket) => (
              <article className="ticket-item">
                <div className="ticket-main">
                  <div>
                    <h3>{ticket.title}</h3>
                  </div>

                  <button type="button" className="secondary-button" onClick={() => handleViewTicketDetails(ticket.id)}>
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

      {selectedTicketId !== null && (
        <TicketDetails
          ticket={selectedTicket}
          loading={ticketDetailsLoading}
          error={ticketDetailsError}
          setError={setTicketDetailsError}
          onAddComment={handleAddAdminComment}
          onClose={() => {
            setSelectedTicketId(null);
            setSelectedTicket(null);
            setTicketDetailsError("");
          }}
          role="support_staff"
          onUpdateStatus={handleAdminStatusUpdate}
        />
      )}
    </main>
  );
}

export default AdminPage;