import { useEffect, useState, type FormEvent } from "react";
import Modal from "./Modal";
import type { Ticket, TicketStatus, UserRole } from "../types";

interface TicketDetailsProps {
  ticket: Ticket | null;
  loading: boolean;
  error: string;
  setError: (message: string) => void;
  onAddComment: ( ticketId: number, content: string ) => Promise<boolean>;
  onClose: () => void;
  role?: UserRole;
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

function TicketDetails({ ticket, loading, error, setError, onAddComment, onClose, role, onUpdateStatus }: TicketDetailsProps) {
  const [submitting, setSubmitting] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus>(ticket?.status ?? "open");

  useEffect(() => {
    if(ticket) {
      setSelectedStatus(ticket.status);
    }
  }, [ticket?.id, ticket?.status]);

  async function handleStatusUpdate() {
    if (!ticket || !onUpdateStatus) return;

    setError("");

    const success = await onUpdateStatus(ticket.id, selectedStatus);

    if (success) {
      setSelectedStatus(ticket.status);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!ticket) {
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const content = String(formData.get("comment") ?? "").trim();

    if (!content) {
      setError("You need to enter a comment to add it.");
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

  return (
    <Modal
      title="Ticket Details"
      subtitle="View and update this support ticket."
      onClose={onClose}
      wide
    >
      {loading || !ticket ? (
        <p className="empty-state">Loading ticket details...</p>
      ) : (
        <>
          <div className="details-content">
            <h3>{ticket.title}</h3>
            <p className="description">{ticket.description}</p>

            <div className="details-info">
              <p>
                <strong>Requester:</strong> {ticket.requesterEmail}
              </p>

              <p>
                <strong>Priority:</strong> {ticket.priority}
              </p>

              <p>
                <strong>Created:</strong>{" "}
                {new Date(ticket.createdAt).toLocaleString()}
              </p>

              <p>
                <strong>Status:</strong> {" "}
                {ticket.status.replace("_", " ")}
              </p>
            </div>

            {role === "support_staff" && onUpdateStatus && (
              <div className="form-group">
                <label htmlFor="ticketStatus">Change Status</label>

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
                  <button type="button" onClick={handleStatusUpdate}>
                    Update Status
                  </button>
                )}
              </div>
            )}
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
                &#10006;
              </button>
            </div>
          )}

          <div className="comments-section">
            <h3>Comments ({ticket.comments.length})</h3>

            {ticket.comments.length === 0 ? (
              <p className="empty-state">No comments yet.</p>
            ) : (
              <div className="comment-list">
                {ticket.comments.map((comment) => (
                  <article className="comment-item" key={comment.id}>
                    <div className="comment-main">
                      <p>{comment.content}</p>

                      <div className="comment-meta">
                        <span className={`role ${comment.commenter}`}>
                          {comment.commenter === "support_staff" ? "Support Staff" : "Customer"}
                        </span>
                      </div>
                    </div>
                    <small>
                      {new Date(comment.createdAt).toLocaleString()}
                    </small>
                  </article>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="comment">Add a Comment</label>
                <textarea
                  id="comment"
                  name="comment"
                  placeholder="Write your comment..."
                  required
                />
              </div>

              <button type="submit" disabled={submitting}>
                {submitting ? "Adding..." : "Add Comment"}
              </button>
            </form>
          </div>
        </>
      )}
    </Modal>
  );
}

export default TicketDetails;
