/* TA-TCO / GHG post-processing, ported from the APEN revision's Python (model_v2).
 *
 * Every record in data/results.json is one simulated truck-operation (scenario x powertrain x pathway x range tier x
 * program case x freight density) with its cost streams already divided by its discounted ton-miles. Because each cost
 * stream is linear in its price (energy, labor) or in activity, the browser can redo the cost and GHG arithmetic of
 *   APEN_revision/model_v2/src/compute_section7_9_ta_tco.py::_financial_metrics      (TA-TCO components)
 *   APEN_revision/vehicle_cycle/make_c2g_run.py, fig_lifecycle_ghg.py                (cradle-to-grave GHG)
 *   demo_inputs/plot_tatco_cost_breakdown_4x2_agg_price_errorbars.py                  (paper aggregation)
 *   demo_inputs/plot_carbon_winner_matrix_all_densities.py::_winner                   (GC-TCO = TA-TCO + p x GHG)
 * exactly, for any labor rate, price multiplier or carbon price. With the defaults it reproduces the paper.
 *
 * Works in the browser (window.TCO) and in Node (module.exports) so that verify/verify_js.mjs runs the same code.
 */
(function (root) {
  "use strict";

  const COST_COMPONENTS = [
    // key, label (paper legend wording), paper order
    ["buy", "Truck purchase (net of resale)"],
    ["energy", "Fuel / electricity"],
    ["rep", "Component replacements"],
    ["lab", "Labor"],
    ["ins", "Insurance"],
    ["reg", "Registration"],
    ["perm", "Permits"],
    ["toll", "Tolls"],
    ["mr", "Maintenance & repair"],
  ];
  const COST_CATS = [
    ["capex", "CAPEX (Purchase, net)", "#1f77b4", ["buy"]],
    ["opex_fix", "Fixed OPEX (Registration)", "#2ca02c", ["reg"]],
    ["opex_var", "Variable OPEX (Operating)", "#ff7f0e", ["energy", "lab", "mr", "ins", "toll", "perm"]],
    ["replex", "REPLEX (Replacements)", "#9467bd", ["rep"]],
  ];
  function costByCat(comps) {
    const out = {};
    for (const [ck, , , keys] of COST_CATS) out[ck] = keys.reduce((s, k) => s + (comps[k] || 0), 0);
    if (comps.carbon != null) out.carbon = comps.carbon;
    return out;
  }
  const GHG_COMPONENTS = [
    ["fprod", "Fuel production (well-to-tank)"],
    ["dlv", "Fuel delivery & conditioning (well-to-tank)"],
    ["ttw", "Vehicle operation (tank-to-wheel)"],
    ["vc_body", "Vehicle cycle: glider, body & trailer"],
    ["vc_pt", "Vehicle cycle: powertrain, battery & storage"],
    ["vc_asm", "Vehicle cycle: assembly & end of life"],
    ["vc_rep", "Replacements & fluids"],
    ["vc_eol", "End-of-life recycling credit (GREET2)"],
  ];
  const VC_COMPONENTS = [
    ["vc_glid", "Tractor glider (body, chassis & tires)"],
    ["vc_trl", "Trailer"],
    ["vc_eng", "Powertrain (engine / fuel cell / motor)"],
    ["vc_bat", "Battery pack (LFP)"],
    ["vc_stor", "Fuel / H₂ storage tanks"],
    ["vc_asm", "Assembly & end of life (ADR)"],
    ["vc_rep", "Replacements & fluids"],
    ["vc_eol", "End-of-life recycling credit (GREET2)"],
  ];
  // GREET2 2025 Rev1 end-of-life recycling credit, as a fraction of the emissions of each part: for steel (96% recovered) and
  // aluminum (91%), [(Virgin - Average) + recovery * (Recycled - Virgin)] / part emissions, from GREET2_MY2030_LFP.xlsm and
  // GREET2_MY2040_LFP.xlsm (interpolated 2030->2040, held flat outside).
  // The exact fractions of each truck design come from build_recycling.py (hooks.eol, set in app.js). The values here are their
  // Class 8 means, used until the vehicle data has loaded.
  // atMiles(r, v): purchase net of resale and replacements of a record at v miles a year in every year (js/ops.js), $ per discounted ton-mile
  // of the record: { rep, rvc, rvx }; the steps of the metric bridge at a common annual mileage
  const hooks = { eol: null, atMiles: null };
  const atMi = (r, v) => {
    if (r.mix) { const o = Object.create(r); Object.defineProperty(o, "mix", { value: r.mix.map(([q, w]) => [atMi(q, v), w]) }); return o; }
    const x = hooks.atMiles && hooks.atMiles(r, v); if (!x) return r;
    return Object.assign(Object.create(r), { rep: x.rep, rvc: x.rvc, rvx: x.rvx, buy: r.c0 - x.rvc, mr: r.mr * (x.mrk || 1) });
  };
  const VC_EOL_FRAC = {
    2030: {
      glid: -0.340, trl: -0.215,
      eng: { ICEV: -0.443, HEV: -0.432, EV: -0.411, FCV: -0.291 },
      bat: { EV: -0.148, PHET: -0.147, HEV: -0.125, FCV: -0.201 },
      stor: { STEEL: -0.726, METAL: -0.403, CNG: -0.158, H2: -0.037 },
      rep: { ICEV: -0.290, HEV: -0.276, EV: -0.237, FCV: -0.271 },
    },
    2040: {
      glid: -0.360, trl: -0.227,
      eng: { ICEV: -0.474, HEV: -0.463, EV: -0.446, FCV: -0.322 },
      bat: { EV: -0.157, PHET: -0.156, HEV: -0.136, FCV: -0.218 },
      stor: { STEEL: -0.782, METAL: -0.429, CNG: -0.223, H2: -0.050 },
      rep: { ICEV: -0.303, HEV: -0.288, EV: -0.250, FCV: -0.288 },
    },
  };
  // powertrain whose fuel and parts a record uses: its own, or for the user's truck ("MY") the one it was copied from
  const basePt = (r) => r.bpt || r.pt;
  // v105: methanol, ammonia and CNG hybrid and plug-in trucks (site only; data/results.json meta.website_runs.variants): the
  // study's diesel hybrid (HET) or plug-in hybrid (PHET) with the engine, fuel and tank of the same-fuel engine truck (ice).
  // archPt: the powertrain whose rules a truck follows (hybrid or plug-in); fuelPt: the truck whose fuel prices and fuel-chain
  // factors (per kWh of fuel) it uses
  const VARIANTS = { "MeOH-HET": { base: "HET", fuel: "methanol", ice: "MICET" }, "NH3-HET": { base: "HET", fuel: "ammonia", ice: "AICET" },
    "MeOH-PHET": { base: "PHET", fuel: "methanol", ice: "MICET" }, "NH3-PHET": { base: "PHET", fuel: "ammonia", ice: "AICET" },
    "CNG-PHET": { base: "PHET", fuel: "cng", ice: "CNG-ICET" },
    // v114: the plug-in hydrogen fuel-cell trucks (Supplementary Information E.5): the plug-in's rules with the fuel-cell
    // truck's stack, hydrogen tank, fuel prices, pathways and fuel-chain stages of the same storage method
    "PHFCET-350bar": { base: "PHET", fuel: "hydrogen", ice: "HFCET-350bar" }, "PHFCET-700bar": { base: "PHET", fuel: "hydrogen", ice: "HFCET-700bar" },
    "PHFCET-cc": { base: "PHET", fuel: "hydrogen", ice: "HFCET-cc" } };
  const archPt = (pt) => (VARIANTS[pt] ? VARIANTS[pt].base : pt);
  const fuelPt = (pt) => (VARIANTS[pt] ? VARIANTS[pt].ice : pt);
  const EOL_PARTS = ["v_glider", "v_trailer", "v_powertrain", "v_battery", "v_fuel_storage", "v_replacements"];
  function eolFrac(r) { // credit fractions of the parts, in the order of EOL_PARTS
    const x = hooks.eol && hooks.eol(r);
    if (x) return x;
    const t = Math.max(0, Math.min(1, ((r.y || 2030) - 2030) / 10)), f30 = VC_EOL_FRAC[2030], f40 = VC_EOL_FRAC[2040];
    const at = (k, q) => { const a = q ? f30[k][q] || 0 : f30[k], b = q ? f40[k][q] || 0 : f40[k]; return a + t * (b - a); };
    const pt = archPt(basePt(r)), spt = fuelPt(basePt(r));
    const fam = pt === "BET" ? "EV" : pt.startsWith("HFCET") || spt.startsWith("HFCET") ? "FCV" : (pt === "HET" || pt === "PHET" || pt === "CNG-HET") ? "HEV" : "ICEV"; // v114: PHFCET stack as FCV
    const sFam = spt === "AICET" ? "STEEL" : spt.startsWith("HFCET") ? "H2" : spt.startsWith("CNG") ? "CNG" : "METAL";
    return [at("glid"), at("trl"), at("eng", fam), at("bat", pt === "PHET" ? "PHET" : fam), at("stor", sFam), at("rep", fam)];
  }
  function vcEolCredit(r, o) {
    let f = eolFrac(r);
    if (r.mix) { // a blend of two trucks: each part weighted by its emissions
      const F = r.mix.map(([q, w]) => [eolFrac(q), q, w]);
      f = EOL_PARTS.map((k, i) => {
        const den = F.reduce((a, [, q, w]) => a + w * (q[k] || 0), 0);
        return den > 0 ? F.reduce((a, [x, q, w]) => a + w * (q[k] || 0) * x[i], 0) / den : 0;
      });
    }
    return o.vc_glid * f[0] + o.vc_trl * f[1] + o.vc_eng * f[2] + o.vc_bat * f[3] + o.vc_stor * f[4] + o.vc_rep * f[5];
  }
  // v108: the article's main-text trucks (model_v2/truck_set.py PLOT_ORDER), then those of the Supplementary Information only
  const MAIN_PT = ["DICET", "HET", "MeOH-HET", "CNG-HET", "NH3-HET", "PHET", "BET", "HFCET-350bar", "HFCET-700bar", "PHFCET-350bar"];
  const SI_PT = ["MICET", "CNG-ICET", "AICET", "MeOH-PHET", "CNG-PHET", "NH3-PHET", "HFCET-cc", "PHFCET-700bar", "PHFCET-cc"];
  const PT_ORDER = [...MAIN_PT, ...SI_PT, "MY"];
  const PT_LABEL = {
    DICET: "DICET", HET: "HET", PHET: "PHET", BET: "BET", "CNG-ICET": "CNG-ICET", "CNG-HET": "CNG-HET", MICET: "MICET", AICET: "AICET",
    "HFCET-350bar": "HFCET-350bar", "HFCET-700bar": "HFCET-700bar", "HFCET-cc": "HFCET-CC",
    "MeOH-HET": "MeOH-HET", "NH3-HET": "NH3-HET", "MeOH-PHET": "MeOH-PHET", "NH3-PHET": "NH3-PHET", "CNG-PHET": "CNG-PHET",
    "PHFCET-350bar": "PHFCET-350bar", "PHFCET-700bar": "PHFCET-700bar", "PHFCET-cc": "PHFCET-CC", MY: "My truck",
  };
  const PT_NAME = {
    DICET: "Diesel engine", HET: "Diesel hybrid", PHET: "Plug-in diesel hybrid", BET: "Battery electric",
    "CNG-ICET": "CNG/RNG engine", "CNG-HET": "CNG/RNG hybrid", MICET: "Methanol engine", AICET: "Ammonia engine", "HFCET-350bar": "Fuel cell, 350-bar H₂",
    "HFCET-700bar": "Fuel cell, 700-bar H₂", "HFCET-cc": "Fuel cell, cryo-compressed H₂",
    "MeOH-HET": "Methanol hybrid", "NH3-HET": "Ammonia hybrid", "MeOH-PHET": "Plug-in methanol hybrid",
    "NH3-PHET": "Plug-in ammonia hybrid", "CNG-PHET": "Plug-in CNG/RNG hybrid",
    "PHFCET-350bar": "Plug-in fuel cell, 350-bar H₂", "PHFCET-700bar": "Plug-in fuel cell, 700-bar H₂", "PHFCET-cc": "Plug-in fuel cell, cryo-compressed H₂",
    MY: "Your own truck",
  };
  const PW_SHORT = {
    "Diesel (AEO)": "diesel", "Electricity (US grid avg)": "grid", "Diesel + Grid Electricity": "diesel + grid",
    "HVO (UCO / Tallow)": "HVO (UCO)", "HVO (Soybean Oil)": "HVO (soy)", "E-Diesel (FT)": "e-diesel",
    "CNG (Fossil NA)": "fossil CNG", "RNG (Landfill Gas)": "LFG RNG", "RNG (Dairy Manure)": "dairy RNG",
    "SMR (Grey)": "gray H₂", "SMR + CCS (Blue)": "blue H₂", "Electrolysis (Green)": "green H₂",
    "Gray Methanol": "gray methanol", "Bio-Methanol": "bio-methanol", "Bio-Methanol + CCS": "bio-MeOH + CCS", "E-Methanol": "e-methanol",
    "Gray Ammonia": "gray NH₃", "Blue Ammonia": "blue NH₃", "Green Ammonia": "green NH₃",
  };
  // lightness factors by pathway, as plot_carbon_winner_matrix_all_densities._winner_label_color
  const PW_SHADE = {
    "SMR (Grey)": 0.75, "Gray Methanol": 0.75, "Gray Ammonia": 0.75, "CNG (Fossil NA)": 0.80, "RNG (Landfill Gas)": 1.12, "RNG (Dairy Manure)": 1.32,
    "Blue Ammonia": 1.12, "Diesel (AEO)": 0.85, "Electricity (US grid avg)": 1.0,
    "Diesel + Grid Electricity": 1.0, "HVO (UCO / Tallow)": 1.18, "HVO (Soybean Oil)": 1.04, "E-Diesel (FT)": 1.36,
    "SMR + CCS (Blue)": 1.12, "Bio-Methanol": 1.18, "Bio-Methanol + CCS": 1.44, "Electrolysis (Green)": 1.28,
    "Green Ammonia": 1.28, "E-Methanol": 1.32,
  };

  function fuelFamily(pt) {
    if (VARIANTS[pt]) return VARIANTS[pt].fuel; // plug-ins: electricity part split out, as PHET
    if (pt === "BET") return "electricity";
    if (pt === "DICET" || pt === "HET" || pt === "PHET") return "diesel"; // PHET: electricity part split out
    if (pt === "CNG-ICET" || pt === "CNG-HET") return "cng";
    if (pt === "MICET") return "methanol";
    if (pt === "AICET") return "ammonia";
    return "hydrogen";
  }

  // series of the fuel price table (panel_key|pathway) that a record's fuel energy was priced with
  function priceSeries(r) {
    if (r.pser) return r.pser; // the user's truck on another fuel (js/ops.js mineFuel)
    const pk = { DICET: "diesel", HET: "diesel", PHET: "diesel", "CNG-ICET": "cng", "CNG-HET": "cng", MICET: "methanol", AICET: "ammonia",
      "HFCET-350bar": "h2_350", "HFCET-700bar": "h2_700", "HFCET-cc": "h2_cc" }[fuelPt(basePt(r))];
    if (!pk) return null;
    if (pk === "diesel" && (r.pw === "Diesel (AEO)" || r.pw === "Diesel + Grid Electricity")) return "diesel|Diesel (AEO)";
    return pk + "|" + r.pw;
  }
  // discounted price change of a delivery choice for one record: per price-table panel and price case when given
  // (hydrogen, whose paper delivery cost differs by panel and case), else one path for the pathway
  function deliveryPv(dl, r, c) {
    if (!dl) return null;
    if (dl.pvc) { const k = (priceSeries(r) || "").split("|")[0] + "|" + c; if (dl.pvc[k]) return dl.pvc[k]; }
    return dl.pv || null;
  }
  // price multiplier of a record's fuel: per pathway if given (e.g. mult["SMR (Grey)"], mult["HVO (UCO / Tallow)"]), else per carrier family
  // (the user's own truck: the ratio of the fuel price typed for it to the study price, r.fpx)
  function fuelMult(p, r) {
    const fam = r.ffam || fuelFamily(basePt(r));
    if (r.fpx != null && fam !== "electricity") return r.fpx;
    if (fam !== "electricity" && p.mult[r.pw] != null) return p.mult[r.pw];
    if (fam === "diesel" && r.pw !== "Diesel (AEO)" && r.pw !== "Diesel + Grid Electricity") return 1;
    return p.mult[fam] != null ? p.mult[fam] : 1;
  }
  const elecMult = (p, r) => (r.fpx != null && basePt(r) === "BET" ? r.fpx : p.mult.electricity != null ? p.mult.electricity : 1);
  // discounted sum of a fuel price series over n ownership years, at discount rate i
  function pvPrice(meta, key, y, c, n, i) {
    const P = meta.price_series_usd_per_kwh && meta.price_series_usd_per_kwh[key];
    if (!P) return 0;
    const top = Math.max(...Object.keys(P).map(Number)), ci = { l: 0, m: 1, h: 2 }[c];
    let s = 0;
    for (let t = 1; t <= n; t++) s += Math.pow(1 + i, -t) * P[String(Math.min(y + t - 1, top))][ci];
    return s;
  }
  // purchased fuel energy (kWh, excluding PHET grid electricity) per year divided by the discounted ton-miles:
  // PV(fuel cost) = kWh/yr * sum_t beta_t p_t, so kWh/yr / PVtm = (e - eel) / S
  // (r.own, r.disc: the ownership length and discount rate of a record, when the user changed them; js/ops.js)
  function fuelKwhPerPvtm(meta, r, c) {
    const key = priceSeries(r), P = meta.price_pv_sum_usd_per_kwh;
    if ((r.own || r.disc != null) && key) { const S = pvPrice(meta, key, r.y, c, r.own || meta.ownership_years, r.disc != null ? r.disc : meta.discount_rate); return S > 0 ? (r["e_" + c] - r["eel_" + c]) / S : 0; }
    if (!key || !P || !P[key] || !P[key][String(r.y)]) return 0;
    const S = P[key][String(r.y)][{ l: 0, m: 1, h: 2 }[c]];
    return S > 0 ? (r["e_" + c] - r["eel_" + c]) / S : 0;
  }

  /* ---------- data ---------- */
  // Per-mile driver wages: ATRI, An Analysis of the Operational Costs of Trucking: 2025 Update (2024 data, 2024$),
  // wages only. Replaces the model constant LABOR_RATE_PER_MI = 0.79 (no source); the study pays labor by the hour.
  const LABOR_USD_PER_MI = 0.798;
  function loadDataset(json) {
    const { meta, levels, cols } = json;
    meta.labor_usd_per_mi_default = LABOR_USD_PER_MI;
    const n = cols.t.length;
    const dimNames = Object.keys(levels);
    const recs = new Array(n);
    for (let i = 0; i < n; i++) {
      const r = {};
      for (const d of dimNames) r[d] = levels[d][cols[d][i]];
      for (const k in cols) if (!(k in levels)) r[k] = cols[k][i];
      recs[i] = r;
    }
    return { meta, levels, recs };
  }

  const DEFAULT_PARAMS = {
    priceCase: "m",            // l | m | h  (paper low / medium / high energy price trajectory)
    pwMode: "study",           // v109/v110: which fuel pathway a powertrain is shown on: study (the median pathway of its fuel,
                               // PW_STUDY, as the article) | median (component-wise median over its pathways, the article before
                               // 2026-12-26) | best (its lowest-cost pathway) | pick (the pathway chosen for its fuel in pwPick)
    pwPick: null,              // {diesel, cng, methanol, ammonia, hydrogen: pathway}; a fuel left out keeps its median pathway
    mult: { diesel: 1, electricity: 1, hydrogen: 1, cng: 1, methanol: 1, ammonia: 1 },
    laborMode: "hour",         // hour (paper) | mile
    laborRateHr: null,         // null = run value (35 $/h in batchQ)
    laborRateMi: null,         // null = LABOR_USD_PER_MI
    remoteRatio: null,         // driverless trucks per remote operator; null = run value (10)
    supervisorRateHr: null,    // $/h of a remote supervisor; null = the driver's wage (study)
    insDriverless: null,       // insurance of a driverless truck, $/mi; null = as other trucks (study)
    gridEF: null,              // g CO2e per kWh of grid electricity; null = paper (GREET 2025 US mix)
    gridBy: null,              // the same by model year, {"2030": g, ...}; used instead of gridEF when given
    gridAeo: null,             // grid outlook: exact fuel-chain change by powertrain|pathway|year (elec_mix.json aeo fuel_delta)
    fuelEl: null,              // electricity that makes fuel: {k: {pathway: kWh per kWh fuel}, by: {year: g/kWh}, nh3: share}; null = study (0 g)
    fuelUp: null,              // user's upstream emissions: {"pt|pathway|year": {d: g/kWh fuel above the study's, own: bool}}; null = study
    carbonPrice: 0,            // $ per t CO2e
    carbonBasis: "c2g",        // emissions the carbon price applies to: 'c2g' (study) | 'wtw' (fuel cycle) | 'ttw' (tailpipe, biogenic CO2 = 0)
    econ: null,                // economic parameters; null = paper (see econFactors)
    c0Mult: null,              // optional function(record) -> purchase-price multiplier (powertrain markup, app.js)
    tcoMode: "tatco",          // 'tatco' (study $/ton-mi) | 'mile' (standard fixed-VMT $/mi) | 'payload' (fixed-VMT $/ton-mi)
    fixedVmt: null,            // mi/yr applied to all powertrains in 'mile' / 'payload' modes (null -> row's own vmt_yr)
    stdPayMode: "delivered",   // 'delivered' (Fig. 9 wbar = TM/VMT) | 'weightout' (full P_wt) | 'fixed' (chosen min(P, P_wt))
    stdPayTons: null,          // short tons for stdPayMode === 'fixed' (null -> row's legal weight-out payload)
    dslLabPerMi: null,         // diesel per-mile labor ($/mi) for Fig. 9 steps 1-3 (null -> truck's own labor)
    tatcoLabMode: "hour",      // 'hour' (Step 4 study default) | 'permile' (Step 3 diesel per-mile labor)
    ghgScope: "c2g",           // 'c2g' (cradle-to-grave, study default) | 'wtw' (fuel cycle only) | 'wtt' | 'ttw' | 'vc' (vehicle cycle only)
    vcRecycle: "cutoff",       // 'cutoff' (GREET2 default, incoming recycled content, 0 EoL credit) | 'eol' (GREET2 EoL recycling credit)
  };

  /* ---------- payload ----------
     Custom freight density and the weight allowance are re-run by the duty-cycle engine (js/ops.js), which returns
     records with the new payload, ton-miles and energy, so nothing is rescaled here (k = fe = 1). */
  const payloadAdj = (r) => ({ k: 1, fe: 1, out: r.p_out, wt: r.p_wt, cube: r.cube });

  /* ---------- economic parameters ----------
     The stored rows are present values at the paper's 5% over 10 years. js/ops.js re-runs them for another ownership
     length, discount rate or resale decline, so e below has no disc or rvGamma; the rest of this note applies only where
     that engine is not loaded. A different discount rate is applied stream by
     stream: purchase price at t=0 and residual credit at t=T exactly; energy with its own price path (meta series);
     maintenance with its rising per-mile rate (MR_A + MR_B t/T); labor, fees, insurance, replacements and ton-miles as
     level annual streams (they cancel in cost per discounted ton-mile). Exact when the rate equals the paper's. */
  const _ecache = new Map();
  function econFactors(meta, e, own) {
    const E = meta.econ || {};
    const r0 = meta.discount_rate, T0 = meta.ownership_years, T = own || T0;
    const d = Object.assign({ disc: r0, taxExcise: E.tax_excise, taxSales: E.tax_sales, rvGamma: E.rv_gamma, ins: E.ins_usd_per_mi, insRv: E.ins_usd_per_1000_month,
      reg: E.reg_usd_per_yr, toll: E.toll_usd_per_mi, perm: E.permit_usd_per_mi, mrMult: 1, markup: E.markup, index: 1 }, e || {});
    const key = T + JSON.stringify(d);
    if (_ecache.has(key)) return _ecache.get(key);
    const beta = (r) => Array.from({ length: T }, (_, i) => Math.pow(1 + r, -(i + 1)));
    const b = beta(d.disc), b0 = beta(r0), sum = (a) => a.reduce((x, y) => x + y, 0);
    const mrw = (t) => E.mr_a + E.mr_b * (t + 1) / T0;
    const f = {
      d, same: d.disc === r0,
      annuity: sum(b) / sum(b0),
      bT: b[T - 1] / b0[T - 1],
      mr: sum(b.map((x, t) => x * mrw(t))) / sum(b0.map((x, t) => x * mrw(t))),
      tax: (1 + d.taxExcise + d.taxSales) / (1 + E.tax_excise + E.tax_sales), tax7: (1 + d.taxSales) / (1 + E.tax_sales), // box trucks of Class 7: no excise tax
      rv: Math.exp(-(d.rvGamma - E.rv_gamma) * T),
      energy: new Map(), b, b0,
    };
    _ecache.set(key, f);
    return f;
  }
  // ratio of the discounted price sums of one price series (new rate / paper rate) for model year y and case c
  function energyRatio(meta, f, series, y, c) {
    if (f.same || !series) return 1;
    const k = series + "|" + y + "|" + c;
    if (f.energy.has(k)) return f.energy.get(k);
    const S = meta.price_series_usd_per_kwh && meta.price_series_usd_per_kwh[series];
    let v = 1;
    if (S) {
      const ys = Object.keys(S).map(Number), ymax = Math.max(...ys), ci = { l: 0, m: 1, h: 2 }[c];
      const p = (t) => { const yy = Math.min(y + t, ymax); return S[String(yy)] ? S[String(yy)][ci] : 0; };
      let n = 0, d0 = 0;
      for (let t = 0; t < f.b.length; t++) { n += f.b[t] * p(t); d0 += f.b0[t] * p(t); }
      v = d0 > 0 ? n / d0 : f.annuity;
    } else v = f.annuity;
    f.energy.set(k, v);
    return v;
  }

  function withDefaults(meta, p) {
    const q = Object.assign({}, DEFAULT_PARAMS, p || {});
    q.mult = Object.assign({}, DEFAULT_PARAMS.mult, (p && p.mult) || {});
    q.delivery = (p && p.delivery) || null;
    if (q.laborRateHr == null) q.laborRateHr = meta.labor_rate_usd_per_hr;
    if (q.laborRateMi == null) q.laborRateMi = meta.labor_usd_per_mi_default;
    if (q.remoteRatio == null) q.remoteRatio = meta.remote_trucks_per_operator;
    return q;
  }

  /* ---------- TCO equation scaling (Fig. 9 4-step bridge) ----------
     Step 1 ('mile')    : Standard TCO ($/mi) at exogenous annual VMT (fixedVmt) with diesel per-mile labor (dslLabPerMi).
     Step 2 ('payload') : Payload-normalized TCO ($/ton-mi) = TCO_mile / payload, where payload is:
                          - 'delivered' (Fig. 9 default): wbar_s = TM_yr / VMT_yr (actual delivered freight per mile)
                          - 'weightout' : full legal weight-out payload P_wt
                          - 'fixed'     : chosen payload capped at legal limit min(stdPayTons, P_wt)
     Step 3 ('tatco' + tatcoLabMode='permile') : TA-TCO ($/ton-mi) with endogenous VMT & payload, diesel per-mile labor.
     Step 4 ('tatco' + tatcoLabMode='hour')    : TA-TCO ($/ton-mi) with endogenous VMT & payload, hourly on-duty labor (study default). */
  function stdPayloadTons(r, p) {
    const pWt = Math.max(0.5, r.p_wt || 1);
    if (p.stdPayMode === "delivered") {
      const a = payloadAdj(r, p);
      const wbar = r.vmt_yr > 0 ? (r.tm_yr / r.vmt_yr) * a.k : pWt;
      return { tons: Math.max(0.05, wbar), pWt, capped: false, delivered: true };
    }
    if (p.stdPayMode === "fixed" && p.stdPayTons > 0) {
      const capped = p.stdPayTons > pWt + 0.01;
      return { tons: Math.min(p.stdPayTons, pWt), pWt, capped, delivered: false };
    }
    return { tons: pWt, pWt, capped: false, delivered: false };
  }
  function tcoBasis(r, p, a) {
    const mode = p.tcoMode || "tatco";
    if (mode === "tatco") return null;
    const vFix = p.fixedVmt > 0 ? p.fixedVmt : (r.vmt_yr || 1);
    const sv = r.vmt_yr > 0 ? vFix / r.vmt_yr : 1;
    const miCost = r.pvvmt > 0 ? (r.pvtm / r.pvvmt) * a.k : 1;
    const miGhg = r.vmt_yr > 0 ? (r.tm_yr / r.vmt_yr) * a.k : 1;
    if (mode === "mile") {
      return { mode, vFix, sv, costScale: miCost, ghgScale: miGhg, feNet: 1, tons: null, capped: false, delivered: false };
    }
    // mode === "payload": TCO_mile / payload
    const pay = stdPayloadTons(r, p);
    let feNet = 1;
    if (!pay.delivered) {
      const wbar0 = r.vmt_yr > 0 ? r.tm_yr / r.vmt_yr : 0;
      const sl = r.p_wt > 0 ? (r.e_load - r.e_tare) / r.p_wt : 0;
      const e0 = r.e_tare + sl * wbar0;
      const eStd = r.e_tare + sl * pay.tons;
      feNet = (e0 > 0 && Number.isFinite(eStd) && a.fe > 0) ? (eStd / e0) / a.fe : 1;
    }
    return { mode, vFix, sv, costScale: miCost / pay.tons, ghgScale: miGhg / pay.tons, feNet, tons: pay.tons, pWt: pay.pWt, capped: pay.capped, delivered: pay.delivered };
  }

  /* ---------- one record ---------- */
  // Cost components in active unit ($/ton-mi for 'tatco'/'payload', $/mi for 'mile') for price case c ('l'|'m'|'h').
  // activity multiplier of a row: for fuel tankers allowed to refuel or charge at the stations they deliver to, the gain
  // in cycles per operable hour (p.tankG, set by the explorer)
  const uOf = (p, r) => (p.tankG ? p.tankG(r) : 1);
  // Cost components per ton-mile. A record with r.mix (js/ops.js: hub-to-hub service, trips with a driver on board) is the
  // sum of its parts; r.fee is the hub hand-over fee, shown with the tolls.
  function costTm(meta, r, p, c) {
    if (r.mix) {
      const o = {};
      for (const [k] of COST_COMPONENTS) o[k] = 0; o.insv = 0;
      for (const [q, w] of r.mix) { const x = costTm(meta, q, p, c); for (const [k] of COST_COMPONENTS) o[k] += w * x[k]; o.insv += w * x.insv; }
      if (r.fee) o.toll += r.fee * (p.econ ? econFactors(meta, p.econ).d.index : 1);
      return o;
    }
    const u = uOf(p, r);
    const e = r["e_" + c], eel = r["eel_" + c];
    // p.eScale(r, c): multipliers of the fuel cost, the grid electricity cost and a delivery change (sensitivity analyses)
    const es = p.eScale ? p.eScale(r, c) : null, em = elecMult(p, r) * (es ? es[1] : 1);
    let energy = (e - eel) * fuelMult(p, r) * (es ? es[0] : 1) + eel * em;
    // fuel-delivery change: delivery[pathway] = { pv: {year: sum_t beta_t dP_t in $/kWh}, g: g CO2e/kWh }
    const dpv = r.fpx != null ? null : deliveryPv(p.delivery && p.delivery[r.pw], r, c); // a price typed for the user's truck includes delivery
    if (dpv && dpv[String(r.y)]) energy += fuelKwhPerPvtm(meta, r, c) * dpv[String(r.y)] * (es ? es[2] : 1);
    let lab;
    const useDslLab = p.dslLabPerMi != null && (p.tcoMode !== "tatco" || p.tatcoLabMode === "permile");
    if (useDslLab) {
      // Fig. 9 steps 1-3: per-mile labor at diesel rate (scales with user wage / remote ratio, ignores charging dwell time)
      lab = p.dslLabPerMi * r.pvvmt / r.pvtm;
    } else if (p.laborMode === "mile" && r.role !== "Driverless") {
      // per-mile mode (_annual_labor_miles): all miles of driven trucks. Driverless trucks pay remote supervision by the
      // hour (below) in both modes; the model's own per-mile mode charges them nothing.
      lab = p.laborRateMi * r.pvvmt / r.pvtm;
    } else {
      lab = r.lab * ((r.role === "Driverless" && p.supervisorRateHr != null ? p.supervisorRateHr : p.laborRateHr) / meta.labor_rate_usd_per_hr);
      if (r.role === "Driverless") lab *= meta.remote_trucks_per_operator / p.remoteRatio;
      // same paid hours a year, more cycles in them: hourly labor is spread over more ton-miles
      if (p.tankG) lab /= u;
    }
    // fixed costs (purchase net of resale, registration) are spread over fewer/more ton-miles when activity changes
    // insurance: liability per mile (insMi, $/mi) and collision and comprehensive on the truck's value (insv, fixed per year)
    const insMi = r.role === "Driverless" && p.insDriverless != null ? p.insDriverless : null, mi = r.pvvmt / r.pvtm, insv = r.ins - meta.econ.ins_usd_per_mi * mi;
    const o = { buy: r.buy / u, energy, rep: r.rep, lab, ins: insMi == null ? r.ins : insMi * mi + insv, reg: r.reg / u, perm: r.perm, toll: r.toll, mr: r.mr, insv };
    if (p.econ || p.c0Mult) {
      const f = econFactors(meta, p.econ, r.own), E = meta.econ, A = f.annuity;
      // r.rvx: the part of the resale credit from replaced parts, which carry no purchase tax
      const c0f = (r.t === "C8" ? f.tax : f.tax7) * (p.c0Mult ? p.c0Mult(r) : 1), rx = r.rvx || 0;
      if (r.c0 != null) o.buy = (r.buy + r.c0 * (c0f - 1) - (r.rvc - rx) * (c0f * f.rv * f.bT - 1) - rx * (f.rv * f.bT - 1)) / A / u;
      if (!f.same) {
        const eel2 = eel * em;
        const re = energyRatio(meta, f, priceSeries(r), r.y, c);
        const rel = energyRatio(meta, f, "electricity|Electricity (Depot)", r.y, c);
        o.energy = ((energy - eel2) * re + eel2 * rel) / A;
      }
      o.mr = r.mr * f.mr / A * f.d.mrMult;
      o.insv = insv * c0f * f.d.insRv / E.ins_usd_per_1000_month; o.ins = (insMi == null ? f.d.ins : insMi) * mi + o.insv;
      o.reg = r.reg / u * f.d.reg / E.reg_usd_per_yr;
      o.toll = r.toll * f.d.toll / E.toll_usd_per_mi;
      o.perm = r.perm * f.d.perm / E.permit_usd_per_mi;
      if (f.d.index !== 1) { for (const [k] of COST_COMPONENTS) o[k] *= f.d.index; o.insv *= f.d.index; }
    }
    return o;
  }
  // the purchase price (with taxes) inside the purchase cost of a record, $ per ton-mile; the rest of that cost is the
  // resale value. And the record's discounted ton-miles at the user's discount rate.
  function buyTm(meta, r, p) {
    if (r.mix) return r.mix.reduce((s, [q, w]) => s + w * buyTm(meta, q, p), 0);
    if (r.c0 == null) return null;
    if (!p.econ && !p.c0Mult) return r.c0 / uOf(p, r);
    const f = econFactors(meta, p.econ, r.own);
    return r.c0 * (r.t === "C8" ? f.tax : f.tax7) * (p.c0Mult ? p.c0Mult(r) : 1) / f.annuity / uOf(p, r) * f.d.index;
  }
  const pvTm = (meta, r, p) => r.pvtm * uOf(p, r) * (p.econ ? econFactors(meta, p.econ, r.own).annuity : 1);
  function rowCost(meta, r, p, c) {
    const a = payloadAdj(r, p);
    const b = tcoBasis(r, p, a);
    const o = costTm(meta, b && p.fixedVmt > 0 && hooks.atMiles ? atMi(r, b.vFix) : r, p, c);
    if (b) {
      o.buy *= b.costScale / b.sv;
      o.reg *= b.costScale / b.sv;
      o.energy *= b.costScale * b.feNet;
      if (p.fixedVmt > 0 && hooks.atMiles) {
        o.rep /= b.sv; // replacements at the common mileage, spread over it
        // the common mileage is the same in every year: annual costs per mile of the average year, not of the discounted miles
        const T = r.own || meta.ownership_years || 10, d = r.disc != null ? r.disc : meta.discount_rate, k = r.vmt_yr > 0 ? r.pvvmt / (r.vmt_yr * (d > 0 ? (1 - Math.pow(1 + d, -T)) / d : T)) : 1;
        // tolls, permits, liability insurance, and maintenance are rates per mile; insurance on the truck's value is a cost per year, as the registration fee
        const iv = o.insv; o.insv = iv / b.sv * k; o.ins = o.ins - iv + o.insv;
        for (const q of ["buy", "reg", "energy", "rep"].concat(p.dslLabPerMi != null ? [] : ["lab"])) o[q] *= k;
      }
      for (const k of ["rep", "lab", "ins", "insv", "perm", "toll", "mr"]) o[k] *= b.costScale;
    }
    let tot = 0;
    for (const [k] of COST_COMPONENTS) tot += o[k];
    o.total = tot;
    return o;
  }

  // Cradle-to-grave GHG components in active unit (g CO2e/ton-mi for 'tatco'/'payload', g CO2e/mi for 'mile').
  function ghgTm(meta, r, p) { // per ton-mile
    if (r.mix) {
      const o = {};
      for (const [q, w] of r.mix) { const x = ghgTm(meta, q, p); for (const k in x) o[k] = (o[k] || 0) + w * x[k]; }
      return o;
    }
    const u = uOf(p, r);
    let wtw = r.wtw;
    // grid electricity: charging (r.elw) and hydrogen compression, precooling and liquefaction (r.sel); hydrogen delivery
    // and natural-gas compression below (meta.fuel_grid_g)
    const gef = p.gridBy ? p.gridBy[String(r.y)] : p.gridEF;
    const gx = gef != null ? gef / meta.grid_ef_g_per_kwh[String(r.y)] - 1 : 0;
    // fuels whose upstream emissions the user typed in or imported: that value replaces production, delivery and
    // station electricity together, so the electricity and delivery choices no longer act on them
    // (r.cfu: the user's own fuel, whose factors were typed with the truck: none of these act on it)
    const fu = !r.cfu && p.fuelUp && p.fuelUp[fuelPt(basePt(r)) + "|" + r.pw + "|" + r.y], own = !!(fu && fu.own), sel = own ? 0 : r.sel || 0;
    // a grid outlook (p.gridAeo: fuel_delta of data/elec_mix.json "aeo") carries the exact year-by-year change of the
    // fuel-chain grid electricity, g CO2e per kWh of fuel: [station, delivery medium, low, high]
    const gad = !own && !r.cfu && p.gridAeo && p.gridAeo[fuelPt(basePt(r)) + "|" + r.pw + "|" + r.y];
    const selx = gad ? gad[0] * (r.kfu || 0) : sel * gx;
    wtw += (r.elw || 0) * gx + selx;
    if (fu) wtw += fu.d * (r.kfu || 0);
    // electricity used to make hydrogen, ammonia, e-methanol and e-diesel (the study: zero-emission electricity)
    const fe = !own && !r.cfu && p.fuelEl && p.fuelEl.k[r.pw];
    if (fe) wtw += fe * (fuelPt(basePt(r)) === "AICET" ? p.fuelEl.nh3 : 1) * p.fuelEl.by[String(r.y)] * (r.kfu || 0);
    // Delivery and conditioning stage (wtt_stages.py, as in the study's life-cycle figure). A delivery leg chosen in the
    // explorer replaces the study's transport part of it (r.dtd: hydrogen transmission and distribution, methanol and
    // ammonia transport and distribution); station compression and conditioning stay.
    let dlv = own ? 0 : (r.dlv || 0) + selx;
    const dl = !r.cfu && p.delivery && p.delivery[r.pw];
    // hydrogen delivery mode of the price case (low: pipeline, high: tube trailer; the records hold the medium case).
    // A delivery leg chosen in the explorer replaces the study's transport, so the case change is left out then.
    const hc = !own && !r.cfu && !(dl && dl.g != null && Number.isFinite(dl.g)) && p.priceCase && p.priceCase !== "m" && meta.h2_case_dwtw
      && meta.h2_case_dwtw[fuelPt(basePt(r)) + "|" + r.pw + "|" + r.y];
    if (hc) { const x = hc[p.priceCase === "l" ? 0 : 1] * (r.kfu || 0); wtw += x; dlv += x; }
    // grid electricity inside fuel chains (meta.fuel_grid_g, fix_multiyear.fuel_grid): hydrogen delivery from plant to
    // station (left out when a delivery leg chosen here replaces it) and natural-gas compression and upgrading
    const fg = gad ? gad.slice(1) : gx && !own && !r.cfu && meta.fuel_grid_g && meta.fuel_grid_g[fuelPt(basePt(r)) + "|" + r.pw + "|" + r.y];
    if (fg) {
      const h2 = fuelPt(basePt(r)).startsWith("HFCET"); // v114: and the plug-in fuel-cell trucks
      if (!(h2 && dl && dl.g != null && Number.isFinite(dl.g))) {
        const x = fg[p.priceCase === "l" ? 1 : p.priceCase === "h" ? 2 : 0] * (r.kfu || 0) * (gad ? 1 : gx);
        wtw += x; if (h2) dlv += x;
      }
    }
    if (!own && dl && dl.g != null && Number.isFinite(dl.g) && r.tm_yr > 0) {
      const ch = dl.g * (r.own ? r.kfu : fuelKwhPerPvtm(meta, r, "m") * r.pvtm / r.tm_yr) - (r.dtd || 0); // kWh per ton-mile
      wtw += ch; dlv += ch;
    }
    const a = payloadAdj(r, p), ef = a.fe / a.k;
    const el_wtt = Math.max(0, (r.elw || 0) * (1 + gx) * ef);
    wtw *= ef; dlv *= ef;
    const ttw = r.ttw * ef, vk = 1 / a.k;
    return {
      wtw, fprod: wtw - ttw - dlv, dlv, wtt: wtw - ttw, ttw, el_wtt: Math.min(Math.max(0, wtw - ttw), el_wtt),
      vc_glid: r.v_glider / u * vk,
      vc_trl: r.v_trailer / u * vk,
      vc_eng: r.v_powertrain / u * vk,
      vc_bat: r.v_battery / u * vk,
      vc_stor: r.v_fuel_storage / u * vk,
      vc_body: (r.v_glider + r.v_trailer) / u * vk,
      vc_pt: (r.v_powertrain + r.v_battery + r.v_fuel_storage) / u * vk,
      vc_asm: r.v_assembly / u * vk,
      vc_rep: r.v_replacements * vk,
      vc_eol: 0,
    };
  }
  function rowGhg(meta, r, p) {
    const o = ghgTm(meta, r, p), a = payloadAdj(r, p);
    const b = tcoBasis(r, p, a);
    if (b) {
      const gf = b.ghgScale * b.feNet;
      o.fprod *= gf; o.dlv *= gf; o.wtt *= gf; o.ttw *= gf;
      o.wtw *= gf;
      const bf = b.ghgScale / b.sv;
      o.vc_glid *= bf; o.vc_trl *= bf; o.vc_eng *= bf; o.vc_bat *= bf; o.vc_stor *= bf;
      o.vc_body *= bf; o.vc_pt *= bf; o.vc_asm *= bf;
      o.vc_rep *= b.ghgScale;
    }
    o.vc_gross = o.vc_body + o.vc_pt + o.vc_asm + o.vc_rep;
    o.vc_eol = p.vcRecycle === "eol" ? vcEolCredit(r, o) : 0;
    o.vc = o.vc_gross + o.vc_eol;
    o.c2g = o.wtw + o.vc;
    if (p.ghgScope === "wtw" || p.ghgScope === "wtt" || p.ghgScope === "ttw") {
      o.vc_glid = 0; o.vc_trl = 0; o.vc_eng = 0; o.vc_bat = 0; o.vc_stor = 0;
      o.vc_body = 0; o.vc_pt = 0; o.vc_asm = 0; o.vc_rep = 0; o.vc_eol = 0; o.vc_gross = 0; o.vc = 0;
      o.total = p.ghgScope === "wtt" ? o.wtt : p.ghgScope === "ttw" ? o.ttw : o.wtw;
    } else if (p.ghgScope === "vc") {
      o.fprod = 0; o.dlv = 0; o.wtt = 0; o.ttw = 0; o.el_wtt = 0; o.wtw = 0;
      o.total = o.vc;
    } else {
      o.total = o.c2g;
    }
    return o;
  }

  // g CO2e per ton-mile that the carbon price is charged on, independent of the GHG view: cradle-to-grave (study),
  // fuel cycle (well-to-wheel) or tailpipe only (GREET tank-to-wheel: biogenic CO2 counted as zero, CH4 and N2O kept).
  function carbonGhg(meta, r, p) {
    const o = rowGhg(meta, r, p.ghgScope === "c2g" ? p : Object.assign({}, p, { ghgScope: "c2g" }));
    return p.carbonBasis === "ttw" ? o.ttw : p.carbonBasis === "wtw" ? o.wtw : o.c2g;
  }

  // Unit conversion of a per-ton-mile quantity of record r to the chosen metric.
  //   tonmi: as is | mile: x discounted ton-miles / discounted miles | year: equivalent annual (cost: PV x CRF; GHG: annual)
  function costFactor(meta, r, p, metric) {
    if (p && p.tcoMode && p.tcoMode !== "tatco") return 1;
    if (metric === "mile") return r.pvtm / r.pvvmt * payloadAdj(r, p).k;
    if (metric === "year") return r.pvtm * uOf(p, r) * meta.crf * payloadAdj(r, p).k;
    return 1;
  }
  function ghgFactor(r, p, metric) {
    if (p && p.tcoMode && p.tcoMode !== "tatco") return 1;
    if (metric === "mile") return r.tm_yr / r.vmt_yr * payloadAdj(r, p).k;
    if (metric === "year") return r.tm_yr * uOf(p, r) * payloadAdj(r, p).k / 1e6; // t CO2e per year
    return 1;
  }

  /* ---------- statistics (multiplicity-aware: a record with n = 2 counts twice, as in the run files) ---------- */
  function wmedian(vals, ws) {
    const idx = vals.map((v, i) => i).filter((i) => Number.isFinite(vals[i]));
    if (!idx.length) return NaN;
    idx.sort((a, b) => vals[a] - vals[b]);
    let N = 0;
    for (const i of idx) N += ws ? ws[i] : 1;
    const at = (k) => { let c = 0; for (const i of idx) { c += ws ? ws[i] : 1; if (c > k) return vals[i]; } return vals[idx[idx.length - 1]]; };
    return N % 2 ? at((N - 1) / 2) : 0.5 * (at(N / 2 - 1) + at(N / 2));
  }
  function wmean(vals, ws) {
    let s = 0, w = 0;
    vals.forEach((v, i) => { const k = ws ? ws[i] : 1; s += v * k; w += k; });
    return s / w;
  }
  function groupBy(arr, keyFn) {
    const m = new Map();
    for (const x of arr) { const k = keyFn(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    return m;
  }

  /* ---------- selecting rows ---------- */
  // scen: {table, year, duty_cycle, application, logistics_model, cab_type, human_role, overnight_rest}
  // opts: {density: 'weight'|'mid'|'cube', success: 'combined'|'np'|'ps', pts: [..] | null, pathways: [..] | null}
  function selectRows(ds, scen, opts) {
    opts = opts || {};
    const tanker = scen.application === "Fuel Tanker";
    let base = ds.recs.filter((r) => r.t === scen.table && r.y === scen.year && r.duty === scen.duty_cycle &&
      r.app === scen.application && r.log === scen.logistics_model && r.cab === scen.cab_type && r.role === scen.human_role);
    // plot_tatco_cost_breakdown._scenario_subset: driverless scenarios fall back to every rest pattern if none matches
    const rest = base.filter((r) => r.rest === scen.overnight_rest);
    base = rest.length || scen.human_role !== "Driverless" ? rest : base;
    const dens = opts.density || "weight";
    base = base.filter((r) => {
      if (tanker) return r.dens === "FORCED_WEIGHT_OUT";
      if (dens === "weight") return r.dens === "NMFC_65" && r.regime === "weight-out";
      if (dens === "cube") return r.dens === "NMFC_175" && r.regime === "cube-out";
      if (dens === "full") return r.dens === "NMFC_65"; // full payload rows of the life-cycle GHG figure
      return r.dens === "NMFC_85";
    });
    const succ = opts.success || "combined";
    if (succ === "np") base = base.filter((r) => r.succ === "No Program");
    if (succ === "ps") base = base.filter((r) => r.succ === "Program Success");
    if (opts.pts) base = base.filter((r) => opts.pts.includes(r.pt));
    if (opts.pathways) base = base.filter((r) => opts.pathways.includes(r.pw));
    return base;
  }

  /* ---------- paper aggregation of TA-TCO bars ---------- */
  // Preserve paper-baseline parity for "By powertrain" summary bars: keep DICET/HET/PHET on conventional diesel
  // (and MICET on its 3 core pathways) when those baseline pathways are active; drop-in HVO/E-Diesel/BECCS
  // appear individually in "By fuel pathway", GHG, Carbon pricing, and Winner map views.
  function corePaths(k, g0) {
    let g = g0;
    if (k === "DICET" || k === "HET" || k === "PHET") g = g0.filter((r) => r.pw === "Diesel (AEO)" || r.pw === "Diesel + Grid Electricity");
    else if (k === "MICET") g = g0.filter((r) => r.pw !== "Bio-Methanol + CCS");
    return g.length ? g : g0;
  }
  // v109: the pathway setting. PW_CHOICES: the pathways a user can choose for each fuel (those every truck of that fuel
  // has); the plug-in diesel truck runs conventional diesel as "Diesel + Grid Electricity". PW_STUDY: the article's
  // median pathways (model_v2 truck figures, gas_engine_map_2026-12-26/scripts/13_figs_named.py REF; at medium prices
  // the middle-cost pathway of each fuel: landfill-gas RNG, bio-methanol, blue ammonia, blue hydrogen).
  const PW_CHOICES = {
    diesel: ["Diesel (AEO)", "HVO (UCO / Tallow)", "HVO (Soybean Oil)", "E-Diesel (FT)"],
    cng: ["CNG (Fossil NA)", "RNG (Landfill Gas)", "RNG (Dairy Manure)"],
    methanol: ["Gray Methanol", "Bio-Methanol", "E-Methanol"],
    ammonia: ["Gray Ammonia", "Blue Ammonia", "Green Ammonia"],
    hydrogen: ["SMR (Grey)", "SMR + CCS (Blue)", "Electrolysis (Green)"],
  };
  const PW_STUDY = { diesel: "Diesel (AEO)", cng: "RNG (Landfill Gas)", methanol: "Bio-Methanol", ammonia: "Blue Ammonia", hydrogen: "SMR + CCS (Blue)" };
  const pickedPw = (pt, p) => {
    const mode = (p && p.pwMode) || "study";
    if (mode !== "pick" && mode !== "study") return null;
    const f = fuelFamily(pt), w = (mode === "pick" && p.pwPick && p.pwPick[f]) || PW_STUDY[f];
    return w && basePt({ pt }) === "PHET" && w === "Diesel (AEO)" ? "Diesel + Grid Electricity" : w || null;
  };
  // cost of a group of rows at its least-cost design range (the cost bars' rule), for choosing the lowest-cost pathway
  function bestRangeCost(meta, g, p, f) {
    let v0 = Infinity;
    for (const [, gg] of groupBy(g, (r) => r.rng)) {
      const v = wmedian(gg.map((r) => f(r)), gg.map((r) => r.n));
      if (v < v0) v0 = v;
    }
    return v0;
  }
  // rows of option k (a powertrain) under the pathway setting; f(r): the cost that ranks pathways (default: TA-TCO at the
  // prices in use). The user's own truck keeps the median pooling; fuels with one pathway keep it.
  function pwSelect(meta, k, g0, p, f) {
    const mode = (p && p.pwMode) || "study";
    if (mode === "median" || String(k).startsWith("MY") || !g0.length) return corePaths(k, g0);
    const byPw = groupBy(g0, (r) => r.pw);
    if (byPw.size < 2) return g0;
    if (mode === "pick" || mode === "study") {
      const w = pickedPw(g0[0].pt, p);
      return w && byPw.has(w) ? byPw.get(w) : corePaths(k, g0);
    }
    const cost = f || ((r) => rowCost(meta, r, p, p.priceCase).total);
    let best = null;
    for (const pw of [...byPw.keys()].sort()) {
      const v = bestRangeCost(meta, byPw.get(pw), p, cost);
      if (best === null || v < best.v) best = { v, pw };
    }
    return byPw.get(best.pw);
  }
  // Total cost and design range of each option, the same numbers as the cost bars but without the other price cases (for
  // the sensitivity analyses, which need them thousands of times). groups: Map option -> rows (optionRows).
  // v109: p.pwMode "study"/"pick" keep the median or chosen pathway's rows; "median" the core pathways; "best" keeps all
  // pathways and optionCost takes the lowest-cost one again at each set of inputs (as the design range).
  function optionRows(rows, p) {
    const out = new Map(), mode = (p && p.pwMode) || "study";
    for (const [k, g] of groupBy(rows, (r) => r.pt))
      out.set(k, mode === "best" && !String(k).startsWith("MY") ? g : mode === "median" ? corePaths(k, g) : pwSelect(null, k, g, p));
    for (const [k, g] of groupBy(rows, (r) => r.pt + "|" + r.pw)) out.set(k, g);
    return out;
  }
  function optionCost(meta, g, p, range) {
    if (!g.length) return null;
    if (p && p.pwMode === "best" && g.some((r) => r.pw !== g[0].pw)) {
      let best = null;
      for (const [, gg] of [...groupBy(g, (r) => r.pw)].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        const c = optionCost(meta, gg, Object.assign({}, p, { pwMode: "median" }), range);
        if (!c) continue;
        // ranked as the sensitivity analyses report it: TA-TCO plus the carbon cost when a carbon price is set
        c.rank = c.total + (p.carbonPrice > 0 ? p.carbonPrice * wmedian(c.sel.map((x) => carbonGhg(meta, x[0], p)), c.sel.map((x) => x[0].n)) / 1e6 : 0);
        if (best === null || c.rank < best.rank) best = c;
      }
      if (best) best.pw = best.sel[0][0].pw;
      return best;
    }
    const c = p.priceCase, all = g.map((r) => [r, rowCost(meta, r, p, c)]);
    let rg = null, v0 = Infinity;
    if (range === "best" || range == null) {
      // the range is chosen at the energy prices in use, as in the cost bars
      for (const [rr, gg] of groupBy(all, (x) => x[0].rng)) {
        const v = wmedian(gg.map((x) => x[1].total), gg.map((x) => x[0].n));
        if (v < v0 || (v === v0 && rr < rg)) { v0 = v; rg = rr; }
      }
    } else rg = g[0].pt === "MY" ? g[0].rng : Number(range);
    const sel = all.filter((x) => x[0].rng === rg);
    if (!sel.length) return null;
    const ws = sel.map((x) => x[0].n);
    if (sel.length === 1) return { total: sel[0][1].total, range: rg, sel };
    let total = 0;
    for (const [ck] of COST_COMPONENTS) total += wmedian(sel.map((x) => x[1][ck]), ws);
    return { total, range: rg, sel };
  }
  // groupKey 'pt' reproduces the paper (median pathway, median across program cases; v110); 'ptpw' keeps pathways apart.
  // range: 'best' (cheapest median TA-TCO at the price case in use; the paper's is the medium case) or a range tier in miles.
  function costBars(ds, rows, params, o) {
    o = Object.assign({ groupKey: "pt", range: "best", metric: "tonmi", includeCarbon: false }, o || {});
    const meta = ds.meta, p = withDefaults(meta, params);
    const key = o.groupKey === "ptpw" ? (r) => r.pt + "|" + r.pw : (r) => r.pt;
    const out = [];
    for (const [k, g0] of groupBy(rows, key)) {
      const g = o.groupKey === "pt" ? pwSelect(meta, k, g0, p, (r) => rowCost(meta, r, p, p.priceCase).total * costFactor(meta, r, p, o.metric) +
        (o.includeCarbon && p.carbonPrice > 0 ? p.carbonPrice * carbonGhg(meta, r, p) / 1e6 * costFactor(meta, r, p, o.metric) : 0)) : g0;
      let rg;
      if (o.range === "best") {
        // _select_best_range_per_powertrain: median of the row totals by range, at the energy prices in use (the paper: medium); min, ties -> shorter range
        let best = null;
        for (const [rr, gg] of groupBy(g, (r) => r.rng)) {
          const v = wmedian(gg.map((r) => rowCost(meta, r, p, p.priceCase).total * costFactor(meta, r, p, o.metric)), gg.map((r) => r.n));
          if (best === null || v < best.v || (v === best.v && rr < best.rng)) best = { v, rng: rr };
        }
        rg = best.rng;
      } else rg = k.startsWith("MY") ? g[0].rng : Number(o.range); // the user's truck has its own range
      const sel = g.filter((r) => r.rng === rg);
      if (!sel.length) continue;
      const ws = sel.map((r) => r.n);
      const bar = { key: k, pt: sel[0].pt, pw: o.groupKey === "ptpw" ? sel[0].pw : null, range: rg, n_rows: sel.length };
      // v109: the one pathway a pooled bar stands for (median, lowest-cost or chosen pathway; null with the median pooling)
      bar.pwSel = o.groupKey === "pt" && p.pwMode !== "median" && new Set(sel.map((r) => r.pw)).size === 1 && new Set(g0.map((r) => r.pw)).size > 1 ? sel[0].pw : null;
      // _aggregate_panel: component-wise medians per price case; the bar is the sum of the medians
      for (const c of ["l", p.priceCase, "h"]) {
        const comps = {};
        let tot = 0;
        for (const [ck] of COST_COMPONENTS) {
          comps[ck] = wmedian(sel.map((r) => rowCost(meta, r, p, c)[ck] * costFactor(meta, r, p, o.metric)), ws);
          tot += comps[ck];
        }
        if (c === p.priceCase) { bar.comps = comps; bar.total = tot; }
        if (c === "l") bar.total_low = tot;
        if (c === "h") bar.total_high = tot;
      }
      // optional carbon-cost segment: carbon price x cradle-to-grave GHG (median over the same rows)
      if (o.includeCarbon && p.carbonPrice > 0) {
        const cc = wmedian(sel.map((r) => p.carbonPrice * carbonGhg(meta, r, p) / 1e6 * costFactor(meta, r, p, o.metric)), ws);
        bar.comps.carbon = cc; bar.total += cc; bar.total_low += cc; bar.total_high += cc;
      }
      bar.ghg = wmedian(sel.map((r) => rowGhg(meta, r, p).total), ws);
      // error bar = low-to-high energy price range (clipped at zero, as _aggregate_panel)
      bar.err_lo = Math.max(0, bar.total - bar.total_low);
      bar.err_hi = Math.max(0, bar.total_high - bar.total);
      bar.tm_yr = wmedian(sel.map((r) => {
        const b = tcoBasis(r, p, payloadAdj(r, p));
        if (!b) return r.tm_yr * uOf(p, r);
        return b.mode === "mile" ? b.vFix * uOf(p, r) : b.vFix * uOf(p, r) * b.tons;
      }), ws);
      bar.payload_t = p.tcoMode === "payload" ? wmedian(sel.map((r) => stdPayloadTons(r, p).tons), ws) : null;
      bar.capped = sel.some((r) => { const b = tcoBasis(r, p, payloadAdj(r, p)); return b && b.capped; });
      out.push(bar);
    }
    out.sort((a, b) => a.total - b.total || (a.key < b.key ? -1 : 1));
    return out;
  }

  /* ---------- life-cycle GHG bars (fig_lifecycle_ghg.lifecycle) ---------- */
  // per powertrain-pathway: mean within each (range tier, program case), then the median of those group means.
  // the article's range tiers: figures with a median over design ranges use these, not the battery-electric truck's sizes
  // between them (each case's least-cost range still comes from every size); the user's own truck keeps its ranges
  const stdTier = (r) => r.pt === "MY" || (/^C7/.test(r.t) ? [100, 200] : r.duty === "Long-Haul" ? [300, 600, 900] : [150, 300, 450]).includes(r.rng);
  const onTiers = (g) => { const q = g.filter(stdTier); return q.length ? q : g; };
  function ghgBars(ds, rows, params, o) {
    o = Object.assign({ range: "all", metric: "tonmi" }, o || {});
    const meta = ds.meta, p = withDefaults(meta, params);
    const isVc = p.ghgScope === "vc";
    const keyFn = isVc ? (r) => r.pt : (r) => r.pt + "|" + r.pw;
    const out = [];
    for (const [k, g0] of groupBy(rows, keyFn)) {
      const g = o.range === "all" ? onTiers(g0) : g0.filter((r) => r.rng === Number(o.range) || r.pt === "MY");
      if (!g.length) continue;
      const groups = [...groupBy(g, (r) => r.rng + "|" + r.succ).values()].map((gg) => {
        const ws = gg.map((r) => r.n), m = {};
        const vals = gg.map((r) => { const x = rowGhg(meta, r, p), f = ghgFactor(r, p, o.metric); const y = {}; for (const q in x) y[q] = x[q] * f; return y; });
        for (const q of Object.keys(vals[0])) m[q] = wmean(vals.map((v) => v[q]), ws);
        return m;
      });
      const med = {};
      for (const q of Object.keys(groups[0])) med[q] = wmedian(groups.map((m) => m[q]));
      // The paper's total is median(WTW) + median(vehicle cycle) (lifecycle_ghg_<tag>.csv). Medians of the individual
      // segments need not add up to that, so the segments split those two medians in proportion to their own medians.
      const vcEol = med.vc_eol || 0;
      const vcNet = med.vc_gross + vcEol;
      const bar = { key: k, pt: g[0].pt, pw: isVc ? null : g[0].pw, comps: {}, wtw: med.wtw, vc: vcNet, vc_gross: med.vc_gross, vc_eol: vcEol };
      const split = (keys, total) => {
        const s = keys.reduce((a, q) => a + med[q], 0);
        if (Math.abs(total) < 1e-12) { for (const q of keys) bar.comps[q] = 0; return; }
        for (const q of keys) bar.comps[q] = Math.abs(s) > 1e-12 ? total * med[q] / s : total / keys.length;
      };
      split(["fprod", "dlv", "ttw"], med.wtw);
      split(["vc_body", "vc_pt", "vc_asm", "vc_rep"], med.vc_gross);
      split(["vc_glid", "vc_trl", "vc_eng", "vc_bat", "vc_stor", "vc_asm", "vc_rep"], med.vc_gross);
      bar.comps.vc_eol = vcEol;
      bar.el_wtt = Math.min(Math.max(0, bar.comps.fprod + bar.comps.dlv), med.el_wtt || 0);
      bar.total = p.ghgScope === "wtw" ? med.wtw : p.ghgScope === "wtt" ? bar.comps.fprod + bar.comps.dlv : p.ghgScope === "ttw" ? bar.comps.ttw : isVc ? vcNet : med.wtw + vcNet;
      const totArr = groups.map((m) => (isVc ? m.vc : m.total));
      bar.min = Math.min(...totArr); bar.max = Math.max(...totArr);
      out.push(bar);
    }
    if (isVc) out.sort((a, b) => a.total - b.total || PT_ORDER.indexOf(a.pt) - PT_ORDER.indexOf(b.pt));
    else out.sort((a, b) => PT_ORDER.indexOf(a.pt) - PT_ORDER.indexOf(b.pt) || a.total - b.total);
    return out;
  }

  /* ---------- carbon price: GC-TCO and the least-cost option ---------- */
  // configs = (powertrain, pathway, range); value = median TA-TCO + p x median C2G / 1e6 over the remaining rows
  // (program cases), as ConfigCurve / _winner in plot_carbon_winner_matrix_all_densities.py.
  function configs(ds, rows, params) {
    const meta = ds.meta, p = withDefaults(meta, params);
    const out = [];
    for (const [k, g] of groupBy(rows, (r) => r.pt + "|" + r.pw + "|" + r.rng)) {
      const ws = g.map((r) => r.n);
      out.push({
        key: k, pt: g[0].pt, pw: g[0].pw, range: g[0].rng,
        ta: wmedian(g.map((r) => rowCost(meta, r, p, p.priceCase).total), ws),
        ghg: wmedian(g.map((r) => rowGhg(meta, r, p).total), ws),
        cghg: wmedian(g.map((r) => carbonGhg(meta, r, p)), ws),
      });
    }
    return out;
  }
  const gctco = (c, tau) => c.ta + tau * (c.cghg != null ? c.cghg : c.ghg) / 1e6;
  function winner(cfgs, tau) {
    let best = null;
    for (const c of cfgs) { const v = gctco(c, tau); if (best === null || v < best.v) best = { c, v }; }
    return best;
  }
  // lower envelope over range tiers for each powertrain-pathway (for GC-TCO vs carbon price lines)
  function envelope(cfgs, taus) {
    const out = [];
    for (const [k, g] of groupBy(cfgs, (c) => c.pt + "|" + c.pw)) {
      out.push({ key: k, pt: g[0].pt, pw: g[0].pw, y: taus.map((t) => Math.min(...g.map((c) => gctco(c, t)))),
        range: taus.map((t) => g.reduce((a, c) => (gctco(c, t) < gctco(a, t) ? c : a)).range) });
    }
    return out;
  }
  // carbon price at which option b becomes cheaper than option a (null if never / already)
  function breakeven(a, b) {
    const dTa = b.ta - a.ta, cg = (c) => (c.cghg != null ? c.cghg : c.ghg), dG = cg(a) - cg(b);
    if (dTa <= 0) return 0;
    if (dG <= 0) return null;
    return dTa / dG * 1e6;
  }

  /* ---------- colours ---------- */
  function hexToRgb(h) { const v = parseInt(h.slice(1), 16); return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; }
  function rgbToHex(c) { return "#" + c.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, "0")).join(""); }
  function shade(hex, f) { // colorsys HLS lightness scaling, as _adjust_lightness
    const [r, g, b] = hexToRgb(hex), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let l = (mx + mn) / 2, s = 0, h = 0;
    if (mx !== mn) {
      const d = mx - mn;
      s = l <= 0.5 ? d / (mx + mn) : d / (2 - mx - mn);
      const rc = (mx - r) / d, gc = (mx - g) / d, bc = (mx - b) / d;
      h = r === mx ? bc - gc : g === mx ? 2 + rc - bc : 4 + gc - rc;
      h = ((h / 6) % 1 + 1) % 1;
    }
    l = Math.max(0, Math.min(1, l * f));
    if (s === 0) return rgbToHex([l, l, l]);
    const m2 = l <= 0.5 ? l * (1 + s) : l + s - l * s, m1 = 2 * l - m2;
    const v = (hh) => { hh = ((hh % 1) + 1) % 1; return hh < 1 / 6 ? m1 + (m2 - m1) * hh * 6 : hh < 0.5 ? m2 : hh < 2 / 3 ? m1 + (m2 - m1) * (2 / 3 - hh) * 6 : m1; };
    return rgbToHex([v(h + 1 / 3), v(h), v(h - 1 / 3)]);
  }
  // your own truck: violet, checked with the dataviz validator against the 11 powertrain colors of paper_palette.py
  // (protan/deutan dE >= 12.2, normal vision >= 20.1, contrast >= 3:1 on white)
  const MY_COLOR = "#dc00ff";
  function colorFor(meta, pt, pw) {
    if (pt === "MY") return MY_COLOR;
    // the paper's powertrain-pathway colors (meta.combo_colors, written by apply_palette.py from demo_inputs/paper_palette.py)
    const cc = pw && meta.combo_colors && meta.combo_colors[pt] && meta.combo_colors[pt][pw];
    if (cc) return cc;
    const base = meta.pt_colors[pt] || "#999999";
    return pw ? shade(base, PW_SHADE[pw] || 1) : base;
  }

  const api = { priceSeries, deliveryPv, payloadAdj, stdPayloadTons, tcoBasis, fuelMult, fuelKwhPerPvtm, econFactors,
    COST_COMPONENTS, COST_CATS, costByCat, GHG_COMPONENTS, VC_COMPONENTS, PT_ORDER, PT_LABEL, PT_NAME, PW_SHORT, DEFAULT_PARAMS,
    loadDataset, withDefaults, uOf, costTm, buyTm, pvTm, optionRows, optionCost, pwSelect, corePaths, PW_CHOICES, PW_STUDY, rowCost, rowGhg, carbonGhg, costFactor, ghgFactor, selectRows, costBars, ghgBars,
    hooks, stdTier, onTiers, configs, winner, envelope, breakeven, gctco, colorFor, fuelFamily, basePt, wmedian, VARIANTS, archPt, fuelPt, MAIN_PT, SI_PT,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TCO = api;
})(typeof self !== "undefined" ? self : this);
