import type { ErrorResponse } from "@workspace/api-zod";

export function apiError(error: string): ErrorResponse {
  return { error };
}
