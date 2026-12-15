import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { CATEGORY_SUCCESS_MESSAGES } from "../../../src/common/constants";
import { CategoryController } from "../../../src/modules/categories/categories.controller";
import { CategoryService } from "../../../src/modules/categories/categories.service";

describe("CategoryController", () => {
  it("returns a JSON confirmation after category deletion succeeds", async () => {
    const categories = {
      delete: vi.fn().mockResolvedValue(undefined),
    } as unknown as CategoryService;
    const controller = new CategoryController(categories);
    const req = {
      user: { id: "admin-id" },
      params: { id: 12 },
    } as unknown as Request;
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    const res = { status, json } as unknown as Response;
    const next = vi.fn() as unknown as NextFunction;

    await controller.delete(req, res, next);

    expect(categories.delete).toHaveBeenCalledWith(12, "admin-id");
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({
      success: true,
      message: CATEGORY_SUCCESS_MESSAGES.DELETED,
      data: null,
    });
    expect(next).not.toHaveBeenCalled();
  });
});
