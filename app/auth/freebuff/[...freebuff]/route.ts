import { NextResponse } from "next/server";
import { getFreebuff, isHosted } from "@/lib/freebuff";

async function handle(request: Request): Promise<Response> {
  if (!isHosted()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { GET, POST } = getFreebuff().handlers;
  return request.method === "POST" ? POST(request) : GET(request);
}

export { handle as GET, handle as POST };
