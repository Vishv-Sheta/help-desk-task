import { execSync } from 'node:child_process';
import { PrismaClient } from '../generated/prisma/client.js';
import { cwd } from 'node:process';

// Generate raw SQL from your Prisma schema without touching disk
const sql = execSync(
  'npx prisma migrate diff --from-empty --to-schema ./prisma/schema.prisma --script',
  {
    encoding: 'utf-8',
    cwd: process.cwd(),
  },
);

export async function setupTestSchema(prisma: PrismaClient) {
  // Split statements and execute them against the in-memory instance
  const statements = sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const statement of statements) {
    await prisma.$executeRawUnsafe(`${statement};`);
  }
}