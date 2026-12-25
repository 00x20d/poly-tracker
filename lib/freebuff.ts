import "server-only";

import { createFreebuffNext } from "@freebuff/auth/next";

type FreebuffNext = ReturnType<typeof createFreebuffNext>;

let instance: FreebuffNext | null = null;
let configKey = "";

/** True when the app runs on Freebuff Sites with sign-in configured. */
export function isHosted(): boolean {
  return Boolean(process.env.FREEBUFF_CLIENT_ID && process.env.APP_ORIGIN);
}

/** One auth instance per server process or worker isolate. */
export function getFreebuff(): FreebuffNext {
  const clientId = process.env.FREEBUFF_CLIENT_ID;
  const baseUrl = process.env.APP_ORIGIN;
  if (!clientId || !baseUrl) throw new Error("Hosted sign-in is not configured.");
  const issuer = process.env.FREEBUFF_ISSUER || "https://freebuff.com/oidc";
  const key = `${clientId}|${baseUrl}|${issuer}`;
  if (!instance || configKey !== key) {
    instance = createFreebuffNext({ clientId, baseUrl, issuer });
    configKey = key;
  }
  return instance;
}
