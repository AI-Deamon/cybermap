import { z } from "zod";

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
});

const serverSchema = z.object({
  DATABASE_URL: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  AI_BASE_URL: z.string().url().default("https://openrouter.ai/api/v1"),
  AI_API_KEY: z.string().default(""),
  AI_MODEL: z.string().default("meta/muse-ember-1.1:free"),
  AI_FALLBACK_MODELS: z.string().default("google/gemma-4-31b-it:free"),
  CRON_SECRET: z.string().default(""),
  IP_HASH_SALT: z.string().default(""),
  LINK_CHECK_BUDGET_MS: z.coerce.number().int().positive().default(50_000),
});

export type ServerEnv = z.infer<typeof serverSchema>;
export type PublicEnv = z.infer<typeof publicSchema>;

/** Server-only settings. Never import the result into client components. */
export function getServerEnv(): ServerEnv {
  return serverSchema.parse(process.env);
}

/** Settings safe to expose to the browser (NEXT_PUBLIC_*). */
export function getPublicEnv(): PublicEnv {
  return publicSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
}

const aiSchema = serverSchema.pick({
  AI_BASE_URL: true,
  AI_API_KEY: true,
  AI_MODEL: true,
  AI_FALLBACK_MODELS: true,
});
export type AiEnv = z.infer<typeof aiSchema>;

/** AI settings only, so the assistant works without database settings (e.g. fixture mode). */
export function getAiEnv(): AiEnv {
  return aiSchema.parse(process.env);
}

/** Model IDs to try, in order: AI_MODEL first, then AI_FALLBACK_MODELS. */
export function aiModels(env: Pick<ServerEnv, "AI_MODEL" | "AI_FALLBACK_MODELS">): string[] {
  const rest = env.AI_FALLBACK_MODELS.split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return [env.AI_MODEL, ...rest.filter((m) => m !== env.AI_MODEL)];
}
