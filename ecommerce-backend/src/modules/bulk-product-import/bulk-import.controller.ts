import { NextFunction, Request, Response } from "express";
import {
  BULK_IMPORT_ERROR_MESSAGES,
  BULK_IMPORT_SUCCESS_MESSAGES,
  HTTP_STATUS,
} from "../../common/constants";
import { badRequest } from "../../common/errors/http-errors";
import { BulkImportService } from "./bulk-import.service";
import type {
  ConfirmImportInput,
  HistoryQueryInput,
  PreviewQueryInput,
  ValidateImportInput,
} from "./bulk-import.validation";

export class BulkImportController {
  constructor(private readonly service: BulkImportService) {}

  upload = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const file = req.file;
      if (!file) {
        throw badRequest(BULK_IMPORT_ERROR_MESSAGES.FILE_REQUIRED);
      }
      const sheetName =
        typeof req.body?.sheetName === "string" ? req.body.sheetName.trim() : undefined;
      const recordElement =
        typeof req.body?.recordElement === "string"
          ? req.body.recordElement.trim()
          : undefined;

      const job = await this.service.uploadFile(file, req.user!.id, {
        sheetName: sheetName || undefined,
        recordElement: recordElement || undefined,
      });

      res.status(HTTP_STATUS.CREATED).json({
        message: BULK_IMPORT_SUCCESS_MESSAGES.UPLOADED,
        data: job,
      });
    } catch (error) {
      next(error);
    }
  };

  getJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const job = await this.service.getJob(String(req.params.jobId));
      res.status(HTTP_STATUS.OK).json({
        message: BULK_IMPORT_SUCCESS_MESSAGES.JOB_RETRIEVED,
        data: job,
      });
    } catch (error) {
      next(error);
    }
  };

  getPreview = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = req.query as unknown as PreviewQueryInput;
      const result = await this.service.getPreview(
        String(req.params.jobId),
        query,
      );
      res.status(HTTP_STATUS.OK).json({
        message: BULK_IMPORT_SUCCESS_MESSAGES.PREVIEW_RETRIEVED,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  };

  validate = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const job = await this.service.validateJob(
        String(req.params.jobId),
        req.body as ValidateImportInput,
        req.user!.id,
      );
      res.status(HTTP_STATUS.OK).json({
        message: BULK_IMPORT_SUCCESS_MESSAGES.VALIDATED,
        data: job,
      });
    } catch (error) {
      next(error);
    }
  };

  confirm = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const headerKey = req.get("Idempotency-Key")?.trim();
      const body = req.body as ConfirmImportInput;
      const job = await this.service.confirmImport(
        String(req.params.jobId),
        {
          ...body,
          idempotencyKey: body.idempotencyKey ?? (headerKey || undefined),
        },
        req.user!.id,
      );
      res.status(HTTP_STATUS.ACCEPTED).json({
        message: BULK_IMPORT_SUCCESS_MESSAGES.CONFIRMED,
        data: job,
      });
    } catch (error) {
      next(error);
    }
  };

  getResults = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = req.query as unknown as PreviewQueryInput;
      const result = await this.service.getResults(
        String(req.params.jobId),
        query,
      );
      res.status(HTTP_STATUS.OK).json({
        message: BULK_IMPORT_SUCCESS_MESSAGES.RESULTS_RETRIEVED,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  };

  getHistory = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = req.query as unknown as HistoryQueryInput;
      const result = await this.service.getHistory(query);
      res.status(HTTP_STATUS.OK).json({
        message: BULK_IMPORT_SUCCESS_MESSAGES.HISTORY_RETRIEVED,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  };
}
