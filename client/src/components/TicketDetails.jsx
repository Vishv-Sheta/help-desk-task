import Modal from "./Modal";

function formatStatus(status) {
  return status.replace("_", " ");
}

function TicketDetails({
  ticket,
  loading,
  onStatusChange,
  onAddComment,
  onClose,
}) {
  async function handleStatusChange(event) {
    try {
      await onStatusChange(ticket.id, event.target.value);
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const content = event.target.comment.value.trim();

    if (!content) return;

    try {
      await onAddComment(ticket.id, content);
      event.target.reset();
    } catch (err) {
      alert(err.message);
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
                <strong>Status:</strong> {formatStatus(ticket.status)}
              </p>
            </div>

            <div className="form-group">
              <label htmlFor="ticketStatus">Change Status</label>

              <select
                id="ticketStatus"
                value={ticket.status}
                onChange={handleStatusChange}
              >
                <option value={ticket.status}>
                  {formatStatus(ticket.status)} (Current)
                </option>

                {({
                  open: ["in_progress"],
                  in_progress: ["resolved"],
                  resolved: ["open"],
                }[ticket.status] || []).map((status) => (
                  <option key={status} value={status}>
                    {formatStatus(status)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="comments-section">
            <h3>Comments ({ticket.comments.length})</h3>

            {ticket.comments.length === 0 ? (
              <p className="empty-state">No comments yet.</p>
            ) : (
              <div className="comment-list">
                {ticket.comments.map((comment) => (
                  <article className="comment-item" key={comment.id}>
                    <p>{comment.content}</p>
                    <small>
                      {new Date(comment.createdAt).toLocaleString()}
                    </small>
                  </article>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="comment">Add a Comment</label>
                <textarea
                  id="comment"
                  name="comment"
                  placeholder="Write your comment..."
                  required
                />
              </div>

              <button type="submit">Add Comment</button>
            </form>
          </div>
        </>
      )}
    </Modal>
  );
}

export default TicketDetails;
