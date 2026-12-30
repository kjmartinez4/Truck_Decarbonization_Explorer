/* Break-even, sensitivity, Monte Carlo and fleet cash-flow calculations of the explorer.

   Every analysis re-runs the explorer's own cost model (js/model.js, js/ops.js) with some inputs changed, starting from the
   user's settings. An input change is one of
     { f }: multiplier on the value in use;   { u }: energy price position, -1 low, 0 medium, +1 high price case;
     { n }: component cost between Program Success (0) and No Program (1);   { v }: a value (stop overhead, hours).
   env (made by js/app.js): { meta, spec, p, V0, groups, range, rates, econ, duty, isA }
     spec: duty-cycle engine spec, p: cost parameters, V0: the engine view of the current settings (or null),
     groups: Map option -> study records, range: "best" or miles, econ: current discount rate, resale decline, insurance,
     maintenance multiplier, keep(records): those feasible at the station spacing, or absent, isA(record): the selected truck (purchase-price break-even).
   The ranges are those of SI Table D1 (Monte Carlo parameters) and APEN_revision/model_v2/sensitivity/sa_core.py. */
(function (root) {
  "use strict";
  const T = () => root.TCO, O = () => root.TruckOps;
  const G = { e: "Energy prices", t: "Truck costs", c: "Economic parameters", o: "Operations" };
  const CASE = "Low, medium and high price cases";
  // k: input; fam: fuel family; si: range in the SI (case: price cases; np: Program Success to No Program unit cost;
  // [low, high, study value]; route: route-length range); be: break-even bounds, as multiples of the value in use;
  // own: 1 = the range is an assumption of the study (no outside source); pm 0: not in the uniform +/- chart
  const PARAMS = [
    { k: "diesel", g: "e", lab: "Diesel price", fam: "diesel", si: "case", be: [0, 5], basis: CASE + " (EIA Annual Energy Outlook oil price cases)" },
    { k: "elec", g: "e", lab: "Charging price", fam: "electricity", si: "case", be: [0, 5], basis: "Advanced, central and conservative charging costs (Ledna et al., 2024)" },
    { k: "cng", g: "e", lab: "Natural gas price (CNG and RNG)", fam: "cng", si: "case", be: [0, 5], basis: CASE },
    { k: "h2", g: "e", lab: "Hydrogen price (delivered)", fam: "hydrogen", be: [0, 5], pm: 0 },
    { k: "h2p", g: "e", lab: "Hydrogen production cost", fam: "hydrogen", si: "case", be: [0, 5], basis: CASE + " (NETL, NREL ATB, wind electrolysis)" },
    { k: "h2d", g: "e", lab: "Hydrogen delivery cost", fam: "hydrogen", si: "case", be: [0, 5], basis: CASE + " (HDSAM)" },
    { k: "h2s", g: "e", lab: "Hydrogen station cost", fam: "hydrogen", si: "case", be: [0, 5], basis: CASE + " (Bracci et al., 2024; HDRSAM learning)" },
    { k: "meoh", g: "e", lab: "Methanol price", fam: "methanol", si: "case", be: [0, 5], basis: CASE },
    { k: "nh3", g: "e", lab: "Ammonia price", fam: "ammonia", si: "case", be: [0, 5], basis: CASE },
    { k: "price", g: "t", lab: "Purchase price", be: [0, 5], sel: 1 },
    { k: "batt", g: "t", lab: "Battery cost", x: "b", si: "np", be: [0, 5], basis: "Program Success to No Program (T3CO technology cost bounds)" },
    { k: "fc", g: "t", lab: "Fuel cell cost", x: "f", si: "np", be: [0, 5], basis: "Program Success to No Program (T3CO technology cost bounds)" },
    { k: "tank", g: "t", lab: "Hydrogen storage cost", x: "s", si: "np", be: [0, 5], basis: "Program Success to No Program (T3CO technology cost bounds)" },
    { k: "motor", g: "t", lab: "Motor and power electronics cost", x: "m", si: "np", be: [0, 5], basis: "Program Success to No Program (T3CO technology cost bounds)" },
    { k: "engine", g: "t", lab: "Engine cost", x: "e", be: [0, 5] },
    { k: "glider", g: "t", lab: "Glider cost", x: "gl", be: [0, 5] },
    { k: "kit", g: "t", lab: "Autonomy kit cost", x: "kit", be: [0, 10] },
    { k: "labor", g: "c", lab: "Labor rate", si: [34.3, 57.2, 40.05], be: [0, 5], basis: "Driver wage and benefit costs (ATRI, 2024)" },
    { k: "rem", g: "c", lab: "Trucks per remote operator", si: [5, 20, 10], be: [0.1, 10], own: 1, basis: "Around the base of 10 trucks" },
    { k: "disc", g: "c", lab: "Discount rate", si: [0.03, 0.07, 0.05], be: [0.1, 3], own: 1, basis: "Around the base of 5%" },
    { k: "gamma", g: "c", lab: "Resale value decline", si: [0.08, 0.12, 0.10], be: [0, 3], own: 1, basis: "Around the base of 10%/yr" },
    { k: "bcd", g: "c", lab: "Battery cycle life, charge-depleting", si: [3000, 6000, 4000], be: [0.2, 5], basis: "3,000 to 6,000 equivalent full cycles" },
    { k: "bcs", g: "c", lab: "Battery cycle life, charge-sustaining", si: [5000, 20000, 10000], be: [0.2, 5], basis: "5,000 to 20,000 equivalent full cycles" },
    { k: "fcl", g: "c", lab: "Fuel-cell stack life", fam: "hydrogen", si: [0.6, 1.4, 1], be: [0.2, 5], basis: "Base ±40%" },
    { k: "gl", g: "c", lab: "Glider life", si: [1.0e6, 1.5e6, 1.2e6], be: [0.5, 2], own: 1, basis: "Around the base of 1.2 million miles" },
    { k: "ins", g: "c", lab: "Insurance", be: [0, 5] },
    { k: "mr", g: "c", lab: "Maintenance and repair", be: [0, 5] },
    { k: "dispatch", g: "o", lab: "Dispatch fraction", si: [0.5, 1, 1], be: [0.3, 1], basis: "Demand-limited utilization (VIUS 2021 new-truck mileage)" },
    { k: "route", g: "o", lab: "Route length", si: "route", be: [0.5, 1.5], own: 1, basis: "Route-length ranges of the study" },
    { k: "load", g: "o", lab: "Load weight", be: [0.3, 3] },
    { k: "dwell", g: "o", lab: "Dwell time", si: [0.5, 1.5, 1], be: [0, 5], own: 1, basis: "Base ±50%" },
    { k: "handling", g: "o", lab: "Loading and unloading time", si: [0.75, 1.5, 1], be: [0, 5], own: 1, basis: "Base −25% to +50%" },
    { k: "toh", g: "o", lab: "En-route stop overhead", si: "toh", be: [0, 6], own: 1, basis: "Around the bases of 5 minutes and, in long-haul service, 6 minutes" },
    { k: "depot", g: "o", lab: "Depot charger power", fam: "electricity", si: [150, 350, 250], be: [0.2, 4], own: 1, basis: "Around the base of 250 kW" },
    { k: "mw", g: "o", lab: "Megawatt charging power", fam: "electricity", si: [0.7, 1.3, 1], be: [0.2, 4], own: 1, basis: "Base ±30%" },
    { k: "h2r", g: "o", lab: "Hydrogen dispensing rate", fam: "hydrogen", si: [0.7, 1.3, 1], be: [0.2, 4], own: 1, basis: "Base ±30%" },
  ];
  const BY = Object.fromEntries(PARAMS.map((d) => [d.k, d]));
  const FAM_KEY = { diesel: "diesel", cng: "cng", methanol: "meoh", ammonia: "nh3", electricity: "elec" };
  const OPS = new Set(["bcd", "bcs", "fcl", "gl", "dispatch", "route", "load", "dwell", "handling", "toh", "depot", "mw", "h2r"]);
  const LIFE = { bcd: "cd", bcs: "cs", fcl: "fc" }; // life multipliers of the engine (js/ops.js)
  const CI = { l: 0, m: 1, h: 2 }, H2KG = 33.7 / 1.019;

  const tri = (q) => (q < 0.5 ? Math.sqrt(2 * q) - 1 : 1 - Math.sqrt(2 * (1 - q))); // symmetric triangular on [-1, 1]
  const routeW = (duty) => (duty === "Long-Haul" ? 0.4 : 0.5); // route-length ranges: base +/- 40% long-haul, +/- 50% otherwise
  // the SI range of an input at quantile q (0 to 1)
  function atQuantile(d, q, duty) {
    if (d.si === "case") return { u: tri(q) };
    if (d.si === "np") return { n: q };
    if (d.si === "route") return { f: 1 + routeW(duty) * tri(q) };
    if (d.si === "toh") return { v: 0.05 + q * 0.15 };
    return { f: (d.si[0] + q * (d.si[1] - d.si[0])) / d.si[2] };
  }
  // its low and high ends
  function ends(d, duty) {
    if (d.si === "case") return [{ u: -1 }, { u: 1 }];
    return [atQuantile(d, 0, duty), atQuantile(d, 1, duty)];
  }

  /* ---------- energy prices ---------- */
  const pick = (v, a, c) => (v.f != null ? v.f : a[c] > 0 ? (v.u >= 0 ? a[1] + v.u * (a[2] - a[1]) : a[1] + v.u * (a[1] - a[0])) / a[c] : 1);
  // discounted production, delivery and station cost of hydrogen over the ownership years, [low, medium, high] each
  const _h2 = new Map();
  function h2Parts(meta, r) {
    const key = T().priceSeries(r), n = r.own || meta.ownership_years, i = r.disc != null ? r.disc : meta.discount_rate, k = [key, r.y, n, i].join("|");
    if (_h2.has(k)) return _h2.get(k);
    const pk = key.split("|")[0], S = meta.price_series_usd_per_kwh[key], D = meta.paper_h2_deliv_usd_per_kg[pk], Q = meta.paper_h2_station_usd_per_kg[pk];
    const at = (t, y) => { const ks = Object.keys(t).map(Number); return t[String(Math.min(Math.max(y, Math.min(...ks)), Math.max(...ks)))]; };
    const o = { p: [0, 0, 0], d: [0, 0, 0], s: [0, 0, 0] };
    for (let t = 1; t <= n; t++) {
      const y = r.y + t - 1, b = Math.pow(1 + i, -t), a = at(S, y), d = at(D, y), s = at(Q, y);
      for (let c = 0; c < 3; c++) { o.d[c] += b * d[c]; o.s[c] += b * s[c]; o.p[c] += b * (a[c] * H2KG - d[c] - s[c]); }
    }
    _h2.set(k, o);
    return o;
  }
  // hydrogen production, delivery and station cost of record r in one year, $/kg, price case c (0 low, 1 medium, 2 high)
  function h2At(meta, r, y, c) {
    const key = T().priceSeries(r), pk = key.split("|")[0], at = (t) => { const ks = Object.keys(t).map(Number); return t[String(Math.min(Math.max(y, Math.min(...ks)), Math.max(...ks)))][c]; };
    const d = at(meta.paper_h2_deliv_usd_per_kg[pk]), s = at(meta.paper_h2_station_usd_per_kg[pk]);
    return { p: at(meta.price_series_usd_per_kwh[key]) * H2KG - d - s, d, s };
  }
  // multipliers of a record's fuel cost, charging cost and fuel-delivery change, for the price settings es
  function eScale(meta, es) {
    return (r, cc) => {
      const c = CI[cc], fam = T().fuelFamily(T().basePt(r)), el = [r.eel_l, r.eel_m, r.eel_h], fu = [r.e_l - el[0], r.e_m - el[1], r.e_h - el[2]];
      const fe = es.elec ? pick(es.elec, el, c) : 1;
      if (fam === "electricity") return [es.elec ? pick(es.elec, fu, c) : 1, fe, 1];
      if (fam === "hydrogen") {
        const all = es.h2 ? es.h2.f : 1;
        if (!es.h2p && !es.h2d && !es.h2s) return [all, fe, all];
        const P = h2Parts(meta, r);
        let a = 0, b = 0;
        for (const [k, s] of [["p", es.h2p], ["d", es.h2d], ["s", es.h2s]]) { a += P[k][c] * (s ? pick(s, P[k], c) : 1); b += P[k][c]; }
        return [all * a / b, fe, all * (es.h2d && es.h2d.f != null ? es.h2d.f : 1)];
      }
      const v = es[FAM_KEY[fam]];
      return v ? [pick(v, fu, c), fe, v.f != null ? v.f : 1] : [1, fe, 1];
    };
  }
  // multiplier of a component cost of study record r (g: b battery, f fuel cell, s tank, m motor, e engine)
  function partMult(r, g, x) {
    const v = x && x[g];
    if (!v) return 1;
    if (v.f != null) return v.f;
    // v105 trucks: their parent's battery and motor costs; v116 (audit 2026-12-27): the fuel cell (f) and hydrogen tank (s) of
    // the plug-in fuel-cell trucks are those of their fuel-cell truck (v115 looked them up under PHET, which has neither: no variation)
    const P = T().archPt ? ((g === "f" || g === "s") ? T().fuelPt(r.pt) : T().archPt(r.pt)) : r.pt;
    const a = root.SENS_RATES && root.SENS_RATES[[r.t, r.y, P].join("|")], q = a && a[g];
    if (!q) return 1;
    const own = r.succ === "Program Success" ? q[1] : q[0];
    return own > 0 ? (q[1] + v.n * (q[0] - q[1])) / own : 1;
  }

  /* ---------- one evaluation ---------- */
  // the model inputs with the changes st = { input: change }: { spec, p, ops: whether the duty cycles must be re-run }
  function perturb(env, st) {
    const spec = Object.assign({}, env.spec, { q: Object.assign({}, env.spec.q) }), q = spec.q, p = Object.assign({}, env.p), es = {}, x = {}, econ = {};
    let ops = false;
    const mul = (o, k, f) => { if (o[k] != null) o[k] *= f; };
    for (const k in st) {
      const v = st[k], d = BY[k];
      if (d.g === "e") es[k] = v;
      else if (d.x) { x[d.x] = v; ops = true; }
      else if (k === "price") { const c0 = env.p.c0Mult; p.c0Mult = (r) => (c0 ? c0(r) : 1) * (env.isA(r) ? v.f : 1); }
      else if (k === "labor") { mul(p, "laborRateHr", v.f); mul(p, "laborRateMi", v.f); mul(p, "supervisorRateHr", v.f); mul(p, "dslLabPerMi", v.f); }
      else if (k === "rem") p.remoteRatio *= v.f;
      else if (k === "disc") { spec.disc = env.econ.disc * v.f; ops = true; }
      else if (k === "gamma") { spec.rvg = env.econ.gamma * v.f; ops = true; }
      else if (k === "ins") { econ.ins = env.econ.ins * v.f; mul(p, "insDriverless", v.f); }
      else if (k === "mr") econ.mrMult = env.econ.mr * v.f;
      else {
        ops = true;
        if (k === "gl") spec.gl = 1.2e6 * v.f;
        else if (LIFE[k]) spec.life = Object.assign({}, spec.life, { [LIFE[k]]: v.f });
        else if (k === "route") spec.routeX = v.f;
        else if (k === "load") spec.loadX = v.f; // offered only where freight is not at the legal weight already
        else if (k === "dispatch") q.dispatch = Math.min(1, (q.dispatch == null ? 1 : q.dispatch) * v.f);
        else if (k === "dwell") q.dwell = (q.dwell == null ? 1 : q.dwell) * v.f;
        else if (k === "handling") { q.load = (q.load == null ? 1 : q.load) * v.f; q.unload = (q.unload == null ? 1 : q.unload) * v.f; }
        else if (k === "toh") { if (v.v == null) q.tohX = Math.max(1e-6, v.f); else if (q.toh == null) q.toh = v.v; else q.tohV = v.v; } // hours; a typed stop overhead changes in proportion to the case's own base (5 min; long-haul 6 min)
        else if (k === "depot") q.depotX = v.f;
        else if (k === "mw") q.mwX = v.f;
        else if (k === "h2r") q.h2X = v.f;
      }
    }
    if (Object.keys(x).length) spec.cost = Object.assign({}, spec.cost, { x });
    if (Object.keys(econ).length) p.econ = Object.assign({}, p.econ, econ);
    if (Object.keys(es).length) p.eScale = eScale(env.meta, es);
    return { spec, p, ops };
  }
  // the trucks that remain under the station spacing (env.keep, js/app.js)
  const kept = (env, rows) => (env.keep ? env.keep(rows) : rows);
  // cost and design range of the options keys under the changes st: Map option -> { total, range, sel }
  function evaluate(env, st, keys) {
    const { spec, p, ops } = perturb(env, st), V = ops ? O().viewOnce(spec) : env.V0, out = new Map();
    for (const k of keys) {
      const g = env.groups.get(k);
      if (!g) continue;
      const c = T().optionCost(env.meta, kept(env, V ? g.map(V) : g), p, env.range);
      // the cost of carbon at the user's carbon price
      if (c && p.carbonPrice > 0) c.total += p.carbonPrice * T().wmedian(c.sel.map((x) => T().carbonGhg(env.meta, x[0], p)), c.sel.map((x) => x[0].n)) / 1e6;
      if (c && Number.isFinite(c.total)) out.set(k, c);
    }
    return out;
  }
  const cheapest = (m) => { let b = null; for (const [k, c] of m) if (!b || c.total < m.get(b).total) b = k; return b; };

  /* ---------- break-even ---------- */
  const GRID = [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.8, 0.88, 0.95, 1, 1.05, 1.12, 1.2, 1.35, 1.5, 1.75, 2, 2.5, 3, 4, 5, 7, 10];
  // multiplier nearest to 1 in [lo, hi] at which fn crosses zero, or null; `flat` when fn never moves
  function solve(fn, lo, hi) {
    const y0 = fn(1), pts = GRID.filter((f) => f > lo && f < hi).concat([lo, hi]).filter((f) => f !== 1).sort((a, b) => a - b);
    let moved = false;
    const side = (fs) => {
      let a = 1, ya = y0;
      for (const f of fs) {
        const y = fn(f);
        if (!Number.isFinite(y)) break; // a truck is infeasible from here on
        if (Math.abs(y - y0) > 1e-12 + 1e-9 * Math.abs(y0)) moved = true;
        if (Number.isFinite(y) && Math.sign(y) !== Math.sign(ya)) {
          let b = f, yb = y;
          for (let i = 0; i < 30 && Math.abs(b - a) > 1e-5; i++) {
            let m = i % 3 === 2 ? (a + b) / 2 : a - ya * (b - a) / (yb - ya); // false position with a bisection every third step
            if (!(m > Math.min(a, b) && m < Math.max(a, b))) m = (a + b) / 2;
            const ym = fn(m);
            if (Math.sign(ym) === Math.sign(ya)) { a = m; ya = ym; } else { b = m; yb = ym; }
            if (ym === 0) return m;
          }
          return b;
        }
        a = f; ya = y;
      }
      return null;
    };
    const dn = side(pts.filter((f) => f < 1).reverse()), up = side(pts.filter((f) => f > 1));
    const f = dn == null ? up : up == null ? dn : 1 - dn < up - 1 ? dn : up;
    return { f, flat: !moved };
  }

  /* ---------- Monte Carlo ---------- */
  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // Latin hypercube: n draws of the inputs list, as [{ input: quantile }, ...]
  function lhs(n, list, seed) {
    const R = rng(seed || 20261211), out = Array.from({ length: n }, () => ({}));
    for (const d of list) {
      const perm = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
      for (let i = 0; i < n; i++) out[i][d.k] = (perm[i] + R()) / n;
    }
    return out;
  }
  const quantile = (a, q) => { const h = (a.length - 1) * q, i = Math.floor(h); return i + 1 < a.length ? a[i] + (h - i) * (a[i + 1] - a[i]) : a[i]; };

  /* ---------- user ranges and distributions of the Monte Carlo analysis ----------
     A user setting of an input: { on, dist, lo, ml, hi, sc }. dist: "uni" uniform, "tri" triangular, "pert" Beta-PERT,
     "norm" normal with its mean at ml and standard deviation (hi - lo) / 4, cut at lo and hi. sc: "pct" = percent change
     from the value in use; "n" = the study scale of the input: price case (-1 low, 0 medium, +1 high), Program Success (0)
     to No Program (1), or minutes (stop overhead). Inputs without a user setting keep the SI range (atQuantile). */
  const MC_EXTRA = ["engine", "glider", "kit", "ins", "mr"]; // no range in the SI: off unless the user sets one
  const MC_LIST = PARAMS.filter((d) => d.si).concat(MC_EXTRA.map((k) => BY[k])); // fixed order: the draws of the SI inputs do not change
  const NATIVE = { case: { lo: -1, hi: 1, unit: "price case" }, np: { lo: 0, hi: 1, unit: "cost position" }, toh: { lo: 0, hi: 60, unit: "min" } };
  const PCT = { lo: -95, hi: 400 };
  // the SI range of input d in the setting form
  function mcDefault(d, duty) {
    if (!d.si) return { on: false, dist: "uni", lo: -20, ml: 0, hi: 20, sc: "pct" };
    if (d.si === "case") return { on: true, dist: "tri", lo: -1, ml: 0, hi: 1, sc: "n" };
    if (d.si === "np") return { on: true, dist: "uni", lo: 0, ml: 0.5, hi: 1, sc: "n" };
    if (d.si === "toh") return { on: true, dist: "uni", lo: 3, ml: 7.5, hi: 12, sc: "n" };
    if (d.si === "route") { const w = 100 * routeW(duty); return { on: true, dist: "tri", lo: -w, ml: 0, hi: w, sc: "pct" }; }
    const [a, b, m] = d.si;
    return { on: true, dist: "uni", lo: 100 * (a / m - 1), ml: 0, hi: 100 * (b / m - 1), sc: "pct" };
  }
  // bounds of a setting's values
  const mcBounds = (d, sc) => (sc === "n" && NATIVE[d.si] ? NATIVE[d.si] : PCT);
  // a user setting made valid, or null when it is not a setting of d
  function mcClean(d, s, duty) {
    if (!d || !s || typeof s !== "object") return null;
    const def = mcDefault(d, duty), sc = s.sc === "n" && NATIVE[d.si] ? "n" : "pct", B = mcBounds(d, sc);
    const num = (v, x) => (Number.isFinite(Number(v)) && v !== "" && v != null ? Math.max(B.lo, Math.min(B.hi, Number(v))) : x);
    const same = sc === def.sc;
    let lo = num(s.lo, same ? def.lo : sc === "n" ? B.lo : -20), hi = num(s.hi, same ? def.hi : sc === "n" ? B.hi : 20);
    if (hi < lo) [lo, hi] = [hi, lo];
    const ml = Math.max(lo, Math.min(hi, num(s.ml, same ? def.ml : (lo + hi) / 2)));
    return { on: s.on !== false && s.on !== 0, dist: ["uni", "tri", "pert", "norm"].includes(s.dist) ? s.dist : def.dist, lo, ml, hi, sc };
  }
  // inverse cumulative distribution of a setting at quantile q
  const _grid = new Map();
  function invCdf(s, q) {
    const { lo, ml, hi } = s, w = hi - lo;
    if (!(w > 0)) return lo;
    if (s.dist === "uni") return lo + q * w;
    if (s.dist === "tri") { const c = (ml - lo) / w; return q < c ? lo + Math.sqrt(q * w * (ml - lo)) : hi - Math.sqrt((1 - q) * w * (hi - ml)); }
    // Beta-PERT and cut normal: cumulative distribution on a grid of 2,000 steps, inverted by linear interpolation
    const key = [s.dist, lo, ml, hi].join("|");
    let G = _grid.get(key);
    if (!G) {
      const n = 2000, a = 1 + 4 * (ml - lo) / w, b = 1 + 4 * (hi - ml) / w, sd = w / 4;
      const pdf = s.dist === "pert" ? (x) => { const z = (x - lo) / w; return z <= 0 || z >= 1 ? 0 : Math.pow(z, a - 1) * Math.pow(1 - z, b - 1); } : (x) => Math.exp(-0.5 * Math.pow((x - ml) / sd, 2));
      const X = Array.from({ length: n + 1 }, (_, i) => lo + w * i / n), C = [0];
      for (let i = 1; i <= n; i++) C.push(C[i - 1] + (pdf(X[i - 1]) + pdf(X[i])) / 2);
      G = { X, C: C.map((v) => v / C[n]) };
      if (_grid.size > 200) _grid.clear();
      _grid.set(key, G);
    }
    const { X, C } = G;
    let a = 0, b = C.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (C[m] < q) a = m; else b = m; }
    return C[b] > C[a] ? X[a] + (q - C[a]) / (C[b] - C[a]) * (X[b] - X[a]) : X[a];
  }
  // the change of input d at quantile q under the user setting s (null: the SI range)
  function mcAt(d, s, q, duty) {
    if (!s) return d.si ? atQuantile(d, q, duty) : null;
    if (!s.on) return null;
    const x = invCdf(s, q);
    if (s.sc === "pct") return { f: Math.max(0, 1 + x / 100) };
    if (d.si === "case") return { u: x };
    if (d.si === "np") return { n: x };
    return { v: x / 60 }; // stop overhead, minutes to hours
  }

  /* ---------- fleet cash flow ---------- */
  // Yearly costs of one truck of option k at the current settings, whose present value is its TA-TCO x its discounted
  // ton-miles: { T, range, total ($/ton-mile), pvtm, tm (ton-miles a year), buy ($), resale ($ in year T), flow: {item: [$ by year]} }
  function cashflow(env, k) {
    const g = env.groups.get(k);
    if (!g) return null;
    const meta = env.meta, p = env.p, TT = T(), c = TT.optionCost(meta, kept(env, env.V0 ? g.map(env.V0) : g), p, env.range);
    if (!c) return null;
    const rows = c.sel.map((x) => x[0]), ws = rows.map((r) => r.n), N = ws.reduce((a, b) => a + b, 0), med = (f) => TT.wmedian(rows.map(f), ws);
    const n = (env.spec && env.spec.own) || meta.ownership_years, beta = (t) => Math.pow(1 + env.econ.disc, -t);
    const comps = {};
    for (const [ck] of TT.COST_COMPONENTS) comps[ck] = TT.wmedian(c.sel.map((x) => x[1][ck]), ws);
    const insv = Math.min(comps.ins, TT.wmedian(c.sel.map((x) => x[1].insv || 0), ws)); // insurance on the value of the truck
    const pvtm = med((r) => TT.pvTm(meta, r, p)), buyTm = med((r) => TT.buyTm(meta, r, p));
    if (!Number.isFinite(buyTm)) return null;
    // share of each year in an item's present value, averaged over the rows
    const share = (key) => {
      const s = Array(n).fill(0);
      rows.forEach((r, i) => {
        const y = key === "one" ? null : O().yearly(r, env.spec, CI[p.priceCase]), a = y ? y[key] : Array(n).fill(1);
        let pv = 0;
        for (let t = 0; t < n; t++) pv += beta(t + 1) * a[t];
        for (let t = 0; t < n; t++) s[t] += ws[i] / N * (pv > 0 ? a[t] / pv : key === "rep" ? 0 : 1 / n);
      });
      // rows with no replacement leave the shares short of one
      let pv = 0;
      for (let t = 0; t < n; t++) pv += beta(t + 1) * s[t];
      return pv > 0 ? s.map((v) => v / pv) : Array.from({ length: n }, (_, t) => 1 / beta(t + 1) / n);
    };
    const S = { vmt: share("vmt"), hr: share("hr"), mr: share("mr"), en: share("en"), rep: share("rep"), one: share("one") }, flow = {};
    const val = Array.from({ length: n }, (_, t) => Math.exp(-env.econ.gamma * t)), pvVal = val.reduce((a, v, t) => a + beta(t + 1) * v, 0);
    for (const [ck, sk] of [["energy", "en"], ["lab", p.laborMode === "mile" ? "vmt" : "hr"], ["mr", "mr"], ["ins", "vmt"], ["perm", "vmt"], ["toll", "vmt"], ["reg", "one"], ["rep", "rep"]])
      flow[ck] = S[sk].map((v) => v * comps[ck] * pvtm);
    flow.ins = S.vmt.map((v, t) => (v * (comps.ins - insv) + val[t] / pvVal * insv) * pvtm);
    if (p.carbonPrice > 0) { const cg = med((r) => TT.carbonGhg(meta, r, p)) * p.carbonPrice / 1e6; flow.carbon = S.vmt.map((v) => v * cg * pvtm); }
    const op = Array.from({ length: n }, (_, t) => Object.values(flow).reduce((s, a) => s + a[t], 0));
    return { T: n, range: c.range, pt: rows[0].pt, pw: k.includes("|") ? rows[0].pw : null, total: c.total, pvtm, tm: med((r) => r.tm_yr * TT.uOf(p, r)), vmt: med((r) => r.vmt_yr * TT.uOf(p, r)),
      buy: buyTm * pvtm, resale: (buyTm - comps.buy) * pvtm / beta(n), flow, op, ghg: med((r) => TT.carbonGhg(meta, r, p)) };
  }
  // year (with fraction) from which the cumulative saving covers the extra purchase cost for good, or null
  function payback(extra, save) {
    if (extra <= 0) return 0;
    let c = 0, at = null;
    for (let t = 0; t < save.length; t++) { if (c < extra && c + save[t] >= extra) at = t + (extra - c) / save[t]; c += save[t]; if (c < extra) at = null; }
    return at;
  }

  const api = { PARAMS, BY, GROUPS: G, OPS, tri, atQuantile, ends, perturb, evaluate, cheapest, partMult, solve, lhs, quantile, cashflow, payback, h2Parts, h2At,
    MC_LIST, MC_EXTRA, NATIVE, mcDefault, mcBounds, mcClean, invCdf, mcAt };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.SENS = api;
})(typeof window !== "undefined" ? window : globalThis);
