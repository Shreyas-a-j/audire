import { PREVIEW_MODE } from "./preview/config";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
    public requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (PREVIEW_MODE) {
    const { previewRequest } = await import("./preview/storage");
    let storage: Storage;
    try {
      storage = window.localStorage;
    } catch {
      throw new ApiError(
        "Browser storage is unavailable. Enable site storage to use this preview; changes were not saved.",
        0,
        "preview_storage_unavailable",
      );
    }
    return previewRequest<T>(storage, path, init);
  }
  let response: Response;
  try {
    response = await fetch(`/api/backend${path}`, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...init.headers },
      signal: init.signal ?? AbortSignal.timeout(50000),
    });
  } catch {
    throw new ApiError(
      "The school service could not be reached. Your unsaved changes are still in this tab.",
      0,
      "network_error",
    );
  }
  const data =
    response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = data?.error;
    const details = Array.isArray(error?.details)
      ? error.details
          .map((item: { message?: string }) => item.message)
          .filter(Boolean)
          .join(" ")
      : "";
    throw new ApiError(
      `${error?.message ?? "The request could not be completed."}${details ? ` ${details}` : ""}`,
      response.status,
      error?.code ?? "request_failed",
      error?.request_id,
    );
  }
  return data as T;
}
