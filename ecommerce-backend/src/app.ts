import express from "express";
import { PrismaClient } from "../generated/prisma";
import { prisma } from "./config/prisma";
import { errorHandler } from "./common/middleware/error-handler";
import { notFound } from "./common/middleware/not-found";
import { requestLogger } from "./common/middleware/request-logger";
import { setupSwagger } from "./config/swagger";
import { createApiRouter } from "./routes";
import { HTTP_STATUS } from "./common/constants";

export function createApp(database: PrismaClient = prisma) {
  const app = express();

  app.disable("x-powered-by");
  app.use(requestLogger);
  app.use(
    express.json({
      limit: "1mb",
      type: ["application/json", "application/*+json"],
      verify: (req, _res, buf) => {
        // Preserve exact raw request bytes for webhook HMAC/signature verification.
        if (buf && buf.length > 0) {
          (req as express.Request).rawBody = Buffer.from(buf);
        }
      },
    }),
  );

  app.get("/", (_req, res) => {
    res.status(HTTP_STATUS.OK).send("Server running");
  });
  app.get("/health", (_req, res) => {
    res.status(HTTP_STATUS.OK).json({ status: "ok" });
  });
  setupSwagger(app);
  app.use("/api", createApiRouter(database));
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
