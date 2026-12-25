import { NextResponse, type NextRequest } from "next/server";
import { getFreebuff, isHosted } from "@/lib/freebuff";

/** Refreshes hosted sign-in sessions before pages render. */
export async function proxy(request: NextRequest) {
  if (!isHosted()) return NextResponse.next();
  return getFreebuff().proxy(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
