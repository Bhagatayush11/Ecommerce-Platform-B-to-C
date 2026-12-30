import { CheckSquare, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { BulkImportUploader } from "../../components/bulk-import/BulkImportUploader";
import { ImportColumnMapper } from "../../components/bulk-import/ImportColumnMapper";
import { ImportFormatSelector } from "../../components/bulk-import/ImportFormatSelector";
import { ImportHistoryTable } from "../../components/bulk-import/ImportHistoryTable";
import { ImportPreviewTable } from "../../components/bulk-import/ImportPreviewTable";
import { ImportProgress } from "../../components/bulk-import/ImportProgress";
import { ImportResultSummary } from "../../components/bulk-import/ImportResultSummary";
import { ImportValidationSummary } from "../../components/bulk-import/ImportValidationSummary";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Modal } from "../../components/common/Modal";
import { Toast } from "../../components/common/Toast";
import {
  useBulkImportHistory,
  useBulkImportJob,
  useBulkImportPreview,
  useConfirmBulkImport,
  useUploadBulkImport,
  useValidateBulkImport,
} from "../../hooks/useBulkImport";
import type {
  BulkImportDuplicatePolicy,
  ColumnMapping,
} from "../../types/bulk-import";
import { toApiError } from "../../utils/api-error";

export function BulkProductImportPage() {
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewPage, setPreviewPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [selectedSheet, setSelectedSheet] = useState("");
  const [duplicatePolicy, setDuplicatePolicy] =
    useState<BulkImportDuplicatePolicy>("SKIP");
  const [updateInventoryOnDuplicate, setUpdateInventoryOnDuplicate] =
    useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [skipUnreviewedRows, setSkipUnreviewedRows] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const jobQuery = useBulkImportJob(activeJobId);
  const job = jobQuery.data ?? null;

  const previewQuery = useBulkImportPreview(activeJobId, {
    page: previewPage,
    limit: 20,
  });

  const historyQuery = useBulkImportHistory({
    page: historyPage,
    limit: 10,
  });

  const uploadMutation = useUploadBulkImport();
  const validateMutation = useValidateBulkImport();
  const confirmMutation = useConfirmBulkImport();

  useEffect(() => {
    if (!job) return;
    setMapping(job.columnMapping ?? {});
    setSelectedSheet(job.selectedSheet ?? job.availableSheets?.[0] ?? "");
    setDuplicatePolicy(job.duplicatePolicy);
    setUpdateInventoryOnDuplicate(job.updateInventoryOnDuplicate);
  }, [job?.id, job?.selectedSheet]);

  const isProcessing = job?.status === "QUEUED" || job?.status === "PROCESSING";
  const isFinished =
    job?.status === "COMPLETED" ||
    job?.status === "PARTIALLY_COMPLETED" ||
    job?.status === "FAILED";

  async function handleUpload(
    file: File,
    options?: { recordElement?: string },
  ) {
    setActionError(null);
    setUploadProgress(0);
    try {
      const created = await uploadMutation.mutateAsync({
        file,
        recordElement: options?.recordElement,
        onProgress: setUploadProgress,
      });
      setActiveJobId(created.id);
      setPreviewPage(1);
      setToastMessage(`Parsed ${created.totalRows} rows from ${created.fileName}.`);
    } catch (err) {
      setActionError(toApiError(err).message);
    }
  }

  async function handleValidate(options?: {
    corrections?: {
      rowNumber: number;
      data: Record<string, unknown>;
      reviewApproved?: boolean | undefined;
    }[];
    approveAllManualReview?: boolean;
  }) {
    if (!job) return;
    setActionError(null);
    try {
      await validateMutation.mutateAsync({
        jobId: job.id,
        payload: {
          columnMapping: mapping,
          selectedSheet: selectedSheet || undefined,
          duplicatePolicy,
          updateInventoryOnDuplicate,
          corrections: options?.corrections,
          approveAllManualReview: options?.approveAllManualReview,
        },
      });
      setToastMessage("Validation completed.");
    } catch (err) {
      setActionError(toApiError(err).message);
    }
  }

  async function handleConfirm() {
    if (!job) return;
    setActionError(null);
    try {
      const idempotencyKey = `bulk-import-${job.id}`;
      await confirmMutation.mutateAsync({
        jobId: job.id,
        payload: {
          duplicatePolicy,
          updateInventoryOnDuplicate,
          idempotencyKey,
          skipUnreviewedRows,
        },
      });
      setConfirmOpen(false);
      setToastMessage("Bulk import confirmed and queued for processing.");
    } catch (err) {
      setActionError(toApiError(err).message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Bulk Product Import
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload Excel, XML, or PDF product files, preview and validate rows,
            correct issues, and import safely in batches.
          </p>
        </div>

        {activeJobId && (
          <Button
            onClick={() => {
              setActiveJobId(null);
              setActionError(null);
              setPreviewPage(1);
            }}
            size="sm"
            variant="secondary"
          >
            Start new upload
          </Button>
        )}
      </div>

      {actionError && <ErrorMessage message={actionError} />}

      {!activeJobId ? (
        <div className="space-y-5">
          <ImportFormatSelector />
          <BulkImportUploader
            error={actionError}
            onUpload={handleUpload}
            progress={uploadProgress}
            uploading={uploadMutation.isPending}
          />
        </div>
      ) : jobQuery.isLoading ? (
        <LoadingState label="Loading import job" />
      ) : job ? (
        <div className="space-y-5">
          {isProcessing && <ImportProgress job={job} />}

          {isFinished && (
            <ImportResultSummary
              job={job}
              onStartNew={() => {
                setActiveJobId(null);
                setPreviewPage(1);
              }}
            />
          )}

          {!isProcessing && !isFinished && (
            <>
              <ImportColumnMapper
                duplicatePolicy={duplicatePolicy}
                job={job}
                mapping={mapping}
                onDuplicatePolicyChange={setDuplicatePolicy}
                onMappingChange={setMapping}
                onSheetChange={(sheet) => {
                  setSelectedSheet(sheet);
                }}
                onUpdateInventoryChange={setUpdateInventoryOnDuplicate}
                onValidate={() => void handleValidate()}
                selectedSheet={selectedSheet}
                updateInventoryOnDuplicate={updateInventoryOnDuplicate}
                validating={validateMutation.isPending}
              />

              {job.status === "VALIDATED" && (
                <>
                  <ImportValidationSummary job={job} />

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4">
                    <div className="text-sm text-slate-700">
                      <span className="font-semibold text-emerald-800">
                        {job.validRows}
                      </span>{" "}
                      ready to create,{" "}
                      <span className="font-semibold text-amber-800">
                        {job.duplicateRows}
                      </span>{" "}
                      duplicates ({duplicatePolicy}),{" "}
                      <span className="font-semibold text-rose-800">
                        {job.invalidRows}
                      </span>{" "}
                      invalid.
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {job.requiresManualReview && (
                        <Button
                          loading={validateMutation.isPending}
                          onClick={() =>
                            void handleValidate({
                              approveAllManualReview: true,
                            })
                          }
                          size="sm"
                          variant="secondary"
                        >
                          <CheckSquare aria-hidden="true" className="size-4" />
                          Approve all PDF rows
                        </Button>
                      )}
                      <Button
                        disabled={
                          job.validRows === 0 &&
                          (duplicatePolicy !== "UPDATE" ||
                            job.duplicateRows === 0)
                        }
                        onClick={() => setConfirmOpen(true)}
                      >
                        Confirm & import products
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {previewQuery.data && (
            <ImportPreviewTable
              onPageChange={setPreviewPage}
              onSaveCorrection={(rowNumber, data, reviewApproved) =>
                void handleValidate({
                  corrections: [{ rowNumber, data, reviewApproved }],
                })
              }
              page={previewQuery.data.pagination.page}
              readOnly={isProcessing || isFinished}
              rows={previewQuery.data.data}
              total={previewQuery.data.pagination.total}
              totalPages={previewQuery.data.pagination.totalPages}
            />
          )}
        </div>
      ) : null}

      <ImportHistoryTable
        jobs={historyQuery.data?.data ?? []}
        onPageChange={setHistoryPage}
        onSelectJob={(id) => {
          setActiveJobId(id);
          setPreviewPage(1);
          setActionError(null);
        }}
        page={historyQuery.data?.pagination.page ?? 1}
        totalPages={historyQuery.data?.pagination.totalPages ?? 1}
      />

      <Modal
        onClose={() => setConfirmOpen(false)}
        open={confirmOpen}
        title="Confirm bulk product import"
      >
        <div className="space-y-4 text-sm text-slate-700">
          <p>
            You are about to process <strong>{job?.totalRows ?? 0}</strong> rows
            from <strong>{job?.fileName}</strong> with duplicate policy{" "}
            <strong>{duplicatePolicy}</strong>.
          </p>

          {duplicatePolicy === "UPDATE" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
              <ShieldAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-amber-700"
              />
              <p>
                Existing products with matching SKUs will be updated.
                {updateInventoryOnDuplicate
                  ? " Stock quantities will also be added via InventoryService."
                  : " Existing inventory quantities will remain unchanged."}
              </p>
            </div>
          )}

          {job?.requiresManualReview && (
            <label className="flex cursor-pointer items-center gap-2 text-slate-800">
              <input
                checked={skipUnreviewedRows}
                className="accent-emerald-700"
                onChange={(e) => setSkipUnreviewedRows(e.target.checked)}
                type="checkbox"
              />
              Skip unreviewed PDF rows instead of blocking import
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              onClick={() => setConfirmOpen(false)}
              variant="secondary"
            >
              Cancel
            </Button>
            <Button
              loading={confirmMutation.isPending}
              onClick={() => void handleConfirm()}
            >
              Start import
            </Button>
          </div>
        </div>
      </Modal>

      <Toast
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
    </div>
  );
}
