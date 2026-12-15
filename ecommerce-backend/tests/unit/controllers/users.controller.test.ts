import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { UserController } from "../../../src/modules/users/users.controller";
import { UserService } from "../../../src/modules/users/users.service";

describe("UserController", () => {
  it("does not send a success response when address deletion fails", async () => {
    const failure = new Error("Database unavailable");
    const users = {
      deleteAddress: vi.fn().mockRejectedValue(failure),
    } as unknown as UserService;
    const controller = new UserController(users);
    const req = {
      user: { id: "owner-id" },
      params: { addressId: "address-id" },
    } as unknown as Request;
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    const res = { status, json } as unknown as Response;
    const next = vi.fn() as unknown as NextFunction;

    await controller.deleteAddress(req, res, next);

    expect(users.deleteAddress).toHaveBeenCalledWith("owner-id", "address-id");
    expect(next).toHaveBeenCalledWith(failure);
    expect(status).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });
});
