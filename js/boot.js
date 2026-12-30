// Loaded first, before the deferred scripts. If one of the site's scripts cannot be loaded, the loading message says so.
// (Replaces an inline onerror attribute, which the page's Content-Security-Policy does not allow.)
document.addEventListener("error", (e) => {
  const s = e.target;
  if (!s || s.tagName !== "SCRIPT" || !/\/js\/[a-z0-9.-]+\.js/.test(s.src || "")) return;
  const t = document.getElementById("loadTitle"), x = document.getElementById("loadText");
  if (t) t.textContent = "The page could not be loaded.";
  if (x) x.textContent = "Check your connection and reload the page.";
}, true);

// The data start downloading with the scripts, not after them: js/app.js init() fetches the same addresses and gets these
// responses. Only from a web server; a page opened from the disk cannot fetch and reads data/*.js instead.
(() => {
  if (location.protocol === "file:") return;
  const v = ((document.currentScript && document.currentScript.src.match(/[?&]v=(\w+)/)) || [])[1];
  for (const n of ["results", "ops", "vehicles", "lca", "ghg_species", "elec_mix", "outlook", "dayplan", "platoon", "hub"]) {
    const l = Object.assign(document.createElement("link"), { rel: "preload", as: "fetch", href: `data/${n}.json${v ? "?v=" + v : ""}` });
    l.crossOrigin = "anonymous";
    document.head.appendChild(l);
  }
})();
