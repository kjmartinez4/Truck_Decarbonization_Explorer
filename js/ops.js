/* Duty-cycle engine of the explorer.

   Runs one truck's operation with the study's own equations (operating cycle, annual activity, cost, and emissions; rule set of
   the article) for each ownership year, when the user changes the operating inputs, the freight density, the federal weight
   allowance, the design range, or describes a truck of their own. The study inputs return the stored record unchanged; with
   them the engine gives the stored values of every record (verify/check_ops.mjs).

   spec = { q: operating inputs, rho: freight density lb/ft3 or null, dlb: {powertrain: extra legal payload, lb},
            av: driverless operation (below) or absent, cost: the user's truck prices (hooks.price) or absent,
            own: ownership length in years, or absent for the study's ten (5 to 15: the yearly prices and charging or refueling
            rates of data/ops.json reach 15 years; maintenance cost per mile keeps rising at the study's rate after year 10).
            It changes costs only: annual activity and emissions stay averages over the study's ten years,
            disc: discount rate, rvg: yearly resale value decline (absent: the study's 5% and 10%),
            tax: { ex, sales } excise and sales tax on the purchase (absent: the study's 12% and 8%; box trucks of Class 7 pay no excise tax),
            mk: markup on the powertrain parts (absent: the study's 1.2),
            loads: the outbound loads of a year, { c8, c7 } (Class 8 vans, Class 7 box trucks), each [[share of the trips,
            density lb/ft3 or null, load in lb with pallets or null], ...], optionally fine8 (finer Class 8 loads, for the
            share of the trips at the legal weight only), or absent (every load at rho or the record's density),
            trip2: with loads, true when the freight above the truck's payload needs another trip (absent: it travels with other freight),
            cons: load consolidation, share by which outbound loads are heavier, up to the legal payload (return loads
            stay as without it), loadX: multiplier on every load (sensitivity analyses only). Fuel tankers ignore all of these,
            routeX: route length, x the study's; gl: glider life, miles; life: { cd, cs, fc } multipliers on the battery cycle
            lives and the stack life (these set by the sensitivity analyses only) }
   av = { hub: { mi: dock to hub, hr: hand-over at each hub, fee: $ per trailer and hub, loc: "same" | "diesel" local truck,
                 mph: local speed, emp: empty share of the local miles }, plat: { x: drag reduction, s: share of the
          interstate miles in a platoon }, auto: share of the trips without a driver on board }. Driverless trucks only.
   q = { load, unload, dwell: multipliers on the study times (1 = study); toh: en-route stop overhead (h) or null;
         stops: deliveries per multi-stop tour or null; depotKw: depot charger (kW) or null; mw: megawatt charger for
         en-route and end-of-tour charging (MW) or null; cFast, cSlow: battery charging C-rate up to
         and above 80% state of charge, or null; dispatch: share of operable hours with freight (1 = study);
         tohX, depotX, mwX, h2X: multipliers on the stop overhead (tohV: a sampled overhead in hours, relative to the base of the case), depot charger power, megawatt charging power and
         hydrogen dispensing rate in use (sensitivity analyses only) }

   Data: data/ops.json (rev12_build/scripts/build_rev12.py): rows (one per operating case), designs (one per truck design, simulated
   with T3CO), groups (the designs of a case at the design ranges between those of the article, 25-mile steps). */
(function (root) {
  "use strict";
  let D = null, K = null, F = null, G = null, PR = null, RM = 10; // data, constants, field index of rows and designs, fuel price paths (meta.price_series)

  function load(json, meta) {
    D = json; K = json.const; F = {}; G = {};
    json.fields.forEach((f, i) => { F[f] = i; });
    json.dfields.forEach((f, i) => { G[f] = i; });
    PR = (meta && meta.price_series_usd_per_kwh) || null; RM = (meta && meta.remote_trucks_per_operator) || 10;
    _view = null; _between.clear(); _reach.clear(); _alt.clear(); BAT = null;
  }
  const ready = () => D !== null;
  // every simulated battery of the plug-in and fuel-cell trucks (data/battery.json, loaded by the page when the user has the battery chosen again): the designs that
  // no study case uses, the designs of each group of cases by design range, and the group of each case
  let BAT = null; const _alt = new Map();
  function addBatteries(B) { for (const i in B.designs) D.designs[i] = B.designs[i]; BAT = B; _alt.clear(); }
  // the truck of record r (a study record or a design between two study ranges) with each of the other simulated batteries of its case and design range
  function batteries(r) {
    const s = r._src || { a: r }, i = IDX && IDX.get(s.a), j = i == null ? -1 : D.idx[i], X = s.rng != null ? s.rng : s.a.rng, g = BAT && !s.mine && j >= 0 ? BAT.row[j] : -1, L = g >= 0 ? BAT.cand[g][X] : null;
    if (!L || L.length < 2) return [];
    const k = i + "|" + X, d0 = s.d != null ? s.d : D.rows[j][F.d]; let o = _alt.get(k);
    if (!o) _alt.set(k, (o = L.filter((d) => d !== d0).map((d) => { const q = adjust({ a: s.a, d, rng: X }, {}, null); Object.defineProperty(q, "_viewed", { value: false }); return q; }).filter((q) => !q.opsNA)));
    return o;
  }

  const interp = (y, a) => {
    const ks = Object.keys(a).map(Number).sort((x, z) => x - z);
    if (y <= ks[0]) return a[ks[0]];
    for (let i = 0; i < ks.length - 1; i++) if (y <= ks[i + 1]) return a[ks[i]] + (a[ks[i + 1]] - a[ks[i]]) * (y - ks[i]) / (ks[i + 1] - ks[i]);
    return a[ks[ks.length - 1]];
  };
  // value at the gross load w (freight and pallets) between the empty truck and the truck at its legal weight
  const lin = (et, el, w, pref) => et + (pref > 0 ? Math.min(1, Math.max(0, w / pref)) : 0) * (el - et);
  // the study's discount rate and resale decline, or a spec's while fn runs
  let DR = null, RG = null;
  const beta = (t) => Math.pow(1 + (DR == null ? K.disc : DR), -t);
  const gam = () => (RG == null ? K.rv_gamma : RG);
  function withRates(spec, fn) {
    const a = DR, b = RG;
    DR = spec && spec.disc != null ? spec.disc : null; RG = spec && spec.rvg != null ? spec.rvg : null;
    try { return fn(); } finally { DR = a; RG = b; }
  }

  // methanol, ammonia and natural gas hybrid and plug-in trucks run on their parent's rules (hybrid HET, plug-in PHET) with
  // their own fuel (its price path, dispensing rate and efficiency are in their records and cycle rows)
  const ARCH = { "MeOH-HET": "HET", "NH3-HET": "HET", "MeOH-PHET": "PHET", "NH3-PHET": "PHET", "CNG-PHET": "PHET",
    "PHFCET-350bar": "PHET", "PHFCET-700bar": "PHET", "PHFCET-cc": "PHET" };
  const arch = (pt) => ARCH[pt] || pt;
  const mrMult = (vpt) => K.mr_mult[vpt] || 1;
  // inputs of study record r (null when none); dd: another design for the same case (a design range between the study's)
  function recFor(r, dd) {
    const i = IDX ? IDX.get(r) : undefined, j = i == null ? -1 : D.idx[i];
    if (j == null || j < 0) return null;
    const row = D.rows[j], R = {};
    for (const f in F) R[f] = row[F[f]];
    if (dd != null) R.d = dd;
    const des = D.designs[R.d];
    for (const f in G) R[f] = des[G[f]];
    R.duty = r.duty; R.t = r.t;
    return finish(R, r.pt, r.app, r.role, r.rest, j);
  }
  function finish(R, vpt, app, role, rest, j) {
    R.pt = arch(vpt); R.vpt = vpt; R.app = app; R.role = role; R.rest = rest; R.j = j;
    R.rate = D.rates[R.rt]; R.mwr = R.rm >= 0 ? D.rates[R.rm] : null;
    R.Cb = 1; R.cm = R.p0 + R.kit; R.gc += R.gk || 0; R.tax = R.t === "C8" ? K.tax : K.tax7; R.mk = K.markup;
    R.pf = R.cf * R.C; R.ps = K.c_slow * R.C;
    R.tank = app === "Fuel Tanker";
    return setPayload(R);
  }
  // loading rule of the study: weight or volume limit, less the pallets (tankers fill to the legal payload). gf, gr: gross
  // load (freight and pallets) over freight, out and back
  function setPayload(R) {
    R.Po = Math.max(0.05, R.tank ? R.Pw : Math.min(R.Pw, R.rho * R.V / 2000) - R.pk / 2000);
    R.Pr = R.Po * R.phi; R.gf = R.gr = 1 + R.pk / 2000 / R.Po;
    return R;
  }
  // the loads of a year (spec.loads, cons, loadX): short tons of freight out and back, after the pallets; g0 and g with them.
  // trip2: a load given in lb above the truck's payload is divided over as many trips as it needs, in equal parts (loads given by density fill the truck)
  function setLoads(R, spec, c8) {
    const pk = R.pk / 2000, cap = (g) => Math.max(0.05, Math.min(R.Pw, g) - pk), x = spec.loadX || 1, c = 1 + (spec.cons || 0);
    const list = spec.loads ? (c8 ? spec.loads.c8 : spec.loads.c7) : [[1, R.rho, null]], W0 = list.reduce((s, l) => s + l[0], 0), phi = spec.local ? spec.local.phi : R.phi;
    let L = list.map(([w, rho, lb]) => { const g0 = x * (lb != null ? lb / 2000 : rho * R.V / 2000); return { w: w / W0, g0, g: g0 * c }; });
    R.over = L.reduce((s, l) => s + (l.g > R.Pw * (1 + 1e-9) ? l.w : 0), 0); // share of the shipments above the payload
    if (spec.trip2) {
      L = L.map((l, i) => { const n = list[i][2] != null ? Math.max(1, Math.ceil(l.g / R.Pw - 1e-9)) : 1; return { w: l.w * n, g0: l.g0 / n, g: l.g / n, n }; });
      const W = L.reduce((s, l) => s + l.w, 0); L.forEach((l) => { l.w /= W; }); R.trips = W; // trips per shipment
    }
    R.loads = L.map((l) => { const Po = cap(l.g), P0 = cap(l.g0); return Object.assign(l, { Po, Pr: P0 * phi, gf: 1 + pk / Po, gr: 1 + pk / P0, lim: l.g >= R.Pw }); });
    const sum = (f) => R.loads.reduce((s, l) => s + l.w * f(l), 0);
    R.Po = sum((l) => l.Po); R.Pr = sum((l) => l.Pr); R.wo = sum((l) => (l.lim ? 1 : 0));
    const fine = !spec.trip2 && spec.loads && c8 && spec.loads.fine8; // the loads before grouping: [[share, lb], ...]
    if (fine) R.wo = fine.reduce((s, l) => s + (x * c * l[1] / 2000 >= R.Pw ? l[0] : 0), 0) / fine.reduce((s, l) => s + l[0], 0);
  }
  // legal payload Pw changed to Pw2: the energy line is extended to the new full load
  const LINES = [["et", "el"], ["cde_t", "cde_l"], ["cdf_t", "cdf_l"], ["csf_t", "csf_l"], ["dcd_t", "dcd_l"], ["dcs_t", "dcs_l"]];
  function reload(R, Pw2) {
    if (!(Pw2 > 0) || !(R.Pw > 0)) return;
    const s = Pw2 / R.Pw;
    for (const [t, l] of LINES) R[l] = R[t] + (R[l] - R[t]) * s;
    R.Pw = Pw2;
  }

  /* ---------- operating cycle ---------- */
  function route(R, q) { // segments: [miles, freight, freight and pallets]
    let segs, m;
    if (R.lin) { segs = [[R.Do, R.Po, R.Po * R.gf], [R.Dr, R.Pr, R.Pr * R.gr]]; m = 0; }
    else { // each leg carries the load left before its drop
      m = q.stops ? Math.round(q.stops) : R.m;
      const di = R.L / (m + 1);
      segs = [];
      for (let i = 1; i <= m; i++) { const w = R.Po * (1 - (i - 1) / m); segs.push([di, w, w * R.gf]); }
      segs.push([di, 0, 0]);
    }
    if (R.De) segs.push([R.De, 0, 0]); // extra empty miles of a local truck between hubs and docks
    let vmt = 0, tm = 0;
    for (const [d, w] of segs) { vmt += d; tm += d * w; }
    return { segs, m, vmt, tm, tDrive: vmt / R.v };
  }
  const energy = (R, segs, et, el) => segs.reduce((s, [d, , g]) => s + d * lin(et, el, g, R.Pw), 0);
  // battery energy discharged on the cycle, over the nominal pack energy (equivalent full cycles), in charge depletion and charge sustaining
  const efc = (R, segs) => (R.Cb > 0 ? [energy(R, segs, R.dcd_t, R.dcd_l) / R.Cb, energy(R, segs, R.dcs_t, R.dcs_l) / R.Cb] : [0, 0]);

  // hours to charge e kWh into the battery from state of charge soc0: fast-charge limit up to 80%, slower above it
  function taperTime(e, c, soc0, rateRaw, eta, R) {
    if (e <= 0 || rateRaw <= 0) return 0;
    const pinf = eta * rateRaw;
    const eHi = c > 0 ? Math.min(e, Math.max(0, (soc0 * c + e) - Math.max(soc0, K.taper) * c)) : 0;
    return (e - eHi) / Math.min(pinf, R.pf, R.pin) + (eHi > 0 ? eHi / Math.min(pinf, R.ps, R.pin) : 0);
  }
  // kWh charged within t hours from state of charge soc0, at most to full
  function chargeIn(t, c, soc0, rateRaw, eta, R) {
    if (t <= 0 || rateRaw <= 0 || c <= 0) return 0;
    const free = Math.max(0, 1 - soc0) * c, pinf = eta * rateRaw, pf = Math.min(pinf, R.pf, R.pin), ps = Math.min(pinf, R.ps, R.pin), knee = Math.max(0, K.taper - soc0) * c;
    return pf * t <= knee ? pf * t : Math.min(free, knee + ps * (t - knee / pf));
  }
  const capRate = (rate, eta, R) => (eta > 0 ? Math.min(rate, Math.min(R.pf, R.pin) / eta) : rate);

  // activity of a year from the miles and hours of one cycle
  function annual(R, q, vmt, tm, tDuty) {
    const u = R.chi === 1 ? 1 : R.role === "Relay driving" && R.rest === "Yes" ? K.u_relay_ovn : K.u_sched[R.role];
    const h = u * (8760 - R.pl) / (1 + u * R.a * vmt / tDuty) * (q.dispatch == null ? 1 : q.dispatch);
    const n = h / tDuty;
    return { hOp: h, n, vmtYr: n * vmt, tmYr: n * tm };
  }
  // The loads of R (R.loads, set by setLoads) are carried in turn over the year: the average trip has their mean energy,
  // times, stops and ton-miles, weighted by the share of the trips.
  const PER_TRIP = ["tmC", "tRoute", "tReset", "tStay", "tDuty", "e", "eEl", "eF", "efc", "efcs", "prime", "nStop", "eRoute", "eReset", "eResetC", "eDw", "soc0", "socEnd", "tCredit", "tNeed"];
  function cycle(R, q, rate, mw) {
    if (!R.loads) return cycle1(R, q, rate, mw);
    const cs = R.loads.map((l) => cycle1(Object.assign(Object.create(R), { Po: l.Po, Pr: l.Pr, gf: l.gf, gr: l.gr }), q, rate, mw)), o = Object.assign({}, cs[0]);
    for (const k of PER_TRIP) if (cs[0][k] != null) o[k] = R.loads.reduce((s, l, i) => s + l.w * cs[i][k], 0);
    return Object.assign(o, annual(R, q || {}, o.vmtC, o.tmC, o.tDuty));
  }
  // stops of a truck at a charger: a regional or local truck with an overnight stop charges at the depot in that night; box trucks also
  // between two tours; regional and local trucks with a plug and no overnight stop stay at the depot until the battery is full (stay)
  function windows(R, tLoad, tDw) {
    const rl = R.duty === "Regional" || R.duty === "Local";
    return { night: rl && R.rest === "Yes" && R.chi === 0 ? K.t_idle : 0, between: R.app === "Dry Van" && !R.lin ? tLoad + tDw : 0, stay: rl && R.rest !== "Yes" && R.st !== 0 };
  }
  // a 30-minute driver break after 8 h of driving falls inside the tour in long-haul service with one driver only
  const breaksOf = (R, tDrive) => (R.role === "Driver" && R.duty === "Long-Haul" ? Math.floor(Math.max(0, tDrive) / 8) : 0);
  // cycle of record R under q with the dispensing or charging rate (kWh/h) of one ownership year; mw: megawatt charging power (kW)
  // of that year for long-haul plug-in trucks
  function cycle1(R, q, rate, mw) {
    q = q || {};
    if (rate == null) rate = R.rate[0];
    if (mw == null && R.mwr) mw = R.mwr[0];
    if (R.mwFix) rate = R.mwFix * 1000;
    if (R.pt === "BET") rate = (q.mw != null ? q.mw * 1000 : rate) * (q.mwX || 1);
    if (R.pt === "PHET" && mw != null) mw = (q.mw != null ? q.mw * 1000 : mw) * (q.mwX || 1);
    if (q.h2X && (R.pt.startsWith("HFCET") || String(R.vpt || "").startsWith("PHFCET"))) rate *= q.h2X;
    if ((R.pt === "BET" || R.pt === "PHET") && (q.cFast != null || q.cSlow != null))
      R = Object.assign(Object.create(R), { pf: q.cFast != null ? R.C * q.cFast : R.pf, ps: q.cSlow != null ? R.C * q.cSlow : R.ps });
    const rt = route(R, q), segs = rt.segs, m = rt.m;
    const tLoad = R.tl * (q.load ?? 1);
    const tUnl = (R.lin ? R.tu : R.tu / R.m * m) * (q.unload ?? 1);
    const tDw = R.tdw * (q.dwell ?? 1);
    const toh = (q.toh == null ? R.toh : q.toh) * (q.tohX || 1) * (q.tohV == null ? 1 : q.tohV / R.toh), dep = (q.depotKw == null ? R.dep : q.depotKw) * (q.depotX || 1);
    const rest = R.chi === 0 && R.rest === "Yes", idle = rest ? K.t_idle : 0, w = windows(R, tLoad, tDw), brk = breaksOf(R, rt.tDrive), use = 1 - K.soc_min;
    const o = { m, vmtC: rt.vmt, tmC: rt.tm, tDrive: rt.tDrive, tLoad, tUnload: tUnl, tDwell: tDw, toh, soc0: null, socEnd: null, eDw: 0, eReset: 0, eResetC: 0, tStay: 0, tCredit: 0, prime: rt.vmt, night: w.night, stay: w.stay };
    let tRoute = 0, tReset = 0;
    if (R.pt === "PHET") {
      const x = R.duty === "Long-Haul" ? plugLong(R, segs, rate, mw, toh, brk, rest) : plugDepot(R, segs, rate, dep, toh, w, rest, idle);
      tRoute = x.tRoute; tReset = x.tReset; Object.assign(o, x);
    } else if (R.pt === "BET") {
      const c = R.C, eta = R.eta, e = energy(R, segs, R.et, R.el), de = capRate(rate, eta, R), min = K.soc_min;
      const tour = (s0) => { // start level -> energy missing on the route, level after the tour, level after the stop at the depot
        const need = Math.max(0, e - (s0 - min) * c), end = Math.min(1, Math.max(min, s0 + (need - e) / c));
        return { need, end, dep: Math.min(1, end + (w.between > 0 ? chargeIn(w.between, c, end, dep, eta, R) / c : 0)) };
      };
      let s0 = 1;
      if (!(w.night > 0 || w.stay)) { // largest start level that the stop at the depot restores; not below the corridor target
        const g = (s) => tour(s).dep - s;
        if (g(1) >= -1e-12) s0 = 1; else if (g(K.soc_route) <= 0) s0 = K.soc_route;
        else { let lo = K.soc_route, hi = 1; for (let i = 0; i < 60; i++) { const x = 0.5 * (lo + hi); if (g(x) > 0) lo = x; else hi = x; } s0 = 0.5 * (lo + hi); }
      }
      const u = tour(s0), eStopMax = (K.soc_route - min) * c, nStop = eStopMax > 0 ? Math.max(0, Math.ceil(u.need / eStopMax - 1e-9)) : 0, need = nStop > 0 ? u.need : 0;
      const eDw = w.night > 0 ? 0 : (u.dep - u.end) * c, ct = de > 0 ? need / eta / de : 0, credit = Math.min(ct, 0.5 * brk);
      tRoute = nStop * toh + Math.max(0, ct - credit);
      const socEnd = Math.min(1, Math.max(0, s0 - e / c + need / c + eDw / c)), full = w.night > 0 || w.stay;
      const eReset = Math.max(0, ((full ? 1 : K.soc_route) - socEnd) * c), tn = taperTime(eReset, c, socEnd, w.stay || w.night > 0 ? dep : rate, eta, R), y = efc(R, segs);
      tReset = R.chi === 1 ? tn : Math.max(0, tn - idle);
      Object.assign(o, { e, eEl: e, eF: 0, nStop, eRoute: need / eta, eReset: eReset / eta, eResetC: full ? 0 : eReset / eta, eDw, soc0: s0, socEnd, tCredit: credit, tNeed: tn, tStay: w.stay ? tReset : 0, efc: y[0] + y[1], efcs: y[1] });
    } else {
      const c = R.C, eta = R.eta, e = energy(R, segs, R.et, R.el), cu = use * c, y = efc(R, segs);
      const nStop = cu > 0 ? Math.max(0, Math.ceil(Math.max(0, e - cu) / cu - 1e-9)) : 0, tf = rate > 0 ? cu / eta / rate : 0;
      const credit = Math.min(nStop * tf, 0.5 * brk);
      tRoute = nStop * (toh + tf) - credit;
      const socEnd = c > 0 ? Math.min(1, Math.max(0, 1 - e / c + nStop * cu / c)) : 1;
      const need = rate > 0 && eta > 0 ? (1 - socEnd) * c / (eta * rate) : 0;
      tReset = R.chi === 1 ? need : Math.max(0, need - idle);
      Object.assign(o, { e, eEl: 0, eF: e, nStop, eRoute: 0, soc0: 1, socEnd, tCredit: credit, tNeed: need, efc: y[0] + y[1], efcs: y[1] });
    }
    const tDuty = rt.tDrive + tLoad + tUnl + tDw + tRoute + tReset;
    return Object.assign(o, { tRoute, tReset, tDuty }, annual(R, q, rt.vmt, rt.tm, tDuty));
  }
  // segments of a plug-in truck: miles, electricity and fuel per mile in charge depletion, fuel in charge sustaining, battery cycles per mile in both
  const plugSegs = (R, segs) => segs.map(([d, , g]) => [d, lin(R.cde_t, R.cde_l, g, R.Pw), lin(R.cdf_t, R.cdf_l, g, R.Pw), lin(R.csf_t, R.csf_l, g, R.Pw), lin(R.dcd_t, R.dcd_l, g, R.Pw) / R.Cb, lin(R.dcs_t, R.dcs_l, g, R.Pw) / R.Cb]);
  function runSeg(z, d, [, cde, cdf, csf, cd, cs]) { // z: battery energy above the reserve and the sums of the tour
    const need = Math.max(0, cde * d), a = need > 1e-9 ? Math.min(1, z.x / need) : 0;
    z.x = Math.max(0, z.x - a * need); z.el += a * need; z.fu += (a * cdf + (1 - a) * csf) * d;
    z.dep += a * d; z.c += (a * cd + (1 - a) * cs) * d; z.cs += (1 - a) * cs * d; z.mi += ((1 - a) + a * (csf > 0 ? Math.min(1, cdf / csf) : 0)) * d;
  }
  // plug-in truck in regional and local service: charged at its depot, electricity first, then fuel; the same battery level at every start of a tour
  function plugDepot(R, segs, rate, dep, toh, w, rest, idle) {
    const C = R.C, cap = (1 - K.soc_min) * C, S = plugSegs(R, segs), chg = (t, b) => (t > 0 ? Math.min(cap - b, chargeIn(t, C, K.soc_min + b / C, dep, R.eta, R)) : 0);
    const lift = (b) => { let x = b + chg(w.night, b); x += chg(w.between, x); return x; };
    const tour = (b) => { const z = { x: w.stay ? cap : lift(b), el: 0, fu: 0, c: 0, cs: 0, mi: 0, dep: 0 }; z.b0 = z.x; for (const s of S) runSeg(z, s[0], s); return z; };
    let b = 0, done = false;
    for (let i = 0; i < 60 && !done; i++) { const x = tour(b).x; done = Math.abs(x - b) < 1e-9; b = x; }
    if (!done) { // slow approach: the steady state is bracketed
      let lo = tour(cap).x >= cap - 1e-9 ? cap : 0, hi = cap;
      for (let i = 0; i < 80; i++) { const m = 0.5 * (lo + hi); if (tour(m).x > m) lo = m; else hi = m; }
      b = 0.5 * (lo + hi);
    }
    const z = tour(b), cu = (1 - K.soc_min) * R.Cf, o = { nStop: 0, tRoute: 0, tReset: 0, tNeed: 0 };
    let tStay = 0;
    if (w.stay) { const x = lift(b); tStay = taperTime(cap - x, C, K.soc_min + x / C, dep, R.eta, R); }
    if (R.Cf > 1e-9) {
      const n = Math.max(0, Math.ceil(Math.max(0, z.fu - cu) / cu - 1e-9)), tn = Math.max(0, z.fu - n * cu) / (R.etaf * rate);
      Object.assign(o, { nStop: n, tRoute: n * (toh + cu / (R.etaf * rate)), tNeed: tn, tReset: R.chi === 1 ? tn : Math.max(0, tn - idle) });
    }
    return Object.assign(o, { tReset: o.tReset + tStay, tStay, e: z.el + z.fu, eEl: z.el, eF: z.fu, eRoute: 0, soc0: K.soc_min + z.b0 / C, socEnd: K.soc_min + z.x / C, efc: z.c, efcs: z.cs, prime: z.mi, dep: z.dep, tCredit: 0 });
  }
  // plug-in truck in long-haul service: it charges at corridor stations while it stops anyway (refueling, driver breaks, overnight rest); st = 0: it does not charge
  function plugLong(R, segs, rate, mw, toh, brk, rest) {
    const C = R.C, cap = (1 - K.soc_min) * C, cu = (1 - K.soc_min) * R.Cf, on = R.st !== 0, S = plugSegs(R, segs), len = S.reduce((s, x) => s + x[0], 0), full = on && rest, tf = cu / (R.etaf * rate);
    const chg = (t, b) => (on && t > 0 && cap - b > 1e-9 ? Math.min(cap - b, chargeIn(t, C, K.soc_min + b / C, mw, R.eta, R)) : 0);
    const tour = (b0, n) => {
      const ne = on ? Math.max(n, brk) : n, z = { x: b0, el: 0, fu: 0, c: 0, cs: 0, mi: 0, dep: 0, ne }; let pos = 0, k = 0;
      for (const s of S) {
        let left = s[0];
        while (left > 1e-9) {
          const at = k < ne ? len * (k + 1) / (ne + 1) : 0, step = k < ne ? Math.min(left, at - pos) : left;
          if (step > 1e-12) { runSeg(z, step, s); pos += step; left -= step; }
          if (k < ne && pos >= at - 1e-9) { z.x += chg(Math.max(k < n ? tf : 0, k < brk ? 0.5 : 0), z.x); k += 1; }
        }
      }
      return z;
    };
    let z, b0, n, tn;
    for (n = 0; n < 200; n++) { // smallest number of refueling stops that covers the fuel of the tour
      b0 = full ? cap : 0;
      for (let i = 0; i < 60; i++) {
        z = tour(b0, n); tn = Math.max(0, z.fu - n * cu) / (R.etaf * rate);
        const b1 = full ? cap : z.x + chg(tn, z.x);
        if (Math.abs(b1 - b0) < 1e-7) break;
        b0 = i > 30 ? 0.5 * (b0 + b1) : b1;
      }
      if (z.fu <= (n + 1) * cu * (1 + 1e-9)) break;
    }
    const credit = n > 0 ? Math.min(n * tf, 0.5 * brk) : 0;
    return { nStop: n, nEl: z.ne, tRoute: n * (toh + tf) - credit + (z.ne - n) * toh, tNeed: tn, tReset: R.chi === 1 ? tn : Math.max(0, tn - (rest ? K.t_idle : 0)), tStay: 0, e: z.el + z.fu, eEl: z.el, eF: z.fu, eRoute: 0,
      soc0: K.soc_min + b0 / C, socEnd: K.soc_min + z.x / C, efc: z.c, efcs: z.cs, prime: z.mi, dep: z.dep, tCredit: credit };
  }

  // the ownership years, T (the study: ten; one cycle when the rate never changes), and their sums
  function life(R, q, T) {
    q = q || {}; T = T || K.own;
    const lh = R.pt === "PHET" && R.duty === "Long-Haul" && R.st !== 0;
    const fixed = (R.rate.length === 1 || !!R.mwFix || (R.pt === "BET" && q.mw != null)) && (!lh || !R.mwr || R.mwr.length === 1 || q.mw != null);
    const at_ = (a, t) => (a ? a[Math.min(t, a.length - 1)] : null);
    const ys = fixed ? [cycle(R, q, R.rate[0], at_(R.mwr, 0))] : Array.from({ length: T }, (_, t) => cycle(R, q, at_(R.rate, t), at_(R.mwr, t)));
    const at = fixed ? () => ys[0] : (t) => ys[t - 1], avg = (k) => ys.reduce((s, y) => s + y[k], 0) / ys.length;
    const L = { T, ys, at, fixed, c: ys[0], n: 0, hOp: 0, vmtYr: 0, tmYr: 0, pvTm: 0, pvVmt: 0, pvHr: 0, pvMr: 0, tDuty: 0, tReset: 0, tRoute: 0, tNeed: 0 };
    for (const k of ["eEl", "eF", "efc", "efcs", "prime", "tStay"]) L[k] = avg(k);
    for (let t = 1; t <= T; t++) {
      const y = at(t), b = beta(t);
      L.n += y.n / T; L.hOp += y.hOp / T; L.vmtYr += y.vmtYr / T; L.tmYr += y.tmYr / T;
      L.tDuty += y.tDuty / T; L.tReset += y.tReset / T; L.tRoute += y.tRoute / T; L.tNeed += (y.tNeed || 0) / T;
      L.pvTm += b * y.tmYr; L.pvVmt += b * y.vmtYr; L.pvHr += b * y.n * Math.max(0, y.tDuty - L.tStay); // nobody is on duty while the truck recharges at its depot
      L.pvMr += b * y.vmtYr * (K.mr_a + K.mr_b * t / K.own);
    }
    // battery trucks: energy bought at corridor stations per tour (stations of the route, and the end of the tour where that is not the depot)
    L.corC = R.pt === "BET" ? avg("eRoute") + avg("eResetC") : 0;
    return L;
  }
  // energy bought in year t: at the depot and at corridor stations (electricity), and fuel, kWh
  function bought(R, L, t) {
    const n = L.at(t).n;
    if (R.pt === "BET") { const e = n * L.eEl / R.eta, cor = Math.max(0, n * L.corC); return { d: Math.max(0, e - cor), c: cor, f: 0 }; }
    if (R.pt === "PHET") { const e = n * L.eEl / R.eta, lh = R.duty === "Long-Haul"; return { d: lh ? 0 : e, c: lh ? e : 0, f: n * L.eF / R.etaf }; }
    return { d: 0, c: 0, f: n * L.eF / R.eta };
  }
  // yearly price of a fuel series ($/kWh by year and price case), held at its first and last years
  function pathOf(series) {
    const S = PR && PR[series];
    if (!S) return null;
    if (!S._k) Object.defineProperty(S, "_k", { value: Object.keys(S).map(Number).sort((a, b) => a - b) });
    const a = S._k[0], z = S._k[S._k.length - 1];
    return (y) => S[String(Math.max(a, Math.min(y, z)))];
  }
  // discounted energy cost ($) over the ownership years of L for the three price cases: [electricity], [fuel]
  function energyCost(R, L, series) {
    const P = D.bet_price[String(R.y)], el = [0, 0, 0], fu = [0, 0, 0], S = series ? pathOf(series) : null;
    for (let t = 1; t <= L.T; t++) {
      const b = beta(t), k = bought(R, L, t), p = k.f > 0 && S ? S(R.y + t - 1) : null;
      for (let c = 0; c < 3; c++) { el[c] += b * (P.d[c][t - 1] * k.d + P.c[c][t - 1] * k.c); if (p) fu[c] += b * p[c] * k.f; }
    }
    return { el, fu };
  }

  /* ---------- replacements, residual value, vehicle cycle ---------- */
  const PARTS = [["battery", "rb"], ["fuelcell", "rf"], ["ice", "ri"], ["glider", "gc"]]; // part, its price in R
  const lifeX = (R, k) => (R.lx && R.lx[k]) || 1;
  // miles until the battery has delivered its cycle life: K.efc_life equivalent full cycles in charge depletion, K.efc_life_cs in the shallow cycles of charge sustaining
  const battLife = (R, L) => (L.efc > 0 ? L.c.vmtC / (Math.max(0, L.efc - L.efcs) / (K.efc_life * lifeX(R, "cd")) + L.efcs / (K.efc_life_cs * lifeX(R, "cs"))) : Infinity);
  const primeShare = (R, L) => (R.pt === "PHET" ? L.prime / L.c.vmtC : 1); // miles that age the engine or stack
  const fcLife = (R, y) => interp(y, K.fc_hour_life) * lifeX(R, "fc");
  // wear of one part over the ownership years: replacement years, and the part on hand at the end (its age, the share of its life used, original or not)
  function wear(R, L, comp) {
    const fc = comp === "fuelcell", x = primeShare(R, L), buys = [];
    const lifeMi = comp === "glider" ? R.gl || K.glider_life_mi : comp === "battery" ? battLife(R, L) : comp === "ice" ? (x > 1e-9 ? K.ice_life_mi / x : Infinity) : 0;
    let cm = 0, ch = 0, age = 0, fch = fc ? fcLife(R, R.y) : null;
    for (let t = 1; t <= L.T; t++) {
      const y = L.at(t);
      cm += y.vmtYr; if (fc) ch += y.vmtYr / R.v * x; // hours of driving on the stack
      age += 1;
      for (let k = 0; ; ) {
        const hm = lifeMi > 0 && cm >= lifeMi, hh = fc && ch >= fch;
        if (!(hm || hh)) break;
        buys.push(t);
        if (++k > 20) break;
        cm = hm ? cm - lifeMi : 0; ch = hh ? ch - fch : 0; age = 0;
        if (fc) fch = fcLife(R, R.y + t);
      }
    }
    return { buys, age, orig: !buys.length, used: Math.min(1, Math.max(lifeMi > 0 ? cm / lifeMi : 0, fc ? ch / fch : 0)), lifeMi, fch };
  }
  function repPv(R, L) {
    let pv = 0;
    for (const [comp, k] of PARTS) if (R[k] > 0) for (const t of wear(R, L, comp).buys) pv += beta(t) * R[k];
    return pv;
  }
  // value at the end of ownership (not discounted): the truck without glider, battery, engine and stack by age; these four parts by the age and
  // the life used of the part on hand. all: the whole; x: the part that does not carry the purchase taxes (replaced parts)
  function residual(R, L) {
    const g = gam(), e = (a) => Math.exp(-g * a);
    let all = (R.cm - R.gc) * R.tax * e(L.T), x = 0;
    for (const [comp, k] of PARTS) {
      if (!(R[k] > 0)) continue;
      const w = wear(R, L, comp), gl = comp === "glider", first = R.tax * (gl ? 1 : R.mk) * R[k], v = (w.orig ? first : R[k]) * e(w.age) * (gl ? Math.max(0, 1 - w.used) : 1 - w.used);
      all += v - (gl ? 0 : first * e(L.T)); if (!w.orig) x += v;
    }
    return { all, x };
  }
  // insurance: liability per mile, collision and comprehensive on the truck's value at the start of each year
  const insPv = (R, L) => { let v = K.ins * L.pvVmt; for (let t = 1; t <= L.T; t++) v += beta(t) * 12 * K.ins_rv * R.tax * R.cm * Math.exp(-gam() * (t - 1)) / 1000; return v; };
  // replacement parts of the vehicle cycle, g CO2e per mile: fluids and glider (vr), battery, engine and stack by their lives in this service
  function replG(R, L) {
    const x = primeShare(R, L), bl = battLife(R, L);
    return R.vr + (R.vb > 0 && isFinite(bl) ? 1e3 * R.vb / bl : 0) + 1e3 * R.ve * x / K.ice_life_mi + (R.vf > 0 ? 1e3 * R.vf * x / R.v / fcLife(R, R.y) : 0);
  }

  const annuity = (T) => { let s = 0; for (let t = 1; t <= T; t++) s += beta(t); return s; };
  const isStudyQ = (q) => !q || ((q.load ?? 1) === 1 && (q.unload ?? 1) === 1 && (q.dwell ?? 1) === 1 && q.toh == null &&
    q.stops == null && q.depotKw == null && q.mw == null && q.cFast == null && q.cSlow == null && (q.dispatch == null || q.dispatch === 1) &&
    !["tohX", "tohV", "depotX", "mwX", "h2X"].some((k) => q[k] != null && q[k] !== 1));
  const dlbOf = (s, r) => (s && s.dlb && r.t === "C8" ? s.dlb[r.pt] || 0 : 0);
  const isStudy = (s) => !s || (!s.haul && !(s.own && s.own !== K.own) && !s.av && !s.cost && !s.life && !(s.routeX && s.routeX !== 1) && !s.gl && (s.disc == null || s.disc === K.disc) && (s.rvg == null || s.rvg === K.rv_gamma) && !s.tax && (s.mk == null || s.mk === K.markup) && isStudyQ(s.q) && s.rho == null && !s.loads && !s.cons && !(s.loadX && s.loadX !== 1) && (!s.dlb || Object.values(s.dlb).every((x) => !x)));

  // the truck with range X of the tier map m: a study record, or, between two study ranges, the design simulated for this case at X
  // (D.groups[D.rgi[case]][X]; plug-in and fuel-cell trucks: the battery chosen for the case, as at the study ranges). null: no such truck
  function srcAt(m, ts, X) {
    if (m.has(X)) return { a: m.get(X), rng: X };
    const lo = ts.filter((t) => t < X).pop(), a = m.get(lo), j = a && D.idx[IDX.get(a)], g = j != null && j >= 0 ? D.rgi[j] : -1, d = g >= 0 ? D.groups[g][X] : null;
    return d != null ? { a, d, rng: X } : null;
  }
  // inputs of a source under a spec. src = { a: study record, d: another design of the same case or null, mine: the user's own truck or null }
  function inputs(src, spec) {
    const R = recFor(src.a, src.d);
    if (!R) return null;
    if (spec && spec.routeX) { R.Do *= spec.routeX; R.Dr *= spec.routeX; R.L *= spec.routeX; }
    if (spec && spec.gl) R.gl = spec.gl;
    if (spec && spec.life) R.lx = spec.life;
    if (spec && spec.tax) R.tax = 1 + spec.tax.sales + (R.t === "C8" ? spec.tax.ex : 0);
    if (spec && spec.mk != null && !(src.mine && src.mine.price)) { R.cm += (spec.mk - R.mk) * R.pp; R.mk = spec.mk; }
    const M = src.mine;
    if (M) {
      const pw0 = R.Pw;
      if (M.energyX) for (const k of ["et", "el", "cde_t", "cde_l", "cdf_t", "cdf_l", "csf_t", "csf_l", "dcd_t", "dcd_l", "dcs_t", "dcs_l"]) R[k] *= M.energyX;
      if (M.storeX) { if (R.pt === "PHET") R.Cf *= M.storeX; else { R.C *= M.storeX; R.pf *= M.storeX; R.ps *= M.storeX; if (R.pt === "BET") R.Cb *= M.storeX; } }
      // plug-in hybrids: battery size, fuel use and grid electricity use on their own; the charging power limits change with the battery
      if (M.cX && R.pt === "PHET") { R.C *= M.cX; R.Cb *= M.cX; R.pf *= M.cX; R.ps *= M.cX; }
      if (M.fuX) for (const k of ["cdf_t", "cdf_l", "csf_t", "csf_l"]) R[k] *= M.fuX;
      if (M.elX) for (const k of ["cde_t", "cde_l", "dcd_t", "dcd_l"]) R[k] *= M.elX;
      if (M.parts) Object.assign(R, M.parts); // fuel-cell plug-in: the fuel cell for the engine, hydrogen refueling
      if (M.rateKw) R.rate = [M.rateKw]; // the user's refueling rate (kWh/h), the same in every year
      if (M.payloadT) reload(R, M.payloadT); else if (M.emptyDlb) reload(R, Math.max(0.5, pw0 - M.emptyDlb / 2000));
      if (M.price) { R.cm = M.price / (src.priceIx || 1); if (R.gc > R.cm) R.gc = R.cm; } // its glider costs no more than the truck
      if (M.ess != null) R.rb = M.ess;
      if (M.mw) R.mwFix = M.mw;
      R.mine = true;
    }
    if (src.mod) src.mod(R); // the same truck with or without a driver on board
    if (spec && spec.cost && hooks.price && !(M && M.price)) {
      const c = hooks.price(src, spec.cost, R);
      if (c) { R.cm += c.cm + R.mk * c.pp; if (R.gc > 0) R.gc += c.gc; R.rb *= c.b; R.rf *= c.f; R.ri *= c.i; }
    }
    const A = spec && spec.av, dl = A && src.a.role === "Driverless", hub = dl && A.hub && hubOk(src.a) ? hubLeg(src.a, R) : null;
    if (dl && ((A.plat && !platSave(src.a, A.plat.x, R)) || (A.hub && hubOk(src.a) && !hub))) return null; // no drag runs or no energy by road type for this design: the truck is not shown
    if (dl && A.plat) platoon(R, src.a, A.plat, hub);
    const d = dlbOf(spec, src.a);
    if (d) reload(R, Math.max(0.5, R.Pw + d / 2000));
    if (spec && spec.rho != null && !R.tank && R.V > 0) R.rho = spec.rho;
    setPayload(R);
    if (spec && (spec.loads || spec.cons || spec.loadX) && !R.tank && !spec.haul && R.V > 0) setLoads(R, spec, src.a.t === "C8");
    const H = spec && spec.haul; // a delivery truck on a trip of its own: H.mi one way, loaded out and empty back, or
    if (H) {                     // (H.heavy) at the legal weight both ways, less H.drop short tons on the way back
      R.lin = 1; R.Do = R.Dr = H.mi; R.Po = H.heavy ? R.Pw : R.Po; R.Pr = H.heavy ? Math.max(0.05, R.Pw - H.drop) : 0; if (H.heavy) R.gf = R.gr = 1;
    }
    // hub to hub: the driverless truck runs between the hubs (A.hub); a local truck (spec.local) between hub and dock
    if (dl && A.hub && hubOk(src.a)) { const x = hubMi(R.Do, A.hub); R.Do -= 2 * x; R.Dr -= 2 * x; R.tl = R.tu = A.hub.hr; R.tdw = 0; legScale(R, hub, 0); }
    const Lc = spec && spec.local;
    if (Lc) {
      const lg = hubLeg(src.a, R); if (!lg) return null;
      legScale(R, lg, 1); // the local truck drives the part of the cycle that is not interstate
      R.lin = 1; R.Do = R.Dr = Lc.mi; R.De = 2 * Lc.mi * Lc.emp / (1 - Lc.emp); R.v = Lc.mph; R.phi = Lc.phi; if (!R.loads) R.Pr = R.Po * Lc.phi;
      R.tl += R.tu; R.tu = Lc.hr;
    }
    return R;
  }

  /* ---------- driverless operation ---------- */
  // set by the page: price(src, cost, R) -> changes of the purchase price (cm: glider, trailer and kit; pp: powertrain parts before the markup) and of the replacement costs; platoon: data/platoon.json; hub: data/hub.json
  const hooks = { price: null, platoon: null, hub: null };
  // one way of a point-to-point route; a hub cannot be farther out than 40% of it
  const hubOk = (r) => r.t === "C8" && r.app === "Dry Van" && r.log === "ftl" && r.role === "Driverless";
  const hubMi = (D1, h) => Math.max(0, Math.min(0.4 * D1, h.mi));
  // share of the drive-cycle energy saved at x less drag, by design (T3CO, the interstate cycle at 10, 20 and 30% less drag): empty (0) and loaded (1),
  // for the energy of the truck (e); plug-in trucks: electricity (e) and fuel (f) in charge depletion, fuel in charge sustaining (s)
  function platSave(r, x, R) {
    const P = hooks.platoon, R0 = R || recFor(r), a = P && r.t === "C8" && R0 ? P.d[R0.d] : null;
    if (!a) return null;
    const v = (i) => { const t = x * 10, g = [0, a[i], a[i + 1], a[i + 2]], n = Math.min(2, Math.floor(t)); return g[n] + (t - n) * (g[n + 1] - g[n]); };
    if (arch(r.pt) === "PHET") return { e0: v(0), e1: v(3), f0: v(6), f1: v(9), s0: v(12), s1: v(15) };
    return { e0: v(0), e1: v(3), f0: v(0), f1: v(3), s0: v(0), s1: v(3) };
  }
  // share of the energy per mile of the loaded truck (legal gross weight; fuel and electricity, weighted by the miles in charge depletion and in charge
  // sustaining of its own cycle) that the platoon of spec saves: { powertrain: mean over its trucks in rows }. Hub to hub: on the miles between the hubs
  let _bare = null; // the view without the platoon, kept while the other inputs are unchanged
  function platSaved(rows, spec) {
    const av = Object.assign({}, spec && spec.av), by = new Map(), out = {};
    delete av.plat;
    const s0 = Object.assign({}, spec, { av: Object.keys(av).length ? av : undefined }), key = JSON.stringify(s0), v1 = view(spec) || ((r) => r);
    if (!_bare || _bare.key !== key) _bare = { key, v: viewOnce(s0) || ((r) => r) };
    for (const r of rows) {
      const a = _bare.v(r), b = v1(r);
      if (a.opsNA || b.opsNA || !(a.e_load > 0)) continue;
      if (!by.has(r.pt)) by.set(r.pt, []);
      by.get(r.pt).push(1 - b.e_load / a.e_load);
    }
    for (const [pt, L] of by) out[pt] = L.reduce((p, q) => p + q, 0) / L.length;
    return out;
  }
  // h (hub to hub): the truck drives the interstate only, so the saving, a share of the whole cycle's energy, becomes a share of the
  // interstate energy (over the interstate's share of the cycle energy: its share of the miles x its energy per mile over that of the cycle)
  function platoon(R, r, p, h) {
    const k = platSave(r, p.x, R);
    if (!k) return;
    for (const [n, s] of [["et", k.f0], ["el", k.f1], ["cde_t", k.e0], ["cde_l", k.e1], ["cdf_t", k.f0], ["cdf_l", k.f1], ["csf_t", k.s0], ["csf_l", k.s1],
      ["dcd_t", k.e0], ["dcd_l", k.e1], ["dcs_t", k.s0], ["dcs_l", k.s1]]) R[n] *= 1 - p.s * Math.min(1, h ? s / Math.max(1e-6, h.w * legRatio(h, n, 0)) : s);
  }
  // hub to hub, each leg on its part of the drive cycle (data/hub.json: energy per mile on the interstate cycle and on the rest, over that of the
  // whole cycle, for the truck's design)
  function hubLeg(r, R) {
    const H = hooks.hub, v = H && r.t === "C8" && R ? H.d[R.d] : null;
    return v ? { v, ph: arch(r.pt) === "PHET", w: H.w[r.duty] } : null;
  }
  const LEG_IX = { et: 0, el: 2, dcs_t: 0, dcs_l: 2, dcd_t: 0, dcd_l: 2 }, LEG_PH = { cde_t: 0, cde_l: 2, cdf_t: 4, cdf_l: 6, csf_t: 8, csf_l: 10, dcd_t: 0, dcd_l: 2, dcs_t: 8, dcs_l: 10 };
  const legRatio = (h, n, part) => { const i = h && (h.ph ? LEG_PH : LEG_IX)[n]; return i != null && h.v[i + part] > 0 ? h.v[i + part] : 1; };
  function legScale(R, h, part) { // part 0: interstate, 1: the rest
    if (!h) return;
    for (const n in h.ph ? LEG_PH : LEG_IX) if (typeof R[n] === "number") R[n] *= legRatio(h, n, part);
  }
  // the local truck of hub-to-hub service: the study's regional day cab with a driver, shortest range
  let LOC = null;
  function localOf(r, kind) {
    if (!LOC) {
      LOC = new Map();
      for (const q of IDX.keys()) {
        if (!(q.t === "C8" && q.duty === "Regional" && q.app === "Dry Van" && q.log === "ftl" && q.cab === "day" && q.role === "Driver")) continue;
        const k = [q.y, q.dens, q.succ, q.pt, q.pw].join("|"), o = LOC.get(k);
        if (!o || q.rng < o.rng) LOC.set(k, q);
      }
    }
    const at = (pt, pw) => LOC.get([r.y, r.dens, r.succ, pt, pw].join("|"));
    return (kind !== "diesel" && at(r.pt, r.pw)) || at("DICET", "Diesel (AEO)") || null;
  }
  const VPARTS = ["v_glider", "v_trailer", "v_powertrain", "v_battery", "v_fuel_storage", "v_assembly"], VKG = ["vG", "vT", "vP", "vB", "vS", "vA"];
  const ADD = ["buy", "lab", "reg", "ins", "toll", "perm", "mr", "rep", "e_l", "e_m", "e_h", "eel_l", "eel_m", "eel_h", "wtw", "elw", "ttw", "dlv", "dtd", "kfu", "kel", "sel", "c0", "rvc", "rvx",
    ...VPARTS, "v_replacements"];
  // one freight movement done by several kinds of running: list = [[record, share of the ton-miles], ...]; rowCost and
  // rowGhg (js/model.js) add up o.mix, the fields below are the same sums for readers of single fields
  function blend(main, list) {
    const o = Object.create(main);
    Object.defineProperty(o, "mix", { value: list });
    for (const k of ADD) if (main[k] != null) o[k] = list.reduce((s, [q, w]) => s + w * (q[k] || 0), 0);
    return o;
  }
  // the records under a spec: with driverless operation choices, the blend of the trips and legs they describe
  function adjust(src, spec, memo) {
    const A = spec && spec.av, r = src.a, o = adjust1(src, spec, memo);
    if (!A || r.role !== "Driverless" || o.opsNA) return o;
    let main = o;
    if (A.auto != null && A.auto < 1 && r.cab !== "cabless") { // some trips have a driver on board (driver's hours and pay; the truck keeps its kit)
      const d = adjust1(Object.assign({}, src, { tag: "driver", mod: (R) => { R.role = "Driver"; R.rest = "Yes"; R.chi = 0; } }), spec, memo);
      Object.defineProperty(d, "role", { value: "Driver", enumerable: true }); d.lab *= RM; // paid in full, not a share of a supervisor
      const s = A.auto;
      main = s > 0 ? blend(o, [[o, s], [d, 1 - s]]) : blend(o, [[d, 1]]);
      const t = (k) => 1 / (s / o[k] + (1 - s) / d[k]), m = (k, n) => (s * o[k] / o[n] + (1 - s) * d[k] / d[n]);
      main.tm_yr = t("tm_yr"); main.pvtm = t("pvtm"); main.vmt_yr = main.tm_yr * m("vmt_yr", "tm_yr"); main.pvvmt = main.pvtm * m("pvvmt", "pvtm");
    }
    if (A.hub && hubOk(r)) {
      const R = inputs(src, Object.assign({}, spec, { av: null })), x = hubMi(R.Do, A.hub), tm = R.Po * R.Do + R.Pr * R.Dr, w = 2 * x * (R.Po + R.Pr) / tm, q = localOf(r, A.hub.loc);
      const l = q && adjust1({ a: q }, { q: spec.q, rho: spec.rho, loads: spec.loads, trip2: spec.trip2, cons: spec.cons, loadX: spec.loadX, dlb: spec.dlb, cost: spec.cost, own: spec.own, disc: spec.disc, rvg: spec.rvg, life: spec.life,
        local: { mi: Math.max(x, 0.1), hr: A.hub.hr, mph: A.hub.mph, emp: A.hub.emp, phi: R.phi } }, memo && (memo.loc || (memo.loc = new Map())));
      if (!l || l.opsNA) { o.opsNA = true; return o; }
      {
        const h = blend(main, [[main, 1 - w], [l, w]]);
        h.tm_yr = main.tm_yr / (1 - w); h.pvtm = main.pvtm / (1 - w); h.vmt_yr = main.vmt_yr / (1 - w); h.pvvmt = main.pvvmt / (1 - w); // of one highway truck, dock to dock
        h.fee = 4 * A.hub.fee / tm; // four hand-overs per round trip
        h.hub = { w, x, local: q, perTruck: w * h.tm_yr / l.tm_yr };
        main = h;
      }
    }
    if (main !== o) for (const k of ["_src", "_viewed"]) Object.defineProperty(main, k, { value: o[k], writable: true, configurable: true });
    return main;
  }

  // Distance between replenishments (miles), as in the article's SI (range tiers and station spacing): usable storage
  // (battery: 10% to 80% state of charge; fuels: 90% of the tank) over the energy per mile at full legal load; and
  // whether the truck needs on-route replenishment in its cycle. null when there is no cycle data. Plug-in trucks
  // refuel on the route, so their fuel tank over the charge-sustaining fuel use per mile at full legal load.
  const reach = (R, c) => ({ mi: R.pt === "PHET" ? (R.csf_l > 0 ? (1 - K.soc_min) * R.Cf / R.csf_l : Infinity)
    : (R.pt === "BET" ? K.soc_route - K.soc_min : 1 - K.soc_min) * R.C / R.el, stop: c.nStop > 0 });
  const _reach = new Map();
  function refuel(r) {
    if (r._rp) return r._rp;
    if (!IDX || !IDX.has(r)) return r._o ? refuel(r._o) : null;
    const j = D.idx[IDX.get(r)];
    if (!_reach.has(j)) { const R = recFor(r); _reach.set(j, R ? reach(R, cycle(R, {})) : null); }
    return _reach.get(j);
  }
  // Yearly pattern of one record's costs over its ownership years: miles, on-duty hours, maintenance rate x miles, insurance, energy
  // cost and replacement cost of each year (any scale: only the shares count). null when there is no cycle data.
  function yearly(r, spec, caseIx) {
    const src = (r._o || r)._src || { a: r._o || r }, T = (spec && spec.own) || K.own;
    if (!IDX.has(src.a)) return null;
    const R = inputs(src, spec);
    if (!R) return null;
    return withRates(spec, () => {
      const L = life(R, (spec && spec.q) || {}, T), P = D.bet_price[String(R.y)], o = { vmt: [], hr: [], mr: [], ins: [], en: [], rep: [] }, s = root.TCO ? root.TCO.priceSeries(src.a) : null, S = s ? pathOf(s) : null;
      const buys = PARTS.filter(([, k]) => R[k] > 0).map(([c, k]) => [wear(R, L, c).buys, R[k]]);
      for (let t = 1; t <= T; t++) {
        const y = L.at(t), k = bought(R, L, t);
        o.vmt.push(y.vmtYr); o.hr.push(y.n * Math.max(0, y.tDuty - L.tStay)); o.mr.push(y.vmtYr * (K.mr_a + K.mr_b * t / K.own));
        o.ins.push(K.ins * y.vmtYr + 12 * K.ins_rv * R.tax * R.cm * Math.exp(-gam() * (t - 1)) / 1000);
        o.en.push(P.d[caseIx][t - 1] * k.d + P.c[caseIx][t - 1] * k.c + (k.f > 0 ? k.f * (S ? S(R.y + t - 1)[caseIx] : 1) : 0));
        o.rep.push(buys.reduce((q, [b, v]) => q + v * b.filter((x) => x === t).length, 0));
      }
      return o;
    });
  }

  // the user's truck on another fuel than the truck it copies (Q, from the page): Q.ser its price series ($/kWh by year
  // and price case), Q.g its emissions per kWh of fuel (w: well-to-wheel, t: tailpipe, d: delivery stage, dd: transport,
  // s: station electricity), Q.pw / Q.fam its pathway and price family, Q.cfu: the user's own fuel (no study pathway
  // choices act on it), Q.mrX: maintenance per mile x that of the copied truck, Q.vc: manufacturing emissions of parts per
  // truck-year.
  function mineFuel(o, x, spec, Q) {
    if (PR && PR[Q.ser]) { const c = withRates(spec, () => energyCost(x.R1, x.b, Q.ser)); ["l", "m", "h"].forEach((k, i) => { o["e_" + k] = c.fu[i] / o.pvtm + o["eel_" + k]; }); }
    o.pser = Q.ser;
    if (Q.pw) o.pw = Q.pw;
    if (Q.fam) o.ffam = Q.fam;
    if (Q.cfu) o.cfu = true;
    if (Q.g) { const k = o.kfu || 0; o.wtw = (o.elw || 0) + k * Q.g.w; o.ttw = k * Q.g.t; o.dlv = k * Q.g.d; o.dtd = k * Q.g.dd; o.sel = k * Q.g.s; }
    if (Q.mrX) o.mr *= Q.mrX;
    if (Q.vc) for (const q in Q.vc) o[q] = Q.vc[q] / o.tm_yr;
  }

  // emissions per kWh bought, by truck, pathway and model year, from the stored records: fuel (w well-to-wheel, t tailpipe, d delivery stage,
  // dd transport, s station electricity) and grid electricity (e)
  let EFK = null;
  const efKey = (r) => r.pt + "|" + r.pw + "|" + r.y;
  function efOf(r) {
    if (!EFK) {
      EFK = new Map();
      for (const q of IDX.keys()) {
        const k = efKey(q); let e = EFK.get(k);
        if (!e) EFK.set(k, (e = { w: 0, t: 0, d: 0, dd: 0, s: 0, e: 0, f: false, g: false }));
        if (!e.f && q.kfu > 0) Object.assign(e, { f: true, w: (q.wtw - (q.elw || 0)) / q.kfu, t: (q.ttw || 0) / q.kfu, d: (q.dlv || 0) / q.kfu, dd: (q.dtd || 0) / q.kfu, s: (q.sel || 0) / q.kfu });
        if (!e.g && q.kel > 0) Object.assign(e, { g: true, e: q.elw / q.kel });
      }
    }
    return EFK.get(efKey(r));
  }

  // the record of src under spec: every stored value computed again from the inputs
  function adjust1(src, spec, memo) {
    const r = src.a, key = (src.tag || "") + D.idx[IDX.get(r)] + (src.d != null ? "|d" + src.d : "") + (src.mine ? "|" + src.mine.id : "");
    let x = memo && memo.get(key);
    if (!x) {
      const R1 = inputs(src, spec);
      if (!R1) x = { na: true };
      else x = withRates(spec, () => {
        const T = (spec && spec.own) || K.own, q = (spec && spec.q) || {}, b = life(R1, q, T), b10 = T === K.own ? b : life(R1, q); // annual activity and emissions: the study's ten years
        const rv = residual(R1, b), c0 = R1.tax * R1.cm, bT = beta(T);
        return { R1, b, b10, T, re: spec && ((spec.disc != null && spec.disc !== K.disc) || (spec.rvg != null && spec.rvg !== K.rv_gamma)), c0, rvc: bT * rv.all, rvx: bT * rv.x, rep: repPv(R1, b), ins: insPv(R1, b), ann: annuity(T), g: replG(R1, b10), cost: new Map() };
      });
      if (memo) memo.set(key, x);
    }
    const o = Object.create(r); // unchanged fields are read from the study record
    Object.defineProperty(o, "_src", { value: src }); Object.defineProperty(o, "_viewed", { value: true, writable: true });
    if (x.na) { o.opsNA = true; return o; }
    const { R1, b, b10 } = x, p = b.pvTm;
    Object.defineProperty(o, "_rp", { value: reach(R1, b.c) });
    if (x.T !== K.own) Object.defineProperty(o, "own", { value: x.T });
    if (x.re && spec.disc != null) Object.defineProperty(o, "disc", { value: spec.disc });
    if (x.re && spec.rvg != null) Object.defineProperty(o, "rvg", { value: spec.rvg });
    o.pvtm = p; o.tm_yr = b10.tmYr; o.vmt_yr = b10.vmtYr; o.pvvmt = b.pvVmt;
    if (!R1.lin) o.stops = b.c.m;
    o.p_out = R1.Po; o.p_wt = R1.Pw; o.rho = R1.rho; o.e_tare = R1.et; o.e_load = R1.el;
    if (R1.pt === "PHET" && b.c.vmtC > 0) { const x = b.c.dep / b.c.vmtC; o.e_tare = x * (R1.cde_t + R1.cdf_t) + (1 - x) * R1.csf_t; o.e_load = x * (R1.cde_l + R1.cdf_l) + (1 - x) * R1.csf_l; } // by the miles in charge depletion of this cycle
    o.cube = !R1.tank && (R1.loads ? R1.wo < 0.5 : R1.rho * R1.V / 2000 < R1.Pw);
    if (R1.loads) { o.wo = R1.wo; o.loads = R1.loads; o.over = R1.over; if (R1.trips) o.trips = R1.trips; } // shares of the trips at the legal weight, of the shipments above the payload
    if (R1.V > 0 && !R1.tank) o.rho_star = R1.Pw * 2000 / R1.V;
    o.c0 = x.c0 / p; o.rvc = x.rvc / p; o.rvx = x.rvx / p; o.buy = o.c0 - o.rvc;
    o.reg = K.reg * x.ann / p; o.lab = K.labor / (R1.role === "Driverless" || r.role === "Driverless" ? RM : 1) * b.pvHr / p;
    o.ins = x.ins / p; o.toll = K.toll * b.pvVmt / p; o.perm = K.permit * b.pvVmt / p;
    o.mr = mrMult(R1.vpt) * b.pvMr / p; o.rep = x.rep / p;
    // energy: electricity at the depot and corridor prices, fuel at its pathway's price of each year
    const s = root.TCO ? root.TCO.priceSeries(r) : null;
    let c = x.cost.get(s);
    if (!c) x.cost.set(s, (c = withRates(spec, () => energyCost(R1, b, s))));
    ["l", "m", "h"].forEach((k, i) => { o["eel_" + k] = c.el[i] / p; o["e_" + k] = (c.el[i] + c.fu[i]) / p; });
    // emissions: fuel and grid electricity bought per ton-mile
    const e = efOf(r), el = R1.pt === "BET" || R1.pt === "PHET" ? b10.n * b10.eEl / R1.eta / b10.tmYr : 0, fu = R1.pt === "BET" ? 0 : b10.n * b10.eF / (R1.pt === "PHET" ? R1.etaf : R1.eta) / b10.tmYr;
    o.kfu = fu; o.kel = el; o.elw = el * e.e; o.wtw = fu * e.w + o.elw; o.ttw = fu * e.t; o.dlv = fu * e.d; o.dtd = fu * e.dd; o.sel = fu * e.s;
    VPARTS.forEach((k, i) => { o[k] = R1[VKG[i]] * 1e3 / K.own / b10.tmYr; }); // manufacturing, spread over the study's ten years
    o.v_replacements = x.g * b10.vmtYr / b10.tmYr;
    if (src.rng != null) o.rng = src.rng;
    if (src.mine) {
      o.bpt = r.pt; o.pt = "MY"; o.fpx = src.mine.fuelX != null ? src.mine.fuelX : null;
      if (src.mine.batX && o.v_battery) o.v_battery *= src.mine.batX;
      if (src.mine.tankX && o.v_fuel_storage) o.v_fuel_storage *= src.mine.tankX;
      if (src.mine.fo) mineFuel(o, x, spec, src.mine.fo);
    }
    return o;
  }

  /* ---------- explorer records ---------- */
  let IDX = null, TIERS = null, _view = null;
  const _between = new Map();
  const tierKey = (r) => [r.t, r.y, r.duty, r.app, r.log, r.cab, r.role, r.rest, r.dens, r.nfit, r.pt, r.pw, r.succ].join("|");
  function bind(recs) {
    IDX = new Map(); TIERS = new Map(); LOC = null; EFK = null; _view = null; _bare = null; _between.clear(); _reach.clear();
    recs.forEach((r, i) => {
      IDX.set(r, i);
      const k = tierKey(r);
      if (!TIERS.has(k)) TIERS.set(k, new Map());
      if (!TIERS.get(k).has(r.rng)) TIERS.get(k).set(r.rng, r);
    });
  }
  const tiersOf = (r) => { const m = TIERS.get(tierKey(r)); return [m, [...m.keys()].sort((p, q) => p - q)]; };
  // Records of any design range: for each truck of `rows` (study records), the truck with range X between two of the
  // study's design ranges. Nothing is returned for a truck whose longest simulated range is shorter than X.
  function between(rows, X) {
    const seen = new Set(), out = [];
    for (const r of rows) {
      const k = tierKey(r);
      if (seen.has(k)) continue;
      seen.add(k);
      const [m, ts] = tiersOf(r);
      if (m.has(X) || X < ts[0] || X > ts[ts.length - 1]) continue;
      const ck = k + "|" + X;
      let o = _between.get(ck);
      if (o === undefined) {
        const s = srcAt(m, ts, X);
        o = s ? adjust(s, {}, null) : null;
        if (o) Object.defineProperty(o, "_viewed", { value: false });
        _between.set(ck, o);
      }
      if (o && !o.opsNA) out.push(o);
    }
    return out;
  }
  // the study truck or simulated design nearest to range X (25-mile steps) of record r's truck
  function nearest(r, X) {
    const [m, ts] = tiersOf(r);
    X = X == null ? ts[Math.floor(ts.length / 2)] : Math.max(ts[0], Math.min(ts[ts.length - 1], Math.round(X / 25) * 25));
    return srcAt(m, ts, X) || { a: m.get(ts.reduce((a, b) => (Math.abs(b - X) < Math.abs(a - X) ? b : a))), rng: ts.reduce((a, b) => (Math.abs(b - X) < Math.abs(a - X) ? b : a)) };
  }
  // the user's own truck: a copy of study record r (or of the design at range X) with the user's numbers
  function mineOf(r, X, mine) {
    const o = adjust(Object.assign(nearest(r, X), { mine }), {}, null);
    Object.defineProperty(o, "_viewed", { value: false });
    return o;
  }
  // the truck the user's own truck is copied from: its cycle inputs (with the user's payload, when given), energy per mile
  // on this route and design range
  function mineBase(r, X, payloadT) {
    const s = nearest(r, X), R = inputs(Object.assign(s, { mine: { payloadT } }), {});
    if (!R) return null;
    const c = cycle(R, {});
    return { R, rng: s.rng, kwhMi: c.e / c.vmtC, kwhF: c.eF / c.vmtC, kwhE: c.eEl / c.vmtC };
  }

  // Lazy view of the explorer records under a spec: view(r) returns the adjusted copy of record r, made on first use and
  // kept while the spec is unchanged. o._o is the record at the study inputs. null for the study inputs.
  function view(spec) {
    if (!ready() || !IDX || isStudy(spec)) return null;
    const key = JSON.stringify(spec);
    return _view && _view.key === key ? _view : (_view = makeView(spec, key));
  }
  // the same, not kept: for the many specs of the sensitivity analyses
  const viewOnce = (spec) => (!ready() || !IDX || isStudy(spec) ? null : makeView(spec, ""));
  function makeView(spec, key) {
    const memo = new Map(), out = new Map();
    const v = (r) => {
      if (r._o) return r; // already adjusted
      let o = out.get(r);
      if (!o) {
        const src = r._src || { a: r };
        if (!IDX.has(src.a)) return r;
        o = adjust(src, spec, memo);
        Object.defineProperty(o, "_o", { value: r });
        out.set(r, o);
      }
      return o;
    };
    v.key = key;
    return v;
  }

  // the cycle of one explorer record for the Operating day tab: { a: study cycle, b: cycle under spec, R } or null.
  // Times and energies are averages over the ten ownership years, as in the study's tables.
  function cycleFor(r, spec) {
    if (!ready()) return null;
    const src = (r._o || r)._src || { a: r._o || r }, Rs = inputs(src, {});
    if (!Rs) return null;
    const R1 = inputs(src, spec || {});
    if (!R1) return null;
    const avg = (L) => Object.assign({}, L.c, { n: L.n, hOp: L.hOp, vmtYr: L.vmtYr, tmYr: L.tmYr, tDuty: L.tDuty, tReset: L.tReset, tRoute: L.tRoute, tNeed: L.tNeed, eEl: L.eEl, eF: L.eF, tStay: L.tStay });
    return { a: avg(life(Rs, {})), b: avg(life(R1, (spec && spec.q) || {})), R: R1 };
  }
  // purchase price, storage and energy of a source truck (My truck form: the numbers of the copied truck)
  function designOf(r) {
    const src = (r._o || r)._src || { a: r._o || r }, R = inputs(src, {});
    return R ? Object.assign({}, R) : null;
  }
  // index of a record's design in data/ops.json (d: another design of the same case), the order of data/vehicles.json
  const designIx = (r, d) => { if (d != null) return d; const j = IDX && IDX.has(r) ? D.idx[IDX.get(r)] : -1; return j >= 0 ? D.rows[j][F.d] : -1; };
  // the parts a record's truck buys within its ownership years under a spec: list = [{ c: part, n: number, buys: years, price, pv: present value, lifeMi, fch: stack
  // hours }]; kg = replaced battery, engine and stack in kg CO2e per mile (b, e, f), and the fluids and glider in g per mile (fluid), as in v_replacements
  function replaced(r, spec) {
    const src = (r._o || r)._src || { a: r._o || r }, R = inputs(src, spec || {});
    if (!R) return null;
    return withRates(spec, () => {
      const q = (spec && spec.q) || {}, L = life(R, q, (spec && spec.own) || K.own), L0 = L.T === K.own ? L : life(R, q), x = primeShare(R, L0), bl = battLife(R, L0);
      const list = PARTS.filter(([, k]) => R[k] > 0).map(([c, k]) => { const w = wear(R, L, c); return { c, n: w.buys.length, buys: w.buys, price: R[k], pv: w.buys.reduce((s, t) => s + beta(t) * R[k], 0), lifeMi: w.lifeMi, fch: c === "fuelcell" ? fcLife(R, R.y) : null }; });
      return { list, kg: { b: R.vb > 0 && isFinite(bl) ? R.vb / bl : 0, e: R.ve * x / K.ice_life_mi, f: R.vf > 0 ? R.vf * x / R.v / fcLife(R, R.y) : 0, fluid: R.vr } };
    });
  }
  // replacements and resale credit of a record at v miles a year in every year, $ per discounted ton-mile of the record (the article's steps 1 and 2)
  function atMiles(r, v, spec) {
    const src = (r._o || r)._src || { a: r._o || r }, R = inputs(src, spec || {});
    if (!R || !(r.pvtm > 0)) return null;
    return withRates(spec, () => {
      const T = (spec && spec.own) || K.own, L = Object.create(life(R, (spec && spec.q) || {}, T)), at0 = L.at, b = beta(T);
      L.at = (t) => Object.assign(Object.create(at0(t)), { vmtYr: v });
      const rv = residual(R, L);
      // maintenance rises with the age of the truck: its rate per mile averaged over equal miles in every year, relative to the record's own
      let mn = 0, md = 0; for (let t = 1; t <= T; t++) { mn += beta(t) * (K.mr_a + K.mr_b * t / K.own); md += beta(t); }
      return { rep: repPv(R, L) / r.pvtm, rvc: b * rv.all / r.pvtm, rvx: b * rv.x / r.pvtm, mrk: (mn / md) / (L.pvMr / L.pvVmt) };
    });
  }
  // the engine on row j of data/ops.json (verify/check_ops.mjs): case, design (null: the case's own), and the record fields { t, duty, pt, app, role, rest }
  function rowInputs(j, x, dd) {
    const R = {}; for (const f in F) R[f] = D.rows[j][F[f]];
    if (dd != null) R.d = dd;
    for (const f in G) R[f] = D.designs[R.d][G[f]];
    R.duty = x.duty; R.t = x.t;
    return finish(R, x.pt, x.app, x.role, x.rest, j);
  }

  root.TruckOps = { arch, hooks, platSave, platSaved, hubOk, hubMi, localOf, load, bind, view, viewOnce, yearly, refuel, between, mineOf, mineBase, tierKey, ready, cycle, life, inputs, adjust, repPv, residual, insPv, replG, mrMult, battLife, wear, energyCost, bought, withRates,
    cycleFor, addBatteries, batteries, designOf, designIx, replaced, atMiles, isStudy, recFor, srcAt: (r, X) => srcAt(...tiersOf(r), X), get const() { return K; }, rowInputs };
})(typeof window !== "undefined" ? window : globalThis);
