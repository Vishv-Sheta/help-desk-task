export type TicketStatus = "open" | "in_progress" | "resolved";
export type TicketPriority = "low" | "medium" | "high";
export type CommenterRole = "customer" | "support_staff";
export type UserRole = "customer" | "support_staff" | "root";

export interface Comment {
  id: number;
  ticketId: number;
  content: string;
  commenter: CommenterRole;
  createdAt: string;
}

export interface Ticket {
  id: number;
  title: string;
  description: string;
  requester: {
    name: string;
    email: string;
  };
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  comments: Comment[];
}

export interface CreateTicketInput {
  title: string;
  description: string;
  requesterEmail: string;
  priority: TicketPriority;
}

export interface TicketFilters {
  search?: string;
  status?: TicketStatus | "all";
}
