import { randomUUID } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import type { Logger } from "pino";
import pinoHttp from "pino-http";
import { APP_CONSTANTS } from "../constants";
import { requestContext } from "../types/common";
import {
  describeHttpRequest,
  logger,
} from "../../config/logger";

const requestIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const sensitivePathNames = new Set([
  "access_token",
  "accesstoken",
  "address",
  "authorization",
  "email",
  "key",
  "otp",
  "password",
  "phone",
  "refresh_token",
  "refreshtoken",
  "secret",
  "token",
]);

export type RequestSource = "Postman" | "Swagger" | "Unknown";

export function isApiRequestPath(path: string): boolean {
  const pathname = path.split("?", 1)[0].toLowerCase();
  return pathname === "/api" || pathname.startsWith("/api/");
}

function getIncomingRequestId(req: Request): string | undefined {
  const value = req.get("x-request-id");
  return value && requestIdPattern.test(value) ? value : undefined;
}

function normalizeRoutePattern(route: string): string {
  const normalized = route.replace(/\/+/g, "/");
  const segments = normalized.split("/");

  return segments
    .map((segment) => {
      if (!segment.startsWith(":")) return segment;
      const name = segment
        .slice(1)
        .replace(/[?*+].*$/, "")
        .toLowerCase();
      return sensitivePathNames.has(name) ? ":param" : `:${name}`;
    })
    .join("/");
}

function normalizeFallbackPath(path: string): string {
  const segments = path.split("/");
  return segments
    .map((segment, index) => {
      const previous = segments[index - 1]?.toLowerCase();
      if (previous && sensitivePathNames.has(previous)) return ":param";
      if (
        segment.includes("@") ||
        /^[0-9]+$/.test(segment) ||
        /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(segment) ||
        /^c[a-z0-9]{19,}$/i.test(segment) ||
        /^[A-Za-z0-9._~-]{32,}$/.test(segment)
      ) {
        return ":id";
      }
      return segment;
    })
    .join("/");
}

export function normalizeRequestRoute(req: Request): string {
  const routePath = req.route?.path;
  const rawOriginalPath = (req.originalUrl ?? req.path ?? "/").split("?", 1)[0];
  const path =
    typeof routePath === "string"
      ? req.baseUrl
        ? `${req.baseUrl}/${routePath}`
        : normalizeFallbackPath(rawOriginalPath)
      : rawOriginalPath;
  const normalizedPath = path.replace(/\/+/g, "/");
  const safePath =
    typeof routePath === "string" && req.baseUrl
      ? normalizeRoutePattern(normalizedPath)
      : normalizeFallbackPath(normalizedPath);
  return safePath.length > 1 ? safePath.replace(/\/+$/, "") : "/";
}

export function detectRequestSource(req: Request): RequestSource {
  const userAgent = req.get("user-agent") ?? "";
  if (/PostmanRuntime/i.test(userAgent)) return "Postman";

  const referer = req.get("referer");
  if (referer) {
    try {
      const refererPath = new URL(referer, "http://localhost").pathname;
      const swaggerPath = APP_CONSTANTS.SWAGGER_UI_PATH;
      if (
        refererPath === swaggerPath ||
        refererPath.startsWith(`${swaggerPath}/`)
      ) {
        return "Swagger";
      }
    } catch {
      return "Unknown";
    }
  }
  return "Unknown";
}

function requestLogLevel(statusCode: number, aborted: boolean) {
  if (aborted) return "warn";
  if (statusCode >= 500) return "error";
  if (statusCode >= 400) return "warn";
  return "info";
}

function writeRequestLog(
  loggerInstance: Logger,
  req: Request,
  res: Response,
  responseTime: number,
  aborted: boolean,
): void {
  const route = normalizeRequestRoute(req);
  const event = aborted ? "http.request.aborted" : "http.request.completed";
  const fields = {
    event,
    source: detectRequestSource(req),
    req: {
      method: req.method,
      url: route,
      remoteAddress: req.socket.remoteAddress,
    },
    res: { statusCode: res.statusCode },
    responseTime,
    ...(req.user ? { userId: req.user.id } : {}),
  };
  const message = describeHttpRequest(
    req.method,
    route,
    res.statusCode,
    aborted,
  );

  loggerInstance[requestLogLevel(res.statusCode, aborted)](fields, message);
}

export function createRequestLogger(
  loggerInstance: Logger = logger,
): RequestHandler {
  const httpLogger = pinoHttp<Request, Response>({
    logger: loggerInstance,
    autoLogging: false,
    quietReqLogger: true,
    quietResLogger: true,
    genReqId: (req, res) => {
      const requestId = req.requestId ?? randomUUID();
      req.requestId = requestId;
      res.setHeader("X-Request-ID", requestId);
      return requestId;
    },
    customAttributeKeys: {
      reqId: "requestId",
      responseTime: "responseTime",
    },
    wrapSerializers: false,
    serializers: {
      req: (req) => ({
        method: req.method,
        url: normalizeRequestRoute(req),
        remoteAddress: req.socket.remoteAddress,
      }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  });

  return (req, res, next) => {
    const requestId = getIncomingRequestId(req) ?? randomUUID();
    req.requestId = requestId;
    res.setHeader("X-Request-ID", requestId);

    if (!isApiRequestPath(req.path)) {
      next();
      return;
    }

    const startedAt = process.hrtime.bigint();
    requestContext.run({ requestId }, () =>
      httpLogger(req, res, () => {
        let logged = false;
        const logCompletion = (aborted: boolean) => {
          if (logged) return;
          logged = true;
          const responseTime =
            Number(process.hrtime.bigint() - startedAt) / 1_000_000;
          writeRequestLog(loggerInstance, req, res, responseTime, aborted);
        };

        res.once("finish", () => logCompletion(false));
        res.once("close", () => {
          if (!res.writableFinished) logCompletion(true);
        });
        next();
      }),
    );
  };
}

export const requestLogger = createRequestLogger();
