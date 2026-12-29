import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Plus, Eye, ArrowLeft, Mail, Ticket as TicketIcon, TicketPlus, X, Pencil, UserX, UserCheck } from "lucide-react";

import Modal from "../components/Modal";
import TicketDetails from "../components/TicketDetails";
import List from "../components/List";

import { getAdminCustomers, getAdminCustomerTickets, getAdminCustomerTicket, createAdminCustomerTicket, addAdminComment, updateAdminTicketStatus, type AdminCustomer, updateAdminCustomer, restoreAdminCustomer, deactivateAdminUser } from "../api";

import type { Ticket, TicketStatus, TicketPriority } from "../types";

import { useDashboardPanel } from "../context/DashboardPanelContext";

import "../App.css";

const initialForm = {
  title: "",
  description: "",
  priority: "medium" as TicketPriority,
};

const initialCustomerEditForm = {
  name: "",
  email: "",
  password: "",
};

function AdminPage() {
  const { activePanelId } = useDashboardPanel();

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

  const [editingCustomer, setEditingCustomer] = useState<AdminCustomer | null>(null);
  const [customerEditForm, setCustomerEditForm] = useState(initialCustomerEditForm);
  const [customerActionLoading, setCustomerActionLoading] = useState(false);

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

  function handleFormChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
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

  // async function handleAddAdminComment(ticketId: number, content: string): Promise<boolean> {
  //   if (!selectedCustomer) return false;

  //   try {
  //     const newComment = await addAdminComment(selectedCustomer.id, ticketId, content);

  //     setSelectedTicket((current) => {
  //       if(!current || current.id !== ticketId) return current;
  //       return {
  //         ...current,
  //         comments: [newComment, ...(current.comments ?? [])],
  //       }
  //     });
  //     return true;
  //   } catch (err) {
  //     setTicketDetailsError(err instanceof Error ? err.message : "Failed to add comment");
  //     return false;
  //   }
  // }

  function openCreateForm(customer: AdminCustomer) {
    closeEditCustomer();
    setCreateTicketCustomer(customer);
    setForm(initialForm);
    setShowCreateForm(true);
  }

  function closeCreateForm() {
    setShowCreateForm(false);
    setCreateTicketCustomer(null);
    setForm(initialForm);
    setError("");
  }

  function openEditCustomer(customer: AdminCustomer) {
    closeCreateForm();
    setEditingCustomer(customer);
    setCustomerEditForm({
      name: customer.name,
      email: customer.email,
      password: "",
    });
  }

  function closeEditCustomer() {
    setEditingCustomer(null);
    setCustomerEditForm(initialCustomerEditForm);
    setError("");
  }

  async function handleEditCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingCustomer) return;

    if (customerEditForm.name.trim().length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEditForm.email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    if (customerEditForm.password.length > 0 && customerEditForm.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setCustomerActionLoading(true);
      setError("");

      const updatedCustomer = await updateAdminCustomer(editingCustomer.id, {
        name: customerEditForm.name.trim(),
        email: customerEditForm.email.trim(),
        ...(customerEditForm.password
          ? { password: customerEditForm.password }
          : {}),
      });

      setCustomers((current) =>
        current.map((customer) =>
          customer.id === updatedCustomer.id
            ? { ...customer, ...updatedCustomer, ticketCount: customer.ticketCount }
            : customer,
        ),
      );

      closeEditCustomer();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update customer.");
    } finally {
      setCustomerActionLoading(false);
    }
  }

  async function handleCustomerStatusChange(customer: AdminCustomer) {
    const action = customer.is_active ? "deactivate" : "restore";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${customer.name}'s account?`,
    );

    if (!confirmed) return;

    try {
      setCustomerActionLoading(true);
      setError("");

      if (customer.is_active) {
        await deactivateAdminUser(customer.id);

        setCustomers((current) =>
          current.map((item) =>
            item.id === customer.id
              ? { ...item, is_active: false }
              : item,
          ),
        );
      } else {
        const restoredCustomer = await restoreAdminCustomer(customer.id);

        setCustomers((current) =>
          current.map((item) =>
            item.id === customer.id
              ? { ...item, ...restoredCustomer, is_active: true }
              : item,
          ),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} customer.`);
    } finally {
      setCustomerActionLoading(false);
    }
  }

  function renderCustomerList(items: AdminCustomer[], emptyMessage: string) {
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
            <th>Status</th>
            <th colSpan={3}>Actions</th>
          </tr>
        }
        renderItem={(customer) => (
          <>
            <td className="name-cell">{customer.name}</td>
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
              <span className={`account-status ${customer.is_active ? "active" : "inactive"}`}>
                {customer.is_active ? "Active" : "Inactive"}
              </span>
            </td>

            <td>
              <div className="customer-actions">
                <button
                  type="button"
                  className={`customer-action-button ${customer.is_active ? "deactivate" : "restore"}`}
                  onClick={() => void handleCustomerStatusChange(customer)}
                  disabled={customerActionLoading}
                  title={customer.is_active ? "Deactivate customer" : "Restore customer"}
                  aria-label={`${customer.is_active ? "Deactivate" : "Restore"} ${customer.name}`}
                >
                  {customer.is_active ? <UserX size={16} /> : <UserCheck size={16} />}
                </button>
              </div>
            </td>

            <td>
              <div className="customer-actions">
                {customer.ticketCount > 0 ? (
                  <button
                    type="button"
                    className="customer-action-button view"
                    onClick={() => {
                      closeCreateForm();
                      closeEditCustomer();
                      navigate(`/admin/customers/${customer.id}`);
                    }}
                    title="View tickets"
                    aria-label={`View tickets for ${customer.name}`}
                  >
                    <Eye size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="customer-action-button view"
                    disabled={activePanelId === `create-ticket-${customer.id}`}
                    onClick={() => openCreateForm(customer)}
                    title="Create ticket"
                    aria-label={`Create ticket for ${customer.name}`}
                  >
                    <Plus size={16} />
                  </button>
                )}
              </div>
            </td>

            <td>
              <div className="customer-actions">
                <button
                  type="button"
                  className="customer-action-button edit"
                  onClick={() => openEditCustomer(customer)}
                  disabled={ customerActionLoading || activePanelId === `edit-customer-${customer.id}` }
                  title="Edit customer"
                  aria-label={`Edit ${customer.name}`}
                >
                  <Pencil size={16} />
                </button>
              </div>
            </td>
          </>
        )}
      />
    );
  }

  return (
    <>
      {error && !showCreateForm && !editingCustomer && (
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
          loading={ticketDetailsLoading}
          error={ticketDetailsError}
          setError={setTicketDetailsError}
          // onAddComment={handleAddAdminComment}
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
            {sortedCustomers.length > 0 ? (
              <section className="customer-group">
                {renderCustomerList(
                  sortedCustomers,
                  "No customers found.",
                )}
              </section>
            ) : (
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
          panelId={`create-ticket-${createTicketCustomer.id}`}
          title="Create a Ticket"
          subtitle={`Create a support request for ${createTicketCustomer.name}.`}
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

      {editingCustomer && (
        <Modal
          panelId={`edit-customer-${editingCustomer.id}`}
          title="Edit Customer"
          subtitle={`Update the account details for ${editingCustomer.name}.`}
          onClose={closeEditCustomer}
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

          <form
            onSubmit={handleEditCustomer}
            noValidate
          >
            <div className="form-group">
              <label htmlFor="customer-name">Name</label>
              <input
                id="customer-name"
                value={customerEditForm.name}
                onChange={(event) =>
                  setCustomerEditForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="customer-email">Email</label>
              <input
                id="customer-email"
                type="email"
                value={customerEditForm.email}
                onChange={(event) =>
                  setCustomerEditForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="customer-password">New Password</label>
              <input
                id="customer-password"
                type="password"
                value={customerEditForm.password}
                onChange={(event) =>
                  setCustomerEditForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
                placeholder="Leave blank to keep current password"
              />
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeEditCustomer}
              >
                Cancel
              </button>

              <button type="submit" disabled={customerActionLoading}>
                {customerActionLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export default AdminPage;