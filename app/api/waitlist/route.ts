import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const norm = (v: unknown) =>
  typeof v === "string" ? v.trim().replace(/^@+/, "") : "";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const role = body.role === "brand" ? "brand" : body.role === "creator" ? "creator" : null;
  const name = norm(body.name);
  const email = norm(body.email).toLowerCase();
  const xHandle = norm(body.xHandle);
  const igHandle = norm(body.igHandle);

  if (!role)
    return NextResponse.json({ error: "Choose creator or brand." }, { status: 400 });
  if (!EMAIL_RE.test(email))
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (!xHandle && !igHandle)
    return NextResponse.json(
      { error: "Add at least one username." },
      { status: 400 }
    );

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    return NextResponse.json(
      { error: "Waitlist is not configured yet." },
      { status: 503 }
    );

  const supabase = createClient(url, key);
  const { data, error } = await supabase
    .from("waitlist")
    .insert({
      role,
      name: name || null,
      email,
      x_handle: xHandle || null,
      ig_handle: igHandle || null,
    })
    .select("id")
    .single();

  if (error) {
    console.error("waitlist insert failed:", error.message);
    return NextResponse.json(
      { error: "Could not join the waitlist. Try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ id: data.id });
}
