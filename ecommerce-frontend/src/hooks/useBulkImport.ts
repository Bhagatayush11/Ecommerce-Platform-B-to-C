import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { bulkImportService } from "../services/bulk-import.service";
import type {
  BulkImportFileType,
  BulkImportJobStatus,
  BulkImportRowStatus,
  ConfirmImportPayload,
  ValidateImportPayload,
} from "../types/bulk-import";

export const BULK_IMPORT_KEYS = {
  all: ["bulk-import"] as const,
  history: (params?: object) => ["bulk-import", "history", params] as const,
  job: (jobId: string | null) => ["bulk-import", "job", jobId] as const,
  preview: (jobId: string | null, params?: object) =>
    ["bulk-import", "preview", jobId, params] as const,
  results: (jobId: string | null, params?: object) =>
    ["bulk-import", "results", jobId, params] as const,
};

export function useBulkImportJob(jobId: string | null) {
  return useQuery({
    queryKey: BULK_IMPORT_KEYS.job(jobId),
    queryFn: () => bulkImportService.getJob(jobId!),
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === "QUEUED" || status === "PROCESSING") return 1500;
      return false;
    },
  });
}

export function useBulkImportPreview(
  jobId: string | null,
  params: {
    page: number;
    limit: number;
    status?: BulkImportRowStatus;
    needsReview?: boolean;
    search?: string;
  },
) {
  return useQuery({
    queryKey: BULK_IMPORT_KEYS.preview(jobId, params),
    queryFn: () => bulkImportService.getPreview(jobId!, params),
    enabled: Boolean(jobId),
  });
}

export function useBulkImportResults(
  jobId: string | null,
  params: { page: number; limit: number; status?: BulkImportRowStatus },
  enabled = true,
) {
  return useQuery({
    queryKey: BULK_IMPORT_KEYS.results(jobId, params),
    queryFn: () => bulkImportService.getResults(jobId!, params),
    enabled: Boolean(jobId) && enabled,
  });
}

export function useBulkImportHistory(params: {
  page: number;
  limit: number;
  status?: BulkImportJobStatus;
  fileType?: BulkImportFileType;
}) {
  return useQuery({
    queryKey: BULK_IMPORT_KEYS.history(params),
    queryFn: () => bulkImportService.getHistory(params),
  });
}

export function useUploadBulkImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      sheetName,
      recordElement,
      onProgress,
    }: {
      file: File;
      sheetName?: string | undefined;
      recordElement?: string | undefined;
      onProgress?: ((percent: number) => void) | undefined;
    }) =>
      bulkImportService.uploadFile(file, {
        sheetName,
        recordElement,
        onProgress,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BULK_IMPORT_KEYS.all });
    },
  });
}

export function useValidateBulkImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      jobId,
      payload,
    }: {
      jobId: string;
      payload: ValidateImportPayload;
    }) => bulkImportService.validateJob(jobId, payload),
    onSuccess: (job) => {
      void queryClient.invalidateQueries({
        queryKey: BULK_IMPORT_KEYS.job(job.id),
      });
      void queryClient.invalidateQueries({
        queryKey: ["bulk-import", "preview", job.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ["bulk-import", "history"],
      });
    },
  });
}

export function useConfirmBulkImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      jobId,
      payload,
    }: {
      jobId: string;
      payload: ConfirmImportPayload;
    }) => bulkImportService.confirmImport(jobId, payload),
    onSuccess: (job) => {
      void queryClient.invalidateQueries({
        queryKey: BULK_IMPORT_KEYS.job(job.id),
      });
      void queryClient.invalidateQueries({
        queryKey: ["bulk-import", "history"],
      });
    },
  });
}
