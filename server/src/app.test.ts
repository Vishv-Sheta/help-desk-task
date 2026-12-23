import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import "dotenv/config";

import { setupTestSchema } from "./test-db.js";

if(!process.env.TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL is not configured");
}

vi.stubEnv("DATABASE_URL", process.env.TEST_DATABASE_URL);

const { prisma } = await import("./config/prisma.js");

const { createApp } = await import("./app.js");
const app = createApp();

let emailCounter = 0;

function uniqueEmail(prefix = "customer") {
  emailCounter += 1;
  return `${prefix}-${Date.now()}-${emailCounter}@testing.com`;
}

async function registerCustomer(
  agent: ReturnType<typeof request.agent>,
  email = uniqueEmail(),
) {
  const response = await agent.post("/api/auth/register").send({
    name: "Test Customer",
    email,
    password: "testpassword123",
  });

  return response;
}

async function loginCustomer(
  agent: ReturnType<typeof request.agent>,
  email: string,
  password = "testpassword123",
) {
  const response = await agent.post("/api/auth/login").send({ email, password });

  if (response.status === 200) {
    const accountSessionId = response.body.accountSessionId;

    if (typeof accountSessionId !== "string") {
      throw new Error("Login did not return an account session ID");
    }

    agent.set("X-Account-Session", accountSessionId);
  }
  return response;
}

async function registerLoginCustomer(
  agent: ReturnType<typeof request.agent>,
  email = uniqueEmail(),
) {
  const registration = await await registerCustomer(agent, email);
  
  const login = await loginCustomer(agent, email);
  expect(login.status).toBe(200);

  return registration;
}

async function createAdmin() {
  const password = "adminpassword123";

  const admin = await prisma.users.create({
    data: {
      name: "Test Admin",
      email: uniqueEmail("admin"),
      password_hash: await bcrypt.hash(password, 4),
      role: "admin",
      created_at: new Date().toISOString(),
    },
  });

  return { admin, password };
}

async function createCustomerTicket(
  agent: ReturnType<typeof request.agent>,
  title = "Login issue",
) {
  return agent.post("/api/customer/tickets").send({
    title,
    description: "Unable to log into the application.",
    priority: "high",
  });
}

beforeAll(async () => {
  console.log("[TEST DB] Setting up PostgreSQL test database...");
  await setupTestSchema(prisma);
});

beforeEach(async () => {
  // Delete test records
  await prisma.masterSession.deleteMany();
  await prisma.comments.deleteMany();
  await prisma.tickets.deleteMany();
  await prisma.users.deleteMany();
});

afterAll(async () => {
  if (prisma) {
    console.log("[TEST DB] Disconnecting PostgreSQL test database...");
    await prisma.$disconnect();
  }

  vi.unstubAllEnvs();
});

describe("Health and routing", () => {
  it("returns a successful health response", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
  });

  it("returns 404 for an unknown endpoint", async () => {
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
  });

  it("does not expose the removed legacy ticket endpoint", async () => {
    const response = await request(app).get("/api/tickets");

    expect(response.status).toBe(404);
  });

  it("does not expose the removed legacy staff endpoint", async () => {
    const response = await request(app)
      .patch("/api/staff/tickets/1/status")
      .send({ status: "in_progress" });

    expect(response.status).toBe(404);
  });
});

describe("Authentication", () => {
  it("registers a customer", async () => {
    const agent = request.agent(app);

    const response = await registerCustomer(agent);

    expect(response.status).toBe(201);
    expect(response.body.user ?? response.body).toMatchObject({
      name: "Test Customer",
      role: "customer",
    });
  });

  it("rejects registration with missing fields", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test Customer" });

    expect(response.status).toBe(400);
  });

  it("rejects an invalid email address", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Customer",
        email: "invalid-email",
        password: "testpassword123",
      });

    expect(response.status).toBe(400);
  });

  it("rejects a password shorter than eight characters", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Customer",
        email: uniqueEmail(),
        password: "short",
      });

    expect(response.status).toBe(400);
  });

  it("rejects duplicate email registration", async () => {
    const email = uniqueEmail();

    const first = await registerCustomer(request.agent(app), email);
    const second = await registerCustomer(request.agent(app), email);

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
  });

  it("allows a customer to log in", async () => {
    const agent = request.agent(app);
    const email = uniqueEmail();

    await registerCustomer(agent, email);

    const response = await loginCustomer(agent, email);

    expect(response.status).toBe(200);
  });

  it("rejects an incorrect password", async () => {
    const agent = request.agent(app);
    const email = uniqueEmail();

    await registerCustomer(agent, email);

    const response = await loginCustomer(
      agent,
      email,
      "wrongpassword123",
    );

    expect(response.status).toBe(401);
  });

  it("rejects login for an unknown email", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: uniqueEmail(),
        password: "testpassword123",
      });

    expect(response.status).toBe(401);
  });

  it("rejects access to the session endpoint without login", async () => {
    const response = await request(app).get("/api/auth/me");

    expect(response.status).toBe(401);
  });

  it("returns the logged-in customer from the session endpoint", async () => {
    const agent = request.agent(app);
    const email = uniqueEmail();

    await registerLoginCustomer(agent, email);

    const response = await agent.get("/api/auth/me");

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(email);
    expect(response.body.user.role).toBe("customer");
  });

  it("logs out the customer", async () => {
    const agent = request.agent(app);
    const email = uniqueEmail()

    await registerLoginCustomer(agent, email);

    const logout = await agent.post("/api/auth/logout");

    expect(logout.status).toBe(200);

    const session = await agent.get("/api/auth/me");

    expect(session.status).toBe(401);
  });
});

describe("Customer ticket endpoints", () => {
  it("rejects ticket access without authentication", async () => {
    const response = await request(app).get("/api/customer/tickets");

    expect(response.status).toBe(401);
  });

  it("creates a ticket for the logged-in customer", async () => {
    const agent = request.agent(app);

    const registration = await registerLoginCustomer(agent);
    expect(registration.status).toBe(201);

    const response = await createCustomerTicket(agent);

    expect(response.status).toBe(201);
    expect(response.body.title).toBe("Login issue");
    expect(response.body.status).toBe("open");
  });

  it("rejects a ticket with an invalid title", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    const response = await agent.post("/api/customer/tickets").send({
      title: "AB",
      description: "A valid description.",
      priority: "medium",
    });

    expect(response.status).toBe(400);
  });

  it("rejects a ticket with an invalid priority", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    const response = await agent.post("/api/customer/tickets").send({
      title: "Login issue",
      description: "A valid description.",
      priority: "urgent",
    });

    expect(response.status).toBe(400);
  });

  it("rejects a ticket without a description", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    const response = await agent.post("/api/customer/tickets").send({
      title: "Login issue",
      description: "   ",
      priority: "medium",
    });

    expect(response.status).toBe(400);
  });

  it("returns only the logged-in customer's tickets", async () => {
    const firstCustomer = request.agent(app);
    const secondCustomer = request.agent(app);

    await registerLoginCustomer(firstCustomer);
    await registerLoginCustomer(secondCustomer);

    await createCustomerTicket(firstCustomer, "First customer's ticket");
    await createCustomerTicket(secondCustomer, "Second customer's ticket");

    const response = await firstCustomer.get("/api/customer/tickets");

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].title).toBe("First customer's ticket");
  });

  it("filters the customer's tickets by search text", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    await createCustomerTicket(agent, "Login issue");
    await createCustomerTicket(agent, "Payment issue");

    const response = await agent
      .get("/api/customer/tickets")
      .query({ search: "Login" });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].title).toBe("Login issue");
  });

  it("filters the customer's tickets by status", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    await createCustomerTicket(agent);

    const response = await agent
      .get("/api/customer/tickets")
      .query({ status: "open" });

    expect(response.status).toBe(200);
    expect(response.body.every(
      (ticket: { status: string }) => ticket.status === "open",
    )).toBe(true);
  });

  it("returns the details of the customer's own ticket", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    const created = await createCustomerTicket(agent);
    const ticketId = created.body.id;

    const response = await agent.get(
      `/api/customer/tickets/${ticketId}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(ticketId);
    expect(response.body).toHaveProperty("comments");
  });

  it("returns 404 when a customer tries to view another customer's ticket", async () => {
    const firstCustomer = request.agent(app);
    const secondCustomer = request.agent(app);

    await registerLoginCustomer(firstCustomer);
    await registerLoginCustomer(secondCustomer);

    const created = await createCustomerTicket(firstCustomer);

    const response = await secondCustomer.get(
      `/api/customer/tickets/${created.body.id}`,
    );

    expect(response.status).toBe(404);
  });

  it("rejects an invalid ticket ID", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    const response = await agent.get("/api/customer/tickets/invalid");

    expect([400, 404]).toContain(response.status);
  });

  it("adds comments and returns them newest first", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    const created = await createCustomerTicket(agent);
    const ticketId = created.body.id;

    const first = await agent
      .post(`/api/customer/tickets/${ticketId}/comments`)
      .send({ content: "First comment" });

    const second = await agent
      .post(`/api/customer/tickets/${ticketId}/comments`)
      .send({ content: "Second comment" });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const details = await agent.get(
      `/api/customer/tickets/${ticketId}`,
    );

    expect(details.status).toBe(200);
    expect(details.body.comments).toHaveLength(2);
    expect(details.body.comments[0].content).toBe("Second comment");
    expect(details.body.comments[1].content).toBe("First comment");
  });

  it("rejects an empty comment", async () => {
    const agent = request.agent(app);

    await registerLoginCustomer(agent);

    const created = await createCustomerTicket(agent);

    const response = await agent
      .post(`/api/customer/tickets/${created.body.id}/comments`)
      .send({ content: "   " });

    expect(response.status).toBe(400);
  });

  it("does not allow a customer to comment on another customer's ticket", async () => {
    const firstCustomer = request.agent(app);
    const secondCustomer = request.agent(app);

    await registerLoginCustomer(firstCustomer);
    await registerLoginCustomer(secondCustomer);

    const created = await createCustomerTicket(firstCustomer);

    const response = await secondCustomer
      .post(`/api/customer/tickets/${created.body.id}/comments`)
      .send({ content: "Unauthorized comment" });

    expect(response.status).toBe(404);
  });
});

describe("Admin endpoints", () => {
  it("rejects access without authentication", async () => {
    const response = await request(app).get("/api/admin/users");

    expect(response.status).toBe(401);
  });

  it("rejects customer access to admin endpoints", async () => {
    const customer = request.agent(app);

    await registerLoginCustomer(customer);

    const response = await customer.get("/api/admin/users");

    expect(response.status).toBe(403);
  });

  it("allows an admin to list registered customers", async () => {
    const { admin, password } = await createAdmin();

    const agent = request.agent(app);

    await loginCustomer(agent, admin.email, password);

    const response = await agent.get("/api/admin/users");

    expect(response.status).toBe(200);
    expect(response.body).toBeInstanceOf(Array);
  });

  it("allows an admin to search customers by name or email", async () => {
    const { admin, password } = await createAdmin();

    await prisma.users.create({
      data: {
        name: "Alice Customer",
        email: uniqueEmail(),
        password_hash: await bcrypt.hash("testpassword123", 4),
        role: "customer",
        created_at: new Date().toISOString(),
      },
    });

    const agent = request.agent(app);

    await loginCustomer(agent, admin.email, password);

    const response = await agent
      .get("/api/admin/users")
      .query({ search: "Alice Customer" });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].name).toBe("Alice Customer");
  });

  it("allows an admin to view a selected customer's tickets", async () => {
    const customer = request.agent(app);

    const registration = await registerCustomer(customer);
    const customerUser = registration.body.user ?? registration.body;

    await loginCustomer(customer, customerUser.email);

    await createCustomerTicket(customer);

    const { admin, password } = await createAdmin();
    const adminAgent = request.agent(app);

    await loginCustomer(adminAgent, admin.email, password);

    const response = await adminAgent.get(
      `/api/admin/users/${customerUser.id}/tickets`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].title).toBe("Login issue");
  });

  it("allows an admin to create a ticket for a customer", async () => {
    const customer = request.agent(app);

    const registration = await registerLoginCustomer(customer);
    const customerUser = registration.body.user ?? registration.body;

    const { admin, password } = await createAdmin();
    const adminAgent = request.agent(app);

    await loginCustomer(adminAgent, admin.email, password);

    const response = await adminAgent
      .post(`/api/admin/users/${customerUser.id}/tickets`)
      .send({
        title: "Admin-created ticket",
        description: "Created by the support admin.",
        priority: "high",
      });

    expect(response.status).toBe(201);
    expect(response.body.title).toBe("Admin-created ticket");

    const customerTickets = await customer.get("/api/customer/tickets");

    expect(customerTickets.status).toBe(200);
    expect(customerTickets.body).toHaveLength(1);
  });

  it("rejects an invalid customer ID when creating a ticket", async () => {
    const { admin, password } = await createAdmin();
    const agent = request.agent(app);

    await loginCustomer(agent, admin.email, password);

    const response = await agent
      .post("/api/admin/users/invalid/tickets")
      .send({
        title: "Test ticket",
        description: "Test description",
        priority: "medium",
      });

    expect([400, 404]).toContain(response.status);
  });
});