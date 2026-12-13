import { NextResponse, type NextRequest } from "next/server";
import { completeSignIn } from "@/lib/auth/callback";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const target = await completeSignIn(url, async (code) => {
    const { createSupabaseServerClient } = await import("@/lib/db/server");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) return null;
    const meta = data.user.user_metadata as Record<string, unknown>;
    const handle = (meta.user_name ?? meta.preferred_username ?? null) as string | null;
    return { id: data.user.id, githubUsername: handle };
  });
  return NextResponse.redirect(new URL(target, url.origin));
}
