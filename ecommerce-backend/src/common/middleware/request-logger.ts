import { randomUUID } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import type { Logger } from "pino";
import pinoHttp from "pino-http";
import { requestContext } from "../types/common";
import { logger } from "../../config/logger";

const requestIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function getIncomingRequestId(req: Request): string | undefined {
  const value = req.get("x-request-id");
  return value && requestIdPattern.test(value) ? value : undefined;
}

export function createRequestLogger(
  loggerInstance: Logger = logger,
): RequestHandler {
  const httpLogger = pinoHttp<Request, Response>({
    logger: loggerInstance,
    genReqId: (req, res) => {
      const requestId = req.requestId ?? randomUUID();
      req.requestId = requestId;
      res.setHeader("X-Request-ID", requestId);
      return requestId;
    },
    customProps: (req) => (req.user ? { userId: req.user.id } : {}),
    customLogLevel: (_req, res) => {
      if (res.statusCode >= 500) {
        return "error";
      }
      if (res.statusCode >= 400) {
        return "warn";
      }
      return "info";
    },
    customAttributeKeys: {
      reqId: "requestId",
      responseTime: "responseTime",
    },
    wrapSerializers: false,
    serializers: {
      req: (req) => ({
        method: req.method,
        url: req.path,
        remoteAddress: req.socket.remoteAddress,
      }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
    customSuccessMessage: () => "Request completed",
    customErrorMessage: () => "Request failed",
  });

  return (req, res, next) => {
    const requestId = getIncomingRequestId(req) ?? randomUUID();
    req.requestId = requestId;
    res.setHeader("X-Request-ID", requestId);
    requestContext.run({ requestId }, () => httpLogger(req, res, next));
  };
}

export const requestLogger = createRequestLogger();