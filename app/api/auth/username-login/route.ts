import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

// Username login: the email is looked up and used ONLY on the server. The browser gets
// session tokens back, never the email. SUPABASE_SERVICE_ROLE_KEY must stay a server-only env var.
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) return NextResponse.json({ error: "server_not_configured" }, { status: 500 });

  const body = await req.json().catch(() => ({}));
  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!identifier || !password || identifier.length > 64 || password.length > 256) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const opts = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serviceKey, opts);
  const anon = createClient(url, anonKey, opts);
  const { data: email } = await admin.rpc("get_login_email", { identifier });

  // Always attempt a sign-in (even for unknown usernames) so responses look identical.
  const { data, error } = await anon.auth.signInWithPassword({ email: email ?? "nobody@invalid.example", password });
  if (error || !data.session) {
    const banned = error?.code === "user_banned" || /banned/i.test(error?.message ?? "");
    return NextResponse.json({ error: banned ? "banned" : "invalid" }, { status: banned ? 403 : 401 });
  }
  return NextResponse.json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
}
