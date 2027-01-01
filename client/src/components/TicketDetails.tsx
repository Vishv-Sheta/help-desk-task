import { useEffect, useState, type FormEvent } from "react";

import { ArrowLeft, Send, X, Pencil, MessageSquare, Lock, UserPlus, Trash2 } from "lucide-react";

import { getInternalMessages, sendInternalMessage, getTicketParticipants, addTicketParticipant, removeTicketParticipant, getAvailableStaff, type AvailableStaff } from "../api";

import type { Ticket, TicketPriority, TicketStatus, UserRole, InternalMessage, TicketParticipant } from "../types";
import { useAuth } from "../context/AuthContext";
import { useAppSettings } from "../context/AppSettingsContext";

interface TicketDetailsProps {
  ticket: Ticket | null;
  loading: boolean;
  error: string;
  setError: (message: string) => void;
  onAddComment?: (ticketId: number, content: string) => Promise<boolean>;
  onClose: () => void;
  readOnly?: boolean;
  role?: UserRole;
  allowStatusUpdate?: boolean;
  onUpdateStatus?: (ticketId: number, status: TicketStatus) => Promise<boolean>;
  onUpdateTicket?: (ticketId: number, data: {title: string; description: string; priority: TicketPriority;}) => Promise<boolean>;
  canAccessInternalDiscussion?: boolean;
}

const allowedTransitions: Record<TicketStatus, TicketStatus[]> = {
  open: ["in_progress"],
  in_progress: ["resolved"],
  resolved: ["open"],
};

function formatStatus(status: TicketStatus): string {
  return status.replace("_", " ");
}

function TicketDetails({ ticket, loading, error, setError, onAddComment, onClose, role = "customer", onUpdateStatus, onUpdateTicket, readOnly = false, allowStatusUpdate, canAccessInternalDiscussion = false }: TicketDetailsProps) {
  const { user } = useAuth();
  const { settings } = useAppSettings();
  const canEditTicket =
    role === "customer" &&
    settings?.customer_ticket_editing === true &&
    ticket?.status === "open" &&
    !readOnly &&
    Boolean(onUpdateTicket);

  const [submitting, setSubmitting] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus>(ticket?.status ?? "open");
  const [editingTicket, setEditingTicket] = useState(false);
  const [savingTicket, setSavingTicket] = useState(false);

  const [activeConversationTab, setActiveConversationTab] = useState<"comments" | "internal">("comments");
  const [internalMessages, setInternalMessages] = useState<InternalMessage[]>([]);
  const [internalLoading, setInternalLoading] = useState(false);
  const [internalSubmitting, setInternalSubmitting] = useState(false);

  const [participants, setParticipants] = useState<TicketParticipant[]>([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [availableStaff, setAvailableStaff] = useState<AvailableStaff[]>([]);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [savingParticipant, setSavingParticipant] = useState(false);

  const canManageParticipants =
    role === "admin" ||
    (role === "staff" && ticket?.assigned_staff_id === user?.id);

  useEffect(() => {
    if (ticket) {
      setSelectedStatus(ticket.status);
    }
  }, [ticket?.id, ticket?.status]);

  useEffect(() => {
    if (
      !ticket ||
      !canAccessInternalDiscussion ||
      activeConversationTab !== "internal"
    ) {
      return;
    }

    let active = true;

    async function loadMessages() {
      try {
        setInternalLoading(true);
        setError("");

        const messages = await getInternalMessages(ticket!.id);

        if (active) {
          setInternalMessages(messages);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load internal messages.",
          );
        }
      } finally {
        if (active) {
          setInternalLoading(false);
        }
      }
    }

    void loadMessages();

    return () => {
      active = false;
    };
  }, [ticket?.id, activeConversationTab, canAccessInternalDiscussion]);

  useEffect(() => {
    setInternalMessages([]);
    setActiveConversationTab("comments");
  }, [ticket?.id]);

  useEffect(() => {
    if (!ticket || !canAccessInternalDiscussion) {
      setParticipants([]);
      return;
    }

    let active = true;

    async function loadParticipants() {
      try {
        setParticipantsLoading(true);

        const data = await getTicketParticipants(ticket!.id);

        if (active) {
          setParticipants(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load ticket participants.",
          );
        }
      } finally {
        if (active) {
          setParticipantsLoading(false);
        }
      }
    }

    void loadParticipants();

    return () => {
      active = false;
    };
  }, [ticket?.id, canAccessInternalDiscussion]);

  async function handleOpenAddStaff() {
    if (!ticket) return;

    setError("");
    setShowAddStaff(true);

    try {
      const staff = await getAvailableStaff();

      setAvailableStaff(
        staff.filter(
          (member) =>
            member.id !== ticket.resolver?.id &&
            !participants.some(
              (participant) => participant.staff_id === member.id,
            ),
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not fetch available staff.",
      );
    }
  }

  async function handleAddParticipant() {
    if (!ticket || !selectedStaffId) return;

    setError("");
    setSavingParticipant(true);

    try {
      await addTicketParticipant(ticket.id, Number(selectedStaffId));

      const updatedParticipants = await getTicketParticipants(ticket.id);
      setParticipants(updatedParticipants);

      setShowAddStaff(false);
      setSelectedStaffId("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not add staff member.",
      );
    } finally {
      setSavingParticipant(false);
    }
  }

  async function handleRemoveParticipant(staffId: number) {
    if (!ticket) return;

    setError("");
    setSavingParticipant(true);

    try {
      await removeTicketParticipant(ticket.id, staffId);

      setParticipants((current) =>
        current.filter((participant) => participant.staff_id !== staffId),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not remove staff member.",
      );
    } finally {
      setSavingParticipant(false);
    }
  }


  async function handleStatusUpdate() {
    if (!ticket || !onUpdateStatus) return;

    setError("");

    const status = selectedStatus;
    const success = await onUpdateStatus(ticket.id, status);

    if (success) {
      setSelectedStatus(status);
    }
  }

  async function handleInternalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!ticket) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const content = String(formData.get("internalMessage") ?? "").trim();

    if (!content) {
      setError("Please enter a message.");
      return;
    }

    setError("");
    setInternalSubmitting(true);

    try {
      const newMessage = await sendInternalMessage(ticket.id, content);

      setInternalMessages((messages) => [...messages, newMessage]);

      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send internal message.");
    } finally {
      setInternalSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!ticket || !onAddComment) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const content = String(formData.get("comment") ?? "").trim();

    if (!content) {
      setError("Please enter a message.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const success = await onAddComment(ticket.id, content);

      if (success) {
        form.reset();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTicketUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!ticket || !onUpdateTicket || !canEditTicket) return;

    const formData = new FormData(event.currentTarget);

    const data = {
      title: String(formData.get("title") ?? "").trim(),
      description: String(formData.get("description") ?? "").trim(),
      priority: String(formData.get("priority") ?? "") as TicketPriority,
    };

    if (data.title.length < 3 || data.title.length > 100) {
      setError("Title must be between 3 and 100 characters.");
      return;
    }

    if (!data.description) {
      setError("Description is required.");
      return;
    }

    setError("");
    setSavingTicket(true);

    try {
      const success = await onUpdateTicket(ticket.id, data);

      if (success) {

        setEditingTicket(false);
      }
    } finally {
      setSavingTicket(false);
    }
  }

  if (loading) {
    return (
      <section className="ticket-details-page ticket-list-section">
        <button type="button" className="back-button" onClick={onClose}>
          <ArrowLeft size={17} /> Back to Tickets
        </button>
        <p className="empty-state">Loading ticket details...</p>
      </section>
    );
  }

  if (!ticket) {
    return (
      <section className="ticket-details-page ticket-list-section">
        <button type="button" className="back-button" onClick={onClose}>
          <ArrowLeft size={17} /> Back to Tickets
        </button>
        <p className="empty-state">Ticket details could not be loaded.</p>
      </section>
    );
  }

  const isStaff = role !== "customer";
  const canUpdateStatus = allowStatusUpdate ?? !readOnly;

  return (
    <section className="ticket-details-page ticket-list-section">
      <button type="button" className="back-button" onClick={onClose}>
        <ArrowLeft size={17} /> Back to Tickets
      </button>

      <div className="ticket-details-header">
        <div>
          <p className="page-eyebrow">Ticket #{ticket.id}</p>
          <h1>{ticket.title}</h1>
          <p className="ticket-details-subtitle">
            Created {new Date(ticket.createdAt).toLocaleString()}
          </p>
        </div>

        <span className={`status ${ticket.status}`}>
          {formatStatus(ticket.status)}
        </span>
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

      <div className="ticket-details-grid">
        <div className="ticket-details-main">
          <section className="details-card">
            <div className="details-card-heading">
              <h2>Ticket Description</h2>
              
              {!editingTicket && (
                <div className="header-actions">
                  <span className={`priority ${ticket.priority}`}>
                    {ticket.priority} priority
                  </span>

                  {canEditTicket && (
                      <button
                        type="button"
                        className="customer-action-button edit"
                        onClick={() => {
                          setEditingTicket(true);
                          setError("");
                        }}
                      >
                        <Pencil size={15} />
                      </button>
                    )}
                </div>
              )}
            </div>

            {editingTicket && canEditTicket ? (
              <form onSubmit={handleTicketUpdate}>
                <div className="form-group">
                  <label htmlFor="editTicketTitle">Title</label>
                  <input
                    id="editTicketTitle"
                    name="title"
                    type="text"
                    defaultValue={ticket.title}
                    minLength={3}
                    maxLength={100}
                    required
                    disabled={savingTicket}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="editTicketDescription">Description</label>
                  <textarea
                    id="editTicketDescription"
                    name="description"
                    rows={6}
                    defaultValue={ticket.description}
                    required
                    disabled={savingTicket}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="editTicketPriority">Priority</label>
                  <select
                    id="editTicketPriority"
                    name="priority"
                    defaultValue={ticket.priority}
                    disabled={savingTicket}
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
                    onClick={() => {
                      setEditingTicket(false);
                      setError("");
                    }}
                    disabled={savingTicket}
                  >
                    Cancel
                  </button>

                  <button type="submit" className="" disabled={savingTicket}>
                    {savingTicket ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            ) : (
              <p className="ticket-description">{ticket.description}</p>
            )}
          </section>

          <section className="conversation-card">
            <div className="conversation-header">
              <div>
                <h2>Conversation</h2>
                <p>
                  {activeConversationTab === "comments"
                    ? `${ticket.comments.length} messages`
                    : `${internalMessages.length} internal messages`}
                </p>
              </div>
            </div>

            {canAccessInternalDiscussion && (
              <div className="conversation-tabs">
                <button
                  type="button"
                  className={activeConversationTab === "comments" ? "active" : ""}
                  onClick={() => {
                    setActiveConversationTab("comments");
                    setError("");
                  }}
                >
                  <MessageSquare size={15} />
                  Comments
                </button>

                <button
                  type="button"
                  className={activeConversationTab === "internal" ? "active" : ""}
                  onClick={() => {
                    setActiveConversationTab("internal");
                    setError("");
                  }}
                >
                  <Lock size={15} />
                  Internal Discussions
                </button>
              </div>
            )}

            {activeConversationTab === "comments" ? (
              <>
                <div className="chat-messages">
                  {ticket.comments.length === 0 ? (
                    <div className="chat-empty">
                      <p>No messages yet.</p>
                      <span>Start the conversation below.</span>
                    </div>
                  ) : (
                    [...ticket.comments].reverse().map((comment) => {
                      const isOwnMessage =
                        (isStaff && comment.commenter === "support_staff") ||
                        (!isStaff && comment.commenter === "customer");

                      return (
                        <div
                          className={`chat-message-row ${
                            isOwnMessage ? "own-message" : "other-message"
                          }`}
                          key={comment.id}
                        >
                          <article className="chat-bubble">
                            <span className="chat-sender">
                              {comment.commenter === "support_staff"
                                ? "Support Staff"
                                : "Customer"}
                            </span>

                            <p>{comment.content}</p>

                            <time>
                              {new Date(comment.createdAt).toLocaleString([], {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </time>
                          </article>
                        </div>
                      );
                    })
                  )}
                </div>

                {!readOnly && typeof(onAddComment) === "function" && (
                  <form className="chat-composer" onSubmit={handleSubmit}>
                    <textarea
                      name="comment"
                      placeholder="Write a message..."
                      rows={2}
                      maxLength={2000}
                      required
                      disabled={submitting}
                    />

                    <button type="submit" disabled={submitting}>
                      {submitting ? "Sending..." : "Send"}
                      <Send size={16} />
                    </button>
                  </form>
                )}
              </>
            ):(
              <>
                <div className="chat-messages">
                  {internalLoading ? (
                    <p className="empty-state">Loading internal discussions...</p>
                  ) : internalMessages.length === 0 ? (
                    <div className="chat-empty">
                      <p>No internal messages yet.</p>
                      <span>Start a private staff discussion.</span>
                    </div>
                  ) : (
                    [...internalMessages].map((message) => {
                      const isOwnMessage = message.sender_id === user?.id;

                      return (
                        <div
                          className={`chat-message-row ${
                            isOwnMessage ? "own-message" : "other-message"
                          }`}
                          key={message.id}
                        >
                          <article className="chat-bubble">
                            <span className="chat-sender">
                              {message.sender.name}
                            </span>

                            <p>{message.content}</p>

                            <time>
                              {new Date(message.created_at).toLocaleString([], {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </time>
                          </article>
                        </div>
                      );
                    })
                  )}
                </div>

                <form className="chat-composer" onSubmit={handleInternalSubmit}>
                  <textarea
                    name="internalMessage"
                    placeholder="Write an internal message..."
                    rows={2}
                    maxLength={5000}
                    required
                    disabled={internalSubmitting || internalLoading}
                  />

                  <button type="submit" disabled={internalSubmitting || internalLoading}>
                    {internalSubmitting ? "Sending..." : "Send"}
                    <Send size={16} />
                  </button>
                </form>
              </>
            )}
          </section>
        </div>

        <aside className="ticket-details-sidebar">
          <section className="details-card">
            <h2>Ticket Information</h2>

            <div className="detail-field">
              <span>Requester</span>
              <strong>{ticket.requester?.name ?? "Unknown"}</strong>
              <small>{ticket.requester?.email ?? "Email unavailable"}</small>
            </div>

            {ticket.resolver && (
              <div className="detail-field">
                <span>Assigned Staff</span>
                <strong>{ticket.resolver.name}</strong>
              </div>
            )}

            <div className="detail-field">
              <span>Priority</span>
              <strong className="capitalize">{ticket.priority}</strong>
            </div>

            <div className="detail-field">
              <span>Status</span>
              <strong className="capitalize">
                {formatStatus(ticket.status)}
              </strong>
            </div>

            <div className="detail-field">
              <span>Created</span>
              <strong>
                {new Date(ticket.createdAt).toLocaleDateString()}
              </strong>
            </div>
          </section>

          {canAccessInternalDiscussion && (
            <section className="details-card participants-card">
              <div className="details-card-heading">
                <h2>Participants</h2>

                {canManageParticipants && (
                  <button
                    type="button"
                    className="customer-action-button"
                    onClick={handleOpenAddStaff}
                    title="Add staff member"
                  >
                    <UserPlus size={16} />
                  </button>
                )}
              </div>

              {participantsLoading ? (
                <p className="empty-state">Loading participants...</p>
              ) : (
                <div className="participants-list">
                  {participants.length === 0 ? (
                    <p className="empty-state">No additional participants.</p>
                  ) : (
                    participants.map((participant) => (
                      <div className="participant-item" key={participant.staff_id}>
                        <div className="participant-info">
                          <strong>{participant.staff.name}</strong>
                          <small>{participant.staff.email}</small>
                        </div>

                        {canManageParticipants && (
                          <button
                            type="button"
                            className="participant-remove-button"
                            title={`Remove ${participant.staff.name}`}
                            disabled={savingParticipant}
                            onClick={() =>
                              void handleRemoveParticipant(participant.staff_id)
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {showAddStaff && (
                <div className="participant-add-form">
                  <label htmlFor="addParticipant">Select staff member</label>

                  <select
                    id="addParticipant"
                    value={selectedStaffId}
                    onChange={(event) => setSelectedStaffId(event.target.value)}
                    disabled={savingParticipant}
                  >
                    <option value="">Select staff</option>

                    {availableStaff.map((staff) => (
                      <option key={staff.id} value={staff.id}>
                        {staff.name} ({staff.email})
                      </option>
                    ))}
                  </select>

                  {availableStaff.length === 0 && (
                    <small>No additional active staff available.</small>
                  )}

                  <div className="modal-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        setShowAddStaff(false);
                        setSelectedStaffId("");
                      }}
                      disabled={savingParticipant}
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleAddParticipant()}
                      disabled={!selectedStaffId || savingParticipant}
                    >
                      {savingParticipant ? "Adding..." : "Add Staff"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {canUpdateStatus && isStaff && onUpdateStatus && (
            <section className="details-card status-update-card">
              <h2>Update Status</h2>

              <label htmlFor="ticketStatus">New status</label>
              <select
                id="ticketStatus"
                value={selectedStatus}
                onChange={(event) => {
                  setSelectedStatus(event.target.value as TicketStatus);
                  setError("");
                }}
              >
                <option value={ticket.status}>
                  {formatStatus(ticket.status)} (Current)
                </option>

                {allowedTransitions[ticket.status].map((status) => (
                  <option key={status} value={status}>
                    {formatStatus(status)}
                  </option>
                ))}
              </select>

              {selectedStatus !== ticket.status && (
                <button
                  type="button"
                  onClick={handleStatusUpdate}
                  className="status-update-button"
                >
                  Update Status
                </button>
              )}
            </section>
          )}
        </aside>
      </div>
    </section>
  );
}

export default TicketDetails;