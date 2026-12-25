/* Intervals offline shell.
 *
 * A cached Next document does not come back to life offline: its client never
 * finishes hydrating, so the page is markup with no behaviour. Instead a
 * navigation that cannot reach the network gets `public/offline.html`, a
 * standalone document that needs no framework. It reads the last answered
 * entries request and the outbox straight from this device, and hands control
 * back to the real app at "/" as soon as the connection returns.
 *
 * The worker only decides *when* that document is served. It stores nothing
 * else, and never intercepts API traffic. */
const SHELL_CACHE = "intervals-shell-v4";
/** Where the document is served. Cloudflare's asset handling canonicalises
 * `.html` URLs to the extensionless path; a plain Next server answers the
 * file itself. */
const SHELL_SOURCES = ["/offline", "/offline.html"];
/** One fixed cache key, so the worker never has to remember which path
 * answered — including after it is restarted. */
const SHELL_KEY = "/__offline-shell";

/** Fetches the shell, refusing anything that is not the document itself.
 * `redirect: "error"` matters: a redirected response is not this document —
 * a host canonicalisation or a future sign-in gate — and must never be stored
 * as the shell a later navigation renders. */
async function fetchShell() {
  for (const url of SHELL_SOURCES) {
    let response;
    try {
      response = await fetch(url, { cache: "reload", redirect: "error" });
    } catch {
      continue;
    }
    const type = response.headers.get("content-type") ?? "";
    if (response.ok && type.includes("text/html")) return response;
  }
  throw new Error("offline shell unavailable");
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    fetchShell().then(async (response) => {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(SHELL_KEY, response);
      await self.skipWaiting();
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("intervals-") && key !== SHELL_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  event.respondWith(
    fetch(request).catch(async () => {
      const shell = await caches.match(SHELL_KEY, { cacheName: SHELL_CACHE });
      return (
        shell ??
        new Response("Intervals is offline and this device has no shell cached yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        })
      );
    }),
  );
});
