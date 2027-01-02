/* ==========================================================================
   poly/net.js  |  BACopoly ONLINE (BACLife uses it too): the same server and the same accounts as Keep the Call Alive.
   The login token lives in localStorage "bac-token", shared by every BAC game on this site,
   so logging in here also logs you in there (and the other way round). Nothing else is shared.
   ========================================================================== */
const Net = (() => {
  const API = "https://bac-api.stumberrr.workers.dev";
  const TK = "bac-token", NK = "bac-nonce";
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const ERR = { cancelled: "Login was cancelled.", bad_state: "Login check failed. Try again.", expired: "That login took too long. Try again.", discord_token: "Discord didn’t accept the login. Try again.", discord_user: "Couldn’t read your Discord profile. Try again.",
    google_token: "Google didn’t accept the login. Try again.", google_user: "Couldn’t read your Google profile. Try again.", banned: "This account can’t be used here." };
  let note = "";
  // back from Discord / Google: the hub page (index.html) forwards the login result here
  (function readLogin() {
    const h = location.hash; if (h.length < 2) return;
    const p = new URLSearchParams(h.slice(1)); if (!p.has("token") && !p.has("error") && !p.has("linked")) return;
    history.replaceState(null, "", location.pathname + location.search);
    if (p.get("error")) { note = ERR[p.get("error")] || "Login failed."; LS.del(NK); return; }
    if (!p.get("n") || p.get("n") !== LS.get(NK)) { note = "Login check failed. Try again."; return; }
    LS.del(NK); if (p.get("token")) { LS.set(TK, p.get("token")); note = "ok"; }
  })();
  const nonce = () => crypto.getRandomValues(new Uint8Array(16)).reduce((s, x) => s + x.toString(16).padStart(2, "0"), "");
  async function api(path, body, opt = {}) {
    const t = LS.get(TK), headers = {};
    if (t) headers.Authorization = "Bearer " + t;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    try {
      const r = await fetch(API + path, { method: body !== undefined ? "POST" : "GET", headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: opt.signal });
      let j = {}; try { j = await r.json(); } catch (e) {}
      if (r.status === 401 && t) LS.del(TK);
      return { ok: r.ok, status: r.status, j };
    } catch (e) { return { ok: false, status: 0, j: { error: e.name === "AbortError" ? "aborted" : "Can’t reach the server right now." } }; }
  }
  function login(provider) {
    const n = nonce(); LS.set(NK, n);
    const page = (location.pathname.split("/").pop() || "").toLowerCase();
    LS.set("bac-ret", JSON.stringify({ p: /^[a-z]+\.html$/.test(page) ? page : "bacopoly.html", t: Date.now() }));   // the hub sends the login result back to this page (BACopoly or BACLife)
    location.href = API + (provider === "google" ? "/auth/google/login?n=" : "/auth/login?n=") + n;
  }
  const USER_OK = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,18}[A-Za-z0-9]$/;
  async function deriveKey(name, pass) {   // the same as Keep the Call Alive (call/js/account.js), so the same username and password work in both
    const te = new TextEncoder(), k = await crypto.subtle.importKey("raw", te.encode(pass.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: te.encode("bac-login-v1:" + name.toLowerCase()), iterations: 210000 }, k, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  async function pwLogin(mode, name, pass) {
    if (!USER_OK.test(name)) return "A username is 3 to 20 letters, numbers, dots, dashes or underscores.";
    if (mode === "register" && pass.length < 8) return "Use at least 8 characters for the password.";
    if (!pass) return "Type your password.";
    const r = await api("/auth/password", { mode, username: name, key: await deriveKey(name, pass) });
    if (!r.ok) return r.status === 0 ? "Can’t reach the server right now." : (r.j.error || "That didn’t work.");
    LS.set(TK, r.j.token); return "";
  }
  return {
    API, api, login, pwLogin, token: () => LS.get(TK),
    note: () => { const n = note; note = ""; return n; },
    async providers() { const r = await api("/providers"); return r.ok ? r.j : { discord: true, google: false, password: true }; },
    async logout() { if (LS.get(TK)) await api("/logout", {}); LS.del(TK); },
  };
})();
