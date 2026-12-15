import { NextFunction, Request, Response } from "express";
import {
  CATEGORY_SUCCESS_MESSAGES,
  HTTP_STATUS,
  PERMISSIONS,
  ROLES,
} from "../../common/constants";
import { CategoryService } from "./categories.service";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
  ListCategoriesInput,
  CategoryParams,
  CategorySlugParams,
} from "./categories.validation";

type AuthenticatedRequest = Request;

export class CategoryController {
  constructor(private readonly categories: CategoryService) {}

  private canManage(req: AuthenticatedRequest): boolean {
    return Boolean(
      req.user?.roles.includes(ROLES.ADMIN) &&
      req.user?.permissions.includes(PERMISSIONS.CATEGORIES_MANAGE),
    );
  }

  private getAdminUserId(req: AuthenticatedRequest): string | undefined {
    return req.user?.id;
  }

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const category = await this.categories.create(
        req.body as CreateCategoryInput,
        this.getAdminUserId(req),
      );
      res.status(HTTP_STATUS.CREATED).json(category);
    } catch (error) {
      next(error);
    }
  };

  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const includeInactive = this.canManage(req);
      res.json(
        await this.categories.list(
          req.query as unknown as ListCategoriesInput,
          includeInactive,
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as unknown as CategoryParams;
      res.json(
        await this.categories.getById(id, this.canManage(req)),
      );
    } catch (error) {
      next(error);
    }
  };

  getBySlug = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { slug } = req.params as unknown as CategorySlugParams;
      res.json(
        await this.categories.getBySlug(slug, this.canManage(req)),
      );
    } catch (error) {
      next(error);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as unknown as CategoryParams;
      res.json(
        await this.categories.update(
          id,
          req.body as UpdateCategoryInput,
          this.getAdminUserId(req),
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as unknown as CategoryParams;
      await this.categories.delete(id, this.getAdminUserId(req));
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: CATEGORY_SUCCESS_MESSAGES.DELETED,
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };
}