import type { Instrumentation } from "next";

export function register() {
  // Hook point for an error tracker (e.g. Sentry free tier) once a DSN is configured.
}

/** Next.js calls this for every uncaught error in a route, page or server action. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { log, errorFields } = await import("@/lib/log");
  log("error", "request.error", {
    ...errorFields(err),
    path: request.path,
    method: request.method,
    routeType: context.routeType,
    routePath: context.routePath,
  });
};
