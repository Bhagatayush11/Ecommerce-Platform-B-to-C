import { NextFunction, Request, Response } from "express";
import {
  HTTP_STATUS,
  PERMISSIONS,
  PRODUCT_SUCCESS_MESSAGES,
  ROLES,
} from "../../common/constants";
import { ProductService } from "./products.service";
import type {
  CreateProductInput,
  FeaturedProductsInput,
  ListProductsInput,
  ProductParams,
  ProductSlugParams,
  UpdateProductInput,
} from "./products.validation";

type AuthenticatedRequest = Request;

export class ProductController {
  constructor(private readonly products: ProductService) {}

  private canViewAllStatuses(req: AuthenticatedRequest): boolean {
    return Boolean(
      req.user?.roles.includes(ROLES.ADMIN) &&
      req.user?.permissions.includes(PERMISSIONS.PRODUCTS_READ),
    );
  }

  private getAdminUserId(req: AuthenticatedRequest): string | undefined {
    return req.user?.id;
  }

  create = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const product = await this.products.create(
        req.body as CreateProductInput,
        this.getAdminUserId(req),
      );
      res.status(HTTP_STATUS.CREATED).json(product);
    } catch (error) {
      next(error);
    }
  };

  list = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      res.json(
        await this.products.list(
          req.query as unknown as ListProductsInput,
          this.canViewAllStatuses(req),
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  featured = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      res.json(
        await this.products.getFeatured(
          req.query as unknown as FeaturedProductsInput,
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  getById = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { id } = req.params as unknown as ProductParams;
      res.json(
        await this.products.getById(
          id,
          this.canViewAllStatuses(req),
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  getBySlug = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { slug } = req.params as unknown as ProductSlugParams;
      res.json(
        await this.products.getBySlug(
          slug,
          this.canViewAllStatuses(req),
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  update = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { id } = req.params as unknown as ProductParams;
      res.json(
        await this.products.update(
          id,
          req.body as UpdateProductInput,
          this.getAdminUserId(req),
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  delete = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { id } = req.params as unknown as ProductParams;
      await this.products.delete(id, this.getAdminUserId(req));
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: PRODUCT_SUCCESS_MESSAGES.ARCHIVED,
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };
}