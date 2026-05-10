/**
 * Singleton IORedis client for BullMQ.
 * Uses REDIS_URL env var (e.g. redis://localhost:6379 or
 * rediss://user:pass@host:port for Upstash/Redis Cloud TLS).
 */

import IORedis from "ioredis";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

declare global {
  // eslint-disable-next-line no-var
  var __redis: IORedis | undefined;
}

function createRedisConnection(): IORedis {
  const url = new URL(REDIS_URL);

  const opts: ConstructorParameters<typeof IORedis>[0] = {
    host: url.hostname,
    port: parseInt(url.port || "6379", 10),
    username: url.username || undefined,
    password: url.password || undefined,
    tls: url.protocol === "rediss:" ? {} : undefined,
    maxRetriesPerRequest: null,   // required by BullMQ
    enableReadyCheck: false,      // required by BullMQ
    lazyConnect: false,
    retryStrategy: (times: number) => Math.min(times * 200, 5000),
  };

  const client = new IORedis(opts);

  client.on("error", (err) => {
    console.error("[Redis] connection error:", err.message);
  });

  client.on("connect", () => {
    console.log("[Redis] connected to", url.hostname);
  });

  return client;
}

// Re-use across hot-reloads in development
export const redis: IORedis =
  globalThis.__redis ?? (globalThis.__redis = createRedisConnection());

/**
 * Returns a fresh IORedis connection (needed for BullMQ workers/listeners
 * which require dedicated connections).
 */
export function createDedicatedConnection(): IORedis {
  return createRedisConnection();
}

/** Redis connection config object accepted by BullMQ Queue/Worker constructors */
export const redisConnection = {
  connection: redis,
};
