import { z } from "zod";

export const uuid = z.string().uuid();

/** Parse URL search params against a schema; empty strings count as missing. */
export function parseQuery<S extends z.ZodTypeAny>(schema: S, url: string | URL): z.infer<S> {
  const params = new URL(url).searchParams;
  const obj: Record<string, string> = {};
  for (const [k, v] of params) if (v !== "") obj[k] = v;
  return schema.parse(obj);
}
