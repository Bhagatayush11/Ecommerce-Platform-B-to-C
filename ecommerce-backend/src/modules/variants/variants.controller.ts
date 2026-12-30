import { Request, Response } from "express";
import {
  HTTP_STATUS,
  PRODUCT_VARIANT_SUCCESS_MESSAGES,
} from "../../common/constants";
import { VariantService } from "./variants.service";
import type {
  CreateAttributeInput,
  CreateAttributeValueInput,
  CreateVariantsInput,
  GenerateCombinationsInput,
  ListAttributesQueryInput,
  UpdateAttributeInput,
  UpdateAttributeValueInput,
  UpdateVariantInput,
  UpdateVariantStatusInput,
} from "./variants.validation";

export class VariantController {
  constructor(private readonly service: VariantService) {}

  createAttribute = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.createAttribute(
      req.body as CreateAttributeInput,
      req.user?.id,
    );
    res.status(HTTP_STATUS.CREATED).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_CREATED,
      data,
    });
  };

  listAttributes = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listAttributes(
      req.query as ListAttributesQueryInput,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_LIST_RETRIEVED,
      data,
    });
  };

  getAttributeById = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getAttributeById(req.params.id as string);
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_RETRIEVED,
      data,
    });
  };

  updateAttribute = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.updateAttribute(
      req.params.id as string,
      req.body as UpdateAttributeInput,
      req.user?.id,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_UPDATED,
      data,
    });
  };

  deleteAttribute = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.deleteAttribute(
      req.params.id as string,
      req.user?.id,
    );
    res.status(HTTP_STATUS.OK).json({
      message: result.deactivated
        ? PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_DEACTIVATED
        : PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_DELETED,
      data: result,
    });
  };

  addAttributeValue = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.addAttributeValue(
      req.params.id as string,
      req.body as CreateAttributeValueInput,
      req.user?.id,
    );
    res.status(HTTP_STATUS.CREATED).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_VALUE_CREATED,
      data,
    });
  };

  updateAttributeValue = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.updateAttributeValue(
      req.params.id as string,
      req.params.valueId as string,
      req.body as UpdateAttributeValueInput,
      req.user?.id,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_VALUE_UPDATED,
      data,
    });
  };

  deleteAttributeValue = async (req: Request, res: Response): Promise<void> => {
    await this.service.deleteAttributeValue(
      req.params.id as string,
      req.params.valueId as string,
      req.user?.id,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.ATTRIBUTE_VALUE_DELETED,
    });
  };

  generateCombinations = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.generateCombinations(
      req.params.productId as string,
      req.body as GenerateCombinationsInput,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.COMBINATIONS_GENERATED,
      data,
    });
  };

  createVariants = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.createVariants(
      req.params.productId as string,
      req.body as CreateVariantsInput,
      req.user?.id,
    );
    res.status(HTTP_STATUS.CREATED).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.VARIANTS_CREATED,
      data,
    });
  };

  listAdminProductVariants = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const data = await this.service.getProductVariants(
      req.params.productId as string,
      true,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.VARIANT_LIST_RETRIEVED,
      data,
    });
  };

  listPublicProductVariants = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const includeInactive =
      req.user?.roles?.includes("ADMIN") === true;
    const data = await this.service.getProductVariants(
      req.params.productId as string,
      includeInactive,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.VARIANT_LIST_RETRIEVED,
      data,
    });
  };

  updateVariant = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.updateVariant(
      req.params.variantId as string,
      req.body as UpdateVariantInput,
      req.user?.id,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.VARIANT_UPDATED,
      data,
    });
  };

  updateVariantStatus = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.updateVariantStatus(
      req.params.variantId as string,
      req.body as UpdateVariantStatusInput,
      req.user?.id,
    );
    res.status(HTTP_STATUS.OK).json({
      message: PRODUCT_VARIANT_SUCCESS_MESSAGES.VARIANT_STATUS_UPDATED,
      data,
    });
  };

  deleteVariant = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.deleteVariant(
      req.params.variantId as string,
      req.user?.id,
    );
    res.status(HTTP_STATUS.OK).json({
      message: result.archived
        ? PRODUCT_VARIANT_SUCCESS_MESSAGES.VARIANT_ARCHIVED
        : PRODUCT_VARIANT_SUCCESS_MESSAGES.VARIANT_DELETED,
      data: result,
    });
  };
}
