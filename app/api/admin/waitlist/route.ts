import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Only emails listed in ADMIN_EMAILS (comma-separated) get in, since Supabase lets anyone sign up.
async function admin(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const supabase = createClient(url, key);
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return null;
  const { data } = await supabase.auth.getUser(token);
  const allowed = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const email = data.user?.email?.toLowerCase();
  return email && allowed.includes(email) ? supabase : null;
}

const denied = () => NextResponse.json({ error: "Not allowed." }, { status: 401 });

export async function GET(req: Request) {
  const supabase = await admin(req);
  if (!supabase) return denied();
  const [list, next] = await Promise.all([
    supabase.from("waitlist").select("*").order("id", { ascending: false }),
    supabase.rpc("waitlist_next_id"),
  ]);
  if (list.error || next.error)
    return NextResponse.json({ error: (list.error ?? next.error)!.message }, { status: 500 });
  return NextResponse.json({ rows: list.data, nextId: next.data });
}

export async function PATCH(req: Request) {
  const supabase = await admin(req);
  if (!supabase) return denied();
  const { id, approved } = await req.json();
  const { error } = await supabase.from("waitlist").update({ approved: !!approved }).eq("id", id);
  return error
    ? NextResponse.json({ error: error.message }, { status: 500 })
    : NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const supabase = await admin(req);
  if (!supabase) return denied();
  const { id } = await req.json();
  const { error } = await supabase.from("waitlist").delete().eq("id", id);
  return error
    ? NextResponse.json({ error: error.message }, { status: 500 })
    : NextResponse.json({ ok: true });
}
