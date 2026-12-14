
const API_URL = "/api";

// Convert backend ticket format to the format used by frontend.
function formatTicket(ticket) {
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    requesterEmail: ticket.requester_email,
    priority: ticket.priority,
    status: ticket.status,
    createdAt: ticket.created_at,
    comments: (ticket.comments || []).map(formatComment),
  };
}

function formatComment(comment) {
  return {
    id: comment.id,
    ticketId: comment.ticket_id,
    content: comment.content,
    createdAt: comment.created_at,
  };
}

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong");
  }

  return data;
}

export async function getTickets(filters = {}) {
  const params = new URLSearchParams();

  if (filters.status && filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  const query = params.toString();
  const data = await request(`/tickets${query ? `?${query}` : ""}`);

  return data.map(formatTicket);
}

export async function getTicket(id) {
  const data = await request(`/tickets/${id}`);
  return formatTicket(data);
}

export async function createTicket(ticket) {
  const data = await request("/tickets", {
    method: "POST",
    body: JSON.stringify({
      title: ticket.title,
      description: ticket.description,
      requester_email: ticket.requesterEmail,
      priority: ticket.priority,
    }),
  });

  return formatTicket(data);
}

export async function updateTicketStatus(id, status) {
  const data = await request(`/tickets/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

  return formatTicket(data);
}

export async function addComment(id, content) {
  const data = await request(`/tickets/${id}/comments`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });

  return formatComment(data);
}
