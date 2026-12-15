import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const diagnostic = { on: vi.fn() };
  const cluster = { health: vi.fn() };
  const client = {
    diagnostic,
    cluster,
    close: vi.fn(),
  };
  return {
    client,
    Client: vi.fn(function MockClient() {
      return client;
    }),
    logger: {
      error: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
    },
  };
});

vi.mock("@elastic/elasticsearch", () => ({ Client: mocks.Client }));
vi.mock("../../../src/config/logger.js", () => ({ logger: mocks.logger }));

describe("Elasticsearch client", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("ELASTICSEARCH_URL", "http://localhost:9200");
    mocks.Client.mockClear();
    mocks.client.diagnostic.on.mockReset();
    mocks.client.cluster.health.mockReset().mockResolvedValue({
      status: "yellow",
    });
    mocks.client.close.mockReset().mockResolvedValue(undefined);
    mocks.logger.error.mockReset();
    mocks.logger.info.mockReset();
    mocks.logger.warn.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates a single shared client from the validated URL", async () => {
    const elasticsearch = await import("../../../src/config/elasticsearch.js");

    expect(mocks.Client).toHaveBeenCalledOnce();
    expect(mocks.Client).toHaveBeenCalledWith(
      expect.objectContaining({
        node: "http://localhost:9200",
        maxRetries: 0,
      }),
    );
    expect(elasticsearch.elasticsearchClient).toBe(mocks.client);
  });

  it("verifies connectivity and accepts a yellow single-node cluster", async () => {
    const elasticsearch = await import("../../../src/config/elasticsearch.js");

    await expect(
      elasticsearch.verifyElasticsearchConnection(),
    ).resolves.toBe(true);
    expect(mocks.client.cluster.health).toHaveBeenCalledWith({
      timeout: "5s",
    });
    expect(mocks.logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "elasticsearch.connection.ready",
        clusterStatus: "yellow",
      }),
      "Elasticsearch connection verified",
    );
  });

  it("logs connection failure and allows startup to continue", async () => {
    mocks.client.cluster.health.mockRejectedValueOnce(
      Object.assign(new Error("Connection refused"), {
        code: "ECONNREFUSED",
      }),
    );
    const elasticsearch = await import("../../../src/config/elasticsearch.js");

    await expect(
      elasticsearch.verifyElasticsearchConnection(),
    ).resolves.toBe(false);
    expect(mocks.logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "elasticsearch.connection.failed",
        errorCode: "ECONNREFUSED",
      }),
      "Elasticsearch is unavailable; the API will continue without Elasticsearch",
    );
  });

  it("logs unexpected request failures without exposing the error message", async () => {
    const elasticsearch = await import("../../../src/config/elasticsearch.js");
    await elasticsearch.verifyElasticsearchConnection();
    const responseListener = mocks.client.diagnostic.on.mock.calls[0]?.[1];
    if (typeof responseListener !== "function") {
      throw new Error("Expected an Elasticsearch response listener");
    }

    responseListener(
      Object.assign(new Error("Request failed"), { code: "ECONNRESET" }),
      null,
    );

    expect(mocks.logger.error).toHaveBeenCalledWith(
      {
        event: "elasticsearch.request.failed",
        errorName: "Error",
        errorCode: "ECONNRESET",
      },
      "Elasticsearch request failed",
    );
  });

  it("closes the shared client during graceful shutdown", async () => {
    const elasticsearch = await import("../../../src/config/elasticsearch.js");

    await expect(
      elasticsearch.closeElasticsearchClient(),
    ).resolves.toBeUndefined();
    expect(mocks.client.close).toHaveBeenCalledOnce();
    expect(mocks.logger.info).toHaveBeenCalledWith(
      { event: "elasticsearch.client.closed" },
      "Elasticsearch client shut down",
    );
  });

  it("skips client creation when the URL is blank", async () => {
    vi.stubEnv("ELASTICSEARCH_URL", "");
    vi.resetModules();
    const elasticsearch = await import("../../../src/config/elasticsearch.js");

    expect(elasticsearch.elasticsearchClient).toBeNull();
    await expect(
      elasticsearch.verifyElasticsearchConnection(),
    ).resolves.toBe(false);
    expect(mocks.Client).not.toHaveBeenCalled();
  });
});
