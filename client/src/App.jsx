import { useState } from "react";
import TicketDetails from "./components/TicketDetails";
import "./App.css";

const initialForm = {
  title: "",
  description: "",
  requesterEmail: "",
  priority: "medium",
};

const allowedTransitions = {
  open: ["in_progress"],
  in_progress: ["resolved"],
  resolved: ["open"],
};

function App() {
  const [form, setForm] = useState(initialForm);
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedTicketId, setSelectedTicketId] = useState(null);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    const newTicket = {
      id: crypto.randomUUID(),
      ...form,
      status: "open",
      createdAt: new Date().toISOString(),
      comments: [],
    };

    setTickets((currentTickets) => [
      newTicket,
      ...currentTickets,
    ]);

    setForm(initialForm);
  }

  function handleStatusChange(ticketId, newStatus) {
    setTickets((currentTickets) =>
      currentTickets.map((ticket) => {
        if (ticket.id !== ticketId) {
          return ticket;
        }

        const allowedStatuses = allowedTransitions[ticket.status];

        if (!allowedStatuses.includes(newStatus)) {
          return ticket;
        }

        return {
          ...ticket,
          status: newStatus,
        };
      })
    );
  }

  function handleAddComment(ticketId, content) {
    const newComment = {
      id: crypto.randomUUID(),
      content,
      createdAt: new Date().toISOString(),
    };

    setTickets((currentTickets) =>
      currentTickets.map((ticket) => {
        if (ticket.id !== ticketId) {
          return ticket;
        }

        return {
          ...ticket,
          comments: [...ticket.comments, newComment],
        };
      })
    );
  }

  const filteredTickets = tickets.filter((ticket) => {
    const matchesSearch = ticket.title
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === "all" ||
      ticket.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const selectedTicket = tickets.find(
    (ticket) => ticket.id === selectedTicketId
  );

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1>Mini Help Desk</h1>
          <p>Manage customer support tickets</p>
        </div>
      </header>

      <section className="ticket-form-section">
        <h2>Create a Ticket</h2>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="title">Title</label>
            <input
              id="title"
              name="title"
              type="text"
              placeholder="Enter ticket title"
              value={form.title}
              onChange={handleChange}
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
              placeholder="Describe the issue"
              value={form.description}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="requesterEmail">Requester Email</label>
            <input
              id="requesterEmail"
              name="requesterEmail"
              type="email"
              placeholder="customer@example.com"
              value={form.requesterEmail}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="priority">Priority</label>
            <select
              id="priority"
              name="priority"
              value={form.priority}
              onChange={handleChange}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <button type="submit">Create Ticket</button>
        </form>
      </section>

      <section className="ticket-list-section">
        <h2>Tickets ({tickets.length})</h2>

        <div className="filters">
          <input
            type="search"
            placeholder="Search by title..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        {filteredTickets.length === 0 ? (
          <p className="empty-state">
            {tickets.length === 0
              ? "No tickets yet. Create your first ticket."
              : "No tickets match your search."}
          </p>
        ) : (
          <div className="ticket-list">
            {filteredTickets.map((ticket) => (
              <article className="ticket-item" key={ticket.id}>
                <div>
                  <h3>{ticket.title}</h3>
                  <p>{ticket.requesterEmail}</p>
                </div>

                <div className="ticket-meta">
                  <span>Priority: {ticket.priority}</span>
                  <span>Status: {ticket.status}</span>
                  <span>
                    {new Date(ticket.createdAt).toLocaleString()}
                  </span>
                </div>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setSelectedTicketId(ticket.id)}
                >
                  View Details
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedTicket && (
        <TicketDetails
          key={selectedTicket.id}
          ticket={selectedTicket}
          allowedStatuses={allowedTransitions[selectedTicket.status]}
          onStatusChange={handleStatusChange}
          onAddComment={handleAddComment}
          onClose={() => setSelectedTicketId(null)}
        />
      )}
    </main>
  );
}

export default App;
