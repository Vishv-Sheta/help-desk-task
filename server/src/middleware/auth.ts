import type { Request, Response, NextFunction } from "express";

import { validateAccountSession } from "../session.js";

import { UserRole } from "../types.js";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      accountSessionId?: string;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const masterToken = req.cookies?.master_token;
  const accountSessionId = req.get("X-Account-Session");

  if (!masterToken || !accountSessionId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const user = await validateAccountSession(masterToken, accountSessionId);

    if (!user) {
      res.status(401).json({
        error: "Invalid or expired session",
      });
      return;
    }

    if (user.role !== "customer" && user.role !== "admin" && user.role !== "staff") {
      res.status(403).json({ error: "Invalid user role" });
      return;
    }

    req.user = {
      ...user,
      role: user.role,
    };

    req.accountSessionId = accountSessionId;

    next();
  } catch (error) {
    console.error("Authentication error:", error);

    res.status(500).json({
      error: "Authentication failed",
    });
  }
}

export function requireCustomer(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  if (req.user.role !== "customer") {
    res.status(403).json({ error: "Customer access required" });
    return;
  }

  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  if (req.user.role !== "admin") {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  next();
}

export function requireStaff(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  if (req.user.role !== "staff") {
    res.status(403).json({ error: "Staff access required" });
    return;
  }

  next();
}