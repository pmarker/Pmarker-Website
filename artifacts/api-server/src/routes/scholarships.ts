import { Router, type IRouter, type Response } from "express";
import {
  GetFindScholarshipSourceParams,
  GetFindScholarshipSourceResponse,
  SearchFindScholarshipsQueryParams,
  SearchFindScholarshipsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const providerBase = "https://findscholarship.org/api/v1";
const requestWindows = new Map<string, { startedAt: number; count: number }>();
const localLimit = 15;
const windowMs = 60_000;

function rateLimited(client: string): number | null {
  const now = Date.now();
  const bucket = requestWindows.get(client);
  if (!bucket || now - bucket.startedAt >= windowMs) {
    requestWindows.set(client, { startedAt: now, count: 1 });
  } else if (bucket.count >= localLimit) {
    return Math.max(1, Math.ceil((windowMs - (now - bucket.startedAt)) / 1000));
  } else {
    bucket.count += 1;
  }

  if (requestWindows.size > 2_000) {
    for (const [key, value] of requestWindows) {
      if (now - value.startedAt >= windowMs) requestWindows.delete(key);
    }
  }
  return null;
}

function headerNumber(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function retryAfterSeconds(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds));
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

function respondWithError(
  res: Response,
  status: number,
  error: string,
  retryAfter: number | null = null,
): void {
  if (retryAfter !== null) res.setHeader("Retry-After", String(retryAfter));
  res.status(status).json({ error, retryAfterSeconds: retryAfter });
}

function getApiKey(): string | null {
  return process.env.FINDSCHOLARSHIP_API_KEY?.trim() || null;
}

function setProviderSearchParams(url: URL, params: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(
      key,
      value instanceof Date ? value.toISOString() : String(value),
    );
  }
}

router.get("/scholarships/search", async (req, res): Promise<void> => {
  const updatedSince =
    typeof req.query.updatedSince === "string"
      ? new Date(req.query.updatedSince)
      : undefined;
  const parsed = SearchFindScholarshipsQueryParams.safeParse({
    ...req.query,
    ...(updatedSince ? { updatedSince } : {}),
  });
  if (!parsed.success) {
    respondWithError(res, 400, "Invalid scholarship search filters");
    return;
  }

  const key = getApiKey();
  if (!key) {
    respondWithError(res, 503, "FindScholarship API key is not configured");
    return;
  }

  const retryAfter = rateLimited(req.ip || "unknown");
  if (retryAfter !== null) {
    respondWithError(res, 429, "Local search limit reached", retryAfter);
    return;
  }

  const url = new URL(`${providerBase}/scholarships`);
  setProviderSearchParams(url, parsed.data);
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status === 429) {
      respondWithError(
        res,
        429,
        "FindScholarship rate or monthly quota limit reached",
        retryAfterSeconds(response.headers.get("Retry-After")),
      );
      return;
    }
    if (response.status === 401 || response.status === 403) {
      respondWithError(
        res,
        502,
        response.status === 401
          ? "FindScholarship rejected the API key"
          : "The API key needs catalogue:read access",
      );
      return;
    }
    if (!response.ok) {
      respondWithError(res, 502, "FindScholarship search request failed");
      return;
    }

    const providerData: unknown = await response.json();
    if (!providerData || typeof providerData !== "object" || Array.isArray(providerData)) {
      respondWithError(res, 502, "FindScholarship returned an unexpected response");
      return;
    }
    const result = SearchFindScholarshipsResponse.safeParse({
      ...(providerData as Record<string, unknown>),
      rateLimits: {
        perMinuteLimit: headerNumber(response.headers.get("X-RateLimit-Limit")),
        perMinuteRemaining: headerNumber(response.headers.get("X-RateLimit-Remaining")),
        monthlyRemaining: headerNumber(response.headers.get("X-Quota-Remaining")),
      },
    });
    if (!result.success) {
      respondWithError(res, 502, "FindScholarship returned an unexpected response");
      return;
    }
    res.json(result.data);
  } catch {
    req.log.warn("FindScholarship search request failed");
    respondWithError(res, 502, "FindScholarship is temporarily unavailable");
  }
});

router.get("/scholarships/source/:id", async (req, res): Promise<void> => {
  const parsed = GetFindScholarshipSourceParams.safeParse(req.params);
  if (!parsed.success) {
    respondWithError(res, 400, "Invalid scholarship identifier");
    return;
  }

  const key = getApiKey();
  if (!key) {
    respondWithError(res, 503, "FindScholarship API key is not configured");
    return;
  }

  const retryAfter = rateLimited(req.ip || "unknown");
  if (retryAfter !== null) {
    respondWithError(res, 429, "Local search limit reached", retryAfter);
    return;
  }

  const url = `${providerBase}/scholarships/${encodeURIComponent(parsed.data.id)}`;
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status === 404) {
      respondWithError(res, 404, "This scholarship is no longer published");
      return;
    }
    if (response.status === 429) {
      respondWithError(
        res,
        429,
        "FindScholarship rate or monthly quota limit reached",
        retryAfterSeconds(response.headers.get("Retry-After")),
      );
      return;
    }
    if (response.status === 401 || response.status === 403) {
      respondWithError(
        res,
        502,
        response.status === 401
          ? "FindScholarship rejected the API key"
          : "The API key needs catalogue:read access",
      );
      return;
    }
    if (!response.ok) {
      respondWithError(res, 502, "FindScholarship detail request failed");
      return;
    }

    const providerData: unknown = await response.json();
    if (!providerData || typeof providerData !== "object" || Array.isArray(providerData)) {
      respondWithError(res, 502, "FindScholarship returned unexpected detail");
      return;
    }
    const result = GetFindScholarshipSourceResponse.safeParse({ item: providerData });
    if (!result.success) {
      respondWithError(res, 502, "FindScholarship returned unexpected detail");
      return;
    }
    res.json(result.data);
  } catch {
    req.log.warn("FindScholarship detail request failed");
    respondWithError(res, 502, "FindScholarship is temporarily unavailable");
  }
});

export default router;
