import type { Comment, CommenterRole, CreateTicketInput, Ticket, TicketPriority, TicketStatus, UserRole, TicketParticipant, InternalMessage } from "./types";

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
  assigned_staff_id?: number | null;
  title: string;
  description: string;
  requester: {
    name: string;
    email: string;
  };
  resolver?: {
    id: number;
    name: string;
  } | null;
  priority: TicketPriority;
  status: TicketStatus;
  created_at: string;
  comments?: ApiComment[];
}

export interface AdminAppSettings {
  id: number;
  application_name: string;
  support_email: string | null;
  default_ticket_priority: TicketPriority;
  customer_ticket_editing: boolean;
  updated_at: string;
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
    assigned_staff_id: ticket.assigned_staff_id,
    title: ticket.title,
    description: ticket.description,
    requester: ticket.requester,
    resolver: ticket.resolver ?? null,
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

export async function getCustomerTickets(): Promise<Ticket[]> {
  const data = await request<ApiTicket[]>(`/customer/tickets`);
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

export async function updateCustomerTicket( ticketId: number, data: { title: string; description: string; priority: TicketPriority; } ) {
  const ticket = await request<ApiTicket>(
    `/customer/tickets/${ticketId}`,
    {
      method: "PATCH",
      body: JSON.stringify(data),
    },
  );
  return formatTicket(ticket);
}

export async function addCustomerComment( id: number, content: string ): Promise<Comment> {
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
  is_active: boolean;
  ticketCount: number;
}

export async function getAdminCustomers(): Promise<AdminCustomer[]> {
  return request<AdminCustomer[]>(`/admin/users`);
}

export async function updateAdminCustomer(customerId: number, customer: { name: string; email: string; password?: string }): Promise<AdminCustomer> {
  const data = await request<{ user: AdminCustomer }>(`/admin/users/${customerId}`, {
      method: "PATCH",
      body: JSON.stringify(customer),
    },
  );

  return data.user;
}

export async function updateAdminStaff(staffId: number, staff: { name: string; email: string; password?: string }): Promise<AdminStaff> {
  const data = await request<{ user: AdminStaff }>(`/admin/users/${staffId}`, {
      method: "PATCH",
      body: JSON.stringify(staff),
    },
  );

  return data.user;
}

export async function deactivateAdminUser(userId: number): Promise<void> {
  await request<unknown>(`/admin/users/${userId}/deactivate`, {
    method: "PATCH",
  });
}

export async function restoreAdminCustomer(customerId: number): Promise<AdminCustomer> {
  const data = await request<{ user: AdminCustomer }>(`/admin/users/${customerId}/restore`, {
      method: "PATCH",
    },
  );
  return data.user;
}

export async function restoreAdminStaff(staffId: number): Promise<AdminStaff> {
  const data = await request<{ user: AdminStaff }>(`/admin/users/${staffId}/restore`, {
      method: "PATCH",
    },
  );
  return data.user;
}

export async function getAdminCustomerTickets( customerId: number ): Promise<Ticket[]> {
  const data = await request<ApiTicket[]>(
    `/admin/users/${customerId}/tickets`,
  );

  return data.map(formatTicket);
}

export async function getAdminCustomerTicket( customerId: number, ticketId: number ): Promise<Ticket> {
  const data = await request<ApiTicket>(`/admin/users/${customerId}/tickets/${ticketId}`);
  return formatTicket(data);
}

export async function createAdminCustomerTicket( customerId: number, ticket: Pick<CreateTicketInput, "title" | "description" | "priority">): Promise<Ticket> {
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

export async function addAdminComment( customerId: number, ticketId: number, content: string ): Promise<Comment> {
  const data = await request<ApiComment>(
    `/admin/users/${customerId}/tickets/${ticketId}/comments`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    },
  );

  return formatComment(data);
}

export async function updateAdminTicketStatus( customerId: number, ticketId: number, status: TicketStatus ): Promise<Ticket> {
  const data = await request<ApiTicket>(
    `/admin/users/${customerId}/tickets/${ticketId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );

  return formatTicket(data);
}

export async function getStaffQueue(): Promise<Ticket[]> {
  const data = await request<{ tickets: ApiTicket[] }>("/staff/queue");
  return data.tickets.map(formatTicket);
}

export async function getStaffQueueTicket(ticketId: number): Promise<Ticket> {
  const data = await request<{ ticket: ApiTicket }>(
    `/staff/queue/${ticketId}`
  );

  return formatTicket(data.ticket);
}

export async function claimStaffTicket(ticketId: number): Promise<Ticket> {
  const data = await request<{ ticket: ApiTicket }>(
    `/staff/tickets/${ticketId}/claim`,
    {
      method: "POST",
    },
  );

  return formatTicket(data.ticket);
}

export async function getStaffTickets(): Promise<Ticket[]> {
  const data = await request<{ tickets: ApiTicket[] }>("/staff/tickets");
  return data.tickets.map(formatTicket);
}

export async function getStaffTicket(ticketId: number): Promise<Ticket> {
  const data = await request<{ ticket: ApiTicket }>(
    `/staff/tickets/${ticketId}`,
  );

  return formatTicket(data.ticket);
}

export async function getSharedTickets(): Promise<Ticket[]> {
  const data = await request<{ tickets: ApiTicket[] }>("/staff/shared-tickets");
  return data.tickets.map(formatTicket);
}

export async function getSharedTicket(ticketId: number): Promise<Ticket> {
  const data = await request<{ ticket: ApiTicket }>(
    `/staff/shared-tickets/${ticketId}`,
  );

  return formatTicket(data.ticket);
}

export async function addStaffComment(ticketId: number, content: string): Promise<Comment> {
  const data = await request<{ comment: ApiComment }>(
    `/staff/tickets/${ticketId}/comments`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    },
  );

  return formatComment(data.comment);
}

export async function updateStaffTicketStatus(ticketId: number, status: TicketStatus): Promise<Ticket> {
  const data = await request<{ ticket: ApiTicket }>(
    `/staff/tickets/${ticketId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );

  return formatTicket(data.ticket);
}

export interface AdminStaff {
  id: number;
  name: string;
  email: string;
  role: "staff";
  created_at: string;
  is_active: boolean;
  _count: {
    assigned_tickets: number;
  };
}

export async function createAdminStaff(
  staff: { name: string; email: string; password: string },
): Promise<AdminStaff> {
  const data = await request<{ user: AdminStaff }>("/admin/staff", {
    method: "POST",
    body: JSON.stringify(staff),
  });

  return data.user;
}

interface ApiAdminTicket extends ApiTicket {
  requester: {
    id: number;
    name: string;
    email: string;
  };
}

export interface AdminTicket extends Ticket {
  customerId: number;
}

export async function getAdminStaff(): Promise<AdminStaff[]> {
  return request<AdminStaff[]>("/admin/staff");
}

export async function getAdminTickets(): Promise<AdminTicket[]> {
  const data = await request<ApiAdminTicket[]>("/admin/tickets");

  return data.map((ticket) => ({
    ...formatTicket(ticket),
    customerId: ticket.requester.id,
  }));
}

export interface AdminStaffTicket {
  id: number;
  title: string;
  priority: string;
  status: string;
  created_at: string;
  requester: {
    id: number;
    name: string;
    email: string;
  };
}

export async function getAdminStaffAssignedTickets(
  staffId: number,
): Promise<AdminStaffTicket[]> {
  return request<AdminStaffTicket[]>(`/admin/staff/${staffId}/tickets`);
}


export async function getPublicAppSettings(): Promise<
  Pick<
    AdminAppSettings,
    | "application_name"
    | "support_email"
    | "default_ticket_priority"
    | "customer_ticket_editing"
  >
> {
  return request("/settings");
}


export async function getAdminSettings(): Promise<AdminAppSettings> {
  return request<AdminAppSettings>("/admin/settings");
}

export async function updateAdminSettings(
  settings: Partial<
    Pick<
      AdminAppSettings,
      | "application_name"
      | "support_email"
      | "default_ticket_priority"
      | "customer_ticket_editing"
    >
  >,
): Promise<AdminAppSettings> {
  return request<AdminAppSettings>("/admin/settings", {
    method: "PATCH",
    body: JSON.stringify(settings),
  });
}

export async function getTicketParticipants(ticketId: number): Promise<TicketParticipant[]> {
  const data = await request<{ participants: TicketParticipant[] }>(`/collab/${ticketId}/participants`);
  return data.participants;
}

export async function addTicketParticipant(ticketId: number, staffId: number): Promise<TicketParticipant> {
  const data = await request<{ participant: TicketParticipant }>(
    `/collab/${ticketId}/participants`,
    {
      method: "POST",
      body: JSON.stringify({ staffId }),
    },
  );
  return data.participant;
}

export async function removeTicketParticipant(ticketId: number, staffId: number): Promise<void> {
  await request<unknown>(
    `/collab/${ticketId}/participants/${staffId}`,
    {
      method: "DELETE",
    },
  );
}

export async function getInternalMessages(ticketId: number): Promise<InternalMessage[]> {
  const data = await request<{ messages: InternalMessage[] }>(`/collab/${ticketId}/messages`);
  return data.messages;
}

export async function sendInternalMessage(ticketId: number, content: string): Promise<InternalMessage> {
  const data = await request<{ message: InternalMessage }>(
    `/collab/${ticketId}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    },
  );
  return data.message;
}

export interface AvailableStaff {
  id: number;
  name: string;
  email: string;
}

export async function getAvailableStaff(): Promise<AvailableStaff[]> {
  const data = await request<{ staff: AvailableStaff[] }>("/collab/available-staff");
  return data.staff;
}