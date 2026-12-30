import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { checkForUserByEmail, createUser, updateUserProfile } from "../dbQuery/userdb.js";

import { loginRateLimiter, registerRateLimiter } from "../middleware/rateLimit.js";

const router = Router();

const JWT_SECRET = process.env.AUTH_TOKEN_SECRET!;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 24 * 60 * 60 * 1000,
};

function setAuthCookie(res:Response, user: {
  id: number;
  name: string;
  email: string;
  role: string;
}) {
  const token = jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "1d" },
  );

  res.cookie("auth_token", token, cookieOptions);
}

export function publicUser(user: {
  id: number;
  name: string;
  email: string;
  role: string;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

// Register a customer.
router.post("/register", registerRateLimiter, async (req: Request, res: Response): Promise<void> => {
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
      if (!existingUser.is_active) {
        res.status(403).json({
          error: "This account has been deactivated. Please contact the administrator.",
        });
        return;
      }

      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await createUser(name.trim(), normalizedEmail, passwordHash, "customer");

    setAuthCookie(res, user);
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "Could not register account" });
  }
});

// Log in.
router.post("/login", loginRateLimiter, async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body ?? {};

  if (typeof email !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  try {
    const user = await checkForUserByEmail(email.trim().toLowerCase());

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }
    
    if (!user.is_active) {
      res.status(403).json({
        error: "This account has been deactivated. Please contact the administrator.",
      });
      return;
    }
    setAuthCookie(res, user);
    res.status(200).json({ user: publicUser(user) });
  } catch (error) {
    console.error("Login Error:", error);
    res.status(500).json({ error: "Could not log in" });
  }
});

// Log out the current account in this browser.
router.post("/logout", requireAuth, async (req: Request, res: Response): Promise<void> => {
  res.clearCookie("auth_token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  res.status(200).json({ message: "Logged out successfully" });
});

// Get the currently logged-in account for this tab.
router.get("/me", requireAuth, (req: Request, res: Response): void => {
  res.status(200).json({ user: req.user });
});

// Update the current user's profile.
router.patch("/profile", requireAuth, requirePermission("profile:update"), async (req: Request, res: Response): Promise<void> => {
  if (!["customer", "staff"].includes(req.user!.role)) {
    res.status(403).json({
      error: "You are not allowed to update your profile",
    });
    return;
  }
  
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

  if (
    password !== undefined &&
    (typeof password !== "string" || (password.length > 0 && password.length < 8))
  ) {
    res.status(400).json({
      error: "Password must contain at least 8 characters",
    });
    return;
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await checkForUserByEmail(normalizedEmail);

    if (existingUser && existingUser.id !== req.user!.id) {
      res.status(409).json({
        error: existingUser.is_active
          ? "An account with this email already exists"
          : "This email belongs to a deactivated account. Please contact the administrator.",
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

    const user = await updateUserProfile(req.user!.id, updateData);

    res.status(200).json({ user });
  } catch (error) {
    console.error("Profile update error:", error);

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

    res.status(500).json({ error: "Could not update profile" });
  }
});

export default router;