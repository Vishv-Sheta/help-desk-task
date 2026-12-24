import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";

import { requireAuth } from "../middleware/auth.js";
import { checkForUserByEmail, createUser } from "../dbQuery/userdb.js";
import { createMasterSession, createAccountSession, revokeAccountSession } from "../session.js";

import { loginRateLimiter, registerRateLimiter } from "../middleware/rateLimit.js";

const router = Router();

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

function setMasterCookie(res: Response, token: string) {
  res.cookie("master_token", token, cookieOptions);
}

function clearMasterCookie(res: Response) {
  res.clearCookie("master_token", cookieOptions);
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

async function establishAccountSession(
  req: Request,
  res: Response,
  userId: number,
) {
  const existingMasterToken = req.cookies?.master_token;

  if (existingMasterToken) {
    const accountSession = await createAccountSession(existingMasterToken, userId);

    if (accountSession) {
      return accountSession.accountSessionId;
    }
  }

  const newSession = await createMasterSession(userId);

  setMasterCookie(res, newSession.masterToken);

  return newSession.accountSessionId;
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
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await createUser(name.trim(), normalizedEmail, passwordHash, "customer");

    res.status(201).json({
      user: publicUser(user),
    });
  } catch (error) {
    console.error(error);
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
    const normalizedEmail = email.trim().toLowerCase();

    const user = await checkForUserByEmail(normalizedEmail);

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const accountSessionId = await establishAccountSession(req, res, user.id);

    res.status(200).json({
      user: publicUser(user),
      accountSessionId,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not log in" });
  }
});

// Log out the current account in this browser.
router.post("/logout", requireAuth, async (req: Request, res: Response): Promise<void> => {
    try {
      const masterToken = req.cookies?.master_token;
      const accountSessionId = req.accountSessionId;

      if (!masterToken || !accountSessionId) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const masterSessionRemains = await revokeAccountSession(
        masterToken,
        accountSessionId,
      );

      if (!masterSessionRemains) {
        clearMasterCookie(res);
      }

      res.status(200).json({ message: "Logged out successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Could not log out" });
    }
  },
);

// Get the currently logged-in account for this tab.
router.get("/me", requireAuth, (req: Request, res: Response): void => {
  res.status(200).json({ user: req.user });
});

export default router;