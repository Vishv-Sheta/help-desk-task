import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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

const { hasPermission } = await import("./middleware/auth.js");

const app = createApp();

let emailCounter = 0;

type UserRole = "customer" | "staff" | "admin";
type TestAgent = ReturnType<typeof request.agent>;
type TestFixture = { user: any; agent: TestAgent; password: string };

const fixturePools: Record<UserRole, TestFixture[]> = {
  customer: [],
  staff: [],
  admin: [],
};

const fixtureIndexes: Record<UserRole, number> = {
  customer: 0,
  staff: 0,
  admin: 0,
};

const fixtureByAgent = new WeakMap<object, TestFixture>();
let reservedAdminFixture: TestFixture | null = null;
const databaseCustomerFixtures: any[] = [];
let databaseCustomerIndex = 0;

function uniqueEmail(prefix = "customer") {
  emailCounter += 1;
  return `${prefix}-${Date.now()}-${emailCounter}@testing.com`;
}

async function registerCustomer(agent: TestAgent, email = uniqueEmail()) {
  return agent.post("/api/auth/register").send({
    name: "Test Customer",
    email,
    password: "testpassword123",
  });
}

async function loginCustomer(agent: TestAgent, email: string, password = "testpassword123") {
  if (fixtureByAgent.has(agent)) {
    return { status: 200 };
  }

  return agent.post("/api/auth/login").send({ email, password });
}

async function registerLoginCustomer(agent: TestAgent, email = uniqueEmail()) {
  const fixture = fixtureByAgent.get(agent);
  if (fixture) {
    return {
      status: 201,
      body: { user: fixture.user },
    };
  }

  const registration = await registerCustomer(agent, email);
  const login = await loginCustomer(agent, email);
  expect(login.status).toBe(200);
  return registration;
}

function takeFixtureAgent(role: UserRole): TestAgent {
  if (role === "admin" && reservedAdminFixture) {
    const fixture = reservedAdminFixture;
    reservedAdminFixture = null;
    return fixture.agent;
  }

  const index = fixtureIndexes[role];
  const fixture = fixturePools[role][index];
  if (!fixture) {
    throw new Error(`No unused ${role} test fixture remains. Increase the ${role} fixture pool.`);
  }

  fixtureIndexes[role] += 1;
  return fixture.agent;
}

function getFixture(agent: TestAgent): TestFixture | undefined {
  return fixtureByAgent.get(agent);
}

async function createAdmin() {
  const fixture = fixturePools.admin[fixtureIndexes.admin++];
  if (!fixture) throw new Error("No unused admin fixture remains.");
  reservedAdminFixture = fixture;
  return { admin: fixture.user, password: fixture.password };
}

async function createStaff() {
  const fixture = fixturePools.staff[fixtureIndexes.staff++];
  if (!fixture) throw new Error("No unused staff fixture remains.");
  return { staff: fixture.user, password: fixture.password };
}

function takeDatabaseCustomer() {
  const customer = databaseCustomerFixtures[databaseCustomerIndex++];
  if (!customer) {
    throw new Error("No unused database customer fixture remains.");
  }
  return customer;
}

async function createDatabaseCustomerFixtures(count: number) {
  const passwordHash = await bcrypt.hash("testpassword123", 4);
  const rows = Array.from({ length: count }, () => ({
    name: "Database Test Customer",
    email: uniqueEmail("database-customer"),
    password_hash: passwordHash,
    role: "customer" as const,
    created_at: new Date().toISOString(),
  }));

  await prisma.users.createMany({ data: rows });
  const users = await prisma.users.findMany({
    where: { email: { in: rows.map((row) => row.email) } },
  });
  const usersByEmail = new Map(users.map((user: any) => [user.email, user]));
  for (const row of rows) {
    const user = usersByEmail.get(row.email);
    if (!user) throw new Error(`Failed to load database customer ${row.email}`);
    databaseCustomerFixtures.push(user);
  }
}

async function createTestFixtures(role: UserRole, count: number) {
  const password = role === "admin"
    ? "adminpassword123"
    : role === "staff"
      ? "staffpassword123"
      : "testpassword123";
  const prefix = `fixture-${role}`;
  const rows = await Promise.all(Array.from({ length: count }, async (_, index) => ({
    name: `Test ${role[0].toUpperCase()}${role.slice(1)} ${index + 1}`,
    email: uniqueEmail(prefix),
    password_hash: await bcrypt.hash(password, 4),
    role,
    created_at: new Date().toISOString(),
  })));

  await prisma.users.createMany({ data: rows });
  const users = await prisma.users.findMany({
    where: { email: { in: rows.map((row) => row.email) } },
  });
  const usersByEmail = new Map(users.map((user: any) => [user.email, user]));

  for (const row of rows) {
    const user = usersByEmail.get(row.email);
    if (!user) throw new Error(`Failed to load ${role} fixture ${row.email}`);

    const agent = request.agent(app);
    const login = await agent.post("/api/auth/login").send({
      email: row.email,
      password,
    });
    if (login.status !== 200) {
      throw new Error(`Failed to log in ${role} fixture ${row.email}: ${login.status}`);
    }

    const fixture = { user, agent, password };
    fixturePools[role].push(fixture);
    fixtureByAgent.set(agent, fixture);
  }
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

  // Create and authenticate reusable accounts once for the entire test run.
  await createTestFixtures("customer", 100);
  await createTestFixtures("staff", 100);
  await createTestFixtures("admin", 60);
  await createDatabaseCustomerFixtures(20);
});

afterAll(async () => {
  if (prisma) {
    console.log("[TEST DB] Cleaning test records...");
    await prisma.internal_messages.deleteMany();
    await prisma.ticket_staff.deleteMany();
    await prisma.comments.deleteMany();
    await prisma.tickets.deleteMany();
    await prisma.appSettings.deleteMany();
    await prisma.users.deleteMany();

    console.log("[TEST DB] Disconnecting PostgreSQL test database...");
    await prisma.$disconnect();
  }

  vi.unstubAllEnvs();
});

describe("Role permissions", () => {
  it("allows customers to access customer permissions", () => {
    expect(hasPermission("customer", "ticket:read")).toBe(true);
    expect(hasPermission("customer", "ticket:create")).toBe(true);
    expect(hasPermission("customer", "ticket:update")).toBe(true);
    expect(hasPermission("customer", "comment:create")).toBe(true);
    expect(hasPermission("customer", "profile:update")).toBe(true);
  });

  it("does not allow customers to access admin permissions", () => {
    expect(hasPermission("customer", "user:read")).toBe(false);
    expect(hasPermission("customer", "user:create")).toBe(false);
    expect(hasPermission("customer", "user:update")).toBe(false);
    expect(hasPermission("customer", "user:deactivate")).toBe(false);
    expect(hasPermission("customer", "user:restore")).toBe(false);
  });

  it("allows staff to access staff permissions", () => {
    expect(hasPermission("staff", "ticket:read")).toBe(true);
    expect(hasPermission("staff", "ticket:update")).toBe(true);
    expect(hasPermission("staff", "comment:create")).toBe(true);
    expect(hasPermission("staff", "profile:update")).toBe(true);
  });

  it("does not allow staff to access admin permissions", () => {
    expect(hasPermission("staff", "ticket:create")).toBe(false);
    expect(hasPermission("staff", "user:read")).toBe(false);
    expect(hasPermission("staff", "user:create")).toBe(false);
    expect(hasPermission("staff", "user:update")).toBe(false);
    expect(hasPermission("staff", "user:deactivate")).toBe(false);
    expect(hasPermission("staff", "user:restore")).toBe(false);
  });

  it("allows admins to access administrative permissions", () => {
    expect(hasPermission("admin", "ticket:read")).toBe(true);
    expect(hasPermission("admin", "ticket:create")).toBe(true);
    expect(hasPermission("admin", "ticket:update")).toBe(true);
    expect(hasPermission("admin", "user:read")).toBe(true);
    expect(hasPermission("admin", "user:create")).toBe(true);
    expect(hasPermission("admin", "user:update")).toBe(true);
    expect(hasPermission("admin", "user:deactivate")).toBe(true);
    expect(hasPermission("admin", "user:restore")).toBe(true);
  });

  it("does not allow admins to use the customer and staff profile permission", () => {
    expect(hasPermission("admin", "profile:update")).toBe(false);
  });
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

  it("rejects access to the current-user endpoint without login", async () => {
    const response = await request(app).get("/api/auth/me");

    expect(response.status).toBe(401);
  });

  it("returns the logged-in customer from the current-user endpoint", async () => {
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

  it("rejects login for a deactivated account", async () => {
    const inactiveCustomer = takeDatabaseCustomer();
    await prisma.users.update({
      where: { id: inactiveCustomer.id },
      data: { is_active: false },
    });
    const email = inactiveCustomer.email;

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "testpassword123" });

    expect(response.status).toBe(403);
    expect(response.body.error).toContain("deactivated");
  });

  it("rejects registration with an email belonging to a deactivated account", async () => {
    const inactiveCustomer = takeDatabaseCustomer();
    await prisma.users.update({
      where: { id: inactiveCustomer.id },
      data: { is_active: false },
    });
    const email = inactiveCustomer.email;

    const response = await registerCustomer(request.agent(app), email);

    expect(response.status).toBe(403);
    expect(response.body.error).toContain("deactivated");
  });

  it("blocks an existing session after the account is deactivated", async () => {
    const customerAgent = request.agent(app);
    const email = uniqueEmail();

    await registerLoginCustomer(customerAgent, email);

    const { admin, password } = await createAdmin();
    const adminAgent = request.agent(app);

    await loginCustomer(adminAgent, admin.email, password);

    const customer = await prisma.users.findUniqueOrThrow({
      where: { email },
      select: { id: true },
    });

    const deactivation = await adminAgent.patch(`/api/admin/users/${customer.id}/deactivate`);

    expect(deactivation.status).toBe(200);

    const session = await customerAgent.get("/api/auth/me");

    expect(session.status).toBe(401);
  });

  it("allows a customer to update their own profile", async () => {
    const agent = request.agent(app);
    const email = uniqueEmail();

    await registerLoginCustomer(agent, email);

    const response = await agent.patch("/api/auth/profile").send({
      name: "Updated Customer",
      email: uniqueEmail(),
      password: "newpassword123",
    });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      name: "Updated Customer",
      role: "customer",
    });

    const updatedUser = await prisma.users.findUniqueOrThrow({
      where: { id: response.body.user.id },
    });

    expect(await bcrypt.compare("newpassword123", updatedUser.password_hash)).toBe(true);
  });

  it("allows a staff member to update their own profile", async () => {
    const { staff, password } = await createStaff();
    const agent = request.agent(app);

    await loginCustomer(agent, staff.email, password);

    const response = await agent.patch("/api/auth/profile").send({
      name: "Updated Staff",
      email: uniqueEmail(),
    });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      name: "Updated Staff",
      role: "staff",
    });
  });

  it("does not allow a customer to change their role through profile update", async () => {
    const agent = request.agent(app);
    const email = uniqueEmail();

    await registerLoginCustomer(agent, email);

    const response = await agent.patch("/api/auth/profile").send({
      name: "Test Customer",
      email,
      role: "admin",
    });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe("customer");

    const user = await prisma.users.findUniqueOrThrow({
      where: { email },
    });

    expect(user.role).toBe("customer");
  });

  it("does not allow an admin to update their profile through the self-service endpoint", async () => {
    const { admin, password } = await createAdmin();
    const agent = request.agent(app);

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch("/api/auth/profile").send({
      name: "Updated Admin",
      email: admin.email,
    });

    expect(response.status).toBe(403);
  });
});

describe("Customer ticket endpoints", () => {
  async function updateTestSettings(data: { default_ticket_priority?: "low" | "medium" | "high"; customer_ticket_editing?: boolean; }) {
    return prisma.appSettings.upsert({
      where: { id: 1 },
      update: data,
      create: {
        id: 1,
        ...data,
      },
    });
  }

  it("rejects ticket access without authentication", async () => {
    const response = await request(app).get("/api/customer/tickets");

    expect(response.status).toBe(401);
  });

  it("creates a ticket for the logged-in customer", async () => {
    const agent = takeFixtureAgent("customer");

    const registration = await registerLoginCustomer(agent);
    expect(registration.status).toBe(201);

    const response = await createCustomerTicket(agent);

    expect(response.status).toBe(201);
    expect(response.body.title).toBe("Login issue");
    expect(response.body.status).toBe("open");
  });

  it("uses the configured default priority when creating a ticket without priority", async () => {
    await updateTestSettings({ default_ticket_priority: "low" });

    const agent = takeFixtureAgent("customer");
    await registerLoginCustomer(agent);

    const response = await agent.post("/api/customer/tickets").send({
      title: "Login issue",
      description: "Unable to log into the application.",
    });

    expect(response.status).toBe(201);
    expect(response.body.priority).toBe("low");
  });

  it("uses an explicitly provided priority instead of the default", async () => {
    await updateTestSettings({ default_ticket_priority: "low" });

    const agent = takeFixtureAgent("customer");
    await registerLoginCustomer(agent);

    const response = await agent.post("/api/customer/tickets").send({
      title: "Login issue",
      description: "Unable to log into the application.",
      priority: "high",
    });

    expect(response.status).toBe(201);
    expect(response.body.priority).toBe("high");
  });

  it("rejects a ticket with an invalid title", async () => {
    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);

    const response = await agent.post("/api/customer/tickets").send({
      title: "AB",
      description: "A valid description.",
      priority: "medium",
    });

    expect(response.status).toBe(400);
  });

  it("rejects a ticket with an invalid priority", async () => {
    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);

    const response = await agent.post("/api/customer/tickets").send({
      title: "Login issue",
      description: "A valid description.",
      priority: "urgent",
    });

    expect(response.status).toBe(400);
  });

  it("rejects a ticket without a description", async () => {
    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);

    const response = await agent.post("/api/customer/tickets").send({
      title: "Login issue",
      description: "   ",
      priority: "medium",
    });

    expect(response.status).toBe(400);
  });

  it("returns only the logged-in customer's tickets", async () => {
    const firstCustomer = takeFixtureAgent("customer");
    const secondCustomer = takeFixtureAgent("customer");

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
    const agent = takeFixtureAgent("customer");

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
    const agent = takeFixtureAgent("customer");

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
    const agent = takeFixtureAgent("customer");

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
    const firstCustomer = takeFixtureAgent("customer");
    const secondCustomer = takeFixtureAgent("customer");

    await registerLoginCustomer(firstCustomer);
    await registerLoginCustomer(secondCustomer);

    const created = await createCustomerTicket(firstCustomer);

    const response = await secondCustomer.get(
      `/api/customer/tickets/${created.body.id}`,
    );

    expect(response.status).toBe(404);
  });

  it("rejects an invalid ticket ID", async () => {
    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);

    const response = await agent.get("/api/customer/tickets/invalid");

    expect([400, 404]).toContain(response.status);
  });

  it("adds comments and returns them newest first", async () => {
    const agent = takeFixtureAgent("customer");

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
    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);

    const created = await createCustomerTicket(agent);

    const response = await agent
      .post(`/api/customer/tickets/${created.body.id}/comments`)
      .send({ content: "   " });

    expect(response.status).toBe(400);
  });

  it("does not allow a customer to comment on another customer's ticket", async () => {
    const firstCustomer = takeFixtureAgent("customer");
    const secondCustomer = takeFixtureAgent("customer");

    await registerLoginCustomer(firstCustomer);
    await registerLoginCustomer(secondCustomer);

    const created = await createCustomerTicket(firstCustomer);

    const response = await secondCustomer
      .post(`/api/customer/tickets/${created.body.id}/comments`)
      .send({ content: "Unauthorized comment" });

    expect(response.status).toBe(404);
  });

  it("allows a customer to update their own open ticket", async () => {
    await updateTestSettings({ customer_ticket_editing: true });

    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);

    const created = await createCustomerTicket(agent);
    const ticketId = created.body.id;

    const response = await agent
      .patch(`/api/customer/tickets/${ticketId}`)
      .send({
        title: "Updated login issue",
        description: "Updated description for the login problem.",
        priority: "high",
      });

    expect(response.status).toBe(200);
    expect(response.body.title).toBe("Updated login issue");
    expect(response.body.description).toBe(
      "Updated description for the login problem.",
    );
    expect(response.body.priority).toBe("high");
    expect(response.body.status).toBe("open");
  });

  it("does not allow customers to edit tickets when editing is disabled", async () => {
    await updateTestSettings({ customer_ticket_editing: false });

    const agent = takeFixtureAgent("customer");
    await registerLoginCustomer(agent);

    const created = await createCustomerTicket(agent);

    const response = await agent
      .patch(`/api/customer/tickets/${created.body.id}`)
      .send({
        title: "Updated title",
        description: "Updated description.",
        priority: "high",
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toContain("editing is currently disabled");
  });

  it("rejects an invalid title when updating a ticket", async () => {
    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);
    const created = await createCustomerTicket(agent);

    const response = await agent
      .patch(`/api/customer/tickets/${created.body.id}`)
      .send({
        title: "AB",
        description: "Valid description.",
        priority: "medium",
      });

    expect(response.status).toBe(400);
  });

  it("rejects an empty description when updating a ticket", async () => {
    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);
    const created = await createCustomerTicket(agent);

    const response = await agent
      .patch(`/api/customer/tickets/${created.body.id}`)
      .send({
        title: "Updated title",
        description: "   ",
        priority: "medium",
      });

    expect(response.status).toBe(400);
  });

  it("rejects an invalid priority when updating a ticket", async () => {
    const agent = takeFixtureAgent("customer");

    await registerLoginCustomer(agent);
    const created = await createCustomerTicket(agent);

    const response = await agent
      .patch(`/api/customer/tickets/${created.body.id}`)
      .send({
        title: "Updated title",
        description: "Valid description.",
        priority: "urgent",
      });

    expect(response.status).toBe(400);
  });

  it("rejects ticket updates without authentication", async () => {
    const response = await request(app)
      .patch("/api/customer/tickets/1")
      .send({
        title: "Updated title",
        description: "Updated description.",
        priority: "medium",
      });

    expect(response.status).toBe(401);
  });

  async function createCustomerAgent() {
    const agent = takeFixtureAgent("customer");
    return { agent, user: getFixture(agent)!.user };
  }

  async function createStaffAgent() {
    const agent = takeFixtureAgent("staff");
    return { agent, user: getFixture(agent)!.user };
  }

  it("does not allow a customer to update an in-progress ticket", async () => {
    await updateTestSettings({ customer_ticket_editing: true });
    
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    const ticketId = created.body.id;

    await staff.post(`/api/staff/tickets/${ticketId}/claim`);

    const statusUpdate = await staff
      .patch(`/api/staff/tickets/${ticketId}/status`)
      .send({ status: "in_progress" });

    expect(statusUpdate.status).toBe(200);

    const response = await customer
      .patch(`/api/customer/tickets/${ticketId}`)
      .send({
        title: "Updated title",
        description: "Updated description.",
        priority: "high",
      });

    expect(response.status).toBe(409);
  });

  it("does not allow a customer to update a resolved ticket", async () => {
    await updateTestSettings({ customer_ticket_editing: true });
    
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    const ticketId = created.body.id;

    await staff.post(`/api/staff/tickets/${ticketId}/claim`);

    const statusUpdate = await staff
      .patch(`/api/staff/tickets/${ticketId}/status`)
      .send({ status: "in_progress" });

    expect(statusUpdate.status).toBe(200);

    const resolveUpdate = await staff
      .patch(`/api/staff/tickets/${ticketId}/status`)
      .send({ status: "resolved" });

    expect(resolveUpdate.status).toBe(200);

    const response = await customer
      .patch(`/api/customer/tickets/${ticketId}`)
      .send({
        title: "Updated title",
        description: "Updated description.",
        priority: "high",
      });

    expect(response.status).toBe(409);
  });
});

describe("Admin endpoints", () => {
  it("returns application settings for an admin", async () => {
    const { admin, password } = await createAdmin();
    
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.get("/api/admin/settings");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: 1,
      application_name: expect.any(String),
      default_ticket_priority: expect.stringMatching(/^(low|medium|high)$/),
      customer_ticket_editing: expect.any(Boolean),
    });
  });

  it("allows an admin to update application settings", async () => {
    const { admin, password } = await createAdmin();
    
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch("/api/admin/settings").send({
      application_name: "Support Desk",
      support_email: "support@example.com",
      default_ticket_priority: "low",
      customer_ticket_editing: false,
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: 1,
      application_name: "Support Desk",
      support_email: "support@example.com",
      default_ticket_priority: "low",
      customer_ticket_editing: false,
    });
  });

  it("rejects access without authentication", async () => {
    const response = await request(app).get("/api/admin/users");

    expect(response.status).toBe(401);
  });

  it("rejects customer access to admin endpoints", async () => {
    const customer = takeFixtureAgent("customer");

    await registerLoginCustomer(customer);

    const response = await customer.get("/api/admin/users");

    expect(response.status).toBe(403);
  });

  it("allows an admin to list registered customers", async () => {
    const { admin, password } = await createAdmin();

    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.get("/api/admin/users");

    expect(response.status).toBe(200);
    expect(response.body).toBeInstanceOf(Array);
  });

  it("allows an admin to search customers by name or email", async () => {
    const { admin, password } = await createAdmin();

    const aliceCustomer = takeDatabaseCustomer();
    await prisma.users.update({
      where: { id: aliceCustomer.id },
      data: { name: "Alice Customer" },
    });

    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent
      .get("/api/admin/users")
      .query({ search: "Alice Customer" });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].name).toBe("Alice Customer");
  });

  it("allows an admin to view a selected customer's tickets", async () => {
    const customer = takeFixtureAgent("customer");
    const customerUser = getFixture(customer)!.user;

    await createCustomerTicket(customer);

    const { admin, password } = await createAdmin();
    const adminAgent = takeFixtureAgent("admin");

    await loginCustomer(adminAgent, admin.email, password);

    const response = await adminAgent.get(
      `/api/admin/users/${customerUser.id}/tickets`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].title).toBe("Login issue");
  });

  it("allows an admin to list all tickets", async () => {
    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.get(`/api/admin/tickets`);

    expect(response.status).toBe(200);
    expect(response.body).toBeInstanceOf(Array);
  });

  it("allows an admin to create a ticket for a customer", async () => {
    const customer = takeFixtureAgent("customer");

    const registration = await registerLoginCustomer(customer);
    const customerUser = registration.body.user ?? registration.body;

    const { admin, password } = await createAdmin();
    const adminAgent = takeFixtureAgent("admin");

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
    const agent = takeFixtureAgent("admin");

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

  it("allows an admin to list registered staff", async () => {
    const { admin, password } = await createAdmin();

    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.get("/api/admin/staff");

    expect(response.status).toBe(200);
    expect(response.body).toBeInstanceOf(Array);
  });

  it("allows an admin to update a customer account", async () => {
    const customer = takeDatabaseCustomer();

    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(`/api/admin/users/${customer.id}`).send({
      name: "Updated Customer",
      email: "updated-customer@test.com",
    });

    expect(response.status).toBe(200);
    expect(response.body.user.name).toBe("Updated Customer");
    expect(response.body.user.email).toBe("updated-customer@test.com");
    expect(response.body.user.role).toBe("customer");
    expect(response.body.user.is_active).toBe(true);
  });

  it("rejects an email belonging to an inactive account", async () => {
    const customer = takeDatabaseCustomer();
    await prisma.users.update({
      where: { id: customer.id },
      data: { is_active: false },
    });

    const staff = await createStaff();
    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(`/api/admin/users/${staff.staff.id}`).send({
      name: "Updated Staff",
      email: customer.email,
    });

    expect(response.status).toBe(409);
  });

  it("allows an admin to deactivate a customer account", async () => {
    const customer = takeDatabaseCustomer();

    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(
      `/api/admin/users/${customer.id}/deactivate`,
    );

    expect(response.status).toBe(200);
    expect(response.body.user.is_active).toBe(false);

    const updatedCustomer = await prisma.users.findUnique({
      where: { id: customer.id },
    });

    expect(updatedCustomer?.is_active).toBe(false);
  });

  it("unassigns staff tickets without deleting tickets or comments", async () => {
    const { staff } = await createStaff();

    const customer = takeDatabaseCustomer();

    const ticket = await prisma.tickets.create({
      data: {
        requester_id: customer.id,
        assigned_staff_id: staff.id,
        title: "Assigned ticket",
        description: "Test ticket description",
        priority: "high",
        status: "in_progress",
        created_at: new Date().toISOString(),
      },
    });

    const comment = await prisma.comments.create({
      data: {
        ticket_id: ticket.id,
        content: "Existing staff comment",
        commenter: "support_staff",
        created_at: new Date().toISOString(),
      },
    });

    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(
      `/api/admin/users/${staff.id}/deactivate`,
    );

    expect(response.status).toBe(200);
    expect(response.body.user.is_active).toBe(false);

    const updatedTicket = await prisma.tickets.findUnique({
      where: { id: ticket.id },
    });

    const existingComment = await prisma.comments.findUnique({
      where: { id: comment.id },
    });

    expect(updatedTicket?.assigned_staff_id).toBeNull();
    expect(updatedTicket?.status).toBe("in_progress");
    expect(existingComment?.content).toBe("Existing staff comment");
  });

  it("allows an admin to restore a deactivated account", async () => {
    const customer = takeDatabaseCustomer();
    await prisma.users.update({
      where: { id: customer.id },
      data: { is_active: false },
    });

    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(
      `/api/admin/users/${customer.id}/restore`,
    );

    expect(response.status).toBe(200);
    expect(response.body.user.is_active).toBe(true);

    const restoredCustomer = await prisma.users.findUnique({
      where: { id: customer.id },
    });

    expect(restoredCustomer?.is_active).toBe(true);
  });

  it("does not allow an admin to deactivate another admin account", async () => {
    const anotherAdmin = await createAdmin();

    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(
      `/api/admin/users/${anotherAdmin.admin.id}/deactivate`,
    );

    expect(response.status).toBe(404);
  });

  it("allows admin to edit a staff account", async () => {
    const { staff } = await createStaff();
    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(`/api/admin/users/${staff.id}`).send({
      name: "Updated Staff",
      email: uniqueEmail("updated-staff"),
    });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: staff.id,
      name: "Updated Staff",
      role: "staff",
    });
  });

  it("does not allow admin to change a customer's role while editing", async () => {
    const customer = takeDatabaseCustomer();

    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(`/api/admin/users/${customer.id}`).send({
      name: "Updated Customer",
      email: customer.email,
      role: "admin",
    });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe("customer");

    const updatedCustomer = await prisma.users.findUniqueOrThrow({
      where: { id: customer.id },
    });

    expect(updatedCustomer.role).toBe("customer");
  });

  it("rejects deactivation of an already inactive account", async () => {
    const customer = takeDatabaseCustomer();
    await prisma.users.update({
      where: { id: customer.id },
      data: { is_active: false },
    });

    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(
      `/api/admin/users/${customer.id}/deactivate`,
    );

    expect(response.status).toBe(404);
  });

  it("allows admin to restore a deactivated staff account", async () => {
    const { staff } = await createStaff();

    await prisma.users.update({
      where: { id: staff.id },
      data: { is_active: false },
    });

    const { admin, password } = await createAdmin();
    const agent = takeFixtureAgent("admin");

    await loginCustomer(agent, admin.email, password);

    const response = await agent.patch(
      `/api/admin/users/${staff.id}/restore`,
    );

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: staff.id,
      role: "staff",
      is_active: true,
    });

    const restoredStaff = await prisma.users.findUniqueOrThrow({
      where: { id: staff.id },
    });

    expect(restoredStaff.is_active).toBe(true);
  });

  it("preserves a customer's ticket history after deactivation and restoration", async () => {
    const customer = takeDatabaseCustomer();

    const ticket = await prisma.tickets.create({
      data: {
        requester_id: customer.id,
        title: "Old customer ticket",
        description: "This ticket should remain after restoration.",
        priority: "high",
        status: "open",
        created_at: new Date().toISOString(),
      },
    });

    const { admin, password } = await createAdmin();
    const adminAgent = takeFixtureAgent("admin");

    await loginCustomer(adminAgent, admin.email, password);

    const deactivation = await adminAgent.patch(
      `/api/admin/users/${customer.id}/deactivate`,
    );

    expect(deactivation.status).toBe(200);

    const restoration = await adminAgent.patch(
      `/api/admin/users/${customer.id}/restore`,
    );

    expect(restoration.status).toBe(200);

    const restoredTicket = await prisma.tickets.findUniqueOrThrow({
      where: { id: ticket.id },
    });

    expect(restoredTicket.requester_id).toBe(customer.id);
    expect(restoredTicket.title).toBe("Old customer ticket");

    // The restored customer can log in using the original account.
    const customerAgent = request.agent(app);
    const login = await loginCustomer(
      customerAgent,
      customer.email,
      "testpassword123",
    );

    expect(login.status).toBe(200);

    const session = await customerAgent.get("/api/auth/me");

    expect(session.status).toBe(200);
    expect(session.body.user.id).toBe(customer.id);
  });
});

describe("Staff endpoints", () => {
  async function createStaffAgent() {
    const agent = takeFixtureAgent("staff");
    return { agent, user: getFixture(agent)!.user };
  }

  async function createCustomerAgent() {
    const agent = takeFixtureAgent("customer");
    return { agent, user: getFixture(agent)!.user };
  }

  async function createAdminAgent() {
    const agent = takeFixtureAgent("admin");
    return { agent, user: getFixture(agent)!.user };
  }

  it("requires authentication for staff endpoints", async () => {
    const response = await request(app).get("/api/staff/queue");

    expect(response.status).toBe(401);
  });

  it("does not allow a customer to access staff endpoints", async () => {
    const { agent } = await createCustomerAgent();

    const response = await agent.get("/api/staff/queue");

    expect(response.status).toBe(403);
  });

  it("does not allow an admin to access staff endpoints", async () => {
    const { agent } = await createAdminAgent();

    const response = await agent.get("/api/staff/queue");

    expect(response.status).toBe(403);
  });

  it("allows a staff member to access the current-user endpoint", async () => {
    const { agent, user } = await createStaffAgent();

    const response = await agent.get("/api/auth/me");

    expect(response.status).toBe(200);
    expect(response.body.user.id).toBe(user.id);
    expect(response.body.user.role).toBe("staff");
  });

  it("returns only unassigned tickets in the staff queue", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();
    const { agent: anotherStaff } = await createStaffAgent();

    const unassigned = await createCustomerTicket(customer, "Unassigned ticket");
    const assigned = await createCustomerTicket(customer, "Assigned ticket");

    const claim = await staff.post(
      `/api/staff/tickets/${assigned.body.id}/claim`,
    );

    expect(claim.status).toBe(200);

    const response = await anotherStaff.get("/api/staff/queue");

    expect(response.status).toBe(200);
    expect(response.body.tickets.some(
      (ticket: { id: number }) => ticket.id === unassigned.body.id,
    )).toBe(true);
    expect(response.body.tickets.some(
      (ticket: { id: number }) => ticket.id === assigned.body.id,
    )).toBe(false);
    expect(response.body.tickets.find(
      (ticket: { id: number }) => ticket.id === unassigned.body.id,
    )?.requester).toMatchObject({
      name: expect.stringContaining("Test Customer"),
    });
  });

  it("allows a staff member to claim an unassigned ticket", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff, user } = await createStaffAgent();

    const created = await createCustomerTicket(customer);

    const response = await staff.post(
      `/api/staff/tickets/${created.body.id}/claim`,
    );

    expect(response.status).toBe(200);
    expect(response.body.ticket.assigned_staff_id).toBe(user.id);
  });

  it("does not allow a staff member to claim an already assigned ticket", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: firstStaff } = await createStaffAgent();
    const { agent: secondStaff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);

    const firstClaim = await firstStaff.post(
      `/api/staff/tickets/${created.body.id}/claim`,
    );
    const secondClaim = await secondStaff.post(
      `/api/staff/tickets/${created.body.id}/claim`,
    );

    expect(firstClaim.status).toBe(200);
    expect(secondClaim.status).toBe(409);
  });

  it("returns 404 when claiming a ticket that does not exist", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent.post("/api/staff/tickets/999999/claim");

    expect(response.status).toBe(404);
  });

  it("rejects an invalid ticket ID when claiming", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent.post("/api/staff/tickets/invalid/claim");

    expect(response.status).toBe(400);
  });

  it("allows only one staff member to claim a ticket when claims happen simultaneously", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: firstStaff } = await createStaffAgent();
    const { agent: secondStaff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    const ticketId = created.body.id;

    const responses = await Promise.all([
      firstStaff.post(`/api/staff/tickets/${ticketId}/claim`),
      secondStaff.post(`/api/staff/tickets/${ticketId}/claim`),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      200,
      409,
    ]);
  });

  it("returns only tickets assigned to the logged-in staff member", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: firstStaff } = await createStaffAgent();
    const { agent: secondStaff } = await createStaffAgent();

    const firstTicket = await createCustomerTicket(customer, "First staff ticket");
    const secondTicket = await createCustomerTicket(customer, "Second staff ticket");

    await firstStaff.post(
      `/api/staff/tickets/${firstTicket.body.id}/claim`,
    );
    await secondStaff.post(
      `/api/staff/tickets/${secondTicket.body.id}/claim`,
    );

    const response = await firstStaff.get("/api/staff/tickets");

    expect(response.status).toBe(200);
    expect(response.body.tickets).toHaveLength(1);
    expect(response.body.tickets[0].id).toBe(firstTicket.body.id);
  });

  it("allows a staff member to view their assigned ticket details", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await staff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await staff.get(
      `/api/staff/tickets/${created.body.id}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.ticket.id).toBe(created.body.id);
    expect(response.body.ticket).toHaveProperty("requester");
    expect(response.body.ticket).toHaveProperty("comments");
  });

  it("does not allow a staff member to view another staff member's ticket", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: firstStaff } = await createStaffAgent();
    const { agent: secondStaff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await firstStaff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await secondStaff.get(
      `/api/staff/tickets/${created.body.id}`,
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when a staff member views a ticket that does not exist", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent.get("/api/staff/tickets/999999");

    expect(response.status).toBe(404);
  });

  it("rejects an invalid ticket ID when viewing ticket details", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent.get("/api/staff/tickets/invalid");

    expect(response.status).toBe(400);
  });

  it("allows a staff member to update the status of their assigned ticket", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await staff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await staff
      .patch(`/api/staff/tickets/${created.body.id}/status`)
      .send({ status: "in_progress" });

    expect(response.status).toBe(200);
    expect(response.body.ticket.status).toBe("in_progress");
  });

  it("does not allow a staff member to update another staff member's ticket", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: firstStaff } = await createStaffAgent();
    const { agent: secondStaff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await firstStaff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await secondStaff
      .patch(`/api/staff/tickets/${created.body.id}/status`)
      .send({ status: "resolved" });

    expect(response.status).toBe(404);
  });

  it("rejects an invalid ticket status", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await staff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await staff
      .patch(`/api/staff/tickets/${created.body.id}/status`)
      .send({ status: "invalid_status" });

    expect(response.status).toBe(400);
  });

  it("rejects an invalid ticket ID when updating status", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent
      .patch("/api/staff/tickets/invalid/status")
      .send({ status: "in_progress" });

    expect(response.status).toBe(400);
  });

  it("allows a staff member to add a comment to their assigned ticket", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await staff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await staff
      .post(`/api/staff/tickets/${created.body.id}/comments`)
      .send({ content: "I am investigating this issue." });

    expect(response.status).toBe(201);
    expect(response.body.comment.content).toBe(
      "I am investigating this issue.",
    );
    expect(response.body.comment.commenter).toBe("support_staff");
  });

  it("does not allow a staff member to comment on another staff member's ticket", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: firstStaff } = await createStaffAgent();
    const { agent: secondStaff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await firstStaff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await secondStaff
      .post(`/api/staff/tickets/${created.body.id}/comments`)
      .send({ content: "Unauthorized comment." });

    expect(response.status).toBe(404);
  });

  it("rejects an empty staff comment", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await staff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await staff
      .post(`/api/staff/tickets/${created.body.id}/comments`)
      .send({ content: "   " });

    expect(response.status).toBe(400);
  });

  it("rejects a non-string staff comment", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: staff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    await staff.post(`/api/staff/tickets/${created.body.id}/claim`);

    const response = await staff
      .post(`/api/staff/tickets/${created.body.id}/comments`)
      .send({ content: 123 });

    expect(response.status).toBe(400);
  });

  it("rejects an invalid ticket ID when adding a comment", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent
      .post("/api/staff/tickets/invalid/comments")
      .send({ content: "A staff comment." });

    expect(response.status).toBe(400);
  });
    it("requires authentication to access shared tickets", async () => {
    const response = await request(app).get("/api/staff/shared-tickets");

    expect(response.status).toBe(401);
  });

  it("does not allow a customer to access shared tickets", async () => {
    const { agent } = await createCustomerAgent();

    const response = await agent.get("/api/staff/shared-tickets");

    expect(response.status).toBe(403);
  });

  it("returns only tickets shared with the logged-in staff member", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: assignedStaff, user: assignedUser } = await createStaffAgent();
    const { agent: sharedStaff, user: sharedUser } = await createStaffAgent();

    const sharedTicket = await createCustomerTicket(customer, "Shared ticket");
    const assignedTicket = await createCustomerTicket(customer, "Assigned ticket");

    await assignedStaff.post(
      `/api/staff/tickets/${sharedTicket.body.id}/claim`,
    );

    await assignedStaff.post(
      `/api/staff/tickets/${assignedTicket.body.id}/claim`,
    );

    await prisma.ticket_staff.create({
      data: {
        ticket_id: sharedTicket.body.id,
        staff_id: sharedUser.id,
        added_by: assignedUser.id,
        created_at: new Date().toISOString(),
      },
    });

    const response = await sharedStaff.get("/api/staff/shared-tickets");

    expect(response.status).toBe(200);
    expect(response.body.tickets).toHaveLength(1);
    expect(response.body.tickets[0].id).toBe(sharedTicket.body.id);
    expect(response.body.tickets[0].title).toBe("Shared ticket");
  });

  it("does not include resolved tickets in shared tickets", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: assignedStaff, user: assignedUser } = await createStaffAgent();
    const { agent: sharedStaff, user: sharedUser } = await createStaffAgent();

    const created = await createCustomerTicket(customer, "Resolved shared ticket");
    const ticketId = created.body.id;

    await assignedStaff.post(`/api/staff/tickets/${ticketId}/claim`);

    await prisma.ticket_staff.create({
      data: {
        ticket_id: ticketId,
        staff_id: sharedUser.id,
        added_by: assignedUser.id,
        created_at: new Date().toISOString(),
      },
    });

    await prisma.tickets.update({
      where: { id: ticketId },
      data: { status: "resolved" },
    });

    const response = await sharedStaff.get("/api/staff/shared-tickets");

    expect(response.status).toBe(200);
    expect(response.body.tickets).toHaveLength(0);
  });

  it("allows participating staff to view shared ticket details", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: assignedStaff, user: assignedUser } = await createStaffAgent();
    const { agent: sharedStaff, user: sharedUser } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    const ticketId = created.body.id;

    await assignedStaff.post(`/api/staff/tickets/${ticketId}/claim`);

    await prisma.ticket_staff.create({
      data: {
        ticket_id: ticketId,
        staff_id: sharedUser.id,
        added_by: assignedUser.id,
        created_at: new Date().toISOString(),
      },
    });

    const response = await sharedStaff.get(
      `/api/staff/shared-tickets/${ticketId}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.ticket.id).toBe(ticketId);
    expect(response.body.ticket).toHaveProperty("requester");
    expect(response.body.ticket).toHaveProperty("resolver");
    expect(response.body.ticket).toHaveProperty("comments");
  });

  it("does not allow unrelated staff to view shared ticket details", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: assignedStaff } = await createStaffAgent();
    const { agent: anotherStaff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    const ticketId = created.body.id;

    await assignedStaff.post(`/api/staff/tickets/${ticketId}/claim`);

    const response = await anotherStaff.get(
      `/api/staff/shared-tickets/${ticketId}`,
    );

    expect(response.status).toBe(403);
  });

  it("does not allow assigned staff to access a ticket through shared ticket details", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: assignedStaff } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    const ticketId = created.body.id;

    await assignedStaff.post(`/api/staff/tickets/${ticketId}/claim`);

    const response = await assignedStaff.get(
      `/api/staff/shared-tickets/${ticketId}`,
    );

    expect(response.status).toBe(403);
  });

  it("returns 404 when viewing a resolved shared ticket", async () => {
    const { agent: customer } = await createCustomerAgent();
    const { agent: assignedStaff, user: assignedUser } = await createStaffAgent();
    const { agent: sharedStaff, user: sharedUser } = await createStaffAgent();

    const created = await createCustomerTicket(customer);
    const ticketId = created.body.id;

    await assignedStaff.post(`/api/staff/tickets/${ticketId}/claim`);

    await prisma.ticket_staff.create({
      data: {
        ticket_id: ticketId,
        staff_id: sharedUser.id,
        added_by: assignedUser.id,
        created_at: new Date().toISOString(),
      },
    });

    await prisma.tickets.update({
      where: { id: ticketId },
      data: { status: "resolved" },
    });

    const response = await sharedStaff.get(
      `/api/staff/shared-tickets/${ticketId}`,
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when a shared ticket does not exist", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent.get("/api/staff/shared-tickets/999999");

    expect(response.status).toBe(404);
  });

  it("rejects an invalid shared ticket ID", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent.get("/api/staff/shared-tickets/invalid");

    expect(response.status).toBe(400);
  });

  it("does not allow customers to view shared ticket details", async () => {
    const { agent } = await createCustomerAgent();

    const response = await agent.get("/api/staff/shared-tickets/1");

    expect(response.status).toBe(403);
  });
});

describe("Ticket collaboration endpoints", () => {
  async function createStaffAgent() {
    const agent = takeFixtureAgent("staff");
    return { agent, staff: getFixture(agent)!.user };
  }

  async function createAdminAgent() {
    const agent = takeFixtureAgent("admin");
    return { agent, admin: getFixture(agent)!.user };
  }

  async function createTicketForStaff() {
    const customer = takeFixtureAgent("customer");
    const created = await createCustomerTicket(customer);
    const { agent: assignedStaff, staff } = await createStaffAgent();

    const claim = await assignedStaff.post(
      `/api/staff/tickets/${created.body.id}/claim`,
    );

    expect(claim.status).toBe(200);

    return {
      ticketId: created.body.id,
      assignedStaff,
      staff,
    };
  }

  it("requires authentication to access collaboration", async () => {
    const response = await request(app).get(
      "/api/collab/1/participants",
    );

    expect(response.status).toBe(401);
  });

  it("does not allow customers to access collaboration", async () => {
    const customer = takeFixtureAgent("customer");
    await registerLoginCustomer(customer);

    const response = await customer.get(
      "/api/collab/1/participants",
    );

    expect(response.status).toBe(403);
  });

  it("allows assigned staff to view ticket participants", async () => {
    const { ticketId, assignedStaff } = await createTicketForStaff();

    const response = await assignedStaff.get(
      `/api/collab/${ticketId}/participants`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("participants");
    expect(response.body.participants).toBeInstanceOf(Array);
  });

  it("allows assigned staff to add another staff member as participant", async () => {
    const { ticketId, assignedStaff } = await createTicketForStaff();
    const { staff: invitedStaff } = await createStaffAgent();

    const response = await assignedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: invitedStaff.id });

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty("participant");
    expect(response.body.participant.staff_id).toBe(invitedStaff.id);
  });

  it("allows assigned staff to remove a participant", async () => {
    const { ticketId, assignedStaff } = await createTicketForStaff();
    const { staff } = await createStaffAgent();

    const invite = await assignedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: staff.id });

    expect(invite.status).toBe(201);

    const response = await assignedStaff
      .delete(`/api/collab/${ticketId}/participants/${staff.id}`);

    expect(response.status).toBe(200);
  });

  it("allows admins to view ticket participants", async () => {
    const { ticketId } = await createTicketForStaff();
    const { agent: admin } = await createAdminAgent();

    const response = await admin.get(
      `/api/collab/${ticketId}/participants`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("participants");
    expect(response.body.participants).toBeInstanceOf(Array);
  });

  it("allows admins to add another staff member as participant", async () => {
    const { ticketId } = await createTicketForStaff();
    const { agent: admin } = await createAdminAgent();
    const { staff } = await createStaffAgent();

    const response = await admin
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: staff.id });

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty("participant");
  });

  it("allows admins to remove a participant", async () => {
    const { ticketId, assignedStaff } = await createTicketForStaff();
    const { agent: admin } = await createAdminAgent();
    const { staff } = await createStaffAgent();

    const invite = await assignedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: staff.id });

    expect(invite.status).toBe(201);

    const response = await admin
      .delete(`/api/collab/${ticketId}/participants/${staff.id}`);

    expect(response.status).toBe(200);
  });

  it("does not allow unrelated staff to view ticket participants", async () => {
    const { ticketId } = await createTicketForStaff();
    const { agent: anotherStaff } = await createStaffAgent();

    const response = await anotherStaff.get(
      `/api/collab/${ticketId}/participants`,
    );

    expect(response.status).toBe(403);
  });

  it("does not allow invited staff to manage participants", async () => {
    const { ticketId, assignedStaff } = await createTicketForStaff();
    const { agent: invitedAgent, staff: invitedStaff } = await createStaffAgent();
    const { staff: anotherStaff } = await createStaffAgent();

    const firstInvite = await assignedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: invitedStaff.id });

    const secondInvite = await assignedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: anotherStaff.id });

    expect(firstInvite.status).toBe(201);
    expect(secondInvite.status).toBe(201);

    const addResponse = await invitedAgent
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: anotherStaff.id });

    expect(addResponse.status).toBe(403);

    const removeResponse = await invitedAgent
      .delete(`/api/collab/${ticketId}/participants/${anotherStaff.id}`);

    expect(removeResponse.status).toBe(403);
  });

  it("does not allow customers or unrelated staff to manage participants", async () => {
    const { ticketId } = await createTicketForStaff();
    const customer = takeFixtureAgent("customer");
    await registerLoginCustomer(customer);

    const { agent: unrelatedStaff, staff } = await createStaffAgent();

    const customerResponse = await customer
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: staff.id });

    const staffResponse = await unrelatedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: staff.id });

    expect(customerResponse.status).toBe(403);
    expect(staffResponse.status).toBe(403);
  });

  it("rejects an invalid ticket ID", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent.get(
      "/api/collab/invalid/participants",
    );

    expect(response.status).toBe(400);
  });

  it("returns 404 for a ticket that does not exist", async () => {
    const { agent } = await createStaffAgent();

    const response = await agent.get(
      "/api/collab/999999/participants",
    );

    expect(response.status).toBe(404);
  });

  it("rejects duplicate participant invitations", async () => {
    const { ticketId, assignedStaff } = await createTicketForStaff();
    const { staff } = await createStaffAgent();

    const firstInvite = await assignedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: staff.id });

    expect(firstInvite.status).toBe(201);

    const duplicateInvite = await assignedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: staff.id });

    expect(duplicateInvite.status).toBe(409);
  });

  it("allows assigned staff to view and send internal messages", async () => {
    const { ticketId, assignedStaff, staff } = await createTicketForStaff();

    const sendResponse = await assignedStaff
      .post(`/api/collab/${ticketId}/messages`)
      .send({ content: "I am investigating this issue." });

    expect(sendResponse.status).toBe(201);
    expect(sendResponse.body.message.content).toBe("I am investigating this issue.");
    expect(sendResponse.body.message.sender_id).toBe(staff.id);

    const getResponse = await assignedStaff
      .get(`/api/collab/${ticketId}/messages`);

    expect(getResponse.status).toBe(200);
    expect(getResponse.body.messages).toHaveLength(1);
  });

  it("allows admins to view and send internal messages", async () => {
    const { ticketId } = await createTicketForStaff();
    const { agent: admin, admin: adminUser } = await createAdminAgent();

    const sendResponse = await admin
      .post(`/api/collab/${ticketId}/messages`)
      .send({ content: "Admin review completed." });

    expect(sendResponse.status).toBe(201);
    expect(sendResponse.body.message.sender_id).toBe(adminUser.id);

    const getResponse = await admin
      .get(`/api/collab/${ticketId}/messages`);

    expect(getResponse.status).toBe(200);
    expect(getResponse.body.messages).toHaveLength(1);
  });

  it("allows invited staff to view and send internal messages", async () => {
    const { ticketId, assignedStaff } = await createTicketForStaff();
    const { agent: invitedAgent, staff: invitedStaff } = await createStaffAgent();

    const invite = await assignedStaff
      .post(`/api/collab/${ticketId}/participants`)
      .send({ staffId: invitedStaff.id });

    expect(invite.status).toBe(201);

    const sendResponse = await invitedAgent
      .post(`/api/collab/${ticketId}/messages`)
      .send({ content: "I can help investigate this." });

    expect(sendResponse.status).toBe(201);
    expect(sendResponse.body.message.sender_id).toBe(invitedStaff.id);

    const getResponse = await invitedAgent
      .get(`/api/collab/${ticketId}/messages`);

    expect(getResponse.status).toBe(200);
    expect(getResponse.body.messages).toHaveLength(1);
  });

  it("does not allow unrelated staff to view or send internal messages", async () => {
    const { ticketId } = await createTicketForStaff();
    const { agent: unrelatedStaff } = await createStaffAgent();

    const getResponse = await unrelatedStaff
      .get(`/api/collab/${ticketId}/messages`);

    const sendResponse = await unrelatedStaff
      .post(`/api/collab/${ticketId}/messages`)
      .send({ content: "Unauthorized message." });

    expect(getResponse.status).toBe(403);
    expect(sendResponse.status).toBe(403);
  });

  it("does not allow customers to view or send internal messages", async () => {
    const { ticketId } = await createTicketForStaff();
    const customer = takeFixtureAgent("customer");
    await registerLoginCustomer(customer);

    const getResponse = await customer
      .get(`/api/collab/${ticketId}/messages`);

    const sendResponse = await customer
      .post(`/api/collab/${ticketId}/messages`)
      .send({ content: "Customer message." });

    expect(getResponse.status).toBe(403);
    expect(sendResponse.status).toBe(403);
  });

  it("rejects empty internal messages", async () => {
    const { ticketId, assignedStaff } = await createTicketForStaff();

    const response = await assignedStaff
      .post(`/api/collab/${ticketId}/messages`)
      .send({ content: "   " });

    expect(response.status).toBe(400);
  });

  it("does not allow users to spoof the internal message sender", async () => {
    const { ticketId, assignedStaff, staff } = await createTicketForStaff();
    const { staff: anotherStaff } = await createStaffAgent();

    const response = await assignedStaff
      .post(`/api/collab/${ticketId}/messages`)
      .send({
        content: "Testing sender identity.",
        sender_id: anotherStaff.id,
      });

    expect(response.status).toBe(201);
    expect(response.body.message.sender_id).toBe(staff.id);
  });
});