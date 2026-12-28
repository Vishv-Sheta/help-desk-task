import { Router, type Request, type Response } from "express";
import { checkForUserByEmail, createUser, deactivateUser, getAllCustomers, getAllStaff, getCustomerById, getStaffById, restoreUser, updateUserProfile } from "../dbQuery/userdb.js";
import { getCustomerTickets, createAdminTicket, updateTicketStatus, getCustomerTicketById, getAdminTicketById, createAdminComment, getAllAdminTickets, getStaffAssignedTickets } from "../dbQuery/ticketdb.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import type { TicketStatus } from "../types.js";
import bcrypt from "bcryptjs";
import { publicUser } from "./auth.js";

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

// All admin routes require authentiction, and user must be an admin.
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

// Update a customer or staff account.
router.patch("/users/:id", async (req: Request, res: Response): Promise<void> => {
  const userId = parseUserId(req.params.id);
  const { name, email, password } = req.body ?? {};

  if (!userId) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  if (typeof name !== "string" || name.trim().length < 2) {
    res.status(400).json({ error: "Name must contain at least 2 characters" });
    return;
  }

  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: "Enter a valid email address" });
    return;
  }

  if (password !== undefined && (typeof password !== "string" || (password.length > 0 && password.length < 8))) {
    res.status(400).json({
      error: "Password must contain at least 8 characters",
    });
    return;
  }

  try {
    const customer = await getCustomerById(userId);
    const staff = customer ? null : await getStaffById(userId);

    if (!customer && !staff) {
      res.status(404).json({ error: "Account not found" });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await checkForUserByEmail(normalizedEmail);

    if (existingUser && existingUser.id !== userId) {
      res.status(409).json({
        error: "An account with this email already exists",
      });
      return;
    }

    const updateData: {
      name: string;
      email: string;
      password_hash?: string;
    } = {
      name: name.trim(),
      email: normalizedEmail,
    };

    if (typeof password === "string" && password.length > 0) {
      updateData.password_hash = await bcrypt.hash(password, 12);
    }

    const updatedUser = await updateUserProfile(userId, updateData);

    res.status(200).json({ user: updatedUser });
  } catch (error) {
    console.error("Admin account update error:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      res.status(409).json({
        error: "An account with this email already exists",
      });
      return;
    }

    res.status(500).json({ error: "Could not update account" });
  }
});

// Deactivate a customer or staff account.
router.patch("/users/:id/deactivate", async (req: Request, res: Response): Promise<void> => {
  const userId = parseUserId(req.params.id);

  if (!userId) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  try {
    const user = await deactivateUser(userId);

    if (!user) {
      res.status(404).json({
        error: "Active customer or staff account not found",
      });
      return;
    }

    res.status(200).json({
      message: "Account deactivated successfully",
      user,
    });
  } catch (error) {
    console.error("Account deactivation error:", error);
    res.status(500).json({ error: "Could not deactivate account" });
  }
});

// Restore a deactivated customer or staff account.
router.patch("/users/:id/restore", async (req: Request, res: Response): Promise<void> => {
  const userId = parseUserId(req.params.id);

  if (!userId) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  try {
    const result = await restoreUser(userId);

    if (result.count === 0) {
      res.status(404).json({
        error: "Inactive customer or staff account not found",
      });
      return;
    }

    const user = await getCustomerById(userId) ?? await getStaffById(userId);

    res.status(200).json({
      message: "Account restored successfully",
      user,
    });
  } catch (error) {
    console.error("Account restoration error:", error);
    res.status(500).json({ error: "Could not restore account" });
  }
});

// List all tickets across all customers.
router.get("/tickets", async (req: Request, res: Response): Promise<void> => {
  try {
    const tickets = await getAllAdminTickets();
    res.status(200).json(tickets);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get selected ticket details and its comments for selected customer.
router.get("/users/:id/tickets/:ticketId", async (req, res, next) => {
  try {
    const customerId = Number(req.params.id);
    const ticketId = Number(req.params.ticketId);

    if (
      !Number.isInteger(customerId) ||
      customerId <= 0 ||
      !Number.isInteger(ticketId) ||
      ticketId <= 0
    ) {
      res.status(400).json({ error: "Invalid customer or ticket ID" });
      return;
    }

    const ticket = await getAdminTicketById(customerId, ticketId);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    res.status(200).json(ticket);
  } catch (error) {
    next(error);
  }
});

// Adding staff comments.
router.post("/users/:id/tickets/:ticketId/comments", async (req, res, next) => {
    try {
      const customerId = Number(req.params.id);
      const ticketId = Number(req.params.ticketId);
      const { content } = req.body;

      if (
        !Number.isInteger(customerId) || customerId <= 0 ||
        !Number.isInteger(ticketId) || ticketId <= 0
      ) {
        res.status(400).json({ error: "Invalid customer or ticket ID" });
        return;
      }

      if (typeof content !== "string" || !content.trim()) {
        res.status(400).json({ error: "Comment cannot be empty" });
        return;
      }

      const ticket = await getCustomerTicketById(ticketId, customerId);

      if (!ticket) {
        res.status(404).json({ error: "Ticket not found" });
        return;
      }

      const comment = await createAdminComment(ticketId, content.trim());

      res.status(201).json(comment);
    } catch (error) {
      next(error);
    }
  },
);

// Update customer ticket status by staff
router.patch("/users/:id/tickets/:ticketId/status", async (req, res, next) => {
    try {
      const customerId = Number(req.params.id);
      const ticketId = Number(req.params.ticketId);
      const { status } = req.body ?? {};

      if (
        !Number.isInteger(customerId) || customerId <= 0 ||
        !Number.isInteger(ticketId) || ticketId <= 0
      ) {
        res.status(400).json({ error: "Invalid customer or ticket ID" });
        return;
      }

      const ticket = await getCustomerTicketById(ticketId, customerId);

      if (!ticket) {
        res.status(404).json({ error: "Ticket not found" });
        return;
      }

      const allowedTransitions: Record<string, string[]> = {
        open: ["in_progress"],
        in_progress: ["resolved"],
        resolved: ["open"],
      };

      if (
        typeof status !== "string" ||
        !Object.keys(allowedTransitions).includes(ticket.status) ||
        !allowedTransitions[ticket.status as TicketStatus]?.includes(status as TicketStatus)
      ) {
        res.status(400).json({ error: "Invalid status transition" });
        return;
      }

      const updatedTicket = await updateTicketStatus(ticketId, status as TicketStatus);

      res.status(200).json(updatedTicket);
    } catch (error) {
      next(error);
    }
  },
);

// View tickets belonging to a selected customer.
router.get("/users/:id/tickets", async (req: Request, res: Response): Promise<void> => {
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
router.post("/users/:id/tickets", async (req: Request, res: Response): Promise<void> => {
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

// List all registered staff members.
router.get("/staff", async (req: Request, res: Response): Promise<void> => {
  try {
    const staff = await getAllStaff();
    res.status(200).json(staff);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Registers a new staff member account
router.post("/staff", async (req: Request, res: Response): Promise<void> => {
  const { name, email, password } = req.body ?? {};

  if (typeof name !== "string" || name.trim().length < 2) {
    res.status(400).json({ error: "Name must contain at least 2 characters" });
    return;
  }

  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    res.status(400).json({ error: "Enter a valid email address" });
    return;
  }

  if (typeof password !== "string" || password.length < 8) {
    res.status(400).json({ error: "Password must contain at least 8 characters" });
    return;
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await checkForUserByEmail(normalizedEmail);

    if (existingUser) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await createUser(name.trim(), normalizedEmail, passwordHash, "staff");

    res.status(201).json({
      user: publicUser(user),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not register account" });
  }
});

router.get("/staff/:staffId/tickets", async (req, res) => {
  try {
    const staffId = Number(req.params.staffId);

    if (!Number.isInteger(staffId) || staffId <= 0) {
      return res.status(400).json({
        message: "Invalid staff ID.",
      });
    }

    const staff = await getStaffById(staffId);

    if (!staff) {
      return res.status(404).json({
        message: "Staff member not found.",
      });
    }

    const tickets = await getStaffAssignedTickets(staffId);

    return res.status(200).json(tickets);
  } catch (error) {
    console.error("Failed to fetch staff assigned tickets:", error);

    return res.status(500).json({
      message: "Failed to fetch assigned tickets.",
    });
  }
});

export default router;
