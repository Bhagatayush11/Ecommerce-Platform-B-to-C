import { NextFunction, Request, Response } from "express";
import {
  HTTP_STATUS,
  PERMISSIONS,
  PRODUCT_IMAGE_SUCCESS_MESSAGES,
  ROLES,
} from "../../common/constants";
import { ProductImageService } from "./product-images.service";
import type {
  ProductImagePairParams,
  ProductImageParams,
  ProductImageProductParams,
  ReorderProductImagesInput,
  UpdateProductImageInput,
  UploadProductImagesMetadata,
} from "./product-images.validation";

type AuthenticatedRequest = Request;

export class ProductImageController {
  constructor(private readonly images: ProductImageService) {}

  private canViewAllStatuses(req: AuthenticatedRequest): boolean {
    return Boolean(
      req.user?.roles.includes(ROLES.ADMIN) &&
        req.user?.permissions.includes(PERMISSIONS.PRODUCTS_READ),
    );
  }

  private getAdminUserId(req: AuthenticatedRequest): string | undefined {
    return req.user?.id;
  }

  upload = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { productId } = req.params as unknown as ProductImageProductParams;
      const metadata = req.body as UploadProductImagesMetadata;
      const files = Array.isArray(req.files) ? req.files : [];
      const uploaded = await this.images.upload(
        productId,
        files.map(({ buffer, mimetype, size }) => ({
          buffer,
          mimetype,
          size,
        })),
        metadata.altTexts,
        this.getAdminUserId(req),
      );
      res.status(HTTP_STATUS.CREATED).json(uploaded);
    } catch (error) {
      next(error);
    }
  };

  listByProduct = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { productId } = req.params as unknown as ProductImageProductParams;
      res.json(
        await this.images.listByProduct(
          productId,
          this.canViewAllStatuses(req),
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
      const { imageId } = req.params as unknown as ProductImageParams;
      res.json(
        await this.images.getById(
          imageId,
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
      const { imageId } = req.params as unknown as ProductImageParams;
      res.json(
        await this.images.update(
          imageId,
          req.body as UpdateProductImageInput,
          this.getAdminUserId(req),
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  setPrimary = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { productId, imageId } =
        req.params as unknown as ProductImagePairParams;
      res.json(
        await this.images.setPrimary(
          productId,
          imageId,
          this.getAdminUserId(req),
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  reorder = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { productId } = req.params as unknown as ProductImageProductParams;
      const { imageIds } = req.body as ReorderProductImagesInput;
      res.json(
        await this.images.reorder(
          productId,
          imageIds,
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
      const { imageId } = req.params as unknown as ProductImageParams;
      await this.images.delete(imageId, this.getAdminUserId(req));
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: PRODUCT_IMAGE_SUCCESS_MESSAGES.DELETED,
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };
}