import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { AuthService } from "../../../src/modules/auth/auth.service";
import { AuthController } from "../../../src/modules/auth/auth.controller";
import { AuthSessionDTO } from "../../../src/modules/auth/auth.dto";
import { createUserFixture } from "../../setup/factories";

const session: AuthSessionDTO = {
  user: createUserFixture(),
  accessToken: "access-jwt",
  refreshToken: "opaque-refresh-token",
  tokenType: "Bearer",
  expiresIn: 900,
};

function makeResponse() {
  const cookie = vi.fn().mockReturnThis();
  const clearCookie = vi.fn().mockReturnThis();
  const status = vi.fn().mockReturnThis();
  const setHeader = vi.fn().mockReturnThis();
  const json = vi.fn();
  const send = vi.fn();
  const res = {
    cookie,
    clearCookie,
    status,
    setHeader,
    json,
    send,
  } as unknown as Response;

  return { res, cookie, clearCookie, status, setHeader, json, send };
}

function makeRequest(body: unknown, cookie?: string) {
  return {
    body,
    headers: cookie ? { cookie } : {},
    get: vi.fn().mockReturnValue("vitest"),
    ip: "127.0.0.1",
  } as unknown as Request;
}

describe("AuthController", () => {
  it("sets the refresh token as an HttpOnly cookie without returning it in JSON", async () => {
    const auth = {
      login: vi.fn().mockResolvedValue(session),
    } as unknown as AuthService;
    const controller = new AuthController(auth);
    const req = makeRequest({
      email: "user@example.test",
      password: "password",
    });
    const { res, cookie, status, json } = makeResponse();
    const next = vi.fn() as unknown as NextFunction;

    await controller.login(req, res, next);

    expect(cookie).toHaveBeenCalledWith(
      "ecommerce_refresh_token",
      "opaque-refresh-token",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth",
      }),
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ accessToken: "access-jwt" }),
    );
    expect(json.mock.calls[0][0]).not.toHaveProperty("refreshToken");
    expect(next).not.toHaveBeenCalled();
  });

  it("refreshes using the HttpOnly cookie and rotates it", async () => {
    const auth = {
      refresh: vi.fn().mockResolvedValue(session),
    } as unknown as AuthService;
    const controller = new AuthController(auth);
    const req = makeRequest(
      {},
      "other=value; ecommerce_refresh_token=old-refresh-token",
    );
    const { res, cookie, status } = makeResponse();
    const next = vi.fn() as unknown as NextFunction;

    await controller.refresh(req, res, next);

    expect(auth.refresh).toHaveBeenCalledWith(
      "old-refresh-token",
      expect.objectContaining({ userAgent: "vitest" }),
    );
    expect(cookie).toHaveBeenCalledWith(
      "ecommerce_refresh_token",
      "opaque-refresh-token",
      expect.objectContaining({ httpOnly: true }),
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });

  it("revokes the cookie token and clears the cookie on logout", async () => {
    const auth = {
      logout: vi.fn().mockResolvedValue(undefined),
    } as unknown as AuthService;
    const controller = new AuthController(auth);
    const req = makeRequest({}, "ecommerce_refresh_token=refresh-to-revoke");
    const { res, clearCookie, status, send } = makeResponse();
    const next = vi.fn() as unknown as NextFunction;

    await controller.logout(req, res, next);

    expect(auth.logout).toHaveBeenCalledWith("refresh-to-revoke");
    expect(clearCookie).toHaveBeenCalledWith(
      "ecommerce_refresh_token",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth",
      }),
    );
    expect(status).toHaveBeenCalledWith(204);
    expect(send).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();
  });
});
