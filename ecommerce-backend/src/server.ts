import "dotenv/config";
import { createApp } from "./app";
import { prisma } from "./config/prisma";

const portValue = process.env.PORT ?? "3000";
const port = Number(portValue);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const server = createApp().listen(port, () => {
  console.log(`Ecommerce API listening on http://localhost:${port}`);
});

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${port} is already in use. Stop that process or configure a different PORT.`,
    );
  } else {
    console.error("API server failed to start", error);
  }

  process.exitCode = 1;
  void prisma.$disconnect().catch((disconnectError: unknown) => {
    console.error("Failed to disconnect Prisma after startup error", disconnectError);
    process.exitCode = 1;
  });
});

function shutdown(signal: string) {
  console.log(`${signal} received; closing API server`);
  server.close((error) => {
    if (error) {
      console.error("Failed to close API server cleanly", error);
      process.exitCode = 1;
    }

    void prisma
      .$disconnect()
      .then(() => {
        if (error) process.exitCode = 1;
      })
      .catch((disconnectError: unknown) => {
        console.error("Failed to disconnect Prisma", disconnectError);
        process.exitCode = 1;
      });
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));