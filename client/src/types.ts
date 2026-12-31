export type TicketStatus = "open" | "in_progress" | "resolved";
export type TicketPriority = "low" | "medium" | "high";
export type CommenterRole = "customer" | "support_staff";
export type UserRole = "customer" | "staff" | "admin";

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
  assigned_staff_id?: number | null;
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
  createdAt: string;
  comments: Comment[];
}

export interface CreateTicketInput {
  title: string;
  description: string;
  requesterEmail: string;
  priority: TicketPriority;
}

export interface TicketParticipant {
  staff_id: number;
  ticket_id: number;
  added_by: number;
  created_at: string;
  staff: {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    is_active?: boolean;
  };
}

export interface InternalMessage {
  id: number;
  ticket_id: number;
  sender_id: number;
  content: string;
  created_at: string;
  sender: {
    id: number;
    name: string;
    role: UserRole;
  };
}