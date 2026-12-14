import express from "express";
import { Writable } from "node:stream";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { SERVER_ERROR_MESSAGES } from "../../../src/common/constants";
import { createErrorHandler } from "../../../src/common/middleware/error-handler";
import { createRequestLogger } from "../../../src/common/middleware/request-logger";
import {
  createLogger,
  getLoggerOptions,
} from "../../../src/config/logger";

class LogCapture extends Writable {
  private readonly lines: string[] = [];

  _write(
    chunk: Buffer | string,
    _encoding: BufferEncoding,
    callback: (error?: Error | null) => void,
  ) {
    this.lines.push(chunk.toString());
    callback();
  }

  records(): Array<Record<string, unknown>> {
    return this.lines
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
  }
}

function createTestLogger(capture: LogCapture) {
  return createLogger({
    environment: "test",
    level: "trace",
    destination: capture,
  });
}

function createTestApp(capture: LogCapture) {
  const testLogger = createTestLogger(capture);
  const app = express();

  app.use(createRequestLogger(testLogger));
  app.get("/ok", (_req, res) => {
    testLogger.info({ event: "test.business_event" }, "Business event");
    res.json({ ok: true });
  });
  app.get("/client-error", (_req, res) => {
    res.status(400).json({ error: "Bad request" });
  });
  app.get("/server-error", (_req, _res, next) => {
    next(new Error("Database password=private-value"));
  });
  app.use(createErrorHandler(testLogger));

  return { app, testLogger };
}

describe("centralized Pino logging", () => {
  it("uses configured levels, ISO timestamps, and environment-specific formatting", () => {
    const capture = new LogCapture();
    const testLogger = createTestLogger(capture);

    testLogger.fatal("fatal");
    testLogger.error("error");
    testLogger.warn("warn");
    testLogger.info("info");
    testLogger.debug("debug");
    testLogger.trace("trace");

    const records = capture.records();
    expect(records.map((record) => record.level)).toEqual([
      60, 50, 40, 30, 20, 10,
    ]);
    expect(records[0].time).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(getLoggerOptions("development", "debug").transport).toMatchObject({
      target: "pino-pretty",
      options: { colorize: true },
    });
    expect(getLoggerOptions("production", "info").transport).toBeUndefined();
  });

  it("redacts nested credentials, personal fields, and sensitive error text", () => {
    const capture = new LogCapture();
    const testLogger = createTestLogger(capture);

    testLogger.info(
      {
        password: "top-secret",
        BOOTSTRAP_ADMIN_EMAIL: "bootstrap-admin@example.test",
        BOOTSTRAP_ADMIN_PASSWORD: "bootstrap-admin-secret",
        account: {
          refreshToken: "refresh-secret",
          profile: { email: "private@example.test" },
        },
        req: {
          headers: { cookie: "session-secret" },
          body: { otp: "123456" },
        },
      },
      "Sensitive fields",
    );
    testLogger.error(
      {
        err: new Error(
          "Database password=error-secret; Authorization: Bearer bearer-secret",
        ),
      },
      "Safe error",
    );
    testLogger.error(
      { err: new Error("Cannot connect to mysql://user:db-secret@db-host/store") },
      "Safe database connection error",
    );

    const output = capture.records().map((record) => JSON.stringify(record)).join("\n");
    for (const secret of [
      "top-secret",
      "bootstrap-admin@example.test",
      "bootstrap-admin-secret",
      "refresh-secret",
      "private@example.test",
      "session-secret",
      "123456",
      "error-secret",
      "bearer-secret",
      "mysql://user",
      "db-secret",
      "db-host",
    ]) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain("[REDACTED]");
    expect(output).toContain("stack");
  });

  it("logs each completed request once with a safe request ID and status level", async () => {
    const capture = new LogCapture();
    const { app } = createTestApp(capture);

    const success = await request(app)
      .get("/ok?token=query-secret")
      .set("X-Request-ID", "client-request-123");
    const clientError = await request(app).get("/client-error");
    const serverError = await request(app).get("/server-error");

    expect(success.status).toBe(200);
    expect(success.headers["x-request-id"]).toBe("client-request-123");
    expect(clientError.status).toBe(400);
    expect(serverError.status).toBe(500);
    expect(serverError.body).toEqual({
      error: SERVER_ERROR_MESSAGES.INTERNAL_ERROR,
    });

    const records = capture.records();
    const completed = records.filter((record) =>
      ["Request completed", "Request failed"].includes(String(record.msg)),
    );
    expect(completed).toHaveLength(3);
    expect(completed.map((record) => record.level)).toEqual([30, 40, 50]);
    expect(completed[0].requestId).toBe("client-request-123");
    expect(completed[0].responseTime).toEqual(expect.any(Number));
    expect(completed[0].req).toMatchObject({ method: "GET", url: "/ok" });
    expect(
      records.find((record) => record.msg === "Business event")?.requestId,
    ).toBe("client-request-123");
    expect(
      records.filter((record) => record.msg === "Unhandled API error"),
    ).toHaveLength(1);
    expect(JSON.stringify(records)).not.toContain("query-secret");
    expect(JSON.stringify(records)).not.toContain("Database password=private-value");
  });

  it("replaces malformed request IDs and generates unique IDs", async () => {
    const capture = new LogCapture();
    const { app } = createTestApp(capture);

    const malformed = await request(app)
      .get("/ok")
      .set("X-Request-ID", "not a safe id");
    const generated = await request(app).get("/ok");

    expect(malformed.headers["x-request-id"]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f-]{27}$/i,
    );
    expect(generated.headers["x-request-id"]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f-]{27}$/i,
    );
    expect(malformed.headers["x-request-id"]).not.toBe(
      generated.headers["x-request-id"],
    );
  });
});
