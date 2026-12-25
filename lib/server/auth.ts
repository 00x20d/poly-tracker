import "server-only";

import { isSameOriginRequest, type FreebuffUser } from "@freebuff/auth";
import { getFreebuff, isHosted } from "@/lib/freebuff";
import { ApiError } from "./validation";

/** Signed-in user when hosted; null for local use and signed-out visitors. */
export async function getCurrentUser(): Promise<FreebuffUser | null> {
  if (!isHosted()) return null;
  return getFreebuff().getUser();
}

/** Data owner key: the Freebuff account id on the site, or "local" in local mode. */
export async function requireDataOwner(): Promise<string> {
  if (!isHosted()) return "local";
  const user = await getFreebuff().getUser();
  if (!user) throw new ApiError("Sign in required", 401);
  return user.sub;
}

/** Block cross-site writes on the hosted site. Local mode has no auth cookies. */
export function assertSameOrigin(request: Request): void {
  if (!isHosted()) return;
  const origin = process.env.APP_ORIGIN!;
  if (!isSameOriginRequest(request, origin)) {
    throw new ApiError("Cross-site request blocked.", 403);
  }
}
