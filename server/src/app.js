import express from "express";
import { db } from "./db.js";

const allowedTransitions = {
  open: ["in_progress"],
  in_progress: ["resolved"],
  resolved: ["open"],
};

const validPriorities = ["low", "medium", "high"];
const validStatuses = ["open", "in_progress", "resolved"];

function getTicket(id) {
  return db.prepare("SELECT * FROM tickets WHERE id = ?").get(id);
}

function parseTicketId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function createApp() {
  const app = express();

  // Log each request when its response is sent.
  app.use((req, res, next) => {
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
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Get tickets with optional status and title filters.
  app.get("/api/tickets", (req, res) => {
    const { status, search } = req.query;

    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ error: "Invalid status filter" });
    }

    if (search !== undefined && typeof search !== "string") {
      return res.status(400).json({ error: "Invalid search value" });
    }

    let query = "SELECT * FROM tickets";
    const conditions = [];
    const params = [];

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

    const tickets = db.prepare(query).all(...params);

    res.status(200).json(tickets);
  });

  // Create a ticket.
  app.post("/api/tickets", (req, res) => {
    const { title, description, requester_email, priority } = req.body ?? {};

    if (
      typeof title !== "string" ||
      title.trim().length < 3 ||
      title.trim().length > 100
    ) {
      return res.status(400).json({
        error: "Title must be between 3 and 100 characters",
      });
    }

    if (typeof description !== "string" || !description.trim()) {
      return res.status(400).json({
        error: "Description is required",
      });
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      typeof requester_email !== "string" ||
      !emailPattern.test(requester_email.trim())
    ) {
      return res.status(400).json({
        error: "A valid requester email is required",
      });
    }

    if (!validPriorities.includes(priority)) {
      return res.status(400).json({ error: "Invalid priority" });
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
  app.get("/api/tickets/:id", (req, res) => {
    const id = parseTicketId(req.params.id);

    if (!id) {
      return res.status(400).json({ error: "Invalid ticket ID" });
    }

    const ticket = getTicket(id);

    if (!ticket) {
      return res.status(404).json({ error: "Ticket not found" });
    }

    const comments = db.prepare(`
      SELECT * FROM comments
      WHERE ticket_id = ?
      ORDER BY created_at ASC, id ASC
    `).all(id);

    res.status(200).json({ ...ticket, comments });
  });

  // Change ticket status.
  app.patch("/api/tickets/:id/status", (req, res) => {
    const id = parseTicketId(req.params.id);

    if (!id) {
      return res.status(400).json({ error: "Invalid ticket ID" });
    }

    const ticket = getTicket(id);

    if (!ticket) {
      return res.status(404).json({ error: "Ticket not found" });
    }

    const { status } = req.body ?? {};

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const allowed = allowedTransitions[ticket.status];

    if (!allowed.includes(status)) {
      return res.status(400).json({
        error: "Invalid status transition",
      });
    }

    db.prepare("UPDATE tickets SET status = ? WHERE id = ?").run(
      status,
      id
    );

    res.status(200).json(getTicket(id));
  });

  // Add a comment to a ticket.
  app.post("/api/tickets/:id/comments", (req, res) => {
    const id = parseTicketId(req.params.id);

    if (!id) {
      return res.status(400).json({ error: "Invalid ticket ID" });
    }

    if (!getTicket(id)) {
      return res.status(404).json({ error: "Ticket not found" });
    }

    const { content } = req.body ?? {};

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        error: "Comment content is required",
      });
    }

    const createdAt = new Date().toISOString();

    const result = db.prepare(`
      INSERT INTO comments (ticket_id, content, created_at)
      VALUES (?, ?, ?)
    `).run(id, content.trim(), createdAt);

    const comment = db.prepare(
      "SELECT * FROM comments WHERE id = ?"
    ).get(Number(result.lastInsertRowid));

    res.status(200).json(comment);
  });

  // Handle unknown endpoints.
  app.use((_req, res) => {
    res.status(404).json({ error: "Endpoint not found" });
  });

  // Handle malformed JSON and unexpected errors.
  app.use((err, req, res, _next) => {
    console.error(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`,
      err
    );

    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({
        error: "Invalid JSON body",
      });
    }

    const status =
      Number.isInteger(err.status) && err.status >= 400 && err.status < 500
        ? err.status
        : 500;

    res.status(status).json({
      error: status === 500 ? "Internal server error" : err.message,
    });
  });

  return app;
}
