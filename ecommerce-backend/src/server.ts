import "dotenv/config";
import { createApp } from "./app";

const port = Number(process.env.PORT);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be set to a valid port number");
}

const server = createApp().listen(port, () => {
  console.log(`Ecommerce API listening on http://localhost:${port}`);
});

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use.`);
  } else {
    console.error("API server failed to start", error);
  }

  process.exitCode = 1;
});
