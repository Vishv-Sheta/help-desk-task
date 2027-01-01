import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { Eye, CheckCircle, X } from "lucide-react";

import TicketDetails from "../components/TicketDetails";
import List from "../components/List";

import { getStaffQueue, getStaffQueueTicket, claimStaffTicket, getStaffTickets, getStaffTicket, getSharedTickets, addStaffComment, updateStaffTicketStatus, getSharedTicket } from "../api";

import type { Ticket, TicketPriority, TicketStatus } from "../types";

import "../App.css";

type StaffView = "queue" | "assigned" | "shared";

function StaffPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { ticketId } = useParams();

  const view: StaffView = location.pathname.startsWith("/staff/shared") ? "shared" : location.pathname.startsWith("/staff/assigned") ? "assigned" : "queue";
  const parsedTicketId = ticketId ? Number(ticketId) : null;
  const selectedTicketId = parsedTicketId !== null && Number.isInteger(parsedTicketId) && parsedTicketId > 0 ? parsedTicketId : null;

  const [queueTickets, setQueueTickets] = useState<Ticket[]>([]);
  const [assignedTickets, setAssignedTickets] = useState<Ticket[]>([]);
  const [sharedTickets, setSharedTickets] = useState<Ticket[]>([]);

  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "all">("all");
  const [prioritySort, setPrioritySort] = useState<"none" | "high" | "low">("none");

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [claimingId, setClaimingId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [detailsError, setDetailsError] = useState("");

  async function loadQueue() {
    try {
      setLoading(true);
      setError("");

      const data = await getStaffQueue();
      setQueueTickets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ticket queue.");
    } finally {
      setLoading(false);
    }
  }

  async function loadAssignedTickets() {
    try {
      setLoading(true);
      setError("");

      const data = await getStaffTickets();
      setAssignedTickets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load assigned tickets.");
    } finally {
      setLoading(false);
    }
  }

  async function loadSharedTickets() {
    try {
      setLoading(true);
      setError("");

      const data = await getSharedTickets();
      setSharedTickets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shared tickets.");
    } finally {
      setLoading(false);
    }
  }

  // Load the appropriate ticket list whenever the route changes.
  useEffect(() => {
    if (view === "queue") {
      void loadQueue();
    } else if (view === "assigned") {
      void loadAssignedTickets();
    } else {
      void loadSharedTickets();
    }
  }, [view]);

  // Load the selected ticket using its ID from the URL.
  useEffect(() => {
    let active = true;

    if (selectedTicketId === null) {
      setSelectedTicket(null);
      setDetailsError("");
      setDetailsLoading(false);
      return;
    }

    async function loadSelectedTicket() {
      try {
        setDetailsLoading(true);
        setDetailsError("");
        const ticket =
          view === "queue"
            ? await getStaffQueueTicket(selectedTicketId!)
            : view === "assigned"
              ? await getStaffTicket(selectedTicketId!)
              : await getSharedTicket(selectedTicketId!);

        if(active) setSelectedTicket(ticket);
      } catch (err) {
        if(active) {
          setDetailsError(err instanceof Error ? err.message : "Failed to load ticket details.");
        }
      } finally {
        if(active) setDetailsLoading(false);
      }
    }

    void loadSelectedTicket();

    return () => {
      active = false;
    };
  }, [selectedTicketId, view]);

  const displayedTickets = useMemo(() => {
    const source = view === "queue" ? queueTickets : view === "assigned" ? assignedTickets : sharedTickets;

    const priorityOrder = { high: 3, medium: 2, low: 1 };

    return [...source]
      .filter((ticket) => {
        const searchValue = search.trim().toLowerCase();

        const matchesSearch =
          ticket.title.toLowerCase().includes(searchValue) ||
          ticket.requester.name.toLowerCase().includes(searchValue) ||
          ticket.requester.email.toLowerCase().includes(searchValue);

        const matchesStatus =
          view === "queue" ||
          statusFilter === "all" ||
          ticket.status === statusFilter;

        const matchesPriority =
          priorityFilter === "all" || ticket.priority === priorityFilter;

        return matchesSearch && matchesStatus && matchesPriority;
      })
      .sort((a, b) => {
        if (prioritySort === "none") return 0;

        const difference = priorityOrder[a.priority] - priorityOrder[b.priority];

        return prioritySort === "high" ? -difference : difference;
      });
  }, [
    queueTickets,
    assignedTickets,
    sharedTickets,
    view,
    search,
    statusFilter,
    priorityFilter,
    prioritySort,
  ]);

  async function handleClaim(ticketId: number) {
    try {
      setClaimingId(ticketId);
      setError("");
      setDetailsError("");

      const newTicket = await claimStaffTicket(ticketId);

      setQueueTickets((current) =>
        current.filter((ticket) => ticket.id !== ticketId),
      );
      
      setAssignedTickets((current) => [newTicket, ...current.filter((ticket) => ticket.id !== ticketId)]);

      // Preserve the opened ticket if the claim came from its details page.
      if (selectedTicketId === ticketId) {
        navigate(`/staff/assigned/${ticketId}`);
      } else {
        navigate("/staff/assigned");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to claim ticket.");

      // Refresh the queue in case another staff member claimed the ticket.
      try {
        const data = await getStaffQueue();
        setQueueTickets(data);
      } catch {
        // Keep the original claim error visible.
      }
    } finally {
      setClaimingId(null);
    }
  }

  async function handleAddComment(ticketId: number, content: string): Promise<boolean> {
    try {
      setDetailsError("");

      const newComment = await addStaffComment(ticketId, content);

      setSelectedTicket((current) => {
        if(!current || current.id !== ticketId) return current;
        return {
            ...current,
            comments: [newComment, ...(current.comments ?? [])],
        };
      });

      return true;
    } catch (err) {
      setDetailsError(err instanceof Error ? err.message : "Failed to add comment.");
      return false;
    }
  }

  async function handleUpdateStatus(
    ticketId: number,
    status: TicketStatus,
  ): Promise<boolean> {
    if (view === "queue") return false;

    try {
      setDetailsError("");

      const updatedTicket = await updateStaffTicketStatus(ticketId, status);

      setSelectedTicket(updatedTicket);

      setAssignedTickets((current) =>
        current.map((ticket) =>
          ticket.id === ticketId ? updatedTicket : ticket,
        ),
      );

      return true;
    } catch (err) {
      setDetailsError(err instanceof Error ? err.message : "Failed to update ticket status.");

      return false;
    }
  }

  function closeDetails() {
    navigate(`/staff/${view}`);
    setSelectedTicket(null);
    setDetailsError("");
  }

  return (
    <div className="container">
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

      {selectedTicketId !== null ? (
        <>
          {view === "queue" && (
            <div className="header-actions">
              <button
                type="button"
                disabled={claimingId === selectedTicketId || detailsLoading || !selectedTicket}
                onClick={() => void handleClaim(selectedTicketId)}
              >
                <CheckCircle size={15} />
                {claimingId === selectedTicketId ? "Claiming..." : "Claim Ticket"}
              </button>
            </div>
          )}

          <TicketDetails
            ticket={selectedTicket}
            loading={detailsLoading}
            error={detailsError}
            setError={setDetailsError}
            onAddComment={handleAddComment}
            onUpdateStatus={handleUpdateStatus}
            onClose={closeDetails}
            role="staff"
            readOnly={view === "queue"}
            canAccessInternalDiscussion={view === "assigned" || view === "shared"}
          />
        </>
      ) : (
        <section className="ticket-list-section">
          <div className="section-heading">
            <div>
              <h2>Tickets Management</h2>
              <p>
                {view === "queue"
                  ? `Unassigned Tickets: ${queueTickets.length}`
                  : view === "assigned"
                     ? `My Assigned Tickets: ${assignedTickets.length}`
                     : `Shared Tickets: ${sharedTickets.length}`}
              </p>
            </div>
          </div>

          <div className="filters">
            <input
              type="search"
              placeholder="Search by title or requester..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {view === "assigned" && (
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
            )}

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
            key={`${view}-${search}-${statusFilter}-${priorityFilter}-${prioritySort}`}
            items={displayedTickets}
            keyExtractor={(ticket) => ticket.id}
            loading={loading}
            loadingText="Loading tickets..."
            emptyTitle={
              view === "queue"
                ? "No unassigned tickets"
                : view === "assigned"
                  ? "No assigned tickets"
                  : "No shared tickets"
            }
            emptyMessage={
              view === "queue"
                ? "New eligible customer tickets will appear here."
                : view === "assigned"
                  ? "Claim tickets from the queue to see them here."
                  : "Tickets shared with you by other staff members will appear here."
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
                {view === "shared" && <th>Assigned to</th>}
                <th colSpan={view === "queue" ? 2 : 1}>Actions</th>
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
                {view === "shared" && (
                  <td>
                    <span>
                      {ticket.resolver?.name ?? "NA"}
                    </span>
                  </td>
                )}
                {view === "queue" && (
                  <td>
                    <div className="customer-actions">
                      <button
                        type="button"
                        className="customer-action-button restore"
                        disabled={claimingId === ticket.id}
                        onClick={() => void handleClaim(ticket.id)}
                        title="Claim ticket"
                        aria-label={`Claim ticket ${ticket.title}, by ${ticket.requester.name}`}
                      >
                        <CheckCircle size={16} />
                      </button>
                    </div>
                  </td>
                )}
                <td>
                  <div className="customer-actions">
                    <button
                      type="button"
                      className="customer-action-button view"
                      onClick={() =>
                        navigate(`/staff/${view}/${ticket.id}`)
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
    </div>
  );
}

export default StaffPage;