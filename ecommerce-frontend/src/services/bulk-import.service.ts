import { api } from "./api";
import type {
  BulkImportFileType,
  BulkImportHistoryResponse,
  BulkImportJob,
  BulkImportJobStatus,
  BulkImportPreviewResponse,
  BulkImportRowStatus,
  ConfirmImportPayload,
  ValidateImportPayload,
} from "../types/bulk-import";

export const bulkImportService = {
  async uploadFile(
    file: File,
    options?: {
      sheetName?: string | undefined;
      recordElement?: string | undefined;
      onProgress?: ((percent: number) => void) | undefined;
    },
  ): Promise<BulkImportJob> {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.sheetName) formData.append("sheetName", options.sheetName);
    if (options?.recordElement)
      formData.append("recordElement", options.recordElement);

    const { data } = await api.post<{ message: string; data: BulkImportJob }>(
      "/admin/bulk-import/upload",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60_000,
        onUploadProgress: (event) => {
          if (event.total && options?.onProgress) {
            options.onProgress(Math.round((event.loaded * 100) / event.total));
          }
        },
      },
    );
    return data.data;
  },

  async getJob(jobId: string): Promise<BulkImportJob> {
    const { data } = await api.get<{ message: string; data: BulkImportJob }>(
      `/admin/bulk-import/${encodeURIComponent(jobId)}`,
    );
    return data.data;
  },

  async getPreview(
    jobId: string,
    params?: {
      page?: number;
      limit?: number;
      status?: BulkImportRowStatus;
      needsReview?: boolean;
      search?: string;
    },
  ): Promise<BulkImportPreviewResponse> {
    const { data } = await api.get<BulkImportPreviewResponse>(
      `/admin/bulk-import/${encodeURIComponent(jobId)}/preview`,
      { params },
    );
    return data;
  },

  async validateJob(
    jobId: string,
    payload: ValidateImportPayload,
  ): Promise<BulkImportJob> {
    const { data } = await api.post<{ message: string; data: BulkImportJob }>(
      `/admin/bulk-import/${encodeURIComponent(jobId)}/validate`,
      payload,
      { timeout: 60_000 },
    );
    return data.data;
  },

  async confirmImport(
    jobId: string,
    payload: ConfirmImportPayload,
  ): Promise<BulkImportJob> {
    const headers: Record<string, string> = {};
    if (payload.idempotencyKey) {
      headers["Idempotency-Key"] = payload.idempotencyKey;
    }
    const { data } = await api.post<{ message: string; data: BulkImportJob }>(
      `/admin/bulk-import/${encodeURIComponent(jobId)}/confirm`,
      payload,
      { headers },
    );
    return data.data;
  },

  async getResults(
    jobId: string,
    params?: { page?: number; limit?: number; status?: BulkImportRowStatus },
  ): Promise<BulkImportPreviewResponse> {
    const { data } = await api.get<BulkImportPreviewResponse>(
      `/admin/bulk-import/${encodeURIComponent(jobId)}/results`,
      { params },
    );
    return data;
  },

  async getHistory(params?: {
    page?: number;
    limit?: number;
    status?: BulkImportJobStatus;
    fileType?: BulkImportFileType;
  }): Promise<BulkImportHistoryResponse> {
    const { data } = await api.get<BulkImportHistoryResponse>(
      "/admin/bulk-import/history",
      { params },
    );
    return data;
  },
};
