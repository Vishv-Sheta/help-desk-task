import { Router, type Request, type Response } from "express";
import { requireAuth, requireRole, requirePermission } from "../middleware/auth.js";
import type { TicketStatus } from "../types.js";
import { assignStaffToTicket, getAssignedCustomerTicketById, getAssignedTickets, getSharedTicketById, getSharedTickets, getTicketById, getTicketByIdWithRequester, getUnassignedTicketById, getUnassignedTickets, updateTicketStatusByStaff } from "../dbQuery/ticketdb.js";
import { createComment } from "../dbQuery/commentdb.js";
import { getActiveStaffMembers } from "../dbQuery/userdb.js";

import { staffClaimRateLimiter, staffCommentRateLimiter } from "../middleware/rateLimit.js";
import { getTicketParticipants } from "../dbQuery/ticketstaffdb.js";

const router = Router();

function getTicketId(req: Request): number | null {
  const id = Number(req.params.id);

  if(!Number.isSafeInteger(id) || id <= 0) return null;
  
  return id;
}

const validStatuses: TicketStatus[] = [
  "open",
  "in_progress",
  "resolved",
];

// All staff routes require authentiction, and user must be a staff.
router.use(requireAuth, requireRole("staff"));

// Get all shared tickets.
router.get("/shared-tickets", requirePermission("ticket:read"), async (req: Request, res: Response): Promise<void> => {
  try {
    const tickets = await getSharedTickets(req.user!.id);
    res.status(200).json({ tickets });
  } catch (error) {
    console.error("Get staff shared tickets error:", error);
    res.status(500).json({ error: "Could not fetch shared tickets" });
  }
});

// Get details of a shared ticket.
router.get("/shared-tickets/:id", requirePermission("ticket:read"), async (req: Request, res: Response): Promise<void> => {
  const ticketId = getTicketId(req);

  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  try {
    const ticket = await getTicketById(ticketId);

    if (!ticket || ticket.status === "resolved") {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    if (ticket.assigned_staff_id === req.user!.id) {
      res.status(403).json({ error: "This ticket is assigned to you, not shared with you" });
      return;
    }

    const participants = await getTicketParticipants(ticketId);
    const isParticipant = participants.some(
      (participant) => participant.staff_id === req.user!.id,
    );

    if (!isParticipant) {
      res.status(403).json({ error: "You do not have access to this shared ticket" });
      return;
    }

    const ticketDetails = await getSharedTicketById(ticketId);

    if (!ticketDetails) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    res.status(200).json({ ticket: ticketDetails });
  } catch (error) {
    console.error("Get shared staff ticket error:", error);
    res.status(500).json({ error: "Could not fetch shared ticket" });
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

// Get all unassigned tickets.
router.get("/queue", requirePermission("ticket:read"), async (req: Request, res: Response): Promise<void> => {
  try {
    const tickets = await getUnassignedTickets(req.user!.id);
    res.status(200).json({ tickets });
  } catch (error) {
    console.error("Get staff queue error:", error);
    res.status(500).json({ error: "Could not fetch ticket queue" });
  }
});

// Get selected unassigned ticket details.
router.get("/queue/:id", requirePermission("ticket:read"), async (req: Request, res: Response): Promise<void> => {
  try {
    const ticketId = getTicketId(req);
    
    if(!ticketId){
        res.status(400).json({ error: "Invalid Ticket ID" });
        return;
    }
    
    const ticket = await getUnassignedTicketById(ticketId, req.user!.id);
    
    if(!ticket){
        res.status(404).json({ error: "Ticket not found or no longer available in the queue" });
        return;
    }

    res.status(200).json({ ticket });
  } catch (error) {
    console.error("Get unassigned ticket error:", error);
    res.status(500).json({ error: "Failed to fetch ticket" });
  }
});

// Claim an unassigned ticket.
router.post("/tickets/:id/claim", requirePermission("ticket:update"), staffClaimRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const ticketId = getTicketId(req);

    if (!ticketId) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    const result = await assignStaffToTicket(ticketId, req.user!.id);

    if (result.count === 0) {
      const ticket = await getTicketById(ticketId);
      
      if (!ticket) {
        res.status(404).json({ error: "Ticket not found" });
        return;
      }
      
      res.status(409).json({
        error: "Ticket has already been assigned",
      });
      return;
    }

    const ticket = await getTicketByIdWithRequester(ticketId);

    res.status(200).json({
      message: "Ticket claimed successfully",
      ticket,
    });
  } catch (error) {
    console.error("Claim ticket error:", error);
    res.status(500).json({ error: "Could not claim ticket" });
  }
});

// Get tickets assigned to logged-in staff.
router.get("/tickets", requirePermission("ticket:read"), async (req: Request, res: Response): Promise<void> => {
    try {
      const tickets = await getAssignedTickets(req.user!.id)

      res.status(200).json({ tickets });
    } catch (error) {
      console.error("Get assigned tickets error:", error);
      res.status(500).json({ error: "Could not find assigned tckets" });
    }
  },
);

// Get ticket details assigned to logged-in staff.
router.get("/tickets/:id", requirePermission("ticket:read"), async (req: Request, res: Response): Promise<void> => {
    const ticketId = getTicketId(req);

    if (!ticketId) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    try {
      const ticket = await getAssignedCustomerTicketById(ticketId, req.user!.id);

      if (!ticket) {
        res.status(404).json({ error: "Ticket not found or not assigned to you" });
        return;
      }

      res.status(200).json({ ticket });
    } catch (error) {
      console.error("Get staff ticket error:", error);
      res.status(500).json({ error: "Could not fetch ticket" });
    }
  },
);

// Update assigned ticket status
router.patch("/tickets/:id/status", requirePermission("ticket:update"), async (req: Request, res: Response): Promise<void> => {
    const ticketId = getTicketId(req);
    const { status } = req.body ?? {};

    if (!ticketId) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    if(!validStatuses.includes(status)) {
      res.status(400).json({ error: "Invalid ticket status" });
      return;
    }
    try {
      const result = await updateTicketStatusByStaff(ticketId, req.user!.id, status);

      if (result.count === 0) {
        res.status(404).json({ error: "Ticket not found or not assigned to you" });
        return;
      }

      const ticket = await getTicketById(ticketId);

      res.status(200).json({
        message: "Ticket status updated successfully",
        ticket,
      });
    } catch (error) {
      console.error("Update staff ticket status error:", error);
      res.status(500).json({ error: "Could not update ticket status" });
    }
  },
);

// Add a staff comment.
router.post("/tickets/:id/comments", requirePermission("comment:create"), staffCommentRateLimiter, async (req: Request, res: Response): Promise<void> => {
    const ticketId = getTicketId(req);
    const { content } = req.body ?? {};

    if (!ticketId) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    if (typeof content !== "string" || !content.trim()) {
      res.status(400).json({error: "Comment cannot be empty"});
      return;
    }

    try {
      const ticket = await getAssignedCustomerTicketById(ticketId, req.user!.id);
      if(!ticket) {
        res.status(404).json({ error: "Ticket not found or not assigned to you" });
        return;
      }
      const comment = await createComment(ticketId, content.trim(), "support_staff");

      res.status(201).json({
        message: "Comment added successfully",
        comment,
      });
    } catch (error) {
      console.error("Add staff comment error:", error);
      res.status(500).json({ error: "Could not add comment" });
    }
  },
);

export default router;