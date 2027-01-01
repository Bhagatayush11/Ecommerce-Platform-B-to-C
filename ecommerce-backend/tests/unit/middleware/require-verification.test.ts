import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { createRequireVerificationMiddleware } from "../../../src/common/middleware/require-verification";
import { VERIFICATION_ERROR_MESSAGES } from "../../../src/common/constants";

function createReq(userId?: string): Request {
  return { user: userId ? { id: userId } : undefined } as unknown as Request;
}

describe("requireVerification middleware", () => {
  it("allows request when policy is NONE", async () => {
    const next = vi.fn();
    const middleware = createRequireVerificationMiddleware("NONE", vi.fn());
    await middleware(createReq("user-1"), {} as Response, next);
    expect(next).toHaveBeenCalledWith();
  });

  it("blocks unverified email when policy is EMAIL", async () => {
    const next = vi.fn();
    const middleware = createRequireVerificationMiddleware("EMAIL", async () => ({
      emailVerified: false,
      phoneVerified: true,
    }));
    await middleware(createReq("user-1"), {} as Response, next);
    expect(next.mock.calls[0]?.[0]?.message).toBe(
      VERIFICATION_ERROR_MESSAGES.EMAIL_VERIFICATION_REQUIRED,
    );
  });

  it("blocks unverified phone when policy is PHONE", async () => {
    const next = vi.fn();
    const middleware = createRequireVerificationMiddleware("PHONE", async () => ({
      emailVerified: true,
      phoneVerified: false,
    }));
    await middleware(createReq("user-1"), {} as Response, next);
    expect(next.mock.calls[0]?.[0]?.message).toBe(
      VERIFICATION_ERROR_MESSAGES.PHONE_VERIFICATION_REQUIRED,
    );
  });

  it("requires both when policy is BOTH", async () => {
    const next = vi.fn();
    const middleware = createRequireVerificationMiddleware("BOTH", async () => ({
      emailVerified: true,
      phoneVerified: false,
    }));
    await middleware(createReq("user-1"), {} as Response, next);
    expect(next.mock.calls[0]?.[0]?.message).toBe(
      VERIFICATION_ERROR_MESSAGES.EMAIL_AND_PHONE_VERIFICATION_REQUIRED,
    );

    const nextAllowed = vi.fn();
    const middlewareAllowed = createRequireVerificationMiddleware(
      "BOTH",
      async () => ({ emailVerified: true, phoneVerified: true }),
    );
    await middlewareAllowed(createReq("user-1"), {} as Response, nextAllowed);
    expect(nextAllowed).toHaveBeenCalledWith();
  });
});
