import { config } from "dotenv";

config({ path: ".env" });

process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET =
  "vitest-only-access-secret-that-is-never-used-outside-tests";
process.env.JWT_ACCESS_TTL_SECONDS ??= "900";
process.env.REFRESH_TOKEN_TTL_DAYS ??= "30";
