/* ==========================================================================
   cross.js  |  KEEP THE CALL ALIVE AND THE OTHER BAC GAMES (all of it just for show: nothing here changes the game)
   - 📮 Stamp Book button in the ⋯ menu (shared/stamps.js draws the book; stamps come from every BAC game)
   - 🥯 the daily golden bagel hunt: the day's first golden bagel wears a little stamp (game.js spawnGold asks ktcaDailyBagel())
   - 🐾 a wild BACemon sometimes wanders along the bottom of the call. Spot it and it waves (and you get a stamp, nothing else)
   - 📰 BAC News: now and then a real highlight from another BAC game shows up in the ticker line
   ========================================================================== */
(() => {
  if (typeof BACStamps === "undefined" || !BACStamps) return;
  BACStamps.init({ game: "ktca" });
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const busyNow = () => (typeof boss !== "undefined" && boss) || (typeof ev !== "undefined" && ev) || (typeof cutOn !== "undefined" && cutOn) || (typeof catchC !== "undefined" && catchC)
    || (typeof pickOpen !== "undefined" && pickOpen) || (typeof mgOpen !== "undefined" && mgOpen) || (typeof ended !== "undefined" && ended) || !!document.querySelector(".modal.show,.tree.show") || BACStamps.isOpen();

  /* ---------- 📮 the button ---------- */
  const btn = document.createElement("button"); btn.id = "stamps-open"; btn.setAttribute("aria-label", "Stamp Book");
  btn.innerHTML = '<span class="ic">📮</span><span class="lb"> Stamp Book <span class="bs-count" data-bs-count></span></span><i class="bs-ndot" data-bs-dot hidden></i>';
  const ml = $("morelist"); ml.insertBefore(btn, ml.children[1] || null);
  btn.onclick = () => BACStamps.open();
  BACStamps.refresh();

  /* ---------- 🥯 today's golden bagel: game.js asks before it puts a golden bagel on screen ---------- */
  window.ktcaDailyBagel = () => !BACStamps.found("ktca") && !document.querySelector(".gold.daily");
  window.ktcaFoundBagel = at => { BACStamps.bagel("ktca", at); };

  /* ---------- 🐾 a wild visitor from BACemon (the first BACemon anyone meets, so no spoilers) ---------- */
  const VISITORS = [["bacorn", "Bacorn"], ["sizzlet", "Sizzlet"], ["ravepup", "Ravepup"], ["coocall", "Coocall"], ["beaglet", "Beaglet"], ["hellocat", "Hellocat"], ["loadpillar", "Loadpillar"], ["bagelet", "Bagelet"]];
  let visitIn = (6 + Math.random() * 10) * 60, visitEl = null;   // seconds of play until the next one (the first comes sooner)
  function visit() {
    if (visitEl) return;
    const [id, name] = VISITORS[Math.floor(Math.random() * VISITORS.length)], rtl = Math.random() < .5;
    const v = document.createElement("button"); v.className = "visitor" + (rtl ? " rtl" : ""); v.setAttribute("aria-label", "A wild " + name + "!");
    v.innerHTML = `<img src="img/visitors/${id}.png" alt="" width="64" height="64"><span class="vb"></span>`;
    document.body.appendChild(v); visitEl = v;
    const bye = () => { if (visitEl === v) visitEl = null; v.remove(); };
    v.addEventListener("animationend", e => { if (e.animationName === "vwalk") bye(); });
    v.onclick = () => {
      if (v.classList.contains("met")) return;
      v.classList.add("met"); v.querySelector(".vb").textContent = "👋";
      say(`A wild ${name} wandered into the call from BACemon! It waved and walked off.`, "🐾");
      if (LS.get("bac-token")) BACStamps.claim("k_visit"); else toast("🐾 Log in to get a stamp for spotting visitors!");
      setTimeout(() => { v.classList.add("go"); setTimeout(bye, 1600); }, 1600);
    };
  }

  /* ---------- 📰 BAC News in the ticker line ---------- */
  const SHOWN = "ktca-news-shown";
  let newsIn = 4 * 60;
  async function newsLine() {
    const items = await BACStamps.news(), shown = new Set(JSON.parse(LS.get(SHOWN) || "[]")), fresh = items.filter(i => !shown.has(i.id) && Date.now() - (i.at || 0) < 3 * 86400e3);
    if (!fresh.length) return;
    const it = fresh[0]; shown.add(it.id); LS.set(SHOWN, JSON.stringify([...shown].slice(-80)));
    say("📰 BAC News: " + it.text, "📰");
  }

  // one clock for both: only counts while the page is open and nothing else is going on
  setInterval(() => {
    if (document.hidden || busyNow()) return;
    if ((visitIn -= 5) <= 0) { visitIn = (22 + Math.random() * 26) * 60; visit(); }
    if ((newsIn -= 5) <= 0) { newsIn = (11 + Math.random() * 8) * 60; newsLine().catch(() => {}); }
  }, 5000);

  window.ktcaCross = { visit, newsLine };   // (handy for testing)

})();
