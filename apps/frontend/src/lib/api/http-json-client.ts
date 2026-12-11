export type JsonDecoder<T> = (value: unknown) => T;

export type HttpJsonErrorKind =
  | "http"
  | "network"
  | "aborted"
  | "invalid-request"
  | "invalid-json"
  | "invalid-response";

export interface HttpApiErrorDetails {
  code: string;
  message: string;
  requestId: string;
  details?: Readonly<Record<string, unknown>> | null;
}

export interface CursorPaginationOptions {
  cursor?: string;
  limit?: number;
}

export const DEFAULT_CURSOR_LIMIT = 20;
export const MAX_CURSOR_LIMIT = 100;

export function createCursorPaginationParams(
  options: CursorPaginationOptions = {},
): URLSearchParams {
  const limit = options.limit ?? DEFAULT_CURSOR_LIMIT;

  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_CURSOR_LIMIT) {
    throw new RangeError(
      `The cursor page limit must be an integer from 1 to ${MAX_CURSOR_LIMIT}.`,
    );
  }

  const params = new URLSearchParams({ limit: String(limit) });
  if (options.cursor !== undefined) {
    params.set("cursor", options.cursor);
  }

  return params;
}

const ERROR_MESSAGES: Record<HttpJsonErrorKind, string> = {
  http: "The HTTP request failed.",
  network: "The HTTP request could not be completed.",
  aborted: "The HTTP request was cancelled.",
  "invalid-request": "The request body could not be encoded as JSON.",
  "invalid-json": "The response was not valid JSON.",
  "invalid-response": "The response did not match the expected format.",
};

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

async function readApiErrorDetails(
  response: Response,
  signal?: AbortSignal,
): Promise<HttpApiErrorDetails | undefined> {
  let payload: unknown;

  try {
    payload = await response.json();
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw new HttpJsonError("aborted", response.status);
    }

    return undefined;
  }

  if (!isRecord(payload) || !isRecord(payload.error)) return undefined;

  const { code, message, requestId, details } = payload.error;
  const safeCode = readNonEmptyString(code);
  const safeMessage = readNonEmptyString(message);
  const safeRequestId = readNonEmptyString(requestId);

  if (!safeCode || !safeMessage || !safeRequestId) return undefined;

  return {
    code: safeCode,
    message: safeMessage,
    requestId: safeRequestId,
    ...(details === null || isRecord(details) ? { details } : {}),
  };
}

function decodeDataEnvelope<T>(
  payload: unknown,
  decode: JsonDecoder<T>,
): T {
  if (!isRecord(payload) || !("data" in payload)) {
    throw new TypeError("The response did not include a data envelope.");
  }

  return decode(payload.data);
}

export class HttpJsonError extends Error {
  constructor(
    readonly kind: HttpJsonErrorKind,
    readonly status?: number,
    readonly apiError?: HttpApiErrorDetails,
  ) {
    super(ERROR_MESSAGES[kind]);
    this.name = "HttpJsonError";
  }
}

export interface HttpJsonRequestOptions {
  method?: string;
  headers?: HeadersInit;
  body?: unknown;
  signal?: AbortSignal;
  cache?: RequestCache;
}

export interface HttpJsonClientOptions {
  baseUrl: string;
  fetcher?: typeof fetch;
}

export class HttpJsonClient {
  private readonly baseUrl: URL;
  private readonly fetcher: typeof fetch;

  constructor(options: HttpJsonClientOptions) {
    const baseUrl = new URL(options.baseUrl);

    if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
      throw new TypeError("The API base URL must use HTTP or HTTPS.");
    }

    if (baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
      throw new TypeError(
        "The API base URL must not contain credentials, a query, or a fragment.",
      );
    }

    if (!baseUrl.pathname.endsWith("/")) {
      baseUrl.pathname += "/";
    }

    this.baseUrl = baseUrl;
    this.fetcher = options.fetcher ?? fetch;
  }

  /** Decodes an unwrapped JSON response; use only when the operation contract omits `data`. */
  async requestRawJson<T>(
    path: string,
    decode: JsonDecoder<T>,
    options: HttpJsonRequestOptions = {},
  ): Promise<T> {
    const response = await this.fetchResponse(path, options);

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      if (options.signal?.aborted || isAbortError(error)) {
        throw new HttpJsonError("aborted", response.status);
      }

      throw new HttpJsonError("invalid-json", response.status);
    }

    try {
      return decode(payload);
    } catch {
      throw new HttpJsonError("invalid-response", response.status);
    }
  }

  async requestData<T>(
    path: string,
    decode: JsonDecoder<T>,
    options: HttpJsonRequestOptions = {},
  ): Promise<T> {
    return this.requestRawJson(
      path,
      (payload) => decodeDataEnvelope(payload, decode),
      options,
    );
  }

  async requestNoContent(
    path: string,
    options: HttpJsonRequestOptions = {},
  ): Promise<void> {
    const response = await this.fetchResponse(path, options);

    if (response.status !== 204) {
      throw new HttpJsonError("invalid-response", response.status);
    }
  }

  private async fetchResponse(
    path: string,
    options: HttpJsonRequestOptions,
  ): Promise<Response> {
    const url = new URL(path, this.baseUrl);

    if (url.origin !== this.baseUrl.origin || url.username || url.password) {
      throw new TypeError(
        "The request URL must use the configured API origin without credentials.",
      );
    }

    const headers = new Headers(options.headers);
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }

    let body: string | undefined;
    if (options.body !== undefined) {
      try {
        body = JSON.stringify(options.body);
      } catch {
        throw new HttpJsonError("invalid-request");
      }

      if (body === undefined) {
        throw new HttpJsonError("invalid-request");
      }

      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
    }

    let response: Response;
    try {
      response = await this.fetcher(url, {
        method: options.method ?? "GET",
        headers,
        body,
        signal: options.signal,
        cache: options.cache ?? "no-store",
      });
    } catch (error) {
      if (options.signal?.aborted) {
        throw new HttpJsonError("aborted");
      }

      // Some fetch implementations reject with AbortError without exposing the
      // request signal's state to this caller.
      if (isAbortError(error)) {
        throw new HttpJsonError("aborted");
      }

      throw new HttpJsonError("network");
    }

    if (!response.ok) {
      throw new HttpJsonError(
        "http",
        response.status,
        await readApiErrorDetails(response, options.signal),
      );
    }

    return response;
  }
}
