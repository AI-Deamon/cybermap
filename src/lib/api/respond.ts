import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth/require-role";
import { errorFields, log } from "@/lib/log";

export interface ApiErrorBody {
  error: string;
  message?: string;
  details?: unknown;
}

export const json = <T>(body: T, status = 200, headers?: HeadersInit) =>
  NextResponse.json(body, { status, headers });

export const apiError = (
  status: number,
  error: string,
  message?: string,
  details?: unknown,
  headers?: HeadersInit,
) =>
  NextResponse.json<ApiErrorBody>(
    { error, ...(message ? { message } : {}), ...(details ? { details } : {}) },
    { status, headers },
  );

export const notFound = (what = "Not found") => apiError(404, "not_found", what);
export const conflict = (message: string) => apiError(409, "conflict", message);
export const unprocessable = (message: string, details?: unknown) =>
  apiError(422, "validation_failed", message, details);
export const tooManyRequests = (retryAfterSeconds: number) =>
  apiError(429, "rate_limited", "Too many requests", undefined, {
    "Retry-After": String(retryAfterSeconds),
  });
export const serviceUnavailable = (error: string) => apiError(503, error);

/** Wraps a route handler: maps AuthError → 401/403, ZodError → 422, anything else → 500. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof AuthError) {
        return apiError(err.status, err.status === 401 ? "unauthorized" : "forbidden", err.message);
      }
      if (err instanceof ZodError) return unprocessable("Invalid input", err.issues);
      log("error", "api.unhandled", errorFields(err));
      return apiError(500, "internal_error");
    }
  };
}

/** Postgres unique-violation check, for mapping to 409. */
export const isUniqueViolation = (err: unknown) =>
  typeof err === "object" &&
  err !== null &&
  "code" in err &&
  (err as { code: string }).code === "23505";
