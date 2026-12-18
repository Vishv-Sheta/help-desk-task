import express, {type Request, type Response, type NextFunction} from "express";

import cookieParser from "cookie-parser";

import authRoutes from "./routes/auth.js";
import customerRoutes from "./routes/customer.js";
import adminRoutes from "./routes/admin.js";

import { getAllTickets, getTicketById, createTicket, updateTicketStatus } from "./dbQuery/ticketdb.js";

import { getCommentsByTicketId, createComment } from "./dbQuery/commentdb.js";

type TicketStatus = "open" | "in_progress" | "resolved";
type TicketPriority = "low" | "medium" | "high";

const allowedTransitions: Record<TicketStatus, TicketStatus[]> = {
  open: ["in_progress"],
  in_progress: ["resolved"],
  resolved: ["open"],
};

const validPriorities: TicketPriority[] = ["low", "medium", "high"];
const validStatuses: TicketStatus[] = ["open", "in_progress", "resolved"];

function isTicketStatus(value: unknown): value is TicketStatus {
  return typeof value === "string" && validStatuses.includes(value as TicketStatus);
}

function isTicketPriority(value: unknown): value is TicketPriority {
  return typeof value === "string" && validPriorities.includes(value as TicketPriority);
}

function parseTicketId(value: unknown): number | null {
  if(typeof value !== "string"){
    return null;
  }
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function createApp() {
  const app = express();

  // Log each request when its response is sent.
  app.use((req: Request, res: Response, next: NextFunction) : void => {
    const start = Date.now();

    res.on("finish", () => {
      console.log(
        `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`
      );
    });

    next();
  });

  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/auth", authRoutes);
  app.use("/api/customer", customerRoutes);
  app.use("/api/admin", adminRoutes);

  // Get server health status.
  app.get("/api/health", (_req: Request, res: Response) : void => {
    res.json({ status: "ok" });
  });

  // Get tickets with optional status and title filters.
  app.get("/api/tickets", async (req: Request, res: Response) : Promise<void> => {
    const { status, search } = req.query;

    if (status !== undefined && !isTicketStatus(status)) {
      res.status(400).json({ error: "Invalid status filter" });
      return;
    }

    if (search !== undefined && typeof search !== "string") {
      res.status(400).json({ error: "Invalid search value" });
      return;
    }

    try {
      const tickets = await getAllTickets(status as TicketStatus | undefined, search as string | undefined);
      res.status(200).json(tickets);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create a ticket.
  app.post("/api/tickets", async (req: Request, res: Response) : Promise<void> => {
    const { title, description, requester_email, priority } = req.body ?? {};

    if (
      typeof title !== "string" ||
      title.trim().length < 3 ||
      title.trim().length > 100
    ) {
      res.status(400).json({ error: "Title must be between 3 and 100 characters" });
      return;
    }

    if (typeof description !== "string" || !description.trim()) {
      res.status(400).json({ error: "Description is required" });
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      typeof requester_email !== "string" ||
      !emailPattern.test(requester_email.trim())
    ) {
      res.status(400).json({ error: "A valid requester email is required" });
      return;
    }

    if (!isTicketPriority(priority)) {
      res.status(400).json({ error: "Invalid priority" });
      return;
    }

    try {
      const ticket = await createTicket({
        title: title.trim(),
        description: description.trim(),
        requesterEmail: requester_email.trim(),
        priority,
      });

      res.status(200).json(ticket);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get one ticket details and its comments for both staff and customers.
  const getTicketDetails = async ( req: Request, res: Response ): Promise<void> => {
    const id = parseTicketId(req.params.id);

    if (!id) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    try {
      const ticket = await getTicketById(id);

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
  };
  app.get("/api/tickets/:id", getTicketDetails);

  // Change ticket status (Staff only).
  app.patch("/api/staff/tickets/:id/status", async (req: Request, res: Response) : Promise<void> => {
    const id = parseTicketId(req.params.id);

    if (!id) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    const { status } = req.body ?? {};

    if (!isTicketStatus(status)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }
    
    try {
      const ticket = await getTicketById(id);

      if (!ticket) {
        res.status(404).json({ error: "Ticket not found" });
        return;
      }

      if (!allowedTransitions[ticket.status as TicketStatus].includes(status)) {
        res.status(400).json({ error: "Invalid status transition" });
        return
      }

      const updatedTicket = await updateTicketStatus(id, status);
      res.status(200).json(updatedTicket);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create comments with the role determined by the endpoint.
  const addComment = (commenter: "customer" | "support_staff") => {
    return async (req: Request, res: Response) : Promise<void> => {
      const id = parseTicketId(req.params.id);

      if (!id) {
        res.status(400).json({ error: "Invalid ticket ID" });
        return;
      }

      const { content } = req.body ?? {};

      if (typeof content !== "string" || !content.trim()) {
        res.status(400).json({ error: "Comment content is required" });
        return;
      }

      try {
        const ticket = await getTicketById(id);
        if (!ticket) {
          res.status(404).json({ error: "Ticket not found" });
          return;
        }

        const comment = await createComment(id, content.trim(), commenter);

        res.status(200).json(comment);
      } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
      }
    }
  };
  app.post("/api/staff/tickets/:id/comments", addComment("support_staff"));
  app.post("/api/customer/tickets/:id/comments", addComment("customer"));

  // Handle unknown endpoints.
  app.use((_req: Request, res: Response) : void => {
    res.status(404).json({ error: "Endpoint not found" });
  });

  // Handle malformed JSON and unexpected errors.
  app.use((err: Error & {status?: number}, req: Request, res: Response, _next: NextFunction) : void => {
    console.error(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`,
      err
    );

    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      res.status(400).json({ error: "Invalid JSON body" });
      return;
    }

    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
