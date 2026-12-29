import {
  createBillingPortalSession,
  createCheckoutSession,
  deleteWorkspace,
  getBillingStatus,
  getStarterCatalog,
  getWorkspace,
  redeemTestingCode,
  saveWorkspace,
  setBaseUrl,
} from "@workspace/api-client-react";
import { SaveWorkspaceBody } from "@workspace/api-zod";

const artifactBasePath = import.meta.env.BASE_URL.replace(/\/$/, "");
setBaseUrl(artifactBasePath || null);

export class AccountApiError extends Error {
  constructor(public readonly status: number, public readonly code: string) {
    super(code);
    this.name = "AccountApiError";
  }
}

function parseBody(options: RequestInit): Record<string, unknown> {
  if (typeof options.body !== "string") return {};
  try {
    const parsed: unknown = JSON.parse(options.body);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    throw new AccountApiError(400, "invalid_request");
  }
}

function convertError(cause: unknown): AccountApiError {
  if (cause && typeof cause === "object") {
    const error = cause as {
      status?: unknown;
      data?: unknown;
    };
    const data = error.data && typeof error.data === "object"
      ? error.data as { error?: unknown }
      : {};
    return new AccountApiError(
      typeof error.status === "number" ? error.status : 0,
      typeof data.error === "string" ? data.error : "request_failed",
    );
  }
  return new AccountApiError(0, "network_error");
}

export async function accountApi<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const requestOptions = { credentials: "same-origin" as const };
  const body = parseBody(options);

  try {
    let result: unknown;
    if (path === "/billing/status" && method === "GET") {
      result = await getBillingStatus(requestOptions);
    } else if (path === "/billing/checkout" && method === "POST") {
      result = await createCheckoutSession(requestOptions);
    } else if (path === "/billing/redeem-code" && method === "POST") {
      result = await redeemTestingCode(
        { code: String(body.code ?? "") },
        requestOptions,
      );
    } else if (path === "/billing/portal" && method === "POST") {
      result = await createBillingPortalSession(requestOptions);
    } else if (path === "/workspace" && method === "GET") {
      result = await getWorkspace(requestOptions);
    } else if (path === "/workspace" && method === "PUT") {
      result = await saveWorkspace(SaveWorkspaceBody.parse(body), requestOptions);
    } else if (path === "/workspace" && method === "DELETE") {
      result = await deleteWorkspace(requestOptions);
    } else if (path === "/catalog/starter" && method === "GET") {
      result = await getStarterCatalog(requestOptions);
    } else {
      throw new AccountApiError(404, "unknown_api_operation");
    }
    return result as T;
  } catch (cause) {
    if (cause instanceof AccountApiError) throw cause;
    throw convertError(cause);
  }
}

export async function fetchStarterCatalog(): Promise<string> {
  const result = await accountApi<{ csv: string }>("/catalog/starter");
  return result.csv;
}
