import { FormEvent, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { UserPlus, X, ArrowLeft, Eye, Mail, UserX, UserCheck, Pencil } from "lucide-react";

import List from "../components/List";
import Modal from "../components/Modal";

import { useDashboardPanel } from "../context/DashboardPanelContext";

import { deactivateAdminUser, getAdminStaff, getAdminStaffAssignedTickets, restoreAdminStaff, updateAdminStaff, type AdminStaff, type AdminStaffTicket } from "../api";

import "../App.css";

type StaffSort = "newest" | "oldest" | "name" | "most";

const initialStaffEditForm = {
  name: "",
  email: "",
  password: "",
};

function AdminStaffPage() {
  const { activePanelId } = useDashboardPanel();

  const navigate = useNavigate();
  const location = useLocation();
  const { staffId } = useParams();

  const [staff, setStaff] = useState<AdminStaff[]>([]);
  const [tickets, setTickets] = useState<AdminStaffTicket[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<StaffSort>("most");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [success, setSuccess] = useState(
    (location.state as { success?: string } | null)?.success ?? "",
  );

  const [editingStaff, setEditingStaff] = useState<AdminStaff | null>(null);
  const [staffEditForm, setStaffEditForm] = useState(initialStaffEditForm);
  const [staffActionLoading, setStaffActionLoading] = useState(false);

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

  function openEditUser(user: AdminStaff) {
    setEditingStaff(user);
    setStaffEditForm({
      name: user.name,
      email: user.email,
      password: "",
    });
    setError("");
  }

  function closeEditUser() {
    setEditingStaff(null);
    setStaffEditForm(initialStaffEditForm);
    setError("");
  }

  async function handleEditStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if(!editingStaff) return;

    if(staffEditForm.name.trim().length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }
    
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(staffEditForm.email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    if (staffEditForm.password.length > 0 && staffEditForm.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setStaffActionLoading(true);
      setError("");

      const updatedUser = await updateAdminStaff(editingStaff.id, {
        name: staffEditForm.name.trim(),
        email: staffEditForm.email.trim(),
        ...(staffEditForm.password
          ? { password: staffEditForm.password }
          : {}),
      });

      setStaff((current) =>
        current.map((user) =>
          user.id === updatedUser.id
            ? { ...user, ...updatedUser, _count: user._count }
            : user,
        ),
      );

      closeEditUser();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user.");
    } finally {
      setStaffActionLoading(false);
    }
  }

  async function handleStaffStatusChange(staff: AdminStaff) {
    const action = staff.is_active ? "deactivate" : "restore";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${staff.name}'s account?`,
    );

    if (!confirmed) return;

    try {
      setStaffActionLoading(true);
      setError("");

      if (staff.is_active) {
        await deactivateAdminUser(staff.id);

        setStaff((current) =>
          current.map((item) =>
            item.id === staff.id
              ? { ...item, is_active: false, _count: {assigned_tickets: 0} }
              : item,
          ),
        );
      } else {
        const restoredStaff = await restoreAdminStaff(staff.id);

        setStaff((current) =>
          current.map((item) =>
            item.id === staff.id
              ? { ...item, ...restoredStaff, is_active: true }
              : item,
          ),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} user.`);
    } finally {
      setStaffActionLoading(false);
    }
  }

  const displayedStaff = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = staff.filter(
      (member) =>
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query),
    );

    return [...filtered].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "most") return b._count.assigned_tickets - a._count.assigned_tickets;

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
              <button
                type="button"
                className="back-button"
                onClick={() => navigate("/admin/staff")}
              >
                <ArrowLeft size={15} /> Back to Staff
              </button>
              <h2>{selectedStaff?.name}</h2>

              <div className="customer-summary">
                <span>
                  <Mail size={14} /> {selectedStaff?.email}
                </span>
              </div>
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
          </div>
          <div className="customer-total">
            <span>Total Staff</span>
            <strong>{staff.length}</strong>
          </div>
        </div>

        {success && (
          <div className="success-message">
            <span>{success}</span>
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
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email..."
          />

          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as StaffSort)}
          >
            <option value="most">Most Tickets</option>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">Name (A-Z)</option>
          </select>
          <button
            type="button"
            onClick={() => navigate("/admin/staff/create")}
          >
            <UserPlus size={16} />
          </button>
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
              <th>Registered On</th>
              <th>Assigned Tickets</th>
              <th>Status</th>
              <th colSpan={3}>Actions</th>
            </tr>
          }
          renderItem={(member) => (
            <>
              <td className="name-cell">{member.name}</td>
              <td>{member.email}</td>
              <td>
                {new Date(member.created_at).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </td>
              <td>
                <span className="ticket-count">
                  {member._count.assigned_tickets}
                </span>
              </td>
              <td>
                <span className={`account-status ${member.is_active ? "active" : "inactive"}`}>
                  {member.is_active ? "Active" : "Inactive"}
                </span>
              </td>
              <td>
                <div className="customer-actions">
                  <button
                    type="button"
                    className={`customer-action-button ${member.is_active ? "deactivate" : "restore"}`}
                    onClick={() => void handleStaffStatusChange(member)}
                    disabled={staffActionLoading}
                    title={member.is_active ? "Deactivate staff" : "Restore staff"}
                    aria-label={`${member.is_active ? "Deactivate" : "Restore"} ${member.name}`}
                  >
                    {member.is_active ? <UserX size={16} /> : <UserCheck size={16} />}
                  </button>
                </div>
              </td>

              <td>
                <div className="customer-actions">
                  {member._count.assigned_tickets > 0 && (
                    <button
                      type="button"
                      className="customer-action-button view"
                      onClick={() => {
                        closeEditUser();
                        navigate(`/admin/staff/${member.id}`);
                      }}
                      title="View tickets"
                      aria-label={`View tickets for ${member.name}`}
                    >
                      <Eye size={16} />
                    </button>
                  )}
                </div>
              </td>

              <td>
                <div className="customer-actions">
                  <button
                    type="button"
                    className="customer-action-button edit"
                    onClick={() => openEditUser(member)}
                    disabled={staffActionLoading || activePanelId === `edit-staff-${member.id}`}
                    title="Edit user"
                    aria-label={`Edit ${member.name}`}
                  >
                    <Pencil size={16} />
                  </button>
                </div>
              </td>
            </>
          )}
        />
      </section>
      {editingStaff && (
        <Modal
          panelId={`edit-staff-${editingStaff.id}`}
          title="Edit Staff"
          subtitle={`Update account details for ${editingStaff.name}.`}
          onClose={closeEditUser}
        >
          <form onSubmit={handleEditStaff}>
            <div className="form-group">
              <label htmlFor="staff-name">Name</label>
              <input
                id="staff-name"
                type="text"
                value={staffEditForm.name}
                onChange={(event) =>
                  setStaffEditForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="staff-email">Email</label>
              <input
                id="staff-email"
                type="email"
                value={staffEditForm.email}
                onChange={(event) =>
                  setStaffEditForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="staff-password">New Password</label>
              <input
                id="staff-password"
                type="password"
                value={staffEditForm.password}
                onChange={(event) =>
                  setStaffEditForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
                placeholder="Leave blank to keep current password"
              />
            </div>

            {error && (
              <div className="error-message">
                <span>{error}</span>
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeEditUser}
                disabled={staffActionLoading}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={staffActionLoading}
              >
                {staffActionLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export default AdminStaffPage;