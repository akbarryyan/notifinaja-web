import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export function toApiError(error: unknown) {
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof ZodError) {
    return new ApiError("Validation failed.", 400, error.flatten());
  }

  if (error instanceof Error && error.message === "PROJECT_NOT_FOUND") {
    return new ApiError("Project not found.", 404);
  }

  if (error instanceof Error && error.message === "PROJECT_API_KEY_INVALID") {
    return new ApiError("Project API key is invalid.", 404);
  }

  if (error instanceof Error && error.message === "NOTIFICATION_NOT_FOUND") {
    return new ApiError("Notification campaign not found.", 404);
  }

  if (error instanceof Error && error.message === "NOTIFICATION_LOG_NOT_FOUND") {
    return new ApiError("Notification log not found for this token.", 404);
  }

  if (error instanceof Error && error.message === "INVALID_SCHEDULED_AT") {
    return new ApiError("Scheduled date is invalid.", 400);
  }

  if (error instanceof ApiError) {
    return error;
  }

  return new ApiError("Internal server error.", 500);
}
