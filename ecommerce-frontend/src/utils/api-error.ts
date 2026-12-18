import axios from "axios";

interface ApiErrorBody {
  error?: unknown;
  details?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data;
    const message =
      typeof body?.error === "string"
        ? body.error
        : error.response
          ? `The request failed with status ${error.response.status}.`
          : "Unable to reach the server. Check your connection and try again.";

    return new ApiError(message, error.response?.status ?? 0, body?.details);
  }

  if (error instanceof Error) return new ApiError(error.message, 0);
  return new ApiError("An unexpected error occurred.", 0);
}
