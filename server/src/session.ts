import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

import {
  createMasterSessionRecord,
  findMasterSession,
  createOrReuseAccountSession,
  findAccountSession,
  updateSessionActivity,
  cleanupMasterSession as cleanupMasterSessionDB,
  cleanupExpiredSessions as cleanupExpiredSessionsDB,
  revokeAccountSessionRecord,
  deleteMasterSession,
} from "./dbQuery/sessiondb.js";

const JWT_SECRET = process.env.AUTH_TOKEN_SECRET ?? "";

if (!JWT_SECRET) {
  throw new Error("AUTH_TOKEN_SECRET is not configured");
}

const ACCOUNT_IDLE_MS = 24 * 60 * 60 * 1000;
const ACCOUNT_ABSOLUTE_MS = 30 * 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function getExpiry(absoluteExpiry: Date): Date {
  return new Date(
    Math.min(
      Date.now() + ACCOUNT_IDLE_MS,
      absoluteExpiry.getTime(),
    ),
  );
}

function verifyMasterToken(token: string): string | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string"
    ) {
      return null;
    }

    return decoded.sub;
  } catch {
    return null;
  }
}

// async function verifyTokenSession(masterToken: string): Promise<boolean | string>{
//   const masterSessionId = verifyMasterToken(masterToken);

//   if (!masterSessionId) {
//     return false;
//   }

//   const master = await findMasterSession(masterSessionId, hashToken(masterToken));

//   if (!master) {
//     return false;
//   }
//   return masterSessionId;
// }

export async function createMasterSession(userId: number) {
  const masterSessionId = randomUUID();
  const masterToken = jwt.sign(
    { sub: masterSessionId },
    JWT_SECRET,
  );

  const now = new Date();
  const absoluteExpiry = new Date(
    now.getTime() + ACCOUNT_ABSOLUTE_MS,
  );
  const accountSessionId = randomUUID();

  await createMasterSessionRecord(
    masterSessionId,
    hashToken(masterToken),
    userId,
    accountSessionId,
    now,
    getExpiry(absoluteExpiry),
    absoluteExpiry,
  );

  return {
    masterToken,
    accountSessionId,
  };
}

export async function createAccountSession(
  masterToken: string,
  userId: number,
) {
  const masterSessionId = verifyMasterToken(masterToken);

  if (!masterSessionId) {
    return null;
  }

  const master = await findMasterSession(
    masterSessionId,
    hashToken(masterToken),
  );

  if (!master) {
    return null;
  }

  const now = new Date();
  const absoluteExpiry = new Date(
    now.getTime() + ACCOUNT_ABSOLUTE_MS,
  );

  const accountSession = await createOrReuseAccountSession(
    masterSessionId,
    userId,
    randomUUID(),
    now,
    getExpiry(absoluteExpiry),
    absoluteExpiry,
  );

  return {
    accountSessionId: accountSession.id,
  };
}

export async function validateAccountSession(
  masterToken: string,
  accountSessionId: string,
) {
  const masterSessionId = verifyMasterToken(masterToken);

  if (!masterSessionId) {
    return null;
  }

  const master = await findMasterSession(
    masterSessionId,
    hashToken(masterToken),
  );

  if (!master) {
    return null;
  }

  const now = new Date();

  const accountSession = await findAccountSession(
    masterSessionId,
    accountSessionId,
  );

  if (!accountSession) {
    return null;
  }

  if (
    accountSession.expires_at <= now ||
    accountSession.absolute_expires_at <= now
  ) {
    await cleanupMasterSessionDB(masterSessionId);
    return null;
  }

  await updateSessionActivity(
    masterSessionId,
    accountSessionId,
    now,
    getExpiry(accountSession.absolute_expires_at),
  );

  return {
    id: accountSession.user.id,
    name: accountSession.user.name,
    email: accountSession.user.email,
    role: accountSession.user.role,
  };
}

export async function cleanupMasterSession(
  masterSessionId: string,
) {
  return cleanupMasterSessionDB(masterSessionId);
}

export async function cleanupExpiredSessions() {
  return cleanupExpiredSessionsDB();
}

export async function revokeAccountSession(
  masterToken: string,
  accountSessionId: string,
) {
  const masterSessionId = verifyMasterToken(masterToken);

  if (!masterSessionId) {
    return false;
  }

  const master = await findMasterSession(
    masterSessionId,
    hashToken(masterToken),
  );

  if (!master) {
    return false;
  }

  const result = await revokeAccountSessionRecord(
    masterSessionId,
    accountSessionId,
  );

  if (result.count === 0) {
    return false;
  }

  return cleanupMasterSessionDB(masterSessionId);
}

export async function revokeMasterSession(masterToken: string) {
  const masterSessionId = verifyMasterToken(masterToken);

  if (!masterSessionId) {
    return false;
  }

  const master = await findMasterSession(
    masterSessionId,
    hashToken(masterToken),
  );

  if (!master) {
    return false;
  }

  const result = await deleteMasterSession(masterSessionId);

  return result.count > 0;
}