import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { HTTP_STATUS, SERVER_ERROR_MESSAGES } from "../../src/common/constants";
import { AppError } from "../../src/common/errors/app-error";
import { errorHandler } from "../../src/common/middleware/error-handler";

describe("API error handler", () => {
  it("does not expose internal messages from server errors", async () => {
    const app = express();
    app.get("/failure", (_req, _res, next) => {
      next(new AppError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "Database credentials leaked"));
    });
    app.use(errorHandler);

    const response = await request(app).get("/failure");

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
    expect(response.body).toEqual({
      error: SERVER_ERROR_MESSAGES.INTERNAL_ERROR,
    });
  });
});
