import { Router, type Request, type Response } from "express";

import { requireAuth, requireRole, requirePermission } from "../middleware/auth.js";

import { getTicketById } from "../dbQuery/ticketdb.js";

import { getTicketParticipants, addTicketParticipant, removeTicketParticipant } from "../dbQuery/ticketstaffdb.js";

import { getInternalMessages, createInternalMessage } from "../dbQuery/internalmessagedb.js";

import { getActiveStaffMembers, getUserById } from "../dbQuery/userdb.js";

const router = Router();

router.use(requireAuth, requireRole("staff", "admin"), requirePermission("ticket:read"));

function getTicketId(req: Request): number | null {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) return null;

  return id;
}

function getStaffId(value: unknown): number | null {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) return null;

  return id;
}

async function canAccessCollaboration(ticketId: number, userId: number, role: string) {
  const ticket = await getTicketById(ticketId);

  if (!ticket) return { ticket: null, allowed: false };

  if (role === "admin" || ticket.assigned_staff_id === userId) {
    return { ticket, allowed: true };
  }

  const participants = await getTicketParticipants(ticketId);

  return { ticket, allowed: participants.some((participant) => participant.staff_id === userId) };
}

function canManageParticipants( ticket: { assigned_staff_id: number | null }, userId: number, role: string): boolean {
  return role === "admin" || ticket.assigned_staff_id === userId;
}

// Get ticket participants.
router.get("/:id/participants", async (req: Request, res: Response): Promise<void> => {
  const ticketId = getTicketId(req);

  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  try {
    const access = await canAccessCollaboration(ticketId, req.user!.id, req.user!.role);

    if (!access.ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    if (!access.allowed) {
      res.status(403).json({ error: "You cannot access this ticket's collaboration" });
      return;
    }

    const participants = await getTicketParticipants(ticketId);

    res.status(200).json({ participants });
  } catch (error) {
    console.error("Get ticket participants error:", error);
    res.status(500).json({ error: "Could not fetch ticket participants" });
  }
});

// Add a staff participant.
router.post("/:id/participants", async (req: Request, res: Response): Promise<void> => {
  const ticketId = getTicketId(req);
  const staffId = getStaffId(req.body?.staffId);

  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  if (!staffId) {
    res.status(400).json({ error: "Invalid staff ID" });
    return;
  }

  try {
    const ticket = await getTicketById(ticketId);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    if (!canManageParticipants(ticket, req.user!.id, req.user!.role)) {
      res.status(403).json({ error: "Only the assigned staff member or an admin can manage participants" });
      return;
    }

    if (ticket.assigned_staff_id === staffId) {
      res.status(409).json({ error: "Assigned staff member already has access" });
      return;
    }

    const staff = await getUserById(staffId);

    if (!staff || !staff.is_active || staff.role !== "staff") {
      res.status(404).json({ error: "Active staff account not found" });
      return;
    }

    const participants = await getTicketParticipants(ticketId);

    if (participants.some((participant) => participant.staff_id === staffId)) {
      res.status(409).json({ error: "Staff member is already a participant" });
      return;
    }

    const participant = await addTicketParticipant(
      ticketId,
      staffId,
      req.user!.id,
    );

    res.status(201).json({
      message: "Staff member added successfully",
      participant,
    });
  } catch (error) {
    console.error("Add ticket participant error:", error);
    res.status(500).json({ error: "Could not add ticket participant" });
  }
});

// Remove a staff participant.
router.delete("/:id/participants/:staffId", async (req: Request, res: Response): Promise<void> => {
  const ticketId = getTicketId(req);
  const staffId = getStaffId(req.params.staffId);

  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  if (!staffId) {
    res.status(400).json({ error: "Invalid staff ID" });
    return;
  }

  try {
    const ticket = await getTicketById(ticketId);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    if (!canManageParticipants(ticket, req.user!.id, req.user!.role)) {
      res.status(403).json({ error: "Only the assigned staff member or an admin can manage participants" });
      return;
    }

    if (ticket.assigned_staff_id === staffId) {
      res.status(400).json({ error: "The assigned staff member cannot be removed as a participant" });
      return;
    }

    const participants = await getTicketParticipants(ticketId);

    if (!participants.some((participant) => participant.staff_id === staffId)) {
      res.status(404).json({ error: "Participant not found" });
      return;
    }

    await removeTicketParticipant(ticketId, staffId);

    res.status(200).json({
      message: "Staff member removed successfully",
    });
  } catch (error) {
    console.error("Remove ticket participant error:", error);
    res.status(500).json({ error: "Could not remove ticket participant" });
  }
});

// Get internal messages.
router.get("/:id/messages", async (req: Request, res: Response): Promise<void> => {
  const ticketId = getTicketId(req);

  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  try {
    const access = await canAccessCollaboration(ticketId, req.user!.id, req.user!.role);

    if (!access.ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    if (!access.allowed) {
      res.status(403).json({ error: "You cannot access this ticket's collaboration" });
      return;
    }

    const messages = await getInternalMessages(ticketId);

    res.status(200).json({ messages });
  } catch (error) {
    console.error("Get internal messages error:", error);
    res.status(500).json({ error: "Could not fetch internal messages" });
  }
});

// Send an internal message.
router.post("/:id/messages", async (req: Request, res: Response): Promise<void> => {
  const ticketId = getTicketId(req);
  const content = req.body?.content;

  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  if (typeof content !== "string" || !content.trim()) {
    res.status(400).json({ error: "Message content is required" });
    return;
  }

  if (content.trim().length > 5000) {
    res.status(400).json({ error: "Message cannot exceed 5000 characters" });
    return;
  }

  try {
    const access = await canAccessCollaboration(ticketId, req.user!.id, req.user!.role);

    if (!access.ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    if (!access.allowed) {
      res.status(403).json({ error: "You cannot access this ticket's collaboration" });
      return;
    }

    const message = await createInternalMessage(ticketId, req.user!.id, content.trim());

    res.status(201).json({ message });
  } catch (error) {
    console.error("Create internal message error:", error);
    res.status(500).json({ error: "Could not send internal message" });
  }
});

// Get active staff members for ticket collaboration.
router.get("/available-staff", requirePermission("ticket:read"), async (_req: Request, res: Response): Promise<void> => {
  try {
    const staff = await getActiveStaffMembers();
    res.status(200).json({ staff });
  } catch (error) {
    console.error("Get available staff error:", error);
    res.status(500).json({ error: "Could not fetch available staff" });
  }
});


export default router;
