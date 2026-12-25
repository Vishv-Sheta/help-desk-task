import { useEffect, useState, type FormEvent } from "react";

import { ArrowLeft, Send, X } from "lucide-react";

import type { Ticket, TicketStatus, UserRole } from "../types";

interface TicketDetailsProps {
  ticket: Ticket | null;
  loading: boolean;
  error: string;
  setError: (message: string) => void;
  onAddComment: (ticketId: number, content: string) => Promise<boolean>;
  onClose: () => void;
  readOnly?: boolean;
  role?: UserRole;
  allowStatusUpdate?: boolean;
  onUpdateStatus?: (ticketId: number, status: TicketStatus) => Promise<boolean>;
}

const allowedTransitions: Record<TicketStatus, TicketStatus[]> = {
  open: ["in_progress"],
  in_progress: ["resolved"],
  resolved: ["open"],
};

function formatStatus(status: TicketStatus): string {
  return status.replace("_", " ");
}

function TicketDetails({ ticket, loading, error, setError, onAddComment, onClose, role = "customer", onUpdateStatus, readOnly = false, allowStatusUpdate }: TicketDetailsProps) {
  const [submitting, setSubmitting] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus>(ticket?.status ?? "open");

  useEffect(() => {
    if (ticket) {
      setSelectedStatus(ticket.status);
    }
  }, [ticket?.id, ticket?.status]);

  async function handleStatusUpdate() {
    if (!ticket || !onUpdateStatus) return;

    setError("");

    const status = selectedStatus;
    const success = await onUpdateStatus(ticket.id, status);

    if (success) {
      setSelectedStatus(status);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!ticket) return;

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

  if (loading) {
    return (
      <section className="ticket-details-page ticket-list-section">
        {(!readOnly || role === "admin") && (
          <button type="button" className="back-button" onClick={onClose}>
            <ArrowLeft size={17} /> Back to Tickets
          </button>
        )}
        <p className="empty-state">Loading ticket details...</p>
      </section>
    );
  }

  if (!ticket) {
    return (
      <section className="ticket-details-page ticket-list-section">
        {(!readOnly || role === "admin") && (
          <button type="button" className="back-button" onClick={onClose}>
            <ArrowLeft size={17} /> Back to Tickets
          </button>
        )}
        <p className="empty-state">Ticket details could not be loaded.</p>
      </section>
    );
  }

  const isStaff = role !== "customer";
  const canUpdateStatus = allowStatusUpdate ?? !readOnly;

  return (
    <section className="ticket-details-page ticket-list-section">
      {(!readOnly || role === "admin") && (
        <button type="button" className="back-button" onClick={onClose}>
          <ArrowLeft size={17} /> Back to Tickets
        </button>
      )}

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
              <span className={`priority ${ticket.priority}`}>
                {ticket.priority} priority
              </span>
            </div>

            <p className="ticket-description">{ticket.description}</p>
          </section>

          <section className="conversation-card">
            <div className="conversation-header">
              <div>
                <h2>Conversation</h2>
                <p>{ticket.comments.length} messages</p>
              </div>
            </div>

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

            {!readOnly && <form className="chat-composer" onSubmit={handleSubmit}>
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
            </form>}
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