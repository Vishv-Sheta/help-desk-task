import express, {type Request, type Response, type NextFunction} from "express";
import { db } from "./db.js";

type TicketStatus = "open" | "in_progress" | "resolved";
type TicketPriority = "low" | "medium" | "high";

interface Ticket {
  id: number;
  title: string;
  description: string;
  requester_email: string;
  priority: TicketPriority;
  status: TicketStatus;
  created_at: string;
}

interface Comment {
  id: number;
  ticket_id: number;
  content: string;
  created_at: string;
}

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

function getTicket(id: number): Ticket | undefined {
  return db.prepare("SELECT * FROM tickets WHERE id = ?").get(id) as | Ticket | undefined;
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

  // Get server health status.
  app.get("/api/health", (_req: Request, res: Response) : void => {
    res.json({ status: "ok" });
  });

  // Get tickets with optional status and title filters.
  app.get("/api/tickets", (req: Request, res: Response) : void => {
    const { status, search } = req.query;

    if (status !== undefined && !isTicketStatus(status)) {
      res.status(400).json({ error: "Invalid status filter" });
      return;
    }

    if (search !== undefined && typeof search !== "string") {
      res.status(400).json({ error: "Invalid search value" });
      return;
    }

    let query = "SELECT * FROM tickets";
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (status) {
      conditions.push("status = ?");
      params.push(status);
    }

    if (search) {
      conditions.push("LOWER(title) LIKE LOWER(?)");
      params.push(`%${search.trim()}%`);
    }

    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }

    query += " ORDER BY created_at DESC, id DESC";

    const tickets = db.prepare(query).all(...params) as Ticket[];

    res.status(200).json(tickets);
  });

  // Create a ticket.
  app.post("/api/tickets", (req: Request, res: Response) : void => {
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

    const createdAt = new Date().toISOString();

    const result = db.prepare(`
      INSERT INTO tickets (
        title, description, requester_email, priority, status, created_at
      )
      VALUES (?, ?, ?, ?, 'open', ?)
    `).run(
      title.trim(),
      description.trim(),
      requester_email.trim(),
      priority,
      createdAt
    );

    const ticket = getTicket(Number(result.lastInsertRowid));

    res.status(200).json(ticket);
  });

  // Get one ticket details and its comments.
  app.get("/api/tickets/:id", (req: Request, res: Response) : void => {
    const id = parseTicketId(req.params.id);

    if (!id) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    const ticket = getTicket(id);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const comments = db.prepare(`
      SELECT * FROM comments
      WHERE ticket_id = ?
      ORDER BY created_at ASC, id ASC
    `).all(id) as Comment[];

    res.status(200).json({ ...ticket, comments });
  });

  // Change ticket status.
  app.patch("/api/tickets/:id/status", (req: Request, res: Response) : void => {
    const id = parseTicketId(req.params.id);

    if (!id) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    const ticket = getTicket(id);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const { status } = req.body ?? {};

    if (!isTicketStatus(status)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }

    const allowed = allowedTransitions[ticket.status];

    if (!allowed.includes(status)) {
      res.status(400).json({ error: "Invalid status transition" });
      return
    }

    db.prepare("UPDATE tickets SET status = ? WHERE id = ?").run(status, id);

    res.status(200).json(getTicket(id));
  });

  // Add a comment to a ticket.
  app.post("/api/tickets/:id/comments", (req: Request, res: Response) : void => {
    const id = parseTicketId(req.params.id);

    if (!id) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    if (!getTicket(id)) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const { content } = req.body ?? {};

    if (typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "Comment content is required" });
      return;
    }

    const createdAt = new Date().toISOString();

    const result = db.prepare(`
      INSERT INTO comments (ticket_id, content, created_at)
      VALUES (?, ?, ?)
    `).run(id, content.trim(), createdAt);

    const comment = db.prepare(
      "SELECT * FROM comments WHERE id = ?"
    ).get(Number(result.lastInsertRowid)) as Comment | undefined;

    res.status(200).json(comment);
  });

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
      res.status(400).json({
        error: "Invalid JSON body",
      });
      return;
    }

    const status =
      Number.isInteger(err.status) && err.status! >= 400 && err.status! < 500
        ? err.status!
        : 500;

    res.status(status).json({
      error: status === 500 ? "Internal server error" : err.message,
    });
  });

  return app;
}
