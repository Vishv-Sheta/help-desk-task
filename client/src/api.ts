import type { Comment, CommenterRole, CreateTicketInput, Ticket, TicketFilters, TicketPriority, TicketStatus, UserRole } from "./types";

const API_URL = "/api";

interface ApiComment {
  id: number;
  ticket_id: number;
  content: string;
  commenter?: CommenterRole;
  created_at: string;
}

interface ApiTicket {
  id: number;
  title: string;
  description: string;
  requester_email: string;
  priority: TicketPriority;
  status: TicketStatus;
  created_at: string;
  comments?: ApiComment[];
}

function formatComment(comment: ApiComment): Comment {
  return {
    id: comment.id,
    ticketId: comment.ticket_id,
    content: comment.content,
    commenter: comment.commenter ?? "customer",
    createdAt: comment.created_at,
  };
}

function formatTicket(ticket: ApiTicket): Ticket {
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    requesterEmail: ticket.requester_email,
    priority: ticket.priority,
    status: ticket.status,
    createdAt: ticket.created_at,
    comments: (ticket.comments ?? []).map(formatComment),
  };
}

async function request<T>( endpoint: string, options: RequestInit = {} ): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data: unknown = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null &&
      "error" in data && typeof data.error === "string"
        ? data.error
        : "Something went wrong";

    throw new Error(message);
  }

  return data as T;
}

export async function getTickets( filters: TicketFilters = {} ): Promise<Ticket[]> {
  const params = new URLSearchParams();

  if (filters.status && filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  const query = params.toString();

  const data = await request<ApiTicket[]>(`/tickets${query ? `?${query}` : ""}`);

  return data.map(formatTicket);
}

export async function getTicket(id: number): Promise<Ticket> {
  const data = await request<ApiTicket>(`/tickets/${id}`);
  return formatTicket(data);
}

export async function createTicket( ticket: CreateTicketInput ): Promise<Ticket> {
  const data = await request<ApiTicket>("/tickets", {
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

export async function updateTicketStatus( id: number, status: TicketStatus ): Promise<Ticket> {
  const data = await request<ApiTicket>(`/staff/tickets/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

  return formatTicket(data);
}

export async function addComment( id: number, content: string, role: UserRole ): Promise<Comment> {
  const data = await request<ApiComment>(`/${role === "support_staff" ? "staff" : "customer"}/tickets/${id}/comments`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });

  return formatComment(data);
}

export async function getCustomerTickets( filters: TicketFilters = {} ): Promise<Ticket[]> {
  const params = new URLSearchParams();

  if (filters.status && filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  const query = params.toString();

  const data = await request<ApiTicket[]>(`/customer/tickets${query ? `?${query}` : ""}`);

  return data.map(formatTicket);
}

export async function getCustomerTicket(id: number): Promise<Ticket> {
  const data = await request<ApiTicket>(`/customer/tickets/${id}`);
  return formatTicket(data);
}

export async function createCustomerTicket( ticket: Pick<CreateTicketInput, "title" | "description" | "priority"> ): Promise<Ticket> {
  const data = await request<ApiTicket>("/customer/tickets", {
    method: "POST",
    body: JSON.stringify({
      title: ticket.title,
      description: ticket.description,
      priority: ticket.priority,
    }),
  });

  return formatTicket(data);
}

export async function addCustomerComment(
  id: number,
  content: string,
): Promise<Comment> {
  const data = await request<ApiComment>(
    `/customer/tickets/${id}/comments`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    },
  );

  return formatComment(data);
}

export interface AdminCustomer {
  id: number;
  name: string;
  email: string;
  role: "customer";
  created_at: string;
}

export async function getAdminCustomers( search = "" ): Promise<AdminCustomer[]> {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.set("search", search.trim());
  }

  const query = params.toString();

  return request<AdminCustomer[]>(
    `/admin/users${query ? `?${query}` : ""}`,
  );
}

export async function getAdminCustomerTickets(
  customerId: number,
): Promise<Ticket[]> {
  const data = await request<ApiTicket[]>(
    `/admin/users/${customerId}/tickets`,
  );

  return data.map(formatTicket);
}

export async function createAdminCustomerTicket(
  customerId: number,
  ticket: Pick<CreateTicketInput, "title" | "description" | "priority">,
): Promise<Ticket> {
  const data = await request<ApiTicket>(
    `/admin/users/${customerId}/tickets`,
    {
      method: "POST",
      body: JSON.stringify({
        title: ticket.title,
        description: ticket.description,
        priority: ticket.priority,
      }),
    },
  );

  return formatTicket(data);
}