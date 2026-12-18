import { Router, type Request, type Response } from "express";
import { getAllCustomers, getCustomerById } from "../dbQuery/userdb.js";
import { getCustomerTickets, createAdminTicket } from "../dbQuery/ticketdb.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

function parseUserId(value: unknown): number | null {
  if (typeof value !== "string") return null;

  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isTicketPriority(
  value: unknown,
): value is "low" | "medium" | "high" {
  return value === "low" || value === "medium" || value === "high";
}

router.use(requireAuth, requireAdmin);

// List and search registered customers.
router.get("/users", async (req: Request, res: Response): Promise<void> => {
  const { search } = req.query;

  if (search !== undefined && typeof search !== "string") {
    res.status(400).json({ error: "Invalid search value" });
    return;
  }

  try {
    const users = await getAllCustomers(search as string | undefined);
    res.status(200).json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// View tickets belonging to a selected customer.
router.get(
  "/users/:id/tickets",
  async (req: Request, res: Response): Promise<void> => {
    const userId = parseUserId(req.params.id);

    if (!userId) {
      res.status(400).json({ error: "Invalid user ID" });
      return;
    }

    try {
      const customer = await getCustomerById(userId);

      if (!customer) {
        res.status(404).json({ error: "Customer not found" });
        return;
      }

      const tickets = await getCustomerTickets(userId);
      res.status(200).json(tickets);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// Create a ticket for a selected customer.
router.post(
  "/users/:id/tickets",
  async (req: Request, res: Response): Promise<void> => {
    const userId = parseUserId(req.params.id);
    const { title, description, priority } = req.body ?? {};

    if (!userId) {
      res.status(400).json({ error: "Invalid user ID" });
      return;
    }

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

    if (!isTicketPriority(priority)) {
      res.status(400).json({ error: "Invalid priority" });
      return;
    }

    try {
      const customer = await getCustomerById(userId);

      if (!customer) {
        res.status(404).json({ error: "Customer not found" });
        return;
      }

      const ticket = await createAdminTicket({
        requesterId: customer.id,
        requesterEmail: customer.email,
        title: title.trim(),
        description: description.trim(),
        priority,
      });

      res.status(201).json(ticket);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
