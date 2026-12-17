import request from "supertest";
import { beforeEach, beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { execSync } from "node:child_process";
import { existsSync, unlinkSync } from "node:fs";
import path from "node:path";

const testDatabaseUrl = "file:./data/test.sqlite";
const databasePath = path.resolve(process.cwd(), "data/test.sqlite");

vi.stubEnv("DATABASE_URL", testDatabaseUrl);

const { prisma } = await import("./config/prisma.js");
const { createApp } = await import("./app.js");

const app = createApp();

beforeAll(() => {
  console.log("[TEST DB] Preparing temporary database...");

  execSync(
    "npx prisma db push --config prisma7.config.ts",
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_URL: testDatabaseUrl,
      },
      stdio: "inherit",
    }
  );

  console.log("[TEST DB] Schema created successfully.");
});

beforeEach(async () => {
  await prisma.comments.deleteMany();
  await prisma.tickets.deleteMany();
});

afterAll(async () => {
  console.log("[TEST DB] Disconnecting Prisma...");

  try {
    await prisma.$disconnect();
  } finally {
    for (const file of [
      databasePath,
      `${databasePath}-wal`,
      `${databasePath}-shm`,
    ]) {
      if (existsSync(file)) {
        unlinkSync(file);
        console.log(`[TEST DB] Deleted: ${file}`);
      }
    }

    vi.unstubAllEnvs();
  }
});

async function createTestTicket(title = "Login issue", priority = "high") {
  return request(app)
    .post("/api/tickets")
    .send({
      title,
      description: "Unable to log into the application.",
      requester_email: "test@testing.com",
      priority,
    });
}

describe("Ticket API", () => {
  it("creates a ticket with valid data", async () => {
    const response = await createTestTicket();

    expect(response.status).toBe(200);
    expect(response.body.title).toBe("Login issue");
    expect(response.body.status).toBe("open");
    expect(response.body.priority).toBe("high");
  });

  it("rejects tickets with invalid data", async () => {
    const response = await request(app)
      .post("/api/tickets")
      .send({
        title: "Hi",
        description: "",
        requester_email: "invalid-email",
        priority: "urgent",
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toBeTruthy();
  });

  it("allows valid status transitions and rejects invalid ones", async () => {
    const created = await createTestTicket();
    const ticketId = created.body.id;

    const firstChange = await request(app)
      .patch(`/api/staff/tickets/${ticketId}/status`)
      .send({ status: "in_progress" });

    expect(firstChange.status).toBe(200);
    expect(firstChange.body.status).toBe("in_progress");

    const invalidChange = await request(app)
      .patch(`/api/staff/tickets/${ticketId}/status`)
      .send({ status: "open" });

    expect(invalidChange.status).toBe(400);
    expect(invalidChange.body.error).toBe("Invalid status transition");

    const secondChange = await request(app)
      .patch(`/api/staff/tickets/${ticketId}/status`)
      .send({ status: "resolved" });

    expect(secondChange.status).toBe(200);
    expect(secondChange.body.status).toBe("resolved");

    const finalChange = await request(app)
      .patch(`/api/staff/tickets/${ticketId}/status`)
      .send({ status: "open" });

    expect(finalChange.status).toBe(200);
    expect(finalChange.body.status).toBe("open");
  });

  it("adds comments and returns them newest first", async () => {
  const created = await createTestTicket();
  const ticketId = created.body.id;

  const first = await request(app)
    .post(`/api/customer/tickets/${ticketId}/comments`)
    .send({ content: "First comment" });

  const second = await request(app)
    .post(`/api/staff/tickets/${ticketId}/comments`)
    .send({ content: "Second comment" });

  expect(first.status).toBe(200);
  expect(second.status).toBe(200);

  const details = await request(app).get(`/api/customer/tickets/${ticketId}`);

  expect(details.status).toBe(200);
  expect(details.body.comments).toHaveLength(2);
  expect(details.body.comments[0].content).toBe("Second comment");
  expect(details.body.comments[0].commenter).toBe("support_staff");
  expect(details.body.comments[1].content).toBe("First comment");
  expect(details.body.comments[1].commenter).toBe("customer");
});

  it("filters tickets by title and status", async () => {
    await createTestTicket("Login issue", "high");
    await createTestTicket("Payment issue", "low");

    const tickets = await request(app)
      .get("/api/tickets?search=login");

    expect(tickets.status).toBe(200);
    expect(tickets.body).toHaveLength(1);
    expect(tickets.body[0].title).toBe("Login issue");

    const status = await request(app)
      .get("/api/tickets?status=open");

    expect(status.status).toBe(200);
    expect(status.body).toHaveLength(2);
    expect(status.body.every((ticket: { status: string }) => ticket.status === "open")).toBe(true);
  });
});