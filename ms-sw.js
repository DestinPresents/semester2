/*
 * Mission Semester offline shell.
 * Cache the app shell and Supabase browser SDK so a previously authenticated
 * student can reopen cached pages without being sent to the landing/login page.
 */
const CACHE = "mission-semester-shell-v4";
const BASE = "/semester2/";
const SUPABASE_SDK = "https://esm.sh/@supabase/supabase-js@2?bundle";
const SHELL = [
  BASE,
  BASE + "index.html",
  BASE + "ms-login.html",
  BASE + "ms-dashboard.html",
  BASE + "ms-subject.html",
  BASE + "ms-admin.html",
  BASE + "ms-formula-hub.html",
  BASE + "ms-mock-test.html",
  BASE + "ms-manifest.json",
  BASE + "ms-icon.svg",
  BASE + "assets/icons/ms-icon.svg",
  BASE + "assets/css/ms-style.css",
  BASE + "assets/js/ms-config.js",
  BASE + "assets/js/ms-auth.js",
  BASE + "assets/js/ms-auth-page.js",
  BASE + "assets/js/ms-dashboard.js",
  BASE + "assets/js/ms-subject.js",
  BASE + "assets/js/ms-admin.js",
  BASE + "assets/js/ms-formula-hub.js",
  BASE + "assets/js/ms-mock-test.js",
  SUPABASE_SDK
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Cache entries individually: one unavailable optional resource should not
    // prevent the remaining app shell from being installed.
    await Promise.all(SHELL.map(async path => {
      try {
        const response = await fetch(path, { cache: "reload" });
        if (response.ok || response.type === "opaque") {
          await cache.put(path, response);
        }
      } catch (error) {
        // The app can still install; missing entries will be retried on use.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("mission-semester-") && key !== CACHE) {
        await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const isSupabaseSdk = url.origin === "https://esm.sh" &&
    url.pathname.startsWith("/@supabase/supabase-js");

  // The Supabase SDK is an external ES module. Keep its bundled response cached
  // because ms-auth.js imports it when an offline page starts.
  if (isSupabaseSdk) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      try {
        const fresh = await fetch(request);
        if (fresh.ok || fresh.type === "opaque") {
          await cache.put(request, fresh.clone());
        }
        return fresh;
      } catch {
        return cached || Response.error();
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request) ||
        await cache.match(url.pathname) ||
        await cache.match(BASE + "ms-dashboard.html");
      try {
        const fresh = await fetch(request);
        if (fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      } catch {
        // For an installed app launch, prefer the dashboard. Other cached pages
        // remain available when their exact URL has already been visited.
        return cached || await cache.match(BASE + "ms-dashboard.html") ||
          await cache.match(BASE + "index.html") ||
          Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const fresh = await fetch(request);
      if (fresh.ok && url.pathname.startsWith(BASE + "assets/")) {
        await cache.put(request, fresh.clone());
      }
      return fresh;
    } catch {
      return cached || Response.error();
    }
  })());
});
