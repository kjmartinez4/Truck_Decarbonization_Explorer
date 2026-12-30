/* Pages (Home, Explorer, Learn), two-level result tabs, Basic / All settings and the glossary search (v92).
   Runs after app.js and only drives what is shown: every control keeps its id and app.js does all the work.
   The URL hash is left alone: app.js keeps the shareable state there. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const tabs = document.querySelector(".tabs");
  if (!tabs) return;

  const REF = new Set(["glossary", "about", "faq"]);
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; };
  const sstore = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } return null; };
  const curTab = () => { const b = tabs.querySelector('button[role="tab"].on'); return b ? b.dataset.tab : "cost"; };
  const ready = () => !body.classList.contains("is-loading");

  /* ---------------- result categories ---------------- */
  const CAT = {
    "Cost": { label: "Cost", ico: "i-dollar", lead: "What each truck costs per ton-mile delivered, with and without a carbon price, and why the ranking differs from a cost per mile." },
    "Decision analysis": { label: "Decision analysis", ico: "i-gauge", lead: "Which inputs change the least-cost truck, and at what value, how certain the result is, and what replacing a fleet would cost." },
    "Environmental impacts": { label: "Environment", ico: "i-cloud", lead: "Life-cycle greenhouse gases, energy and water use, and air pollutants of each truck." },
    "Vehicle and operation": { label: "Vehicle & operation", ico: "i-truck", lead: "What the trucks cost to buy and are made of, how much freight they move, a day of operation, and how the technology improves over the years." },
    "Across scenarios": { label: "Across scenarios", ico: "i-layers", lead: "Your scenario next to others, and the least-cost truck in every scenario as the carbon price rises." },
  };
  const groups = [...tabs.querySelectorAll(".tab-group")];
  const groupOf = (t) => { const b = $("tabbtn-" + t); return b ? b.closest(".tab-group") : null; };
  const lastIn = new Map();
  const cats = document.createElement("div");
  cats.className = "tab-cats"; cats.setAttribute("role", "group"); cats.setAttribute("aria-label", "Result categories");
  const lead = document.createElement("p");
  lead.className = "tab-lead"; lead.setAttribute("aria-live", "polite");
  groups.forEach((g) => {
    if (g.querySelector("#tabbtn-about")) { g.classList.add("tg-ref"); return; }
    const name = (g.querySelector(".tab-glabel") || {}).textContent || "";
    const c = CAT[name.trim()] || { label: name.trim(), ico: "i-bars", lead: "" };
    const views = [...g.querySelectorAll('button[role="tab"]')];
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-pressed", "false");
    b.dataset.tip = `${c.lead} Views: ${views.map((v) => v.textContent.trim()).join(", ")}.`;
    b.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#${c.ico}"/></svg>${c.label}<span class="n" aria-hidden="true">${views.length}</span>`;
    b.addEventListener("click", () => {
      const t = lastIn.get(g) || views[0].dataset.tab;
      if (t !== curTab()) clickTab(t); else updateCats();
    });
    b._g = g; b._lead = c.lead;
    cats.appendChild(b);
  });
  // the categories and the views of the chosen one, in one box (the guided tour points at it)
  const host = tabs.parentNode;
  const nav = document.createElement("div");
  nav.className = "tab-nav";
  host.insertBefore(nav, tabs);
  nav.append(cats, tabs);

  function updateCats() {
    const g = groupOf(curTab());
    groups.forEach((x) => x.classList.toggle("tg-cur", x === g));
    [...cats.children].forEach((b) => {
      const on = b._g === g;
      b.setAttribute("aria-pressed", String(on));
      if (on) lead.textContent = b._lead;
    });
  }

  /* ---------------- pages ---------------- */
  let page = null, lastExplore = "cost", lastLearn = "glossary", pending = null, seen = curTab();
  function clickTab(t) {
    const b = $("tabbtn-" + t);
    if (!b) return;
    if (ready()) b.click(); else pending = t;
  }
  // charts drawn while their page was hidden keep a default size: make them measure their box again
  function refit() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!window.Plotly) return;
      document.querySelectorAll(".panel.on .js-plotly-plot").forEach((d) => { if (d.offsetParent && d.data) { try { window.Plotly.Plots.resize(d); } catch (e) { /* not drawn yet */ } } });
    }));
  }
  function setPage(p, opt) {
    const o = opt || {}, from = page, t = curTab();
    page = p;
    body.dataset.page = p;
    document.querySelectorAll(".pagenav-links [data-page]").forEach((b) => {
      if (b.dataset.page === p) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    sstore("truckExplorerPage", p);
    if (p === "learn" && !REF.has(t)) clickTab(lastLearn);
    else if (p === "explore" && REF.has(t)) clickTab(lastExplore);
    else if (p !== "home" && from === "home" && ready()) clickTab(t); // charts drawn while hidden: draw them again at their size
    updateCats();
    if (p !== "home") refit();
    if (o.scroll !== false && from !== null && from !== p) window.scrollTo({ top: 0, behavior: "auto" });
  }

  // follow tab changes made anywhere (tab buttons, links, the guided tour, a shared link)
  new MutationObserver(() => {
    const t = curTab();
    if (t === seen) return;
    seen = t;
    if (REF.has(t)) { lastLearn = t; if (page === "explore") setPage("learn", { scroll: false }); }
    else {
      lastExplore = t;
      const g = groupOf(t); if (g) lastIn.set(g, t);
      if (page === "learn") setPage("explore", { scroll: false });
    }
    updateCats();
  }).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["class"] });

  // when the data has loaded: run a click that came too early, and draw the visible charts at their size
  new MutationObserver(() => {
    if (!ready()) return;
    if (pending) { const t = pending; pending = null; clickTab(t); }
    else if (page === "learn" && !REF.has(curTab())) clickTab(lastLearn);
    else if (page === "explore" && REF.has(curTab())) clickTab(lastExplore);
    updateCats();
  }).observe(body, { attributes: true, attributeFilter: ["class"] });

  /* ---------------- Basic / All settings ---------------- */
  const KEEP = new Set(["Energy prices", "Carbon price & GHG boundary", "Powertrains and pathways shown"]);
  const steps = document.querySelectorAll(".controls > .step");
  const step2 = steps[1];
  let nHidden = 0;
  if (step2) {
    const kids = [...step2.children];
    kids.forEach((el) => {
      if (el.tagName === "DETAILS") {
        const t = (el.querySelector(".sum-t") || {}).textContent || "";
        if (!KEEP.has(t.trim())) { el.classList.add("adv"); nHidden++; }
      }
    });
    kids.forEach((el, i) => {
      if (!el.classList.contains("grp")) return;
      let all = true;
      for (let j = i + 1; j < kids.length && !kids[j].classList.contains("grp") && !kids[j].classList.contains("actions"); j++) {
        if (kids[j].tagName === "DETAILS" && !kids[j].classList.contains("adv")) all = false;
      }
      if (all) el.classList.add("adv");
    });
    const intro = step2.querySelector(":scope > p.hint");
    if (intro) intro.classList.add("adv");
  }
  ["mineBox", "reportBtn", "recordBtn"].forEach((id) => { const el = $(id); if (el) el.classList.add("adv"); });
  if ($("mineBox")) nHidden++;
  document.querySelectorAll(".controls .saved-box").forEach((el) => el.classList.add("adv"));

  const hint = $("modeHint");
  // inputs changed from the study defaults that Basic hides (the same test as the settings record, from app.js)
  let hiddenCh = [], chTimer = 0;
  const advTitles = new Set([...document.querySelectorAll(".controls details.adv > summary .sum-t")].map((s) => s.textContent.trim()));
  const isHiddenRow = (r) => { const el = r.key ? document.getElementById(r.key) : null; return el ? !!el.closest(".adv") : advTitles.has(String(r.sec || "").split(" › ")[0].trim()); };
  const escA = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function renderHint() {
    if (!hint) return;
    const basic = body.classList.contains("basic");
    hint.hidden = !basic;
    if (!basic) { hint.innerHTML = ""; return; }
    const n = hiddenCh.length;
    const more = `<button type="button" data-mode="all" data-tip="${nHidden} more groups: operations, fuel delivery, labor, truck costs, economics, electricity, emission factors, your own truck and more. Values set there still apply.">Show all ${nHidden} more</button>`;
    const list = hiddenCh.slice(0, 8).map((r) => `${String(r.sec || "").split(" › ")[0]} › ${r.label}: ${r.value} (study: ${r.def})`).join("; ") + (n > 8 ? `; and ${n - 8} more` : "") + ".";
    hint.innerHTML = n ? `<span class="mode-ch" tabindex="0" data-tip="${escA(list)}">${n} changed ${n === 1 ? "input is" : "inputs are"} hidden and still ${n === 1 ? "applies" : "apply"}.</span> ${more}` : `Main settings only. ${more}`;
  }
  function refreshChanged() {
    clearTimeout(chTimer);
    chTimer = setTimeout(() => {
      if (!body.classList.contains("basic") || body.classList.contains("touring") || !ready()) return;
      const a = document.activeElement; // not while a box is being typed in: wait until it is left
      if (a && a.closest && a.closest(".controls") && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { a.addEventListener("blur", refreshChanged, { once: true }); return; }
      const api = window.TRUCK_EXPLORER;
      try { hiddenCh = api && api.changedInputs ? api.changedInputs().filter(isHiddenRow) : []; } catch (e) { hiddenCh = []; }
      renderHint();
    }, 150);
  }
  const calcStatus = $("calcStatus"); // after every change of the settings ("Settings changed", a reset) and every calculation
  if (calcStatus) new MutationObserver(() => { if (!/^Calculating/.test(calcStatus.textContent)) refreshChanged(); }).observe(calcStatus, { childList: true, characterData: true, subtree: true });
  function setMode(m, save) {
    const basic = m !== "all";
    body.classList.toggle("basic", basic);
    document.querySelectorAll(".mode-switch [data-mode]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.mode === "basic") === basic)));
    renderHint();
    if (basic) refreshChanged();
    if (save) store("truckExplorerMode", basic ? "basic" : "all");
  }

  /* ---------------- clicks ---------------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest ? e.target : null;
    if (!el) return;
    const pg = el.closest("button[data-page]"); // not <body data-page>, which holds the current page
    if (pg) { e.preventDefault(); setPage(pg.dataset.page); return; }
    const md = el.closest("[data-mode]");
    if (md && md.closest(".mode-box")) { setMode(md.dataset.mode, true); return; }
    const go = el.closest("[data-go]");
    if (go && !go.closest(".tour")) {
      if (page !== "explore") setPage("explore", { scroll: false });
      if (go.dataset.go === "mine") setMode("all", true);
      return;
    }
    if (el.closest("#staNoteGo, #boxNoteGo")) { setMode("all", true); return; }
    if (el.closest("#tourBtn")) { if (page === "home") setPage("explore", { scroll: false }); return; }
    const skip = el.closest("a.skip");
    if (skip) { // move focus without touching the URL hash, which holds the view's settings
      e.preventDefault();
      if (page === "home") setPage("explore", { scroll: false });
      const r = $("results"); if (r) { r.focus({ preventScroll: true }); r.scrollIntoView({ block: "start" }); }
      return;
    }
    const gl = el.closest("[data-gl]");
    if (gl) { const s = $(gl.dataset.gl); if (s) s.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
  }, true);

  /* ---------------- guided tour: all settings while it runs, then the reader's choice again ---------------- */
  let tourEl = null, modeBeforeTour = null;
  const syncTour = () => {
    const on = !!tourEl && !tourEl.hidden;
    if (on === body.classList.contains("touring")) return;
    if (on) { modeBeforeTour = body.classList.contains("basic") ? "basic" : "all"; setMode("all", false); }
    body.classList.toggle("touring", on);
    if (!on && modeBeforeTour) { setMode(modeBeforeTour, false); modeBeforeTour = null; }
    if (on && page === "home") setPage("explore", { scroll: false });
    updateCats();
    refit();
  };
  const watchTour = (t) => {
    tourEl = t;
    new MutationObserver(syncTour).observe(t, { attributes: true, attributeFilter: ["hidden"] });
    syncTour(); // the tour opens in the same moment it is made
  };
  new MutationObserver((ms) => {
    if (tourEl) return;
    for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains("tour")) { watchTour(n); return; }
  }).observe(body, { childList: true });

  /* ---------------- glossary search ---------------- */
  const q = $("glSearch");
  if (q) {
    const items = [...document.querySelectorAll("#tab-glossary .gl-item")];
    const grps = [...document.querySelectorAll("#tab-glossary .gl-group")];
    const count = $("glCount"), empty = $("glEmpty");
    const run = () => {
      const s = q.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !s || it.textContent.toLowerCase().includes(s); it.hidden = !hit; if (hit) n++; });
      grps.forEach((g) => { g.hidden = !g.querySelector(".gl-item:not([hidden])"); });
      if (count) count.textContent = s ? `${n} of ${items.length} terms match “${q.value.trim()}”.` : `${items.length} terms.`;
      if (empty) empty.hidden = n > 0;
    };
    q.addEventListener("input", run);
    run();
  }

  /* ---------------- fewer words on screen ---------------- */
  document.querySelectorAll(".can-do button").forEach((b) => { const sm = b.querySelector("small"); if (sm && !b.dataset.tip) b.dataset.tip = sm.textContent.trim() + "."; });
  // long notes show one line; a click opens the rest
  const LONG = "#banner, .panel .caption";
  const isLong = (el) => el.scrollHeight > el.clientHeight + 2 || el.classList.contains("open");
  const mark = () => document.querySelectorAll(LONG).forEach((el) => {
    // on one line the summary's line break becomes a separator
    el.querySelectorAll("br").forEach((br) => { if (!(br.nextSibling && br.nextSibling.classList && br.nextSibling.classList.contains("br-sep"))) { const s = document.createElement("span"); s.className = "br-sep"; s.textContent = " · "; br.after(s); } });
    el.classList.toggle("clamp-more", isLong(el));
    if (!el.hasAttribute("tabindex")) { el.tabIndex = 0; el.setAttribute("role", "button"); }
    el.setAttribute("aria-expanded", String(el.classList.contains("open")));
  });
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest(LONG);
    if (!el || e.target.closest("a, button, abbr, input, select")) return;
    el.classList.toggle("open"); mark();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.matches && e.target.matches(LONG) ? e.target : null;
    if (el) { e.preventDefault(); el.classList.toggle("open"); mark(); }
  });
  let markQueued = false;
  const queueMark = () => { if (markQueued) return; markQueued = true; requestAnimationFrame(() => { markQueued = false; mark(); }); };
  new MutationObserver(queueMark).observe(host, { childList: true, subtree: true, characterData: true });
  window.addEventListener("resize", queueMark);

  /* ---------------- start ---------------- */
  const linked = location.hash.length > 1;
  setMode(store("truckExplorerMode") || (linked ? "all" : "basic"), false);
  const start = linked ? (REF.has(curTab()) ? "learn" : "explore") : (sstore("truckExplorerPage") || "home");
  setPage(["home", "explore", "learn"].includes(start) ? start : "home", { scroll: false });
})();
