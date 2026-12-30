import type { Request, Response, NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

import { UserRole } from "../types.js";
import { getUserById } from "../dbQuery/userdb.js";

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
    }
  }
}

const JWT_SECRET = process.env.AUTH_TOKEN_SECRET ?? "";

if(!JWT_SECRET) {
  throw new Error("AUTH_TOKEN_SECRET is not configured");
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.auth_token;
  
  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (typeof decoded === "string") {
      res.status(401).json({ error: "Invalid authentication token" });
      return;
    }

    const payload = decoded as JwtPayload & {
      id?: number;
    };

    if (
      typeof payload.id !== "number"
    ) {
      res.status(401).json({ error: "Invalid authentication token" });
      return;
    }

    const user = await getUserById(payload.id);

    if (!user || !user.is_active) {
      res.status(401).json({ error: "Account is inactive or no longer exists" });
      return;
    }

    if (
      user.role !== "customer" &&
      user.role !== "staff" &&
      user.role !== "admin"
    ) {
      res.status(401).json({ error: "Invalid account role" });
      return;
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
    };

    next();
  } catch (error) {
    if(error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ error: "Invalid or expired session" });
      return;
    }
    console.error("Authentication error:", error);
    res.status(500).json({ error: "Internal server error" });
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

export type Permission =
  | "ticket:read"
  | "ticket:create"
  | "ticket:update"
  | "comment:create"
  | "user:read"
  | "user:create"
  | "user:update"
  | "user:deactivate"
  | "user:restore"
  | "profile:update"
  | "settings:read"
  | "settings:update";

const rolePermissions: Record<UserRole, Permission[]> = {
  customer: [
    "ticket:read",
    "ticket:create",
    "ticket:update",
    "comment:create",
    "profile:update",
  ],

  staff: [
    "ticket:read",
    "ticket:update",
    "comment:create",
    "profile:update",
  ],

  admin: [
    "ticket:read",
    "ticket:create",
    "ticket:update",
    "comment:create",
    "user:read",
    "user:create",
    "user:update",
    "user:deactivate",
    "user:restore",
    "settings:read",
    "settings:update",
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return rolePermissions[role].includes(permission);
}

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    if (!hasPermission(req.user.role, permission)) {
      res.status(403).json({ error: "Permission denied" });
      return;
    }

    next();
  };
}