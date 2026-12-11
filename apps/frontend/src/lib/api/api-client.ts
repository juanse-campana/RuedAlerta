import { HttpJsonClient } from "./http-json-client";

let apiClient: HttpJsonClient | undefined;

/** Returns the shared transport client without retaining credentials or tokens. */
export function getApiClient(): HttpJsonClient {
  if (apiClient) return apiClient;

  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl?.trim()) {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL must be set to a public API URL before building the frontend.",
    );
  }

  apiClient = new HttpJsonClient({ baseUrl });
  return apiClient;
}
