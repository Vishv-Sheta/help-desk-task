
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Eye, X } from "lucide-react";

import TicketDetails from "../components/TicketDetails";
import List from "../components/List";

import { getAdminTickets, getAdminCustomerTicket, updateAdminTicketStatus, type AdminTicket} from "../api";

import type { Ticket, TicketPriority, TicketStatus } from "../types";

import "../App.css";

function AdminTicketsPage() {
  const navigate = useNavigate();
  const { ticketId } = useParams();

  const parsedTicketId = ticketId ? Number(ticketId) : null;

  const selectedTicketId =
    parsedTicketId !== null &&
    Number.isInteger(parsedTicketId) &&
    parsedTicketId > 0
      ? parsedTicketId
      : null;

  const [tickets, setTickets] = useState<AdminTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "all">("all");
  const [prioritySort, setPrioritySort] = useState<"none" | "high" | "low">("none");

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");
  const [detailsError, setDetailsError] = useState("");

  useEffect(() => {
    async function loadTickets() {
      try {
        setLoading(true);
        setError("");

        const data = await getAdminTickets();
        setTickets(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load tickets.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadTickets();
  }, []);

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

        const ticket = tickets.find(
          (item) => item.id === selectedTicketId,
        );

        if (!ticket) {
          throw new Error("Ticket not found.");
        }

        const data = await getAdminCustomerTicket(
          ticket.customerId,
          selectedTicketId!,
        );

        if (active) {
          setSelectedTicket(data);
        }
      } catch (err) {
        if (active) {
          setDetailsError(
            err instanceof Error
              ? err.message
              : "Failed to load ticket details.",
          );
        }
      } finally {
        if (active) {
          setDetailsLoading(false);
        }
      }
    }

    if (!loading) {
      void loadTicket();
    }

    return () => {
      active = false;
    };
  }, [selectedTicketId, tickets, loading]);

  const priorityOrder = { high: 3, medium: 2, low: 1 };

  const displayedTickets = useMemo(() => {
    return [...tickets]
      .filter((ticket) => {
        const query = search.trim().toLowerCase();

        const matchesSearch =
          ticket.title.toLowerCase().includes(query) ||
          ticket.requester.name.toLowerCase().includes(query) ||
          ticket.requester.email.toLowerCase().includes(query);

        const matchesStatus =
          statusFilter === "all" || ticket.status === statusFilter;

        const matchesPriority =
          priorityFilter === "all" || ticket.priority === priorityFilter;

        return matchesSearch && matchesStatus && matchesPriority;
      })
      .sort((a, b) => {
        if (prioritySort === "none") return 0;

        const difference =
          priorityOrder[a.priority] - priorityOrder[b.priority];

        return prioritySort === "high" ? -difference : difference;
      });
  }, [tickets, search, statusFilter, priorityFilter, prioritySort]);

  async function handleUpdateStatus( ticketId: number, status: TicketStatus ): Promise<boolean> {
    try {
        setDetailsError("");

        const adminTicket = tickets.find((ticket) => ticket.id === ticketId);

        if (!adminTicket) {
            setDetailsError("Ticket not found.");
            return false;
        }

        const updatedTicket = await updateAdminTicketStatus(adminTicket.customerId, ticketId, status);

        setSelectedTicket(updatedTicket);

        setTickets((current) =>
            current.map((ticket) =>
                ticket.id === ticketId ? { ...ticket, status: updatedTicket.status } : ticket,
            ),
        );

        return true;
    } catch (err) {
        setDetailsError(err instanceof Error ? err.message : "Failed to update ticket status.");
        return false;
    }
  }

  function closeDetails() {
    navigate("/admin/tickets");
    setSelectedTicket(null);
    setDetailsError("");
  }

  return (
    <>
      {selectedTicketId !== null ? (
        <TicketDetails
          ticket={selectedTicket}
          loading={detailsLoading}
          error={detailsError}
          setError={setDetailsError}
          onClose={closeDetails}
          role="admin"
          onUpdateStatus={handleUpdateStatus}
          canAccessInternalDiscussion={true}
        />
      ) : (
        <section className="ticket-list-section">
          <div className="section-heading">
            <div>
              <h2>All Tickets</h2>
              <p>Total Ticket Count: {tickets.length}</p>
            </div>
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

          <div className="filters">
            <input
              type="search"
              placeholder="Search tickets or customers..."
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
            key={`${search}-${statusFilter}-${priorityFilter}-${prioritySort}`}
            items={displayedTickets}
            keyExtractor={(ticket) => ticket.id}
            loading={loading}
            loadingText="Loading tickets..."
            emptyTitle="No tickets found"
            emptyMessage={
              search || statusFilter !== "all" || priorityFilter !== "all"
                ? "Try changing your search or filters."
                : "There are no tickets yet."
            }
            variant="table"
            pageSize={8}
            headers={
              <tr>
                <th>Title</th>
                <th>Created At</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Customer</th>
                <th>Actions</th>
              </tr>
            }
            renderItem={(ticket) => (
              <>
                <td className="name-cell">{ticket.title}</td>
                <td>
                  {new Date(ticket.createdAt).toLocaleDateString("en-In", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
                <td>
                  <span className={`priority ${ticket.priority}`}>
                    {ticket.priority}
                  </span>
                </td>
                <td>
                  <span className={`status ${ticket.status}`}>
                    {ticket.status.replace("_", " ")}
                  </span>
                </td>
                <td>
                  <span>
                    {ticket.requester.name}
                  </span>
                </td>
                <td>
                  <div className="customer-actions">
                    <button
                      type="button"
                      className="customer-action-button view"
                      onClick={() =>
                        navigate(`/admin/tickets/${ticket.id}`)
                      }
                      title="View ticket"
                      aria-label={`View ticket ${ticket.title}, by ${ticket.requester.name}`}
                    >
                      <Eye size={16} />
                    </button>
                  </div>
                </td>
              </>
            )}
          />
        </section>
      )}
    </>
  );
}

export default AdminTicketsPage;
