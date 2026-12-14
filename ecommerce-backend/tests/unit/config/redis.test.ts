import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const client = {
    isOpen: false,
    isReady: false,
    on: vi.fn(),
    connect: vi.fn(),
    quit: vi.fn(),
  };
  return {
    client,
    createClient: vi.fn(() => client),
  };
});

vi.mock("redis", () => ({ createClient: mocks.createClient }));

describe("Redis client", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("REDIS_URL", "redis://127.0.0.1:6379");
    vi.stubEnv("REDIS_PASSWORD", "");
    mocks.client.isOpen = false;
    mocks.client.isReady = false;
    mocks.client.on.mockReset();
    mocks.client.connect.mockReset().mockImplementation(async () => {
      mocks.client.isOpen = true;
      mocks.client.isReady = true;
    });
    mocks.client.quit.mockReset().mockImplementation(async () => {
      mocks.client.isOpen = false;
      mocks.client.isReady = false;
    });
    mocks.createClient.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates one client and connects idempotently", async () => {
    const redis = await import("../../../src/config/redis.js");

    expect(mocks.createClient).toHaveBeenCalledOnce();
    expect(mocks.createClient).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "redis://127.0.0.1:6379",
        disableOfflineQueue: true,
      }),
    );

    await expect(
      Promise.all([redis.connectRedis(), redis.connectRedis()]),
    ).resolves.toEqual([true, true]);
    expect(mocks.client.connect).toHaveBeenCalledOnce();
    expect(redis.isRedisReady()).toBe(true);

    await redis.disconnectRedis();
    expect(mocks.client.quit).toHaveBeenCalledOnce();
  });

  it("leaves Redis disabled when REDIS_URL is not configured", async () => {
    vi.stubEnv("REDIS_URL", "");
    vi.resetModules();

    const redis = await import("../../../src/config/redis.js");

    expect(redis.redisClient).toBeNull();
    await expect(redis.connectRedis()).resolves.toBe(false);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("reports connection failures without throwing from startup", async () => {
    mocks.client.connect.mockRejectedValueOnce(new Error("connection refused"));
    const redis = await import("../../../src/config/redis.js");

    await expect(redis.connectRedis()).resolves.toBe(false);
    expect(mocks.client.connect).toHaveBeenCalledOnce();
  });
});
