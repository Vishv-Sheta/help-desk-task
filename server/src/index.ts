import "dotenv/config";

import { createApp } from "./app.js";
import { prisma } from "./config/prisma.js";
// import { cleanupExpiredSessions } from "./session.js";

const app = createApp();
const PORT = Number(process.env.PORT) || 3001;

// const SESSION_CLEANUP_INTERVAL = 60 * 60 * 1000;

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});

// async function runSessionCleanup() {
//   try {
//     const result = await cleanupExpiredSessions();
//     if(result.deletedAccountSessions > 0 || result.deletedMasterSessions > 0) {
//       console.log("Session cleanup completed:", result);
//     }
//   } catch (error) {
//     console.error("Session cleanup failed:", error);
//   }
// }

// void runSessionCleanup();

// const cleanupTimer = setInterval(() => {
//   void runSessionCleanup();
// }, SESSION_CLEANUP_INTERVAL);

// cleanupTimer.unref();

async function shutdown() {
  console.log("Shutting down server...");

  // clearInterval(cleanupTimer);

  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);