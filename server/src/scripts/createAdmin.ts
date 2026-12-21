import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";

async function createAdmin() {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error("ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD are required");
  }

  if (password.length < 8) {
    throw new Error("Password must contain at least 8 characters");
  }

  const existingUser = await prisma.users.findUnique({
    where: { email },
  });

  if (existingUser !== null) {
    if (existingUser.role === "admin") {
      console.log(`Admin account already exists: ${email}`);
      return;
    }

    throw new Error("This email already belongs to a non-admin account");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.users.create({
    data: {
      name,
      email,
      password_hash: passwordHash,
      role: "admin",
      created_at: new Date().toISOString(),
    },
  });

  console.log(`Admin account created: ${admin.email}`);
}

createAdmin()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });