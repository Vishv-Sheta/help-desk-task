import { Router, type Request, type Response } from "express";
import { getCustomerTickets, getCustomerTicketById, createCustomerTicket, updateCustomerTicket } from "../dbQuery/ticketdb.js";
import { getCommentsByTicketId, createComment } from "../dbQuery/commentdb.js";
import { requireAuth, requireCustomer, requirePermission } from "../middleware/auth.js";
import { getAppSettings } from "../dbQuery/settingsdb.js";
import { TicketPriority } from "../types.js";
import { error } from "node:console";

const router = Router();

function parseTicketId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// All customer routes require authentication.
router.use(requireAuth, requireCustomer);

// Get the logged-in customer's tickets.
router.get("/tickets", requirePermission("ticket:read"), async (req: Request, res: Response): Promise<void> => {

  const { status, search } = req.query;

  const validStatuses = ["open", "in_progress", "resolved"];

  if (status !== undefined &&
      (typeof status !== "string" || !validStatuses.includes(status))) {
    res.status(400).json({ error: "Invalid status filter" });
    return;
  }

  if (search !== undefined && typeof search !== "string") {
    res.status(400).json({ error: "Invalid search value" });
    return;
  }

  try {
    const tickets = await getCustomerTickets(
      req.user!.id,
      status as "open" | "in_progress" | "resolved" | undefined,
      search as string | undefined,
    );

    res.status(200).json(tickets);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create a ticket for the logged-in customer.
router.post("/tickets", requirePermission("ticket:create"), async (req: Request, res: Response): Promise<void> => {

  const { title, description, priority } = req.body ?? {};

  if (
    typeof title !== "string" ||
    title.trim().length < 3 ||
    title.trim().length > 100
  ) {
    res.status(400).json({
      error: "Title must be between 3 and 100 characters",
    });
    return;
  }

  if (typeof description !== "string" || !description.trim()) {
    res.status(400).json({ error: "Description is required" });
    return;
  }

  try {
    const settings = await getAppSettings();
    const ticketPriority = priority === undefined ? settings.default_ticket_priority : priority;
    if (!["low", "medium", "high"].includes(ticketPriority)) {
      res.status(400).json({ error: "Invalid priority" });
      return;
    }
    
    const ticket = await createCustomerTicket({
      requesterId: req.user!.id,
      title: title.trim(),
      description: description.trim(),
      priority: ticketPriority as TicketPriority,
    });

    res.status(201).json(ticket);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get selected ticket details and its comments for the logged-in customer.
router.get("/tickets/:id", requirePermission("ticket:read"), async (req: Request, res: Response): Promise<void> => {

  const rawId = req.params.id;
  if (typeof rawId !== "string") {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }
  const id = parseTicketId(rawId);

  if (!id) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  try {
    const ticket = await getCustomerTicketById(id, req.user!.id);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const comments = await getCommentsByTicketId(id);
    res.status(200).json({ ...ticket, comments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get selected ticket details and its comments for the logged-in customer.
// {
//   "title": "Updated title",
//   "description": "Updated description",
//   "priority": "high"
// }
router.patch("/tickets/:id", requirePermission("ticket:update"), async (req: Request, res: Response): Promise<void> => {
  const rawId = req.params.id;
  if (typeof rawId !== "string") {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }
  const id = parseTicketId(rawId);

  if (!id) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  const { title, description, priority } = req.body ?? {};

  if( typeof title !== "string" || title.trim().length < 3 || title.trim().length > 100) {
    res.status(400).json({ error: "Title must be between 3 and 100 characters" });
    return;
  }
  
  if( typeof description !== "string" || !description.trim()) {
    res.status(400).json({ error: "Description is required" });
    return;
  }
  
  if(!["low", "medium", "high"].includes(priority)) {
    res.status(400).json({ error: "Invalid priority" });
    return;
  }

  try {
    const settings = await getAppSettings();
    if(!settings.customer_ticket_editing){
      res.status(403).json({ error: "Customer ticket editing is currently disabled" });
      return;
    }
    
    const existingTicket = await getCustomerTicketById(id, req.user!.id);

    if (!existingTicket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    if (existingTicket.status !== "open") {
      res.status(409).json({ error: "Only open tickets can be edited" });
      return;
    }

    const updatedTicket = await updateCustomerTicket(id, req.user!.id, title.trim(), description.trim(), priority);
    if(!updatedTicket) {
      res.status(409).json({ error: "Ticket could not be updated. Please try again." });
      return;
    }
    res.status(200).json(updatedTicket);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Add a comment to one of the customer's own tickets.
router.post("/tickets/:id/comments", requirePermission("comment:create"), async (req: Request, res: Response): Promise<void> => {

  const rawId = req.params.id;
  if (typeof rawId !== "string") {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }
  const id = parseTicketId(rawId);
  const { content } = req.body ?? {};

  if (!id) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }

  if (typeof content !== "string" || !content.trim()) {
    res.status(400).json({ error: "Comment content is required" });
    return;
  }

  try {
    const ticket = await getCustomerTicketById(id, req.user!.id);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const comment = await createComment(id, content.trim(), "customer");
    res.status(201).json(comment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
