/**
 * NexusAI Worker Entry Point
 *
 * Run as a separate long-lived Node.js process:
 *   npm run worker       → tsx workers/index.ts
 *   npm run worker:dev   → tsx watch workers/index.ts
 *
 * This process handles all BullMQ job processing.
 * Keep it running alongside your Next.js server.
 */

// Load env vars before anything else
import { config } from "dotenv";
config({ path: ".env.local" });

import { createPostWorker, createRetryWorker, createNotificationWorker } from "@/lib/queue/workers";

console.log("🚀 NexusAI Workers starting...");
console.log("   Redis:", process.env.REDIS_URL ?? "redis://localhost:6379");

const postWorker         = createPostWorker();
const retryWorker        = createRetryWorker();
const notificationWorker = createNotificationWorker();

console.log("✅ Workers running:");
console.log("   • PostWorker         (concurrency: 5)");
console.log("   • RetryWorker        (concurrency: 3)");
console.log("   • NotificationWorker (concurrency: 10)");

// Graceful shutdown
async function shutdown(signal: string) {
  console.log(`\n⏹  Received ${signal}, shutting down workers...`);

  await Promise.all([
    postWorker.close(),
    retryWorker.close(),
    notificationWorker.close(),
  ]);

  console.log("✅ Workers shut down cleanly.");
  process.exit(0);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT",  () => shutdown("SIGINT"));

// Keep process alive
process.on("uncaughtException",  (err) => console.error("[Worker] Uncaught:", err));
process.on("unhandledRejection", (reason) => console.error("[Worker] Unhandled rejection:", reason));
