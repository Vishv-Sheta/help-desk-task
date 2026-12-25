import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { UserPlus, X, ArrowLeft, Eye } from "lucide-react";

import List from "../components/List";

import { getAdminStaff, getAdminStaffAssignedTickets, type AdminStaff, type AdminStaffTicket } from "../api";

import "../App.css";

type StaffSort = "newest" | "oldest" | "name";

function AdminStaffPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { staffId } = useParams();

  const [staff, setStaff] = useState<AdminStaff[]>([]);
  const [tickets, setTickets] = useState<AdminStaffTicket[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<StaffSort>("newest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [success, setSuccess] = useState(
    (location.state as { success?: string } | null)?.success ?? "",
  );

  const selectedStaff = staff.find(
    (member) => member.id === Number(staffId),
  );

  useEffect(() => {
    if (success) {
      navigate(location.pathname, {
        replace: true,
        state: null,
      });
    }
  }, []);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError("");

        const data = await getAdminStaff();
        setStaff(data);
        if(staffId) {
          const ticketData = await getAdminStaffAssignedTickets(Number(staffId));
          setTickets(ticketData);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load staff data.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [staffId]);

  const displayedStaff = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = staff.filter(
      (member) =>
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query),
    );

    return [...filtered].sort((a, b) => {
      if (sort === "name") {
        return a.name.localeCompare(b.name);
      }

      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();

      return sort === "newest" ? dateB - dateA : dateA - dateB;
    });
  }, [staff, search, sort]);

  if (staffId) {
    return (
      <>
        <section className="ticket-list-section">
          <div className="section-heading">
            <div>
              <h2>{selectedStaff?.name ?? "Staff Details"}</h2>
              <p>{selectedStaff?.email ?? "Loading staff information..."}</p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/admin/staff")}
            >
              <ArrowLeft size={16} />
              Back to Staff
            </button>
          </div>
          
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

          <h3>Assigned Tickets</h3>

          <List
            items={tickets}
            keyExtractor={(ticket) => ticket.id}
            loading={loading}
            loadingText="Loading assigned tickets..."
            emptyTitle="No assigned tickets"
            emptyMessage="This staff member has no assigned tickets."
            pageSize={8}
            variant="table"
            headers={
              <tr>
                <th>Ticket</th>
                <th>Requester</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Created On</th>
              </tr>
            }
            renderItem={(ticket) => (
              <>
                <td>{ticket.title}</td>
                <td>{ticket.requester.name}</td>
                <td>{ticket.priority}</td>
                <td>
                  <span className={`status ${ticket.status}`}>
                    {ticket.status.replace("_", " ")}
                  </span>
                </td>
                <td>
                  {new Date(ticket.created_at).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
              </>
            )}
          />
        </section>
      </>
    );
  }

  return (
    <>
      <section className="ticket-list-section">
        <div className="section-heading">
          <div>
            <h2>Registered Staff</h2>
            <p>Manage support staff accounts.</p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/admin/staff/create")}
          >
            <UserPlus size={16} />
            Create Staff
          </button>
        </div>

        {success && (
          <div className="success-message">
            {success}
            <button
              type="button"
              className="success-close"
              onClick={() => setSuccess("")}
              aria-label="Dismiss success message"
            >
              <X size={15} />
            </button>
          </div>
        )}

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

        <div className="filters">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email..."
          />

          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as StaffSort)}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">Name (A-Z)</option>
          </select>
        </div>

        <List
          items={displayedStaff}
          keyExtractor={(member) => member.id}
          loading={loading}
          loadingText="Loading staff..."
          emptyTitle="No staff found"
          emptyMessage={
            search
              ? "Try changing your search."
              : "Create a staff account to get started."
          }
          pageSize={8}
          variant="table"
          headers={
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Assigned Tickets</th>
              <th>Registered On</th>
              <th>Action</th>
            </tr>
          }
          renderItem={(member) => (
            <>
              <td>{member.name}</td>
              <td>{member.email}</td>
              <td>
                <span className="ticket-count">
                  {member._count.assigned_tickets}
                </span>
              </td>
              <td>
                {new Date(member.created_at).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </td>
              <td>
                <button
                  type="button"
                  className="secondary-button view-ticket-button"
                  onClick={() => navigate(`/admin/staff/${member.id}`)}
                >
                  <Eye size={15} /> View
                </button>
              </td>
            </>
          )}
        />
      </section>
    </>
  );
}

export default AdminStaffPage;