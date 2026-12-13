import { NextResponse, type NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const { createSupabaseServerClient } = await import("@/lib/db/server");
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
