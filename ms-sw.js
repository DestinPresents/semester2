const CACHE="mission-semester-shell-v3";
const BASE="/semester2/";
const SHELL=[BASE,BASE+"index.html",BASE+"ms-login.html",BASE+"ms-dashboard.html",BASE+"ms-subject.html",BASE+"ms-admin.html",BASE+"ms-formula-hub.html",BASE+"ms-mock-test.html",BASE+"ms-manifest.json",BASE+"ms-icon.svg",BASE+"assets/icons/ms-icon.svg",BASE+"assets/css/ms-style.css",BASE+"assets/js/ms-config.js",BASE+"assets/js/ms-auth.js",BASE+"assets/js/ms-auth-page.js",BASE+"assets/js/ms-dashboard.js",BASE+"assets/js/ms-subject.js",BASE+"assets/js/ms-admin.js",BASE+"assets/js/ms-formula-hub.js",BASE+"assets/js/ms-mock-test.js"];
self.addEventListener("install",event=>event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(SHELL);await self.skipWaiting();})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener("message",event=>{if(event.data==="SKIP_WAITING")self.skipWaiting();});
self.addEventListener("fetch",event=>{const req=event.request,url=new URL(req.url);if(req.method!=="GET"||url.origin!==self.location.origin||!url.pathname.startsWith(BASE))return;
 if(req.mode==="navigate"){event.respondWith((async()=>{try{const fresh=await fetch(req);if(fresh.ok){const c=await caches.open(CACHE);c.put(req,fresh.clone());}return fresh;}catch{ return (await caches.match(req))||(await caches.match(BASE+"index.html"));}})());return;}
 event.respondWith((async()=>{const cached=await caches.match(req);if(cached)return cached;try{const fresh=await fetch(req);if(fresh.ok&&url.pathname.startsWith(BASE+"assets/")){const c=await caches.open(CACHE);c.put(req,fresh.clone());}return fresh;}catch{return cached||Response.error();}})());
});
