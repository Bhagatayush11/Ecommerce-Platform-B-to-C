import { createClient } from "redis";
import { env } from "./env";
import { logger } from "./logger";

export const redisClient = env.REDIS_URL
  ? createClient({
      url: env.REDIS_URL,
      ...(env.REDIS_PASSWORD ? { password: env.REDIS_PASSWORD } : {}),
      disableOfflineQueue: true,
      socket: {
        connectTimeout: 5_000,
        reconnectStrategy(retries) {
          const backoff = Math.min(100 * 2 ** Math.min(retries, 5), 3_000);
          return backoff + Math.floor(Math.random() * 100);
        },
      },
    })
  : null;

let connectionPromise: Promise<boolean> | null = null;

if (redisClient) {
  redisClient.on("connect", () => {
    logger.info(
      { event: "redis.connection.started" },
      "Redis connection started",
    );
  });
  redisClient.on("ready", () => {
    logger.info(
      { event: "redis.connection.ready" },
      "Redis connection ready",
    );
  });
  redisClient.on("reconnecting", () => {
    logger.warn(
      { event: "redis.connection.reconnecting" },
      "Redis reconnecting",
    );
  });
  redisClient.on("end", () => {
    logger.warn(
      { event: "redis.connection.closed" },
      "Redis connection closed",
    );
  });
  redisClient.on("error", (error) => {
    logger.error(
      { event: "redis.connection.error", err: error },
      "Redis connection error",
    );
  });
}

export class RedisUnavailableError extends Error {
  constructor() {
    super("Redis is not configured or is not ready");
    this.name = "RedisUnavailableError";
  }
}

export function isRedisReady(): boolean {
  return Boolean(redisClient?.isReady);
}

export function connectRedis(): Promise<boolean> {
  if (!redisClient) {
    logger.info(
      { event: "redis.connection.disabled" },
      "Redis caching is disabled because REDIS_URL is not configured",
    );
    return Promise.resolve(false);
  }

  if (redisClient.isReady) {
    return Promise.resolve(true);
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  if (redisClient.isOpen) {
    return Promise.resolve(false);
  }

  connectionPromise = redisClient
    .connect()
    .then(() => true)
    .catch((error: unknown) => {
      logger.error(
        { event: "redis.connection.failed", err: error },
        "Redis connection failed; cache operations will be bypassed",
      );
      return false;
    })
    .finally(() => {
      connectionPromise = null;
    });

  return connectionPromise;
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient?.isOpen) {
    await redisClient.quit();
  }
}

function getReadyClient() {
  if (!redisClient?.isReady) {
    throw new RedisUnavailableError();
  }
  return redisClient;
}

export async function redisGet(key: string): Promise<string | null> {
  return getReadyClient().get(key);
}

export async function redisSet(key: string, value: string): Promise<void> {
  await getReadyClient().set(key, value);
}

export async function redisDel(...keys: string[]): Promise<number> {
  if (keys.length === 0) {
    return 0;
  }
  return getReadyClient().del(keys);
}

export async function redisExists(key: string): Promise<boolean> {
  return (await getReadyClient().exists(key)) > 0;
}

export async function redisKeys(pattern: string): Promise<string[]> {
  const keys: string[] = [];
  for await (const key of getReadyClient().scanIterator({
    MATCH: pattern,
    COUNT: 100,
  })) {
    if (Array.isArray(key)) {
      keys.push(...key);
    } else {
      keys.push(key);
    }
  }
  return keys;
}

export async function redisExpire(
  key: string,
  seconds: number,
): Promise<boolean> {
  return (await getReadyClient().expire(key, seconds)) > 0;
}

export async function redisTtl(key: string): Promise<number> {
  return getReadyClient().ttl(key);
}

export async function redisSetEx(
  key: string,
  seconds: number,
  value: string,
): Promise<void> {
  await getReadyClient().setEx(key, seconds, value);
}

export async function redisSetNxEx(
  key: string,
  seconds: number,
  value: string,
): Promise<boolean> {
  const result = await getReadyClient().set(key, value, {
    NX: true,
    EX: seconds,
  });
  return result === "OK";
}

export async function redisIncr(key: string): Promise<number> {
  return getReadyClient().incr(key);
}

export async function redisDecr(key: string): Promise<number> {
  return getReadyClient().decr(key);
}
