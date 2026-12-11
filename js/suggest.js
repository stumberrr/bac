/* ==========================================================================
   suggest.js  |  THE SUGGESTIONS BUTTON
   Sends a short message to the Worker (POST /suggest), which saves it and emails it to the owner.
   The Worker enforces the limits (5 per hour per person, 20 seconds apart); this page just shows the cooldown nicely.
   ========================================================================== */
(() => {
const API = (typeof ACCOUNT_API === "string" ? ACCOUNT_API : "").replace(/\/+$/, ""), btn = $("sug-open");
if (!API) { btn.hidden = true; return; }
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const UK = "bac-sug-until", LK = "bac-sug-log", MAX = 5, HOUR = 36e5;
const m = document.createElement("div"); m.className = "modal"; m.id = "sugm";
m.innerHTML = `<div class="box sugb"><h2>💡 Suggestions</h2><p class="small">Got an idea, found a bug, or want to tell us something? It goes straight to the person who makes this game, along with your account name so they know who sent it.</p>
  <select id="sugk" aria-label="Type"><option value="idea">💡 An idea</option><option value="bug">🐛 A bug</option><option value="other">💬 Something else</option></select>
  <textarea id="sugt" maxlength="1000" rows="5" placeholder="What would you like to say?"></textarea><div class="small" id="sugc" style="text-align:right">0 / 1000</div>
  <input id="sugw" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0;height:0;width:0">
  <p class="small" id="sugm2"></p><div class="mrow" id="sugli" style="justify-content:center;display:none"><button class="big" id="sugl">👤 Log in to send</button></div><div class="mrow" style="justify-content:center"><button class="big" id="sugs">Send</button><button id="sugx">Close</button></div></div>`;
document.body.appendChild(m);
const t = $("sugt"), s = $("sugs"), msg = $("sugm2"); let tick = 0;
const until = () => +LS.get(UK) || 0;
const recent = () => { try { return (JSON.parse(LS.get(LK) || "[]")).filter(x => Date.now() - x < HOUR); } catch (e) { return []; } };
function paint(){
  const left = Math.ceil((until() - Date.now())/1000);
  if (left > 0) { const mm = Math.floor(left/60), ss = String(left % 60).padStart(2, "0"); s.disabled = true; s.textContent = `Cooldown ${mm}:${ss}`; msg.style.color = "var(--muted)"; if (!msg.dataset.keep) msg.textContent = "You’ve sent a lot in a short time. Take a short break and you can send more."; }
  else { s.disabled = false; s.textContent = "Send"; if (msg.dataset.cool) { msg.textContent = ""; delete msg.dataset.cool; } clearInterval(tick); tick = 0; }
}
const startCool = secs => { LS.set(UK, String(Date.now() + secs*1000)); msg.dataset.cool = 1; delete msg.dataset.keep; clearInterval(tick); tick = setInterval(paint, 1000); paint(); };
const loggedIn = () => !!LS.get("bac-token");
const gate = () => { const ok = loggedIn(); $("sugli").style.display = ok ? "none" : "flex"; s.hidden = !ok; t.disabled = $("sugk").disabled = !ok; if (!ok) { msg.style.color = "var(--muted)"; msg.textContent = "You need to be logged in to send a suggestion, so it can be tied to your account."; } return ok; };
const open = () => { m.classList.add("show"); msg.textContent = ""; delete msg.dataset.keep; if (until() > Date.now()) { msg.dataset.cool = 1; clearInterval(tick); tick = setInterval(paint, 1000); } paint(); if (gate()) setTimeout(() => t.focus(), 50); };
$("sugl").onclick = () => { close(); const a = $("acct-open"); if (a) a.click(); };
const close = () => m.classList.remove("show");
btn.onclick = open; $("sugx").onclick = close; m.onclick = e => { if (e.target === m) close(); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && m.classList.contains("show")) close(); });
t.oninput = () => { $("sugc").textContent = t.value.length + " / 1000"; };
s.onclick = async () => {
  if (!gate()) return;
  const text = t.value.trim(); msg.dataset.keep = 1;
  if (text.length < 5) { msg.style.color = "var(--bad)"; msg.textContent = "Write at least a few words first."; return; }
  if (recent().length >= MAX) { startCool(Math.max(60, Math.ceil((Math.min(...recent()) + HOUR - Date.now())/1000))); return; }
  s.disabled = true; s.textContent = "Sending…"; msg.style.color = "var(--muted)"; msg.textContent = "";
  try {
    const tok = LS.get("bac-token"), r = await fetch(API + "/suggest", { method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
      body: JSON.stringify({ text, kind: $("sugk").value, website: $("sugw").value }) }), j = await r.json().catch(() => ({}));
    if (r.ok) { LS.set(LK, JSON.stringify([...recent(), Date.now()])); t.value = ""; $("sugc").textContent = "0 / 1000"; msg.style.color = "var(--ok)"; msg.textContent = "✔ Sent. Thank you!"; if (typeof toast === "function") toast("💡 Suggestion sent. Thank you!"); setTimeout(() => { if (msg.textContent.startsWith("✔")) close(); }, 1400); }
    else if (r.status === 401) { msg.style.color = "var(--bad)"; msg.textContent = "Your login has expired. Log in again, then send it."; $("sugli").style.display = "flex"; }
    else if (r.status === 429) { startCool(j.retryAfter || 60); if (j.retryAfter > 25) msg.textContent = j.error; else { msg.style.color = "var(--bad)"; msg.textContent = j.error; } }
    else { msg.style.color = "var(--bad)"; msg.textContent = j.error || "Couldn’t send that. Try again in a moment."; }
  } catch (e) { msg.style.color = "var(--bad)"; msg.textContent = "Can’t reach the server right now. Try again in a moment."; }
  delete msg.dataset.keep; paint();
};
})();
