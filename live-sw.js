/* ==========================================================================
   live-sw.js  |  📞 the live page's service worker (live.html only: it's registered for that page and nothing else)
   - Offline: keeps the last copy of live.html and its files, so the app opens without a connection (the clock keeps counting).
   - Notifications: the BAC server pokes this with an empty push when the call ends, a new call starts, a milestone passes
     or a record is set (only the kinds you picked). It asks /bb/push/latest what happened and shows it. What you picked, and
     what's already been shown, are kept in the "bb-live-state" cache (live.html writes them there).
   ========================================================================== */
const V = "bb-live-1", API = "https://bac-api.stumberrr.workers.dev";
const FILES = ["live.html", "shared/callclock.js", "live.webmanifest", "fonts/Nunito-600.woff2", "fonts/Nunito-800.woff2", "img/icons/live-192.png", "img/icons/live-badge.png", "img/icons/live-64.png"];

self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(V);
  await Promise.all(FILES.map(f => c.add(new Request(f, { cache: "reload" })).catch(() => { /* (one missing file shouldn't stop the rest) */ })));
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("bb-live-") && k !== V && k !== "bb-live-state") await caches.delete(k);
  await self.clients.claim();
})()));
// the site's own files: the network first (so updates show up right away), the saved copy when offline. The BAC server: always the network.
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request);
      if (r.ok && r.type === "basic") { const c = await caches.open(V); c.put(e.request, r.clone()).catch(() => { /* */ }); }
      return r;
    } catch (err) {
      const m = await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === "navigate" ? await caches.match("live.html", { ignoreSearch: true }) : null);
      if (m) return m;
      throw err;
    }
  })());
});

/* ---- notifications ---- */
async function getState() {
  try { const r = await (await caches.open("bb-live-state")).match("state"); if (r) return Object.assign({ prefs: "", seen: [], testAt: 0 }, await r.json()); } catch (e) { /* */ }
  return { prefs: "", seen: [], testAt: 0 };
}
async function putState(st) { try { await (await caches.open("bb-live-state")).put("state", new Response(JSON.stringify(st), { headers: { "Content-Type": "application/json" } })); } catch (e) { /* */ } }
const show = x => self.registration.showNotification(x.title, { body: x.body || "", tag: "bb" + x.id, icon: "img/icons/live-192.png", badge: "img/icons/live-badge.png", timestamp: x.at || Date.now(), data: { url: "live.html" } });

self.addEventListener("push", e => e.waitUntil((async () => {
  const st = await getState(); let ev = [];
  try { const r = await fetch(API + "/bb/push/latest", { cache: "no-store" }); if (r.ok) ev = (await r.json()).ev || []; } catch (err) { /* */ }
  const testing = st.testAt && Date.now() - st.testAt < 3 * 60e3;
  const mine = x => x.kind === "t" ? testing : (st.prefs || "").includes(x.kind);
  const fresh = ev.filter(x => mine(x) && !st.seen.includes(x.id)).reverse();   // (oldest first)
  if (!fresh.length) {   // (every push has to show something: the newest one again, quietly replacing itself, or a plain note)
    const x = ev.find(mine) || ev[0];
    return show(x || { id: "bb", title: "The BAC call", body: "Tap to see what's going on." });
  }
  for (const x of fresh) await show(x);
  st.seen = fresh.map(x => x.id).concat(st.seen).slice(0, 40); if (fresh.some(x => x.kind === "t")) st.testAt = 0;
  await putState(st);
})()));

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const w = all.find(c => /live\.html/.test(c.url));
    if (w) return w.focus();
    return self.clients.openWindow("live.html");
  })());
});

// the browser gave this device a new push address: tell the BAC server (with the same picks)
self.addEventListener("pushsubscriptionchange", e => e.waitUntil((async () => {
  const st = await getState(); if (!st.prefs) return;
  try {
    const k = (await (await fetch(API + "/bb/push/key")).json()).key, p = "=".repeat((4 - k.length % 4) % 4);
    const key = Uint8Array.from(atob((k + p).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await fetch(API + "/bb/push/sub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, prefs: st.prefs }) });
    if (e.oldSubscription) await fetch(API + "/bb/push/unsub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: e.oldSubscription.endpoint }) });
  } catch (err) { /* next time */ }
})()));
