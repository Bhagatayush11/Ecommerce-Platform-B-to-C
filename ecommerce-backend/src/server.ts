import { env } from "./config/env";
import { createApp } from "./app";
import { logger } from "./config/logger";
import { prisma } from "./config/prisma";
import { connectRedis, disconnectRedis } from "./config/redis";
import {
  closeElasticsearchClient,
  verifyElasticsearchConnection,
} from "./config/elasticsearch";
import { APP_CONSTANTS } from "./common/constants";

const port = env.PORT;
const environment = env.NODE_ENV;

void connectRedis();
void verifyElasticsearchConnection();

if (
  !Number.isInteger(port) ||
  port < APP_CONSTANTS.MIN_PORT ||
  port > APP_CONSTANTS.MAX_PORT
) {
  logger.fatal(
    { event: "server.startup.failed" },
    "PORT must be set to a valid port number",
  );
  throw new Error("PORT must be set to a valid port number");
}

const server = createApp().listen(port, () => {
  logger.info(
    { event: "server.listening", port, environment },
    "Ecommerce API listening",
  );
});

server.on("error", (error: NodeJS.ErrnoException) => {
  logger.fatal(
    { event: "server.startup.failed", port, code: error.code, err: error },
    error.code === "EADDRINUSE"
      ? "API port is already in use"
      : "API server failed to start",
  );
  process.exitCode = 1;
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  logger.info(
    { event: "server.shutdown.started", signal },
    "Server shutdown started",
  );

  server.close((error) => {
    if (error) {
      logger.error(
        { event: "server.shutdown.failed", signal, err: error },
        "HTTP server shutdown failed",
      );
      process.exitCode = 1;
    }

    void Promise.all([
      prisma.$disconnect(),
      disconnectRedis(),
      closeElasticsearchClient(),
    ])
      .then(() => {
        logger.info(
          { event: "server.shutdown.completed", signal },
          "Server shutdown completed",
        );
      })
      .catch((disconnectError: unknown) => {
        logger.error(
          { event: "server.shutdown.disconnect_failed", err: disconnectError },
          "Infrastructure disconnect failed during shutdown",
        );
        process.exitCode = 1;
      });
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("uncaughtException", (error) => {
  logger.fatal(
    { event: "process.uncaught_exception", err: error },
    "Uncaught exception",
  );
  process.exitCode = 1;
  shutdown("uncaughtException");
});
process.on("unhandledRejection", (reason: unknown) => {
  logger.fatal(
    { event: "process.unhandled_rejection", err: reason },
    "Unhandled promise rejection",
  );
  process.exitCode = 1;
  shutdown("unhandledRejection");
});
