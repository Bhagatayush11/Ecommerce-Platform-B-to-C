import { logger } from "../../config/logger";
import {
  redisDel,
  redisGet,
  redisKeys,
  redisSetEx,
} from "../../config/redis";

export async function getCacheJson<T>(key: string): Promise<T | null> {
  try {
    const cachedValue = await redisGet(key);
    if (cachedValue === null) {
      logger.debug({ event: "cache.miss" }, "Cache miss");
      return null;
    }

    try {
      const value = JSON.parse(cachedValue) as T;
      logger.debug({ event: "cache.hit" }, "Cache hit");
      return value;
    } catch (error) {
      logger.warn(
        { event: "cache.deserialize.failed", err: error },
        "Invalid cached JSON; treating it as a cache miss",
      );
      await invalidateCacheKeys(key);
      return null;
    }
  } catch (error) {
    logger.warn(
      { event: "cache.read.failed", err: error },
      "Cache read failed; continuing without cached data",
    );
    return null;
  }
}

export async function setCacheJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<boolean> {
  if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0) {
    throw new RangeError("Cache TTL must be a positive integer");
  }

  try {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) {
      throw new TypeError("Cache value could not be serialized as JSON");
    }
    await redisSetEx(key, ttlSeconds, serialized);
    return true;
  } catch (error) {
    logger.warn(
      { event: "cache.write.failed", err: error },
      "Cache write failed; continuing without cached data",
    );
    return false;
  }
}

export async function invalidateCacheKeys(
  ...keys: string[]
): Promise<boolean> {
  if (keys.length === 0) {
    return true;
  }
  try {
    const deletedCount = await redisDel(...keys);
    logger.debug(
      { event: "cache.invalidated", keyCount: keys.length, deletedCount },
      "Cache entries invalidated",
    );
    return true;
  } catch (error) {
    logger.warn(
      { event: "cache.invalidation.failed", keyCount: keys.length, err: error },
      "Cache invalidation failed",
    );
    return false;
  }
}

export async function invalidateCachePattern(pattern: string): Promise<boolean> {
  try {
    const keys = await redisKeys(pattern);
    if (keys.length === 0) return true;
    return invalidateCacheKeys(...keys);
  } catch (error) {
    logger.warn(
      { event: "cache.pattern.invalidation.failed", pattern, err: error },
      "Cache pattern invalidation failed",
    );
    return false;
  }
}

export async function getOrSetCache<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
): Promise<T> {
  const cachedValue = await getCacheJson<T>(key);
  if (cachedValue !== null) {
    return cachedValue;
  }

  const loadedValue = await load();
  if (loadedValue !== null && loadedValue !== undefined) {
    await setCacheJson(key, loadedValue, ttlSeconds);
  }
  return loadedValue;
}
