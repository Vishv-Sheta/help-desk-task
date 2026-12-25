import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Plus, Eye, ArrowLeft, Mail, Ticket as TicketIcon, TicketPlus, X } from "lucide-react";

import AdminLayout from "../components/AdminLayout";
import Modal from "../components/Modal";
import TicketDetails from "../components/TicketDetails";
import List from "../components/List";

import { getAdminCustomers, getAdminCustomerTickets, getAdminCustomerTicket, createAdminCustomerTicket, addAdminComment, updateAdminTicketStatus, type AdminCustomer } from "../api";

import type { Ticket, TicketStatus, TicketPriority } from "../types";

import "../App.css";

const initialForm = {
  title: "",
  description: "",
  priority: "medium" as TicketPriority,
};

function AdminPage() {
  const navigate = useNavigate();
  const { customerId, ticketId } = useParams();

  const parsedCustomerId = customerId ? Number(customerId) : null;
  const selectedCustomerId =
    parsedCustomerId !== null &&
    Number.isInteger(parsedCustomerId) &&
    parsedCustomerId > 0
      ? parsedCustomerId
      : null;

  const parsedTicketId = ticketId ? Number(ticketId) : null;
  const selectedTicketId =
    parsedTicketId !== null &&
    Number.isInteger(parsedTicketId) &&
    parsedTicketId > 0
      ? parsedTicketId
      : null;

  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [customerSort, setCustomerSort] = useState("most");

  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketStatusFilter, setTicketStatusFilter] = useState<TicketStatus | "all">("all");
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<TicketPriority | "all">("all");
  const [ticketPrioritySort, setTicketPrioritySort] = useState<"none" | "high" | "low">("none");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createTicketCustomer, setCreateTicketCustomer] = useState<AdminCustomer | null>(null);

  const [customersLoading, setCustomersLoading] = useState(true);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [ticketDetailsLoading, setTicketDetailsLoading] = useState(false);
  const [ticketDetailsError, setTicketDetailsError] = useState("");

  const [error, setError] = useState("");

  const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId) ?? null;

  async function loadCustomers() {
    try {
      setCustomersLoading(true);
      setError("");

      const data = await getAdminCustomers();
      setCustomers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load customers.");
    } finally {
      setCustomersLoading(false);
    }
  }

  useEffect(() => {
    void loadCustomers();
  }, []);

  async function loadCustomerTickets(customerId: number) {
    try {
      setTicketsLoading(true);
      setError("");

      const data = await getAdminCustomerTickets(customerId);
      setTickets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load customer tickets.");
      setTickets([]);
    } finally {
      setTicketsLoading(false);
    }
  }

  useEffect(() => {
    if (selectedCustomerId === null) {
      setTickets([]);
      return;
    }
    void loadCustomerTickets(selectedCustomerId);
  }, [selectedCustomerId]);

  const filteredCustomers = customers.filter((customer) => {
    const query = search.trim().toLowerCase();

    return (
      customer.name.toLowerCase().includes(query) ||
      customer.email.toLowerCase().includes(query)
    );
  });

  const sortedCustomers = [...filteredCustomers].sort((a, b) => {
    if (customerSort === "most") return b.ticketCount - a.ticketCount;
    if (customerSort === "least") return a.ticketCount - b.ticketCount;
    if (customerSort === "newest") return b.id - a.id;
    return a.name.localeCompare(b.name);
  });

  const customersWithTickets = sortedCustomers.filter(
    (customer) => customer.ticketCount > 0,
  );

  const customersWithoutTickets = sortedCustomers.filter(
    (customer) => customer.ticketCount === 0,
  );

  const priorityOrder = { high: 3, medium: 2, low: 1 };

  const displayedTickets = [...tickets]
    .filter((ticket) => {
      const query = ticketSearch.trim().toLowerCase();

      const matchesSearch =
        !query ||
        ticket.title.toLowerCase().includes(query) ||
        ticket.description.toLowerCase().includes(query);

      const matchesStatus =
        ticketStatusFilter === "all" ||
        ticket.status === ticketStatusFilter;

      const matchesPriority =
        ticketPriorityFilter === "all" ||
        ticket.priority === ticketPriorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    })
    .sort((a, b) => {
      if (ticketPrioritySort === "none") return 0;

      const difference = priorityOrder[a.priority] - priorityOrder[b.priority];

      return ticketPrioritySort === "high" ? -difference : difference;
    });

  function handleFormChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleCreateTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!createTicketCustomer) return;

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

      const newTicket = await createAdminCustomerTicket(createTicketCustomer.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
      });

      setForm(initialForm);
      setShowCreateForm(false);

      if (selectedCustomer?.id === createTicketCustomer.id) {
        setTickets((current) => [newTicket, ...current]);
      }
      setCustomers((currentCustomers) =>
        currentCustomers.map((current) => {
          if(!current || current.id !== createTicketCustomer.id) return current;
          return {
              ...current,
              ticketCount: (current.ticketCount ?? 0) + 1,
          }
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  // Fetch ticket details using the customer and ticket IDs from the URL.
  useEffect(() => {
    let active = true;

    if (!selectedCustomer || selectedTicketId === null) {
      setSelectedTicket(null);
      setTicketDetailsError("");
      setTicketDetailsLoading(false);
      return;
    }

    async function loadTicketDetails() {
      try {
        setTicketDetailsLoading(true);
        setTicketDetailsError("");

        const ticket = await getAdminCustomerTicket(
          selectedCustomer!.id,
          selectedTicketId!,
        );

        if (active) {
          setSelectedTicket(ticket);
        }
      } catch (err) {
        if (active) {
          setSelectedTicket(null);
          setTicketDetailsError(
            err instanceof Error
              ? err.message
              : "Failed to load ticket details.",
          );
        }
      } finally {
        if (active) {
          setTicketDetailsLoading(false);
        }
      }
    }

    void loadTicketDetails();

    return () => {
      active = false;
    };
  }, [selectedCustomer, selectedTicketId]);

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
    } catch (err) {
      setTicketDetailsError(err instanceof Error ? err.message : "Failed to update status");
      return false;
    }
  }

  async function handleAddAdminComment(ticketId: number, content: string): Promise<boolean> {
    if (!selectedCustomer) return false;

    try {
      const newComment = await addAdminComment(selectedCustomer.id, ticketId, content);

      setSelectedTicket((current) => {
        if(!current || current.id !== ticketId) return current;
        return {
          ...current,
          comments: [newComment, ...(current.comments ?? [])],
        }
      });
      return true;
    } catch (err) {
      setTicketDetailsError(err instanceof Error ? err.message : "Failed to add comment");
      return false;
    }
  }

  function openCreateForm(customer: AdminCustomer) {
    setCreateTicketCustomer(customer);
    setForm(initialForm);
    setError("");
    setShowCreateForm(true);
  }

  function closeCreateForm() {
    setShowCreateForm(false);
    setCreateTicketCustomer(null);
    setForm(initialForm);
    setError("");
  }

  function renderCustomerList(items: AdminCustomer[], emptyMessage: string, actionMessage: "view" | "create" = "view") {
    return (
      <List
        key={`${search}-${customerSort}-${items.length}-${items[0]?.id ?? "empty"}`}
        items={items}
        keyExtractor={(customer) => customer.id}
        loading={customersLoading}
        loadingText="Loading customers..."
        emptyTitle="No customers found"
        emptyMessage={emptyMessage}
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
            <td>
              {new Date(customer.created_at).toLocaleDateString("en-In", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </td>
            <td>
              <span className="ticket-count">
                {customer.ticketCount}
              </span>
            </td>
            <td>
              {actionMessage === "view" ? (
                <button
                  type="button"
                  className="secondary-button view-ticket-button"
                  onClick={() => navigate(`/admin/customers/${customer.id}`)}
                >
                  <Eye size={15} /> View
                </button>
              ) : (
                <button
                  type="button"
                  className="secondary-button view-ticket-button"
                  onClick={() => openCreateForm(customer)}
                >
                  <Plus size={16} /> Create
                </button>
              )}
            </td>
          </>
        )}
      />
    );
  }

  return (
    <AdminLayout>
      {error && !showCreateForm && (
        <div className="error-message">
          {error}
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
          loading={ticketDetailsLoading}
          error={ticketDetailsError}
          setError={setTicketDetailsError}
          onAddComment={handleAddAdminComment}
          onClose={() => {
            navigate(`/admin/customers/${selectedCustomer!.id}`);
            setSelectedTicket(null);
            setTicketDetailsError("");
          }}
          role="admin"
          onUpdateStatus={handleAdminStatusUpdate}
        />
      ) : !selectedCustomer ? (
        <section className="ticket-list-section">
          <div className="section-heading">
            <div>
              <h2>Registered Customers</h2>
            </div>
            <div className="customer-total">
              <span>Total Customers</span>
              <strong>{customers.length}</strong>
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

          <div className="customer-groups">
            {customersWithTickets.length > 0 && (
              <section className="customer-group">
                <div className="customer-group-heading">
                  <div>
                    <h3>Customers with tickets</h3>
                  </div>
                  <span className="group-count">Customer Count: {customersWithTickets.length}</span>
                </div>

                {renderCustomerList(
                  customersWithTickets,
                  "No customers with tickets found.",
                )}
              </section>
            )}

            {customersWithoutTickets.length > 0 && (
              <section className="customer-group">
                <div className="customer-group-heading">
                  <div>
                    <h3>Customers without tickets</h3>
                  </div>
                  <span className="group-count">Customer Count: {customersWithoutTickets.length}</span>
                </div>

                {renderCustomerList(
                  customersWithoutTickets,
                  "No customers without tickets found.",
                  "create",
                )}
              </section>
            )}

            {!(sortedCustomers.length > 0) && (
              <section className="customer-group">
                <div className="customer-group-heading">
                  <div>
                    <h3>No Registered Customers found for this filter.</h3>
                    <p>Kindly try to change filtering</p>
                  </div>
                </div>
              </section>
            )}
          </div>
        </section>
      ) : (
        <section className="ticket-list-section">
          <div className="section-heading admin-customer-heading">
            <div>
              <button
                type="button"
                className="back-button"
                onClick={() => navigate("/admin/customers")}
              >
                <ArrowLeft size={15} /> All Customers
              </button>

              <h2>{selectedCustomer.name}</h2>

              <div className="customer-summary">
                <span>
                  <Mail size={14} /> {selectedCustomer.email}
                </span>

                <span>
                  <TicketIcon size={14} />{tickets.length} tickets
                </span>
              </div>
            </div>

            <div className="header-actions">
              <button
                type="button"
                onClick={() => openCreateForm(selectedCustomer)}
              >
                <TicketPlus size={16} /> Create
              </button>
            </div>
          </div>

          <div className="filters">
            <input
              type="search"
              placeholder="Search tickets..."
              value={ticketSearch}
              onChange={(event) => setTicketSearch(event.target.value)}
            />

            <select
              value={ticketStatusFilter}
              onChange={(event) =>
                setTicketStatusFilter(event.target.value as TicketStatus | "all")
              }
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              value={ticketPriorityFilter}
              onChange={(event) =>
                setTicketPriorityFilter(event.target.value as TicketPriority | "all")
              }
            >
              <option value="all">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              value={ticketPrioritySort}
              onChange={(event) =>
                setTicketPrioritySort(event.target.value as "none" | "high" | "low")
              }
            >
              <option value="none">Default order</option>
              <option value="high">Priority: High to Low</option>
              <option value="low">Priority: Low to High</option>
            </select>
          </div>

          <List
            key={`${selectedCustomer.id}-${ticketSearch}-${ticketStatusFilter}-${ticketPriorityFilter}-${ticketPrioritySort}`}
            items={displayedTickets}
            keyExtractor={(ticket) => ticket.id}
            loading={ticketsLoading}
            loadingText="Loading tickets..."
            emptyTitle="No tickets found"
            emptyMessage={
              ticketSearch || ticketStatusFilter !== "all" || ticketPriorityFilter !== "all"
                ? "Try changing your search or filters."
                : "This customer has not created any tickets yet."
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

                  <button type="button" className="secondary-button view-ticket-button" onClick={() => navigate(`/admin/customers/${selectedCustomer!.id}/tickets/${ticket.id}`)}>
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
      )}

      {showCreateForm && createTicketCustomer && (
        <Modal
          title="Create a Ticket"
          subtitle={`Create a support request for ${createTicketCustomer.name}.`}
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
    </AdminLayout>
  );
}

export default AdminPage;