import bcrypt from "bcryptjs";
import { checkForUserByEmail, createUser } from "../dbQuery/userdb.js";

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

  const existingUser = await checkForUserByEmail(email);

  if (existingUser !== null) {
    if (existingUser.role === "admin") {
      console.log(`Admin account already exists: ${email}`);
      return;
    }

    throw new Error("This email already belongs to a non-admin account");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await createUser(name, email, passwordHash, "admin");

  console.log(`Admin account created: ${admin.email}`);
}

createAdmin()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });