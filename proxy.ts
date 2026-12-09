import { NextRequest, NextResponse } from "next/server";

export function proxy(req: NextRequest) {
  const host = req.headers.get("host")?.split(":")[0];
  if (host === "waitlist.evra.world" || host === "www.waitlist.evra.world") {
    const url = req.nextUrl.clone();
    if (url.pathname === "/") url.pathname = "/waitlist";
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}
