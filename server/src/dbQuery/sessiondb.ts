import { prisma } from "../config/prisma.js";

export async function createMasterSessionRecord(
  masterSessionId: string,
  tokenHash: string,
  userId: number,
  accountSessionId: string,
  now: Date,
  expiresAt: Date,
  absoluteExpiresAt: Date,
) {
  return prisma.masterSession.create({
    data: {
      id: masterSessionId,
      token_hash: tokenHash,
      created_at: now,
      last_activity_at: now,
      accountSessions: {
        create: {
          id: accountSessionId,
          user_id: userId,
          created_at: now,
          last_activity_at: now,
          expires_at: expiresAt,
          absolute_expires_at: absoluteExpiresAt,
        },
      },
    },
  });
}

export async function findMasterSession(masterSessionId: string, tokenHash: string) {
  return prisma.masterSession.findFirst({
    where: {
      id: masterSessionId,
      token_hash: tokenHash,
      revoked_at: null,
    },
  });
}


export async function createOrReuseAccountSession(
  masterSessionId: string,
  userId: number,
  accountSessionId: string,
  now: Date,
  expiresAt: Date,
  absoluteExpiresAt: Date,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.accountSession.findUnique({
      where: {
        master_session_id_user_id: {
          master_session_id: masterSessionId,
          user_id: userId,
        },
      },
    });

    if (
      existing &&
      !existing.revoked_at &&
      existing.expires_at > now &&
      existing.absolute_expires_at > now
    ) {
      return existing;
    }

    return tx.accountSession.upsert({
      where: {
        master_session_id_user_id: {
          master_session_id: masterSessionId,
          user_id: userId,
        },
      },
      create: {
        id: accountSessionId,
        master_session_id: masterSessionId,
        user_id: userId,
        created_at: now,
        last_activity_at: now,
        expires_at: expiresAt,
        absolute_expires_at: absoluteExpiresAt,
      },
      update: {
        id: accountSessionId,
        created_at: now,
        last_activity_at: now,
        expires_at: expiresAt,
        absolute_expires_at: absoluteExpiresAt,
        revoked_at: null,
      },
    });
  });
}

export async function findAccountSession(
  masterSessionId: string,
  accountSessionId: string,
) {
  return prisma.accountSession.findFirst({
    where: {
      id: accountSessionId,
      master_session_id: masterSessionId,
      revoked_at: null,
    },
    include: {
      user: true,
    },
  });
}

export async function updateSessionActivity(
  masterSessionId: string,
  accountSessionId: string,
  now: Date,
  expiresAt: Date,
) {
  return prisma.$transaction([
    prisma.accountSession.updateMany({
      where: {
        id: accountSessionId,
        master_session_id: masterSessionId,
        revoked_at: null,
        expires_at: { gt: now },
        absolute_expires_at: { gt: now },
      },
      data: {
        last_activity_at: now,
        expires_at: expiresAt,
      },
    }),
    prisma.masterSession.updateMany({
      where: {
        id: masterSessionId,
        revoked_at: null,
      },
      data: {
        last_activity_at: now,
      },
    }),
  ]);
}

export async function cleanupMasterSession(
  masterSessionId: string,
) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();

    await tx.accountSession.deleteMany({
      where: {
        master_session_id: masterSessionId,
        OR: [
          { revoked_at: { not: null } },
          { expires_at: { lte: now } },
          { absolute_expires_at: { lte: now } },
        ],
      },
    });

    const remaining = await tx.accountSession.count({
      where: { master_session_id: masterSessionId },
    });

    if (remaining === 0) {
      await tx.masterSession.deleteMany({
        where: { id: masterSessionId },
      });

      return false;
    }

    return true;
  });
}

export async function revokeAccountSessionRecord(
  masterSessionId: string,
  accountSessionId: string,
) {
  return prisma.accountSession.updateMany({
    where: {
      id: accountSessionId,
      master_session_id: masterSessionId,
      revoked_at: null,
    },
    data: {
      revoked_at: new Date(),
    },
  });
}

export async function deleteMasterSession(
  masterSessionId: string,
) {
  return prisma.masterSession.deleteMany({
    where: { id: masterSessionId },
  });
}

export async function cleanupExpiredSessions() {
  return prisma.$transaction(async (tx) => {
    const now = new Date();

    const deletedAccountSessions = await tx.accountSession.deleteMany({
      where: {
        OR: [
          { revoked_at: { not: null } },
          { expires_at: { lte: now } },
          { absolute_expires_at: { lte: now } },
        ],
      },
    });

    const deletedMasterSessions = await tx.masterSession.deleteMany({
      where: {
        accountSessions: {
          none: {},
        },
      },
    });

    return {
      deletedAccountSessions: deletedAccountSessions.count,
      deletedMasterSessions: deletedMasterSessions.count,
    };
  });
}