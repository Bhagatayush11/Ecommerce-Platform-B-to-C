import { beforeEach, describe, expect, it, vi } from "vitest";

const redis = vi.hoisted(() => ({
  redisDel: vi.fn(),
  redisGet: vi.fn(),
  redisSetEx: vi.fn(),
}));

vi.mock("../../../src/config/redis", () => redis);

import {
  getCacheJson,
  getOrSetCache,
  invalidateCacheKeys,
  setCacheJson,
} from "../../../src/common/utils/cache";

describe("cache utilities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    redis.redisGet.mockResolvedValue(null);
    redis.redisDel.mockResolvedValue(0);
    redis.redisSetEx.mockResolvedValue(undefined);
  });

  it("returns cached JSON without calling the loader", async () => {
    redis.redisGet.mockResolvedValue('{"name":"cached"}');
    const load = vi.fn().mockResolvedValue({ name: "database" });

    await expect(getOrSetCache("products:detail:1", 300, load)).resolves.toEqual({
      name: "cached",
    });

    expect(load).not.toHaveBeenCalled();
    expect(redis.redisSetEx).not.toHaveBeenCalled();
  });

  it("loads and caches data after a miss", async () => {
    const load = vi.fn().mockResolvedValue({ name: "database" });

    await expect(getOrSetCache("products:detail:1", 300, load)).resolves.toEqual({
      name: "database",
    });

    expect(load).toHaveBeenCalledOnce();
    expect(redis.redisSetEx).toHaveBeenCalledWith(
      "products:detail:1",
      300,
      '{"name":"database"}',
    );
  });

  it("treats malformed cached JSON as a miss and invalidates it", async () => {
    redis.redisGet.mockResolvedValue("{invalid");

    await expect(getCacheJson("products:detail:1")).resolves.toBeNull();
    expect(redis.redisDel).toHaveBeenCalledWith("products:detail:1");
  });

  it("degrades gracefully when Redis reads and writes fail", async () => {
    redis.redisGet.mockRejectedValue(new Error("Redis unavailable"));
    redis.redisSetEx.mockRejectedValue(new Error("Redis unavailable"));

    await expect(getCacheJson("products:list")).resolves.toBeNull();
    await expect(setCacheJson("products:list", [], 300)).resolves.toBe(false);
  });

  it("returns the database result when Redis is unavailable", async () => {
    redis.redisGet.mockRejectedValue(new Error("Redis unavailable"));
    const load = vi.fn().mockResolvedValue([{ id: "product-1" }]);

    await expect(getOrSetCache("products:list", 300, load)).resolves.toEqual([
      { id: "product-1" },
    ]);

    expect(load).toHaveBeenCalledOnce();
    expect(redis.redisSetEx).toHaveBeenCalled();
  });

  it("validates TTLs and supports targeted invalidation", async () => {
    await expect(setCacheJson("products:list", [], 0)).rejects.toThrow(
      "Cache TTL must be a positive integer",
    );
    await expect(
      invalidateCacheKeys("products:list", "products:detail:1"),
    ).resolves.toBe(true);
    expect(redis.redisDel).toHaveBeenCalledWith(
      "products:list",
      "products:detail:1",
    );
  });
});
