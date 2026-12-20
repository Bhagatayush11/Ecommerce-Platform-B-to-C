import express from "express";
import type { Request } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { SERVER_ERROR_MESSAGES } from "../../../src/common/constants";
import { createErrorHandler } from "../../../src/common/middleware/error-handler";
import {
  createRequestLogger,
  detectRequestSource,
  isApiRequestPath,
  normalizeRequestRoute,
} from "../../../src/common/middleware/request-logger";
import {
  createLogger,
  describeHttpRequest,
  formatTerminalLogRecord,
  getLoggerOptions,
  resolveLogFilePath,
} from "../../../src/config/logger";

class LogCapture {
  private readonly lines: string[] = [];

  write(message: string): void {
    this.lines.push(message.trim());
  }

  records(): Array<Record<string, unknown>> {
    return this.lines
      .filter((line) => line.length > 0)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
  }

  text(): string {
    return this.lines.join("\n");
  }
}

function createTestLogger(capture: LogCapture) {
  return createLogger({
    environment: "test",
    level: "trace",
    destination: capture,
  });
}

function createTestApp(
  terminal: LogCapture,
  file: LogCapture,
) {
  const testLogger = createLogger({
    environment: "test",
    level: "trace",
    fileEnabled: true,
    fileDestination: file,
    terminalOutput: terminal,
    terminalColor: false,
  });
  const app = express();

  app.use(createRequestLogger(testLogger));
  app.get("/", (_req, res) => {
    testLogger.info(
      { event: "site.root.loaded" },
      "Non-API browser page loaded",
    );
    res.send("Server running");
  });
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.get("/api/users/me", (_req, res) => {
    testLogger.info(
      { event: "users.profile.fetched", userId: "test-user" },
      "User profile fetched successfully",
    );
    res.json({ ok: true });
  });
  app.get("/api/admin/users", (_req, res) => {
    res.json({ users: [] });
  });
  app.get("/api/users/:id", (_req, res) => {
    res.json({ user: true });
  });
  app.get("/api/client-error", (_req, res) => {
    res.status(403).json({ error: "Forbidden" });
  });
  app.get("/api/orders", (_req, _res, next) => {
    next(
      new Error(
        "Database password=private-value; email=private@example.test",
      ),
    );
  });
  app.all("/api/logging-methods", (_req, res) => {
    res.status(204).end();
  });
  app.get("/outside-error", (_req, _res, next) => {
    next(new Error("Unexpected non-API application failure"));
  });
  app.get("/api-docs/swagger-ui.css", (_req, res) => {
    res.type("text/css").send("body {}");
  });
  app.use(createErrorHandler(testLogger));

  return app;
}

function requestStub(
  headers: Record<string, string>,
  options: { path?: string; baseUrl?: string; routePath?: string } = {},
): Request {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
  return {
    get: (name: string) => normalizedHeaders[name.toLowerCase()],
    path: options.path ?? "/api/unknown",
    baseUrl: options.baseUrl ?? "",
    route: options.routePath ? { path: options.routePath } : undefined,
  } as unknown as Request;
}

describe("centralized Pino logging", () => {
  it("formats timestamps in Asia/Kolkata and aligns colored levels and methods", () => {
    const record = {
      level: 30,
      time: "2026-12-15T00:00:00.000Z",
      event: "http.request.completed",
      source: "Postman",
      requestId: "not-shown-in-terminal",
      req: {
        method: "GET",
        url: "/api/users/me",
        remoteAddress: "::1",
      },
      res: { statusCode: 200 },
    };

    const line = formatTerminalLogRecord(record, { colorize: false });
    expect(line).toBe(
      "[2026-12-15 05:30:00] INFO  [GET]   /api/users/me            [Postman] Profile fetched",
    );
    expect(line).not.toContain("not-shown-in-terminal");
    expect(line).not.toContain("::1");

    for (const [level, color] of [
      [20, 36],
      [30, 32],
      [40, 33],
      [50, 31],
    ]) {
      const colored = formatTerminalLogRecord(
        { ...record, level },
        { colorize: true },
      );
      expect(colored).toContain(`\u001b[${color}m`);
    }
  });

  it("omits a source label from non-request application logs", () => {
    const line = formatTerminalLogRecord(
      {
        level: 30,
        time: "2026-12-15T00:00:00.000Z",
        msg: "Bootstrap completed successfully",
      },
      { colorize: false },
    );

    expect(line).toBe(
      "[2026-12-15 05:30:00] INFO  [APP] Bootstrap completed successfully",
    );
    expect(line).not.toContain("Unknown");
  });

  it("preserves full startup messages and safe diagnostic details", () => {
    const line = formatTerminalLogRecord(
      {
        level: 60,
        time: "2026-12-15T00:00:00.000Z",
        event: "server.startup.failed",
        port: 3000,
        code: "EADDRINUSE",
        msg: "API port is already in use",
      },
      { colorize: false },
    );

    expect(line).toBe(
      "[2026-12-15 05:30:00] FATAL [APP] API port is already in use (port=3000 code=EADDRINUSE)",
    );
  });

  it("keeps configured levels, JSON timestamps, redaction, and root log paths", () => {
    const options = getLoggerOptions("development", "debug");
    expect(options.level).toBe("debug");
    expect(options.timestamp).toBeDefined();
    expect(options.transport).toBeUndefined();
    expect(options.redact).toMatchObject({ censor: "[REDACTED]" });
    expect(resolveLogFilePath("logs/app.log", "C:\\project\\backend")).toBe(
      resolve("C:\\project\\backend", "logs", "app.log"),
    );
    expect(() =>
      resolveLogFilePath("../outside.log", "C:\\project\\backend"),
    ).toThrow(/root logs directory/);
  });

  it("detects Postman and Swagger metadata without guessing browser traffic", () => {
    expect(
      detectRequestSource(
        requestStub({ "user-agent": "PostmanRuntime/7.42.0" }),
      ),
    ).toBe("Postman");
    expect(
      detectRequestSource(
        requestStub({ referer: "http://localhost:3000/api-docs/" }),
      ),
    ).toBe("Swagger");
    expect(
      detectRequestSource(
        requestStub({ "user-agent": "Mozilla/5.0" }),
      ),
    ).toBe("Unknown");
    expect(
      detectRequestSource(
        requestStub({ referer: "http://localhost/api-docs-extra/" }),
      ),
    ).toBe("Unknown");
  });

  it("describes HTTP outcomes from the actual final status", () => {
    expect(describeHttpRequest("GET", "/api/categories", 200, false)).toBe(
      "Categories fetched",
    );
    expect(describeHttpRequest("POST", "/api/categories", 201, false)).toBe(
      "Category created",
    );
    expect(describeHttpRequest("PATCH", "/api/users/me", 200, false)).toBe(
      "Profile updated",
    );
    expect(describeHttpRequest("PUT", "/api/users/me", 200, false)).toBe(
      "Profile updated",
    );
    expect(describeHttpRequest("DELETE", "/api/categories/1", 204, false)).toBe(
      "Category deleted",
    );
    expect(describeHttpRequest("POST", "/api/auth/login", 200, false)).toBe(
      "Login successful",
    );
    expect(describeHttpRequest("POST", "/api/auth/login", 401, false)).toBe(
      "Login failed",
    );
    expect(describeHttpRequest("POST", "/api/auth/refresh", 401, false)).toBe(
      "Token refresh failed",
    );
    expect(describeHttpRequest("POST", "/api/auth/logout", 401, false)).toBe(
      "Logout failed",
    );
    expect(describeHttpRequest("POST", "/api/categories", 400, false)).toBe(
      "Validation failed",
    );
    expect(describeHttpRequest("GET", "/api/categories/1", 403, false)).toBe(
      "Access denied",
    );
    expect(describeHttpRequest("GET", "/api/categories/1", 404, false)).toBe(
      "Resource missing",
    );
    expect(describeHttpRequest("POST", "/api/orders", 500, false)).toBe(
      "Order failed",
    );
  });

  it("normalizes routes and identifies the mounted API boundary", () => {
    const routeRequest = requestStub(
      {},
      { baseUrl: "/api/users", routePath: "/:id" },
    );
    const fallbackRequest = requestStub(
      {},
      { path: "/api/auth/reset/clabcdefghijklmnopqrstuvw" },
    );

    expect(normalizeRequestRoute(routeRequest)).toBe("/api/users/:id");
    expect(normalizeRequestRoute(fallbackRequest)).toBe("/api/auth/reset/:id");
    expect(isApiRequestPath("/api")).toBe(true);
    expect(isApiRequestPath("/api/users/me?token=secret")).toBe(true);
    expect(isApiRequestPath("/API/categories")).toBe(true);
    expect(isApiRequestPath("/apiary")).toBe(false);
    expect(isApiRequestPath("/api-docs/swagger-ui.css")).toBe(false);
    expect(isApiRequestPath("/")).toBe(false);
  });

  it("redacts nested credentials, personal data, bodies, and sensitive error text", () => {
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
        requestBody: { address: "private address" },
      },
      "Sensitive fields",
    );
    testLogger.error(
      {
        err: new Error(
          "Database password=error-secret; Authorization: Bearer bearer-secret; email=error@example.test",
        ),
      },
      "Safe error",
    );
    testLogger.error(
      { err: new Error("Cannot connect to mysql://user:db-secret@db-host/store") },
      "Safe database connection error",
    );

    const output = capture.text();
    for (const secret of [
      "top-secret",
      "bootstrap-admin@example.test",
      "bootstrap-admin-secret",
      "refresh-secret",
      "private@example.test",
      "session-secret",
      "123456",
      "private address",
      "error-secret",
      "bearer-secret",
      "error@example.test",
      "mysql://user",
      "db-secret",
      "db-host",
    ]) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain("[REDACTED]");
    expect(output).toContain("stack");
  });

  it("excludes non-API requests while preserving application events and errors", async () => {
    const file = new LogCapture();
    const terminal = new LogCapture();
    const app = createTestApp(terminal, file);
    const excludedPaths = [
      "/",
      "/favicon.ico",
      "/favicon-32x32.png",
      "/swagger-ui.css",
      "/swagger-ui-bundle.js",
      "/swagger-ui-standalone-preset.js",
      "/swagger-ui-init.js",
      "/api-docs/swagger-ui.css",
      "/assets/logo.png",
      "/fonts/swagger.woff2",
      "/health",
    ];

    for (const path of excludedPaths) {
      await request(app).get(path);
    }
    const failed = await request(app).get("/outside-error");
    expect(failed.status).toBe(500);

    const records = file.records();
    expect(
      records.filter((record) => record.event === "http.request.completed"),
    ).toHaveLength(0);
    expect(
      records.filter((record) => record.event === "http.request.error"),
    ).toMatchObject([
      { req: { url: "/outside-error" }, res: { statusCode: 500 } },
    ]);
    expect(
      records.find((record) => record.event === "site.root.loaded"),
    ).toBeDefined();

    const fileText = file.text();
    const terminalText = terminal.text();
    for (const path of excludedPaths.filter((path) => path !== "/")) {
      expect(fileText).not.toContain(path);
      expect(terminalText).not.toContain(path);
    }
    expect(terminalText).not.toContain("[GET]");
    expect(terminalText).toContain("[APP] Non-API browser page");
    expect(terminalText).toContain("[APP] Unhandled request error");
  });

  it("logs GET, POST, PATCH, PUT, DELETE, and unknown API requests in both outputs", async () => {
    const file = new LogCapture();
    const terminal = new LogCapture();
    const app = createTestApp(terminal, file);
    const requests = [
      request(app).get("/api/logging-methods"),
      request(app).post("/api/logging-methods"),
      request(app).patch("/api/logging-methods"),
      request(app).put("/api/logging-methods"),
      request(app).delete("/api/logging-methods"),
    ];
    await Promise.all(requests);
    const unknown = await request(app).get("/api/unregistered-endpoint");
    expect(unknown.status).toBe(404);

    const completed = file
      .records()
      .filter((record) => record.event === "http.request.completed");
    expect(completed).toHaveLength(6);
    expect(completed.map((record) => (record.req as Record<string, unknown>).method))
      .toEqual(expect.arrayContaining(["GET", "POST", "PATCH", "PUT", "DELETE"]));
    expect(completed).toContainEqual(
      expect.objectContaining({
        source: "Unknown",
        req: expect.objectContaining({
          method: "GET",
          url: "/api/unregistered-endpoint",
        }),
        res: expect.objectContaining({ statusCode: 404 }),
      }),
    );

    const terminalLines = terminal.text().split("\n");
    expect(terminalLines).toHaveLength(6);
    for (const method of ["GET", "POST", "PATCH", "PUT", "DELETE"]) {
      expect(
        terminalLines.some((line) =>
          new RegExp(`\\[${method}\\]\\s+/api/logging-methods`).test(line),
        ),
      ).toBe(true);
    }
    expect(terminal.text()).toContain(
      "[Unknown] Resource missing",
    );
  });

  it("writes detailed JSONL and clean request summaries once per request", async () => {
    const file = new LogCapture();
    const terminal = new LogCapture();
    const app = createTestApp(terminal, file);

    const success = await request(app)
      .get("/api/users/me?token=query-secret")
      .set("X-Request-ID", "client-request-123")
      .set("User-Agent", "PostmanRuntime/7.42.0");
    const swagger = await request(app)
      .get("/api/admin/users?page=1&token=query-secret")
      .set("Referer", "http://localhost:3000/api-docs/");
    const fallback = await request(app).get(
      "/api/users/cabcdefghijklmnopqrstuvw?email=private@example.test",
    );
    const forbidden = await request(app).get("/api/client-error");
    const asset = await request(app)
      .get("/api-docs/swagger-ui.css")
      .set("Referer", "http://localhost:3000/api-docs/");
    const failed = await request(app)
      .get("/api/orders")
      .set("Referer", "http://localhost:3000/api-docs/");

    expect(success.status).toBe(200);
    expect(success.headers["x-request-id"]).toBe("client-request-123");
    expect(swagger.status).toBe(200);
    expect(fallback.status).toBe(200);
    expect(forbidden.status).toBe(403);
    expect(asset.status).toBe(200);
    expect(failed.status).toBe(500);
    expect(failed.body).toEqual({
      error: SERVER_ERROR_MESSAGES.INTERNAL_ERROR,
    });

    const terminalText = terminal.text();
    const terminalLines = terminalText.split("\n");
    expect(terminalLines).toHaveLength(5);
    expect(terminalLines[0]).toMatch(
      /^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\] INFO\s+\[GET\]\s+\/api\/users\/me\s+\[Postman\] Profile fetched$/,
    );
    expect(terminalText).toContain("[Swagger] Users fetched");
    expect(terminalText).toContain("/api/users/:id");
    expect(terminalText).toContain("WARN");
    expect(terminalText).toContain("[Unknown] Access denied");
    expect(terminalText).toContain("ERROR");
    expect(terminalText).toContain("[Swagger] Order failed");
    expect(terminalText).not.toContain("swagger-ui.css");
    expect(terminalText).not.toContain("User profile fetched successfully");
    expect(terminalText).not.toContain("client-request-123");
    expect(terminalText).not.toContain("query-secret");
    expect(terminalText).not.toContain("private@example.test");
    expect(terminalText).not.toContain("remoteAddress");

    const records = file.records();
    const completed = records.filter(
      (record) => record.event === "http.request.completed",
    );
    expect(completed).toHaveLength(5);
    const postmanRequest = completed.find(
      (record) => record.requestId === "client-request-123",
    );
    expect(postmanRequest).toMatchObject({
      source: "Postman",
      req: { method: "GET", url: "/api/users/me" },
      res: { statusCode: 200 },
      responseTime: expect.any(Number),
    });
    expect(
      completed.find((record) => record.source === "Swagger"),
    ).toBeDefined();
    expect(file.text()).not.toContain("/api-docs/swagger-ui.css");
    expect(
      records.filter((record) => record.event === "users.profile.fetched"),
    ).toHaveLength(1);
    const errorRecord = records.find(
      (record) => record.event === "http.request.error",
    );
    expect(errorRecord).toMatchObject({
      source: "Swagger",
      req: { method: "GET", url: "/api/orders" },
      res: { statusCode: 500 },
      err: {
        message: expect.stringContaining("[REDACTED]"),
        stack: expect.any(String),
      },
    });
    expect(file.text().split("\n").every((line) => {
      JSON.parse(line);
      return true;
    })).toBe(true);
    expect(file.text()).not.toContain("query-secret");
    expect(file.text()).not.toContain("private@example.test");
  });
});
