import { execSync } from 'node:child_process';
import { PrismaClient } from '../generated/prisma/client.js';

// Generate raw SQL from your Prisma schema without touching disk
const sql = execSync(
  'npx prisma migrate diff --from-empty --to-schema ./prisma/schema.prisma --script',
  {
    encoding: 'utf-8',
    cwd: process.cwd(),
  },
);

export async function setupTestSchema(prisma: PrismaClient) {
  // Remove any public schema created for testing before
  await prisma.$executeRawUnsafe("DROP SCHEMA public CASCADE");
  await prisma.$executeRawUnsafe("CREATE SCHEMA public");

  // Split statements and execute them against the in-memory instance
  const statements = sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const statement of statements) {
    await prisma.$executeRawUnsafe(`${statement};`);
  }
}