import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";

const demoCustomers = [
  {
    name: "Ayush Patel",
    email: "ayush.patel@gmail.com",
  },
  {
    name: "Priya Shah",
    email: "priya.shah@gmail.com",
  },
  {
    name: "Rahul Mehta",
    email: "rahul.mehta@gmail.com",
  },
  {
    name: "Vishv Sheta",
    email: "vishv.sheta@gmail.com",
  },
];

function daysAgo(days: number) {
  return new Date(
    Date.now() - days * 24 * 60 * 60 * 1000,
  ).toISOString();
}

async function seed() {
  const password = process.env.DEMO_CUSTOMER_PASSWORD;

  if (!password || password.length < 8) {
    throw new Error(
      "DEMO_CUSTOMER_PASSWORD must contain at least 8 characters",
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const customerIds = new Map<string, number>();

  for (const customer of demoCustomers) {
    const existingUser = await prisma.users.findUnique({
      where: { email: customer.email },
    });

    if (existingUser) {
      if (existingUser.role !== "customer") {
        throw new Error(
          `Demo email belongs to a non-customer account: ${customer.email}`,
        );
      }

      customerIds.set(customer.email, existingUser.id);
      continue;
    }

    const createdUser = await prisma.users.create({
      data: {
        name: customer.name,
        email: customer.email,
        password_hash: passwordHash,
        role: "customer",
        created_at: new Date().toISOString(),
      },
    });

    customerIds.set(customer.email, createdUser.id);
    console.log(`Demo customer created: ${customer.email}`);
  }

  const demoTickets = [
    {
      email: "ayush.patel@gmail.com",
      title: "Unable to access my account",
      description:
        "I am unable to log in even though I am entering the correct credentials. The page keeps showing an invalid login message.",
      priority: "high",
      status: "in_progress",
      days: 5,
      comments: [
        {
          content: "We are investigating the login issue.",
          commenter: "support_staff",
          days: 4,
        },
        {
          content: "Thank you. I am still experiencing the issue.",
          commenter: "customer",
          days: 3,
        },
      ],
    },
    {
      email: "ayush.patel@gmail.com",
      title: "Request to update account details",
      description:
        "I need help updating the contact information associated with my account.",
      priority: "low",
      status: "resolved",
      days: 12,
      comments: [
        {
          content: "Your account details have been updated successfully.",
          commenter: "support_staff",
          days: 11,
        },
      ],
    },
    {
      email: "priya.shah@gmail.com",
      title: "Payment completed but order not updated",
      description:
        "The payment was successful, but my dashboard still shows the transaction as pending.",
      priority: "high",
      status: "open",
      days: 2,
      comments: [
        {
          content: "Please share the transaction reference so we can investigate.",
          commenter: "support_staff",
          days: 1,
        },
      ],
    },
    {
      email: "priya.shah@gmail.com",
      title: "Dashboard loading slowly",
      description:
        "The dashboard takes a long time to load, especially when opening the ticket history.",
      priority: "medium",
      status: "in_progress",
      days: 7,
      comments: [
        {
          content: "We are checking the dashboard performance.",
          commenter: "support_staff",
          days: 6,
        },
      ],
    },
    {
      email: "rahul.mehta@gmail.com",
      title: "Unable to upload an attachment",
      description:
        "Whenever I try to upload a PDF document, the application displays an upload failed message.",
      priority: "medium",
      status: "open",
      days: 1,
      comments: [],
    },
    {
      email: "rahul.mehta@gmail.com",
      title: "Request for invoice copy",
      description:
        "I need a copy of my previous invoice for record-keeping purposes.",
      priority: "low",
      status: "resolved",
      days: 15,
      comments: [
        {
          content: "The invoice copy has been shared.",
          commenter: "support_staff",
          days: 14,
        },
        {
          content: "Received. Thank you for the help.",
          commenter: "customer",
          days: 13,
        },
      ],
    },
    {
      email: "vishv.sheta@gmail.com",
      title: "Application showing unexpected error",
      description:
        "I receive an unexpected error when navigating from the home page to my tickets.",
      priority: "high",
      status: "in_progress",
      days: 3,
      comments: [
        {
          content: "Our technical team is looking into this issue.",
          commenter: "support_staff",
          days: 2,
        },
      ],
    },
    {
      email: "vishv.sheta@gmail.com",
      title: "Change notification preferences",
      description:
        "I would like to receive email notifications whenever there is an update to my support tickets.",
      priority: "low",
      status: "open",
      days: 4,
      comments: [],
    },
  ];

  for (const demoTicket of demoTickets) {
    const requesterId = customerIds.get(demoTicket.email);

    if (!requesterId) {
      throw new Error(`Demo customer not found: ${demoTicket.email}`);
    }

    let ticket = await prisma.tickets.findFirst({
      where: {
        requester_id: requesterId,
        title: demoTicket.title,
      },
    });

    if (!ticket) {
      ticket = await prisma.tickets.create({
        data: {
          requester_id: requesterId,
          title: demoTicket.title,
          description: demoTicket.description,
          priority: demoTicket.priority,
          status: demoTicket.status,
          created_at: daysAgo(demoTicket.days),
        },
      });

      console.log(`Demo ticket created: ${demoTicket.title}`);
    }

    for (const comment of demoTicket.comments) {
      const existingComment = await prisma.comments.findFirst({
        where: {
          ticket_id: ticket.id,
          content: comment.content,
          commenter: comment.commenter,
        },
      });

      if (!existingComment) {
        await prisma.comments.create({
          data: {
            ticket_id: ticket.id,
            content: comment.content,
            commenter: comment.commenter,
            created_at: daysAgo(comment.days),
          },
        });
      }
    }
  }

  console.log("Demo data seeding completed.");
}

seed()
  .catch((error) => {
    console.error(
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });