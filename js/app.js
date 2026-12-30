/* User interface of the explorer. All model arithmetic lives in js/model.js (window.TCO). */
(function () {
  "use strict";
  const T = window.TCO;
  const $ = (id) => document.getElementById(id);
  let DS = null;

  /* ---------------- vocabulary ---------------- */
  const VEHICLES = {
    c8van: { label: "Class 8 tractor, 53-ft dry van", tables: ["C8"], app: "Dry Van" },
    c8tank: { label: "Class 8 tractor, fuel tanker", tables: ["C8"], app: "Fuel Tanker" },
    c7box: { label: "Class 7 box truck", tables: ["C7R", "C7L"], app: "Dry Van" },
  };
  const DUTY_LABEL = { Local: "Local", Regional: "Regional", "Long-Haul": "Long-haul" };
  const ROLE_LABEL = {
    Driver: "Driver", "Relay driving": "Relay drivers (driver swaps, truck keeps moving)",
    Driverless: "Driverless (autonomous)", "Driver(last-mile)": "Driverless, with a driver paid for the whole trip",
  };
  const ROLE_ORDER = ["Driver", "Relay driving", "Driver(last-mile)", "Driverless"];
  const CAB_LABEL = { day: "Day cab", sleeper: "Sleeper cab", cabless: "Cab-less (no cab)" };
  const LOG_LABEL = { ftl: "full truckload", "multi stop (p&d)": "multi-stop delivery" };
  const COST_COLORS = ["#1f77b4", "#aec7e8", "#ff7f0e", "#ffbb78", "#2ca02c", "#98df8a", "#d62728", "#ff9896", "#9467bd"]; // tab20, as the study
  const GHG_STYLE = {
    fprod: { color: "#2f455c" }, dlv: { color: "#6f8fb0" }, ttw: { color: "#c3d3e4" },
    vc_body: { color: "#ffffff", pattern: "/", fg: "#6b6b6b" }, vc_pt: { color: "#e9e9e9", pattern: "/", fg: "#6b6b6b" },
    vc_glid: { color: "#3b6e8c" }, vc_trl: { color: "#6fa3b8" }, vc_eng: { color: "#c97b3c" },
    vc_bat: { color: "#2a9d8f" }, vc_stor: { color: "#7b68a6" },
    vc_asm: { color: "#ffffff", pattern: ".", fg: "#6b6b6b" }, vc_rep: { color: "#d9d9d9", pattern: "x", fg: "#6b6b6b" },
    vc_eol: { color: "#0d9488", pattern: "\\", fg: "#ffffff" },
  };
  const METRIC = {
    tonmi: { cost: "$/ton-mi", ghg: "g CO₂e/ton-mi", costAxis: "TA-TCO (USD per ton-mile)", ghgAxis: "g CO₂e per ton-mile", dCost: 4, dGhg: 1 },
    mile: { cost: "$/mi", ghg: "g CO₂e/mi", costAxis: "Cost (USD per mile)", ghgAxis: "g CO₂e per mile", dCost: 3, dGhg: 0 },
    year: { cost: "$/yr", ghg: "t CO₂e/yr", costAxis: "Equivalent annual cost (USD per truck-year)", ghgAxis: "t CO₂e per truck-year", dCost: 0, dGhg: 1 },
  };
  const ABBR = {
    "TA-TCO": "Throughput-adjusted total cost of ownership", "GC-TCO": "Carbon-adjusted TA-TCO (TA-TCO plus carbon cost)",
    DICET: "Diesel internal-combustion engine truck", HET: "Hybrid-electric (diesel) truck", PHET: "Plug-in hybrid-electric truck",
    BET: "Battery-electric truck", "CNG-ICET": "Compressed natural gas / renewable natural gas spark-ignition ICE truck (250-bar Type IV)",
    "CNG-HET": "Hybrid-electric compressed / renewable natural gas truck (250-bar Type IV + LFP battery)",
    MICET: "Methanol internal-combustion engine truck (Supplementary Information)", AICET: "Ammonia spark-ignition engine truck, 100% NH₃ (Supplementary Information)",
    "MeOH-HET": "Hybrid-electric methanol truck: the study's hybrid with the methanol engine, fuel and tank",
    "NH3-HET": "Hybrid-electric ammonia truck: the study's hybrid with the ammonia spark-ignition engine, fuel and tank",
    "MeOH-PHET": "Plug-in hybrid-electric methanol truck: the study's plug-in hybrid with the methanol engine, fuel and tank (Supplementary Information)",
    "NH3-PHET": "Plug-in hybrid-electric ammonia truck: the study's plug-in hybrid with the ammonia spark-ignition engine, fuel and tank (Supplementary Information)",
    "CNG-PHET": "Plug-in hybrid-electric CNG/RNG truck: the study's plug-in hybrid with the natural-gas engine and 250-bar Type IV tanks (Supplementary Information)",
    "PHFCET-350bar/700bar": "Plug-in hydrogen fuel-cell electric truck: the study's fuel-cell truck with a battery that is also charged from the grid, 350- or 700-bar storage (700 bar: Supplementary Information)",
    "PHFCET-CC": "Plug-in hydrogen fuel-cell electric truck with cryo-compressed hydrogen storage (Supplementary Information)",
    "HFCET-350bar/700bar": "Hydrogen fuel-cell electric truck, 350- or 700-bar compressed storage", "HFCET-CC": "Hydrogen fuel-cell electric truck, cryo-compressed storage",
    RNG: "Renewable natural gas (upgraded landfill gas or dairy-manure biogas)",
    HVO: "Hydrotreated vegetable oil / renewable diesel (drop-in paraffinic fuel from waste lipids or soybean oil)",
    BECCS: "Bioenergy with carbon capture and storage (e.g. bio-methanol gasification with 90% biogenic CO₂ purge sequestration)",
    "Weight-out / cube-out": "Trailer filled to its weight limit / to its volume before reaching the weight limit",
    NMFC: "National Motor Freight Classification (freight density classes)",
    "WTT / TTW": "Well-to-tank (fuel production and delivery) / tank-to-wheel (vehicle operation)",
    "GHG / C2G": "Greenhouse gases (CO₂-equivalent) / cradle-to-grave life-cycle emissions",
    "SMR / CCS / PEM": "Steam methane reforming / carbon capture and storage / proton-exchange membrane electrolysis",
    GREET: "Greenhouse Gases, Regulated Emissions, and Energy Use in Technologies Model (Argonne)",
    "HDSAM / HDRSAM / HCSAM": "Argonne Hydrogen Delivery, Heavy-Duty Refueling Station, and Hydrogen Carrier Scenario Analysis Models",
    MSRP: "Manufacturer's suggested retail price",
    "CEPCI / CPI-U": "Chemical Engineering Plant Cost Index / Consumer Price Index for All Urban Consumers",
  };
  /* Hover tooltip definitions for powertrains, fuel pathways and acronyms */
  const PT_TIP = {
    DICET: "DICET — Diesel internal-combustion engine truck",
    HET: "HET — Hybrid-electric (diesel) truck",
    PHET: "PHET — Plug-in hybrid-electric (diesel) truck",
    BET: "BET — Battery-electric truck",
    "CNG-ICET": "CNG-ICET — Compressed / renewable natural gas spark-ignition truck (250-bar Type IV tanks; 2,000-lb federal weight allowance; Supplementary Information)",
    "CNG-HET": "CNG-HET — Hybrid-electric CNG/RNG truck (250-bar Type IV tanks + LFP battery + regenerative braking)",
    MICET: "MICET — Methanol internal-combustion engine truck (Supplementary Information)",
    AICET: "AICET — Ammonia spark-ignition engine truck, 100% NH₃, no diesel pilot (Supplementary Information)",
    "HFCET-350bar": "HFCET-350bar — Hydrogen fuel-cell electric truck (350-bar compressed H₂)",
    "HFCET-700bar": "HFCET-700bar — Hydrogen fuel-cell electric truck (700-bar compressed H₂)",
    "HFCET-cc": "HFCET-CC — Hydrogen fuel-cell electric truck (cryo-compressed H₂; Supplementary Information)",
    "MeOH-HET": "MeOH-HET — Hybrid-electric methanol truck (the hybrid with the methanol engine, fuel and tank)",
    "NH3-HET": "NH3-HET — Hybrid-electric ammonia truck (the hybrid with the ammonia spark-ignition engine, fuel and tank)",
    "MeOH-PHET": "MeOH-PHET — Plug-in hybrid-electric methanol truck (plug-in hybrid with the methanol engine, fuel and tank; Supplementary Information)",
    "NH3-PHET": "NH3-PHET — Plug-in hybrid-electric ammonia truck (plug-in hybrid with the ammonia spark-ignition engine, fuel and tank; Supplementary Information)",
    "CNG-PHET": "CNG-PHET — Plug-in hybrid-electric CNG/RNG truck (plug-in hybrid with the natural-gas engine and 250-bar Type IV tanks; 2,000-lb federal weight allowance; Supplementary Information)",
    "PHFCET-350bar": "PHFCET-350bar — Plug-in hydrogen fuel-cell electric truck (fuel-cell truck with a battery that is also charged from the grid; 350-bar compressed H₂)",
    "PHFCET-700bar": "PHFCET-700bar — Plug-in hydrogen fuel-cell electric truck (fuel-cell truck with a battery that is also charged from the grid; 700-bar compressed H₂; Supplementary Information)",
    "PHFCET-cc": "PHFCET-CC — Plug-in hydrogen fuel-cell electric truck (fuel-cell truck with a battery that is also charged from the grid; cryo-compressed H₂; Supplementary Information)",
    MY: "Your own truck (Add your own truck)",
  };
  const PW_TIP = {
    "Diesel (AEO)": "Ultra-low-sulfur diesel (U.S. EIA Annual Energy Outlook price path)",
    "Electricity (US grid avg)": "Grid electricity (U.S. average mix or selected regional grid)",
    "Diesel + Grid Electricity": "Diesel fuel plus grid electricity for plug-in hybrid charging",
    "HVO (UCO / Tallow)": "Renewable diesel (HVO) from domestic used cooking oil / waste tallow — drop-in diesel replacement (R&D GREET1 2025 Rev1, ~78% lower WTW GHG, feedstock-limited)",
    "HVO (Soybean Oil)": "Renewable diesel (HVO) from U.S. soybean oil including GREET1 CCLUB indirect land-use change (ILUC, +29 g CO₂e/kWh; ~48% lower WTW GHG)",
    "E-Diesel (FT)": "Fischer-Tropsch synthetic e-diesel from green PEM electrolytic H₂ and direct-air-capture CO₂ — drop-in diesel replacement (~82% lower WTW GHG)",
    "CNG (Fossil NA)": "Fossil CNG — North American pipeline natural gas compressed to 250 bar (GREET1 2025)",
    "RNG (Landfill Gas)": "LFG RNG — Upgraded landfill-gas renewable natural gas (biogenic CO₂ neutral; GREET1 2025)",
    "RNG (Dairy Manure)": "Dairy RNG — Upgraded anaerobic-digester dairy-manure RNG with avoided lagoon CH₄ credits (net-negative WTW, feedstock-limited; GREET 2025 credit, which GREET 2026 roughly halves)",
    "SMR (Grey)": "Gray H₂ — Steam methane reforming (SMR) of natural gas without carbon capture",
    "SMR + CCS (Blue)": "Blue H₂ — Autothermal reforming (ATR) of natural gas with carbon capture and storage (CCS), 94.5% capture (NETL Case 3)",
    "Electrolysis (Green)": "Green H₂ — Proton-exchange membrane (PEM) water electrolysis using renewable electricity",
    "Gray Methanol": "Gray methanol — Synthesized from natural gas via reforming",
    "Bio-Methanol": "Bio-methanol — Produced via biomass (logging residue) gasification",
    "Bio-Methanol + CCS": "Bio-methanol + CCS (BECCS) — Biomass gasification methanol with 90% capture & saline geologic sequestration of concentrated biogenic CO₂ purge stream (net-negative CO₂)",
    "E-Methanol": "E-methanol — Electro-methanol from green electrolytic H₂ and captured CO₂",
    "Gray Ammonia": "Gray ammonia (NH₃) — Haber-Bosch synthesis from natural-gas hydrogen",
    "Blue Ammonia": "Blue ammonia (NH₃) — Haber-Bosch synthesis with carbon capture and storage (CCS)",
    "Green Ammonia": "Green ammonia (NH₃) — Haber-Bosch synthesis using electrolytic green H₂ and renewable power",
  };
  const ACRONYMS = {
    "HFCET-350bar": "Hydrogen fuel-cell electric truck (350-bar compressed H₂)",
    "HFCET-700bar": "Hydrogen fuel-cell electric truck (700-bar compressed H₂)",
    "HFCET-CC": "Hydrogen fuel-cell electric truck (cryo-compressed H₂)",
    HFCET: "Hydrogen fuel-cell electric truck",
    DICET: "Diesel internal-combustion engine truck",
    "CNG-ICET": "Compressed / renewable natural gas spark-ignition ICE truck",
    "CNG-HET": "Hybrid-electric compressed / renewable natural gas truck",
    CNG: "Compressed natural gas (250-bar Type IV onboard storage)",
    RNG: "Renewable natural gas (upgraded landfill gas or dairy-manure biogas)",
    HVO: "Hydrotreated vegetable oil / renewable diesel (drop-in paraffinic diesel from waste lipids or soybean oil)",
    BECCS: "Bioenergy with carbon capture and storage (biogenic CO₂ captured during biomass conversion and sequestered geologically)",
    ILUC: "Indirect land-use change emissions (GREET1 CCLUB model for crop-based biofuels)",
    UCO: "Used cooking oil (waste lipid feedstock for renewable diesel / HVO)",
    MICET: "Methanol internal-combustion engine truck",
    AICET: "Ammonia spark-ignition engine truck (100% NH₃)",
    PHET: "Plug-in hybrid-electric (diesel) truck",
    BET: "Battery-electric truck",
    HET: "Hybrid-electric (diesel) truck",
    "MeOH-HET": "Hybrid-electric methanol truck",
    "NH3-HET": "Hybrid-electric ammonia truck",
    "MeOH-PHET": "Plug-in hybrid-electric methanol truck (Supplementary Information)",
    "NH3-PHET": "Plug-in hybrid-electric ammonia truck (Supplementary Information)",
    "CNG-PHET": "Plug-in hybrid-electric CNG/RNG truck (Supplementary Information)",
    "PHFCET-350bar": "Plug-in hydrogen fuel-cell electric truck, 350-bar storage",
    "PHFCET-700bar": "Plug-in hydrogen fuel-cell electric truck, 700-bar storage (Supplementary Information)",
    "PHFCET-cc": "Plug-in hydrogen fuel-cell electric truck, cryo-compressed storage (Supplementary Information)",
    "TA-TCO": "Throughput-adjusted total cost of ownership (present value of ownership costs per present value of delivered ton-miles)",
    "GC-TCO": "Carbon-adjusted TA-TCO (TA-TCO plus carbon price × cradle-to-grave GHG emissions)",
    TCO: "Total cost of ownership",
    GHG: "Greenhouse-gas emissions (CO₂-equivalent)",
    C2G: "Cradle-to-grave life-cycle emissions (well-to-wheel fuel cycle + vehicle cycle)",
    WTT: "Well-to-tank (fuel production, conversion, delivery and conditioning)",
    TTW: "Tank-to-wheel (vehicle operation / tailpipe emissions)",
    WTW: "Well-to-wheel (fuel-cycle emissions: well-to-tank + tank-to-wheel)",
    MSRP: "Manufacturer's suggested retail price",
    NMFC: "National Motor Freight Classification (standardized freight density classes)",
    HDSAM: "Hydrogen Delivery Scenario Analysis Model (Argonne National Laboratory)",
    HDRSAM: "Heavy-Duty Refueling Station Analysis Model (Argonne National Laboratory)",
    HCSAM: "Hydrogen Carrier Scenario Analysis Model (Argonne National Laboratory)",
    GREET1: "R&D GREET1 fuel-cycle model (Argonne National Laboratory)",
    GREET2: "R&D GREET2 vehicle-cycle model (Argonne National Laboratory)",
    GREET: "Greenhouse Gases, Regulated Emissions, and Energy Use in Technologies Model (Argonne National Laboratory)",
    CEPCI: "Chemical Engineering Plant Cost Index",
    "CPI-U": "Consumer Price Index for All Urban Consumers (U.S. Bureau of Labor Statistics)",
    SMR: "Steam methane reforming (natural-gas hydrogen production; gray hydrogen)",
    ATR: "Autothermal reforming (natural-gas hydrogen production; blue hydrogen, with CO₂ capture)",
    CCS: "Carbon capture and storage",
    PEM: "Proton-exchange membrane (water electrolysis)",
    DOE: "U.S. Department of Energy",
    NREL: "National Renewable Energy Laboratory, now the National Laboratory of the Rockies",
    NOx: "Nitrogen oxides (criteria air pollutant)",
    "PM2.5": "Fine particulate matter ≤ 2.5 µm (criteria air pollutant)",
    PM10: "Coarse particulate matter ≤ 10 µm (criteria air pollutant)",
    SOx: "Sulfur oxides (criteria air pollutant)",
    VOC: "Volatile organic compounds (air pollutant)",
    HDV: "Heavy-duty vehicle",
    VMT: "Vehicle miles traveled (annual mileage)",
    AEO: "Annual Energy Outlook (U.S. Energy Information Administration)",
  };
  const ACR_RE = new RegExp("(^|[^A-Za-z0-9-])(" + Object.keys(ACRONYMS).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-z0-9-])", "g");
  // the pathway as shown: the user's own fuel by its name
  const pwName = (pt, pw) => (pt === "MY" && S.mine && S.mine.fs === "other" ? S.mine.cf.name || "own fuel" : T.PW_SHORT[pw] || pw);
  const ptDesc = (pt, pw) => (T.PT_NAME[pt] || pt) + (pw && PW_TIP[pw] ? ` · ${pwName(pt, pw)}` : "");
  const ptFullTip = (pt, pw) => (PT_TIP[pt] || T.PT_NAME[pt] || pt) + (pw && PW_TIP[pw] ? ` — ${PW_TIP[pw]}` : "");
  const SKIP_ACR_TAGS = new Set(["SCRIPT", "STYLE", "SVG", "SELECT", "OPTION", "INPUT", "TEXTAREA", "ABBR", "CODE", "A", "DT", "BUTTON"]);
  function annotateAcronyms(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !ACR_RE.test(n.nodeValue)) { ACR_RE.lastIndex = 0; return NodeFilter.FILTER_REJECT; }
        ACR_RE.lastIndex = 0;
        let p = n.parentElement;
        while (p && p !== root.parentElement) {
          if (SKIP_ACR_TAGS.has(p.tagName) || (p.classList && (p.classList.contains("chart") || p.classList.contains("chip") || p.classList.contains("info") || p.classList.contains("tip") || p.classList.contains("legend-swatches")))) return NodeFilter.FILTER_REJECT;
          p = p.parentElement;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    for (let n; (n = walker.nextNode()); ) nodes.push(n);
    for (const n of nodes) {
      const txt = n.nodeValue;
      ACR_RE.lastIndex = 0;
      let last = 0, m;
      const frag = document.createDocumentFragment();
      while ((m = ACR_RE.exec(txt)) !== null) {
        const pre = m[1], key = m[2], start = m.index + pre.length;
        if (start > last) frag.appendChild(document.createTextNode(txt.slice(last, start)));
        const ab = document.createElement("abbr");
        ab.className = "acr"; ab.textContent = key; ab.dataset.tip = ACRONYMS[key]; ab.tabIndex = 0;
        frag.appendChild(ab);
        last = start + key.length;
      }
      if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
      const par = n.parentElement;
      if (par && getComputedStyle(par).display.includes("flex")) {
        const wrap = document.createElement("span");
        wrap.appendChild(frag);
        par.replaceChild(wrap, n);
      } else {
        n.parentNode.replaceChild(frag, n);
      }
    }
  }

  /* ---------------- energy units (the model's own conversion constants) ----------------
     diesel 37.95 kWh/gal (methanol_prices_v2.py), H2 33.7/1.019 kWh/kg (price builder), methanol 5.53 kWh/kg,
     ammonia 5.1794 kWh/kg; methanol 2.994 kg/gal (0.791 kg/L). */
  const H2_KWH_PER_KG = 33.7 / 1.019;
  const MEOH_KG_PER_GAL = 0.791 * 3.78541;
  const PRICES = [
    { k: "diesel", grp: "Diesel & drop-in fuels", name: "Diesel (ULSD)", unit: "$/gal", kwh: 37.95, d: 2, series: "diesel|Diesel (AEO)" },
    { k: "HVO (UCO / Tallow)", grp: "", name: "HVO (UCO / tallow)", unit: "$/gal", kwh: 37.95, d: 2, series: "diesel|HVO (UCO / Tallow)" },
    { k: "HVO (Soybean Oil)", grp: "", name: "HVO (soybean oil)", unit: "$/gal", kwh: 37.95, d: 2, series: "diesel|HVO (Soybean Oil)" },
    { k: "E-Diesel (FT)", grp: "", name: "E-diesel (FT)", unit: "$/gal", kwh: 37.95, d: 2, series: "diesel|E-Diesel (FT)" },
    { k: "electricity", grp: "Electricity", name: "Depot charging", unit: "$/kWh", kwh: 1, d: 3, series: "bet_depot" },
    { k: "CNG (Fossil NA)", grp: "Natural gas (CNG / RNG)", name: "Fossil CNG (NA pipeline)", unit: "$/DGE", kwh: 37.95, d: 2, series: "cng|CNG (Fossil NA)" },
    { k: "RNG (Landfill Gas)", grp: "", name: "Landfill-gas RNG", unit: "$/DGE", kwh: 37.95, d: 2, series: "cng|RNG (Landfill Gas)" },
    { k: "RNG (Dairy Manure)", grp: "", name: "Dairy-manure RNG", unit: "$/DGE", kwh: 37.95, d: 2, series: "cng|RNG (Dairy Manure)" },
    { k: "SMR (Grey)", grp: "Hydrogen at the pump (700 bar)", name: "Gray (natural gas, SMR)", unit: "$/kg", kwh: H2_KWH_PER_KG, d: 2, series: "h2_700|SMR (Grey)" },
    { k: "SMR + CCS (Blue)", grp: "", name: "Blue (ATR + carbon capture)", unit: "$/kg", kwh: H2_KWH_PER_KG, d: 2, series: "h2_700|SMR + CCS (Blue)" },
    { k: "Electrolysis (Green)", grp: "", name: "Green (electrolysis)", unit: "$/kg", kwh: H2_KWH_PER_KG, d: 2, series: "h2_700|Electrolysis (Green)" },
    { k: "Gray Methanol", grp: "Methanol", name: "Gray (natural gas)", unit: "$/gal", kwh: 5.53 * MEOH_KG_PER_GAL, d: 2, series: "methanol|Gray Methanol" },
    { k: "Bio-Methanol", grp: "", name: "Bio-methanol", unit: "$/gal", kwh: 5.53 * MEOH_KG_PER_GAL, d: 2, series: "methanol|Bio-Methanol" },
    { k: "Bio-Methanol + CCS", grp: "", name: "Bio-methanol + CCS (BECCS)", unit: "$/gal", kwh: 5.53 * MEOH_KG_PER_GAL, d: 2, series: "methanol|Bio-Methanol + CCS" },
    { k: "E-Methanol", grp: "", name: "E-methanol", unit: "$/gal", kwh: 5.53 * MEOH_KG_PER_GAL, d: 2, series: "methanol|E-Methanol" },
    { k: "Gray Ammonia", grp: "Ammonia", name: "Gray (natural gas)", unit: "$/t", kwh: 5179.444, d: 0, series: "ammonia|Gray Ammonia" },
    { k: "Blue Ammonia", grp: "", name: "Blue (natural gas + CO₂ capture)", unit: "$/t", kwh: 5179.444, d: 0, series: "ammonia|Blue Ammonia" },
    { k: "Green Ammonia", grp: "", name: "Green (electrolysis)", unit: "$/t", kwh: 5179.444, d: 0, series: "ammonia|Green Ammonia" },
  ];
  const CASE_IX = { l: 0, m: 1, h: 2 };
  const DEPOT_CASE_MULT = { l: 0.85, m: 1, h: 1.15 };

  /* ---------------- fuel delivery ----------------
     The study's delivered price (run batchW/batchX, 2024$) = production + transport + refueling with no retail markup
     (road tax on diesel and methanol only). Methanol and ammonia transport go by truck in 2030, shifting linearly to
     pipeline by 2050 (SI table tab:transport_refuel_updated): Cui & Aziz (2023, supplementary Tables A4/B2) rates over
     100 km, methanol truck 0.286 and pipeline 0.028125 $/t-km, ammonia 0.33 and 0.0264 $/t-km, converted to 2024$ with
     the pathway's source dollar year (fuel_prices_2024.py: methanol 2022$, ammonia 2021$). The study's hydrogen price
     includes plant-to-station delivery (HDSAM tube trailer and pipeline, liquid H2 for cryo-compressed; inputs/h2_components_2024usd_h2us_nomarkup.csv, by year,
     panel and price case, in the data file); a delivery leg chosen here replaces it. Older runs (before batchW) had a
     20% markup and no hydrogen delivery; the data file says which (meta.fuel_markup, meta.paper_h2_deliv_usd_per_kg). */
  const KM_PER_MI = 1.609344;
  // Delivery distances run in HDSAM and HCSAM (delivery_runs/): every 10 miles up to 500, every 50 miles up to 1,000, and
  // the study's 62.1 miles (100 km). The distance box moves to the nearest one; rates per mile (rail, simple truck and
  // pipeline rates) take any distance.
  function snapMi(f, mode, mi) {
    mi = Math.max(0, Number(mi) || 0);
    if (!(/^h[dc]_/.test(mode) || mode === "mix" || (mode === "truck" && f === "hydrogen")) || Math.abs(mi - 62.1) < 0.051) return mi;
    return mi <= 525 ? Math.min(500, Math.max(10, Math.round(mi / 10) * 10)) : Math.min(1000, Math.max(550, Math.round(mi / 50) * 50));
  }
  const DELIV = {
    methanol: { label: "Methanol", pws: ["Gray Methanol", "Bio-Methanol", "Bio-Methanol + CCS", "E-Methanol"], kwhPerT: 5530, paperTruck: 28.6, paperPipe: 2.81, show: (usdPerT) => `$${fmt(usdPerT * MEOH_KG_PER_GAL / 1000, 3)}/gal` },
    ammonia: { label: "Ammonia", pws: ["Gray Ammonia", "Blue Ammonia", "Green Ammonia"], kwhPerT: 5179.444, paperTruck: 33.0, paperPipe: 2.64, show: (usdPerT) => `$${fmt(usdPerT, 1)}/t` },
    hydrogen: { label: "Hydrogen", pws: ["SMR (Grey)", "SMR + CCS (Blue)", "Electrolysis (Green)"], kwhPerT: H2_KWH_PER_KG * 1000, paperTruck: null, paperPipe: null, show: (usdPerT) => `$${fmt(usdPerT / 1000, 2)}/kg` },
  };
  const fuelMarkup = () => (DS && DS.meta.fuel_markup != null ? DS.meta.fuel_markup : 1.2);
  // Cui & Aziz rates in the run's dollar year (CPI-U 2024 / source year)
  const CUI_TO_RUN = (f) => (DS && DS.meta.dollar_year === 2024 ? ({ methanol: 313.689 / 292.655, ammonia: 313.689 / 270.97 }[f] || 1) : 1);
  const H2_PANEL_NAME = { h2_350: "350 and 700 bar", h2_700: "700 bar", h2_cc: "cryo-compressed" };
  // Plant-to-station hydrogen delivery from Argonne HDSAM V5.0 (APEN_revision/model_v2/hdsam_delivery, run 2026-12-04;
  // pipelines rerun every 5 to 50 miles on 2026-12-10, identical at the earlier points):
  // [one-way miles, $/kg H2 in 2020$, g CO2e/kg H2], refueling station excluded (the paper's station cost stays as is).
  // Terminal or liquefier + transport; U.S.-average grid for compression and liquefaction. Market = total t/day delivered.
  const HDSAM = {"lh2":{"base":[[10,2.7564,4156.5],[20,2.76997,4167.89],[25.0,2.77682,4173.58],[30,2.78369,4179.28],[40,2.79543,4190.66],[50.0,2.80921,4202.05],[60,2.82298,4213.44],[62.0,2.82493,4215.72],[62.1,2.82503,4215.84],[70,2.83676,4224.83],[80,2.84853,4236.22],[90,2.86231,4247.61],[100.0,2.87609,4259.0],[110,2.88786,4270.39],[120,2.90165,4281.78],[130,2.91543,4293.17],[140,2.92922,4304.56],[150,2.94098,4315.95],[160,2.95477,4327.34],[170,2.96856,4338.73],[180,2.98033,4350.12],[190,2.99411,4361.51],[200.0,3.0079,4372.9],[210,3.02168,4384.29],[220,3.03345,4395.68],[230,3.04724,4407.07],[240,3.06103,4418.46],[250,3.0728,4429.85],[260,3.08658,4441.24],[270,3.10037,4452.63],[280,3.11416,4464.02],[290,3.12593,4475.41],[300.0,3.13971,4486.8],[310,3.1535,4498.19],[320,3.16527,4509.57],[330,3.17906,4520.96],[340,3.19284,4532.35],[350,3.20663,4543.74],[360,3.2184,4555.13],[370,3.23219,4566.52],[380,3.24597,4577.91],[390,3.25774,4589.3],[400,3.27153,4600.69],[410,3.28532,4612.08],[420,3.2991,4623.47],[430,3.31087,4634.86],[440,3.32466,4646.25],[450,3.33845,4657.64],[460,3.35022,4669.03],[470,3.364,4680.42],[480,3.37779,4691.81],[490,3.39158,4703.2],[500.0,3.40335,4714.59],[550,3.47026,4771.54],[600,3.53516,4828.48],[650,3.60208,4885.43],[700,3.669,4942.38],[750,3.7339,4999.33],[800,3.80082,5056.28],[850,3.86572,5113.23],[900,3.93264,5170.17],[950,3.99955,5227.12],[1000,4.06445,5284.07]],"mkt1000":[[10,2.54737,3950.08],[20,2.56053,3961.47],[25.0,2.56699,3967.17],[30,2.57345,3972.86],[40,2.58681,3984.25],[50,2.60018,3995.64],[60,2.61315,4007.03],[62.0,2.6159,4009.31],[62.1,2.616,4009.42],[70,2.62652,4018.42],[80,2.6395,4029.81],[90,2.65288,4041.2],[100.0,2.66626,4052.59],[110,2.67923,4063.98],[120,2.69262,4075.37],[130,2.70559,4086.76],[140,2.71898,4098.15],[150,2.73196,4109.54],[160,2.74534,4120.93],[170,2.75872,4132.32],[180,2.7717,4143.71],[190,2.78508,4155.1],[200,2.79806,4166.49],[210,2.81144,4177.88],[220,2.82442,4189.27],[230,2.83781,4200.66],[240,2.85119,4212.04],[250.0,2.86417,4223.43],[260,2.87755,4234.82],[270,2.89053,4246.21],[280,2.90392,4257.6],[290,2.9173,4268.99],[300,2.93028,4280.38],[310,2.94366,4291.77],[320,2.95664,4303.16],[330,2.97003,4314.55],[340,2.98301,4325.94],[350,2.99639,4337.33],[360,3.00977,4348.72],[370,3.02275,4360.11],[380,3.03614,4371.5],[390,3.04912,4382.89],[400,3.0625,4394.28],[410,3.07548,4405.67],[420,3.08886,4417.06],[430,3.10225,4428.45],[440,3.11523,4439.84],[450,3.12861,4451.23],[460,3.14159,4462.62],[470,3.15497,4474.01],[480,3.16795,4485.4],[490,3.18134,4496.79],[500.0,3.19472,4508.18],[550,3.26083,4565.12],[600,3.32654,4622.07],[650,3.39265,4679.02],[700,3.45876,4735.97],[750,3.52487,4792.92],[800,3.59098,4849.87],[850,3.65709,4906.81],[900,3.7232,4963.76],[950,3.78931,5020.71],[1000,3.85543,5077.66]],"mkt50":[[10,3.11484,4453.99],[20,3.13245,4465.38],[25.0,3.13729,4471.07],[30,3.14214,4476.77],[40,3.15186,4488.16],[50,3.16967,4499.55],[60,3.17941,4510.94],[62.0,3.18136,4513.22],[62.1,3.18146,4513.33],[70,3.19723,4522.33],[80,3.20697,4533.72],[90,3.22479,4545.11],[100.0,3.23454,4556.5],[110,3.24429,4567.89],[120,3.26211,4579.28],[130,3.27186,4590.67],[140,3.28968,4602.06],[150,3.29943,4613.45],[160,3.31725,4624.83],[170,3.327,4636.22],[180,3.33675,4647.61],[190,3.35458,4659.0],[200,3.36433,4670.39],[210,3.38215,4681.78],[220,3.3919,4693.17],[230,3.40972,4704.56],[240,3.41947,4715.95],[250.0,3.42922,4727.34],[260,3.44705,4738.73],[270,3.4568,4750.12],[280,3.47462,4761.51],[290,3.48437,4772.9],[300,3.50219,4784.29],[310,3.51194,4795.68],[320,3.5217,4807.07],[330,3.53952,4818.46],[340,3.54927,4829.85],[350,3.56709,4841.24],[360,3.57684,4852.63],[370,3.59467,4864.02],[380,3.60442,4875.41],[390,3.61417,4886.8],[400,3.63199,4898.19],[410,3.64174,4909.58],[420,3.65957,4920.97],[430,3.66932,4932.36],[440,3.68714,4943.74],[450,3.69689,4955.13],[460,3.70664,4966.52],[470,3.72447,4977.91],[480,3.73422,4989.3],[490,3.75204,5000.69],[500.0,3.76179,5012.08],[550,3.82669,5069.03],[600,3.89159,5125.98],[650,3.96456,5182.93],[700,4.02946,5239.88],[750,4.09436,5296.82],[800,4.15926,5353.77],[850,4.22416,5410.72],[900,4.28906,5467.67],[950,4.36204,5524.62],[1000,4.42694,5581.57]]},"pipe":{"base":[[10,0.2982,248.4],[15,0.3045,248.4],[20,0.3096,248.4],[25,0.3147,248.4],[30,0.3285,248.4],[35,0.3352,248.5],[40,0.3418,248.5],[45,0.3484,248.5],[50,0.355,248.5],[55,0.3615,248.5],[60,0.368,248.5],[62,0.3706,248.5],[62.1,0.37075,248.51],[65,0.3993,248.5],[70,0.4077,248.5],[75,0.4162,248.5],[80,0.4246,248.5],[85,0.4329,248.6],[90,0.4413,248.6],[95,0.4496,248.6],[100,0.458,248.6],[105,0.4663,248.6],[110,0.4745,248.6],[115,0.4828,248.6],[120,0.4911,248.6],[125,0.4993,248.6],[130,0.5075,248.6],[135,0.5157,248.7],[140,0.5239,248.7],[145,0.5321,248.7],[150,0.6025,248.7],[155,0.6127,248.7],[160,0.6229,248.7],[165,0.6332,248.7],[170,0.6433,248.7],[175,0.6535,248.7],[180,0.6637,248.7],[185,0.6739,248.8],[190,0.684,248.8],[195,0.6941,248.8],[200,0.7043,248.8],[210,0.7245,248.8],[220,0.7447,248.8],[225,0.7547,248.8],[230,0.7648,248.8],[240,0.7849,248.9],[250,0.805,248.9],[260,0.825,248.9],[270,0.845,248.9],[275,0.855,248.9],[280,0.865,248.9],[290,0.8849,249.0],[300,0.9048,249.0],[310,0.9247,249.0],[320,1.06,249.0],[330,1.0834,249.1],[340,1.1067,249.1],[350,1.13,249.1],[360,1.1533,249.1],[370,1.1765,249.1],[380,1.1998,249.2],[390,1.223,249.2],[400,1.2462,249.2],[410,1.2693,249.2],[420,1.2924,249.2],[430,1.3156,249.3],[440,1.3386,249.3],[450,1.3617,249.3],[460,1.3848,249.3],[470,1.4078,249.3],[480,1.4308,249.4],[490,1.4538,249.4],[500,1.4768,249.4],[550,1.5914,249.5],[600,1.925,249.6],[650,2.0565,249.7],[700,2.1876,249.8],[750,2.3184,249.9],[800,2.4488,250.0],[850,2.5789,250.1],[900,2.7088,250.2],[950,2.8383,250.3],[1000,2.9676,250.4]],"mkt1000":[[10,0.2467,245.4],[15,0.2494,245.4],[20,0.2529,245.4],[25,0.2555,245.4],[30,0.2582,245.4],[35,0.2632,245.4],[40,0.2661,245.4],[45,0.2691,245.4],[50,0.272,245.4],[55,0.2736,245.4],[60,0.2764,245.4],[62,0.2775,245.4],[62.1,0.27754,245.43],[65,0.2791,245.4],[70,0.2819,245.4],[75,0.2846,245.4],[80,0.2873,245.4],[85,0.3012,245.4],[90,0.3045,245.4],[95,0.3079,245.4],[100,0.3112,245.4],[105,0.3146,245.4],[110,0.3179,245.5],[115,0.3212,245.5],[120,0.3245,245.5],[125,0.3279,245.5],[130,0.3312,245.5],[135,0.3345,245.5],[140,0.3377,245.5],[145,0.341,245.5],[150,0.3443,245.5],[155,0.3476,245.5],[160,0.3508,245.5],[165,0.3541,245.5],[170,0.3574,245.5],[175,0.3606,245.5],[180,0.3638,245.5],[185,0.3671,245.5],[190,0.3703,245.5],[195,0.3736,245.5],[200,0.4103,245.5],[210,0.4184,245.5],[220,0.4265,245.5],[225,0.4305,245.5],[230,0.4345,245.5],[240,0.4425,245.5],[250,0.4505,245.5],[260,0.4585,245.5],[270,0.4665,245.5],[275,0.4704,245.5],[280,0.4744,245.5],[290,0.4823,245.5],[300,0.4903,245.5],[310,0.4982,245.5],[320,0.5061,245.5],[330,0.514,245.5],[340,0.5218,245.5],[350,0.5297,245.5],[360,0.5375,245.6],[370,0.5454,245.6],[380,0.5532,245.6],[390,0.561,245.6],[400,0.5688,245.6],[410,0.5766,245.6],[420,0.5844,245.6],[430,0.5922,245.6],[440,0.6,245.6],[450,0.6077,245.6],[460,0.6155,245.6],[470,0.6232,245.6],[480,0.631,245.6],[490,0.6387,245.6],[500,0.6464,245.6],[550,0.6849,245.6],[600,0.8998,245.6],[650,0.9523,245.7],[700,1.0046,245.7],[750,1.0567,245.7],[800,1.1087,245.7],[850,1.1606,245.7],[900,1.2123,245.8],[950,1.2639,245.8],[1000,1.3154,245.8]],"mkt50":[[10,0.4218,250.6],[15,0.4322,250.6],[20,0.4603,250.7],[25,0.4764,250.7],[30,0.4923,250.7],[35,0.5081,250.8],[40,0.5237,250.8],[45,0.5392,250.9],[50,0.5547,250.9],[55,0.57,251.0],[60,0.5853,251.0],[62,0.5914,251.0],[62.1,0.59174,251.01],[65,0.6006,251.0],[70,0.6158,251.1],[75,0.6309,251.1],[80,0.7063,251.2],[85,0.7251,251.2],[90,0.7439,251.2],[95,0.7626,251.3],[100,0.7813,251.3],[105,0.8,251.4],[110,0.8186,251.4],[115,0.8371,251.4],[120,0.8556,251.5],[125,0.8741,251.5],[130,0.8925,251.6],[135,0.9109,251.6],[140,0.9293,251.7],[145,0.9476,251.7],[150,0.9659,251.7],[155,0.9842,251.8],[160,1.0025,251.8],[165,1.0207,251.9],[170,1.0389,251.9],[175,1.0571,251.9],[180,1.0752,252.0],[185,1.0933,252.0],[190,1.1114,252.1],[195,1.1295,252.1],[200,1.1475,252.1],[210,1.1836,252.2],[220,1.2195,252.3],[225,1.2375,252.4],[230,1.2554,252.4],[240,1.2912,252.5],[250,1.327,252.6],[260,1.3626,252.6],[270,1.3983,252.7],[275,1.416,252.8],[280,1.4338,252.8],[290,1.4693,252.9],[300,1.8922,253.0],[310,1.9402,253.1],[320,1.9881,253.1],[330,2.036,253.2],[340,2.0838,253.3],[350,2.1316,253.4],[360,2.1793,253.5],[370,2.2269,253.6],[380,2.2745,253.6],[390,2.322,253.7],[400,2.3695,253.8],[410,2.4169,253.9],[420,2.4642,254.0],[430,2.5115,254.1],[440,2.5588,254.1],[450,2.606,254.2],[460,2.6532,254.3],[470,2.7003,254.4],[480,2.7474,254.5],[490,2.7945,254.6],[500,2.8415,254.7],[550,3.0759,255.1],[600,3.3093,255.5],[650,3.542,255.9],[700,3.7739,256.4],[750,4.0051,256.8],[800,4.2356,257.2],[850,5.7544,257.6],[900,6.0574,258.1],[950,6.3597,258.5],[1000,6.6614,258.9]]},"tube":{"base":[[10,1.7952,1066.54],[20,1.84933,1108.69],[25.0,1.87689,1129.76],[30,1.90449,1150.83],[40,1.95976,1192.97],[50.0,2.01508,1235.11],[60,2.07042,1277.26],[62.0,2.08124,1285.68],[62.1,2.08176,1286.11],[70,2.12535,1319.4],[80,2.18071,1361.54],[90,2.23607,1403.68],[100.0,2.29143,1445.82],[110,2.3468,1487.97],[120,2.40174,1530.11],[130,2.45711,1572.25],[140,2.51248,1614.39],[150,2.56786,1656.53],[160,2.62281,1698.68],[170,2.67818,1740.82],[180,2.73355,1782.96],[190,2.78893,1825.1],[200.0,2.8443,1867.24],[210,2.89925,1909.39],[220,2.95463,1951.53],[230,3.01,1993.67],[240,3.06538,2035.81],[250,3.12075,2077.96],[260,3.1757,2120.1],[270,3.23108,2162.24],[280,3.28645,2204.38],[290,3.34183,2246.52],[300.0,3.39678,2288.67],[310,3.45216,2330.81],[320,3.50753,2372.95],[330,3.56291,2415.09],[340,3.61829,2457.23],[350,3.67324,2499.38],[360,3.72862,2541.52],[370,3.78399,2583.66],[380,3.83937,2625.8],[390,3.89474,2667.95],[400,3.9497,2710.09],[410,4.00507,2752.23],[420,4.06045,2794.37],[430,4.11583,2836.51],[440,4.1712,2878.66],[450,4.22616,2920.8],[460,4.28153,2962.94],[470,4.33691,3005.08],[480,4.39228,3047.22],[490,4.44724,3089.37],[500.0,4.50262,3131.51],[550,4.77908,3342.22],[600,5.05554,3552.93],[650,5.332,3763.64],[700,5.60846,3974.35],[750,5.88492,4185.06],[800,6.16138,4395.77],[850,6.43784,4606.48],[900,6.7143,4817.19],[950,6.99076,5027.9],[1000,7.26722,5238.62]],"mkt1000":[[10,1.74156,1065.65],[20,1.79532,1107.05],[25.0,1.82256,1127.75],[30,1.84976,1148.44],[40,1.90432,1189.84],[50,1.95892,1231.24],[60,2.01354,1272.64],[62.0,2.02448,1280.92],[62.1,2.02499,1281.33],[70,2.06816,1314.04],[80,2.1228,1355.44],[90,2.17744,1396.84],[100.0,2.23208,1438.23],[110,2.28673,1479.63],[120,2.34138,1521.03],[130,2.39603,1562.43],[140,2.45068,1603.83],[150,2.50533,1645.23],[160,2.55989,1686.62],[170,2.61455,1728.02],[180,2.6692,1769.42],[190,2.72385,1810.82],[200,2.7785,1852.22],[210,2.83316,1893.62],[220,2.88781,1935.02],[230,2.94246,1976.41],[240,2.99712,2017.81],[250.0,3.05177,2059.21],[260,3.10642,2100.61],[270,3.16108,2142.01],[280,3.21573,2183.41],[290,3.27039,2224.8],[300,3.32496,2266.2],[310,3.37961,2307.6],[320,3.43427,2349.0],[330,3.48892,2390.4],[340,3.54357,2431.8],[350,3.59823,2473.19],[360,3.65288,2514.59],[370,3.70754,2555.99],[380,3.76219,2597.39],[390,3.81685,2638.79],[400,3.8715,2680.19],[410,3.92616,2721.59],[420,3.98081,2762.98],[430,4.03547,2804.38],[440,4.09012,2845.78],[450,4.14469,2887.18],[460,4.19935,2928.58],[470,4.254,2969.98],[480,4.30866,3011.37],[490,4.36331,3052.77],[500.0,4.41797,3094.17],[550,4.69125,3301.16],[600,4.96444,3508.16],[650,5.23771,3715.15],[700,5.51099,3922.14],[750,5.78418,4129.13],[800,6.05746,4336.12],[850,6.33074,4543.12],[900,6.60393,4750.11],[950,6.87721,4957.1],[1000,7.15049,5164.09]],"mkt50":[[10,1.9383,1069.17],[20,1.99493,1113.79],[25.0,2.02354,1136.1],[30,2.05219,1158.41],[40,2.10959,1203.03],[50,2.16702,1247.65],[60,2.22448,1292.27],[62.0,2.2353,1301.2],[62.1,2.23584,1301.64],[70,2.28195,1336.89],[80,2.33943,1381.51],[90,2.39691,1426.13],[100.0,2.4544,1470.76],[110,2.51188,1515.38],[120,2.56769,1560.0],[130,2.62519,1604.62],[140,2.68268,1649.24],[150,2.74017,1693.86],[160,2.79767,1738.48],[170,2.85516,1783.1],[180,2.91266,1827.72],[190,2.97015,1872.35],[200,3.02765,1916.97],[210,3.08514,1961.59],[220,3.14264,2006.21],[230,3.20014,2050.83],[240,3.25763,2095.45],[250.0,3.31513,2140.07],[260,3.37263,2184.69],[270,3.43012,2229.31],[280,3.48762,2273.94],[290,3.54512,2318.56],[300,3.60094,2363.18],[310,3.65843,2407.8],[320,3.71593,2452.42],[330,3.77343,2497.04],[340,3.83093,2541.66],[350,3.88843,2586.28],[360,3.94592,2630.9],[370,4.00342,2675.53],[380,4.06092,2720.15],[390,4.11842,2764.77],[400,4.17591,2809.39],[410,4.23341,2854.01],[420,4.29091,2898.63],[430,4.34841,2943.25],[440,4.40591,2987.87],[450,4.46341,3032.49],[460,4.5209,3077.11],[470,4.5784,3121.74],[480,4.6359,3166.36],[490,4.69172,3210.98],[500.0,4.74922,3255.6],[550,5.03671,3478.7],[600,5.3242,3701.81],[650,5.61169,3924.92],[700,5.89751,4148.02],[750,6.185,4371.13],[800,6.47249,4594.23],[850,6.75999,4817.34],[900,7.0458,5040.44],[950,7.33329,5263.55],[1000,7.62079,5486.65]]}};
  // HDSAM 2020$ -> 2024$ as in the study (model_v2/inputs/hdsam_delivery_v5.json, build_h2_parameters_xlsx.py Delivery sheet):
  // HDSAM's own 2022$/2020$ ratio of the same case (200 t/d, 62 mi), then CEPCI 2022 -> 2024 (800.0 / 816.0)
  const HDSAM_TO_2024_BY = { tube: 1.2597183123838598 * 800 / 816, pipe: 1.23702559866916 * 800 / 816, lh2: 1.2409050231750416 * 800 / 816 };
  const HDSAM_MODE = { hd_tube: ["tube", "Tube trailer (gaseous)"], hd_pipe: ["pipe", "Pipeline (gaseous)"], hd_lh2: ["lh2", "Liquid H₂ truck (incl. liquefaction)"] };
  // Ammonia and methanol terminal-to-station delivery from Argonne HCSAM (2024 beta; APEN_revision/model_v2/hcsam_delivery, run 2026-12-04):
  // [one-way miles, $/kg of carrier in 2024$ (CPI-U x 1.0719 from 2022$), g CO2e/kg of carrier], by market size in t/day of carrier.
  // Methanol is a property swap of HCSAM's ammonia chain, not an HCSAM option.
  const HCSAM = {"methanol":{"pipe":{"100":[[10,0.028332,1.71],[15,0.037097,1.71],[20,0.041118,1.71],[25,0.045105,1.71],[30,0.049064,1.71],[35,0.053001,1.71],[40,0.056919,1.71],[45,0.06082,1.71],[50,0.064707,1.71],[60,0.072445,1.711],[62,0.073985,1.71],[62.1,0.074064,1.711],[70,0.080139,1.711],[75,0.08397,1.71],[80,0.087797,1.711],[85,0.091612,1.71],[90,0.095424,1.711],[100,0.10302,1.71],[110,0.110598,1.711],[120,0.118151,1.711],[125,0.121916,1.71],[130,0.125684,1.711],[140,0.133198,1.711],[150,0.140692,1.71],[160,0.148177,1.711],[170,0.155644,1.711],[175,0.159369,1.71],[180,0.163098,1.711],[190,0.170538,1.711],[200,0.177962,1.71],[210,0.185383,1.711],[220,0.192788,1.711],[225,0.196482,1.71],[230,0.200184,1.711],[240,0.207569,1.711],[250,0.214939,1.71],[260,0.222312,1.711],[270,0.22967,1.711],[275,0.233339,1.71],[280,0.237019,1.711],[290,0.244361,1.711],[300,0.251688,1.71],[310,0.259022,1.711],[320,0.266341,1.711],[330,0.287093,2.222],[340,0.294398,2.222],[350,0.301689,2.22],[360,0.30899,2.222],[370,0.316277,2.222],[380,0.323558,2.222],[390,0.330833,2.222],[400,0.338093,2.22],[410,0.345366,2.221],[420,0.352625,2.221],[430,0.359878,2.221],[440,0.367127,2.221],[450,0.374361,2.22],[460,0.381609,2.221],[470,0.388843,2.221],[480,0.396073,2.221],[490,0.403298,2.221],[500,0.410507,2.22],[550,0.446558,2.221],[600,0.482489,2.22],[650,0.531796,2.732],[700,0.567556,2.73],[750,0.60327,2.732],[800,0.638884,2.73],[850,0.674466,2.732],[900,0.709953,2.73],[950,0.74542,2.732],[1000,0.794234,3.24]],"300":[[10,0.012969,1.62],[15,0.014326,1.62],[20,0.015667,1.62],[25,0.016995,1.62],[30,0.018315,1.62],[35,0.019627,1.62],[40,0.020933,1.62],[45,0.02679,2.11],[50,0.028085,2.11],[60,0.030665,2.108],[62,0.031178,2.11],[62.1,0.031204,2.108],[70,0.033229,2.108],[75,0.034506,2.11],[80,0.035782,2.108],[85,0.037053,2.11],[90,0.04288,2.593],[100,0.045412,2.59],[110,0.047938,2.593],[120,0.050456,2.593],[125,0.05171,2.59],[130,0.052966,2.593],[140,0.060027,3.077],[150,0.062525,3.08],[160,0.06502,3.077],[170,0.067509,3.077],[175,0.06875,3.08],[180,0.07455,3.562],[190,0.07703,3.562],[200,0.079503,3.56],[210,0.081978,3.562],[220,0.089002,4.047],[225,0.090233,4.05],[230,0.091467,4.047],[240,0.093929,4.047],[250,0.096385,4.05],[260,0.098843,4.047],[270,0.105852,4.531],[275,0.107074,4.53],[280,0.108302,4.531],[290,0.110749,4.531],[300,0.11319,4.53],[310,0.120192,5.016],[320,0.122631,5.016],[330,0.125069,5.016],[340,0.127504,5.016],[350,0.129934,5.02],[360,0.136924,5.5],[370,0.139353,5.5],[380,0.14178,5.5],[390,0.144205,5.5],[400,0.15118,5.98],[410,0.153605,5.985],[420,0.156025,5.985],[430,0.158443,5.985],[440,0.165415,6.469],[450,0.167825,6.47],[460,0.170242,6.469],[470,0.172654,6.469],[480,0.175063,6.469],[490,0.182028,6.954],[500,0.18443,6.95],[550,0.201004,7.439],[600,0.217535,7.92],[650,0.234049,8.408],[700,0.250523,8.89],[750,0.271542,9.861],[800,0.287967,10.35],[850,0.304386,10.83],[900,0.320769,11.31],[950,0.33715,11.799],[1000,0.353495,12.28]],"1200":[[10,0.004684,1.54],[15,0.005228,1.54],[20,0.005767,1.54],[25,0.007413,1.54],[30,0.008051,2.0],[35,0.008577,2.0],[40,0.009101,2.0],[45,0.009623,2.0],[50,0.011091,1.54],[60,0.012399,2.456],[62,0.012605,2.46],[62.1,0.012615,2.456],[70,0.013428,2.456],[75,0.014704,1.54],[80,0.015421,1.538],[85,0.016137,1.54],[90,0.016692,2.915],[100,0.018276,1.54],[110,0.019942,3.374],[120,0.020951,3.374],[125,0.022676,3.83],[130,0.023179,3.833],[140,0.024184,3.833],[150,0.026406,4.29],[160,0.027407,4.292],[170,0.028405,4.292],[175,0.030058,2.0],[180,0.030622,4.751],[190,0.031616,4.751],[200,0.033542,2.0],[210,0.034821,5.21],[220,0.03581,5.21],[225,0.037525,5.67],[230,0.03802,5.669],[240,0.039006,5.669],[250,0.041212,6.13],[260,0.042197,6.128],[270,0.044401,6.587],[275,0.044892,6.59],[280,0.045383,6.587],[290,0.046364,6.587],[300,0.048564,7.05],[310,0.049544,7.046],[320,0.051743,7.505],[330,0.05272,7.505],[340,0.053696,7.505],[350,0.055891,7.96],[360,0.056866,7.964],[370,0.05906,8.423],[380,0.060033,8.423],[390,0.061005,8.423],[400,0.063196,8.88],[410,0.064167,8.882],[420,0.066358,9.341],[430,0.067327,9.341],[440,0.068295,9.341],[450,0.070482,9.8],[460,0.07145,9.8],[470,0.073637,10.259],[480,0.074603,10.259],[490,0.075568,10.259],[500,0.077752,10.72],[550,0.085009,11.636],[600,0.09225,12.55],[650,0.099481,13.472],[700,0.106699,14.39],[750,0.11391,15.308],[800,0.121108,16.23],[850,0.128301,17.144],[900,0.135481,18.06],[950,0.142658,18.98],[1000,0.149824,19.9]],"6000":[[10,0.001791,1.48],[15,0.002139,1.48],[20,0.002384,1.48],[25,0.002626,1.48],[30,0.002866,1.48],[35,0.003105,1.48],[40,0.003617,2.36],[45,0.003909,1.92],[50,0.004144,1.92],[60,0.004614,1.92],[62,0.004707,1.92],[62.1,0.004712,1.92],[70,0.00508,1.92],[75,0.005642,2.36],[80,0.005874,2.361],[85,0.006105,2.36],[90,0.006336,2.361],[100,0.006797,2.36],[110,0.007256,2.361],[120,0.008043,2.803],[125,0.008271,2.8],[130,0.0085,2.803],[140,0.008955,2.803],[150,0.009738,3.24],[160,0.010192,3.244],[170,0.010644,3.244],[175,0.010869,3.24],[180,0.011095,3.244],[190,0.011875,3.685],[200,0.012325,3.69],[210,0.012774,3.685],[220,0.013223,3.685],[225,0.013776,4.13],[230,0.014,4.127],[240,0.014447,4.127],[250,0.014893,4.13],[260,0.015669,4.568],[270,0.016114,4.568],[275,0.016336,4.57],[280,0.016559,4.568],[290,0.017004,4.568],[300,0.017776,5.01],[310,0.01822,5.01],[320,0.018663,5.01],[330,0.019106,5.01],[340,0.019877,5.451],[350,0.020319,5.45],[360,0.02076,5.451],[370,0.021201,5.451],[380,0.021971,5.892],[390,0.022411,5.892],[400,0.022851,5.89],[410,0.02362,6.334],[420,0.024059,6.334],[430,0.024498,6.334],[440,0.024937,6.334],[450,0.025704,6.78],[460,0.026142,6.775],[470,0.02658,6.775],[480,0.027017,6.775],[490,0.027784,7.216],[500,0.02822,7.22],[550,0.03073,7.658],[600,0.033561,8.54],[650,0.03606,8.982],[700,0.038551,9.42],[750,0.041369,10.306],[800,0.043852,10.75],[850,0.046332,11.189],[900,0.049136,12.07],[950,0.051609,12.513],[1000,0.054076,12.95]]},"truck":{"100":[[10,0.044169,1.832],[20,0.045881,3.596],[25.0,0.046737,4.478],[30,0.047594,5.36],[40,0.050431,7.124],[50.0,0.052144,8.888],[60,0.053856,10.652],[62.0,0.054199,11.005],[62.1,0.054216,11.022],[70,0.055569,12.416],[80,0.057281,14.18],[90,0.058994,15.944],[100.0,0.060706,17.708],[110,0.062419,19.472],[120,0.064131,21.235],[130,0.066969,22.999],[140,0.068681,24.763],[150,0.070393,26.527],[160,0.072106,28.291],[170,0.073818,30.055],[180,0.075531,31.819],[190,0.077243,33.583],[200.0,0.078956,35.347],[210,0.080668,37.111],[220,0.083506,38.874],[230,0.085218,40.638],[240,0.086931,42.402],[250,0.088643,44.166],[260,0.090356,45.93],[270,0.092068,47.694],[280,0.093781,49.458],[290,0.095493,51.222],[300.0,0.097206,52.986],[310,0.100043,54.75],[320,0.101756,56.513],[330,0.103468,58.277],[340,0.105181,60.041],[350,0.106893,61.805],[360,0.108606,63.569],[370,0.110318,65.333],[380,0.112031,67.097],[390,0.113743,68.861],[400,0.116581,70.625],[410,0.118293,72.389],[420,0.120006,74.152],[430,0.121718,75.916],[440,0.123431,77.68],[450,0.125143,79.444],[460,0.126856,81.208],[470,0.128568,82.972],[480,0.130281,84.736],[490,0.133118,86.5],[500.0,0.134831,88.264],[550,0.143393,97.083],[600,0.15308,105.903],[650,0.161643,114.722],[700,0.17133,123.542],[750,0.179893,132.361],[800,0.18958,141.181],[850,0.199268,150.0],[900,0.20783,158.82],[950,0.217517,167.639],[1000,0.22608,176.459]],"300":[[10,0.026055,1.691],[20,0.027635,3.319],[25.0,0.028425,4.132],[30,0.029216,4.946],[40,0.031171,6.574],[50.0,0.032751,8.202],[60,0.034331,9.829],[62.0,0.034647,10.155],[62.1,0.034663,10.171],[70,0.036287,11.457],[80,0.037867,13.085],[90,0.039447,14.712],[100.0,0.041402,16.34],[110,0.042983,17.968],[120,0.044563,19.595],[130,0.046518,21.223],[140,0.048098,22.851],[150,0.049678,24.478],[160,0.051634,26.106],[170,0.053214,27.734],[180,0.054794,29.361],[190,0.056749,30.989],[200.0,0.05833,32.617],[210,0.05991,34.244],[220,0.061865,35.872],[230,0.063445,37.5],[240,0.065026,39.128],[250,0.066981,40.755],[260,0.068561,42.383],[270,0.070141,44.011],[280,0.072097,45.638],[290,0.073677,47.266],[300.0,0.075257,48.894],[310,0.077212,50.521],[320,0.078792,52.149],[330,0.080373,53.777],[340,0.082328,55.404],[350,0.083908,57.032],[360,0.085488,58.66],[370,0.087444,60.287],[380,0.089024,61.915],[390,0.090604,63.543],[400,0.092559,65.17],[410,0.09414,66.798],[420,0.09572,68.426],[430,0.097675,70.053],[440,0.099255,71.681],[450,0.100836,73.309],[460,0.102791,74.937],[470,0.104371,76.564],[480,0.105951,78.192],[490,0.107906,79.82],[500.0,0.109487,81.447],[550,0.118138,89.586],[600,0.126414,97.724],[650,0.135065,105.862],[700,0.143716,114.001],[750,0.151993,122.139],[800,0.160644,130.278],[850,0.169295,138.416],[900,0.177946,146.555],[950,0.186222,154.693],[1000,0.194874,162.831]],"1200":[[10,0.017689,1.634],[20,0.01931,3.206],[25.0,0.020167,3.993],[30,0.021024,4.779],[40,0.022644,6.351],[50.0,0.024265,7.924],[60,0.025979,9.497],[62.0,0.026284,9.811],[62.1,0.0263,9.827],[70,0.0276,11.069],[80,0.02922,12.642],[90,0.030934,14.214],[100.0,0.032555,15.787],[110,0.034175,17.359],[120,0.035889,18.932],[130,0.03751,20.505],[140,0.03913,22.077],[150,0.040845,23.65],[160,0.042465,25.222],[170,0.044086,26.795],[180,0.0458,28.367],[190,0.04742,29.94],[200.0,0.049041,31.512],[210,0.050755,33.085],[220,0.052375,34.658],[230,0.053996,36.23],[240,0.05571,37.803],[250,0.057331,39.375],[260,0.059045,40.948],[270,0.060665,42.52],[280,0.062286,44.093],[290,0.064,45.666],[300.0,0.06562,47.238],[310,0.067241,48.811],[320,0.068955,50.383],[330,0.070576,51.956],[340,0.072196,53.528],[350,0.07391,55.101],[360,0.075531,56.674],[370,0.077151,58.246],[380,0.078866,59.819],[390,0.080486,61.391],[400,0.082106,62.964],[410,0.083821,64.536],[420,0.085441,66.109],[430,0.087062,67.681],[440,0.088776,69.254],[450,0.090396,70.827],[460,0.092017,72.399],[470,0.093731,73.972],[480,0.095352,75.544],[490,0.096972,77.117],[500.0,0.098686,78.689],[550,0.106976,86.552],[600,0.115172,94.415],[650,0.123462,102.278],[700,0.131752,110.141],[750,0.139948,118.004],[800,0.148238,125.866],[850,0.156528,133.729],[900,0.164818,141.592],[950,0.173014,149.455],[1000,0.181304,157.318]],"6000":[[10,0.014864,1.618],[20,0.016508,3.176],[25.0,0.01732,3.955],[30,0.018151,4.734],[40,0.019795,6.292],[50.0,0.02142,7.85],[60,0.023064,9.408],[62.0,0.023385,9.719],[62.1,0.0234,9.735],[70,0.024707,10.966],[80,0.026332,12.523],[90,0.027976,14.081],[100.0,0.02962,15.639],[110,0.031264,17.197],[120,0.032888,18.755],[130,0.034532,20.313],[140,0.036176,21.871],[150,0.03782,23.429],[160,0.039445,24.986],[170,0.041088,26.544],[180,0.042732,28.102],[190,0.044357,29.66],[200.0,0.046001,31.218],[210,0.047644,32.776],[220,0.049288,34.334],[230,0.050913,35.891],[240,0.052557,37.449],[250,0.0542,39.007],[260,0.055844,40.565],[270,0.057469,42.123],[280,0.059113,43.681],[290,0.060756,45.239],[300.0,0.062381,46.797],[310,0.064025,48.354],[320,0.065669,49.912],[330,0.067313,51.47],[340,0.068938,53.028],[350,0.070581,54.586],[360,0.072225,56.144],[370,0.07385,57.702],[380,0.075494,59.259],[390,0.077137,60.817],[400,0.078781,62.375],[410,0.080406,63.933],[420,0.08205,65.491],[430,0.083693,67.049],[440,0.085337,68.607],[450,0.086962,70.165],[460,0.088606,71.722],[470,0.090249,73.28],[480,0.091874,74.838],[490,0.093518,76.396],[500.0,0.095162,77.954],[550,0.103362,85.743],[600,0.111543,93.533],[650,0.119742,101.322],[700,0.127923,109.111],[750,0.136123,116.901],[800,0.144323,124.69],[850,0.152504,132.479],[900,0.160704,140.269],[950,0.168904,148.058],[1000,0.177085,155.847]]}},"ammonia":{"pipe":{"100":[[10,0.032994,1.58],[15,0.037064,1.58],[20,0.041086,1.58],[25,0.045073,1.58],[30,0.049032,1.58],[35,0.052969,1.58],[40,0.056887,1.58],[45,0.060788,1.58],[50,0.064675,1.58],[60,0.072413,1.578],[62,0.073953,1.58],[62.1,0.074032,1.578],[70,0.080107,1.578],[75,0.083938,1.58],[80,0.087765,1.578],[85,0.091579,1.58],[90,0.095391,1.578],[100,0.102988,1.58],[110,0.110566,1.578],[120,0.118119,1.578],[125,0.121884,1.58],[130,0.125651,1.578],[140,0.133166,1.578],[150,0.14066,1.58],[160,0.148145,1.578],[170,0.155612,1.578],[175,0.159336,1.58],[180,0.163065,1.578],[190,0.170506,1.578],[200,0.177929,1.58],[210,0.18535,1.578],[220,0.192756,1.578],[225,0.19645,1.58],[230,0.200151,1.578],[240,0.207537,1.578],[250,0.214907,1.58],[260,0.222279,1.578],[270,0.229637,1.578],[275,0.233307,1.58],[280,0.236987,1.578],[290,0.244329,1.578],[300,0.251657,1.58],[310,0.258989,1.578],[320,0.279783,2.235],[330,0.287096,2.235],[340,0.294402,2.235],[350,0.301693,2.24],[360,0.308994,2.235],[370,0.31628,2.235],[380,0.323561,2.235],[390,0.330836,2.235],[400,0.338097,2.24],[410,0.34537,2.235],[420,0.352628,2.235],[430,0.359882,2.235],[440,0.36713,2.235],[450,0.374365,2.24],[460,0.381613,2.235],[470,0.388847,2.235],[480,0.396076,2.235],[490,0.403301,2.235],[500,0.410511,2.24],[550,0.446562,2.235],[600,0.482493,2.24],[650,0.531835,2.892],[700,0.567596,2.89],[750,0.603309,2.892],[800,0.638924,2.89],[850,0.674506,2.892],[900,0.709993,2.89],[950,0.758935,3.549],[1000,0.79431,3.55]],"300":[[10,0.012939,1.5],[15,0.014296,1.5],[20,0.015636,1.5],[25,0.016965,1.5],[30,0.018285,1.5],[35,0.019597,1.5],[40,0.025493,2.12],[45,0.026793,2.12],[50,0.028089,2.12],[60,0.030669,2.124],[62,0.031182,2.12],[62.1,0.031208,2.124],[70,0.033233,2.124],[75,0.03451,2.12],[80,0.040376,2.749],[85,0.041647,2.75],[90,0.042918,2.749],[100,0.04545,2.75],[110,0.047976,2.749],[120,0.055084,3.374],[125,0.056338,3.37],[130,0.057594,3.374],[140,0.060099,3.374],[150,0.062597,3.37],[160,0.069682,3.998],[170,0.072171,3.998],[175,0.073412,4.0],[180,0.074656,3.998],[190,0.077136,3.998],[200,0.0842,4.62],[210,0.086674,4.623],[220,0.089142,4.623],[225,0.090373,4.62],[230,0.091607,4.623],[240,0.098659,5.248],[250,0.101115,5.25],[260,0.103573,5.248],[270,0.106026,5.248],[275,0.111839,5.87],[280,0.113066,5.873],[290,0.115513,5.873],[300,0.117955,5.87],[310,0.1204,5.873],[320,0.12743,6.497],[330,0.129867,6.497],[340,0.132303,6.497],[350,0.134732,6.5],[360,0.141757,7.122],[370,0.144186,7.122],[380,0.146613,7.122],[390,0.149038,7.122],[400,0.156047,7.75],[410,0.158472,7.747],[420,0.160892,7.747],[430,0.1679,8.371],[440,0.170316,8.371],[450,0.172726,8.37],[460,0.175143,8.371],[470,0.182145,8.996],[480,0.184554,8.996],[490,0.186963,8.996],[500,0.189365,9.0],[550,0.210563,10.246],[600,0.227129,10.87],[650,0.243677,11.495],[700,0.260185,12.12],[750,0.281272,13.369],[800,0.297732,13.99],[850,0.314185,14.618],[900,0.335193,15.87],[950,0.351608,16.492],[1000,0.367987,17.12]],"1200":[[10,0.004656,1.43],[15,0.005201,1.43],[20,0.005739,1.43],[25,0.007385,1.43],[30,0.008056,2.02],[35,0.008583,2.02],[40,0.009107,2.02],[45,0.010334,1.43],[50,0.011063,1.43],[60,0.012437,2.613],[62,0.012643,2.61],[62.1,0.012653,2.613],[70,0.013958,1.425],[75,0.014676,1.43],[80,0.015394,1.425],[85,0.016109,1.43],[90,0.016824,1.425],[100,0.019032,3.8],[110,0.020922,2.019],[120,0.022309,4.394],[125,0.022812,4.39],[130,0.02375,2.019],[140,0.025159,2.019],[150,0.026563,2.02],[160,0.027966,2.019],[170,0.029365,2.019],[175,0.030063,2.02],[180,0.030762,2.019],[190,0.03341,2.613],[200,0.0348,2.61],[210,0.036191,2.613],[220,0.037578,2.613],[225,0.03827,2.61],[230,0.038964,2.613],[240,0.040347,2.613],[250,0.041727,2.61],[260,0.043109,2.613],[270,0.044487,2.613],[275,0.046428,3.21],[280,0.047117,3.206],[290,0.048493,3.206],[300,0.049865,3.21],[310,0.051238,3.206],[320,0.052609,3.206],[330,0.053979,3.206],[340,0.055347,3.206],[350,0.056712,3.21],[360,0.058079,3.206],[370,0.060698,3.8],[380,0.062061,3.8],[390,0.063423,3.8],[400,0.064782,3.8],[410,0.066144,3.8],[420,0.067503,3.8],[430,0.068862,3.8],[440,0.070219,3.8],[450,0.071572,3.8],[460,0.074184,4.394],[470,0.075538,4.394],[480,0.076892,4.394],[490,0.078244,4.394],[500,0.079593,4.39],[550,0.087596,4.988],[600,0.094321,4.99],[650,0.102289,5.581],[700,0.10898,5.58],[750,0.116919,6.175],[800,0.123582,6.18],[850,0.131495,6.769],[900,0.138134,6.77],[950,0.146024,7.363],[1000,0.153895,7.96]],"6000":[[10,0.001766,1.38],[15,0.002114,1.38],[20,0.002359,1.38],[25,0.002601,1.38],[30,0.002841,1.38],[35,0.00343,1.38],[40,0.003679,1.95],[45,0.003916,1.95],[50,0.004152,1.95],[60,0.004621,1.949],[62,0.004714,1.95],[62.1,0.004719,1.949],[70,0.005449,2.523],[75,0.005681,2.52],[80,0.005913,2.523],[85,0.006144,2.52],[90,0.006376,2.523],[100,0.007197,3.1],[110,0.007657,3.096],[120,0.008114,3.096],[125,0.008704,3.67],[130,0.008932,3.67],[140,0.009387,3.67],[150,0.009841,3.67],[160,0.010656,4.243],[170,0.011109,4.243],[175,0.011334,4.24],[180,0.01156,4.243],[190,0.012372,4.816],[200,0.012821,4.82],[210,0.013271,4.816],[220,0.014081,5.39],[225,0.014304,5.39],[230,0.014529,5.39],[240,0.014976,5.39],[250,0.015783,5.96],[260,0.01623,5.963],[270,0.016675,5.963],[275,0.016897,5.96],[280,0.01712,5.963],[290,0.017926,6.536],[300,0.018369,6.54],[310,0.018813,6.536],[320,0.019617,7.11],[330,0.02006,7.11],[340,0.020502,7.11],[350,0.021305,7.68],[360,0.021747,7.683],[370,0.022188,7.683],[380,0.02299,8.256],[390,0.02343,8.256],[400,0.023869,8.26],[410,0.02467,8.83],[420,0.02511,8.83],[430,0.025549,8.83],[440,0.026348,9.403],[450,0.026786,9.4],[460,0.027225,9.403],[470,0.028024,9.976],[480,0.028461,9.976],[490,0.028898,9.976],[500,0.029695,10.55],[550,0.032238,11.123],[600,0.035133,12.27],[650,0.037664,12.843],[700,0.040549,13.99],[750,0.043431,15.137],[800,0.045945,15.71],[850,0.048819,16.857],[900,0.051326,17.43],[950,0.054192,18.577],[1000,0.057053,19.72]]},"truck":{"100":[[10,0.046068,2.126],[20,0.04918,4.173],[25.0,0.050173,5.196],[30,0.051167,6.22],[40,0.053154,8.267],[50.0,0.055141,10.314],[60,0.057129,12.361],[62.0,0.057526,12.77],[62.1,0.057546,12.79],[70,0.059116,14.408],[80,0.061103,16.454],[90,0.064215,18.501],[100.0,0.066203,20.548],[110,0.06819,22.595],[120,0.070177,24.642],[130,0.072164,26.689],[140,0.074151,28.736],[150,0.076139,30.783],[160,0.078126,32.83],[170,0.081238,34.876],[180,0.083225,36.923],[190,0.085213,38.97],[200.0,0.0872,41.017],[210,0.089187,43.064],[220,0.091174,45.111],[230,0.093162,47.158],[240,0.095149,49.205],[250,0.098261,51.252],[260,0.100248,53.299],[270,0.102235,55.345],[280,0.104223,57.392],[290,0.10621,59.439],[300.0,0.108197,61.486],[310,0.110184,63.533],[320,0.113297,65.58],[330,0.115284,67.627],[340,0.117271,69.674],[350,0.119258,71.721],[360,0.121246,73.767],[370,0.123233,75.814],[380,0.12522,77.861],[390,0.127207,79.908],[400,0.130319,81.955],[410,0.132307,84.002],[420,0.134294,86.049],[430,0.136281,88.096],[440,0.138268,90.143],[450,0.140256,92.189],[460,0.142243,94.236],[470,0.14423,96.283],[480,0.147342,98.33],[490,0.14933,100.377],[500.0,0.151317,102.424],[550,0.161253,112.658],[600,0.172314,122.893],[650,0.183375,133.127],[700,0.193311,143.362],[750,0.204372,153.596],[800,0.215434,163.831],[850,0.22537,174.065],[900,0.236431,184.3],[950,0.247492,194.534],[1000,0.257428,204.769]],"300":[[10,0.027787,1.959],[20,0.029993,3.845],[25.0,0.030909,4.788],[30,0.031824,5.731],[40,0.03403,7.617],[50.0,0.035861,9.503],[60,0.037692,11.389],[62.0,0.038058,11.766],[62.1,0.038077,11.785],[70,0.039898,13.275],[80,0.041729,15.161],[90,0.043935,17.047],[100.0,0.045767,18.933],[110,0.047598,20.819],[120,0.049804,22.705],[130,0.051635,24.591],[140,0.053466,26.478],[150,0.055672,28.364],[160,0.057503,30.25],[170,0.059709,32.136],[180,0.06154,34.022],[190,0.063371,35.908],[200.0,0.065577,37.794],[210,0.067408,39.68],[220,0.069614,41.566],[230,0.071445,43.452],[240,0.073277,45.338],[250,0.075483,47.224],[260,0.077314,49.11],[270,0.07952,50.996],[280,0.081351,52.882],[290,0.083182,54.768],[300.0,0.085388,56.654],[310,0.087219,58.54],[320,0.089425,60.426],[330,0.091256,62.312],[340,0.093087,64.198],[350,0.095293,66.084],[360,0.097124,67.971],[370,0.098955,69.857],[380,0.101161,71.743],[390,0.102993,73.629],[400,0.105199,75.515],[410,0.10703,77.401],[420,0.108861,79.287],[430,0.111067,81.173],[440,0.112898,83.059],[450,0.115104,84.945],[460,0.116935,86.831],[470,0.118766,88.717],[480,0.120972,90.603],[490,0.122803,92.489],[500.0,0.125009,94.375],[550,0.13454,103.805],[600,0.144445,113.236],[650,0.15435,122.666],[700,0.164256,132.096],[750,0.174161,141.526],[800,0.184066,150.956],[850,0.193972,160.387],[900,0.203877,169.817],[950,0.213782,179.247],[1000,0.223688,188.677]],"1200":[[10,0.019691,1.895],[20,0.021649,3.719],[25.0,0.022535,4.631],[30,0.023514,5.543],[40,0.025473,7.367],[50.0,0.027337,9.191],[60,0.029296,11.016],[62.0,0.02965,11.38],[62.1,0.029668,11.399],[70,0.031161,12.84],[80,0.033119,14.664],[90,0.035078,16.488],[100.0,0.036942,18.312],[110,0.038901,20.136],[120,0.040766,21.961],[130,0.042724,23.785],[140,0.044589,25.609],[150,0.046547,27.433],[160,0.048506,29.257],[170,0.050371,31.081],[180,0.052329,32.906],[190,0.054194,34.73],[200.0,0.056152,36.554],[210,0.058017,38.378],[220,0.059976,40.202],[230,0.06184,42.026],[240,0.063799,43.851],[250,0.065757,45.675],[260,0.067622,47.499],[270,0.069581,49.323],[280,0.071445,51.147],[290,0.073404,52.971],[300.0,0.075269,54.796],[310,0.077227,56.62],[320,0.079185,58.444],[330,0.08105,60.268],[340,0.083009,62.092],[350,0.084873,63.916],[360,0.086832,65.741],[370,0.088697,67.565],[380,0.090655,69.389],[390,0.09252,71.213],[400,0.094478,73.037],[410,0.096437,74.861],[420,0.098302,76.686],[430,0.10026,78.51],[440,0.102125,80.334],[450,0.104083,82.158],[460,0.105948,83.982],[470,0.107907,85.806],[480,0.109865,87.631],[490,0.11173,89.455],[500.0,0.113688,91.279],[550,0.1232,100.4],[600,0.132805,109.521],[650,0.14241,118.641],[700,0.152014,127.762],[750,0.161619,136.883],[800,0.171131,146.004],[850,0.180736,155.125],[900,0.190341,164.246],[950,0.199946,173.366],[1000,0.209551,182.487]],"6000":[[10,0.016913,1.878],[20,0.018799,3.685],[25.0,0.019751,4.589],[30,0.020704,5.493],[40,0.022609,7.301],[50.0,0.024514,9.108],[60,0.026419,10.916],[62.0,0.026788,11.277],[62.1,0.026806,11.295],[70,0.028305,12.724],[80,0.03021,14.531],[90,0.032115,16.339],[100.0,0.03402,18.146],[110,0.035925,19.954],[120,0.03783,21.762],[130,0.039716,23.569],[140,0.041621,25.377],[150,0.043526,27.185],[160,0.045431,28.992],[170,0.047336,30.8],[180,0.049222,32.608],[190,0.051127,34.415],[200.0,0.053032,36.223],[210,0.054937,38.031],[220,0.056842,39.838],[230,0.058728,41.646],[240,0.060633,43.454],[250,0.062538,45.261],[260,0.064443,47.069],[270,0.066348,48.877],[280,0.068234,50.684],[290,0.070139,52.492],[300.0,0.072044,54.3],[310,0.073949,56.107],[320,0.075854,57.915],[330,0.077741,59.723],[340,0.079645,61.53],[350,0.08155,63.338],[360,0.083455,65.146],[370,0.08536,66.953],[380,0.087247,68.761],[390,0.089152,70.569],[400,0.091057,72.376],[410,0.092962,74.184],[420,0.094867,75.992],[430,0.096771,77.799],[440,0.098658,79.607],[450,0.100563,81.415],[460,0.102468,83.222],[470,0.104373,85.03],[480,0.106278,86.838],[490,0.108164,88.645],[500.0,0.110069,90.453],[550,0.119575,99.491],[600,0.129081,108.53],[650,0.138587,117.568],[700,0.148093,126.606],[750,0.157599,135.645],[800,0.167105,144.683],[850,0.176612,153.721],[900,0.186118,162.76],[950,0.195624,171.798],[1000,0.20513,180.836]]}}};
  const HCSAM_MODE = { hc_truck: ["truck", "Truck (HCSAM, incl. terminal)"], hc_pipe: ["pipe", "Pipeline (HCSAM)"] };
  // Rail for ammonia and methanol: HCSAM Railway sheet closed form (Papadias waybill fit, volume-independent),
  // 10.504 mi^-0.625 $/ton-mi in 2019$, converted to 2024$ as in hcsam_delivery (CPI-U 2022/2019 x 2024/2022 = 1.22700).
  // Emissions: R&D GREET 2025 Rail_WTW, freight rail on diesel, well-to-wheels 25.96 g CO2e per short ton-mile (273 Btu/ton-mi).
  const RAIL_USD2019_TO_2024 = 1.22700;
  // Units follow each source: HCSAM's Railway sheet (G13 = G12*1000/(G6*1000), demand G6 in metric t from Scenario!C5 t/d)
  // applies the waybill coefficient per metric tonne-mile, so cost divides by 1,000 kg, as model_v2/hcsam_delivery/code/fit_nh3.py;
  // GREET Rail_WTW is per short ton-mile, so emissions divide by 907.18 kg.
  const RAIL_G_PER_TONMI = 25.9625, SHORT_TON_KG = 907.18474;
  const railAt = (mi) => ({ usd: mi > 0 ? 10.504 * Math.pow(mi, 0.375) / 1000 * RAIL_USD2019_TO_2024 : 0, g: RAIL_G_PER_TONMI * mi / SHORT_TON_KG });
  // modes that can be mixed by share, per fuel
  const DPAR_SEL = ["truckBasis", "h2mkt", "cmkt", "dtruck"];
  const MIX = { hydrogen: ["hd_tube", "hd_pipe", "hd_lh2"], ammonia: ["hc_truck", "hc_pipe", "rail"], methanol: ["hc_truck", "hc_pipe", "rail"] };
  const MODE_NAME = { hd_tube: "tube trailer", hd_pipe: "pipeline", hd_lh2: "liquid H₂ truck", hc_truck: "truck", hc_pipe: "pipeline", rail: "rail" };
  function shares(f) {
    const raw = Object.assign({}, DEFAULT.deliv[f].sh, S.deliv[f].sh || {});
    const v = MIX[f].map((m) => Math.max(0, Number(raw[m]) || 0)), tot = v.reduce((a, b) => a + b, 0);
    return MIX[f].map((m, i) => [m, tot > 0 ? v[i] / tot : 1 / MIX[f].length]);
  }
  // Cost components at the same points (results CSVs: HDSAM terminal, liquefaction, transport in 2020$/kg; HCSAM terminal
  // and transport in 2024$/kg). They add up to the totals above; interpolated the same way.
  const DELIV_PARTS = {"hd":{"lh2":{"base":[[10,0.303123,2.331461,0.121815],[20,0.303123,2.331461,0.135381],[25.0,0.303123,2.331461,0.142239],[30,0.303123,2.331461,0.149109],[40,0.303123,2.331461,0.160851],[50.0,0.303123,2.331461,0.174623],[60,0.303123,2.331461,0.188399],[62.0,0.303123,2.331461,0.190348],[62.1,0.303123,2.331461,0.190445],[70,0.303123,2.331461,0.202179],[80,0.303123,2.331461,0.213943],[90,0.303123,2.331461,0.227726],[100.0,0.303123,2.331461,0.24151],[110,0.303123,2.331461,0.253277],[120,0.303123,2.331461,0.267062],[130,0.303123,2.331461,0.280847],[140,0.303123,2.331461,0.294633],[150,0.303123,2.331461,0.306401],[160,0.303123,2.331461,0.320187],[170,0.303123,2.331461,0.333973],[180,0.303123,2.331461,0.345742],[190,0.303123,2.331461,0.359528],[200.0,0.303123,2.331461,0.373314],[210,0.303123,2.331461,0.387101],[220,0.303123,2.331461,0.39887],[230,0.303123,2.331461,0.412656],[240,0.303123,2.331461,0.426443],[250,0.303123,2.331461,0.438212],[260,0.303123,2.331461,0.451999],[270,0.303123,2.331461,0.465786],[280,0.303123,2.331461,0.479572],[290,0.303123,2.331461,0.491342],[300.0,0.303123,2.331461,0.505128],[310,0.303123,2.331461,0.518915],[320,0.303123,2.331461,0.530685],[330,0.303123,2.331461,0.544471],[340,0.303123,2.331461,0.558258],[350,0.303123,2.331461,0.572045],[360,0.303123,2.331461,0.583815],[370,0.303123,2.331461,0.597602],[380,0.303123,2.331461,0.611389],[390,0.303123,2.331461,0.623158],[400,0.303123,2.331461,0.636945],[410,0.303123,2.331461,0.650732],[420,0.303123,2.331461,0.664519],[430,0.303123,2.331461,0.676288],[440,0.303123,2.331461,0.690075],[450,0.303123,2.331461,0.703862],[460,0.303123,2.331461,0.715632],[470,0.303123,2.331461,0.729419],[480,0.303123,2.331461,0.743206],[490,0.303123,2.331461,0.756993],[500.0,0.303123,2.331461,0.768762],[550,0.303123,2.331461,0.83568],[600,0.303123,2.331461,0.90058],[650,0.303123,2.331461,0.967498],[700,0.303123,2.331461,1.034416],[750,0.303123,2.331461,1.099316],[800,0.303123,2.331461,1.166234],[850,0.303123,2.331461,1.231135],[900,0.303123,2.331461,1.298053],[950,0.303123,2.331461,1.364971],[1000,0.303123,2.331461,1.429871]],"mkt1000":[[10,0.290712,2.135302,0.121355],[20,0.290712,2.135302,0.134517],[25.0,0.290712,2.135302,0.140971],[30,0.290712,2.135302,0.147438],[40,0.290712,2.135302,0.160794],[50,0.290712,2.135302,0.174162],[60,0.290712,2.135302,0.187132],[62.0,0.290712,2.135302,0.189887],[62.1,0.290712,2.135302,0.189985],[70,0.290712,2.135302,0.200508],[80,0.290712,2.135302,0.213483],[90,0.290712,2.135302,0.226862],[100.0,0.290712,2.135302,0.240242],[110,0.290712,2.135302,0.25322],[120,0.290712,2.135302,0.266601],[130,0.290712,2.135302,0.27958],[140,0.290712,2.135302,0.292962],[150,0.290712,2.135302,0.30594],[160,0.290712,2.135302,0.319323],[170,0.290712,2.135302,0.332705],[180,0.290712,2.135302,0.345685],[190,0.290712,2.135302,0.359067],[200,0.290712,2.135302,0.372047],[210,0.290712,2.135302,0.38543],[220,0.290712,2.135302,0.398409],[230,0.290712,2.135302,0.411792],[240,0.290712,2.135302,0.425175],[250.0,0.290712,2.135302,0.438155],[260,0.290712,2.135302,0.451538],[270,0.290712,2.135302,0.464518],[280,0.290712,2.135302,0.477901],[290,0.290712,2.135302,0.491284],[300,0.290712,2.135302,0.504264],[310,0.290712,2.135302,0.517648],[320,0.290712,2.135302,0.530627],[330,0.290712,2.135302,0.544011],[340,0.290712,2.135302,0.556991],[350,0.290712,2.135302,0.570374],[360,0.290712,2.135302,0.583757],[370,0.290712,2.135302,0.596737],[380,0.290712,2.135302,0.610121],[390,0.290712,2.135302,0.623101],[400,0.290712,2.135302,0.636484],[410,0.290712,2.135302,0.649464],[420,0.290712,2.135302,0.662848],[430,0.290712,2.135302,0.676231],[440,0.290712,2.135302,0.689211],[450,0.290712,2.135302,0.702595],[460,0.290712,2.135302,0.715575],[470,0.290712,2.135302,0.728958],[480,0.290712,2.135302,0.741938],[490,0.290712,2.135302,0.755322],[500.0,0.290712,2.135302,0.768705],[550,0.290712,2.135302,0.834816],[600,0.290712,2.135302,0.900523],[650,0.290712,2.135302,0.966634],[700,0.290712,2.135302,1.032745],[750,0.290712,2.135302,1.098856],[800,0.290712,2.135302,1.164967],[850,0.290712,2.135302,1.231077],[900,0.290712,2.135302,1.297188],[950,0.290712,2.135302,1.363299],[1000,0.290712,2.135302,1.42941]],"mkt50":[[10,0.350598,2.6402,0.124047],[20,0.350598,2.6402,0.141649],[25.0,0.350598,2.6402,0.146488],[30,0.350598,2.6402,0.151341],[40,0.350598,2.6402,0.161066],[50,0.350598,2.6402,0.178872],[60,0.350598,2.6402,0.188614],[62.0,0.350598,2.6402,0.190562],[62.1,0.350598,2.6402,0.19066],[70,0.350598,2.6402,0.206429],[80,0.350598,2.6402,0.216175],[90,0.350598,2.6402,0.233993],[100.0,0.350598,2.6402,0.243742],[110,0.350598,2.6402,0.253491],[120,0.350598,2.6402,0.271312],[130,0.350598,2.6402,0.281062],[140,0.350598,2.6402,0.298882],[150,0.350598,2.6402,0.308633],[160,0.350598,2.6402,0.326454],[170,0.350598,2.6402,0.336205],[180,0.350598,2.6402,0.345956],[190,0.350598,2.6402,0.363778],[200,0.350598,2.6402,0.373529],[210,0.350598,2.6402,0.39135],[220,0.350598,2.6402,0.401102],[230,0.350598,2.6402,0.418924],[240,0.350598,2.6402,0.428675],[250.0,0.350598,2.6402,0.438426],[260,0.350598,2.6402,0.456248],[270,0.350598,2.6402,0.466],[280,0.350598,2.6402,0.483822],[290,0.350598,2.6402,0.493573],[300,0.350598,2.6402,0.511396],[310,0.350598,2.6402,0.521147],[320,0.350598,2.6402,0.530899],[330,0.350598,2.6402,0.548721],[340,0.350598,2.6402,0.558473],[350,0.350598,2.6402,0.576295],[360,0.350598,2.6402,0.586047],[370,0.350598,2.6402,0.603869],[380,0.350598,2.6402,0.61362],[390,0.350598,2.6402,0.623372],[400,0.350598,2.6402,0.641194],[410,0.350598,2.6402,0.650946],[420,0.350598,2.6402,0.668768],[430,0.350598,2.6402,0.67852],[440,0.350598,2.6402,0.696342],[450,0.350598,2.6402,0.706094],[460,0.350598,2.6402,0.715846],[470,0.350598,2.6402,0.733668],[480,0.350598,2.6402,0.74342],[490,0.350598,2.6402,0.761242],[500.0,0.350598,2.6402,0.770994],[550,0.350598,2.6402,0.835894],[600,0.350598,2.6402,0.900794],[650,0.350598,2.6402,0.973765],[700,0.350598,2.6402,1.038665],[750,0.350598,2.6402,1.103566],[800,0.350598,2.6402,1.168466],[850,0.350598,2.6402,1.233367],[900,0.350598,2.6402,1.298267],[950,0.350598,2.6402,1.371238],[1000,0.350598,2.6402,1.436138]]},"pipe":{"base":[[10,0.2016,0,0.0966],[15,0.2016,0,0.1029],[20,0.2016,0,0.108],[25,0.2016,0,0.1131],[30,0.2016,0,0.1269],[35,0.2016,0,0.1336],[40,0.2016,0,0.1402],[45,0.2016,0,0.1468],[50,0.2016,0,0.1534],[55,0.2016,0,0.1599],[60,0.2017,0,0.1664],[62,0.2017,0,0.169],[62.1,0.201653,0,0.169094],[65,0.2017,0,0.1976],[70,0.2017,0,0.2061],[75,0.2017,0,0.2145],[80,0.2017,0,0.2229],[85,0.2017,0,0.2313],[90,0.2017,0,0.2396],[95,0.2017,0,0.2479],[100,0.2017,0,0.2563],[105,0.2017,0,0.2646],[110,0.2017,0,0.2728],[115,0.2017,0,0.2811],[120,0.2017,0,0.2893],[125,0.2017,0,0.2975],[130,0.2017,0,0.3058],[135,0.2017,0,0.314],[140,0.2018,0,0.3221],[145,0.2018,0,0.3303],[150,0.2018,0,0.4007],[155,0.2018,0,0.4109],[160,0.2018,0,0.4212],[165,0.2018,0,0.4314],[170,0.2018,0,0.4416],[175,0.2018,0,0.4517],[180,0.2018,0,0.4619],[185,0.2018,0,0.472],[190,0.2018,0,0.4822],[195,0.2018,0,0.4923],[200,0.2018,0,0.5024],[210,0.2018,0,0.5226],[220,0.2019,0,0.5428],[225,0.2019,0,0.5529],[230,0.2019,0,0.5629],[240,0.2019,0,0.583],[250,0.2019,0,0.6031],[260,0.2019,0,0.6231],[270,0.2019,0,0.6431],[275,0.2019,0,0.6531],[280,0.2019,0,0.663],[290,0.202,0,0.683],[300,0.202,0,0.7029],[310,0.202,0,0.7227],[320,0.202,0,0.858],[330,0.202,0,0.8814],[340,0.202,0,0.9047],[350,0.202,0,0.928],[360,0.202,0,0.9512],[370,0.2021,0,0.9745],[380,0.2021,0,0.9977],[390,0.2021,0,1.0209],[400,0.2021,0,1.0441],[410,0.2021,0,1.0672],[420,0.2021,0,1.0903],[430,0.2021,0,1.1134],[440,0.2022,0,1.1365],[450,0.2022,0,1.1595],[460,0.2022,0,1.1826],[470,0.2022,0,1.2056],[480,0.2022,0,1.2286],[490,0.2022,0,1.2516],[500,0.2022,0,1.2745],[550,0.2023,0,1.3891],[600,0.2024,0,1.7226],[650,0.2024,0,1.8541],[700,0.2025,0,1.9851],[750,0.2026,0,2.1158],[800,0.2026,0,2.2462],[850,0.2027,0,2.3762],[900,0.2028,0,2.506],[950,0.2028,0,2.6355],[1000,0.2029,0,2.7647]],"mkt1000":[[10,0.1627,0,0.084],[15,0.1627,0,0.0868],[20,0.1627,0,0.0902],[25,0.1627,0,0.0929],[30,0.1627,0,0.0955],[35,0.1627,0,0.1005],[40,0.1627,0,0.1035],[45,0.1627,0,0.1064],[50,0.1627,0,0.1093],[55,0.1627,0,0.111],[60,0.1627,0,0.1137],[62,0.1627,0,0.1148],[62.1,0.162677,0,0.114864],[65,0.1627,0,0.1165],[70,0.1627,0,0.1192],[75,0.1627,0,0.1219],[80,0.1627,0,0.1246],[85,0.1627,0,0.1385],[90,0.1627,0,0.1419],[95,0.1627,0,0.1452],[100,0.1627,0,0.1486],[105,0.1627,0,0.1519],[110,0.1627,0,0.1552],[115,0.1627,0,0.1585],[120,0.1627,0,0.1619],[125,0.1627,0,0.1652],[130,0.1627,0,0.1685],[135,0.1627,0,0.1718],[140,0.1627,0,0.175],[145,0.1627,0,0.1783],[150,0.1627,0,0.1816],[155,0.1627,0,0.1849],[160,0.1627,0,0.1881],[165,0.1627,0,0.1914],[170,0.1627,0,0.1946],[175,0.1627,0,0.1979],[180,0.1627,0,0.2011],[185,0.1627,0,0.2044],[190,0.1627,0,0.2076],[195,0.1627,0,0.2109],[200,0.1627,0,0.2476],[210,0.1627,0,0.2557],[220,0.1627,0,0.2638],[225,0.1627,0,0.2678],[230,0.1627,0,0.2718],[240,0.1627,0,0.2798],[250,0.1627,0,0.2878],[260,0.1627,0,0.2958],[270,0.1627,0,0.3037],[275,0.1627,0,0.3077],[280,0.1627,0,0.3117],[290,0.1627,0,0.3196],[300,0.1627,0,0.3275],[310,0.1627,0,0.3354],[320,0.1627,0,0.3433],[330,0.1627,0,0.3512],[340,0.1627,0,0.3591],[350,0.1627,0,0.3669],[360,0.1627,0,0.3748],[370,0.1627,0,0.3826],[380,0.1628,0,0.3905],[390,0.1628,0,0.3983],[400,0.1628,0,0.4061],[410,0.1628,0,0.4139],[420,0.1628,0,0.4217],[430,0.1628,0,0.4294],[440,0.1628,0,0.4372],[450,0.1628,0,0.445],[460,0.1628,0,0.4527],[470,0.1628,0,0.4604],[480,0.1628,0,0.4682],[490,0.1628,0,0.4759],[500,0.1628,0,0.4836],[550,0.1628,0,0.5221],[600,0.1628,0,0.737],[650,0.1628,0,0.7895],[700,0.1628,0,0.8418],[750,0.1628,0,0.8939],[800,0.1628,0,0.9459],[850,0.1629,0,0.9977],[900,0.1629,0,1.0494],[950,0.1629,0,1.101],[1000,0.1629,0,1.1525]],"mkt50":[[10,0.2964,0,0.1254],[15,0.2965,0,0.1357],[20,0.2965,0,0.1638],[25,0.2965,0,0.1799],[30,0.2965,0,0.1958],[35,0.2966,0,0.2115],[40,0.2966,0,0.2271],[45,0.2966,0,0.2426],[50,0.2967,0,0.258],[55,0.2967,0,0.2733],[60,0.2967,0,0.2886],[62,0.2967,0,0.2947],[62.1,0.296742,0,0.294997],[65,0.2968,0,0.3038],[70,0.2968,0,0.319],[75,0.2968,0,0.3341],[80,0.2969,0,0.4094],[85,0.2969,0,0.4282],[90,0.2969,0,0.447],[95,0.2969,0,0.4657],[100,0.297,0,0.4844],[105,0.297,0,0.503],[110,0.297,0,0.5215],[115,0.2971,0,0.54],[120,0.2971,0,0.5585],[125,0.2971,0,0.577],[130,0.2972,0,0.5954],[135,0.2972,0,0.6137],[140,0.2972,0,0.6321],[145,0.2973,0,0.6504],[150,0.2973,0,0.6687],[155,0.2973,0,0.6869],[160,0.2973,0,0.7051],[165,0.2974,0,0.7233],[170,0.2974,0,0.7415],[175,0.2974,0,0.7596],[180,0.2975,0,0.7777],[185,0.2975,0,0.7958],[190,0.2975,0,0.8139],[195,0.2976,0,0.8319],[200,0.2976,0,0.8499],[210,0.2977,0,0.8859],[220,0.2977,0,0.9218],[225,0.2977,0,0.9397],[230,0.2978,0,0.9576],[240,0.2978,0,0.9934],[250,0.2979,0,1.0291],[260,0.298,0,1.0647],[270,0.298,0,1.1002],[275,0.2981,0,1.118],[280,0.2981,0,1.1357],[290,0.2981,0,1.1711],[300,0.2982,0,1.594],[310,0.2983,0,1.6419],[320,0.2983,0,1.6898],[330,0.2984,0,1.7376],[340,0.2985,0,1.7854],[350,0.2985,0,1.833],[360,0.2986,0,1.8807],[370,0.2986,0,1.9282],[380,0.2987,0,1.9758],[390,0.2988,0,2.0232],[400,0.2988,0,2.0706],[410,0.2989,0,2.118],[420,0.299,0,2.1653],[430,0.299,0,2.2125],[440,0.2991,0,2.2597],[450,0.2991,0,2.3069],[460,0.2992,0,2.354],[470,0.2993,0,2.4011],[480,0.2993,0,2.4481],[490,0.2994,0,2.4951],[500,0.2995,0,2.542],[550,0.2998,0,2.7761],[600,0.3001,0,3.0093],[650,0.3004,0,3.2416],[700,0.3007,0,3.4732],[750,0.301,0,3.704],[800,0.3014,0,3.9342],[850,0.3017,0,5.4527],[900,0.302,0,5.7554],[950,0.3023,0,6.0574],[1000,0.3027,0,6.3587]]},"tube":{"base":[[10,1.500069,0,0.295127],[20,1.500069,0,0.349265],[25.0,1.500069,0,0.376819],[30,1.500069,0,0.404422],[40,1.500069,0,0.459696],[50.0,1.500069,0,0.515013],[60,1.500069,0,0.570351],[62.0,1.500069,0,0.581168],[62.1,1.500069,0,0.581688],[70,1.500069,0,0.625281],[80,1.500069,0,0.680637],[90,1.500069,0,0.735998],[100.0,1.500069,0,0.791362],[110,1.500069,0,0.846728],[120,1.500069,0,0.901676],[130,1.500069,0,0.957046],[140,1.500069,0,1.012416],[150,1.500069,0,1.067787],[160,1.500069,0,1.122739],[170,1.500069,0,1.178111],[180,1.500069,0,1.233484],[190,1.500069,0,1.288857],[200.0,1.500069,0,1.344231],[210,1.500069,0,1.399184],[220,1.500069,0,1.454558],[230,1.500069,0,1.509933],[240,1.500069,0,1.565307],[250,1.500069,0,1.620681],[260,1.500069,0,1.675636],[270,1.500069,0,1.731011],[280,1.500069,0,1.786386],[290,1.500069,0,1.841761],[300.0,1.500069,0,1.896716],[310,1.500069,0,1.952091],[320,1.500069,0,2.007466],[330,1.500069,0,2.062842],[340,1.500069,0,2.118217],[350,1.500069,0,2.173172],[360,1.500069,0,2.228548],[370,1.500069,0,2.283923],[380,1.500069,0,2.339299],[390,1.500069,0,2.394674],[400,1.500069,0,2.44963],[410,1.500069,0,2.505006],[420,1.500069,0,2.560381],[430,1.500069,0,2.615757],[440,1.500069,0,2.671133],[450,1.500069,0,2.726089],[460,1.500069,0,2.781464],[470,1.500069,0,2.83684],[480,1.500069,0,2.892216],[490,1.500069,0,2.947172],[500.0,1.500069,0,3.002548],[550,1.500069,0,3.279007],[600,1.500069,0,3.555467],[650,1.500069,0,3.831927],[700,1.500069,0,4.108388],[750,1.500069,0,4.384848],[800,1.500069,0,4.661309],[850,1.500069,0,4.93777],[900,1.500069,0,5.21423],[950,1.500069,0,5.490691],[1000,1.500069,0,5.767152]],"mkt1000":[[10,1.44973,0,0.291828],[20,1.44973,0,0.345595],[25.0,1.44973,0.0,0.372833],[30,1.44973,0,0.400035],[40,1.44973,0,0.454591],[50,1.44973,0,0.509188],[60,1.44973,0,0.563806],[62.0,1.44973,0,0.574748],[62.1,1.44973,0,0.575262],[70,1.44973,0,0.618435],[80,1.44973,0,0.673071],[90,1.44973,0,0.727712],[100.0,1.44973,0,0.782355],[110,1.44973,0,0.837001],[120,1.44973,0,0.891648],[130,1.44973,0,0.946297],[140,1.44973,0,1.000947],[150,1.44973,0,1.055597],[160,1.44973,0,1.110164],[170,1.44973,0,1.164816],[180,1.44973,0,1.219468],[190,1.44973,0,1.274121],[200,1.44973,0,1.328773],[210,1.44973,0,1.383426],[220,1.44973,0,1.43808],[230,1.44973,0,1.492733],[240,1.44973,0,1.547387],[250.0,1.44973,0,1.602041],[260,1.44973,0,1.656694],[270,1.44973,0,1.711349],[280,1.44973,0,1.766003],[290,1.44973,0,1.820657],[300,1.44973,0,1.875227],[310,1.44973,0,1.929882],[320,1.44973,0,1.984536],[330,1.44973,0,2.039191],[340,1.44973,0,2.093845],[350,1.44973,0,2.1485],[360,1.44973,0,2.203155],[370,1.44973,0,2.25781],[380,1.44973,0,2.312464],[390,1.44973,0,2.367119],[400,1.44973,0,2.421774],[410,1.44973,0,2.476429],[420,1.44973,0,2.531084],[430,1.44973,0,2.585739],[440,1.44973,0,2.640394],[450,1.44973,0,2.694965],[460,1.44973,0,2.74962],[470,1.44973,0,2.804275],[480,1.44973,0,2.85893],[490,1.44973,0,2.913585],[500.0,1.44973,0,2.96824],[550,1.44973,0,3.241516],[600,1.44973,0,3.514708],[650,1.44973,0,3.787985],[700,1.44973,0,4.061262],[750,1.44973,0,4.334454],[800,1.44973,0,4.607731],[850,1.44973,0,4.881008],[900,1.44973,0,5.154201],[950,1.44973,0,5.427478],[1000,1.44973,0,5.700756]],"mkt50":[[10,1.63468,0,0.303616],[20,1.63468,0,0.360248],[25.0,1.63468,0.0,0.388855],[30,1.63468,0,0.417514],[40,1.63468,0,0.474905],[50,1.63468,0,0.532341],[60,1.63468,0,0.5898],[62.0,1.63468,0,0.600621],[62.1,1.63468,0,0.601162],[70,1.63468,0,0.64727],[80,1.63468,0,0.704747],[90,1.63468,0,0.76223],[100.0,1.63468,0,0.819716],[110,1.63468,0,0.877204],[120,1.63468,0,0.933014],[130,1.63468,0,0.990506],[140,1.63468,0,1.047998],[150,1.63468,0,1.105492],[160,1.63468,0,1.162986],[170,1.63468,0,1.22048],[180,1.63468,0,1.277975],[190,1.63468,0,1.335471],[200,1.63468,0,1.392967],[210,1.63468,0,1.450463],[220,1.63468,0,1.507959],[230,1.63468,0,1.565456],[240,1.63468,0,1.622952],[250.0,1.63468,0,1.680449],[260,1.63468,0,1.737946],[270,1.63468,0,1.795443],[280,1.63468,0,1.852941],[290,1.63468,0,1.910438],[300,1.63468,0,1.966256],[310,1.63468,0,2.023754],[320,1.63468,0,2.081251],[330,1.63468,0,2.138749],[340,1.63468,0,2.196247],[350,1.63468,0,2.253745],[360,1.63468,0,2.311243],[370,1.63468,0,2.36874],[380,1.63468,0,2.426238],[390,1.63468,0,2.483736],[400,1.63468,0,2.541234],[410,1.63468,0,2.598733],[420,1.63468,0,2.656231],[430,1.63468,0,2.713729],[440,1.63468,0,2.771227],[450,1.63468,0,2.828725],[460,1.63468,0,2.886224],[470,1.63468,0,2.943722],[480,1.63468,0,3.00122],[490,1.63468,0,3.057039],[500.0,1.63468,0,3.114537],[550,1.63468,0,3.402029],[600,1.63468,0,3.689521],[650,1.63468,0,3.977014],[700,1.63468,0,4.262827],[750,1.63468,0,4.55032],[800,1.63468,0,4.837813],[850,1.63468,0,5.125306],[900,1.63468,0,5.411119],[950,1.63468,0,5.698612],[1000,1.63468,0,5.986106]]}},"hc":{"methanol":{"pipe":{"100":[[10,0,0.028332],[15,0,0.037097],[20,0,0.041118],[25,0,0.045105],[30,0,0.049064],[35,0,0.053001],[40,0,0.056919],[45,0,0.06082],[50,0,0.064707],[60,0.0,0.072445],[62,0,0.073985],[62.1,0.0,0.074064],[70,0.0,0.080139],[75,0,0.08397],[80,0.0,0.087797],[85,0,0.091612],[90,0.0,0.095424],[100,0,0.10302],[110,0.0,0.110598],[120,0.0,0.118151],[125,0,0.121916],[130,0.0,0.125684],[140,0.0,0.133198],[150,0,0.140692],[160,0.0,0.148177],[170,0.0,0.155644],[175,0,0.159369],[180,0.0,0.163098],[190,0.0,0.170538],[200,0,0.177962],[210,0.0,0.185383],[220,0.0,0.192788],[225,0,0.196482],[230,0.0,0.200184],[240,0.0,0.207569],[250,0,0.214939],[260,0.0,0.222312],[270,0.0,0.22967],[275,0,0.233339],[280,0.0,0.237019],[290,0.0,0.244361],[300,0,0.251688],[310,0.0,0.259022],[320,0.0,0.266341],[330,0.0,0.287093],[340,0.0,0.294398],[350,0,0.301689],[360,0.0,0.30899],[370,0.0,0.316277],[380,0.0,0.323558],[390,0.0,0.330833],[400,0,0.338093],[410,0.0,0.345366],[420,0.0,0.352625],[430,0.0,0.359878],[440,0.0,0.367127],[450,0,0.374361],[460,0.0,0.381609],[470,0.0,0.388843],[480,0.0,0.396073],[490,0.0,0.403298],[500,0,0.410507],[550,0.0,0.446558],[600,0,0.482489],[650,0.0,0.531796],[700,0,0.567556],[750,0.0,0.60327],[800,0,0.638884],[850,0.0,0.674466],[900,0,0.709953],[950,0.0,0.74542],[1000,0,0.794234]],"300":[[10,0,0.012969],[15,0,0.014326],[20,0,0.015667],[25,0,0.016995],[30,0,0.018315],[35,0,0.019627],[40,0,0.020933],[45,0,0.02679],[50,0,0.028085],[60,0.0,0.030665],[62,0,0.031178],[62.1,0.0,0.031204],[70,0.0,0.033229],[75,0,0.034506],[80,0.0,0.035782],[85,0,0.037053],[90,0.0,0.04288],[100,0,0.045412],[110,0.0,0.047938],[120,0.0,0.050456],[125,0,0.05171],[130,0.0,0.052966],[140,0.0,0.060027],[150,0,0.062525],[160,0.0,0.06502],[170,0.0,0.067509],[175,0,0.06875],[180,0.0,0.07455],[190,0.0,0.07703],[200,0,0.079503],[210,0.0,0.081978],[220,0.0,0.089002],[225,0,0.090233],[230,0.0,0.091467],[240,0.0,0.093929],[250,0,0.096385],[260,0.0,0.098843],[270,0.0,0.105852],[275,0,0.107074],[280,0.0,0.108302],[290,0.0,0.110749],[300,0,0.11319],[310,0.0,0.120192],[320,0.0,0.122631],[330,0.0,0.125069],[340,0.0,0.127504],[350,0,0.129934],[360,0.0,0.136924],[370,0.0,0.139353],[380,0.0,0.14178],[390,0.0,0.144205],[400,0,0.15118],[410,0.0,0.153605],[420,0.0,0.156025],[430,0.0,0.158443],[440,0.0,0.165415],[450,0,0.167825],[460,0.0,0.170242],[470,0.0,0.172654],[480,0.0,0.175063],[490,0.0,0.182028],[500,0,0.18443],[550,0.0,0.201004],[600,0,0.217535],[650,0.0,0.234049],[700,0,0.250523],[750,0.0,0.271542],[800,0,0.287967],[850,0.0,0.304386],[900,0,0.320769],[950,0.0,0.33715],[1000,0,0.353495]],"1200":[[10,0,0.004684],[15,0,0.005228],[20,0,0.005767],[25,0,0.007413],[30,0,0.008051],[35,0,0.008577],[40,0,0.009101],[45,0,0.009623],[50,0,0.011091],[60,0.0,0.012399],[62,0,0.012605],[62.1,0.0,0.012615],[70,0.0,0.013428],[75,0,0.014704],[80,0.0,0.015421],[85,0,0.016137],[90,0.0,0.016692],[100,0,0.018276],[110,0.0,0.019942],[120,0.0,0.020951],[125,0,0.022676],[130,0.0,0.023179],[140,0.0,0.024184],[150,0,0.026406],[160,0.0,0.027407],[170,0.0,0.028405],[175,0,0.030058],[180,0.0,0.030622],[190,0.0,0.031616],[200,0,0.033542],[210,0.0,0.034821],[220,0.0,0.03581],[225,0,0.037525],[230,0.0,0.03802],[240,0.0,0.039006],[250,0,0.041212],[260,0.0,0.042197],[270,0.0,0.044401],[275,0,0.044892],[280,0.0,0.045383],[290,0.0,0.046364],[300,0,0.048564],[310,0.0,0.049544],[320,0.0,0.051743],[330,0.0,0.05272],[340,0.0,0.053696],[350,0,0.055891],[360,0.0,0.056866],[370,0.0,0.05906],[380,0.0,0.060033],[390,0.0,0.061005],[400,0,0.063196],[410,0.0,0.064167],[420,0.0,0.066358],[430,0.0,0.067327],[440,0.0,0.068295],[450,0,0.070482],[460,0.0,0.07145],[470,0.0,0.073637],[480,0.0,0.074603],[490,0.0,0.075568],[500,0,0.077752],[550,0.0,0.085009],[600,0,0.09225],[650,0.0,0.099481],[700,0,0.106699],[750,0.0,0.11391],[800,0,0.121108],[850,0.0,0.128301],[900,0,0.135481],[950,0.0,0.142658],[1000,0,0.149824]],"6000":[[10,0,0.001791],[15,0,0.002139],[20,0,0.002384],[25,0,0.002626],[30,0,0.002866],[35,0,0.003105],[40,0,0.003617],[45,0,0.003909],[50,0,0.004144],[60,0.0,0.004614],[62,0,0.004707],[62.1,0.0,0.004712],[70,0.0,0.00508],[75,0,0.005642],[80,0.0,0.005874],[85,0,0.006105],[90,0.0,0.006336],[100,0,0.006797],[110,0.0,0.007256],[120,0.0,0.008043],[125,0,0.008271],[130,0.0,0.0085],[140,0.0,0.008955],[150,0,0.009738],[160,0.0,0.010192],[170,0.0,0.010644],[175,0,0.010869],[180,0.0,0.011095],[190,0.0,0.011875],[200,0,0.012325],[210,0.0,0.012774],[220,0.0,0.013223],[225,0,0.013776],[230,0.0,0.014],[240,0.0,0.014447],[250,0,0.014893],[260,0.0,0.015669],[270,0.0,0.016114],[275,0,0.016336],[280,0.0,0.016559],[290,0.0,0.017004],[300,0,0.017776],[310,0.0,0.01822],[320,0.0,0.018663],[330,0.0,0.019106],[340,0.0,0.019877],[350,0,0.020319],[360,0.0,0.02076],[370,0.0,0.021201],[380,0.0,0.021971],[390,0.0,0.022411],[400,0,0.022851],[410,0.0,0.02362],[420,0.0,0.024059],[430,0.0,0.024498],[440,0.0,0.024937],[450,0,0.025704],[460,0.0,0.026142],[470,0.0,0.02658],[480,0.0,0.027017],[490,0.0,0.027784],[500,0,0.02822],[550,0.0,0.03073],[600,0,0.033561],[650,0.0,0.03606],[700,0,0.038551],[750,0.0,0.041369],[800,0,0.043852],[850,0.0,0.046332],[900,0,0.049136],[950,0.0,0.051609],[1000,0,0.054076]]},"truck":{"100":[[10,0.029995,0.014173],[20,0.029995,0.015886],[25.0,0.029995,0.016742],[30,0.029995,0.017598],[40,0.029995,0.020436],[50.0,0.029995,0.022148],[60,0.029995,0.023861],[62.0,0.029995,0.024203],[62.1,0.029995,0.02422],[70,0.029995,0.025573],[80,0.029995,0.027286],[90,0.029995,0.028998],[100.0,0.029995,0.030711],[110,0.029995,0.032423],[120,0.029995,0.034136],[130,0.029995,0.036973],[140,0.029995,0.038686],[150,0.029995,0.040398],[160,0.029995,0.042111],[170,0.029995,0.043823],[180,0.029995,0.045536],[190,0.029995,0.047248],[200.0,0.029995,0.048961],[210,0.029995,0.050673],[220,0.029995,0.053511],[230,0.029995,0.055223],[240,0.029995,0.056936],[250,0.029995,0.058648],[260,0.029995,0.060361],[270,0.029995,0.062073],[280,0.029995,0.063786],[290,0.029995,0.065498],[300.0,0.029995,0.067211],[310,0.029995,0.070048],[320,0.029995,0.07176],[330,0.029995,0.073473],[340,0.029995,0.075185],[350,0.029995,0.076898],[360,0.029995,0.07861],[370,0.029995,0.080323],[380,0.029995,0.082035],[390,0.029995,0.083748],[400,0.029995,0.086585],[410,0.029995,0.088298],[420,0.029995,0.09001],[430,0.029995,0.091723],[440,0.029995,0.093435],[450,0.029995,0.095148],[460,0.029995,0.09686],[470,0.029995,0.098573],[480,0.029995,0.100285],[490,0.029995,0.103123],[500.0,0.029995,0.104835],[550,0.029995,0.113398],[600,0.029995,0.123085],[650,0.029995,0.131648],[700,0.029995,0.141335],[750,0.029995,0.149897],[800,0.029995,0.159585],[850,0.029995,0.169272],[900,0.029995,0.177835],[950,0.029995,0.187522],[1000,0.029995,0.196085]],"300":[[10,0.012893,0.013163],[20,0.012893,0.014743],[25.0,0.012893,0.015533],[30,0.012893,0.016323],[40,0.012893,0.018278],[50.0,0.012893,0.019858],[60,0.012893,0.021439],[62.0,0.012893,0.021755],[62.1,0.012893,0.021771],[70,0.012893,0.023394],[80,0.012893,0.024974],[90,0.012893,0.026554],[100.0,0.012893,0.02851],[110,0.012893,0.03009],[120,0.012893,0.03167],[130,0.012893,0.033625],[140,0.012893,0.035206],[150,0.012893,0.036786],[160,0.012893,0.038741],[170,0.012893,0.040321],[180,0.012893,0.041902],[190,0.012893,0.043857],[200.0,0.012893,0.045437],[210,0.012893,0.047017],[220,0.012893,0.048973],[230,0.012893,0.050553],[240,0.012893,0.052133],[250,0.012893,0.054088],[260,0.012893,0.055668],[270,0.012893,0.057249],[280,0.012893,0.059204],[290,0.012893,0.060784],[300.0,0.012893,0.062364],[310,0.012893,0.06432],[320,0.012893,0.0659],[330,0.012893,0.06748],[340,0.012893,0.069435],[350,0.012893,0.071016],[360,0.012893,0.072596],[370,0.012893,0.074551],[380,0.012893,0.076131],[390,0.012893,0.077712],[400,0.012893,0.079667],[410,0.012893,0.081247],[420,0.012893,0.082827],[430,0.012893,0.084782],[440,0.012893,0.086363],[450,0.012893,0.087943],[460,0.012893,0.089898],[470,0.012893,0.091478],[480,0.012893,0.093059],[490,0.012893,0.095014],[500.0,0.012893,0.096594],[550,0.012893,0.105245],[600,0.012893,0.113521],[650,0.012893,0.122173],[700,0.012893,0.130824],[750,0.012893,0.1391],[800,0.012893,0.147751],[850,0.012893,0.156402],[900,0.012893,0.165054],[950,0.012893,0.17333],[1000,0.012893,0.181981]],"1200":[[10,0.005214,0.012475],[20,0.005214,0.014096],[25.0,0.005214,0.014953],[30,0.005214,0.01581],[40,0.005214,0.01743],[50.0,0.005214,0.019051],[60,0.005214,0.020765],[62.0,0.005214,0.021071],[62.1,0.005214,0.021086],[70,0.005214,0.022386],[80,0.005214,0.024006],[90,0.005214,0.02572],[100.0,0.005214,0.027341],[110,0.005214,0.028961],[120,0.005214,0.030676],[130,0.005214,0.032296],[140,0.005214,0.033916],[150,0.005214,0.035631],[160,0.005214,0.037251],[170,0.005214,0.038872],[180,0.005214,0.040586],[190,0.005214,0.042206],[200.0,0.005214,0.043827],[210,0.005214,0.045541],[220,0.005214,0.047162],[230,0.005214,0.048782],[240,0.005214,0.050496],[250,0.005214,0.052117],[260,0.005214,0.053831],[270,0.005214,0.055451],[280,0.005214,0.057072],[290,0.005214,0.058786],[300.0,0.005214,0.060407],[310,0.005214,0.062027],[320,0.005214,0.063741],[330,0.005214,0.065362],[340,0.005214,0.066982],[350,0.005214,0.068696],[360,0.005214,0.070317],[370,0.005214,0.071937],[380,0.005214,0.073652],[390,0.005214,0.075272],[400,0.005214,0.076893],[410,0.005214,0.078607],[420,0.005214,0.080227],[430,0.005214,0.081848],[440,0.005214,0.083562],[450,0.005214,0.085182],[460,0.005214,0.086803],[470,0.005214,0.088517],[480,0.005214,0.090138],[490,0.005214,0.091758],[500.0,0.005214,0.093472],[550,0.005214,0.101762],[600,0.005214,0.109958],[650,0.005214,0.118248],[700,0.005214,0.126538],[750,0.005214,0.134734],[800,0.005214,0.143024],[850,0.005214,0.151314],[900,0.005214,0.159604],[950,0.005214,0.1678],[1000,0.005214,0.17609]],"6000":[[10,0.002553,0.012311],[20,0.002553,0.013954],[25.0,0.002553,0.014767],[30,0.002553,0.015598],[40,0.002553,0.017242],[50.0,0.002553,0.018867],[60,0.002553,0.020511],[62.0,0.002553,0.020832],[62.1,0.002553,0.020847],[70,0.002553,0.022154],[80,0.002553,0.023779],[90,0.002553,0.025423],[100.0,0.002553,0.027067],[110,0.002553,0.02871],[120,0.002553,0.030335],[130,0.002553,0.031979],[140,0.002553,0.033623],[150,0.002553,0.035266],[160,0.002553,0.036891],[170,0.002553,0.038535],[180,0.002553,0.040179],[190,0.002553,0.041804],[200.0,0.002553,0.043447],[210,0.002553,0.045091],[220,0.002553,0.046735],[230,0.002553,0.04836],[240,0.002553,0.050004],[250,0.002553,0.051647],[260,0.002553,0.053291],[270,0.002553,0.054916],[280,0.002553,0.05656],[290,0.002553,0.058203],[300.0,0.002553,0.059828],[310,0.002553,0.061472],[320,0.002553,0.063116],[330,0.002553,0.064759],[340,0.002553,0.066384],[350,0.002553,0.068028],[360,0.002553,0.069672],[370,0.002553,0.071297],[380,0.002553,0.07294],[390,0.002553,0.074584],[400,0.002553,0.076228],[410,0.002553,0.077853],[420,0.002553,0.079496],[430,0.002553,0.08114],[440,0.002553,0.082784],[450,0.002553,0.084409],[460,0.002553,0.086053],[470,0.002553,0.087696],[480,0.002553,0.089321],[490,0.002553,0.090965],[500.0,0.002553,0.092609],[550,0.002553,0.100808],[600,0.002553,0.108989],[650,0.002553,0.117189],[700,0.002553,0.12537],[750,0.002553,0.13357],[800,0.002553,0.14177],[850,0.002553,0.149951],[900,0.002553,0.158151],[950,0.002553,0.16635],[1000,0.002553,0.174531]]}},"ammonia":{"pipe":{"100":[[10,0,0.032994],[15,0,0.037064],[20,0,0.041086],[25,0,0.045073],[30,0,0.049032],[35,0,0.052969],[40,0,0.056887],[45,0,0.060788],[50,0,0.064675],[60,0.0,0.072413],[62,0,0.073953],[62.1,0.0,0.074032],[70,0.0,0.080107],[75,0,0.083938],[80,0.0,0.087765],[85,0,0.091579],[90,0.0,0.095391],[100,0,0.102988],[110,0.0,0.110566],[120,0.0,0.118119],[125,0,0.121884],[130,0.0,0.125651],[140,0.0,0.133166],[150,0,0.14066],[160,0.0,0.148145],[170,0.0,0.155612],[175,0,0.159336],[180,0.0,0.163065],[190,0.0,0.170506],[200,0,0.177929],[210,0.0,0.18535],[220,0.0,0.192756],[225,0,0.19645],[230,0.0,0.200151],[240,0.0,0.207537],[250,0,0.214907],[260,0.0,0.222279],[270,0.0,0.229637],[275,0,0.233307],[280,0.0,0.236987],[290,0.0,0.244329],[300,0,0.251657],[310,0.0,0.258989],[320,0.0,0.279783],[330,0.0,0.287096],[340,0.0,0.294402],[350,0,0.301693],[360,0.0,0.308994],[370,0.0,0.31628],[380,0.0,0.323561],[390,0.0,0.330836],[400,0,0.338097],[410,0.0,0.34537],[420,0.0,0.352628],[430,0.0,0.359882],[440,0.0,0.36713],[450,0,0.374365],[460,0.0,0.381613],[470,0.0,0.388847],[480,0.0,0.396076],[490,0.0,0.403301],[500,0,0.410511],[550,0.0,0.446562],[600,0,0.482493],[650,0.0,0.531835],[700,0,0.567596],[750,0.0,0.603309],[800,0,0.638924],[850,0.0,0.674506],[900,0,0.709993],[950,0.0,0.758935],[1000,0,0.79431]],"300":[[10,0,0.012939],[15,0,0.014296],[20,0,0.015636],[25,0,0.016965],[30,0,0.018285],[35,0,0.019597],[40,0,0.025493],[45,0,0.026793],[50,0,0.028089],[60,0.0,0.030669],[62,0,0.031182],[62.1,0.0,0.031208],[70,0.0,0.033233],[75,0,0.03451],[80,0.0,0.040376],[85,0,0.041647],[90,0.0,0.042918],[100,0,0.04545],[110,0.0,0.047976],[120,0.0,0.055084],[125,0,0.056338],[130,0.0,0.057594],[140,0.0,0.060099],[150,0,0.062597],[160,0.0,0.069682],[170,0.0,0.072171],[175,0,0.073412],[180,0.0,0.074656],[190,0.0,0.077136],[200,0,0.0842],[210,0.0,0.086674],[220,0.0,0.089142],[225,0,0.090373],[230,0.0,0.091607],[240,0.0,0.098659],[250,0,0.101115],[260,0.0,0.103573],[270,0.0,0.106026],[275,0,0.111839],[280,0.0,0.113066],[290,0.0,0.115513],[300,0,0.117955],[310,0.0,0.1204],[320,0.0,0.12743],[330,0.0,0.129867],[340,0.0,0.132303],[350,0,0.134732],[360,0.0,0.141757],[370,0.0,0.144186],[380,0.0,0.146613],[390,0.0,0.149038],[400,0,0.156047],[410,0.0,0.158472],[420,0.0,0.160892],[430,0.0,0.1679],[440,0.0,0.170316],[450,0,0.172726],[460,0.0,0.175143],[470,0.0,0.182145],[480,0.0,0.184554],[490,0.0,0.186963],[500,0,0.189365],[550,0.0,0.210563],[600,0,0.227129],[650,0.0,0.243677],[700,0,0.260185],[750,0.0,0.281272],[800,0,0.297732],[850,0.0,0.314185],[900,0,0.335193],[950,0.0,0.351608],[1000,0,0.367987]],"1200":[[10,0,0.004656],[15,0,0.005201],[20,0,0.005739],[25,0,0.007385],[30,0,0.008056],[35,0,0.008583],[40,0,0.009107],[45,0,0.010334],[50,0,0.011063],[60,0.0,0.012437],[62,0,0.012643],[62.1,0.0,0.012653],[70,0.0,0.013958],[75,0,0.014676],[80,0.0,0.015394],[85,0,0.016109],[90,0.0,0.016824],[100,0,0.019032],[110,0.0,0.020922],[120,0.0,0.022309],[125,0,0.022812],[130,0.0,0.02375],[140,0.0,0.025159],[150,0,0.026563],[160,0.0,0.027966],[170,0.0,0.029365],[175,0,0.030063],[180,0.0,0.030762],[190,0.0,0.03341],[200,0,0.0348],[210,0.0,0.036191],[220,0.0,0.037578],[225,0,0.03827],[230,0.0,0.038964],[240,0.0,0.040347],[250,0,0.041727],[260,0.0,0.043109],[270,0.0,0.044487],[275,0,0.046428],[280,0.0,0.047117],[290,0.0,0.048493],[300,0,0.049865],[310,0.0,0.051238],[320,0.0,0.052609],[330,0.0,0.053979],[340,0.0,0.055347],[350,0,0.056712],[360,0.0,0.058079],[370,0.0,0.060698],[380,0.0,0.062061],[390,0.0,0.063423],[400,0,0.064782],[410,0.0,0.066144],[420,0.0,0.067503],[430,0.0,0.068862],[440,0.0,0.070219],[450,0,0.071572],[460,0.0,0.074184],[470,0.0,0.075538],[480,0.0,0.076892],[490,0.0,0.078244],[500,0,0.079593],[550,0.0,0.087596],[600,0,0.094321],[650,0.0,0.102289],[700,0,0.10898],[750,0.0,0.116919],[800,0,0.123582],[850,0.0,0.131495],[900,0,0.138134],[950,0.0,0.146024],[1000,0,0.153895]],"6000":[[10,0,0.001766],[15,0,0.002114],[20,0,0.002359],[25,0,0.002601],[30,0,0.002841],[35,0,0.00343],[40,0,0.003679],[45,0,0.003916],[50,0,0.004152],[60,0.0,0.004621],[62,0,0.004714],[62.1,0.0,0.004719],[70,0.0,0.005449],[75,0,0.005681],[80,0.0,0.005913],[85,0,0.006144],[90,0.0,0.006376],[100,0,0.007197],[110,0.0,0.007657],[120,0.0,0.008114],[125,0,0.008704],[130,0.0,0.008932],[140,0.0,0.009387],[150,0,0.009841],[160,0.0,0.010656],[170,0.0,0.011109],[175,0,0.011334],[180,0.0,0.01156],[190,0.0,0.012372],[200,0,0.012821],[210,0.0,0.013271],[220,0.0,0.014081],[225,0,0.014304],[230,0.0,0.014529],[240,0.0,0.014976],[250,0,0.015783],[260,0.0,0.01623],[270,0.0,0.016675],[275,0,0.016897],[280,0.0,0.01712],[290,0.0,0.017926],[300,0,0.018369],[310,0.0,0.018813],[320,0.0,0.019617],[330,0.0,0.02006],[340,0.0,0.020502],[350,0,0.021305],[360,0.0,0.021747],[370,0.0,0.022188],[380,0.0,0.02299],[390,0.0,0.02343],[400,0,0.023869],[410,0.0,0.02467],[420,0.0,0.02511],[430,0.0,0.025549],[440,0.0,0.026348],[450,0,0.026786],[460,0.0,0.027225],[470,0.0,0.028024],[480,0.0,0.028461],[490,0.0,0.028898],[500,0,0.029695],[550,0.0,0.032238],[600,0,0.035133],[650,0.0,0.037664],[700,0,0.040549],[750,0.0,0.043431],[800,0,0.045945],[850,0.0,0.048819],[900,0,0.051326],[950,0.0,0.054192],[1000,0,0.057053]]},"truck":{"100":[[10,0.030006,0.016062],[20,0.030006,0.019174],[25.0,0.030006,0.020168],[30,0.030006,0.021161],[40,0.030006,0.023149],[50.0,0.030006,0.025136],[60,0.030006,0.027123],[62.0,0.030006,0.02752],[62.1,0.030006,0.02754],[70,0.030006,0.02911],[80,0.030006,0.031097],[90,0.030006,0.03421],[100.0,0.030006,0.036197],[110,0.030006,0.038184],[120,0.030006,0.040171],[130,0.030006,0.042159],[140,0.030006,0.044146],[150,0.030006,0.046133],[160,0.030006,0.04812],[170,0.030006,0.051233],[180,0.030006,0.05322],[190,0.030006,0.055207],[200.0,0.030006,0.057194],[210,0.030006,0.059181],[220,0.030006,0.061169],[230,0.030006,0.063156],[240,0.030006,0.065143],[250,0.030006,0.068255],[260,0.030006,0.070243],[270,0.030006,0.07223],[280,0.030006,0.074217],[290,0.030006,0.076204],[300.0,0.030006,0.078191],[310,0.030006,0.080179],[320,0.030006,0.083291],[330,0.030006,0.085278],[340,0.030006,0.087265],[350,0.030006,0.089253],[360,0.030006,0.09124],[370,0.030006,0.093227],[380,0.030006,0.095214],[390,0.030006,0.097202],[400,0.030006,0.100314],[410,0.030006,0.102301],[420,0.030006,0.104288],[430,0.030006,0.106275],[440,0.030006,0.108263],[450,0.030006,0.11025],[460,0.030006,0.112237],[470,0.030006,0.114224],[480,0.030006,0.117337],[490,0.030006,0.119324],[500.0,0.030006,0.121311],[550,0.030006,0.131247],[600,0.030006,0.142308],[650,0.030006,0.15337],[700,0.030006,0.163306],[750,0.030006,0.174367],[800,0.030006,0.185428],[850,0.030006,0.195364],[900,0.030006,0.206425],[950,0.030006,0.217486],[1000,0.030006,0.227423]],"300":[[10,0.0129,0.014887],[20,0.0129,0.017093],[25.0,0.0129,0.018008],[30,0.0129,0.018924],[40,0.0129,0.02113],[50.0,0.0129,0.022961],[60,0.0129,0.024792],[62.0,0.0129,0.025158],[62.1,0.0129,0.025176],[70,0.0129,0.026998],[80,0.0129,0.028829],[90,0.0129,0.031035],[100.0,0.0129,0.032866],[110,0.0129,0.034697],[120,0.0129,0.036903],[130,0.0129,0.038734],[140,0.0129,0.040565],[150,0.0129,0.042772],[160,0.0129,0.044603],[170,0.0129,0.046809],[180,0.0129,0.04864],[190,0.0129,0.050471],[200.0,0.0129,0.052677],[210,0.0129,0.054508],[220,0.0129,0.056714],[230,0.0129,0.058545],[240,0.0129,0.060376],[250,0.0129,0.062582],[260,0.0129,0.064413],[270,0.0129,0.066619],[280,0.0129,0.06845],[290,0.0129,0.070282],[300.0,0.0129,0.072488],[310,0.0129,0.074319],[320,0.0129,0.076525],[330,0.0129,0.078356],[340,0.0129,0.080187],[350,0.0129,0.082393],[360,0.0129,0.084224],[370,0.0129,0.086055],[380,0.0129,0.088261],[390,0.0129,0.090092],[400,0.0129,0.092298],[410,0.0129,0.094129],[420,0.0129,0.09596],[430,0.0129,0.098166],[440,0.0129,0.099998],[450,0.0129,0.102204],[460,0.0129,0.104035],[470,0.0129,0.105866],[480,0.0129,0.108072],[490,0.0129,0.109903],[500.0,0.0129,0.112109],[550,0.0129,0.121639],[600,0.0129,0.131545],[650,0.0129,0.14145],[700,0.0129,0.151355],[750,0.0129,0.161261],[800,0.0129,0.171166],[850,0.0129,0.181071],[900,0.0129,0.190977],[950,0.0129,0.200882],[1000,0.0129,0.210787]],"1200":[[10,0.005255,0.014435],[20,0.005255,0.016394],[25.0,0.005255,0.017279],[30,0.005255,0.018259],[40,0.005255,0.020217],[50.0,0.005255,0.022082],[60,0.005255,0.02404],[62.0,0.005255,0.024395],[62.1,0.005255,0.024412],[70,0.005255,0.025905],[80,0.005255,0.027864],[90,0.005255,0.029822],[100.0,0.005255,0.031687],[110,0.005255,0.033645],[120,0.005255,0.03551],[130,0.005255,0.037469],[140,0.005255,0.039333],[150,0.005255,0.041292],[160,0.005255,0.04325],[170,0.005255,0.045115],[180,0.005255,0.047074],[190,0.005255,0.048938],[200.0,0.005255,0.050897],[210,0.005255,0.052762],[220,0.005255,0.05472],[230,0.005255,0.056585],[240,0.005255,0.058543],[250,0.005255,0.060502],[260,0.005255,0.062367],[270,0.005255,0.064325],[280,0.005255,0.06619],[290,0.005255,0.068148],[300.0,0.005255,0.070013],[310,0.005255,0.071972],[320,0.005255,0.07393],[330,0.005255,0.075795],[340,0.005255,0.077753],[350,0.005255,0.079618],[360,0.005255,0.081576],[370,0.005255,0.083441],[380,0.005255,0.0854],[390,0.005255,0.087264],[400,0.005255,0.089223],[410,0.005255,0.091181],[420,0.005255,0.093046],[430,0.005255,0.095005],[440,0.005255,0.096869],[450,0.005255,0.098828],[460,0.005255,0.100693],[470,0.005255,0.102651],[480,0.005255,0.10461],[490,0.005255,0.106474],[500.0,0.005255,0.108433],[550,0.005255,0.117944],[600,0.005255,0.127549],[650,0.005255,0.137154],[700,0.005255,0.146759],[750,0.005255,0.156364],[800,0.005255,0.165875],[850,0.005255,0.17548],[900,0.005255,0.185085],[950,0.005255,0.19469],[1000,0.005255,0.204295]],"6000":[[10,0.002616,0.014296],[20,0.002616,0.016183],[25.0,0.002616,0.017135],[30,0.002616,0.018088],[40,0.002616,0.019993],[50.0,0.002616,0.021898],[60,0.002616,0.023803],[62.0,0.002616,0.024172],[62.1,0.002616,0.02419],[70,0.002616,0.025689],[80,0.002616,0.027594],[90,0.002616,0.029499],[100.0,0.002616,0.031404],[110,0.002616,0.033309],[120,0.002616,0.035214],[130,0.002616,0.0371],[140,0.002616,0.039005],[150,0.002616,0.04091],[160,0.002616,0.042815],[170,0.002616,0.04472],[180,0.002616,0.046606],[190,0.002616,0.048511],[200.0,0.002616,0.050416],[210,0.002616,0.052321],[220,0.002616,0.054226],[230,0.002616,0.056112],[240,0.002616,0.058017],[250,0.002616,0.059922],[260,0.002616,0.061827],[270,0.002616,0.063732],[280,0.002616,0.065618],[290,0.002616,0.067523],[300.0,0.002616,0.069428],[310,0.002616,0.071333],[320,0.002616,0.073238],[330,0.002616,0.075124],[340,0.002616,0.077029],[350,0.002616,0.078934],[360,0.002616,0.080839],[370,0.002616,0.082744],[380,0.002616,0.08463],[390,0.002616,0.086535],[400,0.002616,0.08844],[410,0.002616,0.090345],[420,0.002616,0.09225],[430,0.002616,0.094155],[440,0.002616,0.096042],[450,0.002616,0.097946],[460,0.002616,0.099851],[470,0.002616,0.101756],[480,0.002616,0.103661],[490,0.002616,0.105548],[500.0,0.002616,0.107453],[550,0.002616,0.116959],[600,0.002616,0.126465],[650,0.002616,0.135971],[700,0.002616,0.145477],[750,0.002616,0.154983],[800,0.002616,0.164489],[850,0.002616,0.173995],[900,0.002616,0.183502],[950,0.002616,0.193008],[1000,0.002616,0.202514]]}}}};
  function partsAt(pts, mi) {
    let i = 1;
    while (i < pts.length - 1 && mi > pts[i][0]) i++;
    const a = pts[i - 1], b = pts[i], w = (mi - a[0]) / (b[0] - a[0]);
    return a.slice(1).map((v, k) => Math.max(0, v + w * (b[k + 1] - v)));
  }
  function hcsamAt(f, mode, mkt, mi) {
    const pts = HCSAM[f][mode][mkt] || HCSAM[f][mode]["1200"];
    let i = 1;
    while (i < pts.length - 1 && mi > pts[i][0]) i++;
    const a = pts[i - 1], b = pts[i], w = (mi - a[0]) / (b[0] - a[0]);
    const pp = DELIV_PARTS.hc[f][mode][mkt] || DELIV_PARTS.hc[f][mode]["1200"], q = partsAt(pp, mi);
    return { usd: Math.max(0, a[1] + w * (b[1] - a[1])), g: Math.max(0, a[2] + w * (b[2] - a[2])), terminal: q[0], transport: q[1] };
  }
  function hdsamAt(mode, mkt, mi) {
    const pts = HDSAM[mode][mkt] || HDSAM[mode].base;
    let i = 1;
    while (i < pts.length - 1 && mi > pts[i][0]) i++;
    const a = pts[i - 1], b = pts[i], w = (mi - a[0]) / (b[0] - a[0]);
    const pp = DELIV_PARTS.hd[mode][mkt] || DELIV_PARTS.hd[mode].base, q = partsAt(pp, mi);
    return { usd: Math.max(0, a[1] + w * (b[1] - a[1])), g: Math.max(0, a[2] + w * (b[2] - a[2])), terminal: q[0], liquefaction: q[1], transport: q[2] };
  }

  /* ---------------- economic parameters ---------------- */
  // shown value -> model value: pct = percent; the paper value is read from the data (meta.econ) at start-up
  const ECON = [
    { k: "disc", label: "Discount rate", unit: "%/yr", pct: true, step: 0.5, meta: (m) => m.discount_rate },
    { k: "taxExcise", label: "Federal excise tax on purchase (Class 8)", unit: "%", pct: true, step: 1, meta: (m) => m.econ.tax_excise },
    { k: "taxSales", label: "Sales tax on purchase", unit: "%", pct: true, step: 1, meta: (m) => m.econ.tax_sales },
    { k: "markup", label: "Powertrain markup (manufacturer + dealer)", unit: "%", pct: true, add1: true, step: 5, meta: (m) => m.econ.markup },
    { k: "rvGamma", label: "Resale value decline", unit: "%/yr (exponential)", pct: true, step: 1, meta: (m) => m.econ.rv_gamma },
    { k: "ins", label: "Liability insurance", unit: "$/mi", step: 0.01, meta: (m) => m.econ.ins_usd_per_mi },
    { k: "insRv", label: "Insurance on the truck's value", unit: "$/month per $1,000", step: 0.1, meta: (m) => m.econ.ins_usd_per_1000_month,
      tip: "Collision and comprehensive insurance, paid on the value of the truck in each year (purchase price with tax, less the yearly decline in value). Study: $2.50 a month per $1,000 of value." },
    { k: "reg", label: "Registration", unit: "$/yr", step: 50, meta: (m) => m.econ.reg_usd_per_yr },
    { k: "toll", label: "Tolls", unit: "$/mi", step: 0.01, meta: (m) => m.econ.toll_usd_per_mi },
    { k: "perm", label: "Permits", unit: "$/mi", step: 0.01, meta: (m) => m.econ.permit_usd_per_mi },
    { k: "mrMult", label: "Maintenance and repair, × study value", unit: "×", step: 0.05, meta: () => 1 },
    { k: "own", label: "Ownership length", unit: "years, 5 to 15", step: 1, int: true, min: 5, max: 15, meta: (m) => m.ownership_years,
      tip: "Years the truck is kept before it is sold. Shorter ownership spreads the purchase price over less freight but returns more at resale. Energy prices, maintenance, part replacements, resale value and freight are recalculated year by year. Emissions and annual mileage stay on the study's ten-year basis." },
  ];
  // ownership length in years: the user's (re-run by js/ops.js), or the study's ten
  const OWN = ECON[ECON.length - 1];
  function ownYears() {
    const v = Math.round(Number((S.econ || {}).own));
    return opsReady() && v >= OWN.min && v <= OWN.max ? v : DS.meta.ownership_years || 10;
  }
  // the user's discount rate and resale decline: re-run by js/ops.js
  const userDisc = () => (S.econ && S.econ.disc != null && opsReady() ? S.econ.disc / 100 : DS.meta.discount_rate != null ? DS.meta.discount_rate : 0.05);
  const ownChanged = () => ownYears() !== (DS.meta.ownership_years || 10);
  const toShown = (d, v) => (d.pct ? 100 * (d.add1 ? v - 1 : v) : v);
  const toModel = (d, v) => (d.pct ? v / 100 + (d.add1 ? 1 : 0) : v);
  // annual-average cost indexes: CEPCI (Chemical Engineering Plant Cost Index) and CPI-U (U.S. BLS, 1982-84 = 100)
  const INDEX = {
    cepci: { label: "CEPCI", v: { 2015: 556.8, 2016: 541.7, 2017: 567.5, 2018: 603.1, 2019: 607.5, 2020: 596.2, 2021: 708.0, 2022: 816.0, 2023: 797.9, 2024: 800.0 } },
    cpi: { label: "CPI-U", v: { 2015: 237.017, 2016: 240.007, 2017: 245.12, 2018: 251.107, 2019: 255.657, 2020: 258.811, 2021: 270.97, 2022: 292.655, 2023: 304.702, 2024: 313.689 } },
  };
  function indexRatio() {
    const I = S.idx;
    if (I.type === "none") return 1;
    const a = Number(I.a), b = Number(I.b);
    return a > 0 && b > 0 ? b / a : 1;
  }
  // The dollar year of the results. Entered amounts are in the dollars of the study (the "from" year, 2024), like the
  // study's own, and the index converts all of them; the carbon price is in the dollars of the results.
  const dollarYear = () => (S.idx.type === "none" ? 0 : Number(S.idx.to)) || DS.meta.dollar_year || 2024;
  const usd = () => (dollarYear() === (DS.meta.dollar_year || 2024) ? "USD" : dollarYear() + " USD");
  // recalculated by js/ops.js, not by a factor: the resale value of replaced parts depends on them
  const OPS_ECON = new Set(["disc", "rvGamma", "taxExcise", "taxSales", "markup"]);
  function econParams() {
    const e = {};
    for (const d of ECON) if (d.k !== "own" && !(opsReady() && OPS_ECON.has(d.k)) && S.econ[d.k] != null) e[d.k] = toModel(d, S.econ[d.k]);
    const ir = indexRatio();
    if (ir !== 1) e.index = ir;
    return Object.keys(e).length ? e : null;
  }
  // grid regions (DOE Needs Study regions in GREET 2025; NREL Standard Scenarios 2024 Mid-case): per-indicator ratios
  // to the U.S. mix, ownership-period averages (build_lca.py, same as the SI grid-region table)
  const regionOf = () => (S.gridMode.startsWith("reg:") ? S.gridMode.slice(4) : null);
  // U.S. grid outlooks of EIA AEO 2026 via R&D GREET 2026 (data/elec_mix.json "aeo", build_grid_aeo.py): model-year
  // g CO2e/kWh that replace the study's AEO 2025 Reference grid (GHG only)
  const aeoOf = () => (S.gridMode.startsWith("aeo:") && ELX && ELX.aeo ? ELX.aeo.cases.find((c) => c.id === S.gridMode.slice(4)) || null : null);
  const lcaYear = (y) => {
    const keys = LCA && LCA.regions ? Object.keys(LCA.regions).map(Number).sort((a, b) => a - b) : [2030, 2035, 2040];
    return String(keys.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a), keys[0]));
  };
  /* ---------------- electricity mix ----------------
     Two choices: the electricity that charges trucks and runs hydrogen stations (S.gridMode, as before, plus "mix"), and
     the electricity that makes green hydrogen, green ammonia, e-methanol and e-diesel (S.elMix.fuMode; the study uses
     zero-emission power). data/elec_mix.json (build_elec_mix.py) has GREET's emissions by source and the kWh of
     electricity per kWh of each fuel. Emissions only: no price depends on it. */
  let ELX = null;
  const EL_SRC = [["grid", "Grid mix"], ["ws", "Wind"], ["hydro", "Hydropower"], ["nuc", "Nuclear"], ["ng", "Natural gas"], ["coal", "Coal"]];
  const FU_MODES = ["renew", "same", "mix"];
  // S.elMix as clean values (links are not trusted)
  function elx() {
    const M = S.elMix || {}, pc = (m) => Object.fromEntries(EL_SRC.map(([k]) => { const v = Number((m || {})[k]); return [k, Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0]; }));
    return { ch: pc(M.ch), fu: pc(M.fu), fuMode: FU_MODES.includes(M.fuMode) && ELX ? M.fuMode : "renew", reg: LCA && LCA.meta.regions.includes(M.reg) ? M.reg : "" };
  }
  const mixShares = (m) => { const t = EL_SRC.reduce((a, [k]) => a + m[k], 0); return t > 0 ? Object.fromEntries(EL_SRC.map(([k]) => [k, m[k] / t])) : { grid: 1 }; };
  // shares of the sources behind a choice ("ch" charging and stations, "fu" making fuel); null = a typed-in number
  function elShares(w) {
    const M = elx();
    if (w === "fu" && M.fuMode !== "same") return M.fuMode === "mix" ? mixShares(M.fu) : { ws: 1 };
    return S.gridMode === "mix" && ELX ? mixShares(M.ch) : S.gridMode === "zero" ? { ws: 1 } : S.gridMode === "custom" ? null : { grid: 1 };
  }
  const elRegion = (w) => { const M = elx(); return (w === "fu" ? M.fuMode === "mix" : S.gridMode === "mix") ? M.reg || null : regionOf(); };
  // the grid outlook of a choice (charging, or fuel production "same as charging"), null = the study's
  const elAeo = (w) => (w === "ch" || elx().fuMode === "same" ? aeoOf() : null);
  const gridBase = (w, y) => { const a = elAeo(w); return a ? a.model_year[String(y)] : DS.meta.grid_ef_g_per_kwh[String(y)]; };
  // g CO2e per kWh of a choice, model year y (ownership-period average, like the study's grid factor)
  function elEF(w, y) {
    const sh = elShares(w), rg = elRegion(w), g = gridBase(w, y);
    if (!sh) return Number(S.gridCustom);
    return EL_SRC.reduce((a, [k]) => a + (sh[k] || 0) * (k === "grid" ? g * (rg && LCA ? LCA.regions[lcaYear(y)][rg].GHG : 1) : ELX && k !== "ws" ? ELX.sources[k].GHG : 0), 0);
  }
  // share of the charging emissions made at the power plant (GHG Protocol Scope 2), in the fuel for the plants and in line
  // losses (both Scope 3, category 3); a typed-in number is split like the U.S. mix
  function elParts(y) {
    const l = (ELX && ELX.meta.td_loss) || 0.0486, fs = (ELX && ELX.meta.grid_feed_share && ELX.meta.grid_feed_share[String(y)]) || 0.12;
    const sh = elShares("ch") || { grid: 1 }, rg = elRegion("ch"), g = gridBase("ch", y);
    let t = 0, up = 0;
    for (const [k] of EL_SRC) {
      const w = sh[k] || 0, src = ELX && ELX.sources[k], e = k === "grid" ? g * (rg && LCA ? LCA.regions[lcaYear(y)][rg].GHG : 1) : src ? src.GHG : 0;
      t += w * e; up += w * e * (k === "grid" ? fs : src && src.GHG > 0 ? src.GHG_feed / src.GHG : 0);
    }
    const u = t > 0 ? up / t : 0;
    return { s2: (1 - u) * (1 - l), up: u * (1 - l), loss: l };
  }
  const elByYear = (w) => Object.fromEntries(Object.keys(DS.meta.grid_ef_g_per_kwh).map((y) => [y, elEF(w, y)]));
  const gridEF = () => (S.gridMode === "paper" ? null : elEF("ch", S.year));
  const fuelElOn = () => elx().fuMode !== "renew";
  const elecChanged = () => S.gridMode !== "paper" || fuelElOn();
  const fuelElParams = () => (fuelElOn() ? { k: ELX.kwh_per_kwh, by: elByYear("fu"), nh3: ELX.nh3_engine_share } : null);
  // energy, water and air-pollutant factors of a choice (blend of the grid's and the sources'), in the form of LCA.fac
  // an: grid outlook (elAeo) whose ratios to the study's grid (feedstock and fuel columns of GREET 2026) apply to the grid
  function elFac(sh, rg, yk, an) {
    const out = { feed: {}, fuel: {}, ptw: {} };
    for (const [k] of EL_SRC) {
      const w = sh[k] || 0, F = k === "grid" ? LCA.fac.grid[yk] : ELX && ELX.sources[k], rr = k === "grid" && rg && LCA.regions[yk] ? LCA.regions[yk][rg] : null;
      const ar = k === "grid" && an && an.ratio ? an.ratio[yk] : null;
      if (!w || !F) continue;
      for (const s of ["feed", "fuel", "ptw"]) for (const q in F[s]) out[s][q] = (out[s][q] || 0) + w * F[s][q] * (s !== "ptw" && rr && rr[q] != null ? rr[q] : 1)
        * (ar && ar[s] && ar[s][q] != null ? ar[s][q] : 1);
    }
    return out;
  }

  /* ---------------- state ---------------- */
  const DEFAULT = {
    preset: "S5", vehicle: "c8van", duty: "Regional", year: 2030, op: "ftl|day|Driver|Yes", density: "weight", rho: 13.5, loads: { src: "wim", sh: [16, 17, 17, 17, 17, 16], tare: 35000, cut: 40000, own: null, n: 0 }, trip2: false, bat: "study", cons: 0, allow: { lb: 2000, bet: true, cng: true, h2: false }, name: "", success: "combined",
    range: "best", metric: "tonmi", tcoMode: "tatco", tatcoLabMode: "hour", vmtPreset: "lit", fixedVmt: null, stdPayMode: "delivered", payPreset: "min", stdPayTons: null, tau: 0, priceCase: "m", price: {},
    priceBasis: "pump", ngd: { deliv: null, station: null },
    deliv: { methanol: { mode: "paper", mi: 62.1, sh: { hc_truck: 100, hc_pipe: 0, rail: 0 } },
      ammonia: { mode: "paper", mi: 62.1, sh: { hc_truck: 100, hc_pipe: 0, rail: 0 } },
      hydrogen: { mode: "paper", mi: 62.1, sh: { hd_tube: 100, hd_pipe: 0, hd_lh2: 0 } } },
    dpar: { truckBasis: "cui", tr_methanol: 0.286, tr_ammonia: 0.33, pi_methanol: 0.028125, pi_ammonia: 0.0264, pi_hydrogen: 0.15,
      pay_methanol: 18.6, pay_ammonia: 18.6, pay_hydrogen: 1000, h2mkt: "base", cmkt: "1200", dtruck: "DICET" },
    laborMode: "hour", laborHr: null, laborMi: null, remote: null, gridMode: "paper", gridCustom: 100, tankRefuel: false,
    elMix: { ch: { grid: 50, ws: 50 }, fu: { grid: 50, ws: 50 }, fuMode: "renew", reg: "" }, fem: { u: "mj", src: "", v: {}, cr: {} },
    ops: { load: 1, unload: 1, dwell: 1, tohMin: null, stops: null, depotKw: null, mw: null, cFast: null, cSlow: null, dispatch: 1 }, sta: { el: null, h2: null, meoh: null, nh3: null, ng: null },
    // v108: the trucks of the Supplementary Information start hidden: the main-text trucks, as in the article's figures
    hidePt: ["MICET", "CNG-ICET", "AICET", "MeOH-PHET", "CNG-PHET", "NH3-PHET", "HFCET-cc", "PHFCET-700bar", "PHFCET-cc"], hidePw: [],
    // v109/v110: fuel pathway of each truck where results show one value per powertrain: study (median pathway of its fuel) | median (component-wise) | best | pick (pwPick by fuel)
    pwMode: "study", pwPick: Object.assign({}, T.PW_STUDY), tab: "cost", brSet: "cur", brPick: [], groupKey: "pt", costView: "detail", showCarbon: false,
    av: { route: "dock", mi: 10, ho: 30, fee: 0, loc: "same", mph: 30, emp: 25, auto: 100, plat: 0, gap: "12.0", share: 65 }, cost: {},
    econ: {}, idx: { type: "none", from: 2023, to: 2024, a: null, b: null }, lcaInd: "en_total", lcaBy: "stage",
    ghgScope: "c2g", carbonBasis: "c2g", vcRecycle: "cutoff", ghgBy: "stage", ghgUnit: "co2e", bndKey: "", bndWho: "carrier", tpView: "active", cmpMetric: "cost", cmpStyle: "stack", cmpList: ["__current__", "S7"],
    flowPt: null, flowRng: null, mine: null, an: { a: "BET", b: "least", mode: "si", pct: 20, n: 600, sp: "all", mc: {} }, fleet: { a: "least", b: "DICET", n: 100, disc: false },
  };
  let S = JSON.parse(JSON.stringify(DEFAULT));

  const tableFor = (vehicle, duty) => (vehicle === "c7box" ? (duty === "Local" ? "C7L" : "C7R") : "C8");
  const scen = () => scenOf(S);
  function scenOf(st) { // truck and operation of a state
    const [log, cab, role, rest] = st.op.split("|");
    return { table: tableFor(st.vehicle, st.duty), year: st.year, duty_cycle: st.duty, application: VEHICLES[st.vehicle].app,
      logistics_model: log, cab_type: cab, human_role: role, overnight_rest: rest };
  }
  const vehicleOf = (s) => (s.table === "C8" ? (s.application === "Fuel Tanker" ? "c8tank" : "c8van") : "c7box");
  const opKey = (s) => [s.logistics_model, s.cab_type, s.human_role, s.overnight_rest].join("|");
  // scenario groups: "main" (article S1-S14), "si" (SI Appendix F, "SI-..."), "y25" (model-year-2025 versions of the
  // 2030 study scenarios, "S<n>-25"; SI Appendix F)
  const scGroup = (s) => (s.id.startsWith("SI-") ? "si" : /^S\d+-25$/.test(s.id) ? "y25" : "main");
  const Y25_LABEL = "Model year 2025 (SI Appendix F)";
  const recOp = (r) => [r.log, r.cab, r.role, r.rest].join("|");
  const recsOf = (vehicle, duty, year) => DS.recs.filter((r) => VEHICLES[vehicle].tables.includes(r.t) && r.app === VEHICLES[vehicle].app &&
    (duty == null || r.duty === duty) && (year == null || r.y === year) && r.log !== "wow");
  const uniq = (a) => [...new Set(a)];
  const fmt = (v, d) => (Number.isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–");
  // inline icons (symbols in index.html) and one icon per powertrain
  const ico = (n, cls) => `<svg class="ico${cls ? " " + cls : ""}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const PT_ICON = { DICET: "drop", HET: "leaf", PHET: "plug", BET: "battery", "CNG-ICET": "flame", "CNG-HET": "leaf", MICET: "flask", AICET: "nh3",
    "HFCET-350bar": "h2", "HFCET-700bar": "h2", "HFCET-cc": "snow", "MeOH-HET": "leaf", "NH3-HET": "leaf", "MeOH-PHET": "plug", "NH3-PHET": "plug", "CNG-PHET": "plug",
    "PHFCET-350bar": "plug", "PHFCET-700bar": "plug", "PHFCET-cc": "plug" };
  const GRP_PT = { Diesel: "DICET", Electricity: "BET", Natural: "CNG-ICET", Hydrogen: "HFCET-700bar", Methanol: "MICET", Ammonia: "AICET" };
  const ptBadge = (pt, color) => `<span class="pt-badge" style="background:${color}">${ico(PT_ICON[pt] || "truck")}</span>`;
  const ptLab = (pt, pw) => T.PT_LABEL[pt] + (pw ? ", " + pwName(pt, pw) : "");
  // powertrain a bar or record is based on: for the user's own truck ("MY") the one it was copied from
  const BP = (pt) => (pt === "MY" ? (S.mine && S.mine.pt) || "DICET" : pt);
  const sq = (c) => `<span style="color:${c}">■</span>`;

  /* ---------------- prices ---------------- */
  // paper price of one input in its native unit, for the model year and price case
  function paperPrice(def, y, c) {
    const P = DS.meta.price_reference_usd_per_kwh, k = String(y);
    if (def.series === "bet_depot") {
      const v = P.bet_depot && P.bet_depot[k];
      return Array.isArray(v) ? v[CASE_IX[c]] : (v != null ? v * DEPOT_CASE_MULT[c] : NaN);
    }
    const s = P[def.series];
    return s && s[k] ? s[k][CASE_IX[c]] * def.kwh : NaN;
  }
  /* At-the-pump price = production + what the study adds after the plant (delivery, station, road tax), for one year,
     in the input's unit. rest is null where the study's price is not split (grid charging). Natural gas uses the
     user's delivery and station values when given (Fuel delivery panel). */
  const ngAt = (v, y) => { const t = Math.min(5, Math.max(0, (y - 2025) / 5)), k = Math.min(4, Math.floor(t)); return v[k] + (v[k + 1] - v[k]) * (t - k); };
  const NG_STUDY = (ix, y) => { // $/kWh (LHV), model year y
    const ind = ngAt(NG_IND22, y), com = ngAt(NG_COM22, y);
    return { deliv: ([ind, (ind + com) / 2, com][ix] - ngAt(NG_HH22, y)) * CPI22 * NG_K, station: NG_STN * NG_K };
  };
  const ngUser = (k) => (S.ngd && S.ngd[k] != null ? S.ngd[k] / DSL_KWH_GAL : null); // $/DGE -> $/kWh
  function priceParts(def, y, c) {
    const ref = paperPrice(def, y, c), ix = CASE_IX[c], [fam, pw] = def.series.split("|");
    if (!(ref > 0) || def.series === "bet_depot") return { ref, prod: ref, rest: null };
    let rest = 0; // $/kWh
    if (fam === "diesel") rest = MEOH_TAX + (pw === "Diesel (AEO)" ? 0 : 0.15 / DSL_KWH_GAL);
    else if (fam === "cng") { const g = NG_STUDY(ix, y); rest = g.deliv + g.station + MEOH_TAX; }
    else if (fam === "methanol") rest = paperTransport("methanol", y) / DELIV.methanol.kwhPerT + MEOH_REFUEL + MEOH_TAX;
    else if (fam === "ammonia") rest = paperTransport("ammonia", y) / DELIV.ammonia.kwhPerT + NH3_REFUEL; // v116: refueling too (v115 left it in the production price)
    else if (fam.startsWith("h2_")) {
      const stn = DS.meta.paper_h2_station_usd_per_kg, t = stn && stn[fam];
      const ys = t ? Object.keys(t).map(Number) : [], yy = t ? Math.min(Math.max(y, Math.min(...ys)), Math.max(...ys)) : y;
      rest = paperTransport("hydrogen", y, fam, c) / DELIV.hydrogen.kwhPerT + (t ? t[String(yy)][ix] / H2_KWH_PER_KG : 0);
    }
    return { ref, prod: ref - rest * def.kwh, rest: rest * def.kwh };
  }
  // price multipliers handed to the model: user price / paper price, per input
  function multipliers() {
    const m = {};
    for (const d of PRICES) {
      const u = S.price[d.k];
      if (u == null) continue;
      const ref = paperPrice(d, S.year, S.priceCase);
      if (ref > 0) m[d.k] = u / ref;
    }
    return m;
  }

  /* ---------------- delivery ---------------- */
  // cost and cradle-to-grave emissions per mile of the explorer's own diesel fuel-tanker truck (S11 for 2030)
  // cost, emissions and average load per mile of one of the explorer's Class 8 regional fuel-tanker trucks, with the
  // user's price, labor and grid settings. key = "pt" (all pathways) or "pt|pw". With rtMi, only the smallest range tier
  // that covers the round trip (refueling at the depot); if none does, the longest tier, flagged as needing en-route refueling.
  const _haul = new WeakMap();
  // the truck on the delivery trip itself (rtMi round trip), through the duty-cycle engine. Tube trailers run close to the
  // legal weight in both directions (the tubes are the load); tankers run loaded out, empty back.
  function haulRow(r, rtMi, heavy) {
    const spec = Object.assign({}, opsSpec(), { haul: { mi: rtMi / 2, heavy: !!heavy, drop: KG_TRIP.hd_tube / SHORT_TON_KG } }), k = JSON.stringify(spec);
    let m = _haul.get(r);
    if (!m || m.size > 200) _haul.set(r, (m = new Map()));
    if (!m.has(k)) m.set(k, window.TruckOps.adjust({ a: r }, spec, null));
    return m.get(k);
  }
  function truckPerMile(key, rtMi, heavy) {
    const [pt, pw] = key.split("|");
    const ys = uniq(recsOf("c8tank", "Regional").map((r) => r.y));
    const y = ys.includes(S.year) ? S.year : ys.reduce((a, b) => (Math.abs(b - S.year) < Math.abs(a - S.year) ? b : a));
    let rows = recsOf("c8tank", "Regional", y).filter((r) => r.pt === pt && (pw ? r.pw === pw : (pt === "DICET" ? r.pw === "Diesel (AEO)" : true)));
    // a driverless tanker only when the scenario shown is driverless; otherwise one with a driver (never a mix)
    const dl = (S.op || "").split("|")[2] === "Driverless", same = rows.filter((r) => r.role === (dl ? "Driverless" : "Driver"));
    if (same.length) rows = same;
    const trip = rtMi > 0 && opsReady();
    if (OPSV && !trip) rows = rows.map(OPSV); // the delivery trucks run under the same Operations inputs
    let tier = null, refuel = false;
    if (rtMi != null && rows.length) {
      const tiers = uniq(rows.map((r) => r.rng)).sort((a, b) => a - b), ok = tiers.filter((t) => t >= rtMi);
      tier = ok.length ? ok[0] : tiers[tiers.length - 1]; refuel = !ok.length;
      rows = rows.filter((r) => r.rng === tier);
      if (trip) rows = rows.map((r) => haulRow(r, rtMi, heavy));
    }
    const p = T.withDefaults(DS.meta, Object.assign(baseParams(), { tcoMode: "tatco", tatcoLabMode: "hour", dslLabPerMi: null, fixedVmt: null, stdPayTons: null, ghgScope: "c2g" })); // v116: the delivery truck's emissions are always cradle-to-grave per mile, whatever the charts' boundary
    const c = rows.map((r) => T.rowCost(DS.meta, r, p, p.priceCase).total * r.pvtm / r.pvvmt);
    const g = rows.map((r) => T.rowGhg(DS.meta, r, p).total * r.tm_yr / r.vmt_yr);
    return { y, usdPerMi: T.wmedian(c), gPerMi: T.wmedian(g), load: T.wmedian(rows.map((r) => r.tm_yr / r.vmt_yr)),
      tier, refuel, n: rows.length, driverless: rows.some((r) => r.role === "Driverless") };
  }
  const tankerPerMile = () => truckPerMile("DICET", null);
  // HDSAM/HCSAM trucking is diesel. A different delivery truck changes it by (alternative - diesel) per kg delivered, both
  // from the explorer's own tanker rows over the same round trip (kg per trip scaled by payload for weight-limited liquids).
  const KG_TRIP = { hd_tube: 795.5, hd_lh2: 3610.08, hc_truck: { ammonia: 22673.15, methanol: 26310.73 } };
  // "own": each fuel is delivered by a truck running on that fuel and pathway (methanol tanker on the same methanol,
  // ammonia tanker on the same ammonia; for hydrogen the cheapest fuel-cell truck whose range covers the round trip)
  const PW_LABEL_SHORT = (pw) => (T.PW_SHORT && T.PW_SHORT[pw]) || pw;
  const OWN_PT = { methanol: ["MICET"], ammonia: ["AICET"], hydrogen: ["HFCET-350bar", "HFCET-700bar", "HFCET-cc"] };
  function truckFor(f, pw, rt, heavy) {
    const P = S.dpar;
    if (P.dtruck !== "own") return { key: P.dtruck, a: truckPerMile(P.dtruck, rt, heavy) };
    if (!pw) return null;
    const c = OWN_PT[f].map((pt) => ({ key: pt + "|" + pw, a: truckPerMile(pt + "|" + pw, rt, heavy) })).filter((x) => x.a.n);
    if (!c.length) return null;
    const ok = c.filter((x) => !x.a.refuel), pool = ok.length ? ok : c;
    return pool.reduce((b, x) => (x.a.usdPerMi < b.a.usdPerMi ? x : b));
  }
  function truckSwap(f, mi, kgDsl, pw, heavy) {
    const P = S.dpar;
    if (!P.dtruck || P.dtruck === "DICET" || !(kgDsl > 0) || !(mi > 0)) return null;
    const rt = 2 * mi, d = truckPerMile("DICET", rt, heavy), t = truckFor(f, pw, rt, heavy);
    if (!t || !t.a.n || !d.n) return null;
    const a = t.a, kgA = kgDsl * (f === "hydrogen" ? 1 : a.load / d.load);
    return { du: a.usdPerMi * rt / kgA - d.usdPerMi * rt / kgDsl, dg: a.gPerMi * rt / kgA - d.gPerMi * rt / kgDsl, a, kgA, key: t.key };
  }
  const withSwap = (leg, sw) => (sw ? Object.assign(leg, { usdPerT: leg.usdPerT + sw.du * 1000, gPerT: leg.gPerT + sw.dg * 1000, swap: sw }) : leg);
  // delivered transport cost of one fuel in $/t of fuel (constant over the ownership period) and g CO2e per t
  function legFor(f, mode, tk, pw) {
    const D = S.deliv[f], P = S.dpar, mi = snapMi(f, D.mode, D.mi), km = mi * KM_PER_MI;
    if (HDSAM_MODE[mode]) {
      const v = hdsamAt(HDSAM_MODE[mode][0], P.h2mkt, mi);
      v.k24 = HDSAM_TO_2024_BY[HDSAM_MODE[mode][0]];
      return withSwap({ usdPerT: v.usd * v.k24 * 1000, gPerT: v.g * 1000, hdsam: v }, truckSwap(f, mi, KG_TRIP[mode], pw, mode === "hd_tube"));
    }
    if (HCSAM_MODE[mode] && HCSAM[f]) {
      const v = hcsamAt(f, HCSAM_MODE[mode][0], P.cmkt, mi);
      return withSwap({ usdPerT: v.usd * 1000, gPerT: v.g * 1000, hcsam: v }, mode === "hc_truck" ? truckSwap(f, mi, KG_TRIP.hc_truck[f], pw) : null);
    }
    if (mode === "rail") {
      const v = railAt(mi);
      return { usdPerT: v.usd * 1000, gPerT: v.g * 1000, rail: v };
    }
    if (mode === "truck") {
      const payT = f === "hydrogen" ? P.pay_hydrogen / 1000 : P["pay_" + f];
      if (f === "hydrogen") { // HDSAM's tube-trailer truck (tractor, trailer, driver, fuel; no terminal), per trip, at this load
        const n = KG_TRIP.hd_tube / (payT * 1000), pts = HDSAM.tube.base, a = pts[0], b = pts[pts.length - 1];
        return withSwap({ usdPerT: payT > 0 ? partsAt(DELIV_PARTS.hd.tube.base, mi)[2] * HDSAM_TO_2024_BY.tube * 1000 * n : NaN,
          gPerT: (b[2] - a[2]) / (b[0] - a[0]) * mi * 1000 * n, tube: true }, truckSwap(f, mi, payT * 1000, pw, true));
      }
      if (mi > 0) tk = truckPerMile("DICET", 2 * mi);
      const sw = truckSwap(f, mi, payT * 1000, pw);
      if (sw) { // alternative delivery truck: its own cost and emissions per mile and payload
        const g = sw.a.gPerMi * 2 * mi / sw.kgA * 1000;
        if (P.truckBasis === "cui" && f !== "hydrogen") return { usdPerT: P["tr_" + f] * km + sw.du * 1000, gPerT: g, swap: sw };
        return { usdPerT: sw.a.usdPerMi * 2 * mi / sw.kgA * 1000, gPerT: g, swap: sw };
      }
      const gPerT = payT > 0 ? tk.gPerMi * 2 * mi / payT : NaN;
      if (P.truckBasis === "cui" && f !== "hydrogen") return { usdPerT: P["tr_" + f] * km, gPerT };
      return { usdPerT: payT > 0 ? tk.usdPerMi * 2 * mi / payT : NaN, gPerT };
    }
    if (mode === "pipe") return { usdPerT: P["pi_" + f] * km, gPerT: 0 };
    return null;
  }
  // one mode, or the share-weighted mix of several (cost and emissions per t delivered)
  function deliveryLeg(f, tk, pw) {
    const D = S.deliv[f];
    if (D.mode !== "mix") return legFor(f, D.mode, tk, pw);
    let u = 0, g = 0;
    const parts = [];
    for (const [m, w] of shares(f)) {
      const l = legFor(f, m, tk, pw);
      if (!l || !Number.isFinite(l.usdPerT)) continue;
      u += w * l.usdPerT; g += w * l.gPerT; parts.push([m, w, l]);
    }
    return { usdPerT: u, gPerT: g, mix: parts };
  }
  // the paper's transport (methanol, ammonia) or plant-to-station delivery (hydrogen) in $/t of fuel, for one year;
  // hydrogen by price-table panel and price case ("l" | "m" | "h")
  const paperH2 = () => DS && DS.meta.paper_h2_deliv_usd_per_kg;
  const paperTransport = (f, year, panel, c) => {
    const d = DELIV[f];
    if (f === "hydrogen") {
      const t = paperH2() && paperH2()[panel || "h2_350"];
      if (!t) return 0;
      const ys = Object.keys(t).map(Number), yy = Math.min(Math.max(year, Math.min(...ys)), Math.max(...ys));
      return t[String(yy)][CASE_IX[c || S.priceCase]] * 1000;
    }
    const fr = Math.min(1, Math.max(0, (2050 - year) / 20));
    return (fr * d.paperTruck + (1 - fr) * d.paperPipe) * CUI_TO_RUN(f);
  };
  // delivery parameters for the model: per pathway, the discounted sum over the ownership years of the price change
  // ($/kWh) for every model year in the data, and the added emissions (g CO2e/kWh of fuel)
  function deliveryParams() {
    const out = {}, tk = tankerPerMile();
    const n = ownYears(), i = userDisc();
    for (const f in DELIV) for (const pwi of S.dpar.dtruck === "own" ? DELIV[f].pws : [null]) {
      const leg = deliveryLeg(f, tk, pwi);
      if (!leg || !Number.isFinite(leg.usdPerT)) continue;
      const pws = pwi ? [pwi] : DELIV[f].pws;
      const pvOf = (panel, c) => {
        const pv = {};
        for (const y0 of DS.meta.years) {
          let s = 0;
          for (let t = 1; t <= n; t++) s += Math.pow(1 + i, -t) * fuelMarkup() * (leg.usdPerT - paperTransport(f, y0 + t - 1, panel, c)) / DELIV[f].kwhPerT;
          pv[String(y0)] = s;
        }
        return pv;
      };
      const g = leg.gPerT / DELIV[f].kwhPerT;
      if (f === "hydrogen" && paperH2()) { // replaces the study's delivery, which differs by panel and price case
        const pvc = {};
        for (const pk in paperH2()) for (const c of ["l", "m", "h"]) pvc[pk + "|" + c] = pvOf(pk, c);
        for (const pw of pws) out[pw] = { pv: pvc["h2_350|" + S.priceCase], pvc, g, leg };
      } else {
        const pv = pvOf(null, null);
        for (const pw of pws) out[pw] = { pv, g, leg };
      }
    }
    // natural gas: the user's utility-delivery and station costs replace the study's (same value in every price case)
    if (S.ngd && (S.ngd.deliv != null || S.ngd.station != null)) {
      const pvc = {};
      for (const c of ["l", "m", "h"]) {
        const pv = {};
        for (const y0 of DS.meta.years) {
          let s0 = 0;
          for (let t = 1; t <= n; t++) {
            const st = NG_STUDY(CASE_IX[c], y0 + t - 1);
            s0 += Math.pow(1 + i, -t) * ((ngUser("deliv") ?? st.deliv) - st.deliv + (ngUser("station") ?? st.station) - st.station);
          }
          pv[String(y0)] = s0;
        }
        pvc["cng|" + c] = pv;
      }
      for (const pw of CNG_PWS) out[pw] = { pv: pvc["cng|" + S.priceCase], pvc, g: 0, leg: { ng: true } };
    }
    // an at-the-pump price typed by the user already includes delivery: no delivery change is added to it
    if (S.priceBasis !== "plant") for (const pw of Object.keys(out)) if (S.price[pw] != null) delete out[pw];
    return Object.keys(out).length ? out : null;
  }
  const CNG_PWS = ["CNG (Fossil NA)", "RNG (Landfill Gas)", "RNG (Dairy Manure)"];

  // payload changes handed to the duty-cycle engine: custom freight density and the 23 U.S.C. 127(s) weight allowance. The
  // study's runs give Class 8 BETs and CNG trucks +2,000 lb (82,000 lb GVW) and all other trucks none, so only the
  // difference is passed.
  const H2_PTS = ["HFCET-350bar", "HFCET-700bar", "HFCET-cc", "PHFCET-350bar", "PHFCET-700bar", "PHFCET-cc"];
  const CNG_PTS = ["CNG-ICET", "CNG-HET", "CNG-PHET"];   // v105: the CNG plug-in hybrid also runs at 82,000 lb
  function payloadParams() {
    const A = Object.assign({ lb: 2000, bet: true, cng: true, h2: false }, S.allow || DEFAULT.allow);
    const dlb = { BET: (A.bet ? A.lb : 0) - 2000 };
    for (const pt of CNG_PTS) dlb[pt] = (A.cng ? A.lb : 0) - 2000;
    for (const pt of H2_PTS) dlb[pt] = A.h2 ? A.lb : 0;
    const rho = S.density === "custom" ? S.rho : null; // (the engine leaves fuel tankers at their weight limit)
    const o = { rho, dlb: Object.fromEntries(Object.entries(dlb).filter(([, v]) => v)) }, L = loadsNow();
    if (S.density === "mix") o.loads = { c8: loadList(L, true), c7: loadList(L, false), ...(loadSrc(L, true) === "wim" && !S.trip2 ? { fine8: loadFine(L) } : {}) };
    if (S.density !== "weight" && L.cons > 0) o.cons = L.cons / 100;
    return o;
  }

  /* ---------------- varying loads (freight density "mix") and load consolidation ----------------
     S.loads: src "wim" (measured truck weights) | "dens" (shares of the trips by freight density, sh) | "own" (the user's
     loads, own: [[share, lb], ...]); tare: empty tractor-trailer, lb; cut: trucks below it run empty, lb. S.cons: percent by
     which outbound loads are heavier. Loads in lb include pallets and packaging. The engine (js/ops.js, spec.loads) averages
     the trips. Measured weights: single-trailer trucks by gross weight, 15 states, 2019 (FHWA Travel Monitoring and Analysis
     System; U.S. DOE, VTO Fact of the Week 1293), average counts in 2,000-lb classes from 30,001 lb; `over` is above 78,000 lb. */
  const LOAD_RHO = [5, 8, 10.5, 13.5, 17.5, 26.25];
  const FHWA_W = { lo: 30000, n: [1449, 1769, 1884, 1735, 1507, 1326, 1219, 1146, 1088, 1036, 987, 939, 988, 850, 838, 836, 864, 916, 995, 1102, 1248, 1376, 1437, 1379], over: 3864 };
  const LOAD_FULL = 1e6; // lb: a load at the legal weight of any truck
  // S.trip2: freight above the legal payload of a truck needs another trip (default: it travels with other freight). Then the trucks measured above
  // 78,000 lb carry 80,000 lb less the empty weight, and a load of g is carried in n = ceil(g / payload) trips of g / n
  const FULL_LB = 80000, trip2On = () => !!S.trip2 && S.density === "mix" && S.vehicle !== "c8tank" && loadSrc(loadsNow(), S.vehicle !== "c7box") !== "dens";
  function loadsNow() { // links and saved files are not trusted
    const d = S.loads && typeof S.loads === "object" ? S.loads : {}, num = (v, lo, hi, x) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : x);
    const D0 = DEFAULT.loads, sh0 = Array.isArray(d.sh) ? d.sh : D0.sh, sh = D0.sh.map((x, i) => num(sh0[i], 0, 100, 0)), tare = Math.round(num(d.tare, 20000, 45000, D0.tare));
    const cut = Math.max(Math.ceil((tare + 1000) / 2000) * 2000, Math.round(num(d.cut, 30000, 60000, D0.cut) / 2000) * 2000);
    let own = Array.isArray(d.own) ? d.own.filter((x) => Array.isArray(x) && x[0] > 0 && x[1] > 0 && x[1] <= 2e5).slice(0, 12).map((x) => [Number(x[0]), Number(x[1])]) : null;
    if (own && !own.length) own = null;
    return { src: ["wim", "dens", "own"].includes(d.src) ? d.src : D0.src, sh: sh.some((x) => x > 0) ? sh : D0.sh.slice(), tare, cut, own, n: own ? Math.round(num(d.n, 0, 1e9, 0)) : 0, cons: num(S.cons, 0, 50, 0) };
  }
  // the measured weights are of tractor-trailers: box trucks use the shares by density
  const loadSrc = (L, c8) => (L.src === "own" && L.own ? "own" : L.src === "dens" || !c8 ? "dens" : "wim");
  // all loads of the mix: [[share, density or null, lb or null], ...], shares in any unit
  function loadRaw(L, c8) {
    const s = loadSrc(L, c8);
    if (s === "own") return L.own.map(([w, lb]) => [w, null, lb]);
    if (s === "dens") return LOAD_RHO.map((r, i) => [L.sh[i], r, null]).filter((x) => x[0] > 0);
    const out = [];
    FHWA_W.n.forEach((n, i) => { const lo = FHWA_W.lo + 2000 * i; if (lo >= L.cut) out.push([n, null, lo + 1000 - L.tare]); });
    return out.concat([[FHWA_W.over, null, S.trip2 ? FULL_LB - L.tare : LOAD_FULL]]);
  }
  // [[weight, lb], ...] in n groups of equal weight, each at its mean
  function loadGroups(list, n) {
    const s = list.slice().sort((a, b) => a[1] - b[1]), W = s.reduce((a, x) => a + x[0], 0), out = [];
    let w = 0, m = 0;
    for (const [k, v] of s) for (let r = k; r > 1e-9 * W;) {
      const q = Math.min(r, W / n - w);
      w += q; m += q * v; r -= q;
      if (w >= W / n * (1 - 1e-9)) { out.push([w, m / w]); w = m = 0; }
    }
    if (w > 1e-6 * W) out.push([w, m / w]);
    return out;
  }
  // the same for the engine: the measured weights in eight groups and the loads at the legal weight; each class by itself when a load can need another trip
  const _loads = new Map();
  function loadList(L, c8) {
    const k = JSON.stringify([L, c8, !!S.trip2]);
    if (_loads.has(k)) return _loads.get(k);
    let l = loadRaw(L, c8);
    if (loadSrc(L, c8) === "wim" && !S.trip2) l = loadGroups(l.filter((x) => x[2] < LOAD_FULL).map((x) => [x[0], x[2]]), 8).map(([w, lb]) => [w, null, Math.round(lb)]).concat([l[l.length - 1]]);
    const W = l.reduce((a, x) => a + x[0], 0);
    l = l.map(([w, r, lb]) => [Number((w / W).toFixed(6)), r, lb]);
    if (_loads.size > 60) _loads.clear();
    _loads.set(k, l);
    return l;
  }
  // each 2,000-lb class of measured weights as ten equal slices: [[share, lb], ...]
  const loadFine = (L) => loadRaw(L, true).flatMap(([w, , lb]) => (lb >= LOAD_FULL ? [[w, lb]] : Array.from({ length: 10 }, (_, i) => [w / 10, lb - 900 + 200 * i])));
  const loadVaries = () => S.vehicle !== "c8tank" && (S.density === "mix" || (S.density !== "weight" && loadsNow().cons > 0));
  const LOAD_NAME = { wim: "measured distribution of loads (FHWA, 2019)", dens: "user-defined mix of freight densities", own: "user-supplied load data" };
  // average load with its pallets, lb, and the share of the trips at the legal weight of a record under loads
  const loadMean = (r) => (r.loads ? 2000 * r.loads.reduce((s, l) => s + l.w * Math.min(l.g, r.p_wt), 0) : null);
  function syncLoads(tanker) {
    if (!$("loadWrap")) return;
    const L = loadsNow(), mix = S.density === "mix" && !tanker, c8 = S.vehicle !== "c7box", src = loadSrc(L, c8), sel = L.src === "own" ? "own" : src;
    const { cons, ...rest } = L;
    S.loads = { src: rest.src, sh: rest.sh, tare: rest.tare, cut: rest.cut, own: rest.own, n: rest.n }; S.cons = cons;
    $("loadWrap").hidden = !mix; $("consWrap").hidden = tanker || S.density === "weight";
    for (const o of $("loadSrc").options) if (o.value === "wim") { o.disabled = !c8; o.textContent = `Measured truck weights, United States, 2019${c8 ? "" : " (tractor-trailers only)"}`; }
    $("loadSrc").value = sel;
    $("loadTripWrap").hidden = src === "dens"; $("loadTrip").value = S.trip2 ? "more" : "other"; $("loadWim").hidden = sel !== "wim"; $("loadDens").hidden = sel !== "dens"; $("loadOwn").hidden = sel !== "own";
    const set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
    set("loadTare", L.tare); set("loadCut", L.cut);
    L.sh.forEach((v, i) => set("loadSh" + i, v));
    const W = L.sh.reduce((a, v) => a + v, 0);
    $("loadShNote").textContent = (JSON.stringify(L.sh) === JSON.stringify(DEFAULT.loads.sh) ? "Starting values: about equal shares, not data. " : "") + (Math.abs(W - 100) > 0.05 ? `The shares add up to ${fmt(W, 1)}%; they are scaled to 100%.` : "");
    $("loadOwnNote").textContent = L.own ? `${fmt(L.n, 0)} trips read, average load ${fmt(loadAvg(L.own), 0)} lb.${loadOdd(L.own, L.n, c8)}` : `No file yet: ${c8 ? "the measured truck weights" : "the shares by freight density"} are used until one is added.`;
    $("consLoad").value = cons; $("consOut").textContent = `${fmt(cons, 0)}%`;
    const note = [];
    if (loadVaries()) {
      if (!OPSV) syncOps(); // when the page opens
      const rows = rowsNow({ range: "best" }).filter((r) => r.loads), at = (pt) => rows.filter((r) => r.pt === pt), med = (a, g) => T.wmedian(a.map(g), a.map((r) => r.n));
      let d = at("DICET").length ? at("DICET") : rows;
      if (d.length) {
        const b = T.costBars(DS, d, params(), { groupKey: "pt", range: S.range })[0]; // the design range of the results
        if (b) d = d.filter((r) => r.pt === b.pt && r.rng === b.range);
        const m = med(d, loadMean), lim = med(d, (r) => 2000 * r.p_wt);
        note.push(`Average outbound load ${fmt(Math.round(m / 100) * 100, 0)} lb with pallets, ${fmt(100 * m / lim, 0)}% of the ${d[0].pt === "DICET" ? "diesel truck's " : ""}legal payload. ${trip2On() ? `Shipments that need another trip: ${fmt(100 * med(d, (r) => r.over), 0)}%` : `Trips at the legal weight: ${fmt(100 * med(d, (r) => r.wo), 0)}%`}. Distribution and cost effect: Throughput tab.`);
        if (mix && src === "dens") { // all freight of the mix pooled: every truck at both its limits
          const R = window.TruckOps.designOf(d[0]), P = R.Pw, l = loadList(L, c8), ps = l.map(([w, r]) => [w, Math.min(P, r * R.V / 2000), r]);
          const M0 = ps.reduce((a, [w, p]) => a + w * p, 0), Q = ps.reduce((a, [w, p, r]) => a + w * p * 2000 / r, 0), trucks = Math.max(M0 / P, Q / R.V);
          note.push(`If all freight of this mix could share trucks, the average load would be ${fmt(100 * (1 / trucks - 1), 0)}% heavier.`);
        }
      }
    }
    $("loadNote").textContent = note.join(" "); $("loadNote").hidden = !note.length;
    annotateAcronyms($("loadNote"));
  }
  // a spreadsheet of loads: load in lb, and the number of trips (blank: one). Kilograms, tonnes and tons are converted
  // where the heading or the cell names them.
  const loadAvg = (own) => own.reduce((a, x) => a + x[0] * x[1], 0) / own.reduce((a, x) => a + x[0], 0);
  function loadOdd(own, n, c8) {
    const v = loadAvg(own), [lo, hi] = c8 ? [10000, 60000] : [1000, 25000];
    return (v < lo || v > hi ? ` Check the units: this average is very ${v < lo ? "low" : "high"} for this truck, and the loads must be in pounds.` : "") + (n < 5 ? " The file has very few trips." : "");
  }
  function loadsFromRows(rows) {
    const UNIT = [[/^(lbs?|pounds?)\.?$/i, 1], [/^(kgs?|kilograms?)\.?$/i, 2.20462], [/^(t|tonnes?|metric tons?)\.?$/i, 2204.62], [/^(short )?tons?\.?$/i, 2000]];
    const head = String(rows[0] && rows[0][0] != null ? rows[0][0] : ""), H = /\b(kgs?|kilograms?)\b/i.test(head) ? [2.20462, "kilograms"] : /\b(tonnes?|metric tons?)\b/i.test(head) ? [2204.62, "metric tons"] : /\btons?\b/i.test(head) ? [2000, "tons"] : [1, ""];
    const num = (x) => { const s = String(x == null ? "" : x).replace(/[$,\s]/g, ""); return s === "" ? NaN : Number(s); };
    const weight = (x) => { const q = String(x == null ? "" : x).replace(/[$,]/g, "").trim().match(/^([\d.]+(?:e[+-]?\d+)?)\s*(.*)$/i); if (!q) return NaN; const u = q[2] === "" ? [null, H[0]] : UNIT.find(([re]) => re.test(q[2].trim())); return u ? Number(q[1]) * u[1] : NaN; };
    const l = rows.map((r) => [r[1] == null || String(r[1]).trim() === "" ? 1 : num(r[1]), weight(r[0])]).filter(([w, lb]) => w > 0 && lb > 0 && lb <= 2e5);
    if (!l.length) return null;
    const W = l.reduce((a, x) => a + x[0], 0), kinds = new Map();
    for (const [w, lb] of l) kinds.set(lb, (kinds.get(lb) || 0) + w);
    const g = kinds.size <= 10 ? [...kinds].map(([lb, w]) => [w, lb]).sort((a, b) => a[1] - b[1]) : loadGroups([...kinds].map(([lb, w]) => [w, lb]), 10);
    S.loads = Object.assign({}, S.loads, { src: "own", own: g.map(([w, lb]) => [Number((w / W).toFixed(5)), Math.round(lb)]), n: Math.round(W) });
    const skipped = rows.filter((r) => r.some((x) => String(x == null ? "" : x).trim() !== "")).length - l.length;
    return `Read ${fmt(W, 0)} ${Math.round(W) === 1 ? "trip" : "trips"}.${H[1] ? ` Loads converted from ${H[1]} to pounds.` : ""}${skipped > 1 ? ` ${fmt(skipped, 0)} rows without a load between 0 and 200,000 lb were skipped.` : ""}${loadOdd(S.loads.own, S.loads.n, S.vehicle !== "c7box")}`;
  }
  function wireLoads() {
    const ch = (o) => { S.loads = Object.assign({}, S.loads, o); update(); };
    $("loadSrc").addEventListener("change", (e) => ch({ src: e.target.value }));
    for (const [id, k] of [["loadTare", "tare"], ["loadCut", "cut"]]) $(id).addEventListener("change", (e) => ch({ [k]: e.target.value === "" ? null : e.target.value }));
    $("loadTrip").addEventListener("change", (e) => { S.trip2 = e.target.value === "more"; update(); });
    $("batSel").addEventListener("change", (e) => { S.bat = e.target.value; if (S.bat === "low" && BATS < 2) { loadBatteries(); syncBattery(); } else update(); });
    LOAD_RHO.forEach((_, i) => $("loadSh" + i).addEventListener("change", (e) => { const sh = S.loads.sh.slice(); sh[i] = Number(e.target.value) || 0; ch({ sh }); }));
    $("consLoad").addEventListener("input", (e) => { S.cons = Number(e.target.value); update(); });
    $("loadPick").addEventListener("click", () => $("loadFile").click());
    $("loadGet").addEventListener("click", () => {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\uFEFFLoad with pallets (lb),Number of trips\r\n18000,120\r\n27500,200\r\n42000,80\r\n"], { type: "text/csv" })), download: "loads_template.csv" });
      a.click(); URL.revokeObjectURL(a.href);
    });
    $("loadFile").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      try {
        const msg = loadsFromRows(await window.SheetReader.read(f));
        toast(msg || "No loads found. The first column needs the load in lb, the second the number of trips.", { duration: 7000 });
        if (msg) update();
      } catch (err) { toast("Could not read that file: " + (err.message || err)); }
    });
  }
  /* ---------------- 3-equation TCO helpers ---------------- */
  const LIT_VMT = { Local: 30000, Regional: 70000, "Long-Haul": 110000 };
  function vmtStatsFor(s, rows) {
    const byPt = new Map();
    for (const r of rows) { if (!byPt.has(r.pt)) byPt.set(r.pt, []); byPt.get(r.pt).push(r); }
    const meds = {};
    for (const [pt, g0] of byPt) { const g = T.corePaths(pt, g0); meds[pt] = T.wmedian(g.map((r) => r.vmt_yr), g.map((r) => r.n)); }
    const vals = Object.values(meds).filter((v) => v > 0);
    const minRaw = vals.length ? Math.min(...vals) : (LIT_VMT[s.duty_cycle] || 70000);
    const dslRaw = meds.DICET > 0 ? meds.DICET : minRaw;
    return {
      min: Math.round(minRaw / 100) * 100,
      diesel: Math.round(dslRaw / 100) * 100,
      lit: LIT_VMT[s.duty_cycle] || 70000,
    };
  }
  function payStatsFor(s, rows) {
    const pp = {};
    const byPt = new Map();
    for (const r of rows) { if (!byPt.has(r.pt)) byPt.set(r.pt, []); byPt.get(r.pt).push(r); }
    const meds = {};
    for (const [pt, g0] of byPt) {
      const g = T.corePaths(pt, g0);
      meds[pt] = T.wmedian(g.map((r) => T.stdPayloadTons(r, pp).pWt), g.map((r) => r.n));
    }
    const vals = Object.values(meds).filter((v) => v > 0);
    const minRaw = vals.length ? Math.min(...vals) : (s.table === "C8" ? 20 : 6);
    const dslRaw = meds.DICET > 0 ? meds.DICET : minRaw;
    return {
      min: Math.max(1, Math.floor(minRaw * 2) / 2),
      avg: s.table === "C8" ? 16 : 5,
      diesel: Math.max(1, Math.round(dslRaw * 10) / 10),
      byPt: meds,
    };
  }
  function dslLabPerMiFor(rows) {
    let dsl = rows.filter((r) => r.pt === "DICET" && r.pw === "Diesel (AEO)" && r.pvvmt > 0);
    if (!dsl.length) dsl = rows.filter((r) => r.pt === "DICET" && r.pvvmt > 0);
    if (!dsl.length) return null;
    // per-mile pay for trucks with a driver; driverless trucks pay remote supervision by the hour in either mode
    if (S.laborMode === "mile" && dsl[0].role !== "Driverless") return S.laborMi != null ? S.laborMi : DS.meta.labor_usd_per_mi_default;
    const wage = dsl[0].role === "Driverless" && S.cost.sup != null ? S.cost.sup : S.laborHr;
    const hrMult = (wage != null ? wage : DS.meta.labor_rate_usd_per_hr) / DS.meta.labor_rate_usd_per_hr;
    const remMult = dsl[0].role === "Driverless" ? DS.meta.remote_trucks_per_operator / (S.remote != null ? S.remote : DS.meta.remote_trucks_per_operator) : 1;
    return T.wmedian(dsl.map((r) => r.lab * hrMult * remMult * r.pvtm / r.pvvmt), dsl.map((r) => r.n));
  }
  function resolveTcoFor(s, rows) {
    const dslLabPerMi = dslLabPerMiFor(rows);
    if (S.tcoMode === "tatco") {
      return { tcoMode: "tatco", tatcoLabMode: S.tatcoLabMode, dslLabPerMi: S.tatcoLabMode === "permile" ? dslLabPerMi : null, fixedVmt: null, stdPayMode: S.stdPayMode, stdPayTons: null };
    }
    const vs = vmtStatsFor(s, rows);
    const fixedVmt = S.vmtPreset === "custom" && S.fixedVmt > 0 ? S.fixedVmt : (vs[S.vmtPreset] || vs.lit);
    let stdPayTons = null;
    if (S.tcoMode === "payload" && S.stdPayMode === "fixed") {
      const ps = payStatsFor(s, rows);
      stdPayTons = S.payPreset === "custom" && S.stdPayTons > 0 ? S.stdPayTons : (ps[S.payPreset] || ps.min);
    }
    return { tcoMode: S.tcoMode, tatcoLabMode: S.tatcoLabMode, dslLabPerMi, fixedVmt, stdPayMode: S.stdPayMode, stdPayTons };
  }
  function activeMetric() {
    if (S.tcoMode === "mile") {
      return {
        cost: "$/mi", ghg: "g CO₂e/mi", costAxis: `Standard TCO (${usd()} per mile)`, ghgAxis: "g CO₂e per mile",
        gcAxis: `GC-TCO (${usd()} per mile)`, costShort: "TCO", gcShort: "GC-TCO", dCost: 3, dGhg: 0,
        actLabel: "Fixed annual mileage", actUnit: "mi/yr", perUnit: "/mi",
      };
    }
    if (S.tcoMode === "payload") {
      return {
        cost: "$/ton-mi", ghg: "g CO₂e/ton-mi", costAxis: `Payload-normalized TCO (${usd()} per ton-mile)`, ghgAxis: "g CO₂e per ton-mile",
        gcAxis: `GC-TCO (${usd()} per ton-mile)`, costShort: "Payload TCO", gcShort: "GC-TCO", dCost: 4, dGhg: 1,
        actLabel: "Standardized freight", actUnit: "ton-mi/yr", perUnit: "/ton-mi",
      };
    }
    return {
      cost: "$/ton-mi", ghg: "g CO₂e/ton-mi", costAxis: `TA-TCO (${usd()} per ton-mile)`, ghgAxis: "g CO₂e per ton-mile",
      gcAxis: `GC-TCO (${usd()} per ton-mile)`, costShort: "TA-TCO", gcShort: "GC-TCO", dCost: 4, dGhg: 1,
      actLabel: "Freight moved", actUnit: "ton-mi/yr", perUnit: "/ton-mi",
    };
  }
  function syncTcoControls(allRows) {
    const s = scen();
    const vs = vmtStatsFor(s, allRows), ps = payStatsFor(s, allRows);
    const fixedVmt = S.vmtPreset === "custom" && S.fixedVmt > 0 ? S.fixedVmt : (vs[S.vmtPreset] || vs.lit);
    const stdPayTons = S.payPreset === "custom" && S.stdPayTons > 0 ? S.stdPayTons : (ps[S.payPreset] || ps.min);
    const desc = $("tcoEqDesc");
    if (S.tcoMode === "tatco") {
      if (S.tatcoLabMode === "permile") {
        desc.innerHTML = `<code>Step 3: TA-TCO (per-mile labor)</code>Endogenous annual VMT &amp; delivered payload, with diesel per-mile labor rate (isolates utilization without charging dwell-time labor).`;
      } else {
        desc.innerHTML = `<code>Step 4: TA-TCO = PV(cost) / PV(simulated ton-mi)</code>Endogenous annual VMT &amp; payload with hourly on-duty labor (captures payload, utilization, and dwell-time labor).`;
      }
    } else if (S.tcoMode === "mile") {
      desc.innerHTML = `<code>Step 1: TCO = PV(cost at fixed VMT) / PV(fixed VMT)</code>Exogenous ${fmt(fixedVmt, 0)} mi/yr with diesel per-mile labor; ignores payload, utilization, and charging dwell time.`;
    } else if (S.stdPayMode === "delivered") {
      desc.innerHTML = `<code>Step 2: Payload TCO = TCO_mile / w̄_s (delivered)</code>Fixed ${fmt(fixedVmt, 0)} mi/yr &amp; diesel per-mile labor ÷ each truck's delivered payload per mile (TM/VMT); isolates payload.`;
    } else if (S.stdPayMode === "weightout") {
      desc.innerHTML = `<code>Payload TCO = TCO_mile(fixed VMT) / P_weight-out</code>Fixed ${fmt(fixedVmt, 0)} mi/yr ÷ each truck's full legal weight-out payload (100% loaded miles).`;
    } else {
      desc.innerHTML = `<code>Payload TCO = TCO_mile(fixed VMT) / min(P_chosen, P_wt)</code>Fixed ${fmt(fixedVmt, 0)} mi/yr ÷ ${fmt(stdPayTons, 1)} short tons (capped at legal weight limit if heavier).`;
    }
    annotateAcronyms(desc);
    $("tatcoLabWrap").hidden = S.tcoMode !== "tatco";
    $("fixedVmtWrap").hidden = S.tcoMode === "tatco";
    $("stdPayWrap").hidden = S.tcoMode !== "payload";
    $("stdPayInputWrap").hidden = S.tcoMode !== "payload" || S.stdPayMode !== "fixed";
    if (document.activeElement !== $("fixedVmt")) $("fixedVmt").value = Math.round(fixedVmt);
    $("fixedVmt").classList.toggle("changed", S.vmtPreset === "custom");
    $("vmtPresets").innerHTML = [
      ["lit", `U.S. avg (Fig. 9) · ${fmt(vs.lit / 1000, 0)}k`, `Exogenous U.S. fleet average for ${DUTY_LABEL[s.duty_cycle].toLowerCase()} service (${fmt(vs.lit, 0)} mi/yr — Figure 9, step 1 default)`],
      ["min", `Min (all trucks) · ${fmt(vs.min / 1000, 1)}k`, `Minimum median annual mileage across all powertrains in this scenario (${fmt(vs.min, 0)} mi/yr — achievable by every truck)`],
      ["diesel", `Diesel VMT · ${fmt(vs.diesel / 1000, 1)}k`, `Simulated diesel (DICET) annual mileage in this scenario (${fmt(vs.diesel, 0)} mi/yr)`],
    ].map(([k, l, tip]) => `<button type="button" class="chip mini${S.vmtPreset === k ? " on" : ""}" data-vmt="${k}" data-tip="${esc(tip)}">${l}</button>`).join("");
    $("vmtNote").textContent = S.vmtPreset === "lit" ? `Using ${fmt(fixedVmt, 0)} mi/yr (U.S. ${DUTY_LABEL[s.duty_cycle].toLowerCase()} fleet average, Figure 9, step 1).`
      : S.vmtPreset === "min" ? `Using ${fmt(fixedVmt, 0)} mi/yr (achievable by all simulated powertrains in this scenario).`
      : S.vmtPreset === "diesel" ? `Using ${fmt(fixedVmt, 0)} mi/yr (scenario's simulated DICET mileage).`
      : `Custom fixed mileage: ${fmt(fixedVmt, 0)} mi/yr applied to every powertrain.`;
    annotateAcronyms($("vmtNote"));
    if (S.tcoMode === "payload") {
      if (document.activeElement !== $("stdPayTons")) $("stdPayTons").value = +stdPayTons.toFixed(1);
      $("stdPayTons").classList.toggle("changed", S.payPreset === "custom");
      $("payPresets").innerHTML = [
        ["min", `Min (all trucks) · ${fmt(ps.min, 1)} t`, `Maximum payload achievable by every powertrain in this scenario (${fmt(ps.min, 1)} short tons = ${fmt(ps.min * 2000, 0)} lb)`],
        ["avg", `U.S. avg · ${fmt(ps.avg, 0)} t`, `Typical U.S. average loaded weight (${fmt(ps.avg, 0)} short tons = ${fmt(ps.avg * 2000, 0)} lb)`],
        ["diesel", `Diesel max · ${fmt(ps.diesel, 1)} t`, `Diesel (DICET) legal weight-out payload (${fmt(ps.diesel, 1)} short tons = ${fmt(ps.diesel * 2000, 0)} lb)`],
      ].map(([k, l, tip]) => `<button type="button" class="chip mini${S.payPreset === k ? " on" : ""}" data-pay="${k}" data-tip="${esc(tip)}">${l}</button>`).join("");
      if (S.stdPayMode === "delivered") {
        $("stdPayNote").textContent = `Each powertrain uses its own delivered freight per vehicle mile (w̄ = TM_yr / VMT_yr), matching Figure 9, step 2, for both weight-out and cube-out freight.`;
      } else if (S.stdPayMode === "weightout") {
        const range = Object.values(ps.byPt);
        const lo = range.length ? Math.min(...range) : ps.min, hi = range.length ? Math.max(...range) : ps.diesel;
        $("stdPayNote").textContent = `Each powertrain carries its full legal weight-out payload (${fmt(lo, 1)}–${fmt(hi, 1)} short tons, or ${fmt(lo * 2000, 0)}–${fmt(hi * 2000, 0)} lb), 100% loaded miles.`;
      } else {
        const capped = Object.entries(ps.byPt).filter(([, w]) => stdPayTons > w + 0.01).map(([pt]) => T.PT_LABEL[pt] || pt);
        $("stdPayNote").textContent = `${fmt(stdPayTons, 1)} short tons (${fmt(stdPayTons * 2000, 0)} lb). ` +
          (capped.length ? `Exceeds legal weight limit for ${capped.join(", ")} — those powertrains are capped at their legal weight-out payload.` : `Achievable by all powertrains in this scenario (no truck hits its legal weight cap).`);
      }
      annotateAcronyms($("stdPayNote"));
    }
    const tabLbl = $("costTabLabel");
    if (tabLbl) tabLbl.textContent = S.tcoMode === "mile" ? "TCO ($/mi)" : S.tcoMode === "payload" ? "Payload TCO" : "TA-TCO";
  }

  function baseParams(sc, scRows) {
    const s = sc || scen();
    const rows = scRows || selRows(DS, s, { density: s.application === "Fuel Tanker" ? "weight" : S.density, success: S.success });
    const tco = resolveTcoFor(s, rows);
    return {
      priceCase: S.priceCase, mult: multipliers(), laborMode: S.laborMode, laborRateHr: S.laborHr, laborRateMi: S.laborMi,
      remoteRatio: S.remote, tankG: S.tankRefuel ? tankG : null, carbonPrice: S.tau, carbonBasis: S.carbonBasis || "c2g",
      gridEF: gridEF(), gridBy: S.gridMode === "paper" ? null : elByYear("ch"), gridAeo: elAeo("ch") ? elAeo("ch").fuel_delta || null : null, fuelEl: fuelElParams(), fuelUp: fuelUpParams(),
      supervisorRateHr: S.cost.sup != null ? S.cost.sup : null, insDriverless: S.cost.insAv != null ? S.cost.insAv : null,
      econ: econParams(), c0Mult: null,
      tcoMode: tco.tcoMode, tatcoLabMode: tco.tatcoLabMode, dslLabPerMi: tco.dslLabPerMi,
      fixedVmt: tco.fixedVmt, stdPayMode: tco.stdPayMode, stdPayTons: tco.stdPayTons,
      ghgScope: S.ghgScope || "c2g", vcRecycle: S.vcRecycle || "cutoff",
      pwMode: S.pwMode || "study", pwPick: S.pwPick || null,
    };
  }
  const params = (sc, scRows) => Object.assign(baseParams(sc, scRows), { delivery: deliveryParams() });

  /* ---------------- operations what-if (js/ops.js, data/ops.json) ----------------
     The Operations inputs re-run each selected truck's duty cycle with the study equations; selRows returns the moved
     records (each keeps its study record in r._o), or the study records when the inputs are at the study values. */
  let OPSV = null;
  const opsQ = () => { const o = Object.assign({}, DEFAULT.ops, S.ops || {});
    return { load: o.load, unload: o.unload, dwell: o.dwell, toh: o.tohMin == null ? null : o.tohMin / 60, stops: o.stops, depotKw: o.depotKw, mw: o.mw, cFast: o.cFast, cSlow: o.cSlow, dispatch: o.dispatch }; };
  const opsSpec = () => { const o = Object.assign({ q: opsQ() }, payloadParams()), av = avSpec(), cost = truckCost(); if (av) o.av = av; if (cost) o.cost = cost; if (ownChanged()) o.own = ownYears(); if (trip2On()) o.trip2 = true;
    if (S.econ && (S.econ.taxExcise != null || S.econ.taxSales != null)) o.tax = { ex: econNow("taxExcise"), sales: econNow("taxSales") };
    if (S.econ && S.econ.markup != null) o.mk = econNow("markup");
    if (S.econ && S.econ.disc != null) o.disc = S.econ.disc / 100; if (S.econ && S.econ.rvGamma != null) o.rvg = S.econ.rvGamma / 100; return o; };

  /* ---------------- driverless operation and truck costs (js/ops.js, data/platoon.json) ----------------
     S.av: route "dock" | "hub"; mi: one-way dock-to-hub distance; ho: trailer hand-over time, min; fee: $ per hand-over;
     loc: first/last-mile truck "same" | "diesel"; mph, emp (%): its speed and empty miles; auto (%): trips without a driver
     on board (trucks with a cab); plat: trucks in the platoon (0 = none); gap, m; share (%): interstate miles platooned.
     S.cost: the user's cost inputs (COSTS); a missing key is the study's value. */
  let PLAT = null;
  const AV_NUM = { mi: [0, 150], ho: [0, 240], fee: [0, 1000], mph: [5, 70], emp: [0, 80], auto: [0, 100], share: [0, 100] };
  const KIT = 50000; // autonomy kit of every driverless truck in the study, 2024$
  const COSTS = [
    { g: "Automation", k: "kit", label: "Autonomy kit", unit: "$/truck", hi: 1e6, step: 5000, ref: () => [KIT], tip: "Sensors, computers and redundant steering and braking of a driverless truck, before taxes. Study: $50,000 (Goldman Sachs, 2024, Autonomous vehicle market is forecast to grow and boost ridesharing presence). Not applied to trucks with a driver." },
    { g: "Automation", k: "sup", label: "Remote supervisor wage", unit: "$/h", hi: 500, step: 1, ref: () => [S.laborHr], tip: "Hourly cost of one remote supervisor, shared by the number of trucks set under Labor. Blank: the driver's wage, as in the study." },
    { g: "Automation", k: "insAv", label: "Insurance, driverless trucks", unit: "$/mi", hi: 10, step: 0.01, ref: () => [S.econ.ins != null ? S.econ.ins : DS.meta.econ.ins_usd_per_mi], tip: "Insurance per mile of driverless trucks only. Blank: the same as trucks with a driver, as in the study." },
    { g: "Truck components", k: "glider", label: "Glider", unit: "$", hi: 1e6, step: 1000, part: (d) => d.msrp.glider, tip: "Tractor or truck without powertrain: chassis, cab, axles, tires. Also its replacement cost. Applies to every truck." },
    { g: "Truck components", k: "trailer", label: "Trailer", unit: "$", hi: 1e6, step: 1000, part: (d) => d.msrp.trailer || null, tip: "Dry-van or tank trailer. Class 7 box trucks have no trailer." },
    { g: "Truck components", k: "batt", label: "Battery pack", unit: "$/kWh", hi: 5000, step: 5, part: (d) => (d.size.battery_kwh > 0 ? d.msrp.battery / d.size.battery_kwh : null), tip: "Pack cost of all trucks with a battery, before markup: the study uses the same cells and the same cost per kWh in every truck. Replacement packs change by the same percentage." },
    { g: "Truck components", k: "fc", label: "Fuel-cell system", unit: "$/kW", hi: 5000, step: 5, pt: ["HFCET-350bar", "HFCET-700bar", "HFCET-cc", "PHFCET-350bar", "PHFCET-700bar", "PHFCET-cc"], part: (d) => d.msrp.engine_fc / d.size.engine_fc_kw, tip: "Fuel-cell system cost per kW, before markup. Replacement stacks change by the same percentage." },
    { g: "Truck components", k: "h2tank", label: "Hydrogen storage", unit: "% of study", hi: 1000, step: 5, ref: () => [100], tip: "On-board hydrogen tanks (350 bar, 700 bar, cryo-compressed), as a percentage of the study's cost." },
    { g: "Truck components", k: "engine", label: "Engine", unit: "% of study", hi: 1000, step: 5, ref: () => [100], tip: "Diesel, natural gas, methanol and ammonia engines, with transmission and aftertreatment, as a percentage of the study's cost. Replacement engines change by the same percentage." },
    { g: "Truck components", k: "motor", label: "Motor and power electronics", unit: "% of study", hi: 1000, step: 5, ref: () => [100], tip: "Electric motor, inverter and power electronics of electrified trucks, as a percentage of the study's cost." },
  ];
  const TRUCK_KEYS = ["kit", "glider", "trailer", "batt", "fc", "h2tank", "engine", "motor"];
  const avNow = () => Object.assign({}, DEFAULT.av, S.av || {});
  const avChanged = () => avSpec() != null;
  const costChanged = () => Object.keys(S.cost || {}).length > 0;
  const isHub = () => avNow().route === "hub" && S.vehicle === "c8van" && S.op.split("|")[0] === "ftl" && S.op.split("|")[2] === "Driverless";
  // links and saved files are not trusted
  function cleanAv() {
    const d = avNow(), o = {};
    o.route = d.route === "hub" ? "hub" : "dock"; o.loc = d.loc === "diesel" ? "diesel" : "same";
    o.plat = [0, 2, 3, 4, 5].includes(Number(d.plat)) ? Number(d.plat) : 0;
    o.gap = ["6.0", "12.0", "17.4", "58.1"].includes(String(d.gap)) ? String(d.gap) : DEFAULT.av.gap;
    for (const k in AV_NUM) { const v = Number(d[k]); o[k] = d[k] !== "" && d[k] != null && Number.isFinite(v) ? Math.max(AV_NUM[k][0], Math.min(AV_NUM[k][1], v)) : DEFAULT.av[k]; }
    S.av = {}; for (const k in DEFAULT.av) S.av[k] = o[k];
    const c = {};
    for (const x of COSTS) { const raw = S.cost && S.cost[x.k], v = Number(raw); if (raw != null && raw !== "" && Number.isFinite(v)) c[x.k] = Math.max(0, Math.min(x.hi, v)); }
    S.cost = c;
    cleanSta();
  }
  const platDrag = (n, gap) => (PLAT && PLAT.drag[n] ? PLAT.drag[n][gap] : 0);
  function avSpec() {
    const a = avNow(), o = {};
    if (a.route === "hub" && a.mi > 0) o.hub = { mi: a.mi, hr: a.ho / 60, fee: a.fee, loc: a.loc, mph: a.mph, emp: a.emp / 100 };
    if (a.plat > 0 && a.share > 0 && PLAT) o.plat = { x: platDrag(a.plat, a.gap), s: a.share / 100 };
    if (a.auto < 100) o.auto = a.auto / 100;
    return Object.keys(o).length ? o : null;
  }
  const truckCost = () => { const o = {}; for (const k of TRUCK_KEYS) if (S.cost && S.cost[k] != null) o[k] = S.cost[k]; return Object.keys(o).length ? o : null; };
  // price parts of a design at the user's costs (the study's when blank)
  const isFc = (pt) => /^P?HFCET/.test(pt);   // v114: and the plug-in fuel-cell trucks
  function costParts(d, pt, c) {
    const M = Object.assign({}, d.msrp), z = d.size, has = (k) => c[k] != null;
    if (has("glider")) M.glider = c.glider;
    if (has("trailer") && M.trailer > 0) M.trailer = c.trailer;
    if (has("batt") && z.battery_kwh > 0) M.battery = c.batt * z.battery_kwh;
    if (isFc(pt)) {
      if (has("fc") && z.engine_fc_kw > 0) M.engine_fc = c.fc * z.engine_fc_kw;
      if (has("h2tank")) M.fuel_storage *= c.h2tank / 100;
    } else if (has("engine")) M.engine_fc *= c.engine / 100;
    if (has("motor")) M.motor_pe *= c.motor / 100;
    return M;
  }
  const preOf = (M) => M.engine_fc + M.fuel_storage + M.motor_pe + M.battery + M.plug;
  // purchase price before taxes and replacement costs of a truck at the user's costs, for the cost engine (js/ops.js)
  function priceHook(src, c) {
    const r = src.a, d = VEH && designOfSrc(src), hasKit = r.role === "Driverless" || (r.role === "Driver(last-mile)" && r.cab === "cabless");
    const kit = hasKit ? (c.kit != null ? c.kit : KIT) * (c.x && c.x.kit ? c.x.kit.f : 1) - KIT : 0;
    const o = { cm: kit, pp: 0, gc: r.role === "Driverless" ? kit : 0, b: 1, f: 1, i: 1 };
    if (!d) return o;
    const A = d.msrp, B = costParts(d, r.pt, c), rat = (k) => (A[k] > 0 ? B[k] / A[k] : 1);
    if (c.x) { // component costs changed by the sensitivity analyses (js/sens.js)
      const m = (g) => window.SENS.partMult(r, g, c.x);
      B.battery *= m("b"); B.motor_pe *= m("m"); B.glider *= m("gl"); B.engine_fc *= m(isFc(r.pt) ? "f" : "e");
      if (isFc(r.pt)) B.fuel_storage *= m("s");
    }
    o.cm += B.glider - A.glider + B.trailer - A.trailer; o.pp = preOf(B) - preOf(A); // the engine adds the markup on the powertrain parts
    o.gc += B.glider - A.glider;
    o.b = rat("battery");
    if (isFc(r.pt)) o.f = rat("engine_fc"); else o.i = rat("engine_fc");
    return o;
  }
  const opsChanged = () => JSON.stringify(Object.assign({}, DEFAULT.ops, S.ops || {})) !== JSON.stringify(DEFAULT.ops);
  const meanRate = (R) => { const a = R.rate.slice(0, DS.meta.ownership_years); return a.reduce((p, v) => p + v, 0) / a.length / 1000; }; // MW, mean of the study's ten years
  const opsReady = () => !!(window.TruckOps && window.TruckOps.ready());
  function syncOps() { OPSV = opsReady() ? window.TruckOps.view(opsSpec()) : null; }
  // trucks of a scenario: study records (or, with o.range in miles, the same trucks at that design range), the user's own
  // truck, all moved to the current operating inputs, freight density and weight allowance
  // Plug-in and fuel-cell trucks have one battery (and electric range) for all loads. The study chose it for each freight density. For a mix of loads the
  // batteries of the weight-limited and the volume-limited truck are both costed over the whole mix, for one freight density of the user also that of
  // NMFC 85 freight, and the one with the lowest TA-TCO is kept: medium prices, median of the pathways, each design range by itself.
  const batteryChosen = (pt) => /^P?HFCET/.test(pt) || T.archPt(pt) === "PHET";
  function oneBattery(ds, rows, s, o) {
    if (!OPSV || batOn() || !(S.density === "mix" || S.density === "custom") || !o || o.density !== S.density || !rows.some((r) => r.pt !== "MY" && batteryChosen(r.pt))) return rows;
    const p = T.withDefaults(ds.meta, {}), at = (r) => r.pt + "|" + r.rng + "|" + r.succ, opt = new Map();
    const add = (list, k) => { for (const r of list) if (r.pt !== "MY" && batteryChosen(r.pt) && !r.opsNA) { const g = at(r); if (!opt.has(g)) opt.set(g, new Map()); const m = opt.get(g); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } };
    if (S.density === "custom") add(rows, "mid");
    for (const d of ["weight", "cube"]) { let q = T.selectRows(ds, s, Object.assign({}, o, { density: d })); if (o.range != null && o.range !== "best") q = atRange(q, Number(o.range)); add(q.map(OPSV), d); }
    const kept = new Map();
    for (const [g, m] of opt) {
      let best = null;
      for (const l of m.values()) { const c = T.wmedian(l.map((r) => T.rowCost(ds.meta, r, p, "m").total), l.map((r) => r.n)); if (!best || c < best[0]) best = [c, l]; }
      kept.set(g, best[1]);
    }
    const seen = new Set();
    return rows.flatMap((r) => { if (r.pt === "MY" || !batteryChosen(r.pt)) return [r]; const g = at(r); if (!kept.has(g)) return [r]; if (seen.has(g)) return []; seen.add(g); return kept.get(g); });
  }
  /* Switch "Battery of plug-in and fuel-cell trucks" (S.bat): study = the battery of the study's case (medium prices, median pathway; for the renewable diesels and e-diesel,
     which are not in the article, chosen at the medium price of that fuel in data/results.json); low = of every simulated battery of the case and design range
     (data/battery.json, loaded when first needed), the one with the lowest TA-TCO plus carbon cost under the user's inputs, for each pathway by itself. */
  let BATS = 0; // data/battery.json: 0 not loaded, 1 loading, 2 ready, -1 not available
  const batBlocked = () => { const a = avSpec(); return !!(a && (a.plat || a.hub)); }; // the other batteries have no runs behind a platoon or on hub legs
  const batOn = () => S.bat === "low" && BATS === 2 && opsReady() && !batBlocked();
  async function getBatteries() {
    if (BATS > 0 || !opsReady()) return;
    BATS = 1; let B = null;
    try { if (location.protocol !== "file:") { const q = await fetch("data/battery.json?v=117"); if (q.ok) B = await q.json(); } } catch (e) { /* read as a script below */ }
    if (!B) B = await new Promise((ok) => { const sc = Object.assign(document.createElement("script"), { src: "data/battery.js?v=117" }); sc.onload = () => ok(window.BATTERIES || null); sc.onerror = () => ok(null); document.head.appendChild(sc); });
    if (B) { window.TruckOps.addBatteries(B); if (VEH) for (const i in B.vehicles) VEH.designs[i] = B.vehicles[i]; BATS = 2; } else BATS = -1;
  }
  const loadBatteries = () => getBatteries().then(update);
  // the most that the study's battery adds to the TA-TCO of a plug-in truck of the article at the other pathways and price cases (rev12_build/scripts/battery_fixed.mjs)
  const BAT_MAX = { price: 12, any: 47 };
  function syncBattery() {
    const el = $("batSel"); if (!el) return;
    if (S.bat === "low" && BATS === 0 && opsReady()) loadBatteries();
    const no = batBlocked() || BATS < 0; el.disabled = no; el.value = no ? "study" : S.bat;
    $("batNote").textContent = BATS < 0 ? "The simulated batteries could not be loaded, so each truck keeps the study's battery." : batBlocked() ? "Study's battery only with platooning or hub-to-hub service: the other batteries were not simulated behind a platoon or on hub legs."
      : S.bat === "low" ? (BATS === 2 ? "Each truck uses the simulated battery with the lowest TA-TCO, carbon cost included, under your inputs. Each pathway and design range has its own battery. Between the article's design ranges, fewer batteries were simulated: those from the study's choice at the next shorter range to its choice at the next longer range." : "Loading the simulated batteries.")
      : `The study chose each battery at medium prices on the median pathway. With other prices, a plug-in truck can cost more than with its best battery: up to about ${BAT_MAX.price}% more in the low or high price case, and up to about ${BAT_MAX.any}% more with green hydrogen in the high price case.`;
  }
  let _bat = { k: "", m: new Map() }, choosing = false; // choosing: params() below selects trucks again (for the fuel-delivery truck, which keeps the study's battery)
  function lowBattery(ds, rows, s) {
    if (choosing || !batOn() || !rows.some((r) => r.pt !== "MY" && batteryChosen(r.pt))) return rows;
    const V = OPSV || ((r) => r), seen = rows.map(V).filter((r) => !r.opsNA); if (!seen.length) return rows;
    const k = JSON.stringify([S, s.id || s, s.density]) + (OPSV ? OPSV.key : ""); if (_bat.k !== k) _bat = { k, m: new Map() };
    let p = null; const cost = (r) => { const v = V(r); return v.opsNA ? Infinity : T.rowCost(ds.meta, v, p, p.priceCase).total + (p.carbonPrice > 0 ? p.carbonPrice * T.carbonGhg(ds.meta, v, p) / 1e6 : 0); };
    return rows.map((r) => {
      if (r.pt === "MY" || !batteryChosen(r.pt)) return r;
      let b = _bat.m.get(r); if (b) return b;
      if (!p) { choosing = true; try { p = Object.assign({}, params(s, seen), { tcoMode: "tatco" }); } finally { choosing = false; } }
      b = r; let c = cost(r) * (1 - 5e-4); for (const q of window.TruckOps.batteries(r)) { const v = cost(q); if (v < c) { b = q; c = v; } } // another battery only when it lowers the cost by more than 0.05%
      _bat.m.set(r, b); return b;
    });
  }
  function selRows(ds, s, o) {
    let rows = T.selectRows(ds, s, o);
    if (o && o.range != null && o.range !== "best") rows = atRange(rows, Number(o.range));
    rows = lowBattery(ds, rows, s);
    const mine = mineRows(ds, s, o);
    if (mine.length) rows = rows.concat(mine);
    const out = oneBattery(ds, OPSV ? rows.map(OPSV).filter((r) => !r.opsNA) : rows, s, o); // opsNA: no simulation behind a chosen setting (platoon, hub legs)
    return o && o.all ? out : stationOk(out, S.sta);
  }

  /* ---------------- replenishment infrastructure: maximum station spacing (miles) ----------------
     S.sta: spacing by energy carrier, null = no limit (the study). A design range is infeasible when the truck needs
     on-route replenishment in its cycle and the distance between replenishments (SI: usable storage over the energy per
     mile at full legal load; TruckOps.refuel) is below the spacing. As in the SI, the test is by powertrain and range:
     medians over the trucks of the selection. */
  const STA = [
    { k: "el", id: "staEl", lab: "Charging", low: "charging", opt: "Charging (BET)" }, { k: "h2", id: "staH2", lab: "Hydrogen", low: "hydrogen", opt: "Hydrogen (HFCET, PHFCET)" },
    { k: "meoh", id: "staMe", lab: "Methanol", low: "methanol", opt: "Methanol (MICET, MeOH-HET, MeOH-PHET)" }, { k: "nh3", id: "staNh3", lab: "Ammonia", low: "ammonia", opt: "Ammonia (AICET, NH3-HET, NH3-PHET)" },
    { k: "ng", id: "staNg", lab: "Natural gas", low: "natural gas", opt: "Natural gas (CNG)" }];
  const STA_MAX = 2000, STA_BENCH = { afir: { el: 37, h2: 124 }, afc: { el: 50, h2: 100 } };
  const staKey = (r) => { const pt = T.fuelPt(T.basePt(r)); return pt === "BET" ? "el" : /^HFCET/.test(pt) ? "h2" : pt === "MICET" ? "meoh" : pt === "AICET" ? "nh3" : /^CNG/.test(pt) ? "ng" : null; };
  const staOn = () => Object.values(S.sta || {}).some((v) => v > 0);
  const staSame = (b) => STA.every((x) => (S.sta[x.k] || null) === (b[x.k] || null));
  const staText = () => STA.filter((x) => S.sta[x.k] > 0).map((x) => `${x.low} ${fmt(S.sta[x.k], 0)} mi`).join(", ");
  function cleanSta() { // links and saved files are not trusted
    const d = S.sta && typeof S.sta === "object" ? S.sta : {}, o = {};
    for (const { k } of STA) { const v = Number(d[k]); o[k] = d[k] != null && d[k] !== "" && Number.isFinite(v) && v > 0 ? Math.min(STA_MAX, Math.max(1, v)) : null; }
    S.sta = o;
  }
  // powertrain and range -> { pt, rng, k, mi: distance between replenishments, stop: on-route replenishment needed }
  function reachOf(rows) {
    const g = new Map(), out = new Map(), med = (a) => T.wmedian(a, a.map(() => 1));
    if (!opsReady()) return out;
    for (const r of rows) {
      const k = staKey(r);
      if (!k || (S.tankRefuel && r.app === "Fuel Tanker")) continue; // the tanker replenishes at the stations it delivers to
      const q = window.TruckOps.refuel(r), id = r.pt + "|" + r.rng;
      if (!q || !Number.isFinite(q.mi)) continue;
      if (!g.has(id)) g.set(id, { pt: r.pt, rng: r.rng, k, d: [], s: [] });
      const x = g.get(id); x.d.push(q.mi); x.s.push(q.stop ? 1 : 0);
    }
    for (const [id, x] of g) out.set(id, { pt: x.pt, rng: x.rng, k: x.k, mi: med(x.d), stop: med(x.s) > 0 });
    return out;
  }
  const tooFar = (q, sta) => !!q && q.stop && sta[q.k] > 0 && q.mi < sta[q.k] - 1e-6;
  function stationOk(rows, sta) {
    if (!sta || !Object.values(sta).some((v) => v > 0) || !rows.length) return rows;
    const R = reachOf(rows);
    return rows.filter((r) => !tooFar(R.get(r.pt + "|" + r.rng), sta));
  }
  // the ranges the station spacing excludes in the current scenario, on every tab
  function drawStaNote(p) {
    const el = $("staNote");
    if (!el) return;
    el.hidden = !(SIMULATED && staOn());
    if (el.hidden) return;
    const all = rowsNow({ all: true }), R = reachOf(all), meta = DS.meta, pp = T.withDefaults(meta, p), G = T.optionRows(stationOk(all, S.sta), pp), used = [], none = [];
    for (const pt of [...T.PT_ORDER, "MY"]) {
      const q = [...R.values()].filter((x) => x.pt === pt), out = q.filter((x) => tooFar(x, S.sta)).sort((a, b) => a.rng - b.rng);
      if (!out.length) continue;
      const list = out.map((x) => `${fmt(x.rng, 0)} mi`).join(", "), c = G.has(pt) ? T.optionCost(meta, G.get(pt), pp, S.range) : null, nm = esc(ptLab(pt, null));
      if (c) used.push(`<b>${nm}</b>: ${list} excluded, ${fmt(c.range, 0)} mi used`); else none.push(`<b>${nm}</b>: infeasible at this station spacing (${list} excluded)`);
    }
    $("staNoteText").innerHTML = `<b>Maximum station spacing</b> (${staText()}). ` + (used.length || none.length ? [...none, ...used].join("; ") + "." : "No design range is excluded in this scenario.");
    annotateAcronyms($("staNoteText"));
  }
  function syncSta() {
    if (!$("staEl")) return;
    for (const x of STA) { if (document.activeElement !== $(x.id)) $(x.id).value = S.sta[x.k] == null ? "" : S.sta[x.k]; $(x.id).classList.toggle("changed", S.sta[x.k] != null); }
    $("staBench").querySelectorAll("button").forEach((b) => b.classList.toggle("on", staSame(STA_BENCH[b.dataset.sta] || {})));
  }
  function wireSta() {
    if (!$("staEl")) return;
    const set = (o) => { S.sta = o; cleanSta(); DAYH.key = null; DAYT.key = null; update(); };
    for (const x of STA) $(x.id).addEventListener("change", (e) => { const t = String(e.target.value).trim(); set(Object.assign({}, S.sta, { [x.k]: t === "" ? null : Number(t) })); e.target.value = S.sta[x.k] == null ? "" : S.sta[x.k]; });
    $("staBench").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && STA.some((x) => x.id === document.activeElement.id)) document.activeElement.blur(); if (b) set(Object.assign({}, DEFAULT.sta, b.dataset.sta === "none" ? {} : Object.assign({}, S.sta, STA_BENCH[b.dataset.sta]))); });
    $("staNoteGo").addEventListener("click", () => {
      const d = $("opsDetails"), b = $("mobileControlsToggle");
      if (b && $("controlsPanel").classList.contains("mobile-collapsed") && b.offsetParent) b.click();
      d.open = true;
      $("staEl").scrollIntoView({ block: "center" }); $("staEl").focus({ preventScroll: true });
    });
  }
  // the same trucks at design range X: the simulated ones where X was simulated, otherwise between two simulated ranges
  const atRange = (rows, X) => rows.filter((r) => r.rng === X).concat(opsReady() ? window.TruckOps.between(rows, X) : []);   // v107: the website-only trucks too
  // study and what-if cycle of one record (r), or null
  const opsCycle = (r, dock) => { if (!opsReady() || !r) return null; const s = opsSpec(); if (dock && s.av) s.av = Object.assign({}, s.av, { hub: null }); return window.TruckOps.cycleFor(r, s); };
  // the scenario's diesel truck (else its first truck) as the example shown under the Operations inputs
  function opsRef() {
    const rows = T.selectRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success });
    const o = Object.assign({}, DEFAULT.ops, S.ops || {}), chg = o.mw != null || o.depotKw != null || o.cFast != null || o.cSlow != null; // chargers: show the battery truck
    const r = (chg && rows.find((x) => x.pt === "BET")) || rows.find((x) => x.pt === "DICET" && x.pw === "Diesel (AEO)") || rows.find((x) => x.pt === "DICET") || rows[0];
    const c = opsCycle(r, true);
    return c ? Object.assign(c, { r }) : null;
  }
  function syncOpsUi() {
    if (!$("opsLoad")) return;
    const o = Object.assign({}, DEFAULT.ops, S.ops || {}), pc = (v) => Math.round(v * 100);
    const c = opsRef(), R = c && c.R, dur = (h) => (h > 0.0005 ? durTxt(h) : "0 min");
    const out = (id, v, get) => {
      $(id).value = pc(v);
      $(id + "Out").textContent = `${pc(v)}%` + (c ? ` · ${dur(get(c.b))}` + (Math.abs(v - 1) > 1e-9 ? ` (study ${dur(get(c.a))})` : "") : "");
    };
    out("opsLoad", o.load, (x) => x.tLoad);
    out("opsUnload", o.unload, (x) => x.tUnload / Math.max(1, x.m || 1));
    out("opsDwell", o.dwell, (x) => x.tDwell);
    $("opsDisp").value = pc(o.dispatch); $("opsDispOut").textContent = `${pc(o.dispatch)}%`;
    $("opsStops").value = o.stops == null ? "" : o.stops;
    $("opsToh").value = o.tohMin == null ? "" : o.tohMin;
    $("opsDepot").value = o.depotKw == null ? "" : o.depotKw;
    $("opsMw").value = o.mw == null ? "" : o.mw;
    $("opsCf").value = o.cFast == null ? "" : o.cFast;
    $("opsCs").value = o.cSlow == null ? "" : o.cSlow;
    { // study megawatt charger: ownership average of the scenario's battery truck (else from the anchors)
      const rb = c && c.r ? T.selectRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success }).find((x) => x.pt === "BET") : null;
      const cb = rb ? opsCycle(rb) : null;
      const mwAvg = cb && cb.R.rate ? meanRate(cb.R) : 0;
      $("opsMw").placeholder = mwAvg > 0 ? `study: ${fmt(mwAvg, 2)} (average)` : "study: 1 MW (2030) to 3.75 MW (2050)";
      $("opsCf").placeholder = cb && cb.R.C > 0 ? `study: ${fmt(cb.R.pf / cb.R.C, 2)}` : "study: 1.5 (2030) to 2.0 (2040)";
      $("opsCs").placeholder = cb && cb.R.C > 0 ? `study: ${fmt(cb.R.ps / cb.R.C, 2)}` : "study: 0.5";
    }
    $("opsStops").placeholder = R ? (R.lin ? "point-to-point: not used" : `study: ${R.m}`) : "study";
    $("opsToh").placeholder = R ? `study: ${fmt(R.toh * 60, 0)}` : "study";
    $("opsDepot").placeholder = `study: ${R ? fmt(R.dep, 0) : 250}`;
    const ex = c ? `${((T.PT_NAME && T.PT_NAME[c.r.pt]) || c.r.pt).toLowerCase()} truck (${c.r.pt}, ${c.r.rng}-mi design)` : "";
    $("opsScope").textContent = !opsReady() ? "Loading the duty-cycle data…" : c ? `Times shown for the ${ex} in this scenario.` : "No duty-cycle data for this scenario: these inputs do not change it.";
    let note = "";
    if (c && opsChanged()) {
      const a = c.a, b = c.b, pct = (x, y) => (y > 0 ? `${x >= y ? "+" : "−"}${fmt(Math.abs(100 * (x / y - 1)), 1)}%` : "–");
      note = `<span class="ops-on">Operations changed.</span> The ${esc(ex)}: ${durTxt(b.tDuty)} per cycle (study ${durTxt(a.tDuty)}), ` +
        `${fmt(b.n, 0)} cycles a year (study ${fmt(a.n, 0)}), ton-miles a year ${pct(b.tmYr, a.tmYr)}` +
        (b.nStop !== a.nStop ? `, ${b.nStop} en-route ${b.nStop === 1 ? "stop" : "stops"} per cycle (study ${a.nStop})` : "") + "." +
        " The results update for every truck after Calculate.";
    }
    $("opsNote").innerHTML = note;
    $("opsNote").hidden = !note;
  }
  function wireOps() {
    wireSta();
    if (!$("opsLoad")) return;
    const set = (k, v) => { S.ops = Object.assign({}, DEFAULT.ops, S.ops || {}, { [k]: v }); DAYH.key = null; DAYT.key = null; update(); };
    for (const [id, k] of [["opsLoad", "load"], ["opsUnload", "unload"], ["opsDwell", "dwell"], ["opsDisp", "dispatch"]])
      $(id).addEventListener("input", (e) => set(k, Number(e.target.value) / 100));
    for (const [id, k, lo, hi, int] of [["opsStops", "stops", 1, 20, true], ["opsToh", "tohMin", 0, 120, false], ["opsDepot", "depotKw", 10, 2000, false], ["opsMw", "mw", 0.1, 10, false], ["opsCf", "cFast", 0.1, 6, false], ["opsCs", "cSlow", 0.05, 6, false]])
      $(id).addEventListener("change", (e) => {
        const t = String(e.target.value).trim();
        let v = t === "" ? null : Number(t);
        if (v != null && !Number.isFinite(v)) v = null;
        if (v != null) { v = Math.min(hi, Math.max(lo, v)); if (int) v = Math.round(v); }
        set(k, v);
      });
    $("opsReset").addEventListener("click", () => { S.ops = JSON.parse(JSON.stringify(DEFAULT.ops)); S.sta = Object.assign({}, DEFAULT.sta); DAYH.key = null; DAYT.key = null; update(); });
  }
  /* ---------------- driverless operation: controls ---------------- */
  function avText(short) { // the settings in words, for the banner
    const a = avNow(), o = [];
    if (S.op.split("|")[2] !== "Driverless") return "";
    if (isHub() && a.mi > 0) o.push(`hub-to-hub, hubs ${fmt(a.mi, 0)} mi from the docks`);
    if (S.op.split("|")[1] !== "cabless" && a.auto < 100) o.push(`${fmt(a.auto, 0)}% of trips without a driver on board`);
    if (a.plat > 0 && S.vehicle !== "c7box") o.push(`${a.plat}-truck platoons`);
    return o.join(" · ");
  }
  function syncAv() {
    if (!$("avBox")) return;
    const a = avNow(), [log, cab, role] = S.op.split("|"), dl = role === "Driverless", c8 = S.vehicle !== "c7box", hubOk = S.vehicle === "c8van" && log === "ftl", O = window.TruckOps;
    $("avBox").hidden = !dl;
    if (!dl) return;
    const put = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
    $("avRouteWrap").hidden = !hubOk; $("avRoute").value = hubOk ? a.route : "dock";
    $("avHub").hidden = !isHub();
    for (const k of ["mi", "ho", "fee", "mph", "emp"]) { put("av_" + k, a[k]); $("av_" + k).classList.toggle("changed", a[k] !== DEFAULT.av[k]); }
    $("av_loc").value = a.loc;
    $("avAutoWrap").hidden = cab === "cabless"; $("avAuto").value = a.auto; $("avAutoOut").textContent = `${fmt(a.auto, 0)}%`;
    $("avAutoNote").hidden = cab === "cabless";
    $("avAutoNote").textContent = a.auto >= 100 ? "Every trip runs without a driver on board (study)." :
      `${a.auto > 0 ? fmt(100 - a.auto, 0) + "% of the trips have" : "Every trip has"} a driver on board, paid for all on-duty hours and limited by hours of service; the truck keeps the autonomy kit.`;
    $("avPlatWrap").hidden = !c8; $("avPlat").value = String(a.plat);
    $("avPlatBox").hidden = !c8 || !(a.plat > 0);
    $("avGap").value = a.gap; $("avShare").value = a.share; $("avShareOut").textContent = `${fmt(a.share, 0)}%`;
    const rows = opsReady() ? T.selectRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success }) : [];
    if (c8 && a.plat > 0 && PLAT) {
      const x = platDrag(a.plat, a.gap), sp = opsSpec(), hub = !!(sp.av && sp.av.hub);
      const keep = OPSV; let shown = []; // the trucks of the results under the settings on the page, before their operations inputs
      if (opsReady()) try { syncOps(); shown = rowsNow().map((r) => r._o || r); } finally { OPSV = keep; }
      const m = Object.entries(O.platSaved(shown, sp)).map(([pt, v]) => [pt, 100 * v]).sort((p, q) => p[1] - q[1]), n = m.length - 1; // the powertrains shown on the page
      $("avPlatNote").textContent = `Platoon-average drag reduction ${fmt(100 * x, 0)}% on platooned miles` + (a.plat > 3 ? " (extrapolated from three trucks)" : "") +
        (n >= 0 && sp.av && sp.av.plat ? `. ${hub ? "On the miles between the hubs" : "Averaged over the whole route"}, a truck at its legal gross weight uses ${fmt(m[0][1], 1)}% (${T.PT_LABEL[m[0][0]]})${n > 0 ? ` to ${fmt(m[n][1], 1)}% (${T.PT_LABEL[m[n][0]]})` : ""} less energy per mile` + (m.some(([pt]) => O.arch(pt) === "PHET") ? " (plug-in trucks: fuel and electricity together)." : ".") : ".");
      annotateAcronyms($("avPlatNote"));
    }
    if (isHub()) {
      const r = rows.find((q) => q.pt === "DICET" && q.pw === "Diesel (AEO)") || rows[0], R = r && O.inputs({ a: r }, {});
      if (R) {
        const x = O.hubMi(R.Do, a), vw = O.view(opsSpec()), v = vw ? vw(r) : r, n = v.hub && v.hub.perTruck;
        $("avHubNote").textContent = `One-way trip of ${fmt(R.Do, 0)} mi: ${fmt(R.Do - 2 * x, 0)} mi driverless between hubs and ${fmt(2 * x, 0)} mi by local trucks with a driver` + (x < a.mi ? ` (the hub distance is limited to ${fmt(x, 0)} mi on this route)` : "") + (n ? `; about ${fmt(n, 1)} local trucks per driverless truck (${T.PT_LABEL[r.pt]}).` : ".");
        annotateAcronyms($("avHubNote"));
      }
    }
    $("avReset").hidden = JSON.stringify(a) === JSON.stringify(DEFAULT.av);
  }
  function syncCosts() {
    if (!$("costInputs")) return;
    if (!$("costInputs").children.length) return;
    const rows = T.selectRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success });
    for (const x of COSTS) {
      const el = $("cost_" + x.k), u = S.cost[x.k];
      let ref = x.ref ? x.ref() : [];
      if (x.part && VEH) ref = rows.filter((r) => !x.pt || x.pt.includes(r.pt)).map((r) => { const d = designRaw(r); return d ? x.part(d) : null; }).filter((v) => v > 0);
      const lo = Math.min(...ref), hi = Math.max(...ref), dg = x.unit === "$/mi" || x.unit === "$/h" ? 2 : 0;
      el.placeholder = !ref.length ? "not used here" : fmt(lo, dg) === fmt(hi, dg) ? fmt(lo, dg) : `${fmt(lo, dg)}–${fmt(hi, dg)}`;
      if (document.activeElement !== el) el.value = u == null ? "" : u;
      el.classList.toggle("changed", u != null);
    }
    // tolls carry the hub hand-over fee
    const t = T.COST_COMPONENTS.find(([k]) => k === "toll"); if (t) t[1] = isHub() && avNow().fee > 0 ? "Tolls and hub fees" : "Tolls";
  }
  function wireAv() {
    if (!$("avBox")) return;
    const redo = () => { DAYH.key = null; DAYT.key = null; update(); };
    const set = (k, v) => { S.av = Object.assign(avNow(), { [k]: v }); redo(); };
    for (const [id, k, num] of [["avRoute", "route"], ["av_loc", "loc"], ["avPlat", "plat", 1], ["avGap", "gap"]]) $(id).addEventListener("change", (e) => set(k, num ? Number(e.target.value) : e.target.value));
    for (const k of ["mi", "ho", "fee", "mph", "emp"]) $("av_" + k).addEventListener("change", (e) => { const t = e.target.value; e.target.blur(); set(k, t === "" ? DEFAULT.av[k] : Number(t)); });
    for (const [id, k] of [["avAuto", "auto"], ["avShare", "share"]]) $(id).addEventListener("input", (e) => set(k, Number(e.target.value)));
    $("avReset").addEventListener("click", () => { S.av = JSON.parse(JSON.stringify(DEFAULT.av)); redo(); });
    let g = "";
    $("costInputs").innerHTML = COSTS.map((x) => `${x.g !== g ? `<h4 class="cost-grp">${(g = x.g)}</h4>` : ""}<label class="mine-in"><span>${x.label}<button type="button" class="info" data-tip="${x.tip}" aria-label="About: ${x.label}"><svg class="ico" aria-hidden="true"><use href="#i-info"/></svg></button></span><input type="number" id="cost_${x.k}" min="0" step="any" inputmode="decimal" aria-label="${x.label}, ${x.unit}"><em>${x.unit}</em></label>`).join("");
    for (const x of COSTS) $("cost_" + x.k).addEventListener("change", (e) => {
      const t = e.target.value; e.target.blur();
      S.cost = Object.assign({}, S.cost); if (t === "") delete S.cost[x.k]; else S.cost[x.k] = Number(t);
      redo();
    });
    $("costReset").addEventListener("click", () => { S.cost = {}; redo(); });
    if (window.TruckOps) window.TruckOps.hooks.price = priceHook;
  }
  /* ---------------- the user's own truck ----------------
     S.mine = { on, v: vehicle, arch: general powertrain (MINE_ARCH), fs: its fuel and storage (a study powertrain that
     uses that fuel, or "other": the user's own fuel), pw: the fuel's pathway, cf: the user's own fuel { name, unit,
     lhv: MJ per unit (lower heating value), wtt, ttw: g CO2e/MJ } when fs is "other", rng: design range, name, and what
     the user knows about it (null = same as the truck it starts from): price ($ before taxes), energy (fuel use), elec
     (grid kWh/mi, plug-ins), store (tank, or battery for a battery truck), bat (plug-in battery, kWh), pay (lb),
     fuel (price), mw, disp (refueling rate, fuel units per minute) }. pt (the study truck it runs as) and bpw (that truck's pathway) are derived.
     It is a copy of the study's truck of the same kind in each scenario of that vehicle, with these numbers, run through
     the duty-cycle engine, and appears as one more powertrain, "MY". With the user's own fuel it keeps that truck's
     operation, maintenance and parts, and takes the fuel's price (flat in 2024$) and emission factors. */
  const mineOn = () => !!(S.mine && S.mine.on);
  const MINE_NUM = { price: [1000, 5e6], energy: [0.01, 1000], elec: [0.01, 50], store: [1, 100000], bat: [1, 5000], disp: [0.01, 100000], pay: [500, 120000], fuel: [0, 100000], mw: [0.01, 10], rng: [50, 2000] };
  // general powertrains: key, label, the study trucks whose fuels it offers, the study truck it runs as with its own fuel
  const MINE_ARCH = [
    ["ice", "Internal-combustion engine (ICE)", ["DICET", "CNG-ICET", "MICET", "AICET"], "DICET"],
    ["hev", "ICE hybrid", ["HET", "CNG-HET", "MeOH-HET", "NH3-HET"], "HET"],
    ["phev", "ICE plug-in hybrid", ["PHET", "MeOH-PHET", "NH3-PHET", "CNG-PHET"], "PHET"],
    ["bev", "Battery electric", ["BET"], "BET"],
    ["fch", "Fuel-cell hybrid", ["HFCET-350bar", "HFCET-700bar", "HFCET-cc"], "HFCET-350bar"],
    ["fcp", "Fuel-cell plug-in hybrid", ["PHFCET-350bar", "PHFCET-700bar", "PHFCET-cc"], "PHFCET-350bar"],
  ];
  const MINE_FUEL = { DICET: "Diesel and drop-in fuels", HET: "Diesel and drop-in fuels", PHET: "Diesel and grid electricity", BET: "Grid electricity",
    "CNG-ICET": "Natural gas (CNG, RNG)", "CNG-HET": "Natural gas (CNG, RNG)", MICET: "Methanol", AICET: "Ammonia",
    "HFCET-350bar": "Hydrogen, 350-bar tank", "HFCET-700bar": "Hydrogen, 700-bar tank", "HFCET-cc": "Hydrogen, cryo-compressed tank", other: "Other fuel (enter its properties)",
    // v108: the methanol and ammonia hybrids (main text) and the three fuel plug-in hybrids (Supplementary Information)
    "MeOH-HET": "Methanol (hybrid)", "NH3-HET": "Ammonia (hybrid)", "MeOH-PHET": "Methanol and grid electricity",
    "NH3-PHET": "Ammonia and grid electricity", "CNG-PHET": "Natural gas (CNG, RNG) and grid electricity",
    "PHFCET-350bar": "Hydrogen, 350-bar tank, and grid electricity", "PHFCET-700bar": "Hydrogen, 700-bar tank, and grid electricity", "PHFCET-cc": "Hydrogen, cryo-compressed tank, and grid electricity" };
  const PT_ARCH = { DICET: "ice", "CNG-ICET": "ice", MICET: "ice", AICET: "ice", HET: "hev", "CNG-HET": "hev", "MeOH-HET": "hev", "NH3-HET": "hev", PHET: "phev", "MeOH-PHET": "phev", "NH3-PHET": "phev", "CNG-PHET": "phev", "PHFCET-350bar": "fcp", "PHFCET-700bar": "fcp", "PHFCET-cc": "fcp", BET: "bev", "HFCET-350bar": "fch", "HFCET-700bar": "fch", "HFCET-cc": "fch" };
  const CF_UNIT = { kg: "kg", gal: "gal", L: "L" };
  // an own fuel's tank: one of the study's tanks, its manufacturing emissions per kWh stored (hardware mass x the GREET 2 factor of its material)
  const MINE_TANK = { DICET: "Diesel tank (steel, unpressurized)", MICET: "Methanol tank (steel, unpressurized)", AICET: "Ammonia tank (steel pressure vessel)",
    "CNG-ICET": "Natural gas tank (250 bar, carbon-fiber composite)", "HFCET-350bar": "Hydrogen tank (350 bar, carbon-fiber composite)",
    "HFCET-700bar": "Hydrogen tank (700 bar, carbon-fiber composite)", "HFCET-cc": "Cryo-compressed hydrogen tank (as the 700-bar tank)" };
  const CF_NUM = { lhv: [0.1, 200], wtt: [-500, 2000], ttw: [0, 2000] };
  // a liquid fuel is dispensed at a 40 gal/min diesel pump's energy flow (the study's methanol and ammonia rates: volumetric-LHV scaling), kWh/min
  const liqKwhMin = () => 40 * DSL_KWH_GAL;
  const archOf = (k) => MINE_ARCH.find((a) => a[0] === k);
  const plugIn = (M) => M.arch === "phev" || M.arch === "fcp";
  const hasPt = (v, p) => recsOf(v).some((r) => r.pt === p);
  const mineArchs = (v) => MINE_ARCH.filter(([, , fs, base]) => hasPt(v, base) && fs.some((p) => hasPt(v, p)));
  const mineFss = (v, arch) => archOf(arch)[2].filter((p) => hasPt(v, p)).concat(arch === "bev" ? [] : ["other"]);
  const mineFuelKind = (M) => (M.fs !== "other" && isFc(M.fs) ? "hydrogen" : "other");
  const mineKind = (M) => `${archOf(M.arch)[1]}, ${M.fs === "other" ? (M.cf.name || "own fuel").toLowerCase() : MINE_FUEL[M.fs].toLowerCase()}`;
  const num = (x, lim) => { const v = x === "" || x == null ? null : Number(x); return v !== null && Number.isFinite(v) ? Math.max(lim[0], Math.min(lim[1], v)) : null; };
  function cleanCf(c) {
    c = c && typeof c === "object" ? c : {};
    const o = { name: String(c.name == null ? "" : c.name).replace(/[<>&"'`\\|]/g, "").trim().slice(0, 24), unit: CF_UNIT[c.unit] ? c.unit : "kg", st: c.st === "gas" ? "gas" : "liq", tank: MINE_TANK[c.tank] ? c.tank : null };
    for (const k in CF_NUM) o[k] = num(c[k], CF_NUM[k]);
    return o;
  }
  // links and files are not trusted: names lose markup characters, numbers are numbers, powertrains exist
  function cleanMine(M) {
    if (!M || typeof M !== "object") return null;
    const v = VEHICLES[M.v] ? M.v : S.vehicle;
    const o = { on: !!M.on, v, name: String(M.name == null ? "My truck" : M.name).replace(/[<>&"'`\\|]/g, "").trim().slice(0, 24) || "My truck" };
    let arch = M.arch, fs = M.fs;
    if (!archOf(arch)) { const p = DS.levels.pt.includes(M.pt) ? M.pt : "BET"; arch = PT_ARCH[p] || "bev"; fs = p; } // a link from before the general powertrains
    if (arch === "fcp" && /^HFCET/.test(fs)) fs = "P" + fs; // a link from before the plug-in fuel-cell trucks
    const as = mineArchs(v).map((a) => a[0]);
    if (!as.includes(arch)) arch = as.includes("bev") ? "bev" : as[0];
    const fss = mineFss(v, arch);
    if (!fss.includes(fs)) fs = fss[0];
    Object.assign(o, { arch, fs, pt: fs === "other" ? archOf(arch)[3] : fs });
    const pws = fs === "other" ? [] : minePws(v, fs);
    o.pw = pws.includes(M.pw) ? M.pw : pws[0] || null;
    o.bpw = fs === "other" ? minePws(v, o.pt)[0] : o.pw;
    o.cf = fs === "other" ? cleanCf(M.cf) : null;
    for (const k in MINE_NUM) o[k] = num(M[k], MINE_NUM[k]);
    if (!plugIn(o)) o.elec = o.bat = null;
    if (o.pt === "BET") o.disp = null;
    if (o.rng != null) o.rng = Math.round(o.rng / RANGE_STEP) * RANGE_STEP;
    return o;
  }
  const minePws = (v, pt) => { const w = uniq(recsOf(v).filter((r) => r.pt === pt).map((r) => r.pw)), o = PRICES.map((d) => d.series.split("|")[1]);
    return w.sort((a, b) => o.indexOf(a) - o.indexOf(b)); };
  // units of the boxes by fuel: energy use, storage (kWh per unit), fuel price (PRICES entry)
  function mineUnits(M) {
    if (M.fs === "other") {
      const u = M.cf.unit, k = M.cf.lhv != null ? M.cf.lhv / 3.6 : NaN;
      return { def: null, fuelU: `$/${u}`, fuelName: "Fuel price at the pump", eU: `mi/${u}`, e: (v) => k / v, sU: u, sK: k, sName: "Tank size", eD: 2 };
    }
    const fp = M.pt, h2 = isFc(fp); // the study truck whose fuel it uses
    const def = PRICES.find((d) => (fp === "BET" ? d.k === "electricity" : d.series.split("|")[1] === (fp === "PHET" ? "Diesel (AEO)" : M.pw)));
    const U = { def, fuelU: def ? def.unit : "", fuelName: fp === "BET" ? "Electricity price (depot)" : "Fuel price at the pump" };
    if (fp === "BET") return Object.assign(U, { eU: "kWh/mi", e: (v) => v, sU: "kWh", sK: 1, sName: "Battery size", eD: 2 });
    if (h2) return Object.assign(U, { eU: "mi/kg", e: (v) => H2_KWH_PER_KG / v, sU: "kg", sK: H2_KWH_PER_KG, sName: "Hydrogen tank size", eD: 2 });
    const gal = ["DICET", "HET", "PHET"].includes(fp);
    return Object.assign(U, { eU: gal ? "mi/gal" : "mi per diesel-gal. equivalent", e: (v) => DSL_KWH_GAL / v, sU: gal ? "gal" : "diesel-gal. equivalent", sK: DSL_KWH_GAL, sName: "Tank size", eD: 2 });
  }
  // what must be entered before the truck can be shown (no study value exists for it)
  function mineNeed(M) {
    const need = [];
    if (M.fs === "other") {
      for (const [k, l] of [["lhv", "the fuel's energy content"], ["wtt", "its well-to-tank emissions"], ["ttw", "its tailpipe emissions"]]) if (M.cf[k] == null) need.push(l);
      if (M.fuel == null) need.push("its price");
      if (M.energy == null) need.push("fuel use");
      if (M.cf.st === "gas" && M.disp == null) need.push("the refueling rate");
      if (!M.cf.tank || !hasPt(M.v, M.cf.tank)) need.push("the tank type");
    }
    return need;
  }
  const MINE_REQ = (M) => new Set([...(M.fs === "other" ? ["energy", "fuel", ...(M.cf.st === "gas" ? ["disp"] : [])] : [])]);
  // the user's own fuel as a price series of its own: $ per kWh, the same in every year and price case (2024$)
  function cfSeries(M) {
    const p = M.fuel / (M.cf.lhv / 3.6), key = `own|${p.toPrecision(10)}`, PS = DS.meta.price_series_usd_per_kwh, PV = DS.meta.price_pv_sum_usd_per_kwh;
    if (!PS[key]) {
      PS[key] = Object.fromEntries(Object.keys(PS["diesel|Diesel (AEO)"]).map((y) => [y, [p, p, p]]));
      let a = 0;
      for (let t = 1; t <= DS.meta.ownership_years; t++) a += Math.pow(1 + DS.meta.discount_rate, -t);
      if (PV) PV[key] = Object.fromEntries(Object.keys(PV["diesel|Diesel (AEO)"]).map((y) => [y, [p * a, p * a, p * a]]));
    }
    return key;
  }
  const donKey = (q) => [q.t, q.y, q.duty, q.app, q.log, q.cab, q.role, q.rest, q.dens, q.nfit, q.succ].join("|");
  let _tnk = null;
  function tankPerKwh(r, pt, X) {
    if (!_tnk || _tnk.recs !== DS.recs) {
      _tnk = { recs: DS.recs, m: new Map() };
      for (const q of DS.recs) if (MINE_TANK[q.pt] && q.v_fuel_storage != null) { const k = donKey(q) + "|" + q.pt; if (!_tnk.m.has(k)) _tnk.m.set(k, []); _tnk.m.get(k).push(q); }
    }
    const L = _tnk.m.get(donKey(r) + "|" + pt);
    if (!L) return null;
    const same = L.filter((q) => q.regime === r.regime), C = same.length ? same : L, q = C.reduce((a, w) => (Math.abs(w.rng - X) < Math.abs(a.rng - X) ? w : a));
    const b = window.TruckOps.mineBase(q, null, null);
    return b && b.R.C > 0 ? q.v_fuel_storage * q.tm_yr / b.R.C : null;
  }
  const _mine = new Map();
  function mineRows(ds, s, o) {
    if (!mineOn() || !opsReady() || (o && o.pts && !o.pts.includes("MY"))) return [];
    const M = S.mine, O = window.TruckOps, U = mineUnits(M);
    if (vehicleOf(s) !== M.v || mineNeed(M).length) return [];
    const cf = M.fs === "other", ser = cf ? cfSeries(M) : null;
    const fx = cf ? 1 : M.fuel != null && U.def ? M.fuel / paperPrice(U.def, s.year, S.priceCase) : null, seen = new Set(), out = [];
    for (const r of T.selectRows(ds, s, Object.assign({}, o, { pts: [M.pt], pathways: [M.bpw] }))) {
      const k = O.tierKey(r), ck = [k, JSON.stringify(M), fx].join("|");
      if (seen.has(k)) continue;
      seen.add(k);
      let x = _mine.get(ck);
      if (!x) {
        const pay = M.pay != null ? M.pay / 2000 : null, b = O.mineBase(r, M.rng, pay);
        if (!b) continue;
        const own = { id: ck, payloadT: pay, mw: M.pt === "BET" ? M.mw : null, fuelX: fx };
        if (plugIn(M)) {
          if (M.energy != null) own.fuX = U.e(M.energy) / b.kwhF;
          if (M.elec != null) own.elX = M.elec / b.kwhE;
          if (M.store != null) own.storeX = M.store * U.sK / b.R.Cf;
          if (M.bat != null) { own.cX = own.batX = M.bat / b.R.C; own.ess = b.R.rb * own.cX; } // replacement battery and its manufacturing
        } else {
          if (M.energy != null) own.energyX = U.e(M.energy) / b.kwhMi;
          if (M.store != null) own.storeX = M.store * U.sK / b.R.C;
          if (own.storeX && M.pt === "BET") { own.ess = b.R.rb * own.storeX; own.batX = own.storeX; }
        }
        if (M.price != null) { own.price = M.price; own.priceX = M.price / b.R.cm; }
        if (M.disp != null && M.pt !== "BET") own.rateKw = M.disp * U.sK * 60;
        else if (cf) own.rateKw = liqKwhMin() * 60; // a gas has no estimate: its rate is required
        if (cf) own.fo = { ser, cfu: true, g: { w: 3.6 * (M.cf.wtt + M.cf.ttw), t: 3.6 * M.cf.ttw, d: 0, dd: 0, s: 0 } };
        const tk = M.store != null ? M.store * U.sK : plugIn(M) ? b.R.Cf : b.R.C; // the tank, kWh
        if (cf) { // the chosen study tank's emissions per kWh, times this tank
          const e = tankPerKwh(r, M.cf.tank, b.rng);
          if (e == null) continue;
          own.fo.vc = Object.assign(own.fo.vc || {}, { v_fuel_storage: e * tk });
        } else if (M.store != null) own.tankX = own.storeX; // a larger tank of the same kind
        x = O.mineOf(r, M.rng, own);
        if (_mine.size > 3000) _mine.clear();
        _mine.set(ck, x);
      }
      if (!x.opsNA) out.push(x);
    }
    return out;
  }
  // the copied truck's own numbers in this scenario (No Program and Program Success averaged), for the gray hints;
  // boxes the user must fill (no study value) get none
  function mineHints(M) {
    if (!opsReady()) return null;
    const O = window.TruckOps, rows = T.selectRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success, pts: [M.pt], pathways: [M.bpw] });
    if (!rows.length) return null;
    const bs = [...new Map(rows.map((r) => [O.tierKey(r), r])).values()].map((r) => O.mineBase(r, M.rng, null)).filter(Boolean);
    if (!bs.length) return null;
    const avg = (f) => bs.reduce((a, b) => a + f(b), 0) / bs.length, U = mineUnits(M), pi = plugIn(M);
    const m = tiersFor(recsOf(S.vehicle, S.duty))[M.pt] || [];
    const h = { price: avg((b) => b.R.cm), energy: U.e(avg((b) => (pi ? b.kwhF : b.kwhMi))), elec: pi ? avg((b) => b.kwhE) : NaN, store: avg((b) => (pi ? b.R.Cf : b.R.C)) / U.sK,
      bat: pi ? avg((b) => b.R.C) : NaN, pay: avg((b) => b.R.Pw) * 2000, fuel: U.def ? paperPrice(U.def, S.year, S.priceCase) : NaN, mw: avg((b) => meanRate(b.R)), rng: bs[0].rng, tiers: m };
    h.disp = M.pt === "BET" ? NaN : M.fs === "other" ? liqKwhMin() / U.sK : meanRate(bs[0].R) * 1000 / (U.sK * 60);
    for (const k of MINE_REQ(M)) h[k] = NaN;
    return h;
  }
  const MINE_BOX = ["price", "energy", "elec", "store", "bat", "disp", "pay", "fuel", "mw"];
  const CF_BOX = ["name", "unit", "st", "tank", "lhv", "wtt", "ttw"];
  function syncMine() {
    if (!$("mineOn")) return;
    if (S.mine) S.mine = cleanMine(S.mine);
    const M = S.mine, on = mineOn(), here = M && M.v === S.vehicle;
    T.PT_LABEL.MY = T.PT_NAME.MY = M ? M.name : "My truck";
    $("mineOn").checked = on;
    $("mineBody").hidden = !on;
    if (!on) return;
    $("mineElse").hidden = here;
    $("mineForm").hidden = !here;
    if (!here) { $("mineElseText").textContent = `${M.name} is set up as a ${VEHICLES[M.v].label}, so it is not shown for this vehicle.`; return; }
    fillSelect($("minePt"), mineArchs(S.vehicle).map(([k, l]) => [k, l]), M.arch);
    const fss = mineFss(S.vehicle, M.arch), cf = M.fs === "other", pi = plugIn(M);
    fillSelect($("mineFs"), fss.map((p) => [p, MINE_FUEL[p]]), M.fs);
    $("mineFsWrap").hidden = fss.length < 2;
    const pws = cf ? [] : minePws(S.vehicle, M.fs);
    fillSelect($("minePw"), pws.map((w) => [w, (PRICES.find((d) => d.series.split("|")[1] === w) || { name: PW_TIP[w] || w }).name]), M.pw);
    $("minePwWrap").hidden = pws.length < 2;
    $("mineCf").hidden = !cf;
    const U = mineUnits(M), h = mineHints(M), req = MINE_REQ(M), set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v == null ? "" : v; };
    set("mineName", M.name);
    if (cf) {
      fillSelect($("mineCf_tank"), [["", "Choose (required)"]].concat(Object.keys(MINE_TANK).filter((p) => hasPt(M.v, p)).map((p) => [p, MINE_TANK[p]])), M.cf.tank || "");
      $("mineCf_tank").classList.toggle("changed", !!M.cf.tank);
      for (const k of CF_BOX) set("mineCf_" + k, M.cf[k]);
      $("mineCfU_lhv").textContent = `MJ/${M.cf.unit}`;
      for (const k of ["lhv", "wtt", "ttw"]) { $("mineCf_" + k).placeholder = "required"; $("mineCf_" + k).classList.toggle("changed", M.cf[k] != null); }
    }
    for (const k of MINE_BOX.concat("rng")) set("mine_" + k, M[k]);
    const unit = { price: "$, before taxes", energy: U.eU, elec: "kWh/mi", store: U.sU, bat: "kWh", disp: `${U.sU}/min`, pay: "lb", fuel: U.fuelU, mw: "MW" };
    for (const k of MINE_BOX) $("mineU_" + k).textContent = unit[k];
    $("mineL_store").textContent = U.sName; $("mineL_fuel").textContent = U.fuelName;
    $("mineL_energy").textContent = pi ? "Fuel use" : "Energy use";
    $("mineW_elec").hidden = $("mineW_bat").hidden = !pi; $("mineW_mw").hidden = M.pt !== "BET"; $("mineW_disp").hidden = M.pt === "BET";
    const dg = { price: 0, energy: U.eD, elec: 2, store: 0, bat: 0, disp: 1, pay: 0, fuel: U.def ? U.def.d : 2, mw: 2 };
    for (const k of MINE_BOX) {
      $("mine_" + k).placeholder = req.has(k) ? "required" : h && Number.isFinite(h[k]) ? fmt(h[k], dg[k]) : "";
      $("mine_" + k).classList.toggle("changed", M[k] != null);
    }
    $("mine_rng").placeholder = h ? `${h.rng}` : "";
    const n = MINE_BOX.filter((k) => M[k] != null).length, need = mineNeed(M), base = T.PT_LABEL[M.pt];
    const lim = h && h.tiers.length ? (h.tiers.length > 1 ? ` Range can be ${h.tiers[0]} to ${h.tiers[h.tiers.length - 1]} mi for this powertrain.` : ` Only ${h.tiers[0]} mi was simulated for this powertrain.`) : "";
    const how = cf ? ` Maintenance is the ${base}'s. The tank's manufacturing emissions are those of the study's ${(MINE_TANK[M.cf.tank] || "tank").replace(/ \(.*/, "").toLowerCase()} per kWh stored, times your tank.${M.disp == null ? " The refueling rate is estimated from the energy content: a liquid fills at the energy flow of a 40 gal/min diesel pump, as the study does for methanol and ammonia." : ""}` : "";
    const fuelTxt = cf ? ` Your fuel's price stays at ${fmt(M.fuel, 2)} ${U.fuelU} in every year (2024$); its emissions are your factors, with well-to-tank covering production, delivery and the station.` : "";
    $("mineNote").textContent = need.length ? `Enter ${need.length > 1 ? need.slice(0, -1).join(", ") + " and " + need[need.length - 1] : need[0]} to show your truck.` + how :
      !h ? "This powertrain was not simulated for this scenario, so your truck is not shown here." :
      (n ? `${n} of your numbers used; gray numbers come from the study's ${base} at ${h.rng} mi.` : `Same as the study's ${base} at ${h.rng} mi until you change a number.`) + how + fuelTxt + lim;
    annotateAcronyms($("mineNote"));
  }
  const MINE_ROWS = [["name", "Truck name", ""], ["arch", "Powertrain", ""], ["fs", "Fuel", ""], ["pw", "Fuel pathway", ""],
    ["cf.name", "Own fuel: name", ""], ["cf.unit", "Own fuel: unit", "kg / gal / L"], ["cf.st", "Own fuel: stored as", "liquid / gas"], ["cf.tank", "Own fuel: tank type", "diesel / methanol / ammonia / natural gas / 350 bar / 700 bar / cryo-compressed"], ["cf.lhv", "Own fuel: energy content (lower heating value)", "MJ per unit"],
    ["cf.wtt", "Own fuel: well-to-tank emissions", "g CO2e/MJ"], ["cf.ttw", "Own fuel: tailpipe emissions", "g CO2e/MJ"],
    ["rng", "Design range", "mi"], ["price", "Purchase price", ""], ["energy", "Fuel or energy use", ""], ["elec", "Grid electricity use (plug-in hybrids)", "kWh/mi"],
    ["store", "Tank size, or battery size of a battery truck", ""], ["bat", "Battery size (plug-in hybrids)", "kWh"], ["disp", "Refueling rate (fuel units per minute)", ""], ["pay", "Maximum payload", "lb"],
    ["fuel", "Fuel or electricity price", ""], ["mw", "Megawatt charger power", "MW"]];
  function mineTemplate() {
    const M = S.mine || cleanMine({ on: true, v: S.vehicle, arch: "bev" }), U = mineUnits(M), h = mineHints(M) || {};
    const unit = { rng: "mi", price: "$ before taxes", energy: U.eU, elec: "kWh/mi", store: U.sU, bat: "kWh", disp: `${U.sU}/min (fuel trucks)`, pay: "lb", fuel: U.fuelU, mw: "MW (battery trucks)" };
    const q = (x) => `"${String(x == null ? "" : x).replace(/"/g, '""')}"`, val = (k) => (k.startsWith("cf.") ? (M.cf ? M.cf[k.slice(3)] : null) : M[k]);
    const opts = { arch: MINE_ARCH.map((a) => a[1]).join(" / "), fs: mineFss(M.v, M.arch).map((p) => MINE_FUEL[p]).join(" / "), pw: M.fs === "other" ? "" : minePws(M.v, M.fs).join(" / ") };
    const lines = [["Item", "Your value", "Unit", "Copied truck (leave your value blank to keep this)"]];
    for (const [k, lab, u] of MINE_ROWS) lines.push([lab, k === "arch" ? archOf(M.arch)[1] : k === "fs" ? MINE_FUEL[M.fs] : val(k), unit[k] || u || "",
      opts[k] != null ? opts[k] : h[k] != null && typeof h[k] === "number" && Number.isFinite(h[k]) ? +h[k].toPrecision(4) : ""]);
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + lines.map((l) => l.map(q).join(",")).join("\r\n")], { type: "text/csv" })), download: "my_truck.csv" });
    a.click(); URL.revokeObjectURL(a.href);
  }
  // fill the boxes from a spreadsheet: each row is "item, value"; returns a message
  function mineFromRows(rows) {
    const low = (x) => String(x == null ? "" : x).toLowerCase().trim(), norm = (t) => low(t).replace(/[^a-z0-9]/g, "");
    const KEYS = [["cf.name", /own fuel.*name/], ["cf.unit", /own fuel.*unit/], ["cf.tank", /tank (type|kind|material)/], ["cf.st", /stored|phase|state/], ["cf.lhv", /energy content|heating value|lhv/], ["cf.wtt", /well.to.tank|wtt|upstream/],
      ["cf.ttw", /tailpipe|tank.to.wheel|ttw/], ["disp", /dispens|refuel|fill(ing)? rate|flow rate/], ["fuel", /(fuel|electricity|energy|charging).*(price|cost)/], ["mw", /megawatt|charg/], ["price", /price|msrp|purchase/],
      ["elec", /grid|electricity use/], ["energy", /fuel use|energy|mpg|economy|efficiency|consumption|kwh ?\/ ?mi/], ["bat", /^battery/], ["store", /battery|tank|storage/],
      ["pay", /payload/], ["rng", /range/], ["arch", /powertrain|drivetrain|^copy/], ["pw", /pathway/], ["fs", /^fuel/], ["name", /name/]];
    const got = {}, skipped = [], limited = [];
    for (const row of rows) {
      const lab = low(row[0]), val = String(row[1] == null ? "" : row[1]).trim();
      if (!lab || val === "" || /^(your )?value$/i.test(val)) continue;
      const hit = KEYS.find(([, re]) => re.test(lab));
      if (!hit || got[hit[0]] != null) { if (!hit) skipped.push(row[0]); continue; }
      got[hit[0]] = val;
    }
    const M = Object.assign({}, S.mine || {}, { on: true, v: S.vehicle }), cf = Object.assign({}, M.cf || {});
    let n = 0;
    if (got.name) { M.name = got.name; n++; }
    if (got.arch) {
      const x = norm(got.arch), old = DS.levels.pt.find((q) => [q, T.PT_LABEL[q], T.PT_NAME[q]].some((t) => norm(t) === x));
      const a = (MINE_ARCH.find((q) => norm(q[1]) === x || q[0] === x) || [])[0] || (old ? PT_ARCH[old] : null) ||
        (/fuelcell.*plug|plug.*fuelcell/.test(x) ? "fcp" : /fuelcell|hydrogen/.test(x) ? "fch" : /plug/.test(x) ? "phev" : /batter|electric/.test(x) ? "bev" : /hybrid/.test(x) ? "hev" : /ice|engine|combustion|diesel|gas|methanol|ammonia/.test(x) ? "ice" : null);
      if (a) { if (a !== M.arch) for (const k of MINE_BOX) M[k] = null; M.arch = a; if (old) M.fs = old; n++; } else skipped.push(`powertrain "${got.arch}"`);
    }
    if (!M.arch) M.arch = "bev";
    if (got.fs) {
      const x = norm(got.fs), fss = mineFss(S.vehicle, M.arch);
      const f = fss.find((p) => norm(MINE_FUEL[p]) === x || norm(p) === x) || (/other|own/.test(x) ? "other" : fss.find((p) => norm(MINE_FUEL[p]).includes(x) || (/350/.test(x) && p.includes("350")) || (/700/.test(x) && p.includes("700")) || (/cryo|cc/.test(x) && p === "HFCET-cc")));
      if (f) { M.fs = f; n++; } else skipped.push(`fuel "${got.fs}"`);
    }
    if (got.pw && M.fs && M.fs !== "other") {
      const x = low(got.pw), ws = minePws(S.vehicle, M.fs), w = ws.find((q) => low(q) === x || low(T.PW_SHORT[q]) === x) || ws.find((q) => low(q).includes(x));
      if (w) { M.pw = w; n++; } else skipped.push(`fuel pathway "${got.pw}"`);
    }
    if (got["cf.name"]) { cf.name = got["cf.name"]; n++; }
    if (got["cf.unit"]) { const u = /gal/i.test(got["cf.unit"]) ? "gal" : /^l|lit/i.test(got["cf.unit"]) ? "L" : /kg|kilo/i.test(got["cf.unit"]) ? "kg" : null; if (u) { cf.unit = u; n++; } else skipped.push(`unit "${got["cf.unit"]}"`); }
    if (got["cf.st"]) { const t = /gas|compress/i.test(got["cf.st"]) ? "gas" : /liq/i.test(got["cf.st"]) ? "liq" : null; if (t) { cf.st = t; n++; } else skipped.push(`stored as "${got["cf.st"]}"`); }
    if (got["cf.tank"]) { const x = got["cf.tank"], t = /cryo/i.test(x) ? "HFCET-cc" : /700/.test(x) ? "HFCET-700bar" : /350|hydrogen|h2/i.test(x) ? "HFCET-350bar" : /natural|cng|250/i.test(x) ? "CNG-ICET" : /ammonia|nh3|pressure/i.test(x) ? "AICET" : /methanol/i.test(x) ? "MICET" : /diesel|unpress/i.test(x) ? "DICET" : null;
      if (t) { cf.tank = t; n++; } else skipped.push(`tank type "${x}"`); }
    const numOf = (s) => Number(s.replace(/[$,\s]/g, "").replace(/[a-z/°%.₂]+$/i, ""));
    for (const k of ["lhv", "wtt", "ttw"]) if (got["cf." + k] != null) { const v = numOf(got["cf." + k]); if (Number.isFinite(v)) { cf[k] = v; n++; } else skipped.push(`"${got["cf." + k]}"`); }
    M.cf = cf;
    for (const k of MINE_BOX.concat("rng")) if (got[k] != null) {
      const v = numOf(got[k]);
      if (Number.isFinite(v) && got[k] !== "") { M[k] = v; n++; if (v < MINE_NUM[k][0] || v > MINE_NUM[k][1]) limited.push(`${MINE_ROWS.find((x) => x[0] === k)[1].toLowerCase()} ${fmt(Math.max(MINE_NUM[k][0], Math.min(MINE_NUM[k][1], v)), 2)}`); } else skipped.push(`"${got[k]}"`);
    }
    if (!n) return null;
    S.mine = cleanMine(M);
    return `Filled ${n} ${n === 1 ? "item" : "items"} from the file.` + (limited.length ? ` Outside the allowed limits, so changed to: ${limited.join(", ")}.` : "") + (skipped.length ? ` Not understood: ${skipped.slice(0, 4).join(", ").replace(/[<>&]/g, "")}.` : "");
  }
  function wireMine() {
    if (!$("mineOn")) return;
    const ch = (o) => { S.mine = cleanMine(Object.assign({}, S.mine || {}, o)); update(); };
    const none = (ks) => Object.fromEntries(ks.map((k) => [k, null]));
    $("mineOn").addEventListener("change", (e) => ch(S.mine ? { on: e.target.checked } : { on: e.target.checked, v: S.vehicle, arch: "bev" }));
    $("mineHere").addEventListener("click", () => ch({ v: S.vehicle, price: null, pay: null }));
    $("mineName").addEventListener("change", (e) => ch({ name: e.target.value }));
    // a different powertrain or fuel has different units: the boxes go back to the copied truck
    $("minePt").addEventListener("change", (e) => ch(Object.assign({ arch: e.target.value, fs: null, pw: null, rng: null }, none(MINE_BOX))));
    $("mineFs").addEventListener("change", (e) => ch(Object.assign({ fs: e.target.value, pw: null }, none(["energy", "store", "fuel", "disp"]))));
    $("minePw").addEventListener("change", (e) => ch({ pw: e.target.value, fuel: null }));
    for (const k of CF_BOX) $("mineCf_" + k).addEventListener("change", (e) => {
      const cf = Object.assign({}, S.mine.cf || {}, { [k]: e.target.value === "" ? null : e.target.value });
      ch(Object.assign({ cf }, k === "unit" ? none(["energy", "store", "fuel", "disp"]) : {})); // a price or tank in kg is not one in gallons
    });
    for (const k of MINE_BOX.concat("rng")) $("mine_" + k).addEventListener("change", (e) => ch({ [k]: e.target.value === "" ? null : e.target.value }));
    $("mineClear").addEventListener("click", () => ch(Object.assign({ rng: null, cf: null }, none(MINE_BOX))));
    $("mineGet").addEventListener("click", mineTemplate);
    $("minePick").addEventListener("click", () => $("mineFile").click());
    $("mineFile").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      try {
        const msg = mineFromRows(await window.SheetReader.read(f));
        toast(msg || "No truck values found. The first column needs the item names from the template, the second your values.");
        if (msg) { T.PT_LABEL.MY = S.mine.name; update(); }
      } catch (err) { toast("Could not read that file: " + (err.message || err)); }
    });
  }
  /* ---------------- electricity mix and own fuel emissions: page ---------------- */
  const elecName = (w) => { const sh = elShares(w), rg = elRegion(w); if (!sh) return "your number";
    const p = EL_SRC.filter(([k]) => sh[k] > 0.004).map(([k, l]) => (k === "grid" ? (rg ? `${rg} grid` : elAeo(w) ? elAeo(w).label : "U.S. average grid") : l.toLowerCase()).replace(/^/, sh[k] > 0.996 ? "" : `${fmt(100 * sh[k], 0)}% `)); return p.join(" + "); };
  const elecText = () => (S.gridMode === "paper" ? "U.S. average grid" : `charging electricity: ${elecName("ch")} (${fmt(elEF("ch", S.year), 0)} g CO₂e/kWh)`) +
    (fuelElOn() ? `, fuel-production electricity: ${elecName("fu")} (${fmt(elEF("fu", S.year), 0)} g CO₂e/kWh)` : "") + (femCount() ? ", user-defined fuel emission factors" : "");
  function syncElec() {
    const M = elx(), yrs = `${S.year}–${S.year + 9}`;
    $("fuMode").value = M.fuMode;
    $("chMix").hidden = S.gridMode !== "mix"; $("fuMix").hidden = M.fuMode !== "mix";
    $("elRegWrap").hidden = !(S.gridMode === "mix" || M.fuMode === "mix");
    $("elReg").value = M.reg;
    for (const w of ["ch", "fu"]) {
      for (const [k] of EL_SRC) { const i = $(`el_${w}_${k}`); if (i && document.activeElement !== i) i.value = M[w][k]; }
      const t = EL_SRC.reduce((a, [k]) => a + M[w][k], 0), o = $(`elTot_${w}`);
      if (o) { o.textContent = t > 0 ? `Total ${fmt(t, 0)}%${Math.abs(t - 100) > 0.5 ? ", scaled to 100%" : ""}` : "Total 0%: the grid mix is used"; o.classList.toggle("off", Math.abs(t - 100) > 0.5); }
    }
    $("gridHint").textContent = `${fmt(elEF("ch", S.year), 0)} g CO₂e/kWh, average over ${yrs}${S.gridMode === "paper" ? "" : ` (study: ${fmt(DS.meta.grid_ef_g_per_kwh[String(S.year)], 0)})`}.` +
      (aeoOf() ? ` ${aeoOf().label}: U.S. mix at user sites from R&D GREET 2026 run for this case. Energy, water and air pollutants of the charging electricity follow the outlook too (GREET 2026, ratio to the study's grid); those of the hydrogen and natural-gas chains stay on the study's grid.` : "");
    const ef = elEF("fu", S.year), kg = ELX ? ELX.meta.h2_kwh_per_kg * ef / 1000 : 0;
    $("fuHint").textContent = M.fuMode === "renew" ? "Study default: zero-emission electricity." : `${fmt(ef, 0)} g CO₂e/kWh, average over ${yrs}. Electrolysis uses ${fmt(ELX.meta.h2_kwh_per_kg, 0)} kWh/kg H₂, which adds ${fmt(kg, 1)} kg CO₂e/kg H₂.`;
    for (const id of ["gridHint", "fuHint"]) annotateAcronyms($(id));
    const e = elecChanged(), f = femCount() > 0, n = $("costNote");
    n.hidden = !(e || f);
    if (!n.hidden) $("costNoteText").innerHTML = `<strong>Fuel and electricity prices did not change.</strong> You changed ${e && f ? "the electricity mix and fuel emission factors" : e ? "the electricity mix" : "fuel emission factors"}, which affects emissions only. If the corresponding energy prices differ, enter them under Energy prices.`;
  }
  function goPrices() {
    const d = secOf("Energy prices"), panel = $("controlsPanel"), b = $("mobileControlsToggle");
    if (b && panel.classList.contains("mobile-collapsed") && b.offsetParent) b.click();
    if (!d) return;
    d.open = true;
    d.scrollIntoView({ block: "start", behavior: "instant" });
    d.querySelector("summary").focus({ preventScroll: true });
    d.classList.add("flash"); setTimeout(() => d.classList.remove("flash"), 1800);
  }
  function wireElec() {
    for (const w of ["ch", "fu"]) {
      const nm = w === "ch" ? "Charging electricity" : "Fuel-production electricity";
      $(w + "Mix").innerHTML = `<div class="chips el-presets">${[["50,50", "50% grid, 50% wind"], ["100,0", "100% grid"], ["0,100", "100% wind"]].map(([v, l]) => `<button type="button" class="chip mini" data-el="${v}">${l}</button>`).join("")}</div>` +
        EL_SRC.map(([k, l]) => `<label class="mine-in"><span>${l}</span><input type="number" id="el_${w}_${k}" min="0" max="100" step="5" aria-label="${nm}: ${l}, %"><em>%</em></label>`).join("") + `<p class="el-total" id="elTot_${w}" aria-live="polite"></p>`;
      const put = (o) => { const M = elx(); M[w] = Object.assign(M[w], o); S.elMix = M; update(); };
      for (const [k] of EL_SRC) $(`el_${w}_${k}`).addEventListener("change", (e) => put({ [k]: Number(e.target.value) || 0 }));
      $(w + "Mix").addEventListener("click", (e) => { const v = e.target.dataset && e.target.dataset.el; if (!v) return;
        const [g, r] = v.split(",").map(Number); put(Object.assign(Object.fromEntries(EL_SRC.map(([k]) => [k, 0])), { grid: g, ws: r })); });
    }
    $("elReg").innerHTML = `<option value="">U.S. average</option>` + (LCA ? LCA.meta.regions.map((r) => `<option value="${r}">${r}</option>`).join("") : "");
    $("elReg").addEventListener("change", (e) => { S.elMix = Object.assign(elx(), { reg: e.target.value }); update(); });
    $("fuMode").addEventListener("change", (e) => { S.elMix = Object.assign(elx(), { fuMode: e.target.value }); update(); });
    if (!ELX) { $("fuMode").disabled = true; $("gridMode").querySelector('option[value="mix"]').remove(); }
    document.querySelectorAll("[data-goprices]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); goPrices(); }));
  }

  /* own fuel emissions: S.fem = { u: unit shown, src: where from, v: {fuel: g CO2e/MJ up to the truck's tank}, cr: {fuel: 1 if the
     value already subtracts the CO2 the fuel's feedstock absorbed} }. A value replaces the study's production, delivery and
     station emissions of that fuel; the truck's own exhaust stays the study's. */
  const FEM = [ // key, name, group, study pathway, exhaust CO2 of the same kind of fuel (renewable fuels only), kWh per kg
    ["diesel", "Diesel", "Diesel", "Diesel (AEO)"],
    ["hvo_uco", "Renewable diesel (used oil, tallow)", "", "HVO (UCO / Tallow)", "diesel"], ["hvo_soy", "Renewable diesel (soybean oil)", "", "HVO (Soybean Oil)", "diesel"], ["ediesel", "E-diesel", "", "E-Diesel (FT)", "diesel"],
    ["cng", "Natural gas (CNG)", "Natural gas", "CNG (Fossil NA)"], ["rng_d", "Renewable gas (manure)", "", "RNG (Dairy Manure)", "cng"], ["rng_l", "Renewable gas (landfill)", "", "RNG (Landfill Gas)", "cng"],
    ["h2_g", "Gray (350 or 700 bar)", "Hydrogen", "SMR (Grey)", "", 33.33], ["h2_b", "Blue (350 or 700 bar)", "", "SMR + CCS (Blue)", "", 33.33], ["h2_e", "Green (350 or 700 bar)", "", "Electrolysis (Green)", "", 33.33],
    ["cc_g", "Gray (cryo-compressed)", "", "SMR (Grey)", "", 33.33], ["cc_b", "Blue (cryo-compressed)", "", "SMR + CCS (Blue)", "", 33.33], ["cc_e", "Green (cryo-compressed)", "", "Electrolysis (Green)", "", 33.33],
    ["me_g", "Gray methanol", "Methanol", "Gray Methanol", "", 5.53], ["me_b", "Bio-methanol", "", "Bio-Methanol", "methanol", 5.53], ["me_bc", "Bio-methanol with CO₂ capture", "", "Bio-Methanol + CCS", "methanol", 5.53], ["me_e", "E-methanol", "", "E-Methanol", "methanol", 5.53],
    ["nh_g", "Gray ammonia", "Ammonia", "Gray Ammonia", "", 5.18], ["nh_b", "Blue ammonia", "", "Blue Ammonia", "", 5.18], ["nh_e", "Green ammonia", "", "Green Ammonia", "", 5.18],
  ];
  const FEM_U = { mj: ["g CO₂e/MJ", 1, 1], kwh: ["g CO₂e/kWh", 3.6, 0], mmbtu: ["g CO₂e/mmBtu", 1055.056, 0] }; // label, per g/MJ, decimals
  const femName = (f) => (/^(h2|cc)_/.test(f[0]) ? f[1].replace(" (", " hydrogen (") : f[1]);
  function femi() {
    const M = S.fem || {}, v = {}, cr = {};
    for (const [k, , , , bio] of FEM) {
      const x = M.v && M.v[k] != null && M.v[k] !== "" ? Number(M.v[k]) : NaN;
      if (Number.isFinite(x)) { v[k] = Math.max(-1000, Math.min(3000, x)); if (bio && M.cr && M.cr[k]) cr[k] = 1; }
    }
    return { u: FEM_U[M.u] ? M.u : "mj", src: String(M.src || "").replace(/[<>&"`\\]/g, "").slice(0, 60), v, cr };
  }
  const femCount = () => Object.keys(femi().v).length;
  const femKey = (pt, pw) => { if (pw === "Diesel + Grid Electricity") pw = "Diesel (AEO)";
    const f = FEM.find((x) => x[3] === pw && (!pt.startsWith("HFCET") || x[0].startsWith(pt === "HFCET-cc" ? "cc_" : "h2_"))); return f ? f[0] : null; };
  // the study's emissions per kWh of fuel up to the tank, and in the exhaust, by powertrain, pathway and model year (from its records)
  let _up = null;
  function femTable() {
    if (_up) return _up;
    _up = { up: {}, ex: {} };
    for (const r of DS.recs) {
      const k = r.pt + "|" + r.pw + "|" + r.y;
      if (_up.up[k] != null || !(r.kfu > 0) || r.pt === "PHET" || r.pt === "BET" || T.VARIANTS[r.pt]) continue;   // v105 trucks: their engine truck's fuel
      _up.up[k] = (r.wtw - r.ttw) / r.kfu; _up.ex[k] = r.ttw / r.kfu;
    }
    for (const r of DS.recs) if (r.pt === "PHET") { const k = `PHET|${r.pw}|${r.y}`; if (_up.up[k] == null) _up.up[k] = _up.up[`DICET|${r.pw === "Diesel + Grid Electricity" ? "Diesel (AEO)" : r.pw}|${r.y}`]; }
    return _up;
  }
  // the study's value of one fuel, g CO2e per kWh up to the tank
  function femStudy(key, y) {
    const U = femTable().up, f = FEM.find((x) => x[0] === key), g = key[0] === "h" && key[1] === "2" ? "HFCET-700bar" : key.startsWith("cc_") ? "HFCET-cc" : key.startsWith("me_") ? "MICET" : key.startsWith("nh_") ? "AICET" : /^cng|^rng/.test(key) ? "CNG-ICET" : "DICET";
    const x = U[`${g}|${f[3]}|${y}`];
    return x; // the ammonia engine runs on 100% ammonia (no diesel pilot), so its factor is the ammonia factor
  }
  // the user's value on the study's basis, g CO2e/kWh: CO2 the fuel absorbed and the CO2 of burning it are both left out
  function femUser(M, key, y) {
    if (M.v[key] == null) return null;
    const bio = FEM.find((x) => x[0] === key)[4], E = femTable().ex, co2 = { diesel: ["DICET|Diesel (AEO)", "DICET|HVO (UCO / Tallow)"], methanol: ["MICET|Gray Methanol", "MICET|Bio-Methanol"], cng: ["CNG-ICET|CNG (Fossil NA)", "CNG-ICET|RNG (Landfill Gas)"] }[bio];
    return M.v[key] * 3.6 + (M.cr[key] && co2 ? E[`${co2[0]}|${y}`] - E[`${co2[1]}|${y}`] : 0);
  }
  function fuelUpParams() {
    const M = femi();
    if (!Object.keys(M.v).length) return null;
    const U = femTable().up, out = {};
    for (const k in U) {
      const [pt, pw, y] = k.split("|"), key = femKey(pt, pw), u = key ? femUser(M, key, y) : null;
      if (u != null) out[k] = { d: u - U[k], own: true };
    }
    return out;
  }
  function syncFem() {
    const M = femi(), [lab, f, d] = FEM_U[M.u];
    $("femUnit").value = M.u;
    if (document.activeElement !== $("femSrc")) $("femSrc").value = M.src;
    for (const [k, , , , bio] of FEM) {
      const i = $("fem_" + k), on = M.v[k] != null, st = femStudy(k, S.year) / 3.6 * f;
      if (document.activeElement !== i) i.value = on ? +(M.v[k] * f).toPrecision(6) : "";
      i.placeholder = `study: ${fmt(st, d)}`;
      i.classList.toggle("changed", on);
      if (bio) { $("femCrW_" + k).hidden = !on; $("femCr_" + k).checked = !!M.cr[k]; }
    }
    $("femNote").textContent = femCount() ? `${femCount()} user-defined ${femCount() === 1 ? "factor" : "factors"} in use, in ${lab}. Placeholders are the study's WTT factors for ${S.year}.` : `Placeholders are the study's WTT factors for ${S.year}, in ${lab}.`;
    annotateAcronyms($("femNote"));
  }
  const femPut = (o) => { S.fem = Object.assign(femi(), o); update(); };
  function femTemplate() {
    const M = femi(), [lab, f, d] = FEM_U[M.u], u = lab.replace("₂", "2"), q = (x) => `"${String(x == null ? "" : x).replace(/"/g, '""')}"`;
    const lines = [["Fuel", "User WTT emission factor (blank = study value)", "Unit", "Study value", "Includes CO2 uptake credit? (yes or no)", "Notes"]];
    for (const x of FEM) lines.push([femName(x).replace("₂", "2"), M.v[x[0]] != null ? +(M.v[x[0]] * f).toPrecision(6) : "", u, femStudy(x[0], S.year).toPrecision ? +(femStudy(x[0], S.year) / 3.6 * f).toFixed(d + 1) : "", x[4] ? (M.cr[x[0]] ? "yes" : "no") : "", ""]);
    lines.push(["Electricity for charging and hydrogen stations", S.gridMode === "custom" ? S.gridCustom : "", "g CO2e/kWh", +elByYear("ch")[S.year].toFixed(1), "", ""]);
    lines.push(["Source", M.src, "", "", "", "Data source of your factors"]);
    lines.push(["How to fill this in", "", "", "", "", "Well-to-tank (well-to-pump in GREET) GHG emissions per unit of lower heating value: feedstock, fuel production, transport, distribution and conditioning. Exclude tailpipe emissions. Units accepted: g CO2e/MJ, g CO2e/kWh, g CO2e/mmBtu, and kg CO2e/kg for hydrogen, methanol and ammonia."]);
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + lines.map((l) => l.map(q).join(",")).join("\r\n")], { type: "text/csv" })), download: "my_fuel_emissions.csv" });
    a.click(); URL.revokeObjectURL(a.href);
  }
  // which fuel a label means
  function femMatch(label) {
    const x = String(label).toLowerCase().replace(/₂/g, "2"), n = (t) => t.toLowerCase().replace(/₂/g, "2").replace(/[^a-z0-9]/g, "");
    const ex = FEM.find((f) => n(femName(f)) === n(x));
    if (ex) return ex[0];
    if (/^(grid )?electricity\b|^(u\.?s\.? )?(power )?grid\b/.test(x)) return "el";
    const green = /green|electroly|solar|wind|pem|renewable/.test(x), blue = /blue|ccs|captur/.test(x), gray = /gr[ae]y|smr|conventional|natural gas|fossil|\bng\b/.test(x);
    if (/ammonia|nh3/.test(x)) return blue ? "nh_b" : green ? "nh_e" : gray ? "nh_g" : null;
    if (/methanol|meoh/.test(x)) return /\be-?meth|\be-?meoh|electro|captured co2/.test(x) ? "me_e" : /bio/.test(x) ? (blue ? "me_bc" : "me_b") : gray ? "me_g" : null;
    if (/hydrogen|\bh2\b/.test(x)) { const c = blue ? "b" : green ? "e" : gray ? "g" : null; return c ? (/cryo|liquid|lh2/.test(x) ? "cc_" : "h2_") + c : null; }
    if (/renewable diesel|hvo|hefa/.test(x)) return /soy/.test(x) ? "hvo_soy" : "hvo_uco";
    if (/e-?diesel|fischer|\bft\b/.test(x)) return "ediesel";
    if (/diesel|ulsd/.test(x)) return "diesel";
    if (/rng|renewable (natural )?gas|biogas|biomethane/.test(x)) return /landfill|lfg/.test(x) ? "rng_l" : /manure|dairy/.test(x) ? "rng_d" : null;
    if (/cng|natural gas/.test(x)) return "cng";
    return null;
  }
  // g CO2e/MJ per unit of the given unit text; null if it is not understood
  function femUnit(text, key) {
    const u = String(text).toLowerCase().replace(/₂/g, "2").replace(/\s/g, ""), m = u.match(/^(kg|g)(?:co2(?:e|eq|-?eq)?|ghg)?\/(mj|kwh|mmbtu|gj|kg)/);
    if (!m) return null;
    const kg = (FEM.find((x) => x[0] === key) || [])[5], den = { mj: 1, kwh: 3.6, mmbtu: 1055.056, gj: 1000, kg: kg ? kg * 3.6 : null }[m[2]];
    return den ? (m[1] === "kg" ? 1000 : 1) / den : null;
  }
  function femFromRows(rows) {
    const M = femi(), bad = [];
    let n = 0, el = null;
    for (const row of rows) {
      const lab = String(row[0] == null ? "" : row[0]).trim(), val = String(row[1] == null ? "" : row[1]).trim();
      if (!lab || val === "" || /^(your )?value/i.test(val)) continue;
      if (/^source/i.test(lab)) { M.src = val; continue; }
      const key = femMatch(lab), x = Number(val.replace(/[,\s]/g, "").replace(/−/g, "-")), unit = String(row[2] == null ? "" : row[2]).trim();
      const k = key && unit ? femUnit(unit, key) : key === "el" ? 1 / 3.6 : FEM_U[M.u] && 1 / FEM_U[M.u][1];
      if (!key || !Number.isFinite(x) || k == null) { bad.push(!key ? lab : !Number.isFinite(x) ? `${lab}: "${val}"` : `${lab}: unit "${unit}"`); continue; }
      if (key === "el") { el = x * k * 3.6; n++; continue; }
      M.v[key] = +(x * k).toPrecision(8);
      if (/^(y|yes|true|1)$/i.test(String(row[4] == null ? "" : row[4]).trim())) M.cr[key] = 1; else delete M.cr[key];
      n++;
    }
    if (!n) return null;
    S.fem = M;
    if (el != null) { S.gridMode = "custom"; S.gridCustom = Math.max(0, el); }
    return `Imported ${n} emission ${n === 1 ? "factor" : "factors"}. Fuel prices did not change.` + (bad.length ? ` Not understood: ${bad.slice(0, 4).join(", ").replace(/[<>&]/g, "")}.` : "");
  }
  function wireFem() {
    $("femInputs").innerHTML = FEM.map(([k, name, grp, , bio]) => `${grp ? `<div class="price-group">${ptBadge(GRP_PT[grp.split(" ")[0]] || "DICET", DS.meta.pt_colors[GRP_PT[grp.split(" ")[0]] || "DICET"])}${grp}</div>` : ""}
      <label class="price-in"><span class="name">${name}</span><input type="number" id="fem_${k}" step="any" aria-label="${femName([k, name])} WTT emission factor"></label>${bio ? `<label class="check fem-cr" id="femCrW_${k}" hidden><input type="checkbox" id="femCr_${k}"> <span>${name}: my factor already includes a CO₂ uptake credit</span></label>` : ""}`).join("");
    for (const [k, , , , bio] of FEM) {
      $("fem_" + k).addEventListener("change", (e) => { const M = femi(); if (e.target.value === "" || !Number.isFinite(Number(e.target.value))) delete M.v[k]; else M.v[k] = +(Number(e.target.value) / FEM_U[M.u][1]).toPrecision(8); femPut({ v: M.v }); });
      if (bio) $("femCr_" + k).addEventListener("change", (e) => { const M = femi(); if (e.target.checked) M.cr[k] = 1; else delete M.cr[k]; femPut({ cr: M.cr }); });
    }
    $("femUnit").addEventListener("change", (e) => femPut({ u: e.target.value }));
    $("femSrc").addEventListener("change", (e) => femPut({ src: e.target.value }));
    $("femClear").addEventListener("click", () => femPut({ v: {}, cr: {}, src: "" }));
    $("femGet").addEventListener("click", femTemplate);
    $("femPick").addEventListener("click", () => $("femFile").click());
    $("femFile").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      try {
        const msg = femFromRows(await window.SheetReader.read(f));
        toast(msg || "No emission factors found. Use the template: fuel names in the first column, factors in the second.");
        if (msg) update();
      } catch (err) { toast("Could not read that file: " + (err.message || err)); }
    });
  }

  // day plan (median study cycle) moved by the what-if: differences of the re-run cycle of the same truck
  function opsPlan(P, id, pt) {
    const own = batteryChosen(pt) && (batOn() || S.pwMode === "pick"); // the truck can have another battery than the study's
    if (!P || !(OPSV || own)) return P;
    const sc = DS.meta.scenarios.find((x) => x.id === id);
    const rows = sc ? T.selectRows(DS, sc, { density: "weight" }).filter((r) => r.pt === pt && r.rng === P.rng) : [];
    const f = T.fuelFamily(pt), w = (S.pwMode === "pick" && S.pwPick && S.pwPick[f]) || T.PW_STUDY[f], r0 = rows.find((r) => r.pw === T.PW_STUDY[f] || r.pw === "Diesel + Grid Electricity") || rows[0];
    const c = opsCycle(r0), r1 = own && r0 ? lowBattery(DS, rows.filter((r) => r.pw === w && r.succ === r0.succ && r.dens === r0.dens && r.nfit === r0.nfit).slice(0, 1), sc)[0] : null, c1 = r1 ? opsCycle(r1) : null;
    if (!c) return P;
    const a = c.a, b = (c1 || c).b, d = (k) => (b[k] || 0) - (a[k] || 0), pos = (v) => Math.max(0, v);
    return Object.assign({}, P, {
      t_load: pos(P.t_load + d("tLoad")), t_unload: pos(P.t_unload + d("tUnload")), t_dwell: pos(P.t_dwell + d("tDwell")),
      t_route: pos(P.t_route + d("tRoute")), t_reset: pos(P.t_reset + d("tReset")), t_stay: pos((P.t_stay || 0) + d("tStay")), t_duty: pos(P.t_duty + d("tDuty")),
      t_credit: pos((P.t_credit || 0) + d("tCredit")), n_stop: pos(Math.round((P.n_stop || 0) + d("nStop"))),
      m: P.m > 0 ? b.m : P.m, e_dwell: pos((P.e_dwell || 0) + d("eDw")),
      ...(c.R.lin && P.d_out != null && c.R.Do > 0 && opsSpec().av ? { d_out: c.R.Do, d_ret: c.R.Dr, L: c.R.Do + c.R.Dr } : {}), // hub to hub
      h_op: P.h_op * b.hOp / a.hOp, n_cyc: P.n_cyc * b.n / a.n, vmt_yr: P.vmt_yr * b.vmtYr / a.vmtYr, ops: true });
  }

  /* ---------------- builder ---------------- */
  function fillSelect(sel, opts, value) {
    sel.innerHTML = opts.map(([v, l, dis]) => `<option value="${v}"${dis ? " disabled" : ""}>${l}</option>`).join("");
    if (opts.some(([v, , dis]) => String(v) === String(value) && !dis)) sel.value = value;
    else { const f = opts.find((o) => !o[2]) || opts[0]; if (f) sel.value = f[0]; }
    return sel.value;
  }
  function opLabel(k) {
    const [log, cab, role, rest] = k.split("|");
    return `${ROLE_LABEL[role] || role} · ${(CAB_LABEL[cab] || cab).toLowerCase()} · ${rest === "Yes" ? "overnight rest" : "no overnight rest"} · ${LOG_LABEL[log] || log}`;
  }
  let SIMULATED = true;
  function syncBuilder() {
    cleanAv();
    { // links and saved files are not trusted
      const e = Object.assign({}, S.econ), v = Math.round(Number(e.own));
      e.own = e.own != null && v >= OWN.min && v <= OWN.max && v !== DS.meta.ownership_years ? v : null;
      delete e.rvParts; // links from before: now part of the study's rules
      S.econ = Object.fromEntries(Object.entries(e).filter(([, x]) => x != null));
    }
    fillSelect($("vehicle"), Object.entries(VEHICLES).map(([k, v]) => [k, v.label]), S.vehicle);
    const duties = uniq(recsOf(S.vehicle).map((r) => r.duty)).sort();
    S.duty = fillSelect($("duty"), duties.map((d) => [d, DUTY_LABEL[d] || d]), S.duty);
    const all = recsOf(S.vehicle, S.duty);
    const years = uniq(all.map((r) => r.y)).sort();
    S.year = Number(fillSelect($("year"), years.map((y) => [y, y]), S.year));
    // every operation simulated for this truck and route in ANY year is offered in every year
    const ops = uniq(all.map(recOp));
    let [log, cab, role, rest] = S.op.split("|");
    const roles = ROLE_ORDER.filter((x) => ops.some((o) => o.split("|")[2] === x));
    role = fillSelect($("role"), roles.filter((x) => x !== "Driver(last-mile)" || x === role).map((x) => [x, ROLE_LABEL[x] || x]), role);
    const cabs = ["day", "sleeper", "cabless"].filter((c) => ops.some((o) => o.split("|")[2] === role && o.split("|")[1] === c));
    cab = fillSelect($("cab"), cabs.map((c) => [c, CAB_LABEL[c] || c]), cab);
    const rests = ["Yes", "No"].filter((x) => ops.some((o) => { const q = o.split("|"); return q[2] === role && q[1] === cab && q[3] === x; }));
    rest = fillSelect($("rest"), rests.map((x) => [x, x === "Yes" ? "Yes: the truck is parked overnight" : "No: continuous operation"]), rest);
    $("restWrap").hidden = rests.length < 2;
    log = (ops.find((o) => { const q = o.split("|"); return q[2] === role && q[1] === cab && q[3] === rest; }) || S.op).split("|")[0];
    S.op = [log, cab, role, rest].join("|");
    // was this exact combination simulated for the chosen year?
    const simYears = uniq(all.filter((r) => recOp(r) === S.op).map((r) => r.y)).sort();
    SIMULATED = simYears.includes(S.year);
    const note = $("comboNote");
    note.hidden = SIMULATED;
    if (!SIMULATED) {
      note.innerHTML = `This combination has not been simulated for ${S.year}. Simulated model years: ${simYears.join(", ")}.` +
        `<br>${simYears.map((y) => `<button class="btn ghost small" data-year="${y}" type="button">Show ${y}</button>`).join(" ")}`;
    }
    const WR = DS.meta.website_runs || {}, cabRuns = (r) => ((r.cab === "sleeper" ? WR.driverless_sleeper : WR.driverless_cab) || {})[r.t] || [];
    if (SIMULATED && all.some((r) => r.y === S.year && recOp(r) === S.op && r.role === "Driverless" && r.cab !== "cabless" && cabRuns(r).includes(r.y))) {
      note.hidden = false;
      note.innerHTML = "Simulated for the explorer, not in the article: this driverless truck with a cab is the study's driver truck, simulated again in T3CO with the self-driving computer's electrical load (3 kW No Program, 2 kW Program Success) and priced with the $50,000 autonomy kit; its operation, costs and emissions follow the study's driverless rules (continuous operation; Class 7 local trucks park at the depot overnight; remote supervision)." +
        (S.op.split("|")[1] === "sleeper" ? " Its routes, schedule and return load (95% of the outbound load) are those of the driverless truck without a cab of the same year." : "");
    } else if (SIMULATED && all.some((r) => r.y === S.year && recOp(r) === S.op && r.role === "Driverless" && r.cab === "cabless" && (((DS.meta.website_runs || {}).driverless_cabless || {})[r.t] || []).includes(r.y) && r.duty !== "Long-Haul")) {
      note.hidden = false;
      note.innerHTML = `Simulated for the explorer, not in the article: the article has the ${S.year} truck without a cab only in long-haul service. This truck is the study's ${S.year} day-cab truck changed to a truck without a cab by the rule that the study uses for 2030 and 2035 (lower drag, a lighter glider, in Class 7 a slightly smaller powertrain, and the electrical load of the self-driving computer) and simulated in T3CO. Its price is that of the day-cab truck plus the $50,000 autonomy kit. Its operation, costs and emissions follow the study's driverless rules.`;
    } else if (SIMULATED && DS.meta.n_study_records && all.some((r) => r.added && r.y === S.year && recOp(r) === S.op)) {
      note.hidden = false;
      note.innerHTML = "Not a study simulation: the truck with a driver on the same route and year, operated without one (autonomy kit, the self-driving computer's load, driverless schedule and remote supervision added; the driver's hours and pay removed).";
    }
    note.classList.toggle("info-note", SIMULATED);
    const tanker = S.vehicle === "c8tank";
    $("density").disabled = tanker;
    $("density").title = tanker ? "Fuel tankers always fill by weight" : "";
    $("density").value = S.density;
    $("rhoWrap").hidden = S.density !== "custom" || tanker;
    if (document.activeElement !== $("rho")) $("rho").value = S.rho;
    syncPayloadNotes(tanker);
    syncLoads(tanker);
    if (document.activeElement !== $("allowLb")) $("allowLb").value = S.allow.lb;
    $("allowBet").checked = S.allow.bet;
    if ($("allowCng")) $("allowCng").checked = S.allow.cng !== false;
    $("allowH2").checked = S.allow.h2;
    if (document.activeElement !== $("scName")) $("scName").value = S.name || "";
    syncSaved();
    $("success").value = S.success;
    syncRange(all);
    syncPw();
    const match = DS.meta.scenarios.find((p) => p.table === tableFor(S.vehicle, S.duty) && p.year === S.year &&
      p.duty_cycle === S.duty && p.application === VEHICLES[S.vehicle].app && opKey(p) === S.op);
    S.preset = match ? match.id : "custom";
    $("preset").value = S.preset;
  }
  // v109/v110: fuel pathway setting (S.pwMode, S.pwPick); the article's median pathways are marked
  const PW_FUEL_LAB = { diesel: "Diesel trucks", cng: "Natural gas trucks", methanol: "Methanol trucks", ammonia: "Ammonia trucks", hydrogen: "Fuel-cell trucks" };
  const PW_OPT_LAB = {
    "Diesel (AEO)": "Conventional diesel", "HVO (UCO / Tallow)": "Renewable diesel (HVO, used cooking oil)", "HVO (Soybean Oil)": "Renewable diesel (HVO, soybean oil)",
    "E-Diesel (FT)": "E-diesel", "CNG (Fossil NA)": "Fossil natural gas", "RNG (Landfill Gas)": "Landfill-gas RNG", "RNG (Dairy Manure)": "Dairy-manure RNG",
    "Gray Methanol": "Gray methanol", "Bio-Methanol": "Bio-methanol", "E-Methanol": "E-methanol", "Gray Ammonia": "Gray ammonia", "Blue Ammonia": "Blue ammonia",
    "Green Ammonia": "Green ammonia", "SMR (Grey)": "Gray hydrogen", "SMR + CCS (Blue)": "Blue hydrogen", "Electrolysis (Green)": "Green hydrogen" };
  // how pooled results combine a powertrain's pathways, for captions and notes
  const pwPoolText = () => (S.pwMode === "best" ? "at its lowest-cost fuel pathway" : S.pwMode === "pick" ? "on the fuel pathway chosen for each fuel" : S.pwMode === "median" ? "component-wise median over its fuel pathways" : "on the median pathway of its fuel");
  const pwNamed = () => S.pwMode === "best" || S.pwMode === "pick"; // bars name their pathway
  function syncPw() {
    if (!$("pwMode")) return;
    $("pwMode").value = S.pwMode || "study";
    const pick = S.pwMode === "pick";
    $("pwPickWrap").hidden = !pick;
    if (pick) {
      $("pwPick").innerHTML = Object.keys(T.PW_CHOICES).map((f) => `<label class="field"><span>${PW_FUEL_LAB[f]}</span><select data-pwf="${f}" aria-label="Fuel pathway of the ${PW_FUEL_LAB[f].toLowerCase()}">` +
        T.PW_CHOICES[f].map((w) => `<option value="${esc(w)}"${(S.pwPick || {})[f] === w ? " selected" : ""}>${esc(PW_OPT_LAB[w] || w)}${T.PW_STUDY[f] === w ? " (median)" : ""}</option>`).join("") + "</select></label>").join("");
    }
    $("pwNote").textContent = S.pwMode === "best" ? "Each powertrain is costed at the pathway with the lowest TA-TCO at the energy prices in use, with the design range chosen for that pathway; the pathway is named on each bar. Battery-electric trucks have one pathway."
      : pick ? "\u201C(median)\u201D marks the median pathway of each fuel, as in the article. Battery-electric trucks have one pathway."
      : S.pwMode === "median" ? "Each powertrain is the component-wise median over its pathways (diesel trucks: conventional diesel). At medium energy prices it is close to the median pathway; at low or high prices it can differ more."
      : "Each fuel is shown on its median pathway, as in the article: the pathway with the middle cost at medium energy prices, that is landfill-gas RNG for natural gas, blue hydrogen, blue ammonia and bio-methanol (diesel trucks: conventional diesel).";
  }
  // design range: the cheapest simulated one for each powertrain (study), or one range for every truck (slider)
  const TIERS = new Map();
  function tiersFor(all) { // simulated ranges by powertrain in this scenario
    const k = [S.vehicle, S.duty, S.year, S.op].join("|");
    if (!TIERS.has(k)) {
      const m = {};
      for (const r of all) if (recOp(r) === S.op && (!SIMULATED || r.y === S.year)) (m[r.pt] = m[r.pt] || new Set()).add(r.rng);
      for (const p in m) m[p] = [...m[p]].sort((a, b) => a - b);
      TIERS.set(k, m);
    }
    return TIERS.get(k);
  }
  const RANGE_STEP = 25; // miles; every truck is simulated at these design ranges (range_runs/)
  function syncRange(all) {
    const m = tiersFor(all), ts = uniq(Object.values(m).flat()).sort((a, b) => a - b), el = $("range");
    if (!ts.length) return;
    const lo = ts[0], hi = ts[ts.length - 1];
    if (S.range !== "best") S.range = Math.max(lo, Math.min(hi, Math.round(Number(S.range) / RANGE_STEP) * RANGE_STEP)) || "best";
    const on = S.range !== "best";
    $("rangeMode").value = on ? "one" : "best";
    $("rangeWrap").hidden = !on;
    el.min = lo; el.max = hi; el.step = RANGE_STEP; el.value = on ? S.range : ts[Math.floor(ts.length / 2)];
    $("rangeOut").textContent = on ? `${S.range} mi` : "";
    $("rangeTicks").innerHTML = ts.map((t) => `<button type="button" class="chip mini${S.range === t ? " on" : ""}" data-rng="${t}">${t} mi</button>`).join("");
    const out = on ? T.PT_ORDER.filter((p) => m[p] && !S.hidePt.includes(p) && (m[p][m[p].length - 1] < S.range || m[p][0] > S.range)) : [];
    const outAt = (p) => (m[p][0] > S.range ? `from ${m[p][0]} mi` : `up to ${m[p][m[p].length - 1]} mi`);
    $("rangeNote").textContent = !on ? "" : (ts.includes(S.range) ? "One of the article's design ranges." : "Not in the article: each truck was sized and simulated for this range the same way.") +
      (out.length ? ` Not available at this range: ${uniq(out.map(outAt)).map((q) => `${out.filter((p) => outAt(p) === q).map((p) => T.PT_LABEL[p]).join(", ")} (${q})`).join("; ")}.` +
      (out.some((p) => /HFCET-(350|700)bar/.test(p) && m[p][m[p].length - 1] < S.range) ? " The study offers 350-bar and 700-bar hydrogen storage only up to these ranges, because compressed hydrogen needs more tank volume than cryo-compressed hydrogen." : "") : "");
    annotateAcronyms($("rangeNote"));
  }
  function applyPreset(id) {
    const p = DS.meta.scenarios.find((x) => x.id === id);
    if (!p) return;
    BOX_MSG.clear();
    S.vehicle = vehicleOf(p); S.duty = p.duty_cycle; S.year = p.year; S.op = opKey(p);
  }

  /* ---------------- price and delivery inputs ---------------- */
  function buildPriceInputs() {
    $("priceInputs").innerHTML = PRICES.map((d) => `${d.grp ? `<div class="price-group">${ptBadge(GRP_PT[d.grp.split(" ")[0]] || "DICET", DS.meta.pt_colors[GRP_PT[d.grp.split(" ")[0]] || "DICET"])}${d.grp}</div>` : ""}
      <label class="price-in"><span class="name">${d.name} <span class="unit">${d.unit}</span></span>
        <input type="number" id="price_${PRICES.indexOf(d)}" min="0" step="${d.d === 0 ? 10 : d.d === 3 ? 0.005 : 0.05}" aria-label="${d.grp || ""} ${d.name} price, ${d.unit}">
        <span class="ref" id="pref_${PRICES.indexOf(d)}"></span></label>`).join("");
    PRICES.forEach((d, i) => $("price_" + i).addEventListener("change", (e) => {
      // the box holds the at-the-pump price, or in "production" mode the plant-gate price; S.price always keeps the
      // at-the-pump price (plant-gate entry + the study's delivery, station and tax), so switching modes never double counts
      const pp = priceParts(d, S.year, S.priceCase), plant = S.priceBasis === "plant" && pp.rest != null;
      const v = Number(e.target.value), shown = plant ? pp.prod : pp.ref;
      if (!(v >= 0) || e.target.value === "" || Math.abs(v - shown) < 0.5 * Math.pow(10, -d.d)) delete S.price[d.k];
      else S.price[d.k] = plant ? v + pp.rest : v;
      update();
    }));
    if ($("priceBasis")) $("priceBasis").addEventListener("click", (e) => {
      const v = e.target.dataset && e.target.dataset.v; if (!v) return;
      S.priceBasis = v; syncUi(); update();
    });
    $("deliveryInputs").innerHTML = Object.entries(DELIV).map(([f, d]) => `<div class="deliv"><div class="head">${d.label}</div>
      <div class="row"><select id="dmode_${f}" aria-label="${d.label} delivery mode">
        <option value="paper">${f === "hydrogen" ? (paperH2() ? "Study (tube trailer → pipeline; liquid H₂ for cryo-compressed; in the price)" : "Study (in station cost)") : "Study (truck → pipeline over time)"}</option>
        ${f === "hydrogen" ? `<optgroup label="HDSAM V5.0 (Argonne)">${Object.entries(HDSAM_MODE).map(([k, v]) => `<option value="${k}">${v[1]}</option>`).join("")}</optgroup>` : ""}
        ${HCSAM[f] ? `<optgroup label="HCSAM (Argonne)">${Object.entries(HCSAM_MODE).map(([k, v]) => `<option value="${k}">${v[1]}</option>`).join("")}<option value="rail">Rail (HCSAM rate, GREET emissions)</option></optgroup>` : ""}
        ${MIX[f] ? `<optgroup label="Modal mix"><option value="mix">Mix of modes (set shares below)</option></optgroup>` : ""}
        <optgroup label="Simple rates"><option value="truck">${f === "hydrogen" ? "Tube trailer truck only (HDSAM, no terminal)" : "Truck"}</option><option value="pipe">Pipeline</option></optgroup></select>
        <input type="number" id="dmi_${f}" min="0" max="3000" step="10" aria-label="${d.label} delivery distance, miles, one way" title="One-way delivery distance in miles (study: 62.1 mi = 100 km)"><span class="unit">mi one way</span></div>
      ${MIX[f] ? `<div class="mix" id="dmix_${f}" hidden>${MIX[f].map((m) => `<label><span>${MODE_NAME[m]} %</span><input type="number" id="dsh_${f}_${m}" min="0" max="100" step="5" aria-label="${d.label} share by ${MODE_NAME[m]}, percent"></label>`).join("")}</div>` : ""}
      <div class="res" id="dres_${f}"></div><div class="res impact" id="dimp_${f}"></div></div>`).join("") +
      `<div class="deliv"><div class="head">Natural gas (CNG and RNG)</div>
      <div class="row"><label class="ngd"><span>Utility delivery to the station</span><input type="number" id="ngd_deliv" min="0" max="5" step="0.01" aria-label="Natural gas utility delivery cost, dollars per diesel gallon equivalent"><span class="unit">$/DGE</span></label></div>
      <div class="row"><label class="ngd"><span>Station (compression, storage, dispensing)</span><input type="number" id="ngd_station" min="0" max="5" step="0.01" aria-label="CNG station cost, dollars per diesel gallon equivalent"><span class="unit">$/DGE</span></label></div>
      <div class="res" id="dres_ng"></div></div>`;
    for (const k of ["deliv", "station"]) $("ngd_" + k).addEventListener("change", (e) => {
      const v = Number(e.target.value), st = NG_STUDY(CASE_IX[S.priceCase], S.year)[k] * DSL_KWH_GAL;
      S.ngd = Object.assign({ deliv: null, station: null }, S.ngd);
      S.ngd[k] = !(v >= 0) || e.target.value === "" || Math.abs(v - st) < 0.005 ? null : v;
      update();
    });
    for (const f in DELIV) {
      $("dmode_" + f).addEventListener("change", (e) => { S.deliv[f].mode = e.target.value; update(); });
      $("dmi_" + f).addEventListener("change", (e) => { S.deliv[f].mi = Math.max(0, Number(e.target.value) || 0); update(); });
      for (const m of MIX[f] || []) $(`dsh_${f}_${m}`).addEventListener("change", (e) => {
        S.deliv[f].sh = Object.assign({}, DEFAULT.deliv[f].sh, S.deliv[f].sh || {}, { [m]: Math.max(0, Number(e.target.value) || 0) });
        update();
      });
    }
    $("dtruck").innerHTML = `<option value="DICET">Diesel (baseline: HDSAM and HCSAM trucks)</option><option value="own">Each fuel's own truck (runs on the fuel and pathway it delivers)</option>` +
      uniq(recsOf("c8tank", "Regional").filter((r) => r.pt !== "DICET").map((r) => r.pt + "|" + r.pw))
        .map((k) => `<option value="${k}">${ptLab(...k.split("|"))}</option>`).join("");
    for (const k in DEFAULT.dpar) {
      if (DPAR_SEL.includes(k)) $(k).addEventListener("change", (e) => { S.dpar[k] = e.target.value; update(); });
      else $(k).addEventListener("change", (e) => { S.dpar[k] = Math.max(0, Number(e.target.value) || 0); update(); });
    }
    $("pricesReset").addEventListener("click", () => { S.price = {}; update(); });
    $("econInputs").innerHTML = ECON.map((d, i) => [d, i]).sort((a, b) => (b[0] === OWN) - (a[0] === OWN)).map(([d, i]) => `<label class="field num-field"><span>${d.label} <small>(${d.unit})</small>` +
      (d.tip ? `<button type="button" class="info" data-tip="${d.tip}" aria-label="About: ${d.label}"><svg class="ico" aria-hidden="true"><use href="#i-info"/></svg></button>` : "") + `</span>` +
      `<input type="number" id="econ_${i}" step="${d.step}" min="${d.min || 0}"${d.max ? ` max="${d.max}"` : ""}><small class="ref" id="econRef_${i}"></small></label>`).join("");
    ECON.forEach((d, i) => $("econ_" + i).addEventListener("change", (e) => {
      const typed = Number(e.target.value), ref = toShown(d, d.meta(DS.meta));
      const v = d.int && e.target.value !== "" && Number.isFinite(typed) ? Math.max(d.min, Math.min(d.max, Math.round(typed))) : typed;
      if (d.int && v !== typed) toast(`${d.label}: whole years from ${d.min} to ${d.max}.`);
      if (e.target.value === "" || !(v >= 0) || Math.abs(v - ref) < 1e-9) delete S.econ[d.k]; else S.econ[d.k] = v;
      update();
    }));

    $("idxType").addEventListener("change", (e) => { S.idx.type = e.target.value; S.idx.to = null; fillIndex(); update(); });
    for (const k of ["idxFrom", "idxTo"]) $(k).addEventListener("change", (e) => { S.idx[k === "idxFrom" ? "from" : "to"] = Number(e.target.value); fillIndex(); update(); });
    for (const k of ["idxA", "idxB"]) $(k).addEventListener("change", (e) => { S.idx[k === "idxA" ? "a" : "b"] = Number(e.target.value) || null; update(); });
    $("econReset").addEventListener("click", () => { S.econ = {}; S.idx = JSON.parse(JSON.stringify(DEFAULT.idx)); update(); });
    if (ELX && ELX.aeo) $("gridMode").querySelector('option[value="paper"]').insertAdjacentHTML("afterend", `<optgroup label="U.S. grid outlook (EIA AEO 2026, via R&amp;D GREET 2026)">` +
      ELX.aeo.cases.map((c) => `<option value="aeo:${c.id}">${esc(c.label.replace(/^EIA AEO 2026 /, "").replace(/, via GREET 2026$/, ""))} (${fmt(c.calendar["2040"], 0)} g CO₂e/kWh in 2040)</option>`).join("") + "</optgroup>");
    $("gridMode").insertAdjacentHTML("beforeend", LCA ? `<optgroup label="Grid region (GREET 2025, DOE Needs Study regions)">` +
      LCA.meta.regions.map((r) => `<option value="reg:${r}">${r}</option>`).join("") + "</optgroup>" : "");
    $("lcaInd").innerHTML = Object.entries(LCA_IND).map(([k, v]) => `<option value="${k}">${v.label} (${v.unit})</option>`).join("");
    $("lcaInd").addEventListener("change", (e) => { S.lcaInd = e.target.value; update(); });
    $("lcaBy").addEventListener("click", (e) => { const v = e.target.dataset && e.target.dataset.v; if (!v) return; S.lcaBy = v; update(); });
  }
  // effect of a delivery choice on the TA-TCO of that fuel's trucks in the current scenario (median over its rows)
  /* ---------- fuel cost breakdown for the TA-TCO hover ----------
     Splits a fuel's delivered price into the study's components, discounted over the ownership years (fuel use per year
     is constant, so the PV shares split the "Fuel / electricity" segment exactly): hydrogen production + plant-to-station
     delivery (HDSAM tube trailer/pipeline; liquid H2 for cryo-compressed) + station (h2_components file); methanol production + transport (Cui & Aziz, truck to
     pipeline) + refueling ($10/t, 2022$) + road tax (methanol_prices_v2); ammonia transport + production and refueling.
     A delivery mode chosen on the page replaces the study's delivery with its terminal / liquefaction / transport parts. */
  const FUEL_OF = { MICET: "methanol", AICET: "ammonia", "HFCET-350bar": "hydrogen", "HFCET-700bar": "hydrogen", "HFCET-cc": "hydrogen" };
  const PANEL_OF = { MICET: "methanol", AICET: "ammonia", "HFCET-350bar": "h2_350", "HFCET-700bar": "h2_700", "HFCET-cc": "h2_cc" };
  const CPI22 = 313.689 / 292.655, MEOH_TAX = (0.244 + 0.35) / 37.95 * CPI22, MEOH_REFUEL = 10 * CPI22 / 5530;
  // ammonia refueling of the study's pump price ($/kWh; build_prices_efuel.py NH3_REFUEL, $32/t; SI table of transport and refueling costs)
  const NH3_REFUEL = 0.16 / 33.705 * (313.689 / 240.007);
  /* Other fuels, split from the study's own price build-ups (2024$/kWh, no markup):
     diesel (AEO2023 retail) = price before road tax + road tax (federal $0.244 + state $0.35 per gal, 2022$);
     HVO and e-diesel (add_tierA_pathways_website.py) = production + rack-to-pump distribution ($0.15/gal) + road tax;
     CNG and RNG (batchY/ng_prices.py) = gas (Henry Hub or RNG production) + utility delivery (AEO2023 industrial or
     commercial delivered price less Henry Hub) + private CNG station (EIA, 2021$0.98/DGE) + road tax at diesel parity,
     gas priced per HHV MMBtu and used per LHV kWh;
     grid charging (Ledna et al. 2024) is a delivered price and is not split further. */
  const OTHER_FUEL = { DICET: "diesel", HET: "diesel", PHET: "diesel", "CNG-ICET": "cng", "CNG-HET": "cng", BET: "electricity" };
  const MMBTU_KWH = 293.07107, DSL_KWH_GAL = 37.95, NG_HH22 = [3.49, 2.91, 3.68, 3.94, 3.91, 3.77],
    NG_IND22 = [4.59, 3.91, 4.52, 4.77, 4.74, 4.59], NG_COM22 = [8.85, 8.22, 8.69, 9.00, 9.08, 9.22], // AEO2023 Reference, 2022$/MMBtu (HHV), 2025-2050
    NG_STN = 0.98 * 1.1576521386131307 / 0.137381, // private CNG station, 2021$0.98/DGE -> 2024$/MMBtu
    NG_K = 1046.534081515088 / 941.1117149503365 / MMBTU_KWH / 0.995; // per HHV MMBtu -> per LHV kWh, 0.5% station loss
  const userMult = (k) => { const m = multipliers(); return m[k] != null ? m[k] : 1; };
  function otherSplit(pt, pw, y0, c) {
    const f = OTHER_FUEL[pt];
    if (!f || !pw) return null;
    if (f === "electricity" || pw === "Diesel + Grid Electricity")
      return [[f === "electricity" ? "Charging, delivered price (energy, demand charges, charger; Ledna et al. 2024)" : "Diesel and grid charging (blended, not split)", 1]];
    const ref = (DS.meta.price_series_usd_per_kwh || {})[f + "|" + pw];
    if (!ref) return null;
    const n = ownYears(), ir = userDisc(), ix = CASE_IX[c];
    const ys = Object.keys(ref).map(Number), yMin = Math.min(...ys), yMax = Math.max(...ys);
    const acc = new Map(); let tot = 0;
    const add = (k, v) => acc.set(k, (acc.get(k) || 0) + v);
    const tax = MEOH_TAX; // same diesel-parity road tax per kWh
    for (let t = 1; t <= n; t++) {
      const y = Math.min(yMax, Math.max(yMin, y0 + t - 1)), b = Math.pow(1 + ir, -t);
      let price = ref[String(y)][ix] * userMult(pw === "Diesel (AEO)" ? "diesel" : pw);
      if (f === "cng") {
        const g = NG_STUDY(ix, y), dl = ngUser("deliv") ?? g.deliv, st = ngUser("station") ?? g.station;
        price += dl - g.deliv + st - g.station;
        add(pw.startsWith("RNG") ? "Production (RNG: biogas collection and upgrading)" : "Production (natural gas at Henry Hub)", (price - dl - st - tax) * b);
        add("Delivery (utility pipeline to station)", dl * b);
        add("Station (compression, storage, dispensing)", st * b);
      } else if (pw === "Diesel (AEO)") {
        add("Crude, refining, distribution and margins (AEO retail less tax)", (price - tax) * b);
      } else {
        const dl = 0.15 / DSL_KWH_GAL;
        add(pw === "E-Diesel (FT)" ? "Production (green H₂, CO₂ capture, Fischer–Tropsch)" : "Production (feedstock and hydrotreating)", (price - dl - tax) * b);
        add("Distribution (rack to pump)", dl * b);
      }
      add("Road tax", tax * b);
      tot += price * b;
    }
    return tot > 0 ? [...acc].map(([k, v]) => [k, v / tot]) : null;
  }
  function energySplit(pt, pw, y0, c, dp) {
    const V = T.VARIANTS[pt];   // v105: hybrids as their engine truck's fuel; plug-ins blend fuel and depot charging
    if (V && V.base === "PHET") return pw ? [["Fuel and depot grid charging (blended, not split)", 1]] : null;
    if (V) pt = V.ice;
    if (OTHER_FUEL[pt]) return otherSplit(pt, pw, y0, c);
    const f = FUEL_OF[pt], pk = PANEL_OF[pt];
    if (!f || !pw) return null;
    const ref = (DS.meta.price_series_usd_per_kwh || {})[pk + "|" + pw], stn = DS.meta.paper_h2_station_usd_per_kg;
    if (!ref || (f === "hydrogen" && !stn)) return null;
    const n = ownYears(), ir = userDisc(), d = DELIV[f], ix = CASE_IX[c];
    const leg = S.deliv[f].mode !== "paper" && dp && dp[pw] ? dp[pw].leg : null;
    const ys = Object.keys(ref).map(Number), yMin = Math.min(...ys), yMax = Math.max(...ys);
    const acc = new Map(); let tot = 0;
    const add = (k, v) => acc.set(k, (acc.get(k) || 0) + v);
    for (let t = 1; t <= n; t++) {
      const y = Math.min(yMax, Math.max(yMin, y0 + t - 1)), b = Math.pow(1 + ir, -t), price = ref[String(y)][ix] * userMult(pw);
      const dl = paperTransport(f, y, f === "hydrogen" ? pk : null, c) / d.kwhPerT;
      const st = f === "hydrogen" ? stn[pk][String(Math.min(y, Math.max(...Object.keys(stn[pk]).map(Number))))][ix] / H2_KWH_PER_KG : f === "methanol" ? MEOH_REFUEL : f === "ammonia" ? NH3_REFUEL : 0;
      const tax = f === "methanol" ? MEOH_TAX : 0;
      add("Production", (price - dl - st - tax) * b);
      if (leg) {
        const v = leg.hdsam || leg.hcsam, k = leg.hdsam ? leg.hdsam.k24 : 1;
        if (v && v.terminal != null) {
          add("Delivery: terminal", v.terminal * k * 1000 / d.kwhPerT * b);
          if (v.liquefaction > 0) add("Delivery: liquefaction", v.liquefaction * k * 1000 / d.kwhPerT * b);
          add(S.deliv[f].mode.endsWith("pipe") ? "Delivery: pipeline" : "Delivery: trucking", (v.transport * k * 1000 + (leg.swap ? leg.swap.du * 1000 : 0)) / d.kwhPerT * b);
        } else add(`Delivery: ${MODE_NAME[S.deliv[f].mode] || "chosen mode"}`, leg.usdPerT / d.kwhPerT * b);
        tot += (price - dl + leg.usdPerT / d.kwhPerT) * b;
      } else {
        add(f === "hydrogen" ? "Delivery, plant to station (study: HDSAM tube trailer/pipeline; liquid H₂ for cryo-compressed)" : "Transport (study: truck, shifting to pipeline)", dl * b);
        tot += price * b;
      }
      if (st) add(f === "hydrogen" ? "Station (compression, storage, dispensing)" : "Refueling station", st * b);
      if (tax) add("Road tax", tax * b);
    }
    return tot > 0 ? [...acc].map(([k, v]) => [k, v / tot]) : null;
  }
  function energyHover(b, M) {
    let sp = b.pw ? energySplit(BP(b.pt), b.pw, S.year, S.priceCase, LAST.dp) : null, note = "";
    if (b.pt === "MY" && S.mine) b = Object.assign({}, b, { pt: S.mine.pt, pw: S.mine.fs === "other" ? null : S.mine.pw }), sp = b.pw ? energySplit(b.pt, b.pw, S.year, S.priceCase, LAST.dp) : null;
    const fpt = T.fuelPt(b.pt);   // v105 trucks: the pathways of their engine truck's fuel
    if (!b.pw && (FUEL_OF[fpt] || OTHER_FUEL[fpt])) { // bar pools the pathways: average their shares
      const dsl = OTHER_FUEL[fpt] === "diesel", base = b.pt === "PHET" ? ["Diesel + Grid Electricity", "Diesel (AEO)"] : ["Diesel (AEO)"];
      const pool = FUEL_OF[fpt] ? DELIV[FUEL_OF[fpt]].pws : dsl ? base : OTHER_FUEL[fpt] === "cng" ? ["CNG (Fossil NA)", "RNG (Landfill Gas)", "RNG (Dairy Manure)"] : ["Electricity (US grid avg)"];
      const pws = pool.filter((w) => !S.hidePw.includes(w)).slice(0, dsl ? 1 : 9), m = new Map();
      const all = pws.map((w) => energySplit(b.pt, w, S.year, S.priceCase, LAST.dp)).filter(Boolean);
      for (const a of all) for (const [k, w] of a) m.set(k, (m.get(k) || 0) + w / all.length);
      if (all.length) {
        sp = [...m].sort((a, c) => /^(Production|Crude)/.test(c[0]) - /^(Production|Crude)/.test(a[0]));
        if (all.length > 1) note = ` (average over ${all.length} pathways; select "By fuel pathway" for each)`;
      }
    }
    if (!sp) return "";
    const v = b.comps.energy;
    return "<br>" + sp.map(([k, w]) => `  · ${k}: ${fmt(v * w, M.dCost + 1)} (${fmt(100 * w, 0)}%)`).join("<br>") + `<br><i>Split by the delivered-price components${note}</i>`;
  }
  /* ---------- replacement cost breakdown for the TA-TCO hover ----------
     The parts each truck buys within the ownership years, from the duty-cycle engine (js/ops.js, replaced): battery at the
     end of its cycle life, engine after 1,000,000 mi of engine use, fuel-cell stack after its operating hours, glider
     every 1,200,000 mi (with the automation kit on driverless trucks). Tires, brakes and fluids are in maintenance. */
  const REP_NAME = { battery: "Battery", fuelcell: "Fuel-cell stack", ice: "Engine", glider: "Glider (cab and chassis)" };
  function repHover(b, rows, M) {
    const note = "<br><i>Tires, brakes, fluids and other wear parts are in Maintenance & repair, not here</i>", n = ownYears();
    if (!(b.comps.rep > 0)) return `<br>  · No part reaches its replacement life within the ${n} ownership years` + note;
    if (!opsReady()) return note;
    const spec = opsSpec(), A = {};
    for (const r of rows.filter((q) => q.pt === b.pt && q.rng === b.range && (!b.pw || q.pw === b.pw))) {
      const x = window.TruckOps.replaced(r, spec);
      if (x) for (const q of x.list) (A[q.c] || (A[q.c] = [])).push([q, r.n || 1]);
    }
    const pv = (k) => A[k].reduce((a, [q, w]) => a + w * q.pv, 0), sum = Object.keys(A).reduce((a, k) => a + pv(k), 0), med = (k, f) => T.wmedian(A[k].map(([q]) => f(q)), A[k].map(([, w]) => w));
    const lines = Object.keys(REP_NAME).filter((k) => A[k] && (pv(k) > 0 || k !== "glider")).map((k) => {
      const w = sum > 0 ? pv(k) / sum : 0, life = k === "fuelcell" ? `life ${fmt(med(k, (q) => q.fch), 0)} h of operation` : `life ${fmt(Math.round(med(k, (q) => q.lifeMi) / 1000) * 1000, 0)} mi at this use`;
      const kit = k === "glider" && rows.some((r) => r.role === "Driverless") ? ", incl. the automation kit" : "";
      return `  · ${REP_NAME[k]}: ${fmt(b.comps.rep * w, M.dCost + 1)} (${fmt(100 * w, 0)}%), $${fmt(med(k, (q) => q.price) * indexRatio() / 1000, 1)}k each${kit}, ${life}, ${fmt(med(k, (q) => q.n), 0)} in ${n} yr`;
    });
    return "<br>" + lines.join("<br>") + note + (isFc(BP(b.pt)) ? "<br><i>Hydrogen tanks and the motor are not replaced</i>" : "");
  }
  function deliveryImpact(f, dp) {
    if (!DELIV[f].pws.some((pw) => dp[pw]) || !SIMULATED) return "";
    const rows = rowsNow({ pathways: DELIV[f].pws, range: "best" }).filter((r) => DELIV[f].pws.includes(r.pw));
    if (!rows.length) return "";
    const p = T.withDefaults(DS.meta, Object.assign(baseParams(), { tcoMode: "tatco", tatcoLabMode: "hour", dslLabPerMi: null, fixedVmt: null, stdPayTons: null }));
    const d = rows.map((r) => { const a = T.payloadAdj(r, p); return T.fuelKwhPerPvtm(DS.meta, r, S.priceCase) * a.fe / a.k * ((dp[r.pw] && T.deliveryPv(dp[r.pw], r, S.priceCase) || {})[String(r.y)] || 0) * indexRatio(); });
    const tot = rows.map((r) => T.rowCost(DS.meta, r, p, S.priceCase).total); // paper delivery (no delivery params)
    const dm = T.wmedian(d), pct = 100 * T.wmedian(d.map((x, i) => x / tot[i]));
    // cradle-to-grave change: delivery stage with the chosen leg minus the study's
    const pd = T.withDefaults(DS.meta, Object.assign(baseParams(), { delivery: dp }));
    const gch = T.wmedian(rows.map((r) => T.rowGhg(DS.meta, r, pd).total - T.rowGhg(DS.meta, r, p).total));
    const gpc = 100 * T.wmedian(rows.map((r) => T.rowGhg(DS.meta, r, pd).total / T.rowGhg(DS.meta, r, p).total - 1));
    const gtx = Math.abs(gch) < 5e-4 ? " GHG: no change." : ` GHG: ${gch > 0 ? "+" : "−"}${fmt(Math.abs(gch), 2)} g CO₂e/ton-mi (${gpc > 0 ? "+" : "−"}${fmt(Math.abs(gpc), 1)}%).`;
    if (Math.abs(dm) < 5e-6) return "TA-TCO vs study: no change." + gtx;
    return `TA-TCO vs study: ${dm > 0 ? "+" : "−"}${fmt(Math.abs(dm), 4)} $/ton-mi (${pct > 0 ? "+" : "−"}${fmt(Math.abs(pct), 1)}%).` + gtx;
  }
  // index values for the chosen years (the boxes stay editable for other indexes or years)
  function fillIndex() {
    const I = INDEX[S.idx.type];
    if (!I) return;
    const ys = Object.keys(I.v).map(Number);
    S.idx.from = DS.meta.dollar_year || 2024; // the study's costs and the entered amounts are in these dollars
    if (!ys.includes(S.idx.to)) S.idx.to = ys[ys.length - 1];
    S.idx.a = I.v[S.idx.from] != null ? I.v[S.idx.from] : S.idx.a;
    S.idx.b = I.v[S.idx.to] != null ? I.v[S.idx.to] : S.idx.b;
  }
  function syncEcon() {
    ECON.forEach((d, i) => {
      const ref = toShown(d, d.meta(DS.meta)), inp = $("econ_" + i), u = S.econ[d.k];
      if (document.activeElement !== inp) inp.value = +(u != null ? u : ref).toFixed(4);
      inp.classList.toggle("changed", u != null);
      $("econRef_" + i).textContent = `study: ${+ref.toFixed(4)}`;
    });
    $("idxType").value = S.idx.type;
    const I = INDEX[S.idx.type], yrs = I ? Object.keys(I.v) : [];
    for (const [id, k] of [["idxFrom", "from"], ["idxTo", "to"]]) {
      $(id).innerHTML = yrs.filter((y) => k === "to" || Number(y) === (DS.meta.dollar_year || 2024)).map((y) => `<option${Number(y) === S.idx[k] ? " selected" : ""}>${y}</option>`).join("");
    }
    $("idxRow").hidden = S.idx.type === "none";
    $("idxA").value = S.idx.a || ""; $("idxB").value = S.idx.b || "";
    const ir = indexRatio();
    $("idxNote").textContent = S.idx.type === "none" ? "" : `All costs × ${fmt(ir, 3)} (${I.label} ${S.idx.to} / ${S.idx.from}). Enter prices, wages, truck costs, and fees in ${S.idx.from} dollars, and the carbon price in ${dollarYear()} dollars.`;
    annotateAcronyms($("idxNote"));

    const n = ownYears(), n0 = DS.meta.ownership_years, notes = [];
    if (n !== n0) notes.push(`Costs cover ${n} years of ownership; emissions and annual mileage stay on the study's ${n0}-year basis.`);

    if (n > n0) notes.push(`After year ${n0}, maintenance cost per mile is assumed to keep rising at the study's yearly rate.`);
    if (n > n0 && S.year + n - 1 > 2050) notes.push("Energy prices after 2050 stay at their 2050 values.");
    $("econNote").textContent = notes.join(" ");
  }
  function syncPrices() {
    if ($("priceBasis")) $("priceBasis").querySelectorAll("button").forEach((b) => {
      const on = b.dataset.v === (S.priceBasis || "pump"); b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on));
    });
    const dpNow = deliveryParams() || {};
    PRICES.forEach((d, i) => {
      const pp = priceParts(d, S.year, S.priceCase), ref = pp.ref, plant = S.priceBasis === "plant" && pp.rest != null;
      const lo = paperPrice(d, S.year, "l"), hi = paperPrice(d, S.year, "h");
      const inp = $("price_" + i), user = S.price[d.k];
      const shown = user != null ? (plant ? user - pp.rest : user) : (plant ? pp.prod : ref);
      if (document.activeElement !== inp) inp.value = shown.toFixed(d.d);
      inp.classList.toggle("changed", user != null);
      inp.setAttribute("aria-label", `${d.grp || ""} ${d.name} ${plant ? "production (plant-gate)" : "at-the-pump"} price, ${d.unit}`);
      const dl = dpNow[d.k] && (S.priceBasis === "plant" || user == null) ? " + your delivery change" : "";
      $("pref_" + i).textContent = (plant
        ? `study ${S.year} production ${fmt(pp.prod, d.d)} + delivery, station${pp.rest > 0 && /diesel|cng|methanol/.test(d.series) ? " and tax" : ""} ${fmt(pp.rest, d.d)} = at the pump ${fmt(user != null ? user : ref, d.d)}${dl}`
        : `study ${S.year}: ${fmt(ref, d.d)} (low ${fmt(lo, d.d)} – high ${fmt(hi, d.d)})${pp.rest == null && S.priceBasis === "plant" ? ", delivered price, not split" : ""}${dl ? dl.replace(" + ", " · plus ") : ""}`) +
        (user != null && ref > 0 ? ` · yours ${user >= ref ? "+" : ""}${fmt(100 * (user / ref - 1), 0)}% at the pump` : "");
    });
    {
      const st = NG_STUDY(CASE_IX[S.priceCase], S.year), N = Object.assign({ deliv: null, station: null }, S.ngd);
      for (const k of ["deliv", "station"]) {
        const inp = $("ngd_" + k); if (!inp) continue;
        if (document.activeElement !== inp) inp.value = (N[k] != null ? N[k] : st[k] * DSL_KWH_GAL).toFixed(2);
        inp.classList.toggle("changed", N[k] != null);
      }
      const typed = CNG_PWS.filter((w) => S.price[w] != null && S.priceBasis !== "plant");
      $("dres_ng").innerHTML = `Study (${S.year}, ${({ l: "low", m: "medium", h: "high" })[S.priceCase]} case, 2024$): utility delivery $${fmt(st.deliv * DSL_KWH_GAL, 2)}/DGE (AEO2023 delivered gas price less Henry Hub: industrial customers low, commercial high, midpoint medium), station $${fmt(st.station * DSL_KWH_GAL, 2)}/DGE (EIA, private CNG station), both inside the at-the-pump CNG and RNG prices; your values replace them in every price case.` +
        (typed.length ? `<br><b>Not applied to ${typed.join(", ")}:</b> you typed an at-the-pump price, which already includes delivery. Switch Energy prices to "Production + delivery" to build the price from parts.` : "");
    }
    const tk = tankerPerMile();
    const dp = deliveryParams() || {};
    for (const f in DELIV) {
      const D = S.deliv[f], d = DELIV[f];
      $("dmode_" + f).value = D.mode;
      const mi = $("dmi_" + f);
      if (D.mode !== "paper") D.mi = snapMi(f, D.mode, D.mi);
      if (document.activeElement !== mi || Number(mi.value) !== D.mi) mi.value = D.mi;
      mi.disabled = D.mode === "paper";
      if (MIX[f]) {
        $("dmix_" + f).hidden = D.mode !== "mix";
        const sh = Object.assign({}, DEFAULT.deliv[f].sh, D.sh || {});
        for (const m of MIX[f]) if (document.activeElement !== $(`dsh_${f}_${m}`)) $(`dsh_${f}_${m}`).value = sh[m];
      }
      mi.title = `One-way distance: ${fmt(D.mi * KM_PER_MI, 0)} km`;
      const own = S.dpar.dtruck === "own", paperT = paperTransport(f, S.year), leg = deliveryLeg(f, tk, own ? d.pws[0] : null);
      const CASE_NAME = { l: "low", m: "median", h: "high" };
      let txt = f !== "hydrogen" ? `Study ${S.year}: ${d.show(paperT)} transport (${fmt(100 * Math.min(1, Math.max(0, (2050 - S.year) / 20)), 0)}% by truck).` :
        !paperH2() ? "Study: no delivery leg (production + station cost)." :
        `Study ${S.year}: ${d.show(paperT)} plant-to-station delivery (HDSAM tube trailer and pipeline, ${CASE_NAME[S.priceCase]} price case; cryo-compressed ${d.show(paperTransport(f, S.year, "h2_cc"))}), part of the hydrogen price.`;
      if (leg) {
        if (leg.hdsam) txt += ` HDSAM, ${{ base: 200, mkt50: 50, mkt1000: 1000 }[S.dpar.h2mkt]} t/day market: $${fmt(leg.hdsam.usd, 2)}/kg in 2020$ = $${fmt(leg.hdsam.usd * leg.hdsam.k24, 2)}/kg in 2024$ (terminal${D.mode === "hd_lh2" ? ", liquefier" : ""} and transport).`;
        if (leg.hcsam) txt += ` HCSAM, ${fmt(Number(S.dpar.cmkt), 0)} t/day market: $${fmt(leg.hcsam.usd * 1000, 1)}/t in 2024$${D.mode === "hc_truck" ? " (terminal and transport)" : ""}.`;
        if (leg.rail) txt += ` Rail: HCSAM waybill rate $${fmt(leg.rail.usd * 1000, 1)}/t in 2024$; GREET freight-rail emissions.`;
        const sws = leg.swap ? [leg.swap] : (leg.mix || []).map((x) => x[2].swap).filter(Boolean);
        if (sws.length) { const a = sws[0].a; txt += ` Delivery truck${own ? " for the " + PW_LABEL_SHORT(sws[0].key.split("|")[1]) + " pathway" : ""}: ${ptLab(...sws[0].key.split("|"))}, ${a.tier}-mi range tier${a.refuel ? " (round trip longer than its range: needs en-route charging or refueling)" : ""}.`; }
        if (leg.swap) txt += ` Vs diesel truck: ${leg.swap.du >= 0 ? "+" : "−"}${d.show(Math.abs(leg.swap.du) * 1000)}, ${leg.swap.dg >= 0 ? "+" : "−"}${fmt(Math.abs(leg.swap.dg) * 1000 / d.kwhPerT, 2)} g CO₂e/kWh of fuel.`;
        if (leg.mix) txt += ` Mix (shares scaled to 100%): ${leg.mix.map(([m, w, l]) => `${fmt(100 * w, 0)}% ${MODE_NAME[m]} ${d.show(l.usdPerT)}`).join(", ")}.`;
        const per = d.show(leg.usdPerT);
        txt += ` Selected (${fmt(D.mi, 0)} mi = ${fmt(D.mi * KM_PER_MI, 0)} km): ${per} ${leg.hdsam || leg.hcsam || leg.rail || leg.mix ? "delivery" : "transport"}, ${fmt(leg.gPerT / d.kwhPerT, 1)} g CO₂e/kWh of fuel` +
          `; pump price ${Math.abs(leg.usdPerT - paperT) < 0.05 ? "±" : leg.usdPerT > paperT ? "+" : "−"}${d.show(Math.abs(leg.usdPerT - paperT) * fuelMarkup())}` +
          `${f === "hydrogen" && !paperH2() ? "" : " vs study (first year" + (f === "hydrogen" ? ", 350/700 bar" : "") + ")"}.`;
      }
      // who pulls the load: shown first, in plain words
      const TRUCK_MODES = ["hd_tube", "hd_lh2", "hc_truck", "truck"], usesTruck = TRUCK_MODES.includes(D.mode) || (D.mode === "mix" && (leg && leg.mix || []).some(([m, w]) => w > 0 && TRUCK_MODES.includes(m)));
      if (leg && D.mode !== "paper") {
        const who = !usesTruck ? (D.mode === "rail" ? "Carried by: diesel freight train." : D.mode.endsWith("pipe") ? "Carried by: pipeline (no truck)." : "")
          : S.dpar.dtruck === "DICET" ? "Truck powertrain: diesel (the default in Argonne's HDSAM and HCSAM). Change it with \u201cTruck that carries the fuel\u201d above."
          : S.dpar.dtruck === "own" ? `Truck powertrain: runs on its own cargo (${f === "hydrogen" ? "hydrogen fuel-cell truck" : f === "ammonia" ? "ammonia engine truck" : "methanol engine truck"}, same pathway as the fuel).`
          : `Truck powertrain: ${ptLab(...S.dpar.dtruck.split("|"))}.`;
        let cost = ` Delivery cost: ${d.show(leg.usdPerT)}; emissions ${fmt(leg.gPerT / d.kwhPerT, 1)} g CO\u2082e per kWh of fuel delivered.`;
        const v = leg.hdsam || leg.hcsam;
        if (v && v.terminal != null) {
          const k = leg.hdsam ? leg.hdsam.k24 * 1000 : 1000, trk = (v.transport * k) + (leg.swap ? leg.swap.du * 1000 : 0);
          const isPipe = D.mode.endsWith("pipe"), bits = [`terminal ${d.show(v.terminal * k)}`];
          if (v.liquefaction > 0) bits.push(`liquefaction ${d.show(v.liquefaction * k)}`);
          bits.push(`${isPipe ? "pipeline" : "trucking"} ${d.show(trk)}`);
          cost += ` Breakdown: ${bits.join(" + ")} (2024$).`;
        }
        txt = (who ? who + cost : cost.trim()) + " \u2014 Details: " + txt;
      }
      if (D.mode === "paper" && S.dpar.dtruck !== "DICET") txt = "The truck choice does not apply yet: \u201cStudy\u201d keeps the study's fixed delivery cost. Pick a delivery mode (for example HDSAM tube trailer) to see the effect of the truck. " + txt;
      if (own && leg && leg.usdPerT != null) {
        const per = d.pws.map((pw) => [pw, dp[pw] && dp[pw].leg]).filter((x) => x[1]);
        if (per.length) txt += ` Own-fuel trucks by pathway: ${per.map(([pw, l]) => `${PW_LABEL_SHORT(pw)} ${d.show(l.usdPerT)}, ${fmt(l.gPerT / d.kwhPerT, 1)} g CO₂e/kWh`).join("; ")}.`;
      }
      $("dres_" + f).textContent = txt;
      $("dimp_" + f).textContent = deliveryImpact(f, dp);
      annotateAcronyms($("dres_" + f));
      annotateAcronyms($("dimp_" + f));
    }
    for (const k in DEFAULT.dpar) if (!DPAR_SEL.includes(k) && document.activeElement !== $(k)) $(k).value = S.dpar[k];
    for (const k of DPAR_SEL) $(k).value = S.dpar[k];
    const tkPerTkm = (pay) => tk.usdPerMi * 2 / KM_PER_MI / pay;
    $("deliveryTruckNote").textContent = `Explorer's diesel fuel-tanker truck (${tk.y}, ${tk.driverless ? "driverless" : "with driver"}), with your price and labor settings: ` +
      `${fmt(tk.usdPerMi, 2)} $/mi and ${fmt(tk.gPerMi, 0)} g CO₂e/mi, out loaded and back empty; that is ${fmt(tkPerTkm(S.dpar.pay_methanol), 3)} $/t·km at an ${fmt(S.dpar.pay_methanol, 1)}-t payload.`;
    if (S.dpar.dtruck === "own") {
      $("deliveryTruckNote").textContent += " Own-fuel trucks: each fuel and pathway is delivered by the explorer's Class 8 regional tanker running on it (gray methanol by a gray-methanol truck, green hydrogen by a green-hydrogen fuel-cell truck, and so on), so the delivery cost and emissions follow that pathway's truck.";
    } else if (S.dpar.dtruck !== "DICET") {
      const a = truckPerMile(S.dpar.dtruck, null), dd = truckPerMile("DICET", null);
      $("deliveryTruckNote").textContent += ` Chosen delivery truck, ${ptLab(...S.dpar.dtruck.split("|"))}: ${fmt(a.usdPerMi, 2)} $/mi and ${fmt(a.gPerMi, 0)} g CO₂e/mi (all range tiers), payload ${fmt(100 * a.load / dd.load, 0)}% of the diesel truck's.`;
    }
    annotateAcronyms($("deliveryTruckNote"));
  }

  /* ---------------- payload notes (custom density, allowance) ---------------- */
  const DENS_PRESETS = [[5, "NMFC 175"], [8, "NMFC 100"], [10.5, "NMFC 92.5"], [13.5, "NMFC 85"], [17.5, "NMFC 70"], [26.25, "NMFC 65"]];
  function syncPayloadNotes(tanker) {
    $("rhoPresets").innerHTML = DENS_PRESETS.map(([v, l]) => `<button type="button" class="chip mini${S.rho === v ? " on" : ""}" data-rho="${v}" data-tip="National Motor Freight Classification (${l}): ${v} lb/ft³">${l} · ${v}</button>`).join("");
    const rows = S.density === "custom" && !tanker ? rowsNow() : [];
    if (rows.length) {
      const ad = rows.map((r) => T.payloadAdj(r)), cube = ad.filter((a) => a.cube).length;
      $("rhoNote").textContent = `Payload ${fmt(T.wmedian(ad.map((a) => a.out)), 1)} short tons per trip (median over the trucks shown); ${cube === ad.length ? "all trucks fill by volume (cube-out)" : cube === 0 ? "all trucks fill by weight (weight-out)" : `${fmt(100 * cube / ad.length, 0)}% fill by volume`}. Trucks switch from cube-out to weight-out at about ${fmt(T.wmedian(rows.map((r) => r.rho_star)), 1)} lb/ft³. The duty cycle is re-run at this density: energy, charging and refueling stops, trips and battery wear follow.`;
      annotateAcronyms($("rhoNote"));
    } else $("rhoNote").textContent = "";
    const A = Object.assign({ lb: 2000, bet: true, cng: true, h2: false }, S.allow);
    $("allowNote").textContent = S.vehicle === "c7box" ? "Class 7 box trucks are not affected (the allowance applies to Class 8 trucks)." :
      `BET: ${A.bet ? fmt(A.lb, 0) : 0} lb (study: 2,000 lb) · CNG: ${A.cng ? fmt(A.lb, 0) : 0} lb (study: 2,000 lb) · HFCET and PHFCET: ${A.h2 ? fmt(A.lb, 0) : 0} lb (study: none).`;
  }

  /* ---------------- saved scenarios (this browser) ---------------- */
  const SAVE_KEY = "truckExplorer.savedScenarios.v1";
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function loadSaved() { // a damaged entry is left out
    try { const l = JSON.parse(localStorage.getItem(SAVE_KEY)); return Array.isArray(l) ? l.filter((x) => x && typeof x === "object" && typeof x.name === "string" && x.state && typeof x.state === "object") : []; } catch (e) { return []; }
  }
  function storeSaved(list) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
  function stateDiff() {
    const d = {};
    for (const k in S) if (k !== "tab" && JSON.stringify(S[k]) !== JSON.stringify(DEFAULT[k])) d[k] = JSON.parse(JSON.stringify(S[k]));
    d.preset = S.preset;
    return d;
  }
  function syncSaved() {
    const list = loadSaved();
    $("savedList").innerHTML = list.length ? `<div class="saved-head">Saved in this browser</div>` + list.map((x, i) =>
      `<span class="saved-item${x.name === S.name ? " on" : ""}"><button type="button" class="load" data-i="${i}" title="Restore this scenario (saved ${esc(x.saved)})">${esc(x.name)}</button><button type="button" class="del" data-del="${i}" aria-label="Delete ${esc(x.name)}">×</button></span>`).join("") : "";
  }
  function restoreSaved(i) {
    const x = loadSaved()[i];
    if (!x) return;
    const bad = applyState(x.state); S.name = x.name; LINKED = true; BOX_MSG.clear(); syncUi(); calculate();
    toast(`Restored “${x.name}”.${bad ? " " + badText(bad) : ""}`, bad ? { duration: 7000 } : null);
  }
  const SAVE_MAX = 30;
  function saveScenario(how) {
    let name = ($("scName").value || "").trim();
    if (!name) { toast("Enter a name for the scenario first."); $("scName").focus(); return; }
    const all = loadSaved(), old = all.find((x) => x.name === name);
    if (old && how === "copy") { let k = 2; while (all.some((x) => x.name === `${name} (${k})`)) k++; name = `${name} (${k})`; }
    else if (old && how !== "replace") {
      S.name = name;
      const same = JSON.stringify(Object.assign({}, old.state, { name: "", tab: "" })) === JSON.stringify(Object.assign({}, stateDiff(), { name: "", tab: "" }));
      if (!same) { $("scAskText").textContent = `A scenario named “${name}” is already saved with other settings.`; $("scAsk").hidden = false; $("scReplace").focus(); return; }
    }
    $("scAsk").hidden = true;
    if (!all.some((x) => x.name === name) && all.length >= SAVE_MAX) { toast(`${SAVE_MAX} scenarios are saved, the most this list holds. Delete one first.`, { duration: 6000 }); return; }
    S.name = name; $("scName").value = name;
    const list = all.filter((x) => x.name !== name);
    list.unshift({ name, saved: new Date().toLocaleString(), state: stateDiff() });
    if (storeSaved(list)) toast(`Saved “${name}” in this browser.`); else toast("This browser does not allow saving; use Copy link instead.");
    update();
  }
  function applyState(raw) {
    const keep = { tab: S.tab }, q = cleanState(raw), d = q.st;
    S = JSON.parse(JSON.stringify(DEFAULT));
    Object.assign(S, JSON.parse(JSON.stringify(d)), keep);
    S.allow = Object.assign({}, DEFAULT.allow, d.allow || {});
    S.price = Object.assign({}, d.price || {});
    S.deliv = JSON.parse(JSON.stringify(DEFAULT.deliv));
    for (const f in d.deliv || {}) if (S.deliv[f]) Object.assign(S.deliv[f], d.deliv[f]);
    S.dpar = Object.assign({}, DEFAULT.dpar, d.dpar || {});
    S.econ = Object.assign({}, d.econ || {});
    S.idx = Object.assign({}, DEFAULT.idx, d.idx || {});
    S.ops = Object.assign({}, DEFAULT.ops, d.ops || {}); S.sta = Object.assign({}, DEFAULT.sta, d.sta || {}); cleanSta();
    S.av = Object.assign({}, DEFAULT.av, d.av || {}); S.cost = Object.assign({}, d.cost || {});
    return q.bad;
  }

  /* ---------------- long notes -> info buttons, collected in Method & data ---------------- */
  function moveNotes() {
    const about = $("tab-about"), groups = new Map();
    for (const p of [...document.querySelectorAll("p.hint")]) {
      if (p.id || about.contains(p) || p.textContent.trim().length < 140) continue;
      let det = p.closest("details");
      while (det && !det.querySelector(":scope > summary .sum-t")) det = det.parentElement && det.parentElement.closest("details");
      const sec = det ? det.querySelector(":scope > summary .sum-t").textContent.trim() : "Scenario builder";
      if (!groups.has(sec)) groups.set(sec, []);
      groups.get(sec).push(p.innerHTML);
      const b = document.createElement("button");
      b.type = "button"; b.className = "info more"; b.dataset.tip = p.textContent.replace(/\s+/g, " ").trim();
      b.setAttribute("aria-label", "Details: " + sec);
      b.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-info"/></svg><span>Details</span>';
      p.replaceWith(b);
    }
    if (!groups.size) return;
    const h = document.createElement("div");
    h.innerHTML = `<h3 id="notes">Notes on each assumption</h3><p>The same notes appear behind the <em>Details</em> buttons in the assumption panels.</p>` +
      [...groups].map(([k, ps]) => `<h4>${k}</h4>` + ps.map((x) => `<p>${x}</p>`).join("")).join("");
    about.appendChild(h);
  }

  /* table headers and row labels without their own data-tip get one on first hover */
  const TH_TIP = [
    [/^Powertrain, pathway/, "Truck powertrain and the fuel or electricity pathway that supplies it. Rows are sorted by cost at your carbon price, lowest first."],
    [/^Powertrain$/, "Truck powertrain (one fuel pathway as set under Fuel pathway: the median pathway of its fuel by default; technology outlooks pooled; least-cost design range, unless stated otherwise)."],
    [/^Range$/, "Design-range tier with the lowest cost for this powertrain and pathway (miles at full legal gross weight)."],
    [/^(TA-TCO|Standard TCO|Payload)/, "Cost of ownership without a carbon price, in the cost metric chosen in Step 1."],
    [/^C2G g/, "Cradle-to-grave greenhouse-gas intensity: fuel cycle (well-to-wheel) plus vehicle cycle, IPCC AR6 100-year GWPs."],
    [/^GC-TCO at/, "Cost of ownership plus the carbon charge (carbon price × cradle-to-grave emissions) at your carbon price."],
    [/^Carbon price for cost parity/, "Carbon price at which this option has the same cost as the option that is least-cost without a carbon price. \"None\" means that it emits more than that option, so a carbon price only increases the difference."],
    [/^S(\d+): /, "Value for this scenario, one row per powertrain (fuel pathways combined as set under Fuel pathway; technology outlooks pooled; each powertrain's least-cost design range, unless stated otherwise). The caption of the chart states which settings a study scenario uses."],
    [/^Δ S\d+ vs\. S1/, "Difference from Scenario 1: absolute change in the same unit, and percentage change in parentheses. Negative means lower than Scenario 1."],
    [/^Fuel$/, "Fuel or energy carrier delivered to the truck."],
    [/^Feedstock$/, "Primary resource the fuel is made from (crude oil, natural gas, biomass, water and electricity, ...)."],
    [/^Production and delivery$/, "Conversion route and delivery to the station, as modeled in GREET 2025."],
    [/^Upstream energy/, "Primary energy used upstream per kWh of fuel delivered to the truck, split into the feedstock stage and the fuel-production stage (MJ/kWh). Excludes the energy in the fuel itself."],
    [/^Fossil share/, "Share of the upstream energy that comes from coal, natural gas and petroleum; the rest is renewable, nuclear or biomass energy."],
    [/^Water, L\/kWh/, "Consumptive water use upstream per kWh of fuel delivered (liters withdrawn and not returned)."],
    [/^NOx, g\/kWh/, "Upstream nitrogen-oxide emissions per kWh of fuel delivered (feedstock and fuel production, not the tailpipe)."],
    [/^GREET 2025 source/, "GREET 2025 pathway used for these factors."],
    [/^Design range$/, "Range the truck is sized for at full legal gross weight."],
    [/^Engine or fuel cell$/, "Rated power of the engine or fuel-cell system."],
    [/^Motor$/, "Rated power of the electric traction motor (blank for engine-only trucks)."],
    [/^Battery$/, "Battery pack energy (nominal). Battery-electric and plug-in trucks use 90% of it."],
    [/^Fuel on board$/, "Usable fuel stored on board, as energy (kWh, lower heating value) and mass (kg)."],
    [/^Empty weight$/, "Curb (tare) weight of tractor or truck plus trailer, without payload."],
    [/^Payload capacity$/, "Legal payload: gross-weight limit (incl. federal alternative-fuel allowances) minus empty weight."],
    [/^Purchase price$/, "Purchase price including federal excise and state sales taxes, before resale value (2024 USD)."],
  ];
  function lazyTip(t) {
    if (!t || !t.closest) return null;
    const th = t.closest("table.data th");
    if (th) {
      const txt = (th.textContent || "").replace(/\s+/g, " ").trim();
      const hit = TH_TIP.find(([re]) => re.test(txt));
      if (hit) { th.setAttribute("data-tip", hit[1]); return th; }
      return null;
    }
    const td = t.closest("table.data td:first-child");
    if (td) {
      const txt = (td.textContent || "").replace(/\s+/g, " ").trim();
      const info = PATHWAY_INFO.find(([n]) => n === txt);
      const tip = ptPwTip(txt) || (info ? `${info[0]}: made from ${info[1].toLowerCase().startsWith("u.s.") ? info[1] : info[1].charAt(0).toLowerCase() + info[1].slice(1)}. ${info[2]}. Factors: ${info[3]} (GREET 2025).` : null);
      if (tip) { td.setAttribute("data-tip", tip); return td; }
    }
    return null;
  }

  /* ---------------- info & acronym tooltips ---------------- */
  function wireTips() {
    const tip = $("tip");
    let cur = null;
    const show = (b) => {
      const txt = b && b.getAttribute && b.getAttribute("data-tip");
      if (!txt) return;
      cur = b; tip.textContent = txt; tip.hidden = false;
      const maxW = Math.min(txt.length > 400 ? 480 : 340, window.innerWidth - 24);
      tip.style.width = "auto";
      tip.style.maxWidth = maxW + "px";
      const r = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      const left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2));
      tip.style.left = left + "px";
      const below = r.bottom + 8 + h < window.innerHeight;
      tip.style.top = Math.max(12, below ? r.bottom + 8 : r.top - h - 8) + "px";
    };
    const hide = () => { cur = null; tip.hidden = true; };
    document.addEventListener("mouseover", (e) => {
      const b = (e.target && e.target.closest && e.target.closest("[data-tip]")) || lazyTip(e.target);
      if (b && b !== cur) show(b);
      else if (!b && cur && !tip.contains(e.target)) hide();
    });
    document.addEventListener("focusin", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-tip]");
      if (b) show(b);
    });
    document.addEventListener("focusout", (e) => { if (cur && (e.target === cur || cur.contains(e.target))) hide(); });
    document.addEventListener("click", (e) => {
      const info = e.target && e.target.closest && e.target.closest(".info");
      if (info) { e.preventDefault(); e.stopPropagation(); show(info); }
      else if (cur) hide();
    }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
    window.addEventListener("scroll", hide, true);
  }

  /* ---------------- Plotly legend, axis-title & tick hover definitions ---------------- */
  const LEGEND_TIP = {
    "Realized outbound payload (short tons)": "Freight mass actually carried on each outbound trip (short tons = 2,000 lb), limited by trailer volume for light freight or by the legal gross-weight limit minus the truck's empty weight for dense freight.",
    "Vehicle cycle (build & replacements)": "Vehicle-cycle emissions: materials, component manufacturing, assembly, end of life, replacements and fluids over the ownership period, per delivered ton-mile.",
    "Component replacements and fluids": "Batteries, fuel-cell stacks, tires, lead-acid batteries and fluids replaced over the ownership period (GREET 2025 vehicle-cycle factors), per delivered ton-mile.",
    "Legal weight-out limit (GVWR)": "Largest payload the truck could legally carry: gross vehicle weight limit (80,000 lb for Class 8, plus federal allowances for alternative fuels) minus the truck's empty (tare) weight.",
    // Cost breakdown (costChart)
    "Truck purchase (net of resale)": "Upfront purchase price (glider, trailer, powertrain, storage, autonomy kit, and excise/sales taxes) minus discounted residual (resale) value, divided by discounted freight or mileage.",
    "Fuel / electricity": "Discounted expenditure over the ownership period on diesel, charging electricity (split between depot and corridor rates), hydrogen, natural gas, methanol, or ammonia, including road-fuel taxes on diesel, natural gas, and methanol.",
    "Component replacements": "Discounted mid-life replacements triggered by wear limits: batteries after 4,000 equivalent full cycles on grid electricity or 10,000 in charge-sustaining operation, fuel-cell stacks after 25,000 (2030) to 30,000 hours (2050) of driving on the stack, engines after 1,000,000 mi, and tractor gliders after 1.2 million miles.",
    "Labor": "Driver wages and benefits ($40.05/h in 2024$) paid per on-duty hour (driving, cargo handling, and replenishment), or driver wages per mile driven ($0.798/mi, ATRI 2025) in the per-mile mode; replaced in driverless service by remote supervision paid by the hour (1 operator per 10 trucks) in both modes.",
    "Insurance": "Liability insurance per mile ($0.080/mi) and insurance of the truck itself ($2.50 a month per $1,000 of its value in each year) over the ownership period.",
    "Registration": "Annual state and federal commercial vehicle registration and Heavy Vehicle Use Tax (HVUT) fees.",
    "Permits": "Annual operating permits and regulatory compliance fees for heavy-duty commercial freight service.",
    "Tolls and hub fees": "Tolls, plus the fee paid at each hub hand-over (four per round trip).",
    "Tolls": "Highway and bridge toll costs proportional to annual vehicle miles traveled.",
    "Maintenance & repair": "Scheduled preventive maintenance and unscheduled repairs per mile, rising with the truck's age. Multipliers: engine-only 1.00, hybrid 0.87, plug-in hybrid 0.84, battery-electric and fuel-cell trucks 0.75.",
    "CAPEX (Purchase, net)": "Capital expenditure: upfront truck & trailer purchase price (incl. powertrain, storage, autonomy kit, markup, and excise/sales taxes) minus discounted residual (resale) value.",
    "Fixed OPEX (Registration)": "Time-based fixed operating expenditure independent of mileage: annual state/federal commercial registration and Heavy Vehicle Use Tax (HVUT).",
    "Variable OPEX (Operating)": "Activity- and duty-driven operating expenditures: fuel or charging electricity, driver/remote-supervisor labor, maintenance & repair, per-mile insurance, highway tolls, and operating permits.",
    "REPLEX (Replacements)": "Replacement expenditure: discounted mid-life replacements triggered by wear limits (batteries by equivalent full cycles, fuel-cell stacks by hours of driving, engines after 1.0 million mi, tractor gliders after 1.2 million mi).",
    "CAPEX": "Capital expenditure: upfront vehicle & trailer purchase price net of discounted resale credit.",
    "Fixed OPEX": "Time-based fixed operating expenditure: annual registration and HVUT fees.",
    "Variable OPEX": "Operating expenditure scaling with truck activity: fuel/electricity, labor, maintenance & repair, insurance, tolls, and permits.",
    "REPLEX": "Mid-life component replacement expenditure (batteries, fuel-cell stacks, engines, and 1.2M-mi tractor glider).",
    "Low–high energy price": "Error bars spanning the low-to-high projected fuel or electricity price cases around the median-price cost stack.",
    // GHG breakdown (ghgChart)
    "Fuel production (well-to-tank)": "Upstream greenhouse gas emissions from primary energy recovery, feedstock transport, and fuel or electricity production (including grid transmission losses), from R&D GREET 2025.",
    "Fuel delivery & conditioning (well-to-tank)": "Emissions from delivering fuel to stations plus station compression and precooling, or liquefaction and cryogenic pumping (cryo-compressed hydrogen). Hydrogen delivery uses the HDSAM chain with R&D GREET 2025 factors; the other fuels use R&D GREET 2025.",
    "Vehicle operation (tank-to-wheel)": "Direct tailpipe greenhouse gas emissions during driving (CO₂, CH₄, and N₂O, including ammonia-engine N₂O and indirect N₂O from NH₃ slip; the ammonia engine is spark-ignited on 100% ammonia).",
    "Vehicle cycle: glider, body & trailer": "Embodied greenhouse gas emissions from raw materials and manufacturing of the tractor glider, truck body, and trailer (GREET2 2025), amortized over 10-year delivered freight.",
    "Vehicle cycle: powertrain, battery & storage": "Embodied manufacturing emissions of the engine or fuel-cell stack, electric motor, power electronics, LFP battery pack, and onboard fuel or hydrogen tanks (GREET2 2025).",
    "Vehicle cycle: assembly & end of life": "Vehicle assembly, painting, dismantling, disposal, and recycling emissions from GREET2 2025.",
    "Replacements & fluids": "Embodied emissions of wear-triggered component replacements (batteries, fuel-cell stacks, engines, 1.2M-mi tractor gliders) and lifetime operating fluids (oils, coolants, DEF) from GREET2 2025.",
    "Tractor glider (body, chassis & tires)": "Embodied raw-material and manufacturing GHG of the tractor cab, frame, chassis, axles, and tires (GREET2 2025), amortized over 10-year delivered freight.",
    "Powertrain (engine / fuel cell / motor)": "Embodied manufacturing GHG of the internal combustion engine + aftertreatment or PEM fuel-cell stack, traction electric motor, power electronics, and transmission (GREET2 2025).",
    "Battery pack (LFP)": "Manufacturing GHG of the lithium-iron-phosphate (LFP) battery pack (GREET2 2025, 31.0 and 29.2 kg CO₂e per kWh for model years 2030 and 2040).",
    "Fuel / H₂ storage tanks": "Embodied manufacturing GHG of onboard energy storage tanks (diesel/methanol hardware, carbon-steel NH₃ tank, or carbon-fiber Type IV CNG / 350-bar / 700-bar / cryo-compressed H₂ pressure vessels).",
    "Assembly & end of life (ADR)": "Vehicle and trailer assembly, painting, dismantling, disposal, and shredding/recycling process energy (GREET2 2025 ADR).",
    "End-of-life recycling credit (GREET2)": "GREET2 2025 avoided-burden credit (Mat_Inputs!C252 Allocation=1 vs. Allocation=0): credits 96% steel and 91% aluminum end-of-life recovery net of incoming recycled scrap (no double-counting; carbon-fiber tanks receive 0% credit).",
    "Scope 3 · End-of-life recycling credit": "GREET2 2025 avoided-burden metal recycling credit (96% steel & 91% aluminum EoL recovery net of incoming recycled content) reducing net Scope 3 capital-goods emissions.",
    "Range over design ranges and outlooks": "Whiskers spanning the minimum-to-maximum cradle-to-grave GHG intensity across evaluated range tiers and No Program / Program Success technology outlooks.",
    // Vehicle design MSRP breakdown (msrpChart)
    "Glider (cab, chassis, body)": "Tractor chassis, frame, axles, tires, suspension, and cab/body (excluding powertrain and trailer). Sleeper: $80,390; day-cab and cab-less: $66,456 (2024$) — cab-less glider cost is conservatively set equal to day-cab while capturing cab-less mass savings and the separate autonomy kit.",
    "Trailer": "53-ft dry-van trailer ($19,487) or 9,500-gal aluminum fuel-tanker trailer ($142,406) in 2024$; $0 for straight Class 7 box trucks whose body is included in the glider.",
    "Engine or fuel cell": "Direct manufacturing cost of the internal combustion engine (including exhaust aftertreatment) or polymer-electrolyte-membrane (PEM) fuel-cell stack and balance of plant.",
    "Fuel or hydrogen storage": "Onboard energy storage tanks sized for the design range at full legal gross weight: diesel, methanol, steel ammonia, or 350-bar / 700-bar / cryo-compressed hydrogen tanks.",
    "Motor and power electronics": "Traction electric motor(s), inverter, and power-electronics controller cost scaled to peak motor power (kW).",
    "Battery": "Cost of the lithium-iron-phosphate (LFP) battery pack. All trucks use the same energy-type cells at the same cost per kWh, with a peak discharge rate of at most 2.9C.",
    "Charging inlet": "Plug and onboard charging hardware of the trucks with a plug ($1,081 in 2024 dollars, before markup).",
    "Powertrain markup": "OEM indirect-cost multiplier (retail price equivalent markup) applied to powertrain components to cover R&D, warranty, overhead, and dealer margin.",
    "Autonomy kit": "Autonomous-driving hardware (sensors, computer, actuators), $50,000 in 2024 dollars, on every driverless truck.",
    "Excise and sales tax": "Federal excise tax (12%, Class 8 tractors and trailers only) plus state and local sales tax (8%), applied to the vehicle price before tax.",
    // Vehicle-cycle GHG breakdown (vcChart)
    "Glider": "Embodied GHG emissions from producing materials and manufacturing the tractor glider (and box body for Class 7), from GREET2 2025.",
    "Powertrain (engine or fuel cell, motor, transmission)": "Embodied GHG emissions of the engine/aftertreatment or fuel-cell stack, electric motor, power electronics, and transmission (GREET2 2025).",
    "Assembly, disposal and recycling": "Vehicle assembly, painting, and end-of-life dismantling and disposal emissions per truck (GREET2 2025).",
    "Replacements and fluids (10 years)": "Cumulative 10-year embodied GHG emissions of wear-triggered component replacements (batteries, fuel-cell stacks, engines, gliders) and lifetime operating fluids.",
    // Material inventory (matChart)
    "Steel": "Structural carbon steel used in the frame rails, axles, cab shell, trailer undercarriage, and ammonia tanks (GREET2 2025).",
    "Aluminum": "Cast, sheet, and extruded aluminum in trailer panels, wheels, cab structure, battery enclosures, and engine/motor housings.",
    "Cast iron": "Engine blocks, cylinder heads, brake drums, and heavy drivetrain castings (significantly lower in BET and HFCET designs).",
    "Stainless steel": "Corrosion-resistant steel in exhaust aftertreatment, fuel-cell balance of plant, and high-pressure hydrogen plumbing.",
    "Copper and brass": "Electric motor windings, high-voltage cabling, inverters, and battery busbars. Medians of the study's designs, relative to the diesel truck of the same class and service: about 13 to 33 times as much in BET and 4 to 13 times as much in PHET.",
    "Carbon-fiber composite": "High-strength carbon-fiber overwrap used in Type IV 350-bar, 700-bar, and cryo-compressed hydrogen pressure vessels.",
    "LFP cathode": "Lithium iron phosphate (LiFePO₄) active cathode material in all battery packs (cobalt- and nickel-free).",
    "Graphite and carbon": "Anode active material in lithium-ion battery packs plus carbon-based fuel-cell gas diffusion layers.",
    "Electrolyte": "Liquid lithium-salt electrolyte inside the lithium-ion battery packs.",
    "Plastics and resins": "Interior/exterior trim, aerodynamic fairings, insulation, and polymer housings.",
    "Rubber": "Heavy-duty tires, hoses, seals, and suspension bushings.",
    "Glass and glass fiber": "Windshield, windows, and glass-fiber-reinforced composite body/fairing panels.",
    "Wood": "Hardwood flooring inside the 53-ft dry-van trailer or 26-ft box-truck cargo floor.",
    "Lead": "Conventional 12-V auxiliary starter/lighting/ignition lead-acid batteries.",
    "Permanent magnets": "Rare-earth permanent magnets in electric traction motors.",
    "Platinum": "Catalyst loading in fuel-cell stacks (HFCET) or exhaust aftertreatment (GREET2 default upper-bound composition for combustion engines).",
    "Other": "Cab trim, ceramics, battery coolant, electronics, and minor metals not broken out individually in GREET2 2025.",
    // Full LCA tab (lcaChart)
    "Feedstock (extraction, growing, transport)": "Primary resource extraction, biomass harvesting, or feedstock transport prior to fuel production (R&D GREET 2025).",
    "Fuel production and delivery": "Refining, natural-gas reforming, electrolysis, synthesis, power generation, transmission, and station delivery/compression (R&D GREET 2025).",
    "Vehicle operation": "Direct tailpipe emissions or brake and tire wear occurring during truck operation (R&D GREET 2025).",
    "Vehicle manufacturing and replacements": "Embodied energy or water consumption from vehicle/trailer manufacturing, component replacements, and fluids (GREET2 2025).",
    "Coal": "Primary coal energy consumed across the full fuel and vehicle life cycle.",
    "Natural gas": "Primary natural gas energy consumed across fuel feedstock, power generation, and manufacturing.",
    "Petroleum": "Primary crude-oil and petroleum energy consumed across the fuel and vehicle life cycle.",
    "Non-fossil (renewable, nuclear, biomass)": "Primary energy from wind, solar, hydro, nuclear, and biomass sources across the life cycle.",
    // GHG Protocol Scopes (ghgChart - scope mode)
    "Scope 1 · Direct tailpipe": "Direct operational GHG emissions from fuel combustion on the truck (tailpipe CO₂, CH₄, and N₂O, including ammonia-engine N₂O and indirect NH₃-slip N₂O; the ammonia engine is spark-ignited on 100% ammonia, without a diesel pilot). Zero for BET and HFCET.",
    "Scope 2 · Purchased electricity (generation)": "Generation of the electricity the reporting company (the carrier) purchases and consumes: charging of battery-electric (BET) and plug-in hybrid (PHET) trucks. Zero for all other powertrains. Electricity consumed by refineries, pipelines, hydrogen, ammonia and methanol plants and fueling stations is purchased by other companies, so it is in Scope 3. Power-plant fuel supply and transmission and distribution (T&D) losses are also in Scope 3.",
    "Scope 3 · Upstream fuel & energy (incl. T&D losses)": "Category 3 (fuel- and energy-related activities): feedstock extraction, fuel production, transport, and station compression or liquefaction, including the electricity these processes consume. For charging electricity: power-plant fuel supply and transmission and distribution (T&D) losses.",
    "Scope 3 · Vehicle cycle": "Capital-goods value-chain emissions (GHG Protocol Category 2) from truck and trailer manufacturing, assembly/disposal/recycling (ADR), fluids, and wear-triggered component replacements including amortized 1.2M-mi tractor glider replacement.",
    // GHG Gas Species (ghgChart - gas mode)
    "Scope 1 (tailpipe)": "Scope 1: direct tailpipe emissions from vehicle operation. Zero for BET and HFCET.",
    "Scope 2 (electricity generation)": "Scope 2: generation of the charging electricity purchased by the carrier (BET and PHET). Zero for all other powertrains: electricity consumed upstream, at refineries, hydrogen plants or stations, is in Scope 3.",
    "Scope 3 (fuel chain)": "Scope 3, category 3: upstream fuel and energy, including electricity consumed in fuel production and delivery, power-plant fuel supply and T&D losses.",
    "Scope 3 (vehicle cycle)": "Scope 3: truck and trailer manufacturing, assembly and disposal, and replacements.",
    "Steel, recovered at end of life": "Steel recovered and recycled at end of life: 96% of the steel in the truck and trailer (GREET 2 2025). The recycling credit applies to this mass, net of the recycled content of the new steel.",
    "Aluminum, recovered at end of life": "Aluminum recovered and recycled at end of life: 91% of the aluminum in the truck and trailer (GREET 2 2025). The recycling credit applies to this mass, net of the recycled content of the new aluminum.",
    "Steel and aluminum, not recovered": "The 4% of the steel and 9% of the aluminum lost at end of life.",
    "Other materials (no recycling credit)": "Materials with no end-of-life recycling credit in these results: cast iron, stainless steel, copper, plastics, rubber, wood, glass, carbon fiber, lead and battery materials.",
    "CO₂ (carbon dioxide)": "Carbon dioxide across fuel production, delivery, tailpipe combustion (fossil fuels only; biogenic bio-/e-methanol CO₂ excluded), and vehicle manufacturing (IPCC AR6 GWP100 = 1).",
    "CH₄ (methane)": "Methane emissions primarily from upstream natural-gas extraction/leakage (gray and blue H₂, gray methanol, grid natural gas) plus minor tailpipe and vehicle-manufacturing shares (IPCC AR6 GWP100 = 29.8).",
    "N₂O (nitrous oxide)": "Nitrous oxide emissions — dominant in ammonia combustion (engine N₂O + indirect N₂O from NH₃ slip) and bio-/e-methanol tailpipe, plus minor diesel and upstream shares (IPCC AR6 GWP100 = 273).",
    // Throughput charts (tpChart, tpDriversChart)
    "Annual mileage (k mi/yr)": "Simulated annual vehicle miles traveled per truck, determined endogenously by route length, speed, loading/unloading time, charging/refueling dwell, and driver hours-of-service or driverless operating windows.",
    "Realized payload (short tons)": "Actual outbound cargo mass carried per trip (short tons = 2,000 lb), limited by whichever binds first: trailer/box volume (cube-out) or legal gross vehicle weight rating minus vehicle tare mass (weight-out).",
  };

  const AXIS_TIP = {
    "Trucks needed per diesel truck": "Trucks of this powertrain needed to deliver the freight of one diesel truck (DICET throughput divided by this truck's throughput). Above 1 means a larger fleet, for example because of lost payload or time spent charging.",
    "Annual VMT (k mi/yr)": "Simulated annual vehicle miles traveled per truck (thousands of miles per year) under the scenario's operating schedule, including time spent charging or refueling.",
    "Annual throughput (million ton-mi/yr)": "Annual delivered freight work per truck (millions of short-ton-miles per year), reflecting realized outbound/return payload multiplied by simulated annual miles.",
    "Annual mileage (thousand mi/yr)": "Simulated annual vehicle miles traveled per truck (thousands of miles per year) under the scenario's operating schedule and replenishment times.",
    "Realized outbound payload (short tons)": "Actual outbound freight mass carried per trip (short tons = 2,000 lb) after accounting for vehicle tare mass, storage weight, and cargo volume.",
    "g gas per ton-mile (CO₂, CH₄, N₂O mass)": "Raw molecular mass of each greenhouse gas emitted per delivered ton-mile (grams of CO₂, CH₄, or N₂O without GWP weighting).",
    "g gas per mile (CO₂, CH₄, N₂O mass)": "Raw molecular mass of each greenhouse gas emitted per vehicle-mile (grams of CO₂, CH₄, or N₂O without GWP weighting).",
    "TA-TCO (USD per ton-mile)": "Throughput-Adjusted Total Cost of Ownership: discounted ownership cost divided by discounted delivered ton-miles, using each powertrain's own realized payload, cycle time, and annual mileage.",
    "TA-TCO (USD per ton-mile) incl. carbon": "Throughput-Adjusted Total Cost of Ownership including the economy-wide carbon charge applied to cradle-to-grave GHG emissions.",
    "Standard TCO (USD per mile)": "Conventional per-mile Total Cost of Ownership: discounted ownership cost divided by an exogenous fixed annual mileage (same VMT for every powertrain, ignoring payload and charging-dwell differences).",
    "Standard TCO (USD per mile) incl. carbon": "Conventional per-mile Total Cost of Ownership including the economy-wide carbon charge on cradle-to-grave GHG emissions.",
    "Payload-normalized TCO (USD per ton-mile)": "Intermediate metric dividing discounted ownership cost by standardized annual ton-miles (each powertrain's realized payload × exogenous fixed annual mileage).",
    "Payload-normalized TCO (USD per ton-mile) incl. carbon": "Payload-normalized TCO including the economy-wide carbon charge on cradle-to-grave GHG emissions.",
    "Powertrain & design range": "Evaluated truck powertrain and nominal design-range tier (miles at full legal gross weight; 'capped' indicates payload was limited by legal GVWR).",
    "Powertrain": "Evaluated heavy-duty truck powertrain architecture (at the selected range tier or cost-minimizing range tier).",
    "g CO₂e per ton-mile": "Cradle-to-grave greenhouse gas intensity (fuel cycle + amortized vehicle cycle, IPCC AR6 100-year GWPs) per ton-mile of delivered freight.",
    "g CO₂e per mile": "Cradle-to-grave greenhouse gas emissions per vehicle-mile traveled (excluding payload differences across powertrains).",
    "Carbon price (USD per t CO₂e)": "Economy-wide carbon price applied uniformly to all cradle-to-grave greenhouse gas emissions (fuel production, delivery, tailpipe, and vehicle manufacturing), passed through to the truck owner.",
    "GC-TCO (USD per ton-mile)": "Carbon-adjusted TA-TCO: TA-TCO (or payload-normalized TCO) plus the economy-wide carbon charge (carbon price × cradle-to-grave GHG intensity).",
    "GC-TCO (USD per mile)": "Carbon-adjusted TCO per vehicle-mile: Standard per-mile TCO plus the economy-wide carbon charge per mile.",
    "Purchase price (thousand USD)": "Total upfront vehicle purchase price (pre-tax MSRP plus federal excise and state/local sales taxes) in thousands of U.S. dollars.",
    "t CO₂e per truck (10 years)": "Cumulative 10-year vehicle-cycle greenhouse gas emissions per truck and trailer (as-built manufacturing, wear-triggered replacements, fluids, and end of life) in metric tons of CO₂e.",
    "Material per truck and trailer (metric tons)": "As-built material mass per truck and trailer in metric tons (1,000 kg), scaled from GREET2 2025 component compositions to each design's modeled masses.",
    "Energy use (MJ/ton-mi)": "Total primary energy consumed across the fuel cycle and vehicle cycle per delivered ton-mile (megajoules per ton-mile, GREET 2025).",
    "Energy use (MJ/mi)": "Total primary energy consumed across the fuel cycle and vehicle cycle per vehicle-mile (megajoules per mile, GREET 2025).",
    "Fossil energy (MJ/ton-mi)": "Primary fossil energy (coal, natural gas, petroleum) consumed across the fuel and vehicle cycles per delivered ton-mile.",
    "Renewable & nuclear energy (non-fossil) (MJ/ton-mi)": "Primary energy that is not coal, natural gas or petroleum (total energy minus fossil energy): renewable electricity, biomass, the energy in bio- and e-fuels, and nuclear power in grid electricity. GREET 2025, per delivered ton-mile.",
    "Renewable & nuclear energy (non-fossil) (MJ/mi)": "Primary energy that is not coal, natural gas or petroleum (total energy minus fossil energy): renewable electricity, biomass, the energy in bio- and e-fuels, and nuclear power in grid electricity. GREET 2025, per vehicle-mile.",
    "Fossil energy (MJ/mi)": "Primary fossil energy (coal, natural gas, petroleum) consumed across the fuel and vehicle cycles per vehicle-mile.",
    "Petroleum (MJ/ton-mi)": "Primary crude-oil / petroleum energy consumed across the fuel and vehicle cycles per delivered ton-mile.",
    "Petroleum (MJ/mi)": "Primary crude-oil / petroleum energy consumed across the fuel and vehicle cycles per vehicle-mile.",
    "Water consumption (L/ton-mi)": "Consumptive water use across fuel production, electricity generation, and vehicle manufacturing per delivered ton-mile (liters per ton-mile, GREET 2025).",
    "Water consumption (L/mi)": "Consumptive water use across fuel production, electricity generation, and vehicle manufacturing per vehicle-mile (liters per mile, GREET 2025).",
    "NOx (g/ton-mi)": "Well-to-wheel nitrogen oxides (NOx) emissions per delivered ton-mile (grams per ton-mile, R&D GREET 2025).",
    "NOx (g/mi)": "Well-to-wheel nitrogen oxides (NOx) emissions per vehicle-mile (grams per mile, R&D GREET 2025).",
    "PM2.5 (g/ton-mi)": "Well-to-wheel fine particulate matter (PM2.5, including tailpipe plus tire and brake wear) per delivered ton-mile.",
    "PM2.5 (g/mi)": "Well-to-wheel fine particulate matter (PM2.5, including tailpipe plus tire and brake wear) per vehicle-mile.",
    "PM10 (g/ton-mi)": "Well-to-wheel coarse particulate matter (PM10, including tailpipe plus tire and brake wear) per delivered ton-mile.",
    "PM10 (g/mi)": "Well-to-wheel coarse particulate matter (PM10, including tailpipe plus tire and brake wear) per vehicle-mile.",
    "SOx (g/ton-mi)": "Well-to-wheel sulfur oxides (SOx) emissions per delivered ton-mile (grams per ton-mile, R&D GREET 2025).",
    "SOx (g/mi)": "Well-to-wheel sulfur oxides (SOx) emissions per vehicle-mile (grams per mile, R&D GREET 2025).",
    "VOC (g/ton-mi)": "Well-to-wheel volatile organic compound (VOC) emissions per delivered ton-mile (R&D GREET 2025).",
    "VOC (g/mi)": "Well-to-wheel volatile organic compound (VOC) emissions per vehicle-mile (R&D GREET 2025).",
    "CO (g/ton-mi)": "Well-to-wheel carbon monoxide (CO) emissions per delivered ton-mile (R&D GREET 2025).",
    "CO (g/mi)": "Well-to-wheel carbon monoxide (CO) emissions per vehicle-mile (R&D GREET 2025).",
  };

  function lookupLegendTip(raw) {
    const s = (raw || "").replace(/\s+/g, " ").trim();
    if (!s) return null;
    if (LEGEND_TIP[s]) return LEGEND_TIP[s];
    if (s.startsWith("Carbon cost at ")) {
      return "Economy-wide carbon charge applied to cradle-to-grave GHG emissions (fuel cycle + vehicle cycle) at the selected carbon price.";
    }
    if (/^\d+\s*mi\s*design range$/i.test(s)) {
      return "Nominal vehicle design-range tier used to size onboard battery or fuel storage at full legal gross weight.";
    }
    if (/^\d+\s*mi\s*range$/i.test(s)) {
      return "Design-range tier: onboard battery or fuel storage sized for this many miles at full legal gross weight.";
    }
    const any = ptPwTip(s);
    if (any) return any;
    // Carbon-price curves use powertrain + optional pathway labels (e.g., "HFCET-350bar · Blue H₂")
    const parts = s.split(/\s*[·—]\s*/);
    const ptKey = Object.keys(T.PT_LABEL).find((k) => T.PT_LABEL[k] === parts[0] || k === parts[0]);
    if (ptKey) {
      let tip = PT_TIP[ptKey] || T.PT_NAME[ptKey] || parts[0];
      if (parts[1]) {
        const pwKey = Object.keys(T.PW_SHORT).find((k) => T.PW_SHORT[k] === parts[1] || k === parts[1]);
        if (pwKey && PW_TIP[pwKey]) tip += " — " + PW_TIP[pwKey];
      }
      return tip;
    }
    return null;
  }

  // Resolve any powertrain / pathway / scenario label used on chart ticks and legends to a hover definition.
  // Handles "HFCET-CC, gray H₂ ■", "BET150 mi", "PHET (300 mi) ■", "HFCET-350bar · Blue H₂", "DICET — diesel".
  function ptPwTip(raw) {
    const s0 = (raw || "").replace(/[■▪●◆▲]/g, " ").replace(/\s+/g, " ").trim();
    if (!s0) return null;
    // match the longest powertrain label at the start ("HFCET-350bar150 mi" = HFCET-350bar + 150 mi)
    const labs = Object.keys(T.PT_LABEL).map((k) => [k, T.PT_LABEL[k]]).concat(Object.keys(T.PT_LABEL).map((k) => [k, k]))
      .sort((a, b) => b[1].length - a[1].length);
    const hit = labs.find(([, l]) => s0.startsWith(l));
    if (!hit) return null;
    const [ptKey, lab] = hit;
    let rest = s0.slice(lab.length);
    if (/^[A-Za-z]/.test(rest)) return null; // e.g. "HETX" is not "HET"
    const capped = /\bcapped\b/i.test(rest);
    const rng = (rest.match(/(\d{2,4})\s*mi\b/) || [])[1];
    rest = rest.replace(/\(\s*\d{2,4}\s*mi[^)]*\)/g, " ").replace(/\d{2,4}\s*mi\b.*$/, " ").replace(/\bcapped\b/ig, " ")
      .replace(/^[\s,·—]+/, "").replace(/\s+/g, " ").trim().toLowerCase();
    let tip = PT_TIP[ptKey] || T.PT_NAME[ptKey] || lab;
    if (rest) {
      const pwKey = Object.keys(T.PW_SHORT).find((k) => (T.PW_SHORT[k] || "").toLowerCase() === rest || k.toLowerCase() === rest);
      if (pwKey) tip += " — " + (PW_TIP[pwKey] || pwKey);
    }
    if (rng) tip += `. Design range: ${rng} mi at full legal gross weight.`;
    if (capped) tip += " (Payload capped at legal gross-weight limit.)";
    return tip;
  }
  const SCEN_VEH = { "C8 van": "Class 8 tractor with 53-ft dry van", "C8 tanker": "Class 8 tractor with fuel tanker", "C7 box": "Class 7 box truck" };
  const SCEN_ROLE = { driver: "human driver (hours-of-service limits)", relay: "relay operation (drivers swap, truck keeps moving)", driverless: "driverless (autonomous) operation" };
  function scenarioTip(raw) {
    const p = (raw || "").replace(/\s+/g, " ").trim().split(/\s*·\s*/);
    if (p.length < 5 || !/^(SI-)?S\d+/.test(p[0]) || !/^\d{4}$/.test(p[1])) return null;
    const si = p[0].startsWith("SI-"), y25 = /^S\d+-25$/.test(p[0]);
    return `${p[0]}: ${si ? "sensitivity scenario from the Supplementary Information, " : y25 ? `study scenario ${p[0].slice(0, -3)} at model year 2025 (Supplementary Information, Appendix F), ` : "study scenario, "}model year ${p[1]}; ` +
      `${SCEN_VEH[p[2]] || p[2]}; ${p[3].toLowerCase()} duty cycle; ${SCEN_ROLE[p[4].toLowerCase()] || p[4]}.` +
      (si && /[A-Z]$/.test(p[0]) ? " The letter suffix marks a variant of the base scenario (see Method & data)." : "");
  }
  function lookupTickTip(raw) { return ptPwTip(raw) || scenarioTip(raw); }

  function annotatePlot(el) {
    if (!el) return;
    el.querySelectorAll(".legend .traces").forEach((tr) => {
      const t = tr.querySelector(".legendtext");
      const tip = t && lookupLegendTip(t.textContent);
      if (tip) tr.setAttribute("data-tip", tip); else tr.removeAttribute("data-tip"); // Plotly reuses legend rows: never keep the last chart's text
    });
    el.querySelectorAll(".xtitle, .ytitle").forEach((ax) => {
      const txt = (ax.textContent || "").replace(/\s+/g, " ").trim().replace(/(\(|thousand )\d{4} USD/, "$1USD"); // costs in another dollar year
      const scope = (txt.match(/^(C2G|WTW|Vehicle-cycle|Vehicle cycle)\s+/) || [])[1];
      const base = scope ? txt.slice(scope.length).trim() : txt;
      let tip = AXIS_TIP[txt] || AXIS_TIP[base];
      if (tip && scope && !AXIS_TIP[txt]) tip = ({ C2G: "Cradle-to-grave (fuel cycle + vehicle cycle). ", WTW: "Fuel cycle only (well-to-wheel). " }[scope] || "Vehicle cycle only (truck and trailer manufacturing, replacements, end of life). ") + tip.replace(/^Cradle-to-grave /, "");
      if (tip) ax.setAttribute("data-tip", tip);
    });
    el.querySelectorAll(".xtick text, .ytick text").forEach((tk) => {
      const tip = lookupTickTip(tk.textContent);
      if (tip) tk.setAttribute("data-tip", tip);
    });
  }

  /* ---------------- chips ---------------- */
  function syncChips(rows) {
    const pts = T.PT_ORDER.filter((p) => DS.levels.pt.includes(p) || (p === "MY" && mineOn()));
    $("ptChips").innerHTML = pts.map((p) => (p === pts.find((q) => T.SI_PT.includes(q)) ? `<span class="chip-sep">Supplementary Information:</span>` : "") + `<button type="button" class="chip ${S.hidePt.includes(p) ? "off" : ""}" data-pt="${p}" data-tip="${esc(PT_TIP[p] || T.PT_NAME[p] || p)}" aria-pressed="${!S.hidePt.includes(p)}">
      ${ptBadge(p, DS.meta.pt_colors[p])}${T.PT_LABEL[p]}</button>`).join("");
    const pws = uniq(rows.map((r) => r.pw)).filter((w) => !["Diesel (AEO)", "Electricity (US grid avg)", "Diesel + Grid Electricity"].includes(w));
    const order = ["HVO (UCO / Tallow)", "HVO (Soybean Oil)", "E-Diesel (FT)", "CNG (Fossil NA)", "RNG (Landfill Gas)", "RNG (Dairy Manure)", "SMR (Grey)", "SMR + CCS (Blue)", "Electrolysis (Green)", "Gray Methanol", "Bio-Methanol", "Bio-Methanol + CCS", "E-Methanol", "Gray Ammonia", "Blue Ammonia", "Green Ammonia"];
    pws.sort((a, b) => (order.indexOf(a) < 0 ? 99 : order.indexOf(a)) - (order.indexOf(b) < 0 ? 99 : order.indexOf(b)));
    const pwDot = (w) => (DS.meta.pathway_colors && DS.meta.pathway_colors[w]) || (w.match(/Gr[ea]y|Fossil/) ? "#8a8a8a" : w.match(/Blue|Landfill|Soybean/) ? "#4e88cc" : w.match(/CCS/) ? "#0d7a5f" : "#5cae5c");
    $("pwChips").innerHTML = pws.map((w) => `<button type="button" class="chip ${S.hidePw.includes(w) ? "off" : ""}" data-pw="${w}" data-tip="${esc(PW_TIP[w] || w)}" aria-pressed="${!S.hidePw.includes(w)}">
      <span class="dot" style="background:${pwDot(w)}"></span>${T.PW_SHORT[w] || w}</button>`).join("");
  }

  /* ---------------- charts ---------------- */
  const FONT = { family: "IBM Plex Sans, system-ui, sans-serif", size: 12.5, color: "#1b2129" };
  const baseLayout = (extra) => Object.assign({
    font: FONT, paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)", margin: { l: 70, r: 20, t: 10, b: 90 },
    hoverlabel: { font: { family: "IBM Plex Mono, monospace", size: 12 } }, legend: { orientation: "h", y: 1.01, yanchor: "bottom", x: 0, font: { size: 12 }, traceorder: "normal" },
  }, extra);
  const CFG = { displaylogo: false, responsive: true, modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"],
    toImageButtonOptions: { format: "png", scale: 3, filename: "truck_explorer" } };
  let CAP = null; // while a report is prepared: the charts by id, collected instead of drawn
  function empty(id, msg) { if (CAP) { CAP[id] = { msg }; return; } Plotly.purge($(id)); $(id).innerHTML = `<div class="empty">${msg}</div>`; }
  /* charts where there is little room (a phone, a tablet, a narrow window): the legend becomes a list that wraps (a tap hides or shows an entry), column charts with one column
     per powertrain become bar charts, titles wrap. On a touch screen a swipe over a chart scrolls the page. The report is not affected. */
  const PHONE_MQ = window.matchMedia("(max-width: 1360px)"), PHONE = () => PHONE_MQ.matches;
  const TOUCH = () => window.matchMedia("(max-width: 640px), (pointer: coarse)").matches;
  const CFG_TOUCH = Object.assign({}, CFG, { displayModeBar: false });
  const PH_FLIP = new Set(["costChart", "msrpChart", "matChart", "recChart", "cmpChart"]);
  const plainTxt = (t) => String(t == null ? "" : t).replace(/<br>/g, "\n").replace(/<[^>]*>/g, "");
  const wrapTitle = (t, n) => String(t).replace(/t CO₂e/g, "t CO₂e").split("<br>").map((line) => {
    const out = [""];
    for (const w of line.split(" ")) { const k = out.length - 1; if (out[k] && plainTxt(out[k] + " " + w).length > n) out.push(w); else out[k] += (out[k] ? " " : "") + w; }
    return out.join("<br>");
  }).join("<br>");
  function phoneLegend(el, data, layout) {
    const E = new Map();
    data.forEach((t, i) => {
      if (t.showlegend === false && !E.has(t.legendgroup)) return;
      const k = t.legendgroup || t.name;
      if (!k) return;
      if (!E.has(k)) E.set(k, { t, ix: [] });
      E.get(k).ix.push(i);
    });
    if (layout.showlegend === false || data.some((t) => /sankey|heatmap/.test(t.type)) || E.size < 2) return;
    const box = document.createElement("div");
    box.className = "ph-legend"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Legend: tap an entry to hide or show it");
    for (const { t, ix } of E.values()) {
      const m = t.marker || {}, pat = m.pattern && m.pattern.shape ? m.pattern : null, one = (v, d) => (typeof v === "string" ? v : d), ln = t.line || {};
      const col = one(m.color, one(ln.color, "#5f6974"));
      let cls = "", css = `--c:${col}`;
      if (t.type === "scatter") {
        if (/lines/.test(t.mode)) { cls = "ln"; css += `;border-top-style:${ln.dash === "dot" ? "dotted" : ln.dash && ln.dash !== "solid" ? "dashed" : "solid"}`; }
        else if (t.error_x || t.error_y) cls = "er";
        else cls = /diamond/.test(m.symbol) ? "di" : "pt";
      } else if (pat) { cls = "pa"; css += `;--b:${one(pat.bgcolor, col)};--f:${one(pat.fgcolor, "#6b6b6b")}`; }
      const b = document.createElement("button");
      b.type = "button"; b.setAttribute("aria-pressed", "true");
      b.innerHTML = `<i class="${cls}" style="${css}"></i><span>${t.name}</span>`;
      b.addEventListener("click", () => {
        const on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(on));
        Plotly.restyle(el, { visible: on ? true : "legendonly" }, ix);
      });
      box.appendChild(b);
    }
    el.insertAdjacentElement(E.size > 12 ? "afterend" : "beforebegin", box);
    el._legend = box;
  }
  function phoneFit(id, el, data, layout) {
    el.dataset.phone = "1";
    const L = Object.assign({}, layout), tr = data.map((t) => Object.assign({}, t)), w = el.clientWidth || window.innerWidth - 78;
    const m = Object.assign({ l: 70, r: 20, t: 10, b: 60 }, L.margin), t0 = m.t;
    for (const k of Object.keys(L)) if (/^[xy]axis/.test(k)) L[k] = Object.assign({}, L[k], TOUCH() ? { fixedrange: true } : {});
    L.xaxis = L.xaxis || {}; L.yaxis = L.yaxis || {};
    phoneLegend(el, tr, L);
    L.showlegend = false; if (TOUCH()) L.dragmode = false;
    L.hoverlabel = { align: "left", font: { family: "IBM Plex Mono, monospace", size: 10 } };
    if (PH_FLIP.has(id)) {
      const sw = (s) => (typeof s === "string" ? s.replace(/%\{([xy])(?=[:}])/g, (_, q) => `%{${q === "x" ? "y" : "x"}`) : s);
      for (const t of tr) {
        [t.x, t.y] = [t.y, t.x];
        if (t.type === "bar") t.orientation = "h";
        if (t.error_y) { t.error_x = t.error_y; delete t.error_y; }
        if (t.textposition === "top center") t.textposition = "middle right";
        if (t.text) t.cliponaxis = false;
        t.hovertemplate = sw(t.hovertemplate);
      }
      const val = L.yaxis;
      L.yaxis = { fixedrange: TOUCH(), autorange: "reversed", automargin: true, dtick: 1, tickfont: { size: 11.5 } };
      L.xaxis = Object.assign({}, val, { automargin: true });
      const n = uniq(tr.flatMap((t) => t.y || [])).length; L.yaxis.autorange = false; L.yaxis.range = [n - 0.5, -0.5];
      const groups = uniq(tr.map((t) => t.offsetgroup).filter(Boolean)).length || (L.barmode === "group" ? tr.length : 1);
      m.l = 8; m.r = tr.some((t) => t.mode === "text") ? 40 : 18; m.t = 8;
      el.style.height = Math.max(34, 14 * groups + 12) * n + 80 + "px";
    } else {
      const top = (L.annotations || []).some((q) => q.yanchor === "bottom" && (q.yref !== "paper" || q.y >= 0.9)) || (L.annotations || []).some((q) => q.yref === "paper" && q.y > 1);
      m.t = Math.min(m.t, top ? 30 : 12);
    }
    const isH = tr.some((t) => t.orientation === "h") || tr.some((t) => t.type === "heatmap") || tr.some((t) => t.type === "scatter" && Array.isArray(t.y) && t.y.some((v) => typeof v === "string"));
    const cats = isH ? (L.yaxis.ticktext || tr.flatMap((t) => (t.y || []).filter((v) => typeof v === "string"))) : [];
    const left = isH ? Math.min(0.5 * w, 14 + 6.3 * Math.max(0, ...cats.map((v) => Math.max(...plainTxt(v).split("\n").map((q) => q.length))))) : 60;
    if (id === "ghgChart") Object.assign(L.yaxis, { autorange: false, range: [uniq(cats).length - 0.5, -0.5] });
    // lines of the box that opens on a tap: no wider than the chart
    const wrapHover = (v) => (Array.isArray(v) ? v.map(wrapHover) : typeof v === "string" && v.length > 44 ? v.split("<br>").map((q) => (plainTxt(q).length > 44 && !/<(?!\/?[ib]>)/.test(q) ? wrapTitle(q, 42) : q)).join("<br>") : v);
    for (const q of tr) if (q.customdata) q.customdata = wrapHover(q.customdata);
    let lines = 1;
    for (const k of Object.keys(L)) {
      const ax = L[k];
      if (!/^[xy]axis/.test(k) || !ax) continue;
      const isX = k[0] === "x", px = isX ? (w - left - 20) * (ax.domain ? ax.domain[1] - ax.domain[0] : 1) : 230;
      if (ax.title && ax.title.text) {
        const text = wrapTitle(ax.title.text, Math.max(12, Math.floor(px / 6.2)));
        ax.title = Object.assign({}, ax.title, { text, font: { size: 12 }, standoff: 8 });
        if (isX) lines = Math.max(lines, text.split("<br>").length);
      }
      if (!ax.tickfont || ax.tickfont.size > 11.5) ax.tickfont = { size: 11.5 };
      const num = isX && !tr.some((t) => Array.isArray(t.x) && t.x.some((v) => typeof v === "string"));
      if (num && !ax.dtick && !ax.tickvals) { ax.nticks = Math.max(3, Math.floor(px / 42)); ax.tickangle = 0; }
    }
    m.b = Math.min(Math.max(m.b, 30), 34 + 17 * lines);
    if (id === "brGap") {
      for (const t of tr) t.x = t.x.map((v) => v.replace(/(per-mile|hourly) labor/, "$1<br>labor"));
      L.xaxis.tickfont = { size: 10.5 }; m.b = 72;
    }
    if (id === "abChart") {
      for (const t of tr) { t.text = t.text.map((v) => v.replace(" (off scale)", " ›")); if (t.text.some((v) => / ›$/.test(v))) { L.xaxis.title = Object.assign({}, L.xaxis.title, { text: L.xaxis.title.text + "<br>(› beyond the scale)" }); m.b += 17; } t.textfont = Object.assign({}, t.textfont, { size: 11 }); }
      if (L.xaxis.range) L.xaxis.range = [0, L.xaxis.range[1] * 1.12];
      L.yaxis.tickfont = { size: 11 }; m.r = 48;
    }
    if (id === "tpChart" && tr[0].type === "bar") {
      Object.assign(tr[0], { textposition: "inside", insidetextanchor: "end", textfont: { size: 10.5 } });
      L.xaxis.range = [0, L.xaxis.range[1] * 0.78];
    }
    if (id === "tpChart") L.annotations = (L.annotations || []).map((q) => Object.assign({}, q, { xanchor: "right" }));
    const hOld = L.height || parseFloat(el.style.height) || 0;
    if (hOld && !PH_FLIP.has(id)) { const hNew = hOld - Math.max(0, t0 - m.t - 10); el.style.height = hNew + "px"; if (L.height) L.height = hNew; }
    L.margin = m;
    return [tr, L];
  }
  // Plotly.react can leave a chart undrawn when it runs while the page is in the background (the browser pauses
  // animation frames). Check afterwards and draw again from scratch if the picture is missing.
  function plot(id, traces, layout) {
    if (CAP) { CAP[id] = { data: traces, layout }; return; }
    const el = $(id), small = PHONE() || (id === "costChart" && (S.groupKey === "ptpw" || pwNamed())); // v109: pathway names on the bars
    if (!el.querySelector(".plot-container")) el.innerHTML = "";
    if (el._legend) { el._legend.remove(); el._legend = null; }
    if (small) [traces, layout] = phoneFit(id, el, traces, layout);
    else if (el.dataset.phone) { if (PH_FLIP.has(id) && id !== "costChart") el.style.height = ""; delete el.dataset.phone; }
    const done = Plotly.react(el, traces, layout, TOUCH() ? CFG_TOUCH : CFG);
    if (done && done.then) done.then(() => { // the height of the chart changed since it was first drawn
      const F = el._fullLayout;
      if (F && !layout.height && el.clientHeight && Math.abs(F.height - el.clientHeight) > 2) Plotly.Plots.resize(el);
    });
    if (done && done.then) {
      done.then(() => {
        annotatePlot(el);
        if (!el._tipHooked && el.on) {
          el._tipHooked = true;
          el.on("plotly_afterplot", () => annotatePlot(el));
        }
      });
    }
    setTimeout(() => ensureDrawn(id), 400);
    return done;
  }
  function ensureDrawn(id) {
    const el = $(id);
    if (!el || !el.offsetWidth || !el.data || el.querySelector(".empty")) return;
    if (!el.querySelector(".main-svg")) {
      const p = Plotly.newPlot(el, el.data, el.layout, TOUCH() ? CFG_TOUCH : CFG);
      if (p && p.then) p.then(() => annotatePlot(el));
    } else {
      annotatePlot(el);
    }
  }
  const visibleCharts = () => ["costChart", "tpChart", "tpDriversChart", "loadChart", "ghgChart", "carbonChart", "abChart", "toChart", "spChart", "mcProb", "mcBox", "flChart", "cmpChart", "mapChart", "msrpChart", "matChart", "lcaChart"].filter((id) => $(id) && $(id).offsetWidth > 0);

  // carbon-price boundary (independent of the GHG chart boundary)
  const CB_SHORT = { c2g: "C2G", wtw: "WTW", ttw: "tailpipe" };
  const CB_LONG = { c2g: "cradle-to-grave emissions (fuel cycle + vehicle cycle; study)", wtw: "fuel-cycle (well-to-wheel) emissions",
    ttw: "tailpipe emissions (biogenic CO₂ counted as zero, CH₄ and N₂O kept)" };
  let LAST = {};
  function rowsNow(extra) {
    const s = scen();
    const pts = T.PT_ORDER.filter((p) => !S.hidePt.includes(p));
    const pws = DS.levels.pw.filter((w) => !S.hidePw.includes(w));
    return selRows(DS, s, Object.assign({ density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success, pts, pathways: pws, range: S.range }, extra || {}));
  }

  function drawCost(rows, p) {
    const M = activeMetric();
    const bars = T.costBars(DS, rows, p, { groupKey: S.groupKey, range: S.range, metric: "tonmi", includeCarbon: S.showCarbon });
    LAST.cost = bars;
    if (!bars.length) return empty("costChart", "No simulated trucks match this selection.");
    const x = bars.map((b) => `${sq(T.colorFor(DS.meta, b.pt, b.pw))} ${ptLab(b.pt, b.pw || (pwNamed() ? b.pwSel : null))}<br><span style="color:#5f6974">${b.range} mi${b.capped ? " · capped" : ""}</span>`);
    LAST.dp = p.delivery || null;
    const compName = Object.fromEntries(T.COST_COMPONENTS);
    let traces;
    if (S.costView === "cat") {
      const cats = [...T.COST_CATS];
      if (S.showCarbon && S.tau > 0) cats.push(["carbon", `Carbon cost at $${S.tau}/t (${CB_SHORT[S.carbonBasis] || "C2G"})`, "#3b3b3b", ["carbon"]]);
      traces = cats.map(([ck, lab, col, keys]) => ({
        type: "bar", name: lab, x,
        y: bars.map((b) => keys.reduce((s, k) => s + (b.comps[k] || 0), 0)),
        marker: { color: col, line: { color: "#fff", width: 0.6 } },
        customdata: bars.map((b) => {
          const val = keys.reduce((s, k) => s + (b.comps[k] || 0), 0);
          const pct = b.total > 0 ? (100 * val / b.total) : 0;
          const items = keys.length > 1
            ? "<br>" + keys.map((k) => `  · ${compName[k] || k}: ${fmt(b.comps[k] || 0, M.dCost + 1)} ${M.cost}`).join("<br>")
            : ck === "replex" ? repHover(b, rows, M) : "";
          return [ptDesc(b.pt, b.pw), pct, items];
        }),
        hovertemplate: `<b>%{x}</b><br><i>%{customdata[0]}</i><br>${lab}: %{y:,.${M.dCost + 1}f} ${M.cost} (%{customdata[1]:.1f}%)%{customdata[2]}<extra></extra>`,
      }));
    } else {
      const comps = [...T.COST_COMPONENTS];
      if (S.showCarbon && S.tau > 0) comps.push(["carbon", `Carbon cost at $${S.tau}/t (${CB_SHORT[S.carbonBasis] || "C2G"})`]);
      traces = comps.map(([k, lab], i) => ({
        type: "bar", name: lab, x, y: bars.map((b) => b.comps[k]),
        marker: { color: k === "carbon" ? "#3b3b3b" : COST_COLORS[i], line: { color: "#fff", width: 0.6 } },
        customdata: bars.map((b) => [ptDesc(b.pt, b.pw), k === "energy" ? energyHover(b, M) : k === "rep" ? repHover(b, rows, M) : ""]),
        hovertemplate: `<b>%{x}</b><br><i>%{customdata[0]}</i><br>${lab}: %{y:,.${M.dCost + 1}f} ${M.cost}${k === "energy" || k === "rep" ? "%{customdata[1]}" : ""}<extra></extra>`,
      }));
    }
    traces.push({
      type: "scatter", mode: "markers", name: "Low–high energy price", x, y: bars.map((b) => b.total),
      marker: { size: 0.1, color: "#000" }, showlegend: true,
      error_y: { type: "data", symmetric: false, array: bars.map((b) => b.err_hi), arrayminus: bars.map((b) => b.err_lo), color: "#111", thickness: 1.2, width: 5 },
      customdata: bars.map((b) => {
        const cat = T.costByCat(b.comps);
        const capPct = b.total > 0 ? 100 * cat.capex / b.total : 0;
        const opPct = b.total > 0 ? 100 * (cat.opex_fix + cat.opex_var) / b.total : 0;
        const repPct = b.total > 0 ? 100 * cat.replex / b.total : 0;
        return [b.total_low, b.total_high, b.tm_yr, ptDesc(b.pt, b.pw),
          `<br>CAPEX ${fmt(capPct, 0)}% · OPEX ${fmt(opPct, 0)}% · REPLEX ${fmt(repPct, 0)}%` +
          (b.payload_t != null ? `<br>Payload: ${fmt(b.payload_t, 1)} t${b.capped ? " (capped at legal weight limit)" : ""}` : "")];
      }),
      hovertemplate: `<b>%{x}</b><br><i>%{customdata[3]}</i><br>Total: %{y:,.${M.dCost}f} ${M.cost}<br>Low–high prices: %{customdata[0]:,.${M.dCost}f} – %{customdata[1]:,.${M.dCost}f}<br>${M.actLabel}: %{customdata[2]:,.3s} ${M.actUnit}%{customdata[4]}<extra></extra>`,
    });
    const many = bars.length > 14;
    const costEl = $("costChart");
    if (costEl) costEl.style.height = many ? "610px" : "";
    plot("costChart", traces, baseLayout({
      barmode: "stack", yaxis: { title: { text: M.costAxis + (S.showCarbon && S.tau > 0 ? " incl. carbon" : "") }, gridcolor: "#ece8df", zeroline: false },
      xaxis: {
        title: { text: "Powertrain & design range", standoff: many ? 16 : 18 },
        dtick: 1, tickangle: many ? -48 : 0, automargin: true,
        tickfont: { size: many ? 10 : 11.5 },
      },
      margin: { l: 78, r: 28, t: 70, b: many ? 168 : 104 },
    }));
  }

  let GHG_SP = null; // data/ghg_species.json: CO2/CH4/N2O AR6 fractions from GREET1 & GREET2
  const GWP_AR6 = { co2: 1.0, ch4: 29.8, n2o: 273.0 };
  const VC_FAM = { DICET: "ICEV", "CNG-ICET": "ICEV", MICET: "ICEV", AICET: "ICEV", HET: "HEV", "CNG-HET": "HEV", PHET: "HEV", BET: "EV", "HFCET-350bar": "FCV", "HFCET-700bar": "FCV", "HFCET-cc": "FCV",
    "MeOH-HET": "HEV", "NH3-HET": "HEV", "MeOH-PHET": "HEV", "NH3-PHET": "HEV", "CNG-PHET": "HEV",
    "PHFCET-350bar": "FCV", "PHFCET-700bar": "FCV", "PHFCET-cc": "FCV" };
  function speciesKeyFor(pt, pw) {
    if (T.VARIANTS[pt]) pt = T.VARIANTS[pt].ice;   // v114: fuel variants take their fuel's species (PHFCET: the HFCET's)
    if (pt === "HFCET-cc") return "H2CC|" + pw;
    if (pt.startsWith("HFCET")) return "H2|" + pw;
    return pw;
  }
  function speciesFractions(b, year) {
    if (b.pt === "MY") b = Object.assign({}, b, { pt: BP("MY") });
    const yk = GHG_SP && GHG_SP.fuel[String(year)] ? String(year) : "2030";
    const fam = VC_FAM[b.pt] || "ICEV";
    const vcYk = GHG_SP && GHG_SP.vc[yk] ? yk : (Number(year) >= 2035 ? "2040" : "2030");
    const vcFr = (GHG_SP && GHG_SP.vc[vcYk] && GHG_SP.vc[vcYk][fam]) || [0.94, 0.054, 0.006];
    const elFr = (GHG_SP && GHG_SP.fuel[yk] && GHG_SP.fuel[yk]["Electricity (US grid avg)"].wtt) || [0.93, 0.06, 0.01];
    const dsFr = (GHG_SP && GHG_SP.fuel[yk] && GHG_SP.fuel[yk]["Diesel (AEO)"].wtt) || [0.79, 0.21, 0.004];
    const dsTtw = (GHG_SP && GHG_SP.fuel[yk] && GHG_SP.fuel[yk]["Diesel (AEO)"].ttw) || [0.95, 0.0004, 0.05];
    if (T.archPt(b.pt) === "PHET" && GHG_SP) {
      const spLiq = GHG_SP.fuel[yk][speciesKeyFor(b.pt, b.pw)] || GHG_SP.fuel[yk]["Diesel (AEO)"], up = b.comps.fprod + b.comps.dlv, el = b.el_wtt || 0;
      if (spLiq.wtw && !spLiq.wtt && !b.full && Math.abs(up - el) > 1e-9 && Math.abs(up) > 1e-9) { // natural gas: well-to-wheel shares given; upstream = well-to-wheel minus tailpipe
        const tw = Math.max(0, b.comps.ttw), W = Math.abs(up - el + tw), fr = [0, 1, 2].map((i) => (W * spLiq.wtw[i] - tw * spLiq.ttw[i]) / (up - el));
        return { wttFr: fr.map((x, i) => (el * elFr[i] + (up - el) * x) / up), ttwFr: spLiq.ttw, vcFr, elFr, s3fFr: fr, cngWtw: null };
      }
      const liqWtt = (spLiq && spLiq.wtt) || dsFr;
      const liqTtw = (spLiq && spLiq.ttw) || dsTtw;
      const wttTot = Math.max(1e-9, b.comps.fprod + b.comps.dlv);
      const wEl = Math.min(1, Math.max(0, (b.el_wtt || 0) / wttTot));
      const wttFr = [0, 1, 2].map((i) => wEl * elFr[i] + (1 - wEl) * liqWtt[i]);
      return { wttFr, ttwFr: liqTtw, vcFr, elFr, s3fFr: liqWtt, cngWtw: null };
    }
    const sp = GHG_SP && GHG_SP.fuel[yk][speciesKeyFor(b.pt, b.pw)];
    if (sp && sp.wtw && !sp.wtt) {
      const ttwFr = sp.ttw || [1, 0, 0];
      return { wttFr: null, ttwFr, vcFr, elFr, s3fFr: null, cngWtw: sp.wtw };
    }
    const wttFr = (sp && sp.wtt) || [0.9, 0.08, 0.02];
    const ttwFr = (sp && sp.ttw) || [1, 0, 0];
    return { wttFr, ttwFr, vcFr, elFr, s3fFr: wttFr, cngWtw: null };
  }
  function segmentSpecies(b, segKey, segVal, year) {
    if (!Number.isFinite(segVal) || Math.abs(segVal) < 1e-9) return [0, 0, 0];
    const f = speciesFractions(b, year);
    if (segKey === "ttw" || segKey === "s1") return f.ttwFr.map((x) => segVal * x);
    if (segKey === "s2") return f.elFr.map((x) => segVal * x);
    if (segKey.startsWith("vc_") || segKey === "s3v" || segKey === "s3_eol") {
      return f.vcFr.map((x) => segVal * x);
    }
    if (f.cngWtw) {
      // Exact WTT molecular vector = total WTW vector minus TTW vector, scaled by segment share of WTT
      const bc = b.full || b.comps, wtw = bc.fprod + bc.dlv + bc.ttw;
      const wtt = bc.fprod + bc.dlv;
      const wttVec = [0, 1, 2].map((i) => Math.abs(wtw) * f.cngWtw[i] - Math.max(0, bc.ttw) * f.ttwFr[i]);
      const ratio = Math.abs(wtt) > 1e-9 ? segVal / wtt : 0;
      return wttVec.map((v) => v * ratio);
    }
    const fr = segKey === "s3f" ? (f.s3fFr || f.wttFr) : f.wttFr;
    return fr.map((x) => segVal * x);
  }
  function formatGasLines(vec, M) {
    const dE = M.dGhg + 1;
    const gUnit = S.tcoMode === "mile" ? "g/mi" : "g/ton-mi";
    const rows = [
      ["CO₂", vec[0], vec[0] / GWP_AR6.co2, M.dGhg + 1],
      ["CH₄", vec[1], vec[1] / GWP_AR6.ch4, M.dGhg + 3],
      ["N₂O", vec[2], vec[2] / GWP_AR6.n2o, M.dGhg + 4],
    ];
    return "<br><i>By gas (AR6 GWP₁₀₀):</i>" + rows.map(([nm, e, g, dg]) =>
      `<br>  · ${nm}: ${fmt(e, dE)} ${M.ghg} (${fmt(g, dg)} ${gUnit})`).join("");
  }
  // boundaries of the emission charts (S.ghgScope)
  const SCOPE_NAME = { c2g: "Cradle-to-grave", wtw: "Well-to-wheel", wtt: "Well-to-tank", ttw: "Tank-to-wheel", vc: "Vehicle cycle" };
  const noVc = (sc) => sc === "wtw" || sc === "wtt" || sc === "ttw"; // the truck's own manufacture is outside
  // emission bars with only the stages inside the boundary; b.full keeps all of them
  function gBars(rows, p, o) {
    return T.ghgBars(DS, rows, p, o).map((b) => {
      if (p.ghgScope !== "wtt" && p.ghgScope !== "ttw") return b;
      b.full = Object.assign({}, b.comps);
      for (const k of p.ghgScope === "wtt" ? ["ttw"] : ["fprod", "dlv"]) b.comps[k] = 0;
      if (p.ghgScope === "ttw") b.el_wtt = 0;
      return b;
    });
  }
  function barSpecies(b, year) {
    const f = speciesFractions(b, year);
    const vc = noVc(S.ghgScope) ? 0 : b.vc;
    let co2e;
    if (S.ghgScope === "vc") {
      co2e = [0, 1, 2].map((i) => vc * f.vcFr[i]);
    } else if (b.full) {
      const k = S.ghgScope === "ttw" ? "ttw" : "fprod", v = b.comps.fprod + b.comps.dlv + b.comps.ttw;
      co2e = segmentSpecies(b, k, v, year);
    } else if (f.cngWtw) {
      const wtwAbs = Math.abs(b.comps.fprod + b.comps.dlv + b.comps.ttw);
      co2e = [0, 1, 2].map((i) => wtwAbs * f.cngWtw[i] + vc * f.vcFr[i]);
    } else {
      const wtt = b.comps.fprod + b.comps.dlv, ttw = Math.max(0, b.comps.ttw);
      co2e = [0, 1, 2].map((i) => wtt * f.wttFr[i] + ttw * f.ttwFr[i] + vc * f.vcFr[i]);
    }
    return {
      co2_e: co2e[0], ch4_e: co2e[1], n2o_e: co2e[2],
      co2_g: co2e[0] / GWP_AR6.co2, ch4_g: co2e[1] / GWP_AR6.ch4, n2o_g: co2e[2] / GWP_AR6.n2o,
    };
  }

  /* ---------------- system boundary diagram ----------------
     What each boundary counts for one truck and fuel, with the GHG Protocol scope of every step. Values are the chart's
     (T.ghgBars, cradle-to-grave), so the steps add up to the bar. Scopes: Corporate Value Chain (Scope 3) Standard, table 5.4. */
  const BND_WHO = { carrier: "Carrier (fleet operator)", shipper: "Shipper (cargo owner)", fuel: "Energy supplier", maker: "Vehicle manufacturer (OEM)" };
  const BND_COL = { "Scope 1": "#c0392b", "Scope 2": "#c2620c", "Scope 3": "#2e6da4" };
  const bndCol = (lab) => (/optional/.test(lab) ? "#5f7f9e" : BND_COL[lab.slice(0, 7)] || "#6b4c9a");
  // [feedstock and primary energy, fuel production, delivery and conditioning, vehicle operation, carbon-accounting note]
  const BND_PW = {
    "Diesel (AEO)": ["Crude oil recovery and transport.", "Petroleum refining to low-sulfur diesel.", "Fuel transport and distribution (T&D).", "Diesel combustion: tailpipe CO₂, CH₄ and N₂O."],
    "HVO (UCO / Tallow)": ["Collection and rendering of used cooking oil and tallow.", "Hydrotreating to renewable diesel (HVO).", "Fuel transport and distribution (T&D).", "Tailpipe CH₄ and N₂O. Biogenic CO₂ set to zero.", "bio"],
    "HVO (Soybean Oil)": ["Soybean cultivation and oil extraction, incl. indirect land-use change (ILUC).", "Hydrotreating to renewable diesel (HVO).", "Fuel transport and distribution (T&D).", "Tailpipe CH₄ and N₂O. Biogenic CO₂ set to zero.", "bio"],
    "E-Diesel (FT)": ["{el}; captured CO₂ feedstock.", "Water electrolysis and Fischer–Tropsch synthesis.", "Fuel transport and distribution (T&D).", "Tailpipe CH₄ and N₂O. CO₂ of captured origin set to zero.", "cap"],
    "CNG (Fossil NA)": ["Natural gas recovery, incl. upstream CH₄ leakage.", "Gas processing to pipeline quality.", "Pipeline transmission and station compression.", "Natural gas combustion: tailpipe CO₂, N₂O and CH₄ slip."],
    "RNG (Dairy Manure)": ["Manure management, incl. credit for avoided lagoon CH₄ (GREET 2025; R&D GREET 2026 roughly halves the avoided-methane credit (study method, well-to-wheel: MY2030 −151.7 → −78.6, MY2040 −161.8 → −81.6 g CO₂e/kWh); the article's emission and carbon-price figures leave dairy-manure RNG out, while its model results keep it.)", "Anaerobic digestion and biogas upgrading.", "Pipeline transmission and station compression.", "Tailpipe N₂O and CH₄ slip. Biogenic CO₂ set to zero.", "bio"],
    "RNG (Landfill Gas)": ["Landfill gas collection.", "Upgrading to pipeline-quality biomethane.", "Pipeline transmission and station compression.", "Tailpipe N₂O and CH₄ slip. Biogenic CO₂ set to zero.", "bio"],
    "SMR (Grey)": ["Natural gas recovery and transmission, incl. CH₄ leakage.", "Steam methane reforming (SMR), process CO₂ vented.", "", ""],
    "SMR + CCS (Blue)": ["Natural gas recovery and transmission, incl. CH₄ leakage.", "Autothermal reforming (ATR) with 94.5% CO₂ capture and storage (CCS).", "", ""],
    "Electrolysis (Green)": ["{el}; water.", "PEM water electrolysis.", "", ""],
    "Gray Methanol": ["Natural gas recovery and transmission, incl. CH₄ leakage.", "Natural gas reforming and methanol synthesis.", "Fuel transport and distribution (T&D).", "Methanol combustion: tailpipe CO₂, CH₄ and N₂O."],
    "Bio-Methanol": ["Collection of logging residue.", "Biomass gasification and methanol synthesis.", "Fuel transport and distribution (T&D).", "Tailpipe CH₄ and N₂O. Biogenic CO₂ set to zero.", "bio"],
    "Bio-Methanol + CCS": ["Collection of logging residue.", "Biomass gasification and methanol synthesis with CCS (removal credit).", "Fuel transport and distribution (T&D).", "Tailpipe CH₄ and N₂O. Biogenic CO₂ set to zero.", "bio"],
    "E-Methanol": ["{el}; captured CO₂ feedstock.", "Water electrolysis and CO₂ hydrogenation.", "Fuel transport and distribution (T&D).", "Tailpipe CH₄ and N₂O. CO₂ of captured origin set to zero.", "cap"],
    "Gray Ammonia": ["Natural gas recovery and transmission, incl. CH₄ leakage.", "Natural gas reforming and Haber–Bosch synthesis, process CO₂ vented.", "Fuel transport and distribution (T&D).", "Engine N₂O (incl. NH₃ slip); spark-ignited on 100% NH₃, so no tailpipe CO₂."],
    "Blue Ammonia": ["Natural gas recovery and transmission, incl. CH₄ leakage.", "Natural gas reforming with CCS of process CO₂, and Haber–Bosch synthesis.", "Fuel transport and distribution (T&D).", "Engine N₂O (incl. NH₃ slip); spark-ignited on 100% NH₃, so no tailpipe CO₂."],
    "Green Ammonia": ["{el}; water and air.", "Water electrolysis and Haber–Bosch synthesis.", "Fuel transport and distribution (T&D).", "Engine N₂O (incl. NH₃ slip); spark-ignited on 100% NH₃, so no tailpipe CO₂."],
  };
  function bndModel(b, p) {
    const pt = BP(b.pt), fk = T.fuelPt(pt), el0 = elName1("ch"), elF = elName1("fu"), c = b.comps, ep = elParts(S.year), own = !!(p.fuelUp && p.fuelUp[`${fk}|${b.pw}|${S.year}`] && p.fuelUp[`${fk}|${b.pw}|${S.year}`].own);
    const plug = T.archPt(pt) === "PHET";
    const liq = pt === "PHET" && b.pw === "Diesel + Grid Electricity" ? "Diesel (AEO)" : b.pw;
    const t = (BND_PW[liq] || ["", "", "", ""]).map((x) => x.replace("{el}", elF)), h2 = fk.startsWith("HFCET"), setDlv = !!(p.delivery && p.delivery[b.pw]); // v114: fk, the plug-in fuel-cell trucks too
    let box, grp;
    if (pt === "BET") {
      box = [["Power-plant fuel supply", "Recovery, processing and transport of fuels for generation."], ["Electricity generation", `${el0}.`], ["Electricity T&D", `Grid T&D losses (${fmt(100 * ep.loss, 1)}%).`], ["Vehicle operation", "No tailpipe GHG emissions."]];
      const e = c.fprod + c.dlv;
      grp = [{ c: [0], k: "elraw", v: { 3: e * ep.up } }, { c: [1], k: "elgen", v: { 2: e * ep.s2 } }, { c: [2], k: "elloss", v: { 3: e * ep.loss } }, { c: [3], k: "drive", v: { 1: c.ttw } }];
    } else {
      box = [["Feedstock & primary energy", t[0]], ["Fuel production", t[1]],
        ["Delivery & conditioning", (setDlv ? "User-defined delivery" : h2 ? (fk === "HFCET-cc" ? "Transport and distribution" : "Pipeline T&D") : "") + (h2 ? (fk === "HFCET-cc" ? ", liquefaction and cryo-compression." : ", station compression and precooling (grid electricity).") : setDlv ? "." : t[2])],
        ["Vehicle operation", h2 ? "Fuel cell: no tailpipe GHG emissions." : t[3]]];
      if (plug) { box[0][1] += " Plus power-plant fuel supply."; box[1] = ["Fuel & electricity production", `${t[1]} Plus electricity generation and T&D losses.`]; }
      if (own) box[0] = ["User-defined WTT factor", "Replaces all well-to-tank stages of this pathway."];
      const el = b.el_wtt || 0, s2 = plug ? el * ep.s2 : 0;
      const up = { 3: c.fprod - s2 + (own ? c.dlv : 0) };
      if (plug) up[2] = s2;
      grp = [{ c: own ? [0, 1, 2] : [0, 1], k: "fuel", v: up }];
      if (!own) grp.push({ c: [2], k: "dlv", v: { 3: c.dlv } });
      grp.push({ c: [3], k: "drive", v: { 1: c.ttw } });
    }
    const mat = c.vc_glid + c.vc_trl + c.vc_eng + c.vc_bat + c.vc_stor;
    const veh = [["Materials & components", `Glider, trailer, ${pt === "BET" ? "motor and battery pack" : h2 ? "fuel cell, battery and H₂ storage" : /HET/.test(pt) ? "engine, motor and battery" : "engine and fuel storage"}.`, "mat", mat],
      ["Assembly & end of life", "Vehicle assembly, disposal and recycling (ADR).", "asm", c.vc_asm],
      ["Replacements & fluids", `Amortized ${pt === "BET" ? "battery" : h2 ? "fuel-cell stack, battery" : /HET/.test(pt) ? "engine, battery" : "engine"} and glider replacement; fluids.`, "rep", c.vc_rep],
      ["Recycling credit (EoL)", S.vcRecycle === "eol" ? "Avoided burden of recovered steel and aluminum." : "Excluded: cut-off approach (study default).", "eol", S.vcRecycle === "eol" ? c.vc_eol : null]];
    const wtt = c.fprod + c.dlv, vc = b.vc;
    return { pt, box, grp, veh, note: BND_PW[liq] && BND_PW[liq][4], h2, sum: { wtt, ttw: c.ttw, wtw: wtt + c.ttw, vc, c2g: wtt + c.ttw + vc } };
  }
  const elName1 = (w) => elecName(w).replace(/^./, (m) => m.toUpperCase()).replace(/ \+ /g, ", ");
  // scope label of a step for the company that reports
  function bndScope(who, k, s) {
    const v = /^(mat|asm|rep|eol)$/.test(k);
    if (who === "shipper") return v ? "Scope 3 · Cat. 4, optional" : "Scope 3 · Cat. 4";
    if (who === "fuel") return { elraw: "Scope 3 · Cat. 3", elgen: "Scope 1", elloss: "Scope 1", fuel: "Scopes 1, 2, 3", dlv: "Scopes 1, 2", drive: "Scope 3 · Cat. 11" }[k] || "Not in inventory";
    if (who === "maker") return { elraw: "Scope 3 · Cat. 11, optional", elgen: "Scope 3 · Cat. 11", elloss: "Scope 3 · Cat. 11, optional", fuel: "Scope 3 · Cat. 11, optional", dlv: "Scope 3 · Cat. 11, optional", drive: "Scope 3 · Cat. 11", asm: "Scopes 1, 2, 3" }[k] || "Scope 3 · Cat. 1";
    return String(s) !== "3" ? `Scope ${s}` : "Scope 3" + ({ mat: " · Cat. 2", asm: " · Cat. 2, 5", rep: " · Cat. 1", eol: " (credit)" }[k] || " · Cat. 3");
  }
  const BND_IN = { c2g: [[0, 1, 2, 3], true], wtw: [[0, 1, 2, 3], false], wtt: [[0, 1, 2], false], ttw: [[3], false], vc: [[], true] };
  function bndSvg(m, title, wide) {
    const M = activeMetric(), who = S.bndWho, sc = BND_IN[S.ghgScope] ? S.ghgScope : "c2g", [inF, inV] = BND_IN[sc];
    const W = wide ? 1040 : 380, bw = wide ? 232 : 344, ac = "#0d5566", f = (v) => fmt(v, Math.abs(v) < 9.95 ? Math.max(1, M.dGhg) : M.dGhg).replace(/^-(0(\.0+)?)$/, "$1");
    const out = [], R = (x, y, w, h, st) => out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" ${st}/>`);
    const Tx = (x, y, s, st) => out.push(`<text x="${x}" y="${y}" ${st || ""}>${esc(s)}</text>`);
    const wrap = (s, n) => { const L = [""]; for (const w of String(s).split(" ")) { if ((L[L.length - 1] + " " + w).trim().length > n) L.push(w); else L[L.length - 1] = (L[L.length - 1] + " " + w).trim(); } return L; };
    const cpl = wide ? 34 : 52;
    const bar = (id, x, y, w, name) => {
      const on = id === sc;
      out.push(`<g class="bnd-bar" data-b="${id}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${name}: ${f(m.sum[id])} ${M.ghg}. ${on ? "Selected" : "Show this boundary"}">`);
      R(x, y, w, 28, `rx="6" fill="${on ? ac : "#fff"}" stroke="${ac}" stroke-width="${on ? 0 : 1.2}"`);
      Tx(x + 12, y + 19, (on ? "✓\u2002" : "") + name, `font-size="13" font-weight="600" fill="${on ? "#fff" : ac}"`);
      Tx(x + w - 12, y + 19, f(m.sum[id]), `font-size="14" font-weight="700" text-anchor="end" fill="${on ? "#fff" : ac}"`);
      out.push("</g>");
    };
    const boxH = (txt, min) => Math.max(min, 34 + 17 * wrap(txt, cpl).length + 8);
    const box = (x, y, h, t, txt, inn) => {
      out.push(`<g opacity="${inn ? 1 : 0.42}">`);
      R(x, y, bw, h, `fill="${inn ? "#fff" : "#f4f2ec"}" stroke="${inn ? "#b9c4c8" : "#b5b0a4"}" ${inn ? "" : 'stroke-dasharray="4 4"'}`);
      Tx(x + 12, y + 23, t, 'font-size="15" font-weight="700" fill="#1b2129"');
      wrap(txt, cpl).forEach((l, i) => Tx(x + 12, y + 43 + 17 * i, l, 'font-size="13" fill="#4a5360"'));
      out.push("</g>");
    };
    // the colored strip under a step: scope and emissions
    const strip = (x, y, w, k, vals, inn) => {
      const ent = Object.entries(vals), n = ent.length;
      if (!inn) { R(x, y, w, 28, 'fill="#e4e0d6"'); Tx(x + 12, y + 19, "Outside system boundary", 'font-size="12.5" fill="#6a6f76"'); return; }
      ent.forEach(([s, v], i) => {
        const ww = w / n, xx = x + i * ww, lab = v == null ? "Excluded" : bndScope(who, k, s), off = v == null || lab === "Not in inventory";
        R(xx, y, ww, 28, `fill="${off ? "#8a8f96" : bndCol(lab)}"`);
        Tx(xx + 12, y + 19, lab, 'font-size="13" font-weight="600" fill="#fff"');
        if (v != null) Tx(xx + ww - 12, y + 19, f(v), 'font-size="15" font-weight="700" text-anchor="end" fill="#fff"');
      });
    };
    const arrow = (x1, y1, x2, y2) => out.push(`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#7c8591" stroke-width="1.8" marker-end="url(#bndA)"/>`);
    const outside = "Excluded from all boundaries: infrastructure construction (power and fuel plants, stations, chargers, roads), warehousing, indirect warming from H₂ leakage.";
    const frames = {};
    let H, y0 = 34;
    if (wide) {
      const X = (i) => 14 + 260 * i;
      bar("wtw", 14, y0, 1012, "Well-to-wheel (WTW), fuel cycle");
      bar("wtt", 14, y0 + 36, 752, "Well-to-tank (WTT)");
      bar("ttw", X(3), y0 + 36, bw, "Tank-to-wheel (TTW)");
      const yb = y0 + 74, h = Math.max(...m.box.map((b) => boxH(b[1], 92)));
      for (let i = 0; i < 3; i++) arrow(X(i) + bw + 3, yb + h / 2, X(i + 1) - 5, yb + h / 2);
      m.box.forEach((b, i) => box(X(i), yb, h, b[0], b[1], inF.includes(i)));
      m.grp.forEach((g) => strip(X(g.c[0]), yb + h, X(g.c[g.c.length - 1]) + bw - X(g.c[0]), g.k, g.v, inF.includes(g.c[0])));
      const yf = yb + h + 28, yv = yf + 34;
      bar("vc", 14, yv, 1012, "Vehicle cycle");
      const hv = Math.max(...m.veh.map((v) => boxH(v[1], 76)));
      m.veh.forEach((v, i) => { box(X(i), yv + 38, hv, v[0], v[1], inV && v[3] != null); strip(X(i), yv + 38 + hv, bw, v[2], { 3: v[3] }, inV); });
      const ye = yv + 38 + hv + 28, yc = ye + 26;
      bar("c2g", 14, yc, 1012, "Cradle-to-grave (C2G): fuel cycle + vehicle cycle");
      frames.wtw = [5, y0 - 8, 1030, yf + 9 - y0 + 8]; frames.wtt = [5, y0 + 31, 770, yf + 9 - y0 - 31]; frames.ttw = [X(3) - 9, y0 + 31, bw + 18, yf + 9 - y0 - 31];
      frames.vc = [5, yv - 9, 1030, ye + 9 - yv + 9]; frames.c2g = [5, y0 - 8, 1030, yc + 36 - y0 + 8];
      Tx(14, yc + 62, outside, 'font-size="12.5" fill="#6a6f76"');
      H = yc + 76;
    } else {
      let y = y0 + 4; const x = 18, mk = {};
      mk.wtw0 = y; bar("wtw", x, y, bw, "Well-to-wheel (WTW), fuel cycle"); y += 36;
      mk.wtt0 = y; bar("wtt", x, y, bw, "Well-to-tank (WTT)"); y += 38;
      m.grp.forEach((g) => {
        if (g.k === "drive") { mk.wtt1 = y - 14; y += 12; mk.ttw0 = y; bar("ttw", x, y, bw, "Tank-to-wheel (TTW)"); y += 38; }
        g.c.forEach((i) => { const b = m.box[i], h = boxH(b[1], 60); box(x, y, h, b[0], b[1], inF.includes(i)); y += h; });
        strip(x, y, bw, g.k, g.v, inF.includes(g.c[0])); y += 28;
        if (g.k !== "drive") { arrow(x + bw / 2, y + 1, x + bw / 2, y + 9); y += 14; }
      });
      mk.f1 = y; y += 30;
      mk.vc0 = y; bar("vc", x, y, bw, "Vehicle cycle"); y += 38;
      m.veh.forEach((v) => { const h = boxH(v[1], 60); box(x, y, h, v[0], v[1], inV && v[3] != null); strip(x, y + h, bw, v[2], { 3: v[3] }, inV); y += h + 38; });
      y -= 10; mk.vc1 = y; y += 22;
      bar("c2g", x, y, bw, "Cradle-to-grave (C2G)"); y += 28;
      frames.wtw = [8, mk.wtw0 - 8, 364, mk.f1 - mk.wtw0 + 17]; frames.wtt = [8, mk.wtt0 - 5, 364, mk.wtt1 - mk.wtt0 + 10]; frames.ttw = [8, mk.ttw0 - 7, 364, mk.f1 - mk.ttw0 + 16];
      frames.vc = [8, mk.vc0 - 8, 364, mk.vc1 - mk.vc0 + 17]; frames.c2g = [8, mk.wtw0 - 8, 364, y - mk.wtw0 + 17];
      y += 30; wrap(outside, 56).forEach((l) => { Tx(x, y, l, 'font-size="12" fill="#6a6f76"'); y += 16; });
      H = y + 2;
    }
    const F = frames[sc];
    const tl = wide ? [title] : wrap(title, 54).slice(0, 2);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${wide ? 0 : -16} ${W} ${wide ? H : H + 16}" width="100%" font-family="'IBM Plex Sans', Helvetica, Arial, sans-serif" role="group" aria-label="${esc(title)}"><defs><marker id="bndA" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z" fill="#7c8591"/></marker></defs>` +
      tl.map((l, i) => `<text x="${wide ? 14 : 18}" y="${(wide ? 16 : 2) + 17 * i}" font-size="13" fill="#4a5360">${esc(l)}</text>`).join("") +
      `<rect x="${F[0]}" y="${F[1]}" width="${F[2]}" height="${F[3]}" rx="10" fill="#e9f2f3" fill-opacity=".6" stroke="${ac}" stroke-width="2" stroke-dasharray="8 5"/>` + out.join("") + "</svg>";
  }
  function bndBars(rows, p) {
    return T.ghgBars(DS, rows, Object.assign({}, p, { ghgScope: "c2g" }), { range: S.range === "best" ? "all" : S.range, metric: "tonmi" });
  }
  function drawBound(rows, p) {
    if (!$("boundBox")) return;
    const bars = bndBars(rows, p), M = activeMetric();
    $("boundBox").hidden = !bars.length;
    if (!bars.length) return;
    const b = bars.find((x) => x.key === S.bndKey) || bars.find((x) => x.key === "DICET|Diesel (AEO)") || bars[0];
    const nm = (x) => `${T.PT_NAME[x.pt] || x.pt}${x.pt === "MY" ? "" : ` (${T.PT_LABEL[x.pt] || x.pt})`}: ${pwName(x.pt, x.pw)}`;
    $("bndTruck").innerHTML = bars.map((x) => `<option value="${esc(x.key)}"${x.key === b.key ? " selected" : ""}>${esc(nm(x))}</option>`).join("");
    $("bndWho").value = BND_WHO[S.bndWho] ? S.bndWho : (S.bndWho = "carrier");
    const m = bndModel(b, p), sc = BND_IN[S.ghgScope] ? S.ghgScope : "c2g", title = `System boundary: ${SCOPE_NAME[sc].toLowerCase()} · ${nm(b)} · ${S.preset === "custom" ? "custom scenario" : S.preset}, ${S.year} · ${M.ghg}`;
    $("bndSvg").innerHTML = bndSvg(m, title, $("bndSvg").clientWidth === 0 || $("bndSvg").clientWidth >= 640);
    annotateNone();
    // totals by scope inside the boundary
    const [inF, inV] = BND_IN[sc], tot = {};
    const add = (k, v) => { if (v != null) tot[k] = (tot[k] || 0) + v; };
    for (const g of m.grp) if (inF.includes(g.c[0])) for (const [s, v] of Object.entries(g.v)) add(S.bndWho === "shipper" ? 3 : Number(s), v);
    if (inV) for (const v of m.veh) add(3, v[3]);
    const showTot = S.bndWho === "carrier" || S.bndWho === "shipper";
    $("bndTot").innerHTML = showTot ? [1, 2, 3].map((k) => `<span class="bnd-chip" style="--c:${BND_COL["Scope " + k]}">Scope ${k}<b>${fmt(Math.abs(tot[k] || 0) < 0.05 ? 0 : tot[k], M.dGhg)}</b></span>`).join("") + `<span class="bnd-chip" style="--c:var(--ink-2)">Total<b>${fmt(m.sum[sc], M.dGhg)}</b></span><span class="bnd-unit">${M.ghg}</span>` : "";
    const N = [];
    const sub = { c2g: "comprises the fuel cycle (WTW) and the vehicle cycle. This is the study's system boundary", wtw: "comprises feedstock supply, fuel production, delivery and conditioning, and vehicle operation. The vehicle cycle is excluded", wtt: "comprises feedstock supply, fuel production, and delivery and conditioning. Vehicle operation and the vehicle cycle are excluded", ttw: "comprises vehicle operation only (tailpipe emissions)", vc: "comprises materials and components, assembly, end of life, replacements and fluids. The fuel cycle is excluded" }[sc];
    N.push(`<b>${SCOPE_NAME[sc]}</b> ${sub}.`);
    N.push(`<b>Functional unit:</b> one ${S.tcoMode === "mile" ? "vehicle-mile" : "ton-mile of delivered freight"}. <b>Impact category:</b> climate change (GWP100, IPCC AR6). <b>Inventory:</b> R&amp;D GREET 2025 (fuel cycle) and GREET2 2025 (vehicle cycle).`);
    N.push({ carrier: "<b>Carrier</b> (operational control): Scope 1 is tailpipe emissions. Scope 2 is generation of the electricity purchased for charging. Scope 3 is upstream fuel and energy, including T&amp;D losses (Category 3), vehicle manufacturing (2), replacement components (1) and end-of-life treatment (5).", shipper: "<b>Shipper:</b> the entire fuel cycle is Scope 3, Category 4 (upstream transportation and distribution). The vehicle cycle is optional.", fuel: "<b>Energy supplier</b> (owns production and distribution): production and delivery are Scopes 1 and 2, purchased feedstock is Scope 3, and combustion by customers is Scope 3, Category 11 (use of sold products).", maker: "<b>Vehicle manufacturer:</b> assembly is Scopes 1 and 2, purchased materials are Scope 3, Category 1, and vehicle operation is Scope 3, Category 11 (use of sold products). End-of-life treatment is Category 12." }[S.bndWho]);
    if (m.note) N.push(m.note === "bio" ? "<b>Biogenic carbon:</b> CO₂ uptake and combustion CO₂ are both set to zero. The GHG Protocol requires biogenic combustion CO₂ to be reported separately from the scopes." : "<b>Captured carbon:</b> neither a CO₂ capture credit nor combustion CO₂ is counted. If the captured CO₂ is biogenic, the GHG Protocol requires it to be reported separately from the scopes.");
    if (m.sum.wtt < 0 || (S.vcRecycle === "eol" && inV)) N.push("<b>Credits:</b> negative values are avoided emissions or CO₂ removals. The GHG Protocol excludes both from scope totals, so they are reported separately.");
    if (m.h2 && m.pt !== "HFCET-cc") N.push("<b>Station electricity:</b> if the carrier operates the hydrogen station, generation emissions for compression and precooling move from Scope 3 to Scope 2.");
    if ((m.pt === "BET" || T.archPt(m.pt) === "PHET") && (elShares("ch") || {}).ws > 0) N.push("<b>Renewable electricity:</b> claiming it in Scope 2 (market-based method) requires contractual instruments, such as a power purchase agreement or energy attribute certificates.");
    $("bndNotes").innerHTML = N.map((x) => `<li>${x}</li>`).join("");
  }
  const annotateNone = () => $("bndSvg").querySelectorAll(".bnd-bar").forEach((g) => {
    const go = () => { S.ghgScope = g.dataset.b; syncUi(); calculate(); };
    g.addEventListener("click", go);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const id = g.dataset.b; go(); setTimeout(() => { const n = $("bndSvg").querySelector(`[data-b="${id}"]`); if (n) n.focus(); }, 60); } });
  });
  function goBound() {
    const panel = $("controlsPanel"), b = $("mobileControlsToggle");
    if (b && b.offsetParent && !panel.classList.contains("mobile-collapsed")) b.click();
    if (S.tab !== "ghg") $("tabbtn-ghg").click();
    $("boundBox").open = true;
    setTimeout(() => $("boundBox").scrollIntoView({ block: "start", behavior: "instant" }), 250);
  }
  function wireBound() {
    if (!$("boundBox")) return;
    if (window.innerWidth < 760) $("boundBox").open = false;
    const redraw = () => { if (S.tab === "ghg") calculate(); };
    $("bndWho").innerHTML = Object.entries(BND_WHO).map(([k, l]) => `<option value="${k}">${l}</option>`).join("");
    $("bndWho").addEventListener("change", (e) => { S.bndWho = e.target.value; redraw(); });
    $("bndTruck").addEventListener("change", (e) => { S.bndKey = e.target.value; redraw(); });
    $("boundBox").addEventListener("toggle", () => { if ($("boundBox").open) redraw(); });
    let wasWide = null;
    window.addEventListener("resize", () => { const w = $("bndSvg").clientWidth; if (!w) return; const now = w >= 640; if (wasWide !== null && now !== wasWide) redraw(); wasWide = now; });
    document.querySelectorAll("[data-gobound]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); goBound(); }));
    const save = (png) => {
      const svg = $("bndSvg").querySelector("svg"); if (!svg) return;
      const [, vy, w, h] = svg.getAttribute("viewBox").split(" ").map(Number), c = svg.cloneNode(true);
      c.setAttribute("width", w); c.setAttribute("height", h); c.setAttribute("font-family", "Helvetica, Arial, sans-serif");
      c.insertAdjacentHTML("afterbegin", `<rect x="0" y="${vy}" width="${w}" height="${h}" fill="#fff"/>`);
      const blob = new Blob([new XMLSerializer().serializeToString(c)], { type: "image/svg+xml" }), url = URL.createObjectURL(blob);
      const dl = (href, ext) => { const a = Object.assign(document.createElement("a"), { href, download: `system_boundary_${(S.bndKey || "diesel").replace(/[^A-Za-z0-9]+/g, "_")}_${S.ghgScope}.${ext}` }); a.click(); };
      if (!png) { dl(url, "svg"); setTimeout(() => URL.revokeObjectURL(url), 2000); return; }
      const im = new Image();
      im.onload = () => { const cv = Object.assign(document.createElement("canvas"), { width: w * 2.5, height: h * 2.5 }); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); dl(cv.toDataURL("image/png"), "png"); URL.revokeObjectURL(url); };
      im.src = url;
    };
    $("bndPng").addEventListener("click", () => save(true));
    $("bndSvgDl").addEventListener("click", () => save(false));
  }

  function drawGhg(rows, p) {
    drawBound(rows, p);
    const M = activeMetric();
    const isWtw = noVc(S.ghgScope), only = S.ghgScope === "wtt" || S.ghgScope === "ttw" ? S.ghgScope : "";
    const isVc = S.ghgScope === "vc";
    const hasEol = S.vcRecycle === "eol" && !isWtw;
    const scopeName = SCOPE_NAME[S.ghgScope] || SCOPE_NAME.c2g;
    const bars = gBars(rows, p, { range: S.range === "best" ? "all" : S.range, metric: "tonmi" });
    if (!bars.length) return empty("ghgChart", "No simulated trucks match this selection.");
    const y = bars.map((b) => `${ptLab(b.pt, b.pw)} ${sq(T.colorFor(DS.meta, b.pt, b.pw))}`);
    const mode = S.ghgBy || "stage";
    let traces = [];
    let xTitle = M.ghgAxis;

    if (mode === "scope") {
      const SCOPES = isVc
        ? [
            ["s3v", "Scope 3 · Vehicle cycle", "#6b7280"],
            ...(hasEol ? [["s3_eol", "Scope 3 · End-of-life recycling credit", "#0d9488"]] : []),
          ]
        : [
            ["s1", "Scope 1 · Direct tailpipe", "#c0392b"],
            ["s2", "Scope 2 · Purchased electricity (generation)", "#e67e22"],
            ["s3f", "Scope 3 · Upstream fuel & energy (incl. T&D losses)", "#2e6da4"],
            ...(isWtw ? [] : [["s3v", "Scope 3 · Vehicle cycle", "#9a948a"]]),
            ...(hasEol ? [["s3_eol", "Scope 3 · End-of-life recycling credit", "#0d9488"]] : []),
          ].filter(([k]) => !only || (only === "ttw") === (k === "s1"));
      const s2Share = elParts(S.year).s2;
      const enriched = bars.map((b) => {
        const s1 = isVc ? 0 : Math.max(0, b.comps.ttw);
        const s2 = isVc ? 0 : Math.max(0, b.el_wtt || 0) * s2Share;
        const s3f = isVc ? 0 : (b.comps.fprod + b.comps.dlv) - s2;
        const s3v = isWtw ? 0 : Math.max(0, b.vc_gross != null ? b.vc_gross : b.vc);
        const s3_eol = hasEol ? (b.vc_eol || 0) : 0;
        return Object.assign({}, b, { scope: { s1, s2, s3f, s3v, s3_eol } });
      });
      LAST.ghg = enriched;
      traces = SCOPES.map(([k, lab, col]) => ({
        type: "bar", orientation: "h", name: lab, y, x: enriched.map((b) => b.scope[k]),
        marker: {
          color: col, line: { color: "#fff", width: 0.6 },
          pattern: k === "s3v" ? { shape: "/", fillmode: "overlay", fgcolor: "#ffffff", fgopacity: 0.38, size: 6, solidity: 0.25 }
            : k === "s3_eol" ? { shape: "\\", fillmode: "overlay", fgcolor: "#ffffff", fgopacity: 0.45, size: 6, solidity: 0.25 } : undefined,
        },
        customdata: enriched.map((b) => [
          ptDesc(b.pt, b.pw),
          Math.abs(b.total) > 1e-6 ? 100 * b.scope[k] / b.total : 0,
          formatGasLines(segmentSpecies(b, k, b.scope[k], S.year), M),
        ]),
        hovertemplate: `<b>%{y}</b><br><i>%{customdata[0]}</i><br>${lab}: %{x:,.${M.dGhg + 1}f} ${M.ghg} (%{customdata[1]:.1f}%)%{customdata[2]}<extra></extra>`,
      }));
      $("ghgCap").textContent = isWtw
        ? "GHG Protocol Scope split (Fuel-cycle / WTW boundary): Scope 1 = direct tailpipe emissions (zero for BET & HFCET); Scope 2 = generation of purchased charging electricity (BET/PHET); Scope 3 = upstream fuel and energy, including power-plant fuel supply and T&D losses (vehicle cycle excluded). Electricity consumed upstream (refineries, pipelines, hydrogen plants, fueling stations) is in Scope 3 because the carrier does not purchase it. Hover any segment for CO₂ / CH₄ / N₂O breakdown."
        : isVc
        ? `GHG Protocol Scope 3 capital-goods emissions (Vehicle-cycle boundary): all vehicle manufacturing, assembly/disposal, and amortized replacements fall under Scope 3 (trucks: category 2; parts: 1; disposal: 5)${hasEol ? ", offset by the GREET2 end-of-life metal recycling credit (96% steel, 91% Al)" : " (cut-off method, no EoL credit)"}.`
        : `GHG Protocol Scope split (Cradle-to-grave boundary): Scope 1 = direct tailpipe; Scope 2 = generation of purchased charging electricity (BET/PHET); Scope 3 = upstream fuel and energy (including power-plant fuel supply and T&D losses) + vehicle build & replacements${hasEol ? " + GREET2 end-of-life metal recycling credit" : " (cut-off method, no EoL credit)"}. Electricity consumed upstream (refineries, pipelines, hydrogen plants, fueling stations) is in Scope 3 because the carrier does not purchase it. Hover any segment for CO₂ / CH₄ / N₂O breakdown.`;
    } else if (mode === "gas") {
      const byMass = S.ghgUnit === "mass";
      const GASES = [
        ["co2", "CO₂ (carbon dioxide)", "#2f455c"],
        ["ch4", "CH₄ (methane)", "#d97706"],
        ["n2o", "N₂O (nitrous oxide)", "#9b2226"],
      ];
      const enriched = bars.map((b) => Object.assign({}, b, { gas: barSpecies(b, S.year) }));
      LAST.ghg = enriched;
      xTitle = byMass ? (S.tcoMode === "mile" ? "g gas per mile (CO₂, CH₄, N₂O mass)" : "g gas per ton-mile (CO₂, CH₄, N₂O mass)") : M.ghgAxis;
      const sfx = byMass ? "_g" : "_e";
      const dec = byMass ? M.dGhg + 3 : M.dGhg + 1;
      traces = GASES.map(([k, lab, col]) => ({
        type: "bar", orientation: "h", name: lab, y, x: enriched.map((b) => b.gas[k + sfx]),
        marker: { color: col, line: { color: "#fff", width: 0.6 } },
        customdata: enriched.map((b) => [ptDesc(b.pt, b.pw), b.gas[k + "_e"], b.gas[k + "_g"], Math.abs(b.total) > 1e-6 ? 100 * b.gas[k + "_e"] / b.total : 0]),
        hovertemplate: `<b>%{y}</b><br><i>%{customdata[0]}</i><br>${lab}: %{customdata[1]:,.${M.dGhg + 1}f} ${M.ghg} (%{customdata[3]:.1f}% of net CO₂e)<br>Mass: %{customdata[2]:,.${dec}f} ${S.tcoMode === "mile" ? "g/mi" : "g/ton-mi"}<extra></extra>`,
      }));
      $("ghgCap").textContent = isVc
        ? `Vehicle-cycle greenhouse-gas molecular breakdown (CO₂, CH₄, N₂O) from R&D GREET2 2025 (AR6 GWP₁₀₀: CO₂ = 1, CH₄ = 29.8, N₂O = 273)${hasEol ? ", net of GREET2 end-of-life metal recycling credits" : ""}.`
        : `Greenhouse-gas molecular breakdown (${scopeName} boundary; CO₂, CH₄, N₂O) from R&D GREET1${isWtw ? "" : " & GREET2"} 2025 plus EPA/literature tailpipe N₂O and CH₄, weighted with IPCC AR6 100-year GWPs (CO₂ = 1, CH₄ = 29.8, N₂O = 273). Notice avoided lagoon CH₄ drives dairy RNG negative, biogenic CO₂ sequestration (BECCS) drives bio-methanol + CCS negative, N₂O dominates green NH₃, and HVO/e-diesel cut fossil CO₂ sharply.`;
    } else {
      LAST.ghg = bars;
      const stageComps = isWtw
        ? T.GHG_COMPONENTS.slice(0, 3).filter(([k]) => !only || (only === "ttw") === (k === "ttw"))
        : isVc
        ? T.VC_COMPONENTS.filter(([k]) => hasEol || k !== "vc_eol")
        : T.GHG_COMPONENTS.filter(([k]) => hasEol || k !== "vc_eol");
      traces = stageComps.map(([k, lab]) => {
        const st = GHG_STYLE[k];
        return { type: "bar", orientation: "h", name: lab, y, x: bars.map((b) => b.comps[k]),
          marker: { color: st.color, line: { color: st.pattern && k !== "vc_eol" ? "#6b6b6b" : "#fff", width: 0.6 }, pattern: st.pattern ? { shape: st.pattern, fillmode: k === "vc_eol" ? "overlay" : "replace", bgcolor: k === "vc_eol" ? st.color : st.color, fgcolor: st.fg, fgopacity: k === "vc_eol" ? 0.45 : 1, size: 6, solidity: 0.25 } : undefined },
          customdata: bars.map((b) => [ptDesc(b.pt, b.pw), formatGasLines(segmentSpecies(b, k, b.comps[k], S.year), M)]),
          hovertemplate: `<b>%{y}</b><br><i>%{customdata[0]}</i><br>${lab}: %{x:,.${M.dGhg + 1}f} ${M.ghg}%{customdata[1]}<extra></extra>` };
      });
      traces.push({ type: "scatter", mode: "markers", name: "Range over design ranges and outlooks", y, x: bars.map((b) => b.total),
        marker: { size: isVc ? 6 : 0.1, color: "#111", symbol: "diamond" },
        error_x: { type: "data", symmetric: false, array: bars.map((b) => Math.max(0, b.max - b.total)), arrayminus: bars.map((b) => Math.max(0, b.total - b.min)), color: "#111", thickness: 1.1, width: 4 },
        customdata: bars.map((b) => {
          const sp = barSpecies(b, S.year);
          return [b.wtw, b.vc_gross != null ? b.vc_gross : b.vc, b.vc_eol || 0, b.min, b.max, ptDesc(b.pt, b.pw), formatGasLines([sp.co2_e, sp.ch4_e, sp.n2o_e], M)];
        }),
        hovertemplate: `<b>%{y}</b><br><i>%{customdata[5]}</i><br>Net ${scopeName}: %{x:,.${M.dGhg}f} ${M.ghg}` +
          (isWtw ? "" : isVc ? (hasEol ? `<br>Gross vehicle cycle %{customdata[1]:,.${M.dGhg}f} + EoL credit %{customdata[2]:,.${M.dGhg}f}` : "") : `<br>Fuel cycle %{customdata[0]:,.${M.dGhg}f} + vehicle cycle %{customdata[1]:,.${M.dGhg}f}` + (hasEol ? ` + EoL credit %{customdata[2]:,.${M.dGhg}f}` : "")) +
          `<br>Range: %{customdata[3]:,.${M.dGhg}f} – %{customdata[4]:,.${M.dGhg}f}%{customdata[6]}<extra></extra>` });
      $("ghgCap").textContent = isWtw
        ? "Fuel-cycle (well-to-wheel) emissions only: fuel production & delivery (well-to-tank) plus vehicle operation (tank-to-wheel); vehicle manufacturing and replacements are excluded. Hover any segment for CO₂ / CH₄ / N₂O breakdown."
        : isVc
        ? `Disaggregated vehicle-cycle emissions (1 bar per powertrain, identical across fuel pathways): tractor glider, trailer, powertrain (engine/FC/motor), LFP battery pack, fuel/H₂ storage tanks, assembly & end of life (ADR), and amortized replacements & fluids (incl. 1.2M-mi glider)${hasEol ? ", plus GREET2 end-of-life metal recycling credit (teal negative bar: 96% steel & 91% Al recovery net of incoming scrap)" : " (GREET2 cut-off method: incoming recycled content credited, 0 EoL credit)"}. Diamonds mark net totals.`
        : `Fuel production & delivery (well-to-tank), vehicle operation (tank-to-wheel) and vehicle cycle (manufacturing, assembly/disposal, and amortized replacements incl. 1.2M-mi glider; hatched)${hasEol ? ", with GREET2 end-of-life metal recycling credit (teal negative bar)" : " (GREET2 cut-off method, no EoL credit)"}. Hover any segment for CO₂ / CH₄ / N₂O breakdown.`;
    }
    if (only && mode !== "gas") $("ghgCap").textContent = only === "wtt"
      ? "Well-to-tank (WTT) emissions: feedstock supply, fuel or electricity production, and delivery and conditioning. Vehicle operation and the vehicle cycle are excluded."
      : "Tank-to-wheel (TTW) emissions: tailpipe CO₂, CH₄ and N₂O from vehicle operation. Battery-electric and fuel-cell trucks have none. The well-to-tank stages and the vehicle cycle are excluded.";
    if (S.range === "best") $("ghgCap").textContent += " Each bar is the median over the simulated design ranges, as in the study; the headline emissions and the carbon costs use the least-cost design range of each truck, so the two can differ.";
    const ghgH = Math.max(isVc ? 560 : 660, bars.length * (isVc ? 36 : 23) + (isVc ? 225 : 175));
    const ghgEl = $("ghgChart");
    if (ghgEl) ghgEl.style.height = ghgH + "px";
    plot("ghgChart", traces, baseLayout({
      height: ghgH,
      barmode: "relative", xaxis: { title: { text: xTitle }, gridcolor: "#ece8df", zeroline: true, zerolinecolor: "#9aa3ad", zerolinewidth: 1 },
      yaxis: { autorange: "reversed", automargin: true, dtick: 1, tickfont: { size: isVc ? 12.5 : 11.5 } }, margin: { l: 10, r: 20, t: isVc ? 145 : 105, b: 56 },
    }));
  }

  /* ---------------- operational throughput tab ---------------- */
  const RNG_COLORS = ["#0d5566", "#2e8b8b", "#d97706", "#7c3aed", "#b42318", "#0f766e"];
  const RNG_SYMS = ["circle", "diamond", "square", "triangle-up", "star", "hexagon"];
  function drawThroughput(rows, p) {
    if (!rows.length) {
      empty("tpChart", "No simulated trucks match this selection.");
      empty("tpDriversChart", "No simulated trucks match this selection.");
      $("tpTable").innerHTML = ""; $("loadPanel").hidden = true;
      return;
    }
    const rngs = uniq(rows.map((r) => r.rng)).sort((a, b) => a - b);
    const rowTp = (r) => {
      const a = T.payloadAdj(r, p);
      const u = T.uOf(p, r);
      const tmM = r.tm_yr * a.k * u / 1e6;
      const vmtK = r.vmt_yr * u / 1e3;
      const payT = r.p_out != null ? r.p_out * a.k : 0;
      const pwtT = r.p_wt != null ? r.p_wt : 0;
      const wbar = r.vmt_yr > 0 ? (r.tm_yr * a.k) / r.vmt_yr : 0;
      const trips = r.route_mi > 0 ? (r.vmt_yr * u) / (2 * r.route_mi) : null;
      return { tmM, vmtK, payT, pwtT, wbar, trips, rhoStar: r.rho_star, regime: a.cube != null ? (a.cube ? "cube-out" : "weight-out") : r.regime };
    };

    // Active range tier per powertrain, sorted highest -> lowest throughput
    const costB = T.costBars(DS, rows, p, { groupKey: "pt", range: S.range });
    const drv = costB.map((b) => {
      const sub = rows.filter((r) => r.pt === b.pt && r.rng === b.range && (!b.pwSel || r.pw === b.pwSel)); // the truck of the cost bar: pathways can have different batteries
      const tps = sub.map(rowTp), ws = sub.map((r) => r.n);
      return {
        pt: b.pt, label: T.PT_LABEL[b.pt], range: b.range,
        tm_m_yr: T.wmedian(tps.map((x) => x.tmM), ws),
        vmt_k_yr: T.wmedian(tps.map((x) => x.vmtK), ws),
        payload_t: T.wmedian(tps.map((x) => x.payT), ws),
        limit_t: T.wmedian(tps.map((x) => x.pwtT), ws),
        wbar_t: T.wmedian(tps.map((x) => x.wbar), ws),
        trips_yr: T.wmedian(tps.map((x) => x.trips).filter((v) => v != null && Number.isFinite(v)), ws),
        rho_star: T.wmedian(tps.map((x) => x.rhoStar).filter((v) => v != null && Number.isFinite(v)), ws),
        regime: tps[0] ? tps[0].regime : "",
        ...(sub[0].loads ? { trips_at_limit: T.wmedian(sub.map((r) => r.wo), ws), over: T.wmedian(sub.map((r) => r.over || 0), ws), trips_per: T.wmedian(sub.map((r) => r.trips || 1), ws), load_lb: T.wmedian(sub.map(loadMean), ws), cost: b.total } : {}),
      };
    }).sort((a, b) => b.tm_m_yr - a.tm_m_yr);

    const dic = drv.find((d) => d.pt === "DICET") || drv[0];
    const dicTm = dic ? dic.tm_m_yr : 1;
    const dicVmt = dic ? dic.vmt_k_yr : 1;
    const dicPay = dic ? dic.payload_t : 1;
    drv.forEach((d) => {
      d.pct_vs_diesel = dicTm > 0 ? 100 * (d.tm_m_yr - dicTm) / dicTm : 0;
      d.fleet_mult = d.tm_m_yr > 0 ? dicTm / d.tm_m_yr : null;
    });
    LAST.throughput = drv;

    const yLabs = drv.map((d) => `${d.label} (${d.range} mi) ${sq(DS.meta.pt_colors[d.pt])}`);
    const view = S.tpView || "active";

    // Chart 1: Ranked horizontal throughput vs. diesel OR clean range-tier dot-and-stem plot
    if (view === "ranges") {
      const rows = rowsNow({ range: "best" }), rngs = uniq(rows.map((r) => r.rng)).sort((a, b) => a - b); // every simulated range
      $("tpChartTitle").textContent = "Annual throughput sensitivity across simulated design-range tiers";
      $("tpChartCap").textContent = "Each row shows a powertrain's annual delivered freight across all simulated design-range tiers (horizontal stem links shortest to longest range). A longer design range needs a heavier battery or tank, which lowers the payload of weight-limited freight, and fewer stops on the route, which raises the annual miles.";
      const ptsOrd = drv.map((d) => d.pt);
      const yPt = drv.map((d) => `${d.label} ${sq(DS.meta.pt_colors[d.pt])}`);
      const stemX = [], stemY = [], pwOf = Object.fromEntries(costB.map((b) => [b.pt, b.pwSel])), at = (pt, rg) => rows.filter((r) => r.pt === pt && r.rng === rg && (!pwOf[pt] || r.pw === pwOf[pt]));
      ptsOrd.forEach((pt, idx) => {
        const vs = rngs.map((rg) => {
          const sub = at(pt, rg);
          return sub.length ? T.wmedian(sub.map((r) => rowTp(r).tmM), sub.map((r) => r.n)) : null;
        }).filter((v) => v != null);
        if (vs.length >= 2) {
          stemX.push(Math.min(...vs), Math.max(...vs), null);
          stemY.push(yPt[idx], yPt[idx], null);
        }
      });
      const rangeTraces = [{
        type: "scatter", mode: "lines", x: stemX, y: stemY, showlegend: false, hoverinfo: "skip",
        line: { color: "#cbd5e1", width: 3 },
      }];
      rngs.forEach((rg, idx) => {
        const xs = [], ys = [], cds = [];
        ptsOrd.forEach((pt, j) => {
          const sub = at(pt, rg);
          if (!sub.length) return;
          const tps = sub.map(rowTp), ws = sub.map((r) => r.n);
          const v = T.wmedian(tps.map((x) => x.tmM), ws);
          const vm = T.wmedian(tps.map((x) => x.vmtK), ws);
          const py = T.wmedian(tps.map((x) => x.payT), ws);
          xs.push(v); ys.push(yPt[j]);
          cds.push([PT_TIP[pt] || pt, vm, py, dicTm > 0 ? 100 * (v - dicTm) / dicTm : 0]);
        });
        if (!xs.length) return;
        rangeTraces.push({
          type: "scatter", mode: "markers", name: `${rg} mi range`, x: xs, y: ys,
          marker: { size: 11, symbol: RNG_SYMS[idx % RNG_SYMS.length], color: RNG_COLORS[idx % RNG_COLORS.length], line: { color: "#fff", width: 1.4 } },
          customdata: cds,
          hovertemplate: `<b>%{y}</b> · ${rg} mi<br><i>%{customdata[0]}</i><br>Annual throughput: %{x:,.2f} M ton-mi/yr (%{customdata[3]:+.1f}% vs. diesel)<br>Annual VMT: %{customdata[1]:,.1f}k mi/yr · Payload: %{customdata[2]:,.1f} t<extra></extra>`,
        });
      });
      const allX = rangeTraces.slice(1).flatMap((t) => t.x);
      const xMax = Math.max(...allX, dicTm) * 1.15;
      plot("tpChart", rangeTraces, baseLayout({
        xaxis: { title: { text: "Annual throughput (million ton-mi/yr)", standoff: 10 }, range: [0, xMax], gridcolor: "#ece8df", zeroline: true, zerolinecolor: "#9aa3ad" },
        yaxis: { autorange: "reversed", automargin: true, tickfont: { size: 12 } },
        shapes: [{ type: "line", x0: dicTm, x1: dicTm, y0: -0.5, y1: drv.length - 0.5, line: { color: "#1f77b4", width: 1.5, dash: "dash" } }],
        annotations: [{ x: dicTm, y: -0.55, yanchor: "bottom", text: `Diesel (${fmt(dicTm, 2)} M)`, showarrow: false, font: { size: 11, color: "#1f77b4" } }],
        margin: { l: 10, r: 28, t: 62, b: 56 },
      }));
    } else {
      $("tpChartTitle").textContent = "Annual freight throughput vs. diesel baseline";
      $("tpChartCap").textContent = "Annual delivered freight work (million ton-miles per truck-year) at each powertrain's active design range, ranked highest to lowest with the diesel (DICET) reference line. Lower throughput requires more trucks to move the same annual freight.";
      const xMax = Math.max(...drv.map((d) => d.tm_m_yr), dicTm) * 1.38;
      plot("tpChart", [{
        type: "bar", orientation: "h", name: "Annual throughput",
        y: yLabs, x: drv.map((d) => d.tm_m_yr), showlegend: false,
        marker: { color: drv.map((d) => DS.meta.pt_colors[d.pt]), opacity: 0.9, line: { color: "#fff", width: 0.7 } },
        text: drv.map((d) => `${fmt(d.tm_m_yr, 2)} M (${d.pt === "DICET" ? "base" : (d.pct_vs_diesel >= 0 ? "+" : "−") + fmt(Math.abs(d.pct_vs_diesel), 1) + "%"})`),
        textposition: "outside",
        textfont: { size: 11, family: "IBM Plex Mono, monospace", color: "#334155" },
        customdata: drv.map((d) => [PT_TIP[d.pt] || d.pt, d.pct_vs_diesel, d.fleet_mult, d.vmt_k_yr, d.payload_t, d.wbar_t]),
        hovertemplate: `<b>%{y}</b><br><i>%{customdata[0]}</i><br>Annual throughput: <b>%{x:,.2f} M ton-mi/yr</b> (%{customdata[1]:+.1f}% vs. diesel)<br>Fleet size needed per diesel truck: <b>%{customdata[2]:.2f}×</b><br>Annual mileage: %{customdata[3]:,.1f}k mi/yr · Outbound payload: %{customdata[4]:,.1f} t (avg load %{customdata[5]:,.1f} t/mi)<extra></extra>`,
      }], baseLayout({
        xaxis: { title: { text: "Annual throughput (million ton-mi/yr)", standoff: 10 }, range: [0, xMax], gridcolor: "#ece8df", zeroline: true, zerolinecolor: "#9aa3ad" },
        yaxis: { autorange: "reversed", automargin: true, tickfont: { size: 12 } },
        shapes: [{ type: "line", x0: dicTm, x1: dicTm, y0: -0.5, y1: drv.length - 0.5, line: { color: "#1f77b4", width: 1.6, dash: "dash" } }],
        annotations: [{ x: dicTm, y: -0.52, yanchor: "bottom", text: `Diesel baseline (${fmt(dicTm, 2)} M)`, showarrow: false, font: { size: 11, color: "#1f77b4" } }],
        margin: { l: 10, r: 24, t: 36, b: 54 },
      }));
    }

    // Chart 2: Clean side-by-side horizontal subplots (Left = Annual VMT, Right = Outbound Payload vs. Legal Weight Limit)
    const vmtMax = Math.max(...drv.map((d) => d.vmt_k_yr), dicVmt) * 1.15;
    const payMax = Math.max(...drv.map((d) => Math.max(d.payload_t, d.limit_t)), dicPay) * 1.16;
    plot("tpDriversChart", [
      {
        type: "bar", orientation: "h", name: "Annual mileage (k mi/yr)", xaxis: "x", yaxis: "y",
        y: yLabs, x: drv.map((d) => d.vmt_k_yr),
        marker: { color: "#3b82f6", opacity: 0.88, line: { color: "#fff", width: 0.6 } },
        text: drv.map((d) => `${fmt(d.vmt_k_yr, 0)}k `), textposition: "inside", insidetextanchor: "end",
        textfont: { size: 10.5, family: "IBM Plex Mono, monospace", color: "#ffffff" },
        customdata: drv.map((d) => [PT_TIP[d.pt] || d.pt, d.trips_yr || 0, dicVmt > 0 ? 100 * (d.vmt_k_yr - dicVmt) / dicVmt : 0]),
        hovertemplate: `<b>%{y}</b><br><i>%{customdata[0]}</i><br>Annual mileage: <b>%{x:,.1f}k mi/yr</b> (%{customdata[2]:+.1f}% vs. diesel)<br>Est. round trips/yr: %{customdata[1]:,.0f}<extra></extra>`,
      },
      {
        type: "bar", orientation: "h", name: "Realized outbound payload (short tons)", xaxis: "x2", yaxis: "y",
        y: yLabs, x: drv.map((d) => d.payload_t),
        marker: { color: "#d97706", opacity: 0.88, line: { color: "#fff", width: 0.6 } },
        text: drv.map((d) => `${fmt(d.payload_t, 1)} t `), textposition: "inside", insidetextanchor: "end",
        textfont: { size: 10.5, family: "IBM Plex Mono, monospace", color: "#ffffff" },
        customdata: drv.map((d) => [PT_TIP[d.pt] || d.pt, d.limit_t, dicPay > 0 ? 100 * (d.payload_t - dicPay) / dicPay : 0]),
        hovertemplate: `<b>%{y}</b><br><i>%{customdata[0]}</i><br>Outbound payload: <b>%{x:,.2f} short tons</b> (%{customdata[2]:+.1f}% vs. diesel)<br>Legal weight-out limit: %{customdata[1]:,.2f} short tons<extra></extra>`,
      },
      {
        type: "scatter", mode: "markers", name: "Legal weight-out limit (GVWR)", xaxis: "x2", yaxis: "y",
        y: yLabs, x: drv.map((d) => d.limit_t),
        marker: { symbol: "diamond-open", size: 9, color: "#0f172a", line: { width: 2, color: "#0f172a" } },
        customdata: drv.map((d) => [d.limit_t * 2000, d.payload_t]),
        hovertemplate: `<b>%{y}</b><br>Legal weight-out limit: <b>%{x:,.2f} short tons</b> (%{customdata[0]:,.0f} lb)<br>Realized outbound payload: %{customdata[1]:,.2f} short tons<extra></extra>`,
      },
    ], baseLayout({
      xaxis: { domain: [0, 0.44], title: { text: "Annual VMT (k mi/yr)", standoff: 10 }, range: [0, vmtMax], gridcolor: "#ece8df", zeroline: true, zerolinecolor: "#9aa3ad" },
      xaxis2: { domain: [0.56, 1.0], title: { text: "Payload & GVWR limit (short tons)", standoff: 10 }, range: [0, payMax], gridcolor: "#ece8df", zeroline: true, zerolinecolor: "#9aa3ad" },
      yaxis: { autorange: "reversed", automargin: true, tickfont: { size: 11.5 } },
      shapes: [
        { type: "line", xref: "x", yref: "y", x0: dicVmt, x1: dicVmt, y0: -0.5, y1: drv.length - 0.5, line: { color: "#1d4ed8", width: 1.3, dash: "dash" } },
        { type: "line", xref: "x2", yref: "y", x0: dicPay, x1: dicPay, y0: -0.5, y1: drv.length - 0.5, line: { color: "#b45309", width: 1.3, dash: "dash" } },
      ],
      margin: { l: 10, r: 20, t: 62, b: 56 },
    }));

    const s = scen();
    const rMi = rows[0] && rows[0].route_mi ? ` · simulated route ${fmt(rows[0].route_mi, 0)} mi` : "";
    $("tpSub").textContent = `${VEHICLES[S.vehicle].label}, ${DUTY_LABEL[s.duty_cycle].toLowerCase()}, ${S.year}, ${opLabel(S.op)}${rMi}.`;

    // Descriptive, compact 6-column Throughput & Fleet-Sizing Table (fits cleanly without horizontal overflow)
    const th = (title, sub, tip) => `<th class="n" data-tip="${esc(tip)}">${title}<span class="th-sub">${sub}</span></th>`;
    $("tpTable").innerHTML = `<thead><tr>
      <th data-tip="Powertrain architecture and its cost-minimizing (or selected) design range tier.">Powertrain<span class="th-sub">Active range</span></th>
      ${th("Throughput", "M ton-mi/yr", "Delivered freight work per truck-year (millions of short-ton-miles) and percentage difference relative to the diesel (DICET) baseline.")}
      ${th("Fleet size", "vs. 1 diesel", "Number of trucks needed to deliver the same annual ton-miles as one diesel (DICET) truck. Values >1.00× reflect payload or charging-dwell losses.")}
      ${th("Annual VMT", "k mi/yr · trips", "Simulated annual vehicle miles traveled under hours-of-service, loading, and charging/refueling schedules, plus estimated annual round trips.")}
      ${th("Payload & w̄", "outbound · avg/mi", "Realized outbound cargo mass (short tons), average delivered load per mile (w̄ across outbound & return), and legal weight-out limit at GVWR.")}
      <th data-tip="Whether freight hits legal gross weight (Weight-out) or trailer volume (Cube-out) first, and the crossover freight density ρ* separating the two regimes.">Regime<span class="th-sub">Crossover ρ*</span></th>
    </tr></thead><tbody>` +
      drv.map((d) => {
        const isD = d.pt === "DICET";
        const dCls = isD ? "" : (d.pct_vs_diesel >= -0.05 ? "delta-neg" : "delta-pos");
        const dTxt = isD ? "baseline" : `${d.pct_vs_diesel >= 0 ? "+" : "−"}${fmt(Math.abs(d.pct_vs_diesel), 1)}%`;
        const fmCls = d.fleet_mult > 1.03 ? "delta-pos" : (d.fleet_mult < 0.99 ? "delta-neg" : "");
        const regLbl = d.trips_at_limit != null ? `<span class="reg-pill ${d.trips_at_limit >= 0.5 ? "reg-wt" : "reg-cb"}" data-tip="Share of the outbound trips at the legal gross vehicle weight.">${fmt(100 * d.trips_at_limit, 0)}% at limit</span>` : (d.regime || "").toLowerCase().includes("cube")
          ? `<span class="reg-pill reg-cb" data-tip="Trailer volume fills before legal weight limit is reached (light freight).">Cube-out</span>`
          : `<span class="reg-pill reg-wt" data-tip="Legal gross vehicle weight limit (GVWR) is reached before trailer volume fills (dense freight).">Weight-out</span>`;
        return `<tr>
          <td>${ptBadge(d.pt, DS.meta.pt_colors[d.pt])}${d.label}<span class="cell-sub" style="padding-left:26px">${d.range} mi</span></td>
          <td class="n ${dCls}">${fmt(d.tm_m_yr, 2)}<span class="cell-sub"><span class="delta-pill">${dTxt}</span></span></td>
          <td class="n ${fmCls}">${d.fleet_mult ? fmt(d.fleet_mult, 2) + "×" : "–"}<span class="cell-sub">${isD ? "reference" : d.fleet_mult > 1.005 ? `+${fmt((d.fleet_mult - 1) * 100, 1)}%` : d.fleet_mult < 0.995 ? `−${fmt((1 - d.fleet_mult) * 100, 1)}%` : "parity"}</span></td>
          <td class="n">${fmt(d.vmt_k_yr, 1)}k<span class="cell-sub">${d.trips_yr ? fmt(d.trips_yr, 0) + " trips/yr" : "–"}</span></td>
          <td class="n">${fmt(d.payload_t, 1)} t<span class="cell-sub">w̄ ${fmt(d.wbar_t, 1)} · lim ${fmt(d.limit_t, 1)} t</span></td>
          <td>${regLbl}<span class="cell-sub">${d.rho_star ? `ρ* ${fmt(d.rho_star, 1)} lb/ft³` : "Tanker"}</span></td>
        </tr>`;
      }).join("") + `</tbody>`;
    drawLoads(rows, p, drv);
  }
  /* loads over the year: their distribution, the trips at the legal weight, and the cost against full trucks */
  function drawLoads(rows, p, drv) {
    const on = loadVaries() && drv.some((d) => d.load_lb != null);
    $("loadPanel").hidden = !on;
    if (!on) return;
    const L = loadsNow(), c8 = S.vehicle !== "c7box", ref = rows.find((r) => r.pt === "DICET") || rows[0], R = window.TruckOps.designOf(ref), Pw = 2000 * ref.p_wt;
    const raw = S.density === "mix" ? (loadSrc(L, c8) === "wim" ? loadFine(L).map(([w, lb]) => [w, null, lb]) : loadRaw(L, c8)) : [[1, S.density === "custom" ? S.rho : R.rho, null]], W = raw.reduce((s, x) => s + x[0], 0), step = 2500;
    const two = trip2On(), unit = two ? "shipments" : "trips";
    const hist = (k) => {
      const below = new Map(); let at = 0;
      for (const [w, rho, lb] of raw) {
        const g = (lb != null ? lb : rho * R.V) * k;
        if (!two && g >= Pw) at += w; else { const x = Math.floor(g / step); below.set(x, (below.get(x) || 0) + w); }
      }
      const xs = [...below.keys()].sort((a, b) => a - b);
      return { x: xs.map((x) => (x + 0.5) * step / 1000), y: xs.map((x) => 100 * below.get(x) / W), at: 100 * at / W };
    };
    const A = hist(1 + L.cons / 100), B = L.cons > 0 ? hist(1) : null, xP = Pw / 1000, bw = step / 1000 * 0.86;
    const tr = [];
    if (B) tr.push({ type: "bar", name: "Without consolidation", x: B.x.concat(B.at ? [xP] : []), y: B.y.concat(B.at ? [B.at] : []), width: bw, marker: { color: "rgba(148,163,184,.45)" }, hovertemplate: "%{x:.1f} thousand lb: %{y:.1f}% of trips<extra>Without consolidation</extra>" });
    tr.push({ type: "bar", name: two ? "Shipments" : "Below the legal weight", x: A.x, y: A.y, width: bw * (B ? 0.55 : 1), marker: { color: "#0d5566" }, hovertemplate: `%{x:.1f} thousand lb: %{y:.1f}% of ${unit}<extra></extra>` });
    if (A.at) tr.push({ type: "bar", name: "At the legal weight", x: [xP], y: [A.at], width: bw * (B ? 0.55 : 1), marker: { color: "#d97706" }, hovertemplate: "At the legal weight: %{y:.1f}% of trips<extra></extra>" });
    const lims = drv.filter((d) => d.pt === ref.pt || d.pt === "BET"), yTop = Math.max(...A.y, A.at, ...(B ? [...B.y, B.at] : []));
    $("loadChart").style.height = "340px";
    plot("loadChart", tr, baseLayout({
      barmode: "overlay", height: 340,
      xaxis: { title: { text: two ? "Shipment (thousand lb)" : "Outbound load (thousand lb)", standoff: 10 }, range: [0, Math.max(xP, ...(two ? A.x : []), ...lims.map((d) => 2 * d.limit_t)) * 1.06], gridcolor: "#ece8df" },
      yaxis: { title: { text: two ? "Share of shipments (%)" : "Share of trips (%)" }, range: [0, yTop * 1.35], gridcolor: "#ece8df" },
      shapes: lims.map((d) => ({ type: "line", x0: 2 * d.limit_t, x1: 2 * d.limit_t, y0: 0, y1: 1, yref: "paper", line: { color: DS.meta.pt_colors[d.pt] || "#333", width: 1.5, dash: "dash" } })),
      annotations: lims.map((d, i) => ({ x: 2 * d.limit_t, y: 1 - 0.085 * i, yref: "paper", xanchor: "right", yanchor: "top", xshift: -5, showarrow: false, text: `Legal payload, ${d.label}`, font: { size: 11, color: DS.meta.pt_colors[d.pt] || "#333" } })),
      margin: { l: 60, r: 20, t: 40, b: 56 },
    }));
    const srcTxt = S.density !== "mix" ? densText() : { wim: `Measured gross weights of single-trailer trucks in 15 states in 2019 (FHWA Travel Monitoring and Analysis System; U.S. DOE Fact of the Week 1293), less ${fmt(L.tare, 0)} lb for the empty truck and trailer; trucks below ${fmt(L.cut, 0)} lb are taken as empty and those above 78,000 lb as ${two ? `carrying ${fmt(FULL_LB - L.tare, 0)} lb (80,000 lb less the empty weight)` : "loaded to the legal weight"}. The data cover every trailer type, not dry vans alone`,
      dens: "Shares of the trips by freight density set in the panel; each trip fills the trailer or reaches the legal weight", own: `The user's load data (${fmt(L.n, 0)} trips)` }[loadSrc(L, c8)];
    $("loadCap").textContent = `${srcTxt[0].toUpperCase()}${srcTxt.slice(1)}. Dashed lines: legal payload. ${two ? "A shipment above the legal payload of a truck is divided into equal parts and carried in as many trips as it needs." : "Freight above the legal payload of a truck travels with other freight."}` +
      (L.cons > 0 ? ` Consolidation makes each outbound load ${fmt(L.cons, 0)}% heavier${two ? "" : ", up to the legal payload"}; return loads keep the study's load factors.` : "");
    const keep = OPSV;
    let full;
    try { full = withView({ density: "weight" }, () => { OPSV = opsReady() ? window.TruckOps.viewOnce(opsSpec()) : null; return T.costBars(DS, rowsNow(), p, { groupKey: "pt", range: S.range }); }); } finally { OPSV = keep; }
    const F = new Map(full.map((b) => [b.pt, b]));
    for (const d of drv) if (F.has(d.pt)) d.cost_full_trucks = F.get(d.pt).total;
    const ord = drv.filter((d) => d.cost != null).sort((a, b) => a.cost - b.cost);
    $("loadTable").innerHTML = `<thead><tr><th>Powertrain<span class="th-sub">Design range</span></th><th class="n">Average load<span class="th-sub">lb, with pallets</span></th><th class="n">Legal payload<span class="th-sub">lb, with pallets</span></th><th class="n">${two ? "Shipments that need another trip" : "Trips at the legal weight"}</th>` +
      `<th class="n">Cost, these loads<span class="th-sub">${M_COST()}</span></th><th class="n">Cost, full by weight<span class="th-sub">${M_COST()}</span></th><th class="n">Difference</th></tr></thead><tbody>` +
      ord.map((d) => { const M = activeMetric(), f = d.cost_full_trucks; return `<tr><td>${ptBadge(d.pt, DS.meta.pt_colors[d.pt])}${d.label}<span class="cell-sub" style="padding-left:26px">${d.range} mi</span></td><td class="n">${fmt(d.load_lb, 0)}</td><td class="n">${fmt(2000 * d.limit_t, 0)}</td><td class="n">${fmt(100 * (two ? d.over : d.trips_at_limit), 0)}%</td><td class="n">${fmt(d.cost, M.dCost)}</td><td class="n">${f == null ? "–" : `${fmt(f, M.dCost)}<span class="cell-sub">${F.get(d.pt).range} mi</span>`}</td><td class="n">${f == null ? "–" : sgn(100 * (d.cost - f) / f, 1) + "%"}</td></tr>`; }).join("") + "</tbody>";
    annotateAcronyms($("loadPanel"));
  }
  const M_COST = () => activeMetric().cost;

  /* ---------------- side-by-side scenario comparison tab ---------------- */
  const CMP_COLORS = ["#0d5566", "#d97706", "#7c3aed", "#2a9d8f"];
  // which settings a compared scenario uses (the list follows stateForKey)
  const cmpNote = () => ` All scenarios use the GHG boundary (${SCOPE_NAME[S.ghgScope].toLowerCase()}), vehicle recycling credit (${S.vcRecycle === "eol" ? "included" : "none"}), dollar year (${dollarYear()}), carbon price, and TCO equation of the current settings.` + (S.cmpList.some((k) => DS.meta.scenarios.some((x) => x.id === k)) ? " A study scenario brings its truck and operation (vehicle, duty cycle, driving mode, and model year). Freight density, loads, load consolidation, the rules for freight above the payload and for the battery, technology outlook, and price case are those of the current settings. All other inputs of a study scenario keep the study values, including individually entered energy prices, wages, fuel pathway, and design range." : "") +
    (S.cmpList.some((k) => k.startsWith("saved:")) ? " A saved scenario keeps its own saved inputs; amounts entered in it are converted to this dollar year." : "");
  const cmpHow = () => { // pathway and range of the current scenario; study scenarios keep the study's
    const own = S.cmpList.some((k) => k === "__current__" || k.startsWith("tour:")), std = S.cmpList.some((k) => DS.meta.scenarios.some((x) => x.id === k)), cur = std ? " in the current scenario" : "";
    return `each powertrain ${!own || S.pwMode === "study" ? "on the median pathway of its fuel" : pwPoolText() + cur}, ${{ np: "No Program technology outlook", ps: "Program Success technology outlook" }[S.success] || "technology outlooks pooled"}, ${!own || S.range === "best" ? "at its least-cost design range" : `at the design range of ${S.range} mi${cur}`}`;
  };
  // the units and the scope of a comparison: every compared scenario takes them from the current settings
  function sameScope(st) {
    for (const k of ["ghgScope", "vcRecycle", "tau", "carbonBasis", "showCarbon", "tcoMode", "tatcoLabMode", "vmtPreset", "fixedVmt", "stdPayMode", "payPreset", "stdPayTons"]) st[k] = S[k];
    st.idx = JSON.parse(JSON.stringify(S.idx)); // entered amounts are in the study's dollars, like the study's own: the index converts both
    return st;
  }
  function stateForKey(key) {
    if (key === "__current__") return { label: S.name ? `${S.name} (current)` : `Current (${S.preset === "custom" ? "Custom" : S.preset})`, st: JSON.parse(JSON.stringify(S)) };
    if (key.startsWith("tour:")) { const x = TOUR_CALC ? tourVer(key.slice(5)) : null; if (x) sameScope(x.st); return x; } // a version made in the guided tour
    if (key.startsWith("saved:")) {
      const nm = key.slice(6), item = loadSaved().find((x) => x.name === nm);
      if (item) {
        const st = Object.assign(JSON.parse(JSON.stringify(DEFAULT)), base, cleanState(item.state).st);
        return { label: `${item.name} (saved)`, st: sameScope(st) };
      }
    }
    const sc = DS.meta.scenarios.find((x) => x.id === key);
    if (sc) {
      const st = Object.assign(JSON.parse(JSON.stringify(DEFAULT)), base);
      st.preset = sc.id;
      st.vehicle = sc.table === "C8" ? (sc.application === "Fuel Tanker" ? "c8tank" : "c8van") : "c7box";
      st.duty = sc.duty_cycle; st.year = sc.year;
      st.op = `${sc.logistics_model}|${sc.cab_type}|${sc.human_role}|${sc.overnight_rest}`;
      // freight, outlook, and price case of the current settings; the units and the scope of the comparison: sameScope
      st.density = S.density; st.rho = S.rho; st.loads = JSON.parse(JSON.stringify(S.loads)); st.cons = S.cons; st.trip2 = S.trip2; st.bat = S.bat; st.success = S.success;
      st.priceCase = S.priceCase;
      return { label: `${sc.id} (${sc.year} ${sc.duty_cycle} ${sc.human_role.split(" ")[0]}, study truck and operation)`, st: sameScope(st) };
    }
    return null;
  }
  function evalScenarioState(st) {
    const savedS = S, savedV = OPSV;
    S = st;
    try {
      syncOps(); // each compared view under its own Operations inputs (study presets: the study values)
      const sc = scen();
      const allR = selRows(DS, sc, { density: st.vehicle === "c8tank" ? "weight" : st.density, success: st.success });
      const rows = rowsNow();
      const p = params(sc, allR); // with the state's own fuel delivery
      const costB = T.costBars(DS, rows, p, { groupKey: "pt", range: st.range, metric: "tonmi", includeCarbon: st.showCarbon });
      const ghgRows = st.density === "weight" && st.vehicle !== "c8tank" ? rowsNow({ density: "full" }) : rows;
      const ghgAll = gBars(ghgRows, p, { range: st.range === "best" ? "all" : st.range, metric: "tonmi" });
      const isWtw = noVc(p.ghgScope), s2Share = elParts(st.year).s2;
      const byPt = {};
      if (staOn()) Object.defineProperty(byPt, "far", { value: rowsNow({ all: true }).map((r) => r.pt).filter((pt) => !rows.some((r) => r.pt === pt)) });
      for (const b of costB) {
        // v109: the pathways of the cost bar: its one pathway (lowest-cost or chosen), else the article's pooled pathways
        const corePw = new Set(T.corePaths(b.pt, rows.filter((r) => r.pt === b.pt)).map((r) => r.pw));
        const gMatch = ghgAll.filter((g) => g.pt === b.pt && (g.pw == null || (b.pwSel ? g.pw === b.pwSel : corePw.has(g.pw)))); // no pathway: the vehicle cycle alone, one bar per powertrain
        const ghgMed = gMatch.length ? T.wmedian(gMatch.map((g) => g.total)) : null;
        // Segments come from the median pathway (or the mean of the two middle ones), so they add up to the median total.
        // (Separate medians of each segment can come from different pathways and need not add up.)
        const ord = [...gMatch].sort((a, b2) => a.total - b2.total), nG = ord.length;
        const pick = !nG ? [] : nG % 2 ? [ord[(nG - 1) / 2]] : [ord[nG / 2 - 1], ord[nG / 2]];
        const avg = (f) => (pick.length ? pick.reduce((a, g) => a + f(g), 0) / pick.length : 0);
        const isVcOnly = p.ghgScope === "vc";
        const gWtt = isVcOnly ? 0 : avg((g) => g.comps.fprod + g.comps.dlv);
        const gTtw = isVcOnly ? 0 : avg((g) => g.comps.ttw);
        const gVc = isWtw ? 0 : avg((g) => g.vc);
        const gS1 = gTtw;
        const gS2 = isVcOnly ? 0 : avg((g) => g.el_wtt || 0) * s2Share;
        const gS3f = gWtt - gS2;
        const gS3v = gVc;
        const rSub = rows.filter((r) => r.pt === b.pt && r.rng === b.range && (!b.pwSel || r.pw === b.pwSel));
        const ws = rSub.map((r) => r.n);
        const tpMed = rSub.length ? T.wmedian(rSub.map((r) => r.tm_yr * T.payloadAdj(r, p).k * T.uOf(p, r) / 1e6), ws) : null;
        const vmtK = rSub.length ? T.wmedian(rSub.map((r) => r.vmt_yr * T.uOf(p, r) / 1e3), ws) : null;
        const payT = rSub.length ? T.wmedian(rSub.map((r) => { const a = T.payloadAdj(r, p); return a.out != null ? a.out : r.p_out; }), ws) : null;
        const detKeys = isWtw ? ["fprod", "dlv", "ttw"] : p.ghgScope === "vc" ? ["vc_glid", "vc_trl", "vc_eng", "vc_bat", "vc_stor", "vc_asm", "vc_rep", "vc_eol"]
          : ["fprod", "dlv", "ttw", "vc_body", "vc_pt", "vc_asm", "vc_rep", "vc_eol"];
        const ghgDet = {};
        for (const k of detKeys) ghgDet[k] = avg((g) => g.comps[k] || 0);
        const gas = { co2: avg((g) => barSpecies(g, st.year).co2_e), ch4: avg((g) => barSpecies(g, st.year).ch4_e), n2o: avg((g) => barSpecies(g, st.year).n2o_e) };
        byPt[b.pt] = {
          cost: b.total, comps: b.comps, cats: T.costByCat(b.comps),
          ghg: ghgMed, ghgParts: { wtt: gWtt, ttw: gTtw, vc: gVc, s1: gS1, s2: gS2, s3f: gS3f, s3v: gS3v },
          ghgDet, gas,
          tp: tpMed, vmtK, payT, range: b.range,
        };
      }
      const dTp = byPt.DICET && byPt.DICET.tp;
      for (const k in byPt) byPt[k].fleet = dTp && byPt[k].tp ? dTp / byPt[k].tp : null;
      return byPt;
    } finally {
      S = savedS; OPSV = savedV;
    }
  }
  function renderCmpSlots() {
    const saved = loadSaved();
    const mainSc = DS.meta.scenarios.filter((s) => scGroup(s) === "main");
    const siSc = DS.meta.scenarios.filter((s) => scGroup(s) === "si");
    const y25Sc = DS.meta.scenarios.filter((s) => scGroup(s) === "y25");
    const optSc = (sc, curVal) => {
      const v = sc.table === "C8" ? (sc.application === "Fuel Tanker" ? "Tanker" : "Dry van") : "Box truck";
      return `<option value="${sc.id}"${curVal === sc.id ? " selected" : ""}>${sc.id} · ${sc.year} · ${v} · ${sc.duty_cycle} · ${sc.human_role}</option>`;
    };
    const optsHtml = (curVal) => {
      let h = `<optgroup label="Active workspace"><option value="__current__"${curVal === "__current__" ? " selected" : ""}>Current scenario (${S.name || (S.preset === "custom" ? "Custom" : S.preset)})</option></optgroup>`;
      if (saved.length) {
        h += `<optgroup label="Your saved scenarios (${saved.length}/30)">` + saved.map((x) => {
          const val = "saved:" + x.name;
          return `<option value="${esc(val)}"${curVal === val ? " selected" : ""}>${esc(x.name)}</option>`;
        }).join("") + `</optgroup>`;
      }
      if (Object.keys(TOUR_KEEP).length) h += `<optgroup label="Guided tour">${Object.keys(TOUR_KEEP).map((k) => `<option value="tour:${k}"${curVal === "tour:" + k ? " selected" : ""}>${esc(tourVer(k).label)}</option>`).join("")}</optgroup>`;
      h += `<optgroup label="Main manuscript (S1–S14)">${mainSc.map((sc) => optSc(sc, curVal)).join("")}</optgroup>`;
      if (siSc.length) h += `<optgroup label="SI Appendix F (2035–2050 &amp; counterfactuals)">${siSc.map((sc) => optSc(sc, curVal)).join("")}</optgroup>`;
      if (y25Sc.length) h += `<optgroup label="${Y25_LABEL}">${y25Sc.map((sc) => optSc(sc, curVal)).join("")}</optgroup>`;
      return h;
    };
    const list = (S.cmpList && S.cmpList.length >= 2) ? S.cmpList.slice(0, 4) : ["__current__", "S7"];
    S.cmpList = list;
    let html = list.map((k, idx) => `<div class="cmp-slot">
      <label><span class="cmp-dot" style="background:${CMP_COLORS[idx % CMP_COLORS.length]}"></span>Scenario ${idx + 1}</label>
      <div class="cmp-slot-row">
        <select data-cmp-idx="${idx}" aria-label="Scenario ${idx + 1}" data-tip="Scenario ${idx + 1}: your current settings, one of the 14 study scenarios, or a custom scenario saved in Step 1.${idx ? " Differences in the table are relative to Scenario 1." : " The reference for the differences in the table."}">${optsHtml(k)}</select>
        ${list.length > 2 ? `<button type="button" class="cmp-rm" data-cmp-rm="${idx}" title="Remove scenario" aria-label="Remove scenario ${idx + 1}">×</button>` : ""}
      </div>
    </div>`).join("");
    if (list.length < 4) {
      html += `<button type="button" class="btn ghost small cmp-add" id="cmpAdd" data-tip="Add another scenario to the comparison (up to 4).">+ Add scenario (${list.length}/4)</button>`;
    }
    $("cmpSlots").innerHTML = html;
  }
  const CMP_BREAKS = {
    cost: [
      ["cat", "CAPEX / OPEX / REPLEX", "Four cost groups: CAPEX (truck purchase net of resale), fixed OPEX (registration), variable OPEX (energy, labor, maintenance, insurance, tolls, permits) and REPLEX (component replacements)."],
      ["detail", "Detailed (9 items)", "All nine cost items of the study: purchase, energy, replacements, labor, insurance, registration, permits, tolls, maintenance and repair (plus the carbon charge when it is switched on)."],
      ["total", "Total only", "One bar per scenario with the total cost; the hover lists the four cost groups."],
    ],
    ghg: [
      ["stage", "Life-cycle stage", "Well-to-tank (fuel production and delivery), tank-to-wheel (tailpipe) and the vehicle cycle."],
      ["detail", "Detailed stages", "Fuel production, fuel delivery and conditioning, tailpipe, and the vehicle cycle split into glider/body/trailer, powertrain/battery/storage, assembly and end of life, and replacements and fluids."],
      ["scope", "Scope 1/2/3", "GHG Protocol scopes: Scope 1 tailpipe, Scope 2 purchased electricity, Scope 3 upstream fuel chain and vehicle cycle."],
      ["gas", "By gas", "CO₂, CH₄ and N₂O, weighted with IPCC AR6 100-year GWPs (CH₄ = 29.8, N₂O = 273)."],
      ["total", "Total only", "One bar per scenario with the net total; the hover lists the life-cycle stages."],
    ],
    tp: [
      ["tp", "Throughput", "Annual freight delivered per truck (million ton-miles per year): annual mileage × average load."],
      ["vmt", "Annual mileage", "Annual miles per truck, after time spent charging, refueling and resting."],
      ["pay", "Payload", "Realized outbound payload per trip (short tons), limited by trailer volume or by the legal weight limit."],
      ["fleet", "Fleet size vs. diesel", "Trucks needed to deliver the freight of one diesel truck (DICET throughput ÷ this truck's throughput). Above 1 means a larger fleet."],
    ],
  };
  // throughput views: data key, unit, axis title, decimals, higher-is-better
  const CMP_TP = { tp: ["tp", "M ton-mi/yr", "Annual throughput (million ton-mi/yr)", 2, true], vmt: ["vmtK", "k mi/yr", "Annual mileage (thousand mi/yr)", 1, true],
    pay: ["payT", "short tons", "Realized outbound payload (short tons)", 1, true], fleet: ["fleet", "trucks per diesel truck", "Trucks needed per diesel truck", 2, false] };
  // solid colours for the vehicle-cycle segments (the GHG tab draws them hatched; here hatching marks the scenario)
  const CMP_VC_COL = { vc_body: "#8d99ae", vc_pt: "#b5a886", vc_asm: "#cdbfa6", vc_rep: "#a8a29e", vc_eol: "#0d9488" };
  function drawCompare() {
    renderCmpSlots();
    const M = activeMetric();
    const metric = S.cmpMetric || "cost";
    const BY = CMP_BREAKS[metric];
    const by = S.cmpBy && BY.some(([v]) => v === S.cmpBy[metric]) ? S.cmpBy[metric] : BY[0][0];
    $("cmpBreak").innerHTML = BY.map(([v, l, tip]) => `<button type="button" role="radio" aria-checked="${v === by}" data-v="${v}" class="${v === by ? "on" : ""}" data-tip="${esc(tip)}">${l}</button>`).join("");
    const TPX = metric === "tp" ? CMP_TP[by] : null;
    const vKey = TPX ? TPX[0] : metric;
    const stacked = metric !== "tp" && by !== "total";
    const isWtw = noVc(S.ghgScope);
    const scopeTag = { wtw: "WTW", wtt: "WTT", ttw: "TTW", vc: "Vehicle-cycle" }[S.ghgScope] || "C2G", PART_ONLY = ["wtt", "ttw", "vc"].includes(S.ghgScope); // one stage only: no split to name
    const resolved = S.cmpList.map((k) => stateForKey(k)).filter(Boolean);
    const evals = resolved.map((x) => ({ label: x.label, data: evalScenarioState(x.st) }));
    const pts = T.PT_ORDER.filter((pt) => !S.hidePt.includes(pt) && evals.some((e) => e.data[pt] && e.data[pt][vKey] != null));
    if (!pts.length) {
      empty("cmpChart", "No overlapping simulated powertrains found for these scenarios.");
      $("cmpTable").innerHTML = "";
      return;
    }
    const unit = metric === "cost" ? M.cost : metric === "ghg" ? M.ghg : TPX[1];
    const yAxis = metric === "cost" ? (M.costAxis + (S.showCarbon && S.tau > 0 ? " incl. carbon" : ""))
      : metric === "ghg" ? `${scopeTag} ${M.ghgAxis}` : TPX[2];
    const dec = metric === "cost" ? M.dCost : metric === "ghg" ? M.dGhg : TPX[3];
    const xPt = pts.map((pt) => `${sq(DS.meta.pt_colors[pt])} ${T.PT_LABEL[pt]}`);

    let traces = [];
    let barmode = "group";
    if (stacked) {
      const carbonOn = S.showCarbon && S.tau > 0;
      let parts, get, what;
      if (metric === "cost") {
        parts = by === "detail" ? T.COST_COMPONENTS.map(([k, l], i) => [k, l, COST_COLORS[i]]) : T.COST_CATS.map(([k, l, c]) => [k, l, c]);
        if (carbonOn) parts.push(["carbon", `Carbon ($${S.tau}/t, ${CB_SHORT[S.carbonBasis] || "C2G"})`, "#3b3b3b"]);
        get = by === "detail" ? (d, k) => (d.comps ? d.comps[k] || 0 : 0) : (d, k) => (d.cats ? d.cats[k] || 0 : 0);
        what = by === "detail" ? "the nine cost items" : "CAPEX, fixed OPEX, variable OPEX and REPLEX";
      } else if (by === "scope") {
        parts = [["s1", "Scope 1 (tailpipe)", "#c0392b"], ["s2", "Scope 2 (electricity generation)", "#e67e22"], ["s3f", "Scope 3 (fuel chain)", "#2e6da4"], ...(isWtw ? [] : [["s3v", "Scope 3 (vehicle cycle)", "#9a948a"]])];
        get = (d, k) => (d.ghgParts ? d.ghgParts[k] || 0 : 0); what = "GHG Protocol scope";
      } else if (by === "gas") {
        parts = [["co2", "CO₂ (carbon dioxide)", "#2f455c"], ["ch4", "CH₄ (methane)", "#d97706"], ["n2o", "N₂O (nitrous oxide)", "#9b2226"]];
        get = (d, k) => (d.gas ? d.gas[k] || 0 : 0); what = "gas (CO₂, CH₄, N₂O; AR6 GWP₁₀₀)";
      } else if (by === "detail") {
        const isVc = S.ghgScope === "vc", eol = S.vcRecycle === "eol" && !isWtw;
        const src = isWtw ? T.GHG_COMPONENTS.slice(0, 3) : isVc ? T.VC_COMPONENTS : T.GHG_COMPONENTS;
        parts = src.filter(([k]) => eol || k !== "vc_eol").map(([k, l]) => [k, l, CMP_VC_COL[k] || (GHG_STYLE[k] && GHG_STYLE[k].color) || "#9a948a"]);
        get = (d, k) => (d.ghgDet ? d.ghgDet[k] || 0 : 0); what = "detailed life-cycle stage";
      } else {
        parts = [["wtt", "Well-to-tank (fuel production & delivery)", "#2f455c"], ["ttw", "Tank-to-wheel (tailpipe)", "#6f8fb0"], ...(isWtw ? [] : [["vc", "Vehicle cycle (build & replacements)", "#9a948a"]])];
        get = (d, k) => (d.ghgParts ? d.ghgParts[k] || 0 : 0); what = "life-cycle stage";
      }
      parts = parts.filter(([k]) => evals.some((ev) => pts.some((pt) => ev.data[pt] && Math.abs(get(ev.data[pt], k)) > 1e-12)));
      const patShapes = ["", "/", ".", "x"];
      const totOf = (d) => (metric === "cost" ? d.cost : d.ghg);
      evals.forEach((ev, idx) => {
        const accPos = pts.map(() => 0), accNeg = pts.map(() => 0);
        parts.forEach(([pk, lab, col], pi) => {
          const vals = pts.map((pt) => (ev.data[pt] ? get(ev.data[pt], pk) : 0));
          const bases = vals.map((v, j) => { if (v >= 0) { const b0 = accPos[j]; accPos[j] += v; return b0; } const b0 = accNeg[j]; accNeg[j] += v; return b0; });
          const isTop = pi === parts.length - 1;
          traces.push({
            type: "bar", name: lab, legendgroup: pk, showlegend: idx === 0,
            offsetgroup: `sc_${idx}`, base: bases, x: xPt, y: vals,
            marker: {
              color: col, line: { color: CMP_COLORS[idx % CMP_COLORS.length], width: 1.1 },
              pattern: idx > 0 ? { shape: patShapes[idx % patShapes.length], fillmode: "overlay", fgcolor: "rgba(255,255,255,0.5)", size: 6, solidity: 0.28 } : undefined,
            },
            text: isTop ? pts.map(() => `S${idx + 1}`) : undefined,
            textposition: isTop ? "outside" : "none",
            textfont: { size: 10, color: CMP_COLORS[idx % CMP_COLORS.length], family: "IBM Plex Mono, monospace" },
            customdata: pts.map((pt) => {
              const d = ev.data[pt];
              if (!d) return ["", "–", 0, 0];
              const t = totOf(d);
              return [PT_TIP[pt] || pt, `${d.range} mi`, t, Math.abs(t) > 1e-12 ? 100 * get(d, pk) / t : 0];
            }),
            hovertemplate: `<b>%{x}</b> · <b>Scen. ${idx + 1}: ${esc(ev.label)}</b> (%{customdata[1]})<br>${lab}: %{y:,.${dec + 1}f} ${unit} (%{customdata[3]:.1f}%)<br>${metric === "cost" ? "Total " + M.costShort : "Net " + scopeTag + " GHG"}: %{customdata[2]:,.${dec}f} ${unit}<extra></extra>`,
          });
        });
      });
      $("cmpCap").textContent = `Stacked ${metric === "cost" ? "cost" : scopeTag + " GHG"} breakdown by ${what} for Scenarios ${evals.map((_, i) => "S" + (i + 1)).join(" vs. ")}, one bar per scenario for each powertrain (labels S1–S${evals.length} at the bars; later scenarios are hatched). ${cmpHow().replace(/^e/, "E")}.` +
        cmpNote();
    } else {
      traces = evals.map((ev, idx) => ({
        type: "bar", name: `S${idx + 1}: ${ev.label}`, x: xPt,
        y: pts.map((pt) => (ev.data[pt] ? ev.data[pt][vKey] : null)),
        marker: { color: CMP_COLORS[idx % CMP_COLORS.length], line: { color: "#fff", width: 0.7 } },
        customdata: pts.map((pt) => {
          const d = ev.data[pt];
          if (!d) return ["", "–", ""];
          const extra = metric === "cost"
            ? `<br>CAPEX ${fmt(d.cats.capex, dec + 1)} · Fixed OPEX ${fmt(d.cats.opex_fix, dec + 1)} · Var OPEX ${fmt(d.cats.opex_var, dec + 1)} · REPLEX ${fmt(d.cats.replex, dec + 1)}`
            : metric === "ghg"
              ? PART_ONLY ? "" : `<br>WTT ${fmt(d.ghgParts.wtt, dec)} · TTW ${fmt(d.ghgParts.ttw, dec)}` + (isWtw ? "" : ` · Vehicle cycle ${fmt(d.ghgParts.vc, dec)}`)
              : `<br>Throughput: ${fmt(d.tp, 2)} M ton-mi/yr · Annual VMT: ${fmt(d.vmtK, 1)}k mi/yr · Outbound payload: ${fmt(d.payT, 1)} t` + (d.fleet ? ` · ${fmt(d.fleet, 2)} trucks per diesel truck` : "");
          return [PT_TIP[pt] || pt, d.range + " mi", extra];
        }),
        hovertemplate: `<b>%{x}</b><br>${esc(ev.label)} (%{customdata[1]})<br><i>%{customdata[0]}</i><br>${metric === "cost" ? M.costShort : metric === "ghg" ? `${scopeTag} GHG` : TPX[2].replace(/ \(.*$/, "")}: %{y:,.${dec}f} ${unit}%{customdata[2]}<extra></extra>`,
      }));
      $("cmpCap").textContent = `Side-by-side comparison per powertrain across the selected scenarios (${cmpHow()}).${cmpNote()} Save custom scenarios in Step 1 (up to 30 in this browser) to include them in the dropdowns above.`;
    }
    plot("cmpChart", traces, baseLayout({
      barmode,
      yaxis: { title: { text: yAxis }, gridcolor: "#ece8df", zeroline: metric === "ghg", zerolinecolor: "#9aa3ad" },
      xaxis: { title: { text: "Powertrain", standoff: 14 }, tickfont: { size: 11.5 } },
      margin: { l: 82, r: 42, t: 74, b: 92 },
    }));

    // Build clean, properly aligned comparison & delta table vs Scenario 1
    const baseEv = evals[0];
    const rowsCsv = [];
    const ths = [
      `<th>Powertrain</th>`,
      ...evals.map((ev, i) => `<th class="n"><span class="cmp-hd"><i style="background:${CMP_COLORS[i % CMP_COLORS.length]}"></i>S${i + 1}: ${esc(ev.label)}</span><span class="th-sub">${unit}</span></th>`),
      ...evals.slice(1).map((ev, i) => `<th class="n">Δ S${i + 2} vs. S1<span class="th-sub">${unit} (%)</span></th>`),
    ].join("");
    const trs = pts.map((pt) => {
      const v0 = baseEv.data[pt] ? baseEv.data[pt][vKey] : null;
      const csvObj = { powertrain: T.PT_LABEL[pt], unit };
      const tds = evals.map((ev, i) => {
        const d = ev.data[pt];
        const v = d ? d[vKey] : null;
        csvObj[`scen${i + 1}_${ev.label}`] = v != null ? +v.toFixed(dec + 1) : "";
        if (v == null) return ev.data.far && ev.data.far.includes(pt) ? `<td class="n">–<span class="cell-sub">infeasible at this station spacing</span></td>` : `<td class="n">–</td>`;
        let sub = `${d.range} mi`;
        if (metric === "cost" && d.cats && d.cost > 0) {
          const op = d.cats.opex_fix + d.cats.opex_var;
          sub = `${d.range} mi · CAP ${fmt(100 * d.cats.capex / d.cost, 0)}% / OP ${fmt(100 * op / d.cost, 0)}%`;
        } else if (metric === "ghg" && d.ghgParts) {
          sub = PART_ONLY ? `${d.range} mi` : isWtw ? `WTT ${fmt(d.ghgParts.wtt, 0)} · TTW ${fmt(d.ghgParts.ttw, 0)}`
            : `WTW ${fmt(d.ghgParts.wtt + d.ghgParts.ttw, 0)} · VC ${fmt(d.ghgParts.vc, 0)}`;
        } else if (metric === "tp" && d.vmtK != null) {
          sub = `${fmt(d.vmtK, 0)}k mi · ${fmt(d.payT, 1)} t`;
        }
        return `<td class="n">${fmt(v, dec)}<span class="cell-sub">${sub}</span></td>`;
      });
      const dtas = evals.slice(1).map((ev, i) => {
        const v = ev.data[pt] ? ev.data[pt][vKey] : null;
        if (v == null || v0 == null || Math.abs(v0) < 1e-9) return `<td class="n">–</td>`;
        const d = v - v0, pct = 100 * d / Math.abs(v0);
        csvObj[`delta_scen${i + 2}_vs_1_pct`] = +pct.toFixed(2);
        const good = TPX ? (TPX[4] ? d > 0 : d < 0) : d < 0;
        const cls = Math.abs(pct) < 0.05 ? "" : (good ? "delta-neg" : "delta-pos");
        const sign = d > 0 ? "+" : d < 0 ? "−" : "";
        return `<td class="n ${cls}"><span class="delta-pill">${sign}${fmt(Math.abs(d), dec)} (${d >= 0 ? "+" : "−"}${fmt(Math.abs(pct), 1)}%)</span></td>`;
      });
      rowsCsv.push(csvObj);
      return `<tr><td>${ptBadge(pt, DS.meta.pt_colors[pt])}${T.PT_LABEL[pt]}</td>${tds.join("")}${dtas.join("")}</tr>`;
    }).join("");
    LAST.compare = rowsCsv;
    $("cmpTable").innerHTML = `<thead><tr>${ths}</tr></thead><tbody>${trs}</tbody>`;
  }


  /* ---------------- vehicle design tab ---------------- */
  let VEH = null; // data/vehicles.json: MSRP parts, sizing and materials per truck design
  const MSRP_PARTS = [
    ["glider", "Glider (cab, chassis, body)", "#9a948a"], ["trailer", "Trailer", "#cfc6b4"],
    ["engine_fc", "Engine or fuel cell", "#1f77b4"], ["fuel_storage", "Fuel or hydrogen storage", "#17becf"],
    ["motor_pe", "Motor and power electronics", "#9467bd"], ["battery", "Battery", "#8c564b"],
    ["plug", "Charging inlet", "#e377c2"], ["markup", "Powertrain markup", "#c7c7c7"],
    ["av_kit", "Autonomy kit", "#ff7f0e"], ["tax", "Excise and sales tax", "#f1e3bf"],
  ];
  const VC_PARTS = [
    ["v_glider", "Glider", "#9a948a"], ["v_trailer", "Trailer", "#cfc6b4"],
    ["v_powertrain", "Powertrain (engine or fuel cell, motor, transmission)", "#1f77b4"], ["v_battery", "Battery", "#8c564b"],
    ["v_fuel_storage", "Fuel or hydrogen storage", "#17becf"], ["v_assembly", "Assembly, disposal and recycling", "#bcbd22"],
    ["v_replacements", "Replacements and fluids (10 years)", "#d62728"],
  ];
  const MAT_COLORS = ["#5b6b7f", "#a3b4c8", "#7f5539", "#c08552", "#2a9d8f", "#e9c46a", "#264653", "#e76f51", "#8d99ae",
    "#6a4c93", "#43aa8b", "#f94144", "#90be6d", "#577590", "#f8961e", "#b5838d", "#adb5bd"];
  // data/vehicles.json has one line of numbers per truck design, in the order of the designs of data/ops.json (VEH.meta.fields: names)
  const _cards = new Map(), _mixed = new Map(), _costed = new WeakMap();
  function card(i) {
    let d = _cards.get(i);
    if (d || !VEH || !(i >= 0) || !VEH.designs[i]) return d;
    const v = VEH.designs[i], F = VEH.meta.fields; let k = 0;
    const take = (names) => Object.fromEntries(names.map((q) => [q, v[k++]]));
    d = { size: take(F.size), mass: take(F.mass), msrp: take(F.msrp), mat: take(F.mat), av: { Driverless: KIT, "Driver(last-mile)": 0 } };
    d.res = Object.fromEntries(F.res.map((q) => [q, [v[k++], v[k++]]])); // build; glider replacement and fluids per mile
    d.bc = v.slice(k, k + 5); d.gr = v[k + 5]; // recycling credit fractions of the parts; glider replacement, g CO2e per mile
    _cards.set(i, d);
    return d;
  }
  // vehicle data (price parts, sizing, materials) of any record, or of the user's own truck (the copied truck, with its price
  // parts scaled to the price entered)
  const designOfSrc = (src) => designRaw({ _src: src });
  function designFor(r) { // at the user's truck costs
    const d = designRaw(r), c = truckCost(), src = (r._o || r)._src, own = src && src.mine;
    if (!d || !VEH) return d;
    const k = JSON.stringify(c) + r.cab + (own ? "|" + own.id : ""), pt = T.basePt(r);
    let m = _costed.get(d);
    if (!m) _costed.set(d, (m = new Map()));
    if (m.size > 40) m.clear();
    if (!m.has(k)) {
      const px = own && own.price ? own.priceX || 1 : 1, kit = c && c.kit != null && !(own && own.price) ? c.kit : KIT * px;
      m.set(k, Object.assign({}, d, { msrp: c && !(own && own.price) ? costParts(d, pt, c) : d.msrp, av: { Driverless: kit, "Driver(last-mile)": r.cab === "cabless" ? kit : 0 } }));
    }
    return m.get(k);
  }
  function designRaw(r) {
    if (!VEH || !opsReady()) return undefined;
    const q = r._o || r, src = q._src || { a: q }, i = window.TruckOps.designIx(src.a, src.d), M = src.mine;
    if (!M) return card(i);
    const k = i + "|" + M.id;
    if (_mixed.has(k)) return _mixed.get(k);
    const c = card(i), d = c && JSON.parse(JSON.stringify(c));
    if (d) {
      if (M.priceX) { for (const x in d.msrp) d.msrp[x] *= M.priceX; for (const x in d.av) d.av[x] *= M.priceX; }
      if (M.storeX) for (const x of ["battery_kwh", "fuel_kwh", "fuel_kg"]) if (d.size[x] && (src.a.pt === "BET") === (x === "battery_kwh")) d.size[x] *= M.storeX;
      if (M.cX && d.size.battery_kwh) d.size.battery_kwh *= M.cX;
      if (M.payloadT && d.size.payload_lb) d.size.payload_lb = M.payloadT * 2000;
      if (M.energyX && d.mass && d.mass.eff_kwh_mi) d.mass.eff_kwh_mi *= M.energyX;
    }
    if (_mixed.size > 4000) _mixed.clear();
    _mixed.set(k, d);
    return d;
  }
  // replaced battery, engine and stack of a record, kg CO2e per mile (js/ops.js), kept per record
  const _repKg = new WeakMap();
  function repKg(r) {
    let x = _repKg.get(r);
    if (x === undefined) _repKg.set(r, (x = opsReady() ? window.TruckOps.replaced(r, r._o || r._viewed ? opsSpec() : null) : null));
    return x && x.kg;
  }
  // replacements and resale value at a common annual mileage (steps 1 and 2 of the metric bridge), kept per record
  const _atMi = new WeakMap();
  T.hooks.atMiles = (r, v) => {
    if (!opsReady()) return null;
    let m = _atMi.get(r); if (!m) _atMi.set(r, (m = new Map()));
    if (!m.has(v)) m.set(v, window.TruckOps.atMiles(r, v, r._o || r._viewed ? opsSpec() : null));
    return m.get(v);
  };
  const rxOf = (y) => VEH.meta.rx[Math.max(2025, Math.min(2050, y))];
  // end-of-life recycling credit of each part, as a fraction of its emissions; replacements: mean over the replaced parts
  // (their fluids earn no credit)
  T.hooks.eol = (r) => {
    const d = designRaw(r), k = d && repKg(r);
    if (!k) return null;
    const f = rxOf(r.y).rc, tot = k.fluid + 1e3 * (k.b + k.e + k.f);
    return [...d.bc, tot > 0 ? (d.gr * f[3] + 1e3 * (k.b * f[2] + k.e * f[0] + k.f * f[1])) / tot : 0];
  };
  const fmtNum = (x, d) => (x == null || !Number.isFinite(x) || x === 0 ? "–" : fmt(x, d));

  function vehicleBars(rows, p) {
    const bars = T.costBars(DS, rows, p, { groupKey: "pt", range: S.range });
    const E = DS.meta.econ, ev = (i) => (S.econ[ECON[i].k] != null ? toModel(ECON[i], S.econ[ECON[i].k]) : null);
    const tax = (S.vehicle === "c7box" ? 0 : ev(1) ?? E.tax_excise) + (ev(2) ?? E.tax_sales); // box trucks: no federal excise tax
    const mk = ev(3) ?? VEH.meta.markup, ix = indexRatio(), yrs = DS.meta.ownership_years || 10;
    const pre = (M) => M.engine_fc + M.fuel_storage + M.motor_pe + M.battery + M.plug;
    return bars.map((b) => {
      const sel = rows.filter((r) => r.pt === b.pt && r.rng === b.range && (!b.pwSel || r.pw === b.pwSel)).map((r) => ({ r, d: designFor(r) })).filter((x) => x.d); // the truck of the cost bar: pathways can have different batteries
      if (!sel.length) return null;
      const ws = sel.map((x) => x.r.n), med = (f) => T.wmedian(sel.map(f), ws);
      const msrp = {};
      for (const [k] of MSRP_PARTS) {
        if (k === "tax") continue;
        msrp[k] = ix * med((x) => (k === "av_kit" ? x.d.av[x.r.role] || 0 : k === "markup" ? pre(x.d.msrp) * (mk - 1) : x.d.msrp[k] || 0));
      }
      msrp.tax = tax * Object.values(msrp).reduce((a, c) => a + c, 0);
      const size = {};
      for (const k of Object.keys(sel[0].d.size)) size[k] = med((x) => x.d.size[k] || 0);
      const vc = {};
      for (const [k] of VC_PARTS) vc[k] = med((x) => (x.r[k] || 0) * x.r.tm_yr * yrs / 1e6);
      const mat = {};
      for (const g of VEH.meta.groups) mat[g] = med((x) => x.d.mat[g] || 0);
      return { pt: b.pt, range: b.range, pwSel: b.pwSel, label: `${T.PT_LABEL[b.pt]}<br><span style="color:#5f6974">${b.range} mi</span>`, msrp, size, vc, mat,
        total: Object.values(msrp).reduce((a, c) => a + c, 0) };
    }).filter(Boolean);
  }

  let LAST_VEH_ROWS = [], LAST_VEH_P = null, LAST_VEH_BEST = {}, LAST_VEH_PW = {};
  function renderPowertrainFlow() {
    const svgWrap = $("ptFlowSvg"), strip = $("ptFlowStrip"), ptSel = $("flowPt"), rngSel = $("flowRng");
    if (!svgWrap || !VEH || !LAST_VEH_ROWS.length) {
      if (svgWrap) svgWrap.innerHTML = `<div class="empty">No simulated designs available for this scenario.</div>`;
      if (strip) strip.innerHTML = "";
      return;
    }
    const pts = T.PT_ORDER.filter((pt) => LAST_VEH_ROWS.some((r) => r.pt === pt && designFor(r)));
    if (!pts.length) return;
    if (!S.flowPt || !pts.includes(S.flowPt)) S.flowPt = pts.includes("BET") ? "BET" : pts[0];
    fillSelect(ptSel, pts.map((pt) => [pt, `${T.PT_LABEL[pt]} — ${T.PT_NAME[pt]}`]), S.flowPt);
    const pt = S.flowPt;
    const pw1 = LAST_VEH_PW[pt], ptRows = LAST_VEH_ROWS.filter((r) => r.pt === pt && (!pw1 || r.pw === pw1) && designFor(r));
    const rngs = uniq(ptRows.map((r) => r.rng)).sort((a, b) => a - b);
    const optRng = LAST_VEH_BEST[pt] || rngs[0];
    if (!S.flowRng || !rngs.includes(Number(S.flowRng))) S.flowRng = optRng;
    fillSelect(rngSel, rngs.map((rg) => [rg, `${rg} mi${rg === optRng ? " (lowest TA-TCO)" : ""}`]), S.flowRng);
    const rng = Number(S.flowRng);

    const sel = ptRows.filter((r) => r.rng === rng).map((r) => ({ r, d: designFor(r) })).filter((x) => x.d);
    if (!sel.length) return;
    const ws = sel.map((x) => x.r.n), med = (fn) => T.wmedian(sel.map(fn), ws);
    const E = DS.meta.econ, ev = (i) => (S.econ[ECON[i].k] != null ? toModel(ECON[i], S.econ[ECON[i].k]) : null);
    const tax = (S.vehicle === "c7box" ? 0 : ev(1) ?? E.tax_excise) + (ev(2) ?? E.tax_sales); // box trucks: no federal excise tax
    const mk = ev(3) ?? VEH.meta.markup, ix = indexRatio();
    const pre = (M) => M.engine_fc + M.fuel_storage + M.motor_pe + M.battery + M.plug;
    const msrp = {};
    for (const [k] of MSRP_PARTS) {
      if (k === "tax") continue;
      msrp[k] = ix * med((x) => (k === "av_kit" ? x.d.av[x.r.role] || 0 : k === "markup" ? pre(x.d.msrp) * (mk - 1) : x.d.msrp[k] || 0));
    }
    msrp.tax = tax * Object.values(msrp).reduce((a, c) => a + c, 0);
    const totMsrp = Object.values(msrp).reduce((a, c) => a + c, 0);

    const sz = {};
    for (const k of Object.keys(sel[0].d.size)) sz[k] = med((x) => x.d.size[k] || 0);
    const ms = {};
    const m0 = sel[0].d.mass || {};
    for (const k of Object.keys(m0)) ms[k] = med((x) => (x.d.mass && x.d.mass[k]) || 0);
    const KG2LB = 2.20462;
    const fmtK = (v) => (v >= 1000 ? `$${fmt(v / 1000, 1)}k` : `$${fmt(v, 0)}`);
    const fmtLb = (kg) => (kg > 0 ? `${fmt(kg * KG2LB, 0)} lb` : "–");

    // Helper to draw clean SVG engineering block
    const box = (x, y, w, h, fill, stroke, tag, title, l1, l2, l3) => `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        <text x="${x + 11}" y="${y + 17}" font-size="10" font-weight="600" fill="${stroke}" letter-spacing="0.04em">${tag.toUpperCase()}</text>
        <text x="${x + 11}" y="${y + 34}" font-size="13" font-weight="600" fill="#1b2129">${title}</text>
        <text x="${x + 11}" y="${y + 52}" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="600" fill="#0d5566">${l1}</text>
        ${l2 ? `<text x="${x + 11}" y="${y + 68}" font-family="IBM Plex Mono, monospace" font-size="11" fill="#4b5563">${l2}</text>` : ""}
        ${l3 ? `<text x="${x + 11}" y="${y + 83}" font-family="IBM Plex Mono, monospace" font-size="11" fill="#4b5563">${l3}</text>` : ""}
      </g>`;
    const arr = (d, col, dash, bi) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.2"${dash ? ` stroke-dasharray="${dash}"` : ""} marker-end="url(#ah-${col.slice(1)})"${bi ? ` marker-start="url(#ahs-${col.slice(1)})"` : ""}/>`;
    const arrowLbl = (x, y, txt, col) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="10.5" font-weight="500" fill="${col || "#4b5563"}">${txt}</text>`;

    const fuelNames = {
      DICET: "Diesel Fuel Tank", HET: "Diesel Fuel Tank", PHET: "Diesel Fuel Tank",
      "CNG-ICET": "250-bar Type IV CNG Tanks", "CNG-HET": "250-bar Type IV CNG Tanks", MICET: "Methanol Fuel Tank", AICET: "Pressurized NH₃ Tank",
      "HFCET-350bar": "350-bar H₂ Type IV Tanks", "HFCET-700bar": "700-bar H₂ Type IV Tanks", "HFCET-cc": "Cryo-Compressed H₂ Tanks",
      "MeOH-HET": "Methanol Fuel Tank", "MeOH-PHET": "Methanol Fuel Tank", "NH3-HET": "Pressurized NH₃ Tank", "NH3-PHET": "Pressurized NH₃ Tank",
      "CNG-PHET": "250-bar Type IV CNG Tanks",
      "PHFCET-350bar": "350-bar H₂ Type IV Tanks", "PHFCET-700bar": "700-bar H₂ Type IV Tanks", "PHFCET-cc": "Cryo-Compressed H₂ Tanks",
    };
    const engNames = {
      DICET: "Diesel ICE Engine", HET: "Diesel ICE Engine", PHET: "Diesel ICE Engine",
      "CNG-ICET": "Spark-Ignition CNG Engine", "CNG-HET": "Spark-Ignition CNG Engine", MICET: "Methanol SI ICE Engine", AICET: "Ammonia SI ICE Engine",
      "HFCET-350bar": "PEM Fuel Cell Stack", "HFCET-700bar": "PEM Fuel Cell Stack", "HFCET-cc": "PEM Fuel Cell Stack",
      "MeOH-HET": "Methanol SI ICE Engine", "MeOH-PHET": "Methanol SI ICE Engine", "NH3-HET": "Ammonia SI ICE Engine", "NH3-PHET": "Ammonia SI ICE Engine",
      "CNG-PHET": "Spark-Ignition CNG Engine",
      "PHFCET-350bar": "PEM Fuel Cell Stack", "PHFCET-700bar": "PEM Fuel Cell Stack", "PHFCET-cc": "PEM Fuel Cell Stack",
    };
    const tankSub = sz.fuel_kg > 0
      ? (ms.fuel_vol_l > 0 && ["DICET", "HET", "PHET", "MICET", "MeOH-HET", "MeOH-PHET"].includes(pt)
        ? `${fmt(sz.fuel_kwh, 0)} kWh · ${fmt(ms.fuel_vol_l / 3.78541, 0)} gal`
        : `${fmt(sz.fuel_kwh, 0)} kWh · ${fmt(sz.fuel_kg, 0)} kg`)
      : `${fmt(sz.fuel_kwh, 0)} kWh`;
    const plugIn = T.archPt(BP(pt)) === "PHET", effTxt = ms.eff_kwh_mi > 0 ? `${fmt(ms.eff_kwh_mi, 2)} kWh/mi` : "Simulated";
    const cabStr = CAB_LABEL[sel[0].r.cab] || sel[0].r.cab;
    const roleStr = sel[0].r.role;
    const isH2 = T.fuelPt(BP(pt)).startsWith("HFCET");   // v114: the plug-in fuel-cell trucks draw the fuel-cell parts
    const isBet = BP(pt) === "BET";
    const isHyb = ["HET", "PHET", "CNG-HET"].includes(T.archPt(BP(pt)));
    const isIce = !isH2 && !isBet && !isHyb;

    let nodes = "", edges = "", svgH = 292;
    if (isBet) {
      svgH = 258;
      nodes += box(16, 26, 158, 92, "#fdf2f8", "#be185d", "Charging", "Grid / MCS Inlet", fmtK(msrp.plug || 0), "Depot & corridor", "DC fast charging");
      nodes += box(220, 26, 212, 92, "#fef3c7", "#b45309", "Energy Storage", "LFP Traction Battery", `${fmt(sz.battery_kwh, 0)} kWh pack`, `Mass: ${fmtLb(ms.battery_kg)}`, `Cost: ${fmtK(msrp.battery)}`);
      nodes += box(480, 26, 214, 92, "#f3e8ff", "#7e22ce", "Traction Drive", "Inverter & E-Motor", `${fmt(sz.motor_kw, 0)} kW peak`, `Driveline: ${fmtLb(ms.pt_core_kg)}`, `Cost: ${fmtK(msrp.motor_pe)}`);
      nodes += box(740, 26, 144, 92, "#ecfeff", "#0e7490", "Propulsion", "Drive Axles", effTxt, `Range: ${rng} mi`, "Regen braking");
      edges += arr("M174 72 L218 72", "#be185d");
      edges += arrowLbl(196, 64, "DC kW", "#be185d");
      edges += arr("M432 64 L478 64", "#0d5566");
      edges += arrowLbl(455, 56, "HV DC", "#0d5566");
      edges += arr("M478 86 L432 86", "#15803d", "5 3");
      edges += arrowLbl(455, 102, "Regen", "#15803d");
      edges += arr("M694 72 L738 72", "#0e7490");
      edges += arrowLbl(716, 64, "Torque", "#0e7490");
    } else if (isIce) {
      svgH = 258;
      nodes += box(16, 26, 224, 92, "#ecfeff", "#0e7490", "Energy Storage", fuelNames[pt], tankSub, `Sys mass: ${fmtLb(ms.fuel_storage_kg)}`, `Cost: ${fmtK(msrp.fuel_storage)}`);
      nodes += box(288, 26, 224, 92, "#eff6ff", "#1d4ed8", "Converter", engNames[pt], `${fmt(sz.engine_fc_kw, 0)} kW peak`, `PT mass: ${fmtLb(ms.pt_core_kg)}`, `Cost: ${fmtK(msrp.engine_fc)}`);
      nodes += box(560, 26, 152, 92, "#f1f5f9", "#475569", "Transmission", "AMT & Driveline", "Multi-speed", "Mechanical drive", "No HV battery");
      nodes += box(748, 26, 136, 92, "#f0fdf4", "#15803d", "Propulsion", "Drive Axles", effTxt, `Range: ${rng} mi`, "Tank-to-wheel");
      edges += arr("M240 72 L286 72", "#0e7490");
      edges += arrowLbl(263, 64, "Fuel", "#0e7490");
      edges += arr("M512 72 L558 72", "#1d4ed8");
      edges += arrowLbl(535, 64, "Shaft", "#1d4ed8");
      edges += arr("M712 72 L746 72", "#475569");
    } else if (isH2) {
      svgH = 330;
      nodes += box(16, 16, 220, 92, "#ecfeff", "#0e7490", "H₂ Storage", fuelNames[pt], tankSub, `Sys mass: ${fmtLb(ms.fuel_storage_kg)}`, `Cost: ${fmtK(msrp.fuel_storage)}`);
      nodes += box(280, 16, 212, 92, "#eff6ff", "#1d4ed8", "Electrochemical", engNames[pt], `${fmt(sz.engine_fc_kw, 0)} kW stack`, `PT core: ${fmtLb(ms.pt_core_kg)}`, `Cost: ${fmtK(msrp.engine_fc)}`);
      nodes += box(280, 122, 212, 92, "#fef3c7", "#b45309", "Battery", "LFP Battery", `${fmt(sz.battery_kwh, 0)} kWh pack`, `Mass: ${fmtLb(ms.battery_kg)}`, `Cost: ${fmtK(msrp.battery)}`);
      nodes += box(540, 66, 184, 94, "#f3e8ff", "#7e22ce", "Traction Drive", "DC/DC, Inv. & Motor", `${fmt(sz.motor_kw, 0)} kW peak`, "Electric driveline", `Cost: ${fmtK(msrp.motor_pe)}`);
      nodes += box(758, 66, 126, 94, "#f0fdf4", "#15803d", "Propulsion", "Drive Axles", effTxt, `Range: ${rng} mi`, "Zero tailpipe");
      edges += arr("M236 62 L278 62", "#0e7490");
      edges += arrowLbl(257, 54, "H₂", "#0e7490");
      edges += arr("M492 62 L516 62 L516 100 L538 100", "#1d4ed8");
      edges += arr("M492 158 L516 158 L516 126 L538 126", "#b45309");
      edges += arr("M538 142 L522 142 L522 178 L494 178", "#15803d", "5 3");
      edges += arrowLbl(516, 196, "Regen", "#15803d");
      edges += arr("M724 113 L756 113", "#7e22ce");
    } else {
      // HET, CNG-HET, or PHET
      svgH = 330;
      const isCngH = T.fuelPt(pt) === "CNG-ICET" || pt === "CNG-HET", fIce = T.fuelPt(pt), isPlug = T.archPt(pt) === "PHET";
      nodes += box(16, 16, 212, 92, "#ecfeff", "#0e7490", isCngH ? "CNG Storage" : "Fuel Storage", fuelNames[pt], tankSub, `Sys mass: ${fmtLb(ms.fuel_storage_kg)}`, `Cost: ${fmtK(msrp.fuel_storage)}`);
      nodes += box(274, 16, 212, 92, "#eff6ff", "#1d4ed8", "Thermal Path", engNames[pt], `${fmt(sz.engine_fc_kw, 0)} kW peak`, `PT core: ${fmtLb(ms.pt_core_kg)}`, `Cost: ${fmtK(msrp.engine_fc)}`);
      if (isPlug) {
        nodes += box(16, 122, 212, 92, "#fdf2f8", "#be185d", "Grid Charging", "Onboard Charger Inlet", fmtK(msrp.plug || 1800), "Charge-depleting", "Depot / corridor");
        edges += arr("M228 168 L272 168", "#be185d");
        edges += arrowLbl(250, 160, "Grid", "#be185d");
      }
      nodes += box(274, 122, 212, 92, "#fef3c7", "#b45309", "Electric Storage", isPlug ? "LFP PHEV Battery" : "LFP Hybrid Battery", `${fmt(sz.battery_kwh, 0)} kWh pack`, `Mass: ${fmtLb(ms.battery_kg)}`, `Cost: ${fmtK(msrp.battery)}`);
      nodes += box(536, 66, 190, 94, "#f3e8ff", "#7e22ce", "Hybrid Drive", "Motor & Power Split", `${fmt(sz.motor_kw, 0)} kW motor`, "Parallel / series", `Cost: ${fmtK(msrp.motor_pe)}`);
      nodes += box(758, 66, 126, 94, "#f0fdf4", "#15803d", "Propulsion", "Drive Axles", effTxt, `Range: ${rng} mi`, "Regen braking");
      edges += arr("M228 62 L272 62", "#0e7490");
      edges += arrowLbl(250, 54, isCngH ? "CNG/RNG" : fIce === "MICET" ? "Methanol" : fIce === "AICET" ? "NH₃" : "Diesel", "#0e7490");
      edges += arr("M486 62 L512 62 L512 100 L534 100", "#1d4ed8");
      edges += arr("M486 158 L512 158 L512 126 L534 126", "#b45309");
      edges += arr("M534 142 L518 142 L518 178 L488 178", "#15803d", "5 3");
      edges += arrowLbl(514, 196, "Regen", "#15803d");
      edges += arr("M726 113 L756 113", "#7e22ce");
    }

    // Bottom vehicle platform & mass-budget bar
    const by = svgH - 94;
    const gliderLb = fmtLb(ms.glider_kg);
    const trlLb = ms.trailer_kg > 0 ? fmtLb(ms.trailer_kg) : "none (box body in the glider)";
    const avTxt = msrp.av_kit > 0 ? `L5 AV kit: ${fmtK(msrp.av_kit)}` : "Human-operated cab";
    const allowExtra = sz.gvwr_lb > 80000 ? ` (+${fmt(sz.gvwr_lb - 80000, 0)} lb allowance)` : "";
    nodes += `
      <rect x="16" y="${by}" width="868" height="74" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4" stroke-dasharray="4 3"/>
      <text x="28" y="${by + 18}" font-size="10.5" font-weight="600" fill="#475569" letter-spacing="0.04em">CHASSIS, BODY &amp; LEGAL MASS BUDGET (${sel[0].r.y} · ${cabStr.toUpperCase()} · ${roleStr.toUpperCase()})</text>
      <text x="28" y="${by + 40}" font-family="IBM Plex Mono, monospace" font-size="11.5" fill="#1b2129">${ms.trailer_kg > 0 ? "Tractor glider" : "Glider and body"}: ${gliderLb} (${fmtK(msrp.glider)})   |   Trailer: ${trlLb} (${msrp.trailer > 0 ? fmtK(msrp.trailer) : "$0"})   |   ${avTxt}</text>
      <text x="28" y="${by + 60}" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="600" fill="#0d5566">Empty Tare: ${fmt(sz.empty_kg * KG2LB, 0)} lb   →   Max Legal Payload: ${fmt(sz.payload_lb, 0)} lb (${fmt(sz.payload_lb / 2000, 1)} short tons)   |   GVWR: ${fmt(sz.gvwr_lb, 0)} lb${allowExtra}</text>
    `;

    const mkArrowDef = (hex) => `<marker id="ah-${hex}" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#${hex}"/></marker>`;
    svgWrap.innerHTML = `<svg viewBox="0 0 900 ${svgH}" xmlns="http://www.w3.org/2000/svg">
      <defs>${["0e7490", "1d4ed8", "475569", "7e22ce", "b45309", "be185d", "0d5566", "15803d"].map(mkArrowDef).join("")}</defs>
      ${edges}${nodes}
    </svg>`;

    strip.innerHTML = [
      ["Design range", `${rng} mi`, rng === optRng ? "Lowest TA-TCO tier" : `Optimal: ${optRng} mi`],
      ["Energy intensity", effTxt, plugIn ? "Loaded truck, fuel, battery level held (charge-sustaining)" : "Truck loaded to the legal gross weight"],
      ["Onboard storage", isBet ? `${fmt(sz.battery_kwh, 0)} kWh` : `${fmt(sz.fuel_kwh, 0)} kWh`, isBet ? fmtLb(ms.battery_kg) : `${fmt(sz.fuel_kg, 0)} kg fuel`],
      ["Empty weight", `${fmt(sz.empty_kg * KG2LB, 0)} lb`, `${fmt(sz.empty_kg / 1000, 1)} t tare`],
      ["Max legal payload", `${fmt(sz.payload_lb, 0)} lb`, `${fmt(sz.payload_lb / 2000, 1)} short tons`],
      ["Total MSRP (w/ tax)", `$${fmt(totMsrp, 0)}`, `Pre-tax: ${fmtK(totMsrp - msrp.tax)}`],
    ].map(([l, v, s]) => `<div class="flow-stat"><div class="fs-l">${l}</div><div class="fs-v">${v}</div><div class="fs-s">${s}</div></div>`).join("");
  }

  // Materials in the truck and trailer (Resources & air pollutants tab)
  function drawMaterials(rows, p) {
    if (!VEH) return empty("matChart", "Vehicle data (data/vehicles.json) could not be loaded.");
    const V = vehicleBars(rows, p);
    if (!V.length) return empty("matChart", "No simulated trucks match this selection.");
    const x = V.map((v) => v.label), vDesc = V.map((v) => T.PT_NAME[v.pt] || v.pt);
    const groups = VEH.meta.groups.filter((g) => V.some((v) => v.mat[g] > 0));
    plot("matChart", groups.map((g, i) => ({ type: "bar", name: g, x, y: V.map((v) => v.mat[g] / 1000), marker: { color: MAT_COLORS[i % MAT_COLORS.length], line: { color: "#fff", width: 0.5 } },
      customdata: vDesc,
      hovertemplate: `<b>%{x}</b><br><i>%{customdata}</i><br>${g}: %{y:,.2f} t<extra></extra>` })),
      baseLayout({ barmode: "stack", yaxis: { title: { text: "Material per truck and trailer (metric tons)" }, gridcolor: "#ece8df", zeroline: false },
        xaxis: { title: { text: "Powertrain", standoff: 12 }, tickfont: { size: 12 } }, margin: { l: 80, r: 20, t: 10, b: 84 } }));
    drawRecovery(V, x, vDesc);
  }

  // Steel and aluminum recovered at end of life: what the GREET2 recycling credit covers.
  // Recovery rates: GREET2 2025 Rev1, Mat_Inputs section 4.1.b (steel 96%, all aluminum products 91%).
  const EOL_RATE = { Steel: 0.96, Aluminum: 0.91 };
  function drawRecovery(V, x, vDesc) {
    const m = (v, g) => (v.mat[g] || 0) / 1000;
    const tot = (v) => Object.values(v.mat).reduce((a, b) => a + (b || 0), 0) / 1000;
    const rec = (v) => EOL_RATE.Steel * m(v, "Steel") + EOL_RATE.Aluminum * m(v, "Aluminum");
    const parts = [
      ["Steel, recovered at end of life", (v) => EOL_RATE.Steel * m(v, "Steel"), "#5b6b7f"],
      ["Aluminum, recovered at end of life", (v) => EOL_RATE.Aluminum * m(v, "Aluminum"), "#a3b4c8"],
      ["Steel and aluminum, not recovered", (v) => (1 - EOL_RATE.Steel) * m(v, "Steel") + (1 - EOL_RATE.Aluminum) * m(v, "Aluminum"), "#c08552"],
      ["Other materials (no recycling credit)", (v) => tot(v) - m(v, "Steel") - m(v, "Aluminum"), "#e3ded3"],
    ];
    const traces = parts.map(([lab, f, col]) => ({ type: "bar", name: lab, x, y: V.map(f), marker: { color: col, line: { color: "#fff", width: 0.5 } },
      customdata: V.map((v, i) => [vDesc[i], 100 * f(v) / tot(v)]),
      hovertemplate: `<b>%{x}</b><br><i>%{customdata[0]}</i><br>${lab}: %{y:,.2f} t (%{customdata[1]:.0f}% of mass)<extra></extra>` }));
    traces.push({ type: "scatter", mode: "text", x, y: V.map(tot), text: V.map((v) => `${fmt(100 * rec(v) / tot(v), 0)}%`), textposition: "top center", showlegend: false, hoverinfo: "skip", cliponaxis: false, textfont: { size: 11.5 } });
    plot("recChart", traces, baseLayout({ barmode: "stack", yaxis: { title: { text: "Material per truck and trailer (metric tons)" }, gridcolor: "#ece8df", zeroline: false, rangemode: "tozero" },
      xaxis: { title: { text: "Powertrain", standoff: 12 }, tickfont: { size: 12 } }, margin: { l: 80, r: 20, t: 18, b: 84 } }));
    const on = S.vcRecycle === "eol";
    $("recState").textContent = on ? "The GHG results currently include this credit." : "The GHG results currently exclude this credit (cut-off method, study default).";
    $("recBtn").textContent = on ? "Exclude the credit" : "Include the credit";
  }

  function drawVehicle(rows, p) {
    const ids = ["msrpChart"];
    if (!VEH) { ids.forEach((id) => empty(id, "Vehicle data (data/vehicles.json) could not be loaded.")); $("sizeTable").innerHTML = ""; return; }
    const V = vehicleBars(rows, p);
    LAST_VEH_ROWS = rows; LAST_VEH_P = p; LAST_VEH_PW = Object.fromEntries(V.map((b) => [b.pt, b.pwSel]));
    LAST_VEH_BEST = Object.fromEntries(V.map((v) => [v.pt, v.range]));
    renderPowertrainFlow();
    if (!V.length) { ids.forEach((id) => empty(id, "No simulated trucks match this selection.")); $("sizeTable").innerHTML = ""; LAST.vehicle = []; return; }
    $("vehSub").textContent = `${S.range === "best" ? "Each powertrain at its lowest-cost design range (as in the TA-TCO tab)" : `Design range ${S.range} mi`}. ` +
      `${S.success === "combined" ? "Median of the No Program and Program Success designs" : S.success === "np" ? "No Program designs" : "Program Success designs"}.`;
    const x = V.map((v) => v.label);
    const vDesc = V.map((v) => T.PT_NAME[v.pt] || v.pt);
    const stack = (parts, get, unit, d) => parts.map(([k, lab, col]) => ({ type: "bar", name: lab, x, y: V.map((v) => get(v, k)), marker: { color: col, line: { color: "#fff", width: 0.5 } },
      customdata: vDesc,
      hovertemplate: `<b>%{x}</b><br><i>%{customdata}</i><br>${lab}: %{y:,.${d}f} ${unit}<extra></extra>` })).filter((t) => t.y.some((y) => y > 0));
    const lay = (ytitle, extra) => baseLayout(Object.assign({ barmode: "stack", yaxis: { title: { text: ytitle }, gridcolor: "#ece8df", zeroline: false },
      xaxis: { title: { text: "Powertrain", standoff: 12 }, tickfont: { size: 12 } }, margin: { l: 80, r: 20, t: 10, b: 84 } }, extra || {}));
    const msrpT = stack(MSRP_PARTS, (v, k) => v.msrp[k] / 1000, "thousand USD", 1);
    msrpT.push({ type: "scatter", mode: "text", x, y: V.map((v) => v.total / 1000), text: V.map((v) => `$${fmt(v.total / 1000, 0)}k`), textposition: "top center",
      showlegend: false, hoverinfo: "skip", textfont: { size: 11.5 } });
    plot("msrpChart", msrpT, lay(`Purchase price (thousand ${usd()})`));
    const cols = [
      ["Design range", (v) => `${v.range} mi`], ["Engine or fuel cell", (v) => fmtNum(v.size.engine_fc_kw, 0) + (v.size.engine_fc_kw ? " kW" : "")],
      ["Motor", (v) => fmtNum(v.size.motor_kw, 0) + (v.size.motor_kw ? " kW" : "")], ["Battery", (v) => fmtNum(v.size.battery_kwh, 0) + (v.size.battery_kwh ? " kWh" : "")],
      ["Fuel on board", (v) => (v.size.fuel_kwh ? `${fmt(v.size.fuel_kwh, 0)} kWh (${fmt(v.size.fuel_kg, 0)} kg)` : "–")],
      ["Empty weight", (v) => `${fmt(v.size.empty_kg * 2.20462, 0)} lb`], ["Payload capacity", (v) => `${fmt(v.size.payload_lb, 0)} lb`],
      ["Purchase price", (v) => `$${fmt(v.total, 0)}`],
    ];
    $("sizeTable").innerHTML = `<thead><tr><th>Powertrain</th>${cols.map(([h]) => `<th>${h}</th>`).join("")}</tr></thead><tbody>` +
      V.map((v) => `<tr><td>${sq(T.colorFor(DS.meta, v.pt, null))} ${T.PT_LABEL[v.pt]}</td>${cols.map(([, f]) => `<td>${f(v)}</td>`).join("")}</tr>`).join("") + "</tbody>";
    annotateAcronyms($("sizeTable"));
    annotateAcronyms($("vehSub"));
    LAST.vehicle = V.map((v) => Object.assign({ powertrain: v.pt, range_mi: v.range, msrp_total_usd: v.total },
      Object.fromEntries(Object.entries(v.msrp).map(([k, y]) => ["msrp_" + k + "_usd", y])), Object.fromEntries(Object.entries(v.size).map(([k, y]) => ["size_" + k, y])),
      Object.fromEntries(Object.entries(v.vc).map(([k, y]) => ["vc_" + k.slice(2) + "_t_co2e", y])), Object.fromEntries(Object.entries(v.mat).map(([k, y]) => ["material_" + k + "_kg", y]))));
  }



  /* ---------------- technology outlook: No Program vs Program Success (data/outlook.json, build_outlook_website.py) ---------------- */
  let OUTLOOK = null;
  // panels of (a): parameter key and the powertrain shown (null = the powertrain chosen in #outPt)
  const OUT_PANELS = [["ess_usd_kwh", "BET"], ["batt_wh_kg", "BET"], ["fc_usd_kw", "HFCET-700bar"], ["h2s_usd_kwh", "HFCET-700bar"],
    ["mc_usd_kw", "BET"], ["glider_kg", "DICET"], ["kwh_mi", null], ["empty_kg", null], ["payload_lb", null]];
  function drawOutlook() {
    const grid = $("outGrid");
    if (!OUTLOOK) { grid.innerHTML = `<div class="empty">Outlook data (data/outlook.json) could not be loaded.</div>`; empty("outCost", "Outlook data could not be loaded."); return; }
    const t = tableFor(S.vehicle, S.duty), D = OUTLOOK.data[t], M = OUTLOOK.meta, yrs = M.years;
    const sel = $("outPt"), have = T.PT_ORDER.filter((pt) => D.kwh_mi && D.kwh_mi[pt]);
    if (!sel.options.length || [...sel.options].map((o) => o.value).join() !== have.join()) {
      const cur = sel.value || "BET";
      sel.innerHTML = have.map((pt) => `<option value="${pt}">${T.PT_LABEL[pt]}</option>`).join("");
      sel.value = have.includes(cur) ? cur : have[0];
    }
    const ptSel = sel.value, csv = [];
    const panels = OUT_PANELS.map(([k, pt0]) => [k, pt0 || ptSel]).filter(([k, pt]) => D[k] && D[k][pt]);
    grid.innerHTML = panels.map(([k], i) => `<div class="out-cell"><div class="out-t">${M.params[k].label}</div><div id="outP${i}" class="chart out-chart"></div></div>`).join("");
    panels.forEach(([k, pt], i) => {
      const P = M.params[k], col = T.colorFor(DS.meta, pt), ser = D[k][pt];
      const tr = [["np", "No Program", "dash"], ["ps", "Program Success", "solid"]].filter(([c]) => ser[c]).map(([c, lab, dash]) => {
        const xs = yrs.filter((y) => ser[c][y] != null);
        xs.forEach((y) => csv.push({ vehicle_table: t, parameter: P.label, unit: P.unit, powertrain: pt, outlook: lab, model_year: y, value: ser[c][y] }));
        return { type: "scatter", mode: "lines+markers", name: lab, x: xs, y: xs.map((y) => ser[c][y]), line: { color: col, dash, width: 2.2 }, marker: { size: 6 },
          hovertemplate: `${T.PT_LABEL[pt]}, ${lab}<br>%{x}: %{y:,.4~g} ${P.unit}<extra></extra>` };
      });
      plot(`outP${i}`, tr, baseLayout({ showlegend: i === 0, legend: { orientation: "h", y: 1.18, x: 0 }, margin: { l: 58, r: 10, t: i === 0 ? 26 : 8, b: 34 },
        xaxis: { tickvals: yrs, gridcolor: "#ece8df" }, yaxis: { title: { text: `${P.unit} · ${T.PT_LABEL[pt]}`, font: { size: 11 } }, gridcolor: "#ece8df", zeroline: false } }));
    });
    // (b) least-cost TA-TCO by model year, No Program vs Program Success, current scenario and settings
    const base = scen(), pts = T.PT_ORDER.filter((x) => !S.hidePt.includes(x)), pws = DS.levels.pw.filter((w) => !S.hidePw.includes(w));
    const dens = S.vehicle === "c8tank" ? "weight" : S.density, res = {};
    for (const y of DS.meta.years) {
      const s = Object.assign({}, base, { year: y });
      for (const c of ["np", "ps"]) {
        const rows = selRows(DS, s, { density: dens, success: c, pts, pathways: pws });
        if (!rows.length) continue;
        for (const b of T.costBars(DS, rows, params(s, rows), { groupKey: "pt", range: "best" })) {
          (res[b.pt] = res[b.pt] || { np: {}, ps: {} })[c][y] = b.total;
          csv.push({ vehicle_table: t, parameter: "TA-TCO, least-cost range, " + pwPoolText().replace(/^(at|on) its |^on the /, ""), unit: "USD/ton-mi", powertrain: b.pt, outlook: c === "np" ? "No Program" : "Program Success", model_year: y, value: b.total, range_mi: b.range });
        }
      }
    }
    $("outRef").textContent = `Reference design range for sizes, masses and payload: ${M.ref_range[t]} mi${D.kwh_mi["HFCET-350bar"] && M.ref_350 && M.ref_350[t] ? `; trucks with 350-bar hydrogen storage: ${M.ref_350[t]} mi, their longest range in the study` : ""}.`;
    LAST.outlook = csv;
    const ptsHave = T.PT_ORDER.filter((pt) => res[pt]);
    const box = $("outCost");
    Plotly.purge(box);
    if (!ptsHave.length) return empty("outCost", "No simulated trucks match this selection in any model year.");
    // one small chart per powertrain: band between No Program (dashed) and Program Success (solid), diesel (DICET) as reference
    const allV = ptsHave.flatMap((pt) => ["np", "ps"].flatMap((c) => Object.values(res[pt][c])));
    const lo = Math.min(...allV), hi = Math.max(...allV), pad = (hi - lo) * 0.06;
    box.innerHTML = `<div class="out-grid">${ptsHave.map((pt, i) => `<div class="out-cell"><div class="out-t">${T.PT_LABEL[pt]}</div><div id="outC${i}" class="chart out-chart"></div></div>`).join("")}</div>`;
    const dsl = res.DICET ? DS.meta.years.filter((y) => res.DICET.np[y] != null && res.DICET.ps[y] != null) : [];
    ptsHave.forEach((pt, i) => {
      const col = T.colorFor(DS.meta, pt), xs = DS.meta.years.filter((y) => res[pt].np[y] != null && res[pt].ps[y] != null);
      const tr = [
        { type: "scatter", mode: "lines+markers", name: "No Program", x: xs, y: xs.map((y) => res[pt].np[y]), line: { color: col, dash: "dash", width: 2 }, marker: { size: 5 },
          hovertemplate: `${T.PT_LABEL[pt]}, No Program<br>%{x}: $%{y:.4f}/ton-mi<extra></extra>` },
        { type: "scatter", mode: "lines+markers", name: "Program Success", x: xs, y: xs.map((y) => res[pt].ps[y]), line: { color: col, width: 2.2 }, marker: { size: 5 },
          fill: "tonexty", fillcolor: col + "22", customdata: xs.map((y) => 100 * (res[pt].ps[y] / res[pt].np[y] - 1)),
          hovertemplate: `${T.PT_LABEL[pt]}, Program Success<br>%{x}: $%{y:.4f}/ton-mi (%{customdata:+.1f}% vs No Program)<extra></extra>` },
      ];
      if (pt !== "DICET" && dsl.length) tr.unshift({ type: "scatter", mode: "lines", name: "Diesel (DICET), median of both outlooks", x: dsl, y: dsl.map((y) => (res.DICET.np[y] + res.DICET.ps[y]) / 2),
        line: { color: "#9aa3ab", dash: "dot", width: 1.5 }, hovertemplate: "DICET (median of outlooks)<br>%{x}: $%{y:.4f}/ton-mi<extra></extra>" });
      plot(`outC${i}`, tr, baseLayout({ showlegend: i === 1 || (ptsHave.length === 1), legend: { orientation: "h", y: 1.22, x: 0, font: { size: 10.5 } },
        margin: { l: 58, r: 10, t: i === 1 ? 30 : 8, b: 34 }, xaxis: { tickvals: DS.meta.years, gridcolor: "#ece8df" },
        yaxis: { title: { text: `${usd()} per ton-mile`, font: { size: 11 } }, range: [lo - pad, hi + pad], gridcolor: "#ece8df", zeroline: false } }));
    });
  }

  /* ---------------- energy, water and air pollutants ---------------- */
  let LCA = null; // data/lca.json (build_lca.py): GREET 2025 factors per kWh delivered, by stage
  const LCA_IND = {
    en_total: { label: "Energy use", unit: "MJ/ton-mi", d: 2, kind: "energy" },
    en_fossil: { label: "Fossil energy", unit: "MJ/ton-mi", d: 2, kind: "energy" },
    en_renew: { label: "Renewable & nuclear energy (non-fossil)", unit: "MJ/ton-mi", d: 2, kind: "energy" },
    en_pet: { label: "Petroleum", unit: "MJ/ton-mi", d: 2, kind: "energy" },
    Water: { label: "Water consumption", unit: "L/ton-mi", d: 3, kind: "water" },
    NOx: { label: "NOx", unit: "g/ton-mi", d: 4, kind: "air" }, "PM2.5": { label: "PM2.5", unit: "g/ton-mi", d: 5, kind: "air" },
    PM10: { label: "PM10", unit: "g/ton-mi", d: 5, kind: "air" }, SOx: { label: "SOx", unit: "g/ton-mi", d: 5, kind: "air" },
    VOC: { label: "VOC", unit: "g/ton-mi", d: 4, kind: "air" }, CO: { label: "CO", unit: "g/ton-mi", d: 4, kind: "air" },
  };
  const STAGES = [["feed", "Feedstock (extraction, growing, transport)", "#5b6b7f"], ["fuel", "Fuel production and delivery", "#a3b4c8"],
    ["ptw", "Vehicle operation", "#e07a5f"], ["vc", "Vehicle manufacturing and replacements", "#d9d2c3"]];
  // same stages with the vehicle cycle split into the truck as built and its replacements over the ownership period
  const STAGES_DETAIL = [["feed", "Feedstock (extraction, growing, transport)", "#5b6b7f"], ["fuel", "Fuel production and delivery", "#a3b4c8"],
    ["ptw", "Vehicle operation", "#e07a5f"], ["vcb", "Vehicle cycle (materials, manufacturing, assembly, end of life)", "#cbbf9f"],
    ["vcr", "Component replacements and fluids", "#ece3cf"]];
  const SOURCES = [["en_coal", "Coal", "#4a4a4a"], ["en_ng", "Natural gas", "#3d85c6"], ["en_pet", "Petroleum", "#b45f06"], ["other", "Non-fossil (renewable, nuclear, biomass)", "#6aa84f"]];
  const PATHWAY_INFO = [
    ["Diesel", "Crude oil (U.S. mix)", "Crude recovery; refining to ultra-low-sulfur diesel; pipeline and truck distribution", "GREET Petroleum"],
    ["Grid electricity", "U.S. generation mix (or a region)", "Generation (U.S. mix: EIA AEO 2025 Reference case; regions: Mid-case of the 2024 Standard Scenarios; both as in GREET 2025); transmission and distribution", "GREET Electric"],
    ["Gray hydrogen", "Natural gas", "Steam methane reforming at a central plant; gaseous delivery and station compression", "GREET HDV fuel-cell truck"],
    ["Blue hydrogen", "Natural gas", "Autothermal reforming with 94.5% CO₂ capture and storage at a central plant; gaseous delivery and station compression", "GREET Hydrogen (ATR with CCS)"],
    ["Green hydrogen", "Wind electricity, water", "PEM electrolysis at a central plant; gaseous delivery and compression", "GREET Hydrogen"],
    ["Cryo-compressed hydrogen", "As the H₂ source", "Gaseous pathway plus GREET's liquefaction increment (proxy for cryo-compression)", "GREET HDV"],
    ["Gray methanol", "Natural gas", "Reforming and methanol synthesis", "GREET MeOH_FTD"],
    ["Bio-methanol", "Logging residue (100%)", "Biomass gasification and methanol synthesis", "GREET MeOH_FTD"],
    ["E-methanol", "Wind electricity, water, CO₂ from an ethanol plant", "Electrolysis H₂ + captured CO₂ to methanol", "GREET E_fuel"],
    ["Gray ammonia", "Natural gas", "Reforming and Haber-Bosch synthesis (GREET reports it as one stage)", "GREET Ag_Inputs"],
    ["Blue ammonia", "Natural gas", "As gray ammonia, with GREET's carbon-capturing plant (capture energy and emissions)", "GREET Ag_Inputs"],
    ["Green ammonia", "Wind electricity, water, air", "0.197 t electrolysis H₂ per t NH₃; air separation and Haber-Bosch power on the U.S. mix", "GREET Ag_Inputs (green ammonia)"],
    ["Fossil CNG", "Natural gas", "Recovery, processing, pipeline transmission and station compression", "GREET NG"],
    ["Landfill-gas RNG", "Landfill gas", "Collection and off-site upgrading; pipeline and station compression (GREET credits the flaring it avoids, so energy and NOx can be negative)", "GREET RNG"],
    ["Dairy-manure RNG", "Dairy manure", "Digestion and off-site upgrading; pipeline and station compression", "GREET RNG"],
  ];

  // indicator split by stage and by energy source, in active unit (/ton-mi or /mi), for one record
  function rowLca(r, ind, region, p) {
    if (ind === "en_renew") { // non-fossil = total - fossil, stage by stage (GREET has no separate renewable/nuclear split here)
      const a = rowLca(r, "en_total", region, p), f = rowLca(r, "en_fossil", region, p);
      if (!a || !f) return null;
      const o = { src: { en_coal: 0, en_ng: 0, en_pet: 0, other: 0 } };
      for (const k of ["feed", "fuel", "ptw", "vc", "vcb", "vcr", "total"]) o[k] = Math.max(0, a[k] - f[k]);
      o.src.other = o.total;
      return o;
    }
    if (r.mix) { // hub-to-hub service or trips with a driver on board: the parts, by share of the ton-miles
      const o = { src: {} }, tb = p && T.tcoBasis(r, p, T.payloadAdj(r, p)), sc = (tb && tb.ghgScale) || 1, q0 = p ? Object.assign({}, p, { tcoMode: "tatco" }) : p;
      for (const [q, w] of r.mix) {
        const x = rowLca(q, ind, region, q0);
        if (!x) return null;
        for (const k in x) if (k !== "src") o[k] = (o[k] || 0) + w * sc * x[k];
        for (const k in x.src) o.src[k] = (o.src[k] || 0) + w * sc * x.src[k];
      }
      return o;
    }
    // v105 trucks: the fuel chain and engine exhaust of their same-fuel engine truck per kWh of fuel (lp), plus, for the
    // plug-ins, the depot grid electricity as the diesel plug-in; the hybrid CO factor as the study's hybrids
    const pt = T.basePt(r), VV = T.VARIANTS[pt], lp = VV ? VV.ice : pt, L0 = LCA.path[lp + "|" + r.pw];
    const Ls = L0 && T.archPt(pt) === "PHET" && !L0.includes("grid") ? L0.concat(["grid"]) : L0, plugIn = T.archPt(pt) === "PHET";
    const out = { feed: 0, fuel: 0, ptw: 0, vc: 0, vcb: 0, vcr: 0, src: { en_coal: 0, en_ng: 0, en_pet: 0, other: 0 } };
    if (!Ls) return null;
    const yk = lcaYear(r.y);
    const pa = T.payloadAdj(r, p || {});
    const b = p ? T.tcoBasis(r, p, pa) : null;
    const efScale = b ? b.ghgScale * b.feNet : 1;
    const miScale = b ? b.ghgScale : 1;
    for (const c of Ls) {
      const e = (c === "grid" ? r.kel : plugIn ? r.kfu : r.kfu + r.kel) * pa.fe / pa.k * efScale;
      const F = c === "grid" ? elFac(elShares("ch") || { grid: 1 }, elRegion("ch"), yk, elAeo("ch")) : LCA.fac[c][yk];
      out.feed += e * (F.feed[ind] || 0);
      out.fuel += e * (F.fuel[ind] || 0);
      if (LCA_IND[ind].kind === "energy") out.ptw += e * (F.ptw[ind] || 0);
      if (ind === "en_total" || ind === "en_fossil") {
        for (const k of ["en_coal", "en_ng", "en_pet"]) out.src[k] += e * ((F.feed[k] || 0) + (F.fuel[k] || 0) + (F.ptw[k] || 0));
      }
    }
    // fuel made with the user's electricity instead of wind power (the study's basis)
    const ke = fuelElOn() ? ELX.kwh_per_kwh[r.pw] : 0;
    if (ke) {
      const d = ke * (lp === "AICET" ? ELX.nh3_engine_share : 1) * r.kfu * pa.fe / pa.k * efScale;
      const A = elFac(elShares("fu") || { grid: 1 }, elRegion("fu"), yk, elAeo("fu")), B = ELX.sources.ws, all = (X, q) => (X.feed[q] || 0) + (X.fuel[q] || 0) + (LCA_IND[ind].kind === "energy" ? X.ptw[q] || 0 : 0);
      out.fuel += d * (all(A, ind) - all(B, ind));
      if (ind === "en_total" || ind === "en_fossil") for (const k of ["en_coal", "en_ng", "en_pet"]) out.src[k] += d * (all(A, k) - all(B, k));
    }
    if (LCA_IND[ind].kind === "air") {
      const V = LCA.vo[yk], ice = LCA.meta.ice.includes(lp);
      if (ice) {
        // all engines: the diesel exhaust per unit of fuel, as in SI Appendix B.7 (v116, audit 2026-12-27; v115 gave the
        // natural-gas trucks GREET's heavy-duty CNG exhaust, V.exh_cng, which is kept in the data but not used)
        const X = V.exh;
        let x = r.kfu * pa.fe / pa.k * efScale * (X[ind] || 0);
        if (ind === "SOx") x *= LCA.meta.sox_share[lp] != null ? LCA.meta.sox_share[lp] : 1;
        if (ind === "CO" && ["HET", "PHET"].includes(pt)) x *= LCA.meta.co_hybrid_factor; // GREET's hybrid CO ratio is for diesel hybrids
        out.ptw += x;
      }
      if (V.tbw[ind] != null && r.tm_yr > 0) out.ptw += r.vmt_yr * V.tbw[ind] / r.tm_yr / pa.k * miScale;
    }
    // vehicle cycle (GREET2: energy, water and air pollutants): (build + replacements per mile x miles) over the ownership activity
    const d = VEH && designFor(r);
    const rk = { en_total: "energy", en_fossil: "fossil", en_pet: "petroleum", Water: "water", VOC: "VOC", CO: "CO", NOx: "NOx", PM10: "PM10", "PM2.5": "PM2.5", SOx: "SOx" }[ind];
    if (d && d.res && rk && d.res[rk] && r.tm_yr > 0) {
      const yr = DS.meta.ownership_years || 10, kg = repKg(r), rx = rxOf(r.y).x, perMi = (k) => { const v = d.res[k], q = rx[k]; return kg ? [v[0], v[1] + q[0] * kg.b + q[1] * kg.e + q[2] * kg.f] : v; }, x = perMi(rk);
      const buildF = b ? b.ghgScale / b.sv : 1;
      const uR = S.tankRefuel ? tankG(r) : 1;
      const vcVal = (v) => (v[0] / uR * buildF + v[1] * r.vmt_yr * yr * miScale) * 1000 / (r.tm_yr * yr) / pa.k;
      out.vcb = x[0] / uR * buildF * 1000 / (r.tm_yr * yr) / pa.k;
      out.vcr = x[1] * r.vmt_yr * yr * miScale * 1000 / (r.tm_yr * yr) / pa.k;
      out.vc = vcVal(x);
      if (ind === "en_total" || ind === "en_fossil") for (const [k, kk] of [["en_coal", "coal"], ["en_ng", "natural_gas"], ["en_pet", "petroleum"]])
        out.src[k] += vcVal(perMi(kk));
    }
    out.total = out.feed + out.fuel + out.ptw + out.vc;
    out.src.other = Math.max(0, out.total - out.src.en_coal - out.src.en_ng - out.src.en_pet);
    return out;
  }

  function drawLca(rows, p) {
    const ind = S.lcaInd, I = LCA_IND[ind], region = regionOf(), M = activeMetric();
    const unit = S.tcoMode === "mile" ? I.unit.replace("/ton-mi", "/mi") : I.unit;
    if (!LCA) return empty("lcaChart", "Energy and emissions data (data/lca.json) could not be loaded.");
    if (S.range !== "best") rows = rows.filter((r) => r.rng === Number(S.range) || r.pt === "MY");
    const bySrc = S.lcaBy === "source" && (ind === "en_total" || ind === "en_fossil");
    const onT = (g) => (S.range === "best" ? T.onTiers(g) : g);
    const byDet = S.lcaBy === "detail" && I.kind !== "air";
    const groups = new Map();
    for (const r of rows) {
      const k = r.pt + "|" + r.pw;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }
    const bars = [];
    for (const [k, g] of groups) {
      const q = onT(g), v = q.map((r) => rowLca(r, ind, region, p)).filter(Boolean);
      if (!v.length) continue;
      const ws = q.map((r) => r.n), med = (f) => T.wmedian(v.map(f), ws);
      const b = { pt: g[0].pt, pw: g[0].pw, label: ptLab(g[0].pt, g[0].pw) };
      for (const [s] of STAGES_DETAIL.concat(STAGES)) b[s] = med((x) => x[s] || 0);
      { const sv = b.vcb + b.vcr; if (Math.abs(sv) > 1e-12) { b.vcb *= b.vc / sv; b.vcr *= b.vc / sv; } } // split the vehicle-cycle median
      for (const [s] of SOURCES) b[s] = med((x) => x.src[s]);
      b.total = STAGES.reduce((a, [s]) => a + b[s], 0);
      bars.push(b);
    }
    const noLca = [...groups.keys()].map((k) => k.split("|")).filter(([pt, pw]) => pt !== "MY" && !bars.some((b) => b.pt === pt && b.pw === pw)); // pathways with cost and GHG data only
    bars.sort((a, b) => a.total - b.total);
    LAST.lca = bars.map((b) => Object.assign({ powertrain: b.pt, pathway: b.pw, indicator: I.label, unit, total: b.total },
      Object.fromEntries(STAGES.map(([s]) => [s, b[s]])), { vehicle_build: b.vcb, vehicle_replacements: b.vcr },
      bySrc ? Object.fromEntries(SOURCES.map(([s]) => [s, b[s]])) : {}));
    const parts = (bySrc ? SOURCES.filter(([k]) => ind !== "en_fossil" || k !== "other") : byDet ? STAGES_DETAIL : STAGES)
      .filter(([s]) => bars.some((b) => Math.abs(b[s] || 0) > 1e-12));
    const y = bars.map((b) => b.label), none = bars.length ? noLca.map(([pt, pw]) => ptLab(pt, pw)) : []; // rows with the text "no data" in place of a bar
    plot("lcaChart", parts.map(([s, lab, col]) => ({ type: "bar", orientation: "h", name: lab, y, x: bars.map((b) => b[s]),
      marker: { color: col, line: { color: "#fff", width: 0.5 } }, customdata: bars.map((b) => [ptDesc(b.pt, b.pw), b.total, Math.abs(b.total) > 1e-12 ? 100 * b[s] / b.total : 0]),
      hovertemplate: `<b>%{y}</b><br><i>%{customdata[0]}</i><br>${lab}: %{x:,.${I.d}f} ${unit} (%{customdata[2]:.1f}%)<br>Total: %{customdata[1]:,.${I.d}f} ${unit}<extra></extra>` })),
      baseLayout({ barmode: "stack", xaxis: { title: { text: `${I.label} (${unit})` }, gridcolor: "#ece8df", zeroline: false },
        yaxis: { autorange: "reversed", automargin: true, tickfont: { size: 12.5 }, ...(none.length ? { categoryorder: "array", categoryarray: y.concat(none), autorange: false, range: [y.length + none.length - 0.5, -0.5] } : {}) }, margin: { l: 10, r: 20, t: 80, b: 60 },
        annotations: none.map((q) => ({ xref: "x", x: 0, y: q, text: "no data", showarrow: false, xanchor: "left", xshift: 6, font: { size: 12, color: "#6b6558" } })) }));
    $("lcaSub").textContent = "System boundary: cradle-to-grave (fuel cycle and vehicle cycle). " + "Median over the study's design-range tiers and technology outlooks. " + (!elecChanged() ? "Grid electricity: U.S. average." : S.gridMode === "custom" ? "Charging uses the U.S. grid mix (the user-defined factor replaces only its GHG intensity)." : `Charging: ${elecName("ch")}${I.kind === "energy" && region ? " (energy use: U.S. grid mix)" : ""}.`) +
      (fuelElOn() ? " Electricity-based fuels use the user-defined production electricity." : "") + (femCount() ? " User-defined emission factors cover GHGs only and do not affect this chart." : "");
    if (noLca.length) $("lcaSub").textContent += ` No energy, water, or air-pollutant data (the study has their cost and GHG emissions only): ${uniq(noLca.map(([, w]) => w)).map((w) => w.replace(" + Grid Electricity", "")).join(", ")}.`;
    annotateAcronyms($("lcaSub"));
    // pathway table: per kWh of fuel delivered, upstream only, model year of the scenario
    const yk = lcaYear(S.year), seen = new Set(), tr = [];
    const pwLab = { "Diesel (AEO)": "Diesel", "Electricity (US grid avg)": "Grid electricity", "SMR (Grey)": "Gray hydrogen", "SMR + CCS (Blue)": "Blue hydrogen",
      "Electrolysis (Green)": "Green hydrogen", "Gray Methanol": "Gray methanol", "Bio-Methanol": "Bio-methanol", "E-Methanol": "E-methanol",
      "Gray Ammonia": "Gray ammonia", "Blue Ammonia": "Blue ammonia", "Green Ammonia": "Green ammonia" };
    const carrierOf = { Diesel: "diesel", "Grid electricity": "grid", "Gray hydrogen": "h2_gray", "Blue hydrogen": "h2_blue", "Green hydrogen": "h2_green",
      "Cryo-compressed hydrogen": "h2cc_gray", "Gray methanol": "meoh_gray", "Bio-methanol": "meoh_bio", "E-methanol": "meoh_e", "Gray ammonia": "nh3_gray", "Blue ammonia": "nh3_blue", "Green ammonia": "nh3_green",
      "Fossil CNG": "cng_fossil", "Landfill-gas RNG": "rng_lfg", "Dairy-manure RNG": "rng_dairy" };
    for (const [name, feed, proc, src] of PATHWAY_INFO) {
      const F = LCA.fac[carrierOf[name]] && LCA.fac[carrierOf[name]][yk];
      if (!F) continue;
      const rg = name === "Grid electricity" && region ? LCA.regions[yk][region] : null;
      const up = (k) => (F.feed[k] || 0) + (F.fuel[k] || 0);
      const en = up("en_total"), fos = up("en_fossil");
      tr.push(`<tr><td><b>${name}</b></td><td>${feed}</td><td>${proc}</td><td>${fmt(F.feed.en_total, 2)} + ${fmt(F.fuel.en_total, 2)}</td>` +
        `<td>${en > 0 ? fmt(100 * fos / en, 0) + "%" : "–"}</td><td>${fmt(up("Water") * (rg ? rg.Water : 1), 2)}</td><td>${fmt(up("NOx") * (rg ? rg.NOx : 1), 3)}</td><td>${src}</td></tr>`);
      seen.add(name);
    }
    $("pathTable").innerHTML = `<thead><tr><th>Fuel</th><th>Feedstock</th><th>Production and delivery</th><th>Upstream energy, MJ per kWh delivered (feedstock + fuel stage)</th>` +
      `<th>Fossil share of upstream energy</th><th>Water, L/kWh</th><th>NOx, g/kWh</th><th>GREET 2025 source</th></tr></thead><tbody>${tr.join("")}</tbody>`;
    annotateAcronyms($("pathTable"));
  }

  const TAUS = Array.from({ length: 61 }, (_, i) => i * 5);
  function drawCarbon(rows, p) {
    const M = activeMetric();
    const cfgs = T.configs(DS, rows, p);
    if (!cfgs.length) { LAST.carbon = []; $("breakevenTable").innerHTML = ""; return empty("carbonChart", "No simulated trucks match this selection."); }
    const taus = S.tau > 300 ? [...TAUS, S.tau] : TAUS;
    const env = T.envelope(cfgs, taus).sort((a, b) => T.PT_ORDER.indexOf(a.pt) - T.PT_ORDER.indexOf(b.pt));
    LAST.carbon = env.flatMap((e) => taus.map((t, i) => ({ powertrain: e.pt, pathway: e.pw, carbon_price: t, gc_tco: e.y[i], unit: M.cost, range_mi: e.range[i] })));
    const traces = env.map((e) => ({
      type: "scatter", mode: "lines", name: ptLab(e.pt, e.pw), x: taus, y: e.y, customdata: e.range,
      line: { color: T.colorFor(DS.meta, e.pt, e.pw), width: 2, dash: e.pw && /Green|E-Meth|Bio/.test(e.pw) ? "solid" : e.pw && /Blue/.test(e.pw) ? "dash" : e.pw && /Gr[ea]y/.test(e.pw) ? "dot" : "solid" },
      hovertemplate: `<b>${ptLab(e.pt, e.pw)}</b><br><i>${ptDesc(e.pt, e.pw)}</i><br>Carbon price $%{x}/t<br>GC-TCO %{y:.${M.dCost}f} ${M.cost} (%{customdata} mi range)<extra></extra>`,
    }));
    plot("carbonChart", traces, baseLayout({
      xaxis: { title: { text: `Carbon price (${usd()} per t CO₂e)` }, gridcolor: "#ece8df", zeroline: false },
      yaxis: { title: { text: M.gcAxis }, gridcolor: "#ece8df", zeroline: false },
      shapes: [{ type: "line", x0: S.tau, x1: S.tau, yref: "paper", y0: 0, y1: 1, line: { color: "#0d5566", width: 1.5, dash: "dot" } }],
      annotations: [{ x: S.tau, yref: "paper", y: 1, text: `carbon price: $${S.tau}/t`, showarrow: false, xanchor: "left", yanchor: "top", font: { size: 11.5, color: "#0d5566" } }],
      legend: { orientation: "v", x: 1.01, y: 1, font: { size: 11.5 } }, margin: { l: 70, r: 10, t: 10, b: 60 },
    }));
    const bestTa = new Map();
    for (const c of cfgs) { const k = c.pt + "|" + c.pw; if (!bestTa.has(k) || c.ta < bestTa.get(k).ta) bestTa.set(k, c); }
    const opts = [...bestTa.values()];
    const leader = opts.reduce((a, c) => (c.ta < a.ta ? c : a));
    const rowsT = opts.map((c) => ({ c, gc: Math.min(...cfgs.filter((x) => x.pt === c.pt && x.pw === c.pw).map((x) => T.gctco(x, S.tau))), be: c === leader ? 0 : T.breakeven(leader, c) }))
      .sort((a, b) => a.gc - b.gc);
    $("breakevenTable").innerHTML = `<thead><tr><th>Powertrain, pathway</th><th>Range</th><th class="n">${M.costShort} ${M.cost}</th><th class="n">${CB_SHORT[S.carbonBasis] || "C2G"} g${M.perUnit} (priced)</th><th class="n">GC-TCO at $${S.tau}/t</th><th class="n">Carbon price for cost parity with ${ptLab(leader.pt, leader.pw)}</th></tr></thead><tbody>` +
      rowsT.map(({ c, gc, be }) => `<tr><td><span class="dot" style="background:${T.colorFor(DS.meta, c.pt, c.pw)}"></span>${ptLab(c.pt, c.pw)}</td><td>${c.range} mi</td>
        <td class="n">${fmt(c.ta, M.dCost)}</td><td class="n">${fmt(c.cghg != null ? c.cghg : c.ghg, M.dGhg)}</td><td class="n">${fmt(gc, M.dCost)}</td>
        <td class="n">${c === leader ? "least cost" : be === null ? "none (higher emissions)" : be === 0 ? "already at lower cost" : be > 1000 ? "above $1,000/t" : "$" + fmt(be, 0) + "/t"}</td></tr>`).join("") + "</tbody>";
    annotateAcronyms($("breakevenTable"));
  }

  // the user's rows of the decision map: the current setup when it is not a study scenario, then the saved scenarios.
  // Only their truck and operation are used; every row is calculated at the current settings.
  function mapOwn() {
    const list = loadSaved(), cur = scen(), out = [];
    for (const [i, x] of (Array.isArray(list) ? list : []).entries()) {
      try {
        const st = Object.assign({}, DEFAULT, x.state, { i }), s = scenOf(st);
        if (Number.isFinite(Number(s.year)) && s.overnight_rest) out.push(Object.assign(s, { id: String(x.name), own: "saved", state: st }));
      } catch (e) { /* a damaged entry */ }
    }
    if (!DS.meta.scenarios.some((x) => sameScen(x, cur)) && !out.some((x) => x.id === S.name && sameScen(x, cur)))
      out.unshift(Object.assign(cur, { id: S.name ? `${S.name} (current)` : "Current setup", own: "current" }));
    return out;
  }
  function drawMap(p) {
    const M = activeMetric();
    const taus = Array.from({ length: 31 }, (_, i) => i * 10);
    const pts = T.PT_ORDER.filter((x) => !S.hidePt.includes(x)), pws = DS.levels.pw.filter((w) => !S.hidePw.includes(w));
    const labels = [], z = [], text = [], out = [], csv = [], gone = [];
    const plain = (t) => esc(t).replace(/&quot;/g, '"'); // chart text does not decode the quotation mark
    const narrow = !CAP && $("mapChart").offsetWidth < 640, what = (s) => `${s.year} · ${s.table === "C8" ? (s.application === "Fuel Tanker" ? "C8 tanker" : "C8 van") : "C7 box"} · ${DUTY_LABEL[s.duty_cycle]} · ${s.human_role === "Driverless" ? "driverless" : s.human_role === "Relay driving" ? "relay" : "driver"}`;
    const nStudy = DS.meta.scenarios.length, scs = DS.meta.scenarios.concat(mapOwn());
    for (const [k, s] of scs.entries()) {
      const id = plain(s.id), type = s.own ? (s.own === "saved" ? "saved scenario" : "current setup") : "study scenario";
      const allScRows = selRows(DS, s, { density: s.application === "Fuel Tanker" ? "weight" : S.density, success: S.success });
      const rows = allScRows.filter((r) => pts.includes(r.pt) && pws.includes(r.pw));
      const scP = (S.tcoMode === "tatco" && S.tatcoLabMode === "hour") ? p : Object.assign({}, p, resolveTcoFor(s, allScRows));
      const cfgs = T.configs(DS, rows, scP);
      const zr = [], tr = [];
      if (!cfgs.length) { gone.push(k); csv.push({ scenario: s.id, type, year: s.year, carbon_price: "", powertrain: "no data" }); }
      for (const t of taus) {
        const w = cfgs.length ? T.winner(cfgs, t) : null;
        if (!w) { zr.push(null); tr.push(`<b>${id}</b> · ${what(s)}<br>No data: no simulated truck matches this scenario`); continue; }
        const lab = ptLab(w.c.pt, w.c.pw);
        if (!labels.includes(lab)) labels.push(lab);
        zr.push(labels.indexOf(lab));
        tr.push(`<b>${id}</b> · ${what(s)}<br>At $${t}/t: ${lab}<br><i>${ptDesc(w.c.pt, w.c.pw)}</i><br>${w.c.range} mi · GC-TCO ${w.v.toFixed(M.dCost)} ${M.cost}`);
        out.push({ scenario: s.id, type, year: s.year, carbon_price: t, powertrain: w.c.pt, pathway: w.c.pw, range_mi: w.c.range, gc_tco: w.v, unit: M.cost });
        csv.push(out[out.length - 1]);
      }
      z.push(zr); text.push(tr);
    }
    LAST.map = csv;
    const colors = labels.map((l) => { const c = out.find((o) => ptLab(o.powertrain, o.pathway) === l); return T.colorFor(DS.meta, c.powertrain, c.pathway); });
    const n = Math.max(labels.length, 1);
    const cs = labels.length ? colors.flatMap((c, i) => [[i / n, c], [(i + 1) / n, c]]) : [[0, "#ddd"], [1, "#ddd"]];
    const short = (t, n = narrow ? 16 : 26) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
    const ylab = scs.map((s) => `${s.own ? `<b>${plain(short(s.id))}</b>` : s.id} · ${narrow ? s.year : what(s)}`);
    const nOwn = scs.length - nStudy, ys = scs.map((_, i) => i); // rows by number: two scenarios may have the same label
    $("mapChart").style.height = nOwn ? (window.innerWidth < 760 ? 520 : 600) * (scs.length + 2) / (nStudy + 2) + "px" : "";
    plot("mapChart", [{ type: "heatmap", z, x: taus, y: ys, text, hoverinfo: "text", colorscale: cs, zmin: -0.5, zmax: n - 0.5, showscale: false, xgap: 1, ygap: 2 }],
      baseLayout({ xaxis: { title: { text: `Carbon price (${usd()} per t CO₂e)` }, dtick: narrow ? 50 : 20 }, yaxis: { range: [scs.length - 0.5, -0.5], tickvals: ys, ticktext: ylab, showgrid: false, zeroline: false, automargin: true, tickfont: { family: "IBM Plex Mono, monospace", size: 11.5 } },
        margin: { l: 10, r: 10, t: 10, b: 60 },
        shapes: [{ type: "line", x0: S.tau, x1: S.tau, yref: "paper", y0: 0, y1: 1, line: { color: "#fff", width: 2, dash: "dot" } }]
          .concat(nOwn ? [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: nStudy - 0.5, y1: nStudy - 0.5, line: { color: "#1b2129", width: 2.5 } }] : []),
        annotations: gone.map((k) => ({ xref: "paper", x: 0.5, y: k, text: narrow ? "No data" : "No data: no simulated truck matches this scenario", showarrow: false, font: { size: 11.5, color: "#6b7480" } })) }));
    $("mapCap").textContent = (S.hidePw.includes("RNG (Dairy Manure)") ? "" : "Dairy-manure RNG is included here; the article leaves it out of its carbon-price figures, because the credit for avoided manure methane alone sets its result. Hide it under Powertrains and pathways shown to match the article. ") + `${nOwn ? `Below the line: ${[scs.some((s) => s.own === "current") ? "the current setup" : "", scs.some((s) => s.own === "saved") ? "the scenarios saved in this browser" : ""].filter(Boolean).join(" and ")}. ` : "Scenarios saved in Step 1, and a current setup that is not a study scenario, are added below the study scenarios. "}Every row uses the current prices, wages and other settings, with the freight density and technology outlook chosen on the left (tankers always fill by weight). Only the truck and its operation come from a saved scenario; its stored settings are not used here.`;
    $("mapLegend").innerHTML = labels.map((l, i) => {
      const c = out.find((o) => ptLab(o.powertrain, o.pathway) === l);
      const tip = c ? ptFullTip(c.powertrain, c.pathway) : l;
      return `<span data-tip="${esc(tip)}" tabindex="0"><i style="background:${colors[i]}"></i>${l}</span>`;
    }).join("");
  }

  /* ---------------- metric bridge (Figure 9 of the article, applied to the scenarios chosen here) ----------------
     The four steps use the same TCO equation as the "TCO equation" controls:
       1  $/mi at the U.S. fleet-average annual mileage of the duty cycle, labor paid per mile at the diesel rate
       2  $/ton-mi: step 1 divided by each truck's delivered payload per mile
       3  TA-TCO with each truck's own cycle time and annual mileage, labor still paid per mile at the diesel rate
       4  TA-TCO with labor paid per on-duty hour (the study metric)
     Each powertrain is taken at its least-cost pathway and design range at each step; the cost gap to DICET is
     100 (c_k / c_k,DICET - 1), and the steps' differences split the gap into payload (1->2), cycle time and annual
     mileage (2->3) and hourly labor (3->4). Ranking is on cost alone (no carbon price), as in the article. */
  const BR_STEPS = ["1. $/mile", "2. $/ton-mile", "3. TA-TCO, per-mile labor", "4. TA-TCO, hourly labor"];
  const BR_STEPS_SHORT = ["1. $/mi (fleet-average VMT)", "2. $/ton-mi (delivered payload)", "3. + own cycle time & annual miles", "4. + hourly labor (TA-TCO)"];
  const BR_MECH = [["Payload (ton-miles per mile)", "#2F4858"], ["Cycle time and annual miles", "#8FB1CC"], ["Hourly labor", "#D9B45A"]];
  const sameScen = (a, b) => ["table", "year", "duty_cycle", "application", "logistics_model", "cab_type", "human_role", "overnight_rest"].every((k) => String(a[k]) === String(b[k]));
  function bridgeScenarios() {
    const cur = scen(), all = DS.meta.scenarios;
    const hit = all.find((x) => sameScen(x, cur));
    const curS = Object.assign({}, cur, { id: hit ? hit.id : (S.name || "Current") });
    const set = S.brSet || "cur";
    if (set === "class") return all.filter((x) => x.table === cur.table && x.application === cur.application);
    if (set === "main") return all.filter((x) => /^S\d+$/.test(x.id));
    if (set === "all") return all.slice();
    if (set === "pick") { const ids = S.brPick || []; const l = all.filter((x) => ids.includes(x.id)); return l.length ? l : [curS]; }
    if (set === "paper") { // the article's 48 cases: S1-S14 x cube-out/weight-out (tankers weight-out) x No Program/Program Success
      const out = [];
      for (const x of all.filter((y) => /^S\d+$/.test(y.id)))
        for (const d of x.application === "Fuel Tanker" ? ["weight"] : ["cube", "weight"])
          for (const sp of ["np", "ps"]) out.push(Object.assign({}, x, { caseId: `${x.id}${x.application === "Fuel Tanker" ? "" : d === "cube" ? "c" : "w"}-${sp.toUpperCase()}`, density: d, success: sp, paper: true }));
      return out;
    }
    return [curS];
  }
  // the article's main-text trucks and core pathways (APEN_revision/model_v2/truck_set.py, PLOT_ORDER;
  // batchY/rebuild_original_style_extras.py CORE_PATHWAYS)
  const BR_MAIN = T.MAIN_PT;
  const BR_CORE_PW = ["Diesel (AEO)", "Electricity (US grid avg)", "Diesel + Grid Electricity", "Gray Methanol", "Bio-Methanol", "E-Methanol",
    "SMR (Grey)", "SMR + CCS (Blue)", "Electrolysis (Green)", "CNG (Fossil NA)", "RNG (Landfill Gas)", "RNG (Dairy Manure)",
    "Gray Ammonia", "Blue Ammonia", "Green Ammonia"];
  // the article's rule: each powertrain on its median pathway (v110; Fuel pathway setting), weighted median over the rows of a design range, then the least-cost range
  // v109: with the pathway setting off the study default, each truck keeps the rows of its one pathway (chosen at each step)
  function pooledBest(rows, pk) {
    const pp = T.withDefaults(DS.meta, pk), g = new Map(), one = pp.pwMode !== "median";
    if (one) { const by = new Map(); for (const r of rows) { if (!by.has(r.pt)) by.set(r.pt, []); by.get(r.pt).push(r); } rows = [...by].flatMap(([pt, rs]) => T.pwSelect(DS.meta, pt, rs, pp)); }
    for (const r of rows) { const k = r.pt + "|" + r.rng; if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
    const best = {};
    for (const [k, rs] of g) {
      const ta = T.wmedian(rs.map((r) => T.rowCost(DS.meta, r, pp, pp.priceCase).total), rs.map((r) => r.n));
      const pt = rs[0].pt;
      if (!best[pt] || ta < best[pt].ta) best[pt] = { key: k, pt, pw: null, pwSel: one && rs.every((r) => r.pw === rs[0].pw) && pt !== "BET" ? rs[0].pw : null, range: rs[0].rng, ta, shown: true };
    }
    return best;
  }
  const scenShort = (s) => `${s.year} · ${s.table === "C8" ? (s.application === "Fuel Tanker" ? "C8 tanker" : "C8 van") : "C7 box"} · ${DUTY_LABEL[s.duty_cycle] || s.duty_cycle} · ${s.human_role === "Driverless" ? "driverless" : s.human_role === "Relay driver" ? "relay" : "driver"}`;
  function bridgeCase(s) {
    const pts = s.paper ? BR_MAIN.slice() : T.PT_ORDER.filter((x) => !S.hidePt.includes(x));
    const pws = s.paper ? BR_CORE_PW.slice() : DS.levels.pw.filter((w) => !S.hidePw.includes(w));
    let all = selRows(DS, s, { density: s.application === "Fuel Tanker" ? "weight" : (s.density || S.density), success: s.success || S.success });
    if (s.paper) all = all.filter((r) => pts.includes(r.pt) && pws.includes(r.pw));
    const dslRows = all.filter((r) => r.pt === "DICET");
    const rows = all.filter((r) => (pts.includes(r.pt) && pws.includes(r.pw)) || r.pt === "DICET");
    if (!rows.length || !dslRows.length) return null;
    const p = params(s, all), lit = LIT_VMT[s.duty_cycle] || 70000, dsl = dslLabPerMiFor(all);
    const P = [
      { tcoMode: "mile", fixedVmt: lit, dslLabPerMi: dsl, stdPayMode: "delivered", stdPayTons: null, tatcoLabMode: "hour" },
      { tcoMode: "payload", fixedVmt: lit, dslLabPerMi: dsl, stdPayMode: "delivered", stdPayTons: null, tatcoLabMode: "hour" },
      { tcoMode: "tatco", tatcoLabMode: "permile", dslLabPerMi: dsl, fixedVmt: null },
      { tcoMode: "tatco", tatcoLabMode: "hour", dslLabPerMi: null, fixedVmt: null },
    ].map((o) => Object.assign({}, p, o, { carbonPrice: 0 }));
    const steps = P.map((pk) => {
      if (s.paper) {
        const best = pooledBest(rows, pk), ref = best.DICET ? best.DICET.ta : NaN;
        let win = null;
        for (const c of Object.values(best)) { c.gap = 100 * (c.ta / ref - 1); if (!win || c.ta < win.ta) win = c; }
        return { best, win };
      }
      const best = {};
      for (const c of T.configs(DS, rows, pk)) {
        const shown = c.pt === "DICET" ? (pts.includes("DICET") && pws.includes(c.pw)) : true;
        const b = best[c.pt];
        if (!b || c.ta < b.ta) best[c.pt] = Object.assign({}, c, { shown });
        else if (c.ta === b.ta && shown) best[c.pt].shown = true;
      }
      const ref = best.DICET ? best.DICET.ta : NaN;
      let win = null;
      for (const c of Object.values(best)) if ((c.pt !== "DICET" || pts.includes("DICET")) && (!win || c.ta < win.ta)) win = c;
      for (const c of Object.values(best)) c.gap = 100 * (c.ta / ref - 1);
      return { best, win };
    });
    return { s, steps };
  }
  function bridgePickUi() {
    const box = $("brPick");
    if (!box) return;
    box.hidden = (S.brSet || "cur") !== "pick";
    if (box.hidden) return;
    const ids = S.brPick || [];
    box.innerHTML = DS.meta.scenarios.map((x) => `<label class="br-chip"><input type="checkbox" value="${esc(x.id)}"${ids.includes(x.id) ? " checked" : ""}> <b>${esc(x.id)}</b> <span>${esc(scenShort(x))}</span></label>`).join("");
  }
  function drawBridge() {
    bridgePickUi();
    const cases = bridgeScenarios().map(bridgeCase).filter(Boolean);
    if (!cases.length) { for (const id of ["brSankey", "brGap", "brMech"]) empty(id, "No simulated trucks match this selection."); $("brTable").innerHTML = ""; LAST.bridge = []; return; }
    const out = [];
    for (const c of cases) c.steps.forEach((st, k) => { for (const b of Object.values(st.best)) out.push({ scenario: c.s.caseId || c.s.id, density: c.s.density || S.density, outlook: c.s.success || S.success, step: k + 1, step_name: BR_STEPS[k], powertrain: b.pt, pathway: b.pw || b.pwSel || (S.pwMode === "median" && b.pt !== "BET" ? "all pathways (median)" : b.pt === "BET" ? "grid electricity" : "median of the core pathways (chosen pathway not available)"), range_mi: b.range, cost: b.ta, unit: k === 0 ? "USD/mi" : "USD/ton-mi", gap_to_DICET_pct: b.gap, least_cost: st.win && st.win.key === b.key ? 1 : 0 }); });
    LAST.bridge = out;
    // (a) least-cost truck at each step, one row per scenario
    const cell = (st, prev, k) => {
      const w = st.win; if (!w) return "<td>–</td>";
      const sw = prev && prev.win && prev.win.pt !== w.pt;
      const unit = k === 0 ? "$/mi" : "$/ton-mi";
      const wp = w.pw || w.pwSel;
      const tip = `${wp ? ptFullTip(w.pt, wp) : T.PT_LABEL[w.pt] + ", " + pwPoolText()} · ${w.range} mi · ${w.ta.toFixed(k === 0 ? 3 : 4)} ${unit}`;
      return `<td class="${sw ? "sw" : ""}" data-tip="${esc(tip)}" tabindex="0"><i style="background:${T.colorFor(DS.meta, w.pt, w.pw)}"></i>${esc(ptLab(w.pt, wp))}${sw ? ' <span class="br-sw">switch</span>' : ""}</td>`;
    };
    $("brTableSum").textContent = `Least-cost powertrain in each ${cases[0].s.paper ? "case" : "scenario"} (${cases.length})`;
    $("brTableDet").open = cases.length <= 8;
    $("brTable").innerHTML = `<table class="br-tab"><thead><tr><th>Scenario</th>${BR_STEPS_SHORT.map((t) => `<th>${esc(t)}</th>`).join("")}</tr></thead><tbody>` +
      cases.map((c) => `<tr><th><b>${esc(c.s.caseId || c.s.id)}</b><span>${esc(scenShort(c.s))}${c.s.paper ? esc(` · ${c.s.density === "cube" ? "cube-out" : "weight-out"} · ${c.s.success === "np" ? "No Program" : "Program Success"}`) : ""}</span></th>${c.steps.map((st, k) => cell(st, c.steps[k - 1], k)).join("")}</tr>`).join("") + "</tbody></table>";
    // Sankey of the least-cost powertrain through the steps (needs two or more scenarios to be informative)
    if (cases.length >= 2) {
      const nodes = [], idx = new Map(), cnt = new Map();
      const key = (k, pt) => k + "|" + pt;
      cases.forEach((c) => c.steps.forEach((st, k) => { if (st.win) cnt.set(key(k, st.win.pt), (cnt.get(key(k, st.win.pt)) || 0) + 1); }));
      const N = cases.length, gapY = 0.04;
      for (let k = 0; k < 4; k++) {
        const here = T.PT_ORDER.filter((pt) => cnt.has(key(k, pt)));
        const tot = here.reduce((a, pt) => a + cnt.get(key(k, pt)), 0) || 1;
        const span = 1 - gapY * Math.max(0, here.length - 1);
        let y = 0;
        for (const pt of here) {
          const h = span * cnt.get(key(k, pt)) / tot;
          idx.set(key(k, pt), nodes.length);
          nodes.push({ label: `${T.PT_LABEL[pt]} (${cnt.get(key(k, pt))})`, color: T.colorFor(DS.meta, pt), x: 0.001 + k * 0.998 / 3, y: Math.min(0.999, Math.max(0.001, y + h / 2)) });
          y += h + gapY;
        }
      }
      const links = new Map();
      cases.forEach((c) => { for (let k = 0; k < 3; k++) { const a = c.steps[k].win, b = c.steps[k + 1].win; if (!a || !b) continue;
        const lk = `${key(k, a.pt)}>${key(k + 1, b.pt)}`; const L = links.get(lk) || { s: idx.get(key(k, a.pt)), t: idx.get(key(k + 1, b.pt)), v: 0, ids: [], sw: a.pt !== b.pt, pt: b.pt };
        L.v++; L.ids.push(c.s.caseId || c.s.id); links.set(lk, L); } });
      const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
      const Ls = [...links.values()];
      plot("brSankey", [{ type: "sankey", arrangement: "fixed", valueformat: "d", valuesuffix: " scenarios",
        node: { label: nodes.map((n) => n.label), color: nodes.map((n) => n.color), x: nodes.map((n) => n.x), y: nodes.map((n) => n.y), pad: 14, thickness: 18, line: { width: 0 },
          hovertemplate: "%{label}<extra></extra>" },
        link: { source: Ls.map((l) => l.s), target: Ls.map((l) => l.t), value: Ls.map((l) => l.v),
          color: Ls.map((l) => l.sw ? hexA(T.colorFor(DS.meta, l.pt), 0.55) : "rgba(160,166,174,0.28)"),
          customdata: Ls.map((l) => l.ids.join(", ")), hovertemplate: "%{customdata}<extra></extra>" } }],
        baseLayout({ margin: { l: 10, r: 10, t: 34, b: 10 },
          annotations: BR_STEPS.map((t, k) => ({ text: `<b>${t}</b>`, x: k / 3, xanchor: k === 0 ? "left" : k === 3 ? "right" : "center", y: 1.07, yref: "paper", xref: "paper", showarrow: false, font: { size: 12 } })) }));
      $("brSankeyWrap").hidden = false;
    } else { Plotly.purge($("brSankey")); $("brSankeyWrap").hidden = true; }
    // (b) cost gap to DICET at each step: median across the scenarios, range as a band in the hover
    const pts = T.PT_ORDER.filter((pt) => cases.some((c) => c.steps[3].best[pt]) && (pt === "DICET" || !S.hidePt.includes(pt)));
    const med = (a) => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); if (!v.length) return NaN; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
    const many = cases.length > 1;
    const gapTr = pts.map((pt) => {
      const per = [0, 1, 2, 3].map((k) => cases.map((c) => (c.steps[k].best[pt] || {}).gap).filter(Number.isFinite));
      const y = per.map(med);
      const lo = per.map((v) => (v.length ? Math.min(...v) : NaN)), hi = per.map((v) => (v.length ? Math.max(...v) : NaN));
      const col = T.colorFor(DS.meta, pt);
      return { type: "scatter", mode: "lines+markers", name: T.PT_LABEL[pt], x: BR_STEPS, y, line: { color: col, width: pt === "DICET" ? 1.5 : 2.6, dash: pt === "DICET" ? "dash" : "solid" },
        marker: { size: 8, color: col, line: { color: "#fff", width: 1 } },
        customdata: y.map((_, k) => [lo[k], hi[k], per[k].length]),
        hovertemplate: `<b>${T.PT_LABEL[pt]}</b><br>%{x}<br>${many ? "median " : ""}%{y:+.1f}% vs DICET` + (many ? "<br>range %{customdata[0]:+.1f}% to %{customdata[1]:+.1f}% (%{customdata[2]} scenarios)" : "") + "<extra></extra>" };
    });
    const XT = ["Step 1<br>$/mile", "Step 2<br>$/ton-mile", "Step 3<br>TA-TCO,<br>per-mile labor", "Step 4<br>TA-TCO,<br>hourly labor"];
    for (const t of gapTr) t.x = XT;
    plot("brGap", gapTr, baseLayout({ margin: { l: 70, r: 30, t: 10, b: 80 }, yaxis: { title: { text: `Cost gap to DICET (%${many ? ", median" : ""})` }, ticksuffix: "%", zeroline: true, zerolinecolor: "#9aa1aa" },
      xaxis: { tickfont: { size: 11.5 }, tickangle: 0 } }));
    // (c) change in the gap contributed by each step
    const nd = pts.filter((pt) => pt !== "DICET");
    const mechTr = BR_MECH.map(([name, col], m) => {
      const per = nd.map((pt) => cases.map((c) => { const a = (c.steps[m].best[pt] || {}).gap, b = (c.steps[m + 1].best[pt] || {}).gap; return b - a; }).filter(Number.isFinite));
      const x = per.map(med), lo = per.map((v) => (v.length ? Math.min(...v) : NaN)), hi = per.map((v) => (v.length ? Math.max(...v) : NaN));
      return { type: "bar", orientation: "h", name, y: nd.map((pt) => T.PT_LABEL[pt]), x, marker: { color: col },
        error_x: many ? { type: "data", symmetric: false, array: x.map((v, i) => hi[i] - v), arrayminus: x.map((v, i) => v - lo[i]), color: "#4b5563", thickness: 1.2, width: 3 } : { visible: false },
        customdata: x.map((_, i) => [lo[i], hi[i]]),
        hovertemplate: `<b>%{y}</b><br>${name}: ${many ? "median " : ""}%{x:+.1f} pp` + (many ? "<br>range %{customdata[0]:+.1f} to %{customdata[1]:+.1f} pp" : "") + "<extra></extra>" };
    });
    plot("brMech", mechTr, baseLayout({ barmode: "group", margin: { l: 110, r: 20, t: 10, b: 60 }, yaxis: { autorange: "reversed", automargin: true },
      xaxis: { title: { text: "Change in cost gap to DICET (percentage points)" }, ticksuffix: "", zeroline: true, zerolinecolor: "#111827" },
      legend: { orientation: "h", y: 1.02, yanchor: "bottom", x: 0 } }));
    const nSw = cases.filter((c) => c.steps[0].win && c.steps[3].win && c.steps[0].win.pt !== c.steps[3].win.pt).length;
    const paper = cases[0].s.paper;
    $("brSummary").innerHTML = (paper ? `The article's metric-bridge cases (Figure 9): S1–S14 with cube-out and weight-out freight (tankers weight-out) under both technology outlooks, the ten main-text powertrains and their core pathways, each powertrain ${S.pwMode === "best" ? "at its lowest-cost pathway" : S.pwMode === "pick" ? "on the pathway chosen for its fuel" : S.pwMode === "median" ? "the component-wise median over its pathways" : "on the median pathway of its fuel"} at its least-cost design range. Your price, labor, pathway and economic settings apply; the density and outlook controls on the left do not. ` : "") +
      `<b>${cases.length}</b> ${paper ? "case" : "scenario"}${cases.length > 1 ? "s" : ""}; the least-cost powertrain at step 4 differs from step 1 in <b>${nSw}</b>.` +
      ` Steps 1 and 2 use ${cases.length > 1 ? "each duty cycle's" : "the duty cycle's"} U.S. fleet-average annual mileage (30,000 mi local, 70,000 mi regional, 110,000 mi long-haul).`;
  }
  function initBridge() {
    const sel = $("brSet");
    if (!sel) return;
    sel.value = S.brSet || "cur";
    sel.addEventListener("change", () => {
      S.brSet = sel.value;
      if (S.brSet === "pick" && !(S.brPick || []).length) { const b = bridgeScenarios(); S.brPick = DS.meta.scenarios.filter((x) => b.some((y) => y.id === x.id)).map((x) => x.id); if (!S.brPick.length) S.brPick = ["S5"]; }
      syncUi(); calculate();
    });
    $("brPick").addEventListener("change", (e) => {
      if (!e.target.matches("input[type=checkbox]")) return;
      S.brPick = [...$("brPick").querySelectorAll("input:checked")].map((i) => i.value);
      writeHash(); calculate();
    });
  }

  /* ---------------- decision analysis: GHG abatement cost, break-even, sensitivity, Monte Carlo, fleet (js/sens.js) ---------------- */
  const EMITS_MORE = "–";
  // abatement cost of every powertrain and pathway against the diesel truck, at each one's cheapest design range
  function drawAbatement(rows, p) {
    const M = activeMetric(), pp = T.withDefaults(DS.meta, p);
    const dr = selRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success, pts: ["DICET"], pathways: ["Diesel (AEO)"], range: S.range });
    const best = (cs) => { const m = new Map(); for (const c of cs) { const k = c.pt + "|" + c.pw; if (!m.has(k) || c.ta < m.get(k).ta) m.set(k, c); } return m; };
    const ref = [...best(T.configs(DS, dr, pp)).values()][0];
    if (!ref) { LAST.abate = []; $("abTable").innerHTML = ""; return empty("abChart", "The diesel truck (DICET) was not simulated for this selection."); }
    const G = (c) => (c.cghg != null ? c.cghg : c.ghg);
    const L = [...best(T.configs(DS, rows, pp)).values()].filter((c) => !(c.pt === "DICET" && c.pw === "Diesel (AEO)")).map((c) => {
      const dC = c.ta - ref.ta, dG = G(ref) - G(c), v = dG > 1e-9 ? dC / dG * 1e6 : null;
      return { c, dC, dG, v, g: dG <= 1e-9 ? 2 : dC <= 0 ? 0 : 1, lab: ptLab(c.pt, c.pw) };
    }).sort((a, b) => a.g - b.g || (a.g === 0 ? b.dG - a.dG : a.g === 1 ? a.v - b.v : a.dG < b.dG ? 1 : -1));
    const GN = ["Cost-saving abatement", "Abatement at additional cost", "Emissions higher than diesel"];
    LAST.abate = L.map((x) => ({ powertrain: x.c.pt, pathway: x.c.pw, range_mi: x.c.range, group: GN[x.g], cost_difference: x.dC, cost_unit: M.cost, ghg_reduction: x.dG, ghg_unit: M.ghg, abatement_cost_usd_per_t: x.g === 1 ? x.v : "" }));
    if (!L.length) { $("abTable").innerHTML = ""; return empty("abChart", "Select at least one powertrain other than diesel."); }
    const cap = 1000, sh = L.filter((x) => x.g < 2), col = (x) => T.colorFor(DS.meta, x.c.pt, x.c.pw);
    if (!sh.length) empty("abChart", "No powertrain or pathway reduces emissions relative to diesel.");
    else {
      $("abChart").style.height = Math.max(220, 26 * sh.length + 90) + "px";
      const pos = sh.filter((x) => x.g === 1), top = Math.min(cap, Math.max(100, S.tau, ...pos.map((x) => x.v)));
      const xv = (x) => (x.g === 0 ? 0 : Math.min(x.v, cap));
      plot("abChart", [{ type: "bar", orientation: "h", y: sh.map((x) => x.lab), x: sh.map(xv), marker: { color: sh.map(col) }, cliponaxis: false,
        text: sh.map((x) => (x.g === 0 ? "cost-saving" : `$${fmt(x.v, 0)}${x.v > cap ? " (off scale)" : ""}`)), textposition: "outside", textfont: { color: sh.map((x) => (x.g === 0 ? "#166534" : "#1b2129")), size: 12 },
        customdata: sh.map((x) => [x.dC, x.dG, x.c.range, x.g === 0 ? "cost-saving" : "$" + fmt(x.v, 0) + "/t CO₂e", 100 * x.dG / G(ref)]),
        hovertemplate: `<b>%{y}</b> (%{customdata[2]} mi)<br>Abatement cost: %{customdata[3]}<br>Cost difference: %{customdata[0]:+.${M.dCost}f} ${M.cost}<br>Emission reduction: %{customdata[1]:.${M.dGhg}f} ${M.ghg} (%{customdata[4]:.0f}%)<extra></extra>` }],
      baseLayout({ margin: { l: 10, r: 60, t: S.tau > 0 ? 24 : 10, b: 55 }, yaxis: { autorange: "reversed", automargin: true }, xaxis: { title: { text: `Abatement cost (${usd()} per t CO₂e)` }, gridcolor: "#ece8df", zeroline: true, zerolinecolor: "#9aa1aa", range: [0, top * 1.15] },
        shapes: S.tau > 0 ? [{ type: "line", x0: S.tau, x1: S.tau, yref: "paper", y0: 0, y1: 1, line: { color: "#0d5566", width: 1.5, dash: "dot" } }] : [],
        annotations: S.tau > 0 ? [{ x: S.tau, yref: "paper", y: 1, text: `carbon price $${S.tau}/t`, showarrow: false, xanchor: "left", yanchor: "bottom", font: { size: 11.5, color: "#0d5566" } }] : [] }));
    }
    let g = -1;
    $("abTable").innerHTML = `<thead><tr><th>Powertrain, pathway</th><th>Range</th><th class="n">Cost difference, ${M.cost}</th><th class="n">Emission reduction, g${M.perUnit}</th><th class="n">Reduction</th><th class="n">Abatement cost, $/t CO₂e</th></tr></thead><tbody>` +
      L.map((x) => `${x.g !== g ? `<tr class="grp"><td colspan="6">${GN[(g = x.g)]}</td></tr>` : ""}<tr><td><span class="dot" style="background:${col(x)}"></span>${esc(x.lab)}</td><td>${x.c.range} mi</td><td class="n">${sgn(x.dC, M.dCost)}</td><td class="n">${fmt(x.dG, M.dGhg).replace("-", "−")}</td><td class="n">${fmt(100 * x.dG / G(ref), 0).replace("-", "−")}%</td><td class="n">${x.g === 0 ? "cost-saving" : x.g === 1 ? fmt(x.v, 0) : EMITS_MORE}</td></tr>`).join("") + "</tbody>";
    $("abCap").textContent = `Reference: ${ptLab(ref.pt, ref.pw)}, ${ref.range} mi, ${fmt(ref.ta, M.dCost)} ${M.cost} and ${fmt(G(ref), M.dGhg)} ${M.ghg}; emission boundary: ${CB_LONG[S.carbonBasis] || CB_LONG.c2g}. Abatement cost = cost difference ÷ emission reduction, before any carbon price. Options that reduce both cost and emissions are listed first, by emission reduction, without a value: a negative abatement cost does not rank options correctly. Options with higher emissions than diesel have no abatement cost.`;
    annotateAcronyms($("abTable")); annotateAcronyms($("abCap"));
  }
  const sgn = (v, d) => { if (!Number.isFinite(v)) return "–"; const t = fmt(Math.abs(v), d); return (Number(t.replace(/,/g, "")) === 0 ? "" : v > 0 ? "+" : "−") + t; };

  const AN_DEF = DEFAULT.an, FL_DEF = DEFAULT.fleet;
  // settings from links are not trusted
  function cleanDecision() {
    const a = Object.assign({}, AN_DEF, S.an || {}), f = Object.assign({}, FL_DEF, S.fleet || {}), str = (v, d) => (typeof v === "string" ? v : d);
    const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) && v !== "" && v != null ? Math.max(lo, Math.min(hi, Number(v))) : d);
    S.an = { a: str(a.a, AN_DEF.a), b: str(a.b, AN_DEF.b), mode: a.mode === "pct" ? "pct" : "si", pct: num(a.pct, 1, 90, AN_DEF.pct), n: Math.round(num(a.n, 100, 2000, AN_DEF.n)), sp: STA.some((x) => x.k === a.sp) ? a.sp : "all", mc: cleanMc(a.mc) };
    S.fleet = { a: str(f.a, FL_DEF.a), b: str(f.b, FL_DEF.b), n: Math.round(num(f.n, 1, 100000, FL_DEF.n)), disc: f.disc === true };
  }
  // user ranges and distributions of the Monte Carlo analysis (js/sens.js mcClean); settings equal to the SI range are dropped
  function cleanMc(m) {
    const N = window.SENS, o = {};
    if (!N || !m || typeof m !== "object") return o;
    for (const k of Object.keys(m)) {
      const d = N.BY[k];
      if (!d || !N.MC_LIST.includes(d)) continue;
      const c = N.mcClean(d, m[k], S.duty);
      if (c && JSON.stringify(c) !== JSON.stringify(N.mcClean(d, N.mcDefault(d, S.duty), S.duty))) o[k] = c;
    }
    return o;
  }
  const econNow = (k) => { const d = ECON.find((x) => x.k === k); return S.econ[k] != null ? toModel(d, S.econ[k]) : d.meta(DS.meta); };
  // the current settings as an input of js/sens.js (o: overrides of the cost parameters)
  function sensEnv(rows, p, o) {
    const lim = staOn(), keep = lim ? (a) => stationOk(a, S.sta) : null, base = (lim ? rowsNow({ all: true }) : rows).map((r) => r._o || r);
    const env = { keep, meta: DS.meta, spec: opsSpec(), p: T.withDefaults(DS.meta, Object.assign({}, p, o || {})), V0: OPSV, groups: T.optionRows(base, T.withDefaults(DS.meta, Object.assign({}, p, o || {}))), range: S.range, rates: window.SENS_RATES,
      econ: { disc: userDisc(), gamma: econNow("rvGamma"), ins: econNow("ins"), mr: econNow("mrMult") }, duty: S.duty, isA: () => false };
    if (OPSV) for (const [k, g] of env.groups) { const q = g.filter((r) => !OPSV(r).opsNA); if (!q.length) env.groups.delete(k); else if (q.length < g.length) env.groups.set(k, q); }
    if (lim) for (const [k, g] of env.groups) if (!keep(OPSV ? g.map(OPSV) : g).length) env.groups.delete(k); // infeasible at this station spacing
    return env;
  }
  const optPts = (env) => [...env.groups.keys()].filter((k) => !k.includes("|"));
  // powertrains are compared on one pathway each (Fuel pathway setting): name the lowest-cost pathway where it is another powertrain's
  function pathNote(base, M) {
    const all = [...base.keys()].filter((k) => !k.startsWith("MY")), low = (l) => l.reduce((x, k) => (x == null || base.get(k).total < base.get(x).total ? k : x), null);
    const pt = low(all.filter((k) => !k.includes("|"))), pw = low(all.filter((k) => k.includes("|")));
    return pt && pw && pw.split("|")[0] !== pt ? ` Each powertrain is compared ${pwPoolText()}. The lowest-cost single pathway is ${esc(optLab(pw))} (${fmt(base.get(pw).total, M.dCost)} ${M.cost}); select a pathway to compare it directly.` : "";
  }
  const optLab = (k) => { const [pt, pw] = k.split("|"); return ptLab(pt, pw); };
  // pathways of one powertrain are offered one by one when it has several
  function fillOptions(el, env, val, lead) {
    const pts = T.PT_ORDER.filter((x) => env.groups.has(x)), pws = [...env.groups.keys()].filter((k) => k.includes("|")).sort((a, b) => T.PT_ORDER.indexOf(a.split("|")[0]) - T.PT_ORDER.indexOf(b.split("|")[0]));
    const op = (k) => `<option value="${esc(k)}"${k === val ? " selected" : ""}>${esc(optLab(k))}</option>`;
    el.innerHTML = (lead ? `<option value="least"${val === "least" ? " selected" : ""}>${lead}</option>` : "") + `<optgroup label="Powertrains">${pts.map(op).join("")}</optgroup><optgroup label="Powertrains by energy pathway">${pws.map(op).join("")}</optgroup>`;
    if (!el.value) el.selectedIndex = 0;
  }
  // the truck and the reference chosen, with stand-ins when a choice is not in the current selection
  function pairOf(env, base, want, ref) {
    const pts = optPts(env).filter((k) => base.has(k)), by = [...pts].sort((x, y) => base.get(x).total - base.get(y).total);
    const a = base.has(want) ? want : want !== "least" && pts.includes("BET") ? "BET" : by.find((k) => k !== ref) || by[0];
    const least = by.find((k) => k !== a.split("|")[0]) || null, b = ref !== "least" && base.has(ref) && ref !== a ? ref : least;
    return { a, b, shown: ref !== "least" && b === ref ? ref : "least" };
  }
  // current value of a sensitivity input in its own unit: [[low, high], text(value)], or null (shown as % of the current value)
  function inputValue(d, recs, flowA) {
    const span = (vs) => { const v = vs.filter((x) => Number.isFinite(x) && x > 0); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
    const at = (vs, f) => { const s = span(vs); return s ? [s, f] : null; };
    const usd = (n) => (v) => `$${fmt(v, n)}`, per = (n, u) => (v) => `$${fmt(v, n)}/${u}`;
    const fam = (r) => T.fuelFamily(T.basePt(r)), pr = recs.filter((r) => d.fam === fam(r) && !r.fpx);
    const priceOf = (kwh) => (r) => { const k = T.priceSeries(r); return k && !(OWN_DELIV && OWN_DELIV[r.pw]) ? paperPrice({ series: k, kwh }, S.year, S.priceCase) * T.fuelMult({ mult: multipliers() }, r) : NaN; };
    if (d.k === "diesel") return at(pr.map(priceOf(37.95)), per(2, "gal"));
    if (d.k === "cng") return at(pr.map(priceOf(37.95)), per(2, "DGE"));
    if (d.k === "meoh") return at(pr.map(priceOf(5.53 * MEOH_KG_PER_GAL)), per(2, "gal"));
    if (d.k === "nh3") return at(pr.map(priceOf(5179.444)), per(0, "t"));
    if (d.k === "elec") { const e = PRICES.find((x) => x.k === "electricity"), m = multipliers().electricity; return at([paperPrice(e, S.year, S.priceCase) * (m || 1)], (v) => `$${fmt(v, 3)}/kWh`); }
    if (d.k === "h2") return at(pr.map(priceOf(H2_KWH_PER_KG)), per(2, "kg"));
    if (/^h2[pds]$/.test(d.k)) {
      if (pr.some((r) => (OWN_DELIV && OWN_DELIV[r.pw]) || T.fuelMult({ mult: multipliers() }, r) !== 1)) return null;
      return at(pr.map((r) => { const x = window.SENS.h2At(DS.meta, r, S.year, CASE_IX[S.priceCase]); return x && x[d.k[2]]; }), per(2, "kg"));
    }
    if (d.k === "price") return flowA ? [[flowA.buy, flowA.buy], usd(0)] : null;
    if (d.x) {
      const ds = recs.map((r) => [designFor(r), r.pt]).filter((x) => x[0]);
      if (d.x === "b") return at(ds.map(([q]) => (q.size.battery_kwh > 0 && q.msrp.battery > 0 ? q.msrp.battery / q.size.battery_kwh : NaN)), per(0, "kWh"));
      if (d.x === "f") return at(ds.map(([q, pt]) => (isFc(pt) && q.size.engine_fc_kw > 0 ? q.msrp.engine_fc / q.size.engine_fc_kw : NaN)), per(0, "kW"));
      if (d.x === "s") return at(ds.map(([q, pt]) => (isFc(pt) ? q.msrp.fuel_storage : NaN)), usd(0));
      if (d.x === "e") return at(ds.map(([q, pt]) => (isFc(pt) ? NaN : q.msrp.engine_fc)), usd(0));
      if (d.x === "m") return at(ds.map(([q]) => q.msrp.motor_pe), usd(0));
      if (d.x === "gl") return at(ds.map(([q]) => q.msrp.glider), usd(0));
      if (d.x === "kit") return at([S.cost && S.cost.kit != null ? S.cost.kit : KIT], usd(0));
    }
    if (d.k === "labor") return S.laborMode === "mile" ? at([S.laborMi], per(2, "mi")) : at([recs.some((r) => r.role === "Driverless") && S.cost.sup != null ? S.cost.sup : S.laborHr], per(2, "h"));
    if (d.k === "rem") return at([S.remote], (v) => `${fmt(v, 1)} trucks`);
    if (d.k === "disc") return at([100 * userDisc()], (v) => `${fmt(v, 1)}%/yr`);
    if (d.k === "gamma") return at([100 * econNow("rvGamma")], (v) => `${fmt(v, 1)}%/yr`);
    if (d.k === "gl") return at([1.2], (v) => `${fmt(v, 2)} million mi`);
    if (d.k === "ins") return at([econNow("ins")], per(3, "mi"));
    const o = Object.assign({}, DEFAULT.ops, S.ops || {});
    if (d.k === "dispatch") return at([100 * (o.dispatch == null ? 1 : o.dispatch)], (v) => `${fmt(v, 0)}%`);
    if (d.k === "depot" && o.depotKw != null) return at([o.depotKw], (v) => `${fmt(v, 0)} kW`);
    if (d.k === "depot") return at([250], (v) => `${fmt(v, 0)} kW`);
    if (d.k === "mw" && o.mw != null) return at([o.mw], (v) => `${fmt(v, 2)} MW`);
    if (d.k === "toh" && o.tohMin != null) return at([o.tohMin], (v) => `${fmt(v, 1)} min`);
    return null;
  }
  let OWN_DELIV = null;
  const valueText = (v, f) => { if (!v) return `${fmt(f, 2)}×`; const [[lo, hi], t] = v; const a = t(lo * f), b = t(hi * f); return a === b || hi - lo < 0.005 * hi ? b : `${a.replace(/\/.*$/, "")}–${b.replace(/^\$/, "")}`; };
  // the SI range of an input, as text
  function siText(d) {
    const pc = (n) => `${fmt(n, 0)}%`;
    if (d.si === "case") return "Low to high price case";
    if (d.si === "np") return "Program Success to No Program";
    if (d.si === "route") return `±${S.duty === "Long-Haul" ? 40 : 50}% of base`;
    if (d.si === "toh") return "3 to 12 min";
    const [a, b, m] = d.si;
    return d.k === "labor" ? `$${a} to $${b}/h` : d.k === "rem" ? `${a} to ${b} trucks` : d.k === "gl" ? `${a / 1e6} to ${b / 1e6} million mi` : d.k === "depot" ? `${a} to ${b} kW` :
      d.k === "disc" || d.k === "gamma" ? `${pc(100 * a)} to ${pc(100 * b)}/yr` : `${pc(100 * a / m)} to ${pc(100 * b / m)} of base`;
  }
  const pauseUi = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0); });
  let AN_RUN = 0;
  async function drawSens(rows, p) {
    const id = ++AN_RUN, N = window.SENS, M = activeMetric();
    cleanDecision();
    OWN_DELIV = p.delivery || null;
    const env = sensEnv(rows, p), base = N.evaluate(env, {}, [...env.groups.keys()]), pts = optPts(env).filter((k) => base.has(k));
    const clear = (msg) => { LAST.be = LAST.tornado = []; for (const x of ["beTable", "beNone", "beCap", "toCap", "anSum"]) $(x).innerHTML = ""; empty("toChart", msg); };
    drawMcRanges(env);
    drawMc(env);
    drawSpacing(rows, p);
    if (pts.length < 2) { fillOptions($("anA"), env, S.an.a); fillOptions($("anB"), env, S.an.b, "Least-cost alternative"); return clear("Select at least two powertrains to compare."); }
    const { a, b, shown } = pairOf(env, base, S.an.a, S.an.b);
    fillOptions($("anA"), env, a); fillOptions($("anB"), env, shown, "Least-cost alternative");
    if (a.includes("|")) { const [x, y] = a.split("|"); env.isA = (r) => r.pt === x && r.pw === y; } else env.isA = (r) => r.pt === a;
    $("anPct").hidden = S.an.mode !== "pct"; $("anPctV").value = S.an.pct;
    $("anMode").querySelectorAll("button").forEach((x) => { const on = x.dataset.v === S.an.mode; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
    const cn = S.tau > 0 ? M.gcShort : M.costShort, A = base.get(a), B = base.get(b), la = optLab(a), lb = optLab(b), d0 = A.total - B.total;
    $("anSum").innerHTML = `<b>${esc(la)}</b>: ${fmt(A.total, M.dCost)} ${M.cost} (${A.range} mi). <b>${esc(lb)}</b>: ${fmt(B.total, M.dCost)} ${M.cost} (${B.range} mi). Difference: <b>${sgn(d0, M.dCost)} ${M.cost}</b> (${sgn(100 * d0 / B.total, 1)}%).${pathNote(base, M)}`;
    annotateAcronyms($("anSum"));
    $("beTable").innerHTML = ""; $("beNone").innerHTML = ""; $("beCap").textContent = "Calculating…";
    const recs = [...A.sel, ...B.sel].map((x) => x[0]), fams = new Set(recs.flatMap((r) => { const f = T.fuelFamily(T.basePt(r)); return T.archPt(T.basePt(r)) === "PHET" ? [f, "electricity"] : [f]; }));
    const list = N.PARAMS.filter((d) => (!d.fam || fams.has(d.fam)) && (d.k !== "load" || (S.density !== "weight" && S.vehicle !== "c8tank"))), gap = (st) => { const e = N.evaluate(env, st, [a, b]); return e.has(a) && e.has(b) ? e.get(a).total - e.get(b).total : NaN; };
    /* one-at-a-time sensitivity */
    const w0 = N.cheapest(new Map(pts.map((k) => [k, base.get(k)]))), keys = [...new Set([...pts, a, b])], tor = [];
    for (const d of list) {
      if (S.an.mode === "si" ? !d.si : d.pm === 0) continue;
      const E = S.an.mode === "si" ? N.ends(d, S.duty) : [{ f: 1 - S.an.pct / 100 }, { f: 1 + S.an.pct / 100 }];
      const y = [], w = [];
      for (const v of E) { const e = N.evaluate(env, { [d.k]: v }, keys); y.push(e.has(a) && e.has(b) ? e.get(a).total - e.get(b).total : NaN); w.push(N.cheapest(new Map(pts.filter((k) => e.has(k)).map((k) => [k, e.get(k)])))); }
      const far = y.some((v) => !Number.isFinite(v)); // a design range becomes infeasible at the station spacing
      if (far) y.forEach((v, i) => { if (!Number.isFinite(v)) y[i] = d0; });
      if (y.every((v) => Math.abs(v - d0) < 1e-9 * Math.max(1, Math.abs(d0)) + 1e-9)) continue;
      const t = (v) => (v.f != null ? (S.an.mode === "si" ? null : `${sgn(100 * (v.f - 1), 0)}%`) : null);
      tor.push({ d, y, w, far, sw: w.some((k) => k !== w0), end: [t(E[0]) || "low end", t(E[1]) || "high end"], span: Math.max(...y, d0) - Math.min(...y, d0) });
      await pauseUi();
      if (id !== AN_RUN) return;
    }
    tor.sort((x, y) => y.span - x.span);
    drawTornado(tor.slice(0, 18), d0, la, lb, cn, M, w0);
    LAST.tornado = tor.map((x) => ({ parameter: x.d.lab, range: S.an.mode === "si" ? siText(x.d) : `±${S.an.pct}%`, basis: x.d.own ? "study assumption" : "", difference_at_base: d0, difference_at_low_end: x.y[0], difference_at_high_end: x.y[1], unit: M.cost, least_cost_low_end: x.w[0], least_cost_high_end: x.w[1] }));
    /* break-even */
    const fa = N.cashflow(env, a), out = [], none = [];
    for (const d of list) {
      const s = N.solve((f) => gap({ [d.k]: { f } }), d.k === "dispatch" ? d.be[0] : d.be[0], d.k === "dispatch" ? Math.max(1, 1 / (env.spec.q.dispatch || 1)) : d.be[1]);
      await pauseUi();
      if (id !== AN_RUN) return;
      if (s.flat) continue;
      const v = inputValue(d, A.sel.map((x) => x[0]), fa) || inputValue(d, recs, fa); // the selected truck's value where it has one
      if (s.f == null) none.push(d); else out.push({ d, f: s.f, now: valueText(v, 1), be: valueText(v, s.f) });
    }
    // carbon price: the cost difference without it, over the difference in emissions
    const gOf = (x) => T.wmedian(x.sel.map((q) => T.carbonGhg(DS.meta, q[0], env.p)), x.sel.map((q) => q[0].n)), dg = gOf(B) - gOf(A), dc = d0 + env.p.carbonPrice * dg / 1e6, tb = dg !== 0 ? dc / dg * 1e6 : -1;
    const carb = tb > 0 ? { lab: "Carbon price", now: `$${S.tau}/t CO₂e`, be: tb > 1000 ? "above $1,000/t CO₂e" : `$${fmt(tb, 0)}/t CO₂e` } : null;
    out.sort((x, y) => Math.abs(x.f - 1) - Math.abs(y.f - 1));
    LAST.be = out.map((x) => ({ truck: a, reference: b, parameter: x.d.lab, current: x.now, break_even: x.be, change_pct: 100 * (x.f - 1) })).concat(carb ? [{ truck: a, reference: b, parameter: carb.lab, current: carb.now, break_even: carb.be, change_pct: "" }] : [], none.map((d) => ({ truck: a, reference: b, parameter: d.lab, current: "", break_even: "No break-even within the parameter bounds", change_pct: "" })));
    $("beTable").innerHTML = `<thead><tr><th>Parameter</th><th class="n">Current value</th><th class="n">Break-even value</th><th class="n">Change</th></tr></thead><tbody>` +
      out.map((x) => `<tr><td>${x.d.lab}${x.d.sel ? `, ${esc(la)}` : ""}</td><td class="n">${x.now}</td><td class="n">${x.be}</td><td class="n">${sgn(100 * (x.f - 1), Math.abs(x.f - 1) < 0.1 ? 1 : 0)}%</td></tr>`).join("") +
      (carb ? `<tr><td>Carbon price</td><td class="n">${carb.now}</td><td class="n">${carb.be}</td><td class="n">–</td></tr>` : "") +
      "</tbody>";
    const nt = none.map((d, i) => (i ? d.lab[0].toLowerCase() + d.lab.slice(1) : d.lab)).join(", ");
    $("beNone").innerHTML = none.length ? `<b>No break-even within the parameter bounds:</b> ${nt}.` : "";
    $("beCap").textContent = `Value of each parameter at which the two ${cn} values are equal, with every other input at its current value (1.00× where no single value applies); the closest to the current value is listed first. A change applies to both trucks, except for the purchase price (${la} only). Design ranges are re-optimized at every step${S.range === "best" ? "" : " where they are not fixed"}. Search bounds: 0 to 5 times the current price or cost; narrower for operating and financial parameters. Parameters that affect neither truck are omitted. Charging price: depot.`;
    annotateAcronyms($("beTable")); annotateAcronyms($("beCap"));
  }
  // cost of each powertrain against the maximum station spacing of one energy carrier (or all), the others as set
  function drawSpacing(rows0, p) {
    const N = window.SENS, M = activeMetric(), env = sensEnv(rows0, p), all = rowsNow({ all: true }), R = [...reachOf(all).values()];
    const have = STA.filter((x) => R.some((q) => q.k === x.k)), f = S.an.sp !== "all" && have.some((x) => x.k === S.an.sp) ? S.an.sp : "all", sel = f === "all" ? have : have.filter((x) => x.k === f);
    $("spFuel").innerHTML = `<option value="all">All energy carriers</option>` + have.map((x) => `<option value="${x.k}">${x.opt}</option>`).join("");
    $("spFuel").value = f;
    LAST.spacing = []; $("spCap").textContent = "";
    const stops = R.filter((q) => q.stop && sel.some((x) => x.k === q.k));
    if (!stops.length) return empty("spChart", "No powertrain needs on-route replenishment in this scenario, so station spacing does not affect the results.");
    const bench = f === "el" || f === "h2" ? [["AFIR", STA_BENCH.afir[f]], ["AFC", STA_BENCH.afc[f]]].sort((a, b) => a[1] - b[1]) : [], now = f === "all" ? null : S.sta[f];
    const cuts = uniq(stops.map((q) => Math.round(q.mi * 1e6) / 1e6)).sort((a, b) => a - b), xm = Math.ceil(Math.max(150, 1.15 * cuts[cuts.length - 1], 1.05 * (now || 0)) / 50) * 50;
    const e2 = Object.assign({}, env, { groups: T.optionRows(all.map((r) => r._o || r), env.p) }), pts = T.PT_ORDER.concat("MY").filter((k) => e2.groups.has(k));
    const seg = [0, ...cuts].map((lo, i) => {
      const hi = i < cuts.length ? cuts[i] : xm, mid = (lo + hi) / 2, sta = Object.assign({}, S.sta);
      for (const x of sel) sta[x.k] = mid;
      const e = N.evaluate(Object.assign({}, e2, { keep: (a) => stationOk(a, sta) }), {}, pts);
      return { lo, hi, e, w: N.cheapest(e) };
    });
    const win = [];
    for (const x of seg) { const l = win[win.length - 1]; if (l && l.w === x.w) l.hi = x.hi; else win.push({ w: x.w, lo: x.lo, hi: x.hi }); }
    const col = (k) => T.colorFor(DS.meta, k), cn = S.tau > 0 ? M.gcShort : M.costShort;
    for (const x of seg) for (const k of pts) { const c = x.e.get(k); LAST.spacing.push({ spacing_above_mi: x.lo, spacing_up_to_mi: x.hi, energy_carriers: sel.map((q) => q.low).join(" + "), powertrain: k, feasible: c ? "yes" : "infeasible at this station spacing", range_mi: c ? c.range : "", cost: c ? c.total : "", unit: M.cost, least_cost: k === x.w ? "yes" : "" }); }
    const tr = pts.map((k) => {
      const x = [], y = [], cd = [];
      for (const s of seg) { const c = s.e.get(k); if (c) { x.push(s.lo, s.hi); y.push(c.total, c.total); cd.push(c.range, c.range); } else { x.push(null); y.push(null); cd.push(null); } }
      return { type: "scatter", mode: "lines", name: optLab(k), x, y, customdata: cd, connectgaps: false, line: { color: col(k), width: seg.some((s) => s.w === k) ? 3.2 : 1.8 }, hovertemplate: `<b>${esc(optLab(k))}</b> (%{customdata} mi)<br>Station spacing %{x:.0f} mi: %{y:.${M.dCost}f} ${M.cost}<extra></extra>` };
    }).filter((t) => t.y.some((v) => v != null));
    const ends = tr.map((t) => { const n = t.y.reduce((a, v, i) => (v != null ? i : a), -1); return t.x[n] < xm - 1e-9 ? [t.x[n], t.y[n], t.line.color, t.name] : null; }).filter(Boolean);
    if (ends.length) tr.push({ type: "scatter", mode: "markers", showlegend: false, x: ends.map((e) => e[0]), y: ends.map((e) => e[1]), text: ends.map((e) => e[3]), marker: { symbol: "x", size: 9, color: ends.map((e) => e[2]) }, hovertemplate: "<b>%{text}</b><br>Infeasible above %{x:.0f} mi<extra></extra>" });
    const shapes = win.map((w) => ({ type: "rect", xref: "x", yref: "paper", x0: w.lo, x1: w.hi, y0: 1.0, y1: 1.035, fillcolor: col(w.w), line: { width: 0 } })), ann = win.filter((w) => (w.hi - w.lo) / xm > 0.07).map((w) => ({ x: (w.lo + w.hi) / 2, yref: "paper", y: 1.035, yanchor: "bottom", text: `<b>${esc(optLab(w.w))}</b>`, showarrow: false, font: { size: 11.5, color: "#1b2129" } }));
    const vline = (x, color, dash, width) => shapes.push({ type: "line", x0: x, x1: x, yref: "paper", y0: 0, y1: 1, line: { color, dash, width } });
    for (const w of win.slice(1)) vline(w.lo, "#1b2129", "dot", 1.2);
    for (const [i, [l, x]] of bench.entries()) { vline(x, "#9aa3ab", "dash", 1); ann.push({ x, yref: "paper", y: 0.02, yanchor: "bottom", xanchor: "center", xshift: i ? 8 : -8, bgcolor: "rgba(255,255,255,.8)", text: `${l} ${x} mi`, textangle: -90, showarrow: false, font: { size: 10.5, color: "#6b7480" } }); }
    if (now) { vline(now, "#0d5566", "solid", 1.4); ann.push({ x: now, yref: "paper", y: 0.99, yanchor: "top", xanchor: now > 0.6 * xm ? "right" : "left", xshift: now > 0.6 * xm ? -4 : 4, bgcolor: "rgba(255,255,255,.85)", text: `your setting: ${fmt(now, 0)} mi`, showarrow: false, font: { size: 11, color: "#0d5566" } }); }
    $("spChart").style.height = "470px";
    plot("spChart", tr, baseLayout({ margin: { l: 75, r: 20, t: 45, b: 110 }, xaxis: { title: { text: `Maximum station spacing, ${f === "all" ? "all energy carriers" : sel[0].low} (miles)` }, range: [0, xm], gridcolor: "#ece8df", zeroline: false }, yaxis: { title: { text: `${cn} (${M.cost})`, font: { size: 12 } }, gridcolor: "#ece8df" }, shapes, annotations: ann, legend: { orientation: "h", y: -0.2, yanchor: "top", x: 0 } }));
    const sw = win.length === 1 ? `${optLab(win[0].w)} remains the least-cost powertrain at every station spacing shown.` : "Least-cost powertrain: " + win.map((w, i) => `${optLab(w.w)} ${i === 0 ? `up to ${fmt(w.hi, 0)} mi` : i === win.length - 1 ? `above ${fmt(w.lo, 0)} mi` : `from ${fmt(w.lo, 0)} to ${fmt(w.hi, 0)} mi`}`).join("; ") + ".";
    $("spCap").textContent = `${sw} Each powertrain is at its least-cost design range among those feasible at the station spacing${S.range === "best" ? "" : " (here the fixed range)"}. × No design range is feasible beyond this spacing. Top bar: least-cost powertrain. Trucks that complete their cycle without on-route replenishment are not affected, and the other energy carriers stay at their current setting.${bench.length ? " AFIR: EU target for heavy-duty vehicles on the TEN-T core network by 2030. AFC: US Alternative Fuel Corridor criterion, set for light-duty vehicles." : ""} Detours, and additional stops where stations do not align with the design range, are not modeled.`;
    annotateAcronyms($("spCap"));
  }
  function drawTornado(L, d0, la, lb, cn, M, w0) {
    if (!L.length) return empty("toChart", "No parameter changes the difference.");
    $("toChart").style.height = Math.max(260, 27 * L.length + 110) + "px";
    const y = L.map((x) => `${x.d.lab}${x.d.own && S.an.mode === "si" ? " †" : ""}${x.sw ? " ◆" : ""}${x.far ? " ‡" : ""}`), ends = S.an.mode === "si" ? ["Low end of range", "High end of range"] : [`−${S.an.pct}%`, `+${S.an.pct}%`];
    const tr = [0, 1].map((i) => ({ type: "bar", orientation: "h", name: ends[i], y, base: L.map(() => d0), x: L.map((x) => x.y[i] - d0), marker: { color: ["#5B8DB8", "#D9A441"][i] },
      customdata: L.map((x) => [x.y[i], S.an.mode === "si" ? siText(x.d) : `±${S.an.pct}%`, optLab(x.w[i] || w0)]),
      hovertemplate: `<b>%{y}</b><br>${ends[i]} (%{customdata[1]})<br>Difference: %{customdata[0]:+.${M.dCost}f} ${M.cost}<br>Least-cost powertrain: %{customdata[2]}<extra></extra>` }));
    plot("toChart", tr, baseLayout({ barmode: "overlay", bargap: 0.3, margin: { l: 10, r: 25, t: 30, b: 75 }, yaxis: { autorange: "reversed", automargin: true }, xaxis: { title: { text: `${cn} difference (${M.cost}),<br>${la} minus ${lb}` }, nticks: 6, tickangle: 0, gridcolor: "#ece8df", zeroline: true, zerolinecolor: "#1b2129", zerolinewidth: 1.5 },
      shapes: [{ type: "line", x0: d0, x1: d0, yref: "paper", y0: 0, y1: 1, line: { color: "#0d5566", width: 1.2, dash: "dot" } }], legend: { orientation: "h", y: 1.01, yanchor: "bottom", x: 0 } }));
    $("toCap").textContent = `Negative values: ${la} costs less. Dotted line: current settings (${sgn(d0, M.dCost)} ${M.cost}). ◆ The least-cost powertrain (currently ${optLab(w0)}) changes at an end of the range.` + (S.an.mode === "si" ? " † The range is a study assumption without an outside source; the other ranges are sourced (see the table of ranges below)." : "") + ` Parameters in order of effect; those with no effect are omitted.` + (L.some((x) => x.far) ? " ‡ A powertrain of the comparison is infeasible at the station spacing at an end of the range; that end is not shown." : "");
    annotateAcronyms($("toCap"));
  }

  /* Monte Carlo: results are kept until a setting that matters changes */
  let MC = null, MC_RUN = 0;
  const mcKey = () => JSON.stringify(Object.fromEntries(Object.keys(S).filter((k) => !["tab", "an", "fleet", "groupKey", "costView", "ghgBy", "ghgUnit", "tpView", "lcaInd", "lcaBy", "bndKey", "bndWho", "brSet", "brPick", "cmpList", "cmpMetric", "cmpStyle", "cmpBreak", "flowPt", "flowRng", "name", "showCarbon", "preset"].includes(k)).map((k) => [k, S[k]]).concat([["mc", S.an.mc || {}]])));
  const MC_DIST = { uni: "Uniform", tri: "Triangular", pert: "Beta-PERT", norm: "Normal" };
  const MC_UNIT = { case: "Price case", np: "Cost bounds (0–1)", toh: "Minutes" };
  const MC_TIP = { case: "−1: low price case, 0: medium, +1: high price case", np: "0: Program Success, 1: No Program unit cost", toh: "Minutes per en-route stop" };
  let MC_ENV = null;
  // the inputs shown: those of the fuels in the comparison
  function mcRows(env) {
    const N = window.SENS, fam = new Set(optPts(env).flatMap((k) => { const r = env.groups.get(k)[0], f = T.fuelFamily(T.basePt(r)); return T.archPt(T.basePt(r)) === "PHET" ? [f, "electricity"] : [f]; }));
    return N.MC_LIST.filter((d) => !d.fam || fam.has(d.fam)).map((d) => ({ d, s: (S.an.mc || {})[d.k] || N.mcDefault(d, S.duty), own: !!(S.an.mc || {})[d.k] }));
  }
  const mcNum = (s, v) => (s.sc === "pct" ? String(Math.round(10 * v) / 10) : String(Math.round(100 * v) / 100)).replace("-", "−");
  const mcUnitText = (d, s) => (s.sc === "pct" ? "% change" : MC_UNIT[d.si]);
  const mcBasis = (d) => (!d.si ? "No range in the SI; varies only if you switch it on." : d.si === "case" || d.si === "np" ? d.basis : `${d.own ? "<b>Study assumption.</b> " : ""}SI: ${siText(d)}. ${d.basis}`);
  function drawMcRanges(env) {
    MC_ENV = env;
    const R = mcRows(env), opt = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${t}</option>`).join("");
    $("mcRanges").innerHTML = `<thead><tr><th>Vary</th><th>Parameter and basis</th><th>Distribution</th><th>Low</th><th>Most likely</th><th>High</th><th>Unit</th></tr></thead><tbody>` + R.map(({ d, s, own }) => {
      const off = s.on ? "" : " disabled", L = esc(d.lab), inp = (f, v, dis) => `<input type="number" step="any" data-f="${f}" value="${f === "ml" && s.dist === "uni" ? "" : mcNum(s, v).replace("−", "-")}" placeholder="–" aria-label="${{ lo: "Low end", ml: "Most likely value", hi: "High end" }[f]}, ${L}"${dis ? " disabled" : ""}>`;
      return `<tr data-k="${d.k}" class="${own ? "mc-own" : ""}${s.on ? "" : " mc-off"}"><td><input type="checkbox" data-f="on" aria-label="Vary ${L}"${s.on ? " checked" : ""}></td>` +
        `<td><div class="mc-lab">${d.lab}${own ? ` <button type="button" class="mc-reset" data-reset="${d.k}" data-tip="Back to the SI range" aria-label="Back to the SI range, ${L}">↺</button>` : ""}</div><div class="mc-basis">${mcBasis(d)}</div></td>` +
        `<td><select data-f="dist" aria-label="Distribution, ${L}"${off}>${opt(MC_DIST, s.dist)}</select></td>` +
        `<td>${inp("lo", s.lo, !s.on)}</td><td>${inp("ml", s.ml, !s.on || s.dist === "uni")}</td><td>${inp("hi", s.hi, !s.on)}</td>` +
        `<td>${window.SENS.NATIVE[d.si] ? `<select data-f="sc" aria-label="Unit, ${L}" data-tip="${MC_TIP[d.si]}"${off}>${opt({ n: MC_UNIT[d.si], pct: "% change" }, s.sc)}</select>` : "% change"}</td></tr>`;
    }).join("") + "</tbody>";
    const n = Object.keys(S.an.mc || {}).length;
    $("mcReset").hidden = !n;
    $("mcOwnN").textContent = n ? ` (${n} set by you)` : "";
    if (n) $("mcRanges").closest("details").open = true;
    annotateAcronyms($("mcRanges"));
  }
  // the ranges as a plain table (report)
  function mcRangesReport() {
    if (!MC_ENV) return "";
    const R = mcRows(MC_ENV).filter((x) => x.s.on);
    return `<table class="rp-table rp-text"><thead><tr><th>Parameter</th><th>Distribution</th><th>Low</th><th>Most likely</th><th>High</th><th>Unit</th><th>Basis</th></tr></thead><tbody>` + R.map(({ d, s, own }) =>
      `<tr><td>${d.lab}${own ? " (your setting)" : ""}</td><td>${MC_DIST[s.dist]}</td><td>${mcNum(s, s.lo)}</td><td>${s.dist === "uni" ? "–" : mcNum(s, s.ml)}</td><td>${mcNum(s, s.hi)}</td><td>${mcUnitText(d, s)}</td><td>${mcBasis(d)}</td></tr>`).join("") + "</tbody></table>";
  }
  function setMc(k, f, v) {
    const N = window.SENS, d = N.BY[k], cur = Object.assign({}, (S.an.mc || {})[k] || N.mcDefault(d, S.duty));
    if (f === "sc") { cur.sc = v; cur.lo = cur.ml = cur.hi = null; }
    else cur[f] = f === "on" ? v : f === "dist" ? v : Number(v);
    S.an.mc = Object.assign({}, S.an.mc, { [k]: cur });
    S.an.mc = cleanMc(S.an.mc);
    writeHash();
    if (MC_ENV) drawMcRanges(MC_ENV);
    drawMc();
  }
  function drawMc(env) {
    const key = mcKey(), run = MC && MC.key === key;
    if (MC && !run) { MC_RUN++; MC = null; }
    $("mcN").value = S.an.n;
    $("mcOut").hidden = !(MC && MC.done);
    $("mcGo").textContent = MC && !MC.done ? "Cancel" : "Run Monte Carlo analysis";
    if (!MC) { LAST.mc = []; $("mcStat").textContent = ""; return; }
    if (MC.done) paintMc();
  }
  async function runMc() {
    if (MC && !MC.done) { MC_RUN++; MC = null; $("mcGo").textContent = "Run Monte Carlo analysis"; $("mcStat").textContent = "Canceled."; return; }
    const N = window.SENS, id = ++MC_RUN, p = params(), env = sensEnv(rowsNow(), p), keys = optPts(env), n = S.an.n, M = activeMetric();
    if (keys.length < 2) { $("mcStat").textContent = "Select at least two powertrains to compare."; return; }
    const list = N.MC_LIST, mc = S.an.mc || {}, dr = N.lhs(n, list), ta = Object.fromEntries(keys.map((k) => [k, new Array(n)])), wins = Object.fromEntries(keys.map((k) => [k, 0]));
    MC = { key: mcKey(), done: false }; $("mcGo").textContent = "Cancel"; $("mcOut").hidden = true;
    let t0 = performance.now();
    for (let i = 0; i < n; i++) {
      const st = {};
      for (const d of list) { const v = N.mcAt(d, mc[d.k], dr[i][d.k], S.duty); if (v) st[d.k] = v; }
      const e = N.evaluate(env, st, keys), w = N.cheapest(e);
      for (const k of keys) ta[k][i] = e.has(k) ? e.get(k).total : NaN;
      if (w) wins[w]++;
      if (performance.now() - t0 > 30) { $("mcStat").textContent = `${i + 1} of ${n} draws`; await pauseUi(); await new Promise((ok) => setTimeout(ok, 0)); t0 = performance.now(); if (id !== MC_RUN) return; }
    }
    const res = keys.map((k) => { const v = ta[k].filter(Number.isFinite).sort((x, y) => x - y); return { k, prob: wins[k] / n, q: [0.05, 0.25, 0.5, 0.75, 0.95].map((x) => N.quantile(v, x)), mean: v.reduce((x, y) => x + y, 0) / v.length }; });
    MC = { key: MC.key, done: true, n, res, unit: M.cost, dCost: M.dCost, cn: S.tau > 0 ? M.gcShort : M.costShort, own: Object.keys(mc).length };
    $("mcGo").textContent = "Run Monte Carlo analysis";
    paintMc();
  }
  function paintMc() {
    const R = MC.res, by = [...R].sort((x, y) => y.prob - x.prob || x.q[2] - y.q[2]), ci = (q) => 1.96 * Math.sqrt(q * (1 - q) / MC.n);
    $("mcOut").hidden = false; $("mcStat").textContent = `${MC.n} draws.`;
    LAST.mc = R.map((x) => ({ powertrain: x.k, probability_of_least_cost: x.prob, p5: x.q[0], p25: x.q[1], median: x.q[2], p75: x.q[3], p95: x.q[4], mean: x.mean, unit: MC.unit, draws: MC.n }));
    const L = by.filter((x) => x.prob > 0), col = (x) => T.colorFor(DS.meta, x.k), lab = (x) => T.PT_LABEL[x.k] || x.k, h = 60 + 30 * Math.max(L.length, 2);
    $("mcProb").style.height = Math.max(200, h + 30) + "px"; $("mcBox").style.height = Math.max(260, 90 + 30 * R.length) + "px";
    plot("mcProb", [{ type: "bar", orientation: "h", y: L.map(lab), x: L.map((x) => 100 * x.prob), marker: { color: L.map(col) }, text: L.map((x) => `${100 * x.prob < 1 ? "<1" : fmt(100 * x.prob, 0)}%`), textposition: "outside", cliponaxis: false, customdata: L.map((x) => 100 * ci(x.prob)), hovertemplate: "<b>%{y}</b><br>%{x:.1f}% of draws (±%{customdata:.1f} percentage points at 95% confidence)<extra></extra>" }],
      baseLayout({ margin: { l: 10, r: 45, t: 10, b: 50 }, yaxis: { autorange: "reversed", automargin: true }, xaxis: { title: { text: "Probability of least cost (%)" }, range: [0, 108], gridcolor: "#ece8df", zeroline: false } }));
    const bx = [...R].sort((x, y) => x.q[2] - y.q[2]);
    plot("mcBox", bx.map((x) => ({ type: "box", orientation: "h", name: lab(x), y: [lab(x)], q1: [x.q[1]], median: [x.q[2]], q3: [x.q[3]], lowerfence: [x.q[0]], upperfence: [x.q[4]], mean: [x.mean], marker: { color: col(x) }, line: { width: 1.6 }, showlegend: false, hovertemplate: undefined, hoverinfo: "x" })),
      baseLayout({ margin: { l: 10, r: 25, t: 10, b: 55 }, yaxis: { autorange: "reversed", automargin: true }, xaxis: { title: { text: `${MC.cn} (${MC.unit})` }, gridcolor: "#ece8df", zeroline: false } }));
    $("mcCap").textContent = `Probability of least cost: share of the ${MC.n} draws in which the powertrain, ${pwPoolText()} and at its least-cost design range, has the lowest ${MC.cn}. Distribution: median, 25th to 75th percentile (box) and 5th to 95th percentile (whiskers). All parameters vary together and independently of each other (Latin hypercube sampling, fixed seed), around your settings; at the study settings these are the ranges of the SI's Monte Carlo analysis${MC.own ? `, except the ${MC.own === 1 ? "parameter" : MC.own + " parameters"} you set in the table of ranges` : ""}. Probabilities depend on which powertrains and pathways are shown. The article's table of probabilities costs each fuel pathway separately, so its values differ from this chart; set Fuel pathway to Lowest-cost pathway for the closest comparison. The cost of cryo-compressed hydrogen tanks does not vary, because the study has one cost for them and no range.`;
    annotateAcronyms($("mcCap"));
  }

  /* fleet investment analysis: equal freight */
  function drawFleet(rows, p) {
    cleanDecision();
    const N = window.SENS, o = S.tcoMode === "tatco" ? {} : { tcoMode: "tatco", tatcoLabMode: "hour", dslLabPerMi: null, fixedVmt: null, stdPayTons: null };
    const env = sensEnv(rows, p, o), base = N.evaluate(env, {}, [...env.groups.keys()]), F = S.fleet, pts = optPts(env).filter((k) => base.has(k));
    const stop = (msg) => { LAST.fleet = []; $("flKpis").innerHTML = ""; $("flTable").innerHTML = ""; $("flCap").textContent = ""; empty("flChart", msg); };
    if (pts.length < 2) { fillOptions($("flA"), env, F.a, "Least-cost alternative"); fillOptions($("flB"), env, F.b); return stop("Select at least two powertrains to compare."); }
    const b = base.has(F.b) ? F.b : pts.includes("DICET") ? "DICET" : pts[0], by = [...pts].sort((x, y) => base.get(x).total - base.get(y).total);
    const a = F.a !== "least" && base.has(F.a) && F.a !== b ? F.a : by.find((k) => k !== b.split("|")[0]);
    fillOptions($("flA"), env, a === F.a ? a : "least", "Least-cost alternative"); fillOptions($("flB"), env, b);
    if (document.activeElement !== $("flN")) $("flN").value = F.n;
    $("flDisc").querySelectorAll("button").forEach((x) => { const on = (x.dataset.v === "pv") === F.disc; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
    const X = N.cashflow(env, a), Y = N.cashflow(env, b);
    if (!X || !Y) return stop("Cash flows are not available for this selection.");
    const n = X.T, i = env.econ.disc, nR = F.n, nA = nR * Y.pvtm / X.pvtm, la = optLab(a), lb = optLab(b), freight = nR * Y.tm;
    const D = (t) => (F.disc ? Math.pow(1 + i, -t) : 1);
    const path = (c, k) => { const out = [c.buy * k]; for (let t = 1; t <= n; t++) out.push(out[t - 1] + D(t) * k * (c.op[t - 1] - (t === n ? c.resale : 0))); return out; };
    const pa = path(X, nA), pb = path(Y, nR), pv = (c, k) => k * (c.buy - c.resale * Math.pow(1 + i, -n) + c.op.reduce((s, v, t) => s + v * Math.pow(1 + i, -(t + 1)), 0));
    const extra = nA * X.buy - nR * Y.buy, save = X.op.map((v, t) => D(t + 1) * (nR * Y.op[t] - nA * v)), avg = (c, k) => k * c.op.reduce((s, v) => s + v, 0) / n;
    const oa = avg(X, nA), ob = avg(Y, nR), dPV = pv(X, nA) - pv(Y, nR), cumSave = save.reduce((s, v) => s + v, 0), pb0 = N.payback(extra, save);
    const pay = extra <= 0 ? (cumSave >= 0 ? "Immediate" : "Not applicable") : pb0 == null ? `None within ${n} years` : `${fmt(pb0, 1)} years`;
    const payNote = extra <= 0 ? (cumSave >= 0 ? "lower capital cost and lower operating cost" : "lower capital cost, higher operating cost") : pb0 == null ? "operating savings do not recover the incremental capital cost" : `${F.disc ? "discounted" : "simple"}, before resale value`;
    const ghg = freight * (Y.ghg - X.ghg) / 1e6, dG = Y.ghg - X.ghg, ab = dG > 0 ? (X.total - Y.total) / dG * 1e6 : null; // totals exclude the carbon price
    const big = (v) => { const a0 = Math.abs(v); return (v < 0 ? "−" : "") + "$" + (a0 >= 1e9 ? fmt(a0 / 1e9, 2) + " billion" : a0 >= 1e6 ? fmt(a0 / 1e6, a0 >= 1e8 ? 0 : a0 >= 1e7 ? 1 : 2) + " million" : fmt(a0, 0)); };
    const sg = (v) => (v > 0 ? "+" : "") + big(v), card = (icon, lab, val, det) => `<div class="kpi kpi-plain"><div class="lab">${ico(icon)}${lab}</div><div class="val">${val}</div><div class="det">${det}</div></div>`;
    const tr = (v) => fmt(Math.ceil(v - 1e-6), 0);
    $("flKpis").innerHTML = card("truck", "Trucks required for equal freight", `${tr(nA)} vs. ${tr(nR)}`, `${esc(la)} vs. ${esc(lb)}; ${fmt(nA / nR, 3)} trucks per reference truck`) +
      card("dollar", "Incremental capital cost", sg(extra), `${big(nA * X.buy)} vs. ${big(nR * Y.buy)}`) +
      card("gauge", "Annual operating cost", sg(oa - ob), `${big(oa)} vs. ${big(ob)} per year`) +
      card("calendar", "Payback period", pay, payNote) +
      card("scale", `Net present cost over ${n} years`, sg(dPV), `${sgn(100 * dPV / pv(Y, nR), 1)}%, at a ${+(100 * i).toFixed(2)}% discount rate`) +
      card("cloud", ghg >= 0 ? "GHG emissions avoided" : "GHG emissions added", `${fmt(Math.abs(ghg), 0)} t CO₂e/yr`, `${fmt(Math.abs(ghg) * n, 0)} t over ${n} years` + (ab != null ? `; abatement cost: ${ab <= 0 ? "cost-saving" : "$" + fmt(ab, 0) + "/t"}` : ""));
    annotateAcronyms($("flKpis"));
    const xs = Array.from({ length: n + 1 }, (_, t) => t), lcol = (k) => { const [x, y] = k.split("|"); return T.colorFor(DS.meta, x, y); }, same = lcol(a) === lcol(b);
    const diff = pa.map((v, t) => (v - pb[t]) / 1e6), yrs = { gridcolor: "#ece8df", zeroline: false, dtick: n > 12 ? 2 : 1, range: [-0.5, n + 0.5] };
    plot("flChart", [[la, pa, a, nA], [lb, pb, b, nR]].map(([nm, y, k, m], j) => ({ type: "scatter", mode: "lines+markers", name: `${nm} (${tr(m)} trucks)`, x: xs, y: y.map((v) => v / 1e6), line: { color: lcol(k), width: 2.4, dash: same && j ? "dash" : "solid" }, marker: { size: 5 }, hovertemplate: `<b>${esc(nm)}</b><br>Year %{x}: $%{y:,.2f} million<extra></extra>` }))
      .concat([{ type: "bar", x: xs, y: diff, xaxis: "x", yaxis: "y2", showlegend: false, marker: { color: diff.map((v) => (v > 0 ? "#D9A441" : "#4C9A7A")) }, hovertemplate: `Year %{x}: %{y:+,.2f} million USD<extra></extra>` }]),
      baseLayout({ margin: { l: 80, r: 20, t: 30, b: 55 }, xaxis: Object.assign({ title: { text: "Year of ownership" }, anchor: "y2" }, yrs), yaxis: { domain: [0.46, 1], title: { text: `Cumulative cost<br>(million ${dollarYear()} USD)`, font: { size: 12 } }, gridcolor: "#ece8df", rangemode: "tozero" },
        yaxis2: { domain: [0, 0.36], title: { text: `Difference<br>(million ${dollarYear()} USD)`, font: { size: 12 } }, gridcolor: "#ece8df", zeroline: true, zerolinecolor: "#1b2129" },
        shapes: extra > 0 && pb0 != null ? [{ type: "line", x0: pb0, x1: pb0, yref: "paper", y0: 0, y1: 1, line: { color: "#0d5566", width: 1.2, dash: "dot" } }] : [], annotations: extra > 0 && pb0 != null ? [{ x: pb0, yref: "paper", y: 1, text: `payback ${fmt(pb0, 1)} yr`, showarrow: false, xanchor: "left", yanchor: "top", font: { size: 11.5, color: "#0d5566" } }] : [] }));
    LAST.fleet = xs.flatMap((t) => [[a, X, nA, pa], [b, Y, nR, pb]].map(([k, c, m, y]) => Object.assign({ option: k, trucks: m, year: t, purchase_usd: t ? 0 : m * c.buy, operating_usd: t ? m * c.op[t - 1] : 0, resale_usd: t === n ? m * c.resale : 0, cumulative_usd: y[t], cumulative_basis: F.disc ? "present value" : "undiscounted" }, t ? Object.fromEntries(Object.entries(c.flow).map(([q, v]) => [q + "_usd", m * v[t - 1]])) : {})));
    const CN = Object.assign({ carbon: "Carbon cost" }, Object.fromEntries(T.COST_COMPONENTS)), av = (c, k, m) => m * (c.flow[k] || []).reduce((s, v) => s + v, 0) / n;
    const row = (l, x, y, f) => `<tr><td>${l}</td><td class="n">${f(x)}</td><td class="n">${f(y)}</td><td class="n">${x - y > 0 ? "+" : ""}${f(x - y)}</td></tr>`, head = (l) => `<tr class="grp"><td colspan="4">${l}</td></tr>`, nf = (d) => (v) => fmt(v, d).replace("-", "−");
    $("flTable").innerHTML = `<thead><tr><th></th><th class="n">${esc(la)}</th><th class="n">${esc(lb)}</th><th class="n">Difference</th></tr></thead><tbody>` + head("Fleet") +
      row("Trucks required", nA, nR, nf(1)) + row("Annual freight, million ton-miles", freight / 1e6, freight / 1e6, nf(1)) + row("Annual mileage per truck", X.vmt, Y.vmt, nf(0)) + row("Design range, miles", X.range, Y.range, nf(0)) +
      head("Capital") + row("Purchase price per truck, with taxes", X.buy, Y.buy, big) + row("Fleet purchase cost, year 0", nA * X.buy, nR * Y.buy, big) + row(`Fleet resale value, year ${n}`, nA * X.resale, nR * Y.resale, big) +
      head("Operating cost, average per year") + Object.keys(X.flow).map((k) => row(CN[k] || k, av(X, k, nA), av(Y, k, nR), big)).join("") + row("<b>Total</b>", oa, ob, big) +
      head(`Over ${n} years`) + row("Net present cost", pv(X, nA), pv(Y, nR), big) + row("GHG emissions, t CO₂e", freight * X.ghg / 1e6 * n, freight * Y.ghg / 1e6 * n, nf(0)) + "</tbody>";
    $("flCap").textContent = `Both fleets deliver the same freight over the ${n}-year ownership (equal discounted ton-miles), so a truck that delivers less freight per year requires more trucks. Costs are for fractional fleets; the cards show whole trucks. Purchase in year 0, operating cost and component replacements at the end of each year, resale in year ${n}. Lower panel: ${la} minus ${lb}${F.disc ? "; both panels at present value" : ""}.${S.tau > 0 ? ` Operating cost includes the carbon price of $${S.tau}/t.` : ""} Emissions: ${CB_LONG[S.carbonBasis] || CB_LONG.c2g}.${S.tcoMode === "tatco" ? "" : " This analysis uses each truck's own annual mileage and payload (TA-TCO), not the cost metric selected on the left."} Infrastructure is included only through energy prices; financing, depreciation and income tax are excluded.`;
    annotateAcronyms($("flTable")); annotateAcronyms($("flCap"));
  }
  function initDecision() {
    const go = () => { writeHash(); if (!SIMULATED) return; if (S.tab === "sens") drawSens(rowsNow(), params()); else if (S.tab === "fleet") drawFleet(rowsNow(), params()); };
    const seg = (id, fn) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { fn(b.dataset.v); go(); } });
    const num = (id, fn) => $(id).addEventListener("change", (e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v > 0) fn(v); cleanDecision(); e.target.value = id === "flN" ? S.fleet.n : id === "mcN" ? S.an.n : S.an.pct; go(); });
    cleanDecision();
    $("anA").addEventListener("change", (e) => { S.an.a = e.target.value; go(); });
    $("anB").addEventListener("change", (e) => { S.an.b = e.target.value; go(); });
    seg("anMode", (v) => { S.an.mode = v; });
    num("anPctV", (v) => { S.an.pct = v; });
    num("mcN", (v) => { S.an.n = v; });
    $("mcRanges").addEventListener("change", (e) => { const tr = e.target.closest("tr[data-k]"), f = e.target.dataset.f; if (!tr || !f) return; setMc(tr.dataset.k, f, f === "on" ? e.target.checked : e.target.value); });
    $("mcRanges").addEventListener("click", (e) => { const b = e.target.closest("[data-reset]"); if (!b) return; const m = Object.assign({}, S.an.mc); delete m[b.dataset.reset]; S.an.mc = m; writeHash(); if (MC_ENV) drawMcRanges(MC_ENV); drawMc(); });
    $("mcReset").addEventListener("click", () => { S.an.mc = {}; writeHash(); if (MC_ENV) drawMcRanges(MC_ENV); drawMc(); });
    $("spFuel").addEventListener("change", (e) => { S.an.sp = e.target.value; writeHash(); if (SIMULATED) drawSpacing(rowsNow(), params()); });
    $("mcGo").addEventListener("click", () => { runMc().catch((e) => { console.error(e); MC = null; $("mcStat").textContent = "The analysis failed: " + e.message; }); });
    $("flA").addEventListener("change", (e) => { S.fleet.a = e.target.value; go(); });
    $("flB").addEventListener("change", (e) => { S.fleet.b = e.target.value; go(); });
    seg("flDisc", (v) => { S.fleet.disc = v === "pv"; });
    num("flN", (v) => { S.fleet.n = v; });
  }

  function countCustomAssumptions() {
    let n = 0;
    if (S.tcoMode !== "tatco" || S.tatcoLabMode !== "hour") n++;
    if (S.tau > 0 || S.ghgScope !== "c2g" || (S.carbonBasis || "c2g") !== "c2g" || S.vcRecycle !== "cutoff") n++;
    if (S.priceCase !== "m" || Object.keys(S.price).length > 0) n++;
    if (Object.values(S.deliv).some((d) => d.mode !== "paper") || S.dpar.dtruck !== "DICET" || (S.ngd && (S.ngd.deliv != null || S.ngd.station != null))) n++;
    if (S.laborMode !== "hour" || S.laborHr !== base.laborHr || S.remote !== base.remote) n++;
    if (elecChanged()) n++;
    if (femCount()) n++;
    if (S.range !== "best") n++;
    if (S.bat === "low") n++;
    if (mineOn()) n++;
    if (S.tankRefuel) n++;
    if (opsChanged()) n++;
    if (staOn()) n++;
    if (avChanged()) n++;
    if (costChanged()) n++;
    if (S.allow.lb !== 2000 || !S.allow.bet || S.allow.h2 || S.allow.cng === false) n++;
    if (Object.keys(S.econ).length > 0 || S.idx.type !== "none") n++;
    if (S.hidePt.slice().sort().join("|") !== DEFAULT.hidePt.slice().sort().join("|") || S.hidePw.length > 0) n++;
    return n;
  }
  function hasModelDiff() {
    return S.priceCase !== "m" || Object.keys(S.price).length > 0 || S.bat === "low" ||
      Object.values(S.deliv).some((d) => d.mode !== "paper") || (S.ngd && (S.ngd.deliv != null || S.ngd.station != null)) ||
      S.laborMode !== "hour" || S.laborHr !== base.laborHr || S.remote !== base.remote ||
      elecChanged() || femCount() > 0 || S.tankRefuel || opsChanged() || staOn() || avChanged() || costChanged() ||
      S.allow.lb !== 2000 || !S.allow.bet || S.allow.h2 || S.allow.cng === false ||
      Object.keys(S.econ).length > 0 || S.idx.type !== "none" || S.vcRecycle !== "cutoff";
  }
  function deltaBadge(cur, ref, curKey, refKey, refLab) {
    if (!(ref > 0) || !Number.isFinite(cur)) return "";
    const pct = 100 * (cur - ref) / ref;
    const switched = curKey && refKey && curKey !== refKey;
    if (Math.abs(pct) < 0.05 && !switched) return "";
    const cls = Math.abs(pct) < 0.05 ? "" : pct < 0 ? " down" : " up";
    const sign = pct > 0 ? "+" : pct < 0 ? "−" : "";
    const pctTxt = Math.abs(pct) < 0.05 ? "≈0%" : `${sign}${fmt(Math.abs(pct), 1)}%`;
    return `<div class="delta${cls}" data-tip="Change relative to the study's default assumptions for this scenario">${pctTxt} vs study${switched && refLab ? ` (${refLab})` : ""}</div>`;
  }

  function drawKpis(rows, p) {
    const M = activeMetric();
    const cfgs = T.configs(DS, rows, p);
    if (!cfgs.length) { $("kpis").innerHTML = ""; return; }
    const w0 = T.winner(cfgs, 0), wt = T.winner(cfgs, S.tau);
    const g = cfgs.reduce((a, c) => (c.ghg < a.ghg ? c : a));
    const be = T.breakeven(w0.c, g);
    let dic = cfgs.filter((c) => c.pt === "DICET" && c.pw === "Diesel (AEO)");
    if (!dic.length) dic = cfgs.filter((c) => c.pt === "DICET");
    const dRef = dic.length ? Math.min(...dic.map((c) => c.ghg)) : null;
    let dW0 = "", dWt = "", dG = "";
    if (hasModelDiff()) {
      const bParams = { priceCase: "m", mult: {}, laborMode: "hour", laborRateHr: base.laborHr, laborRateMi: base.laborMi,
        remoteRatio: base.remote, carbonPrice: S.tau, carbonBasis: S.carbonBasis || "c2g", gridEF: null, gridBy: null, fuelEl: null, fuelUp: null, econ: indexRatio() !== 1 ? { index: indexRatio() } : null, c0Mult: null, delivery: null, // in the dollar year of the results
        tcoMode: p.tcoMode, tatcoLabMode: p.tatcoLabMode, dslLabPerMi: p.dslLabPerMi, fixedVmt: p.fixedVmt, stdPayMode: p.stdPayMode, stdPayTons: p.stdPayTons,
        ghgScope: p.ghgScope, vcRecycle: p.vcRecycle };
      const bCfgs = T.configs(DS, (staOn() ? rowsNow({ all: true }) : rows).filter((r) => r.pt !== "MY").map((r) => r._o || r), bParams); // study records (operations at the study values)
      if (bCfgs.length) {
        const bw0 = T.winner(bCfgs, 0), bwt = T.winner(bCfgs, S.tau);
        const bg = bCfgs.reduce((a, c) => (c.ghg < a.ghg ? c : a));
        dW0 = deltaBadge(w0.v, bw0.v, w0.c.pt + "|" + w0.c.pw, bw0.c.pt + "|" + bw0.c.pw, ptLab(bw0.c.pt, bw0.c.pw));
        dWt = deltaBadge(wt.v, bwt.v, wt.c.pt + "|" + wt.c.pw, bwt.c.pt + "|" + bwt.c.pw, ptLab(bwt.c.pt, bwt.c.pw));
        dG = deltaBadge(g.ghg, bg.ghg, g.pt + "|" + g.pw, bg.pt + "|" + bg.pw, ptLab(bg.pt, bg.pw));
      }
    }
    const card = (icon, lab, c, val, det, delta) => { const col = T.colorFor(DS.meta, c.pt, c.pw);
      return `<div class="kpi" style="--c:${col}"><div class="lab">${ico(icon)}${lab}</div><div class="val">${ptBadge(c.pt, col)}<span>${ptLab(c.pt, c.pw)}</span></div><div class="det">${val}${det ? "<br>" + det : ""}</div>${delta || ""}</div>`; };
    // the cost chart, break-even and fleet tabs compare powertrains on the Fuel pathway setting: say so where that gives another answer
    const byPt = T.costBars(DS, rows, p, { groupKey: "pt", range: S.range, metric: "tonmi" })[0];
    const alsoPt = byPt && byPt.pt !== w0.c.pt ? `<span class="kpi-also">By powertrain (${pwPoolText()}): ${ptLab(byPt.pt, byPt.pwSel)}, ${fmt(byPt.total, M.dCost)} ${M.cost}</span>` : "";
    $("kpis").innerHTML =
      card("dollar", "Lowest cost, no carbon price", w0.c, `${fmt(w0.v, M.dCost)} ${M.cost} ${M.costShort}`, `${w0.c.range}-mi design range${alsoPt}`, dW0) +
      card("tag", `Lowest cost at $${S.tau}/t CO₂e`, wt.c, `${fmt(wt.v, M.dCost)} ${M.cost} ${M.gcShort}`, `${wt.c.range}-mi design range`, dWt) +
      card("cloud", noVc(S.ghgScope) ? `Lowest ${SCOPE_NAME[S.ghgScope].toLowerCase()} emissions` : S.ghgScope === "vc" ? "Lowest vehicle-cycle emissions" : "Lowest life-cycle emissions", g, `${fmt(g.ghg, M.dGhg)} ${M.ghg}`, dRef ? `${fmt(100 * (1 - g.ghg / dRef), 0)}% below diesel (DICET)` : "", dG) +
      `<div class="kpi kpi-plain"><div class="lab">${ico("scale")}Carbon price at which the lowest-emission truck is least cost</div><div class="val">${be === null ? "none" : be === 0 ? "already least cost" : be > 1000 ? "above $1,000 / t" : "$" + fmt(be, 0) + " / t CO₂e"}</div><div class="det">${ptLab(g.pt, g.pw)} vs ${ptLab(w0.c.pt, w0.c.pw)}</div></div>`;
    annotateAcronyms($("kpis"));
  }

  const densText = () => {
    if (S.vehicle === "c8tank") return "fills by weight";
    const L = loadsNow();
    return { weight: "dense freight (weight-out)", mid: "NMFC 85 freight", cube: "light freight (cube-out)", custom: `freight density ${fmt(S.rho, 1)} lb/ft³`, mix: LOAD_NAME[loadSrc(L, S.vehicle !== "c7box")] }[S.density] +
      (S.density !== "weight" && L.cons > 0 ? `, outbound loads consolidated by ${fmt(L.cons, 0)}%` : "") + (trip2On() ? ", freight above the payload in another trip" : "") + (batOn() ? ", battery of plug-in and fuel-cell trucks with the lowest cost for these inputs" : "");
  };
  const outlText = () => ({ combined: "median of No Program and Program Success", np: "No Program outlook", ps: "Program Success outlook" }[S.success]);
  function banner(allRows) {
    const s = scen();
    const tco = resolveTcoFor(s, allRows || selRows(DS, s, { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success }));
    const eqTxt = S.tcoMode === "mile" ? ` · Standard TCO ($/mi, fixed ${fmt(tco.fixedVmt, 0)} mi/yr)`
      : S.tcoMode === "payload" ? ` · Payload TCO ($/ton-mi, fixed ${fmt(tco.fixedVmt, 0)} mi/yr, ${S.stdPayMode === "delivered" ? "delivered payload" : S.stdPayMode === "weightout" ? "weight-out payload" : fmt(tco.stdPayTons, 1) + "-t payload"})`
      : S.tatcoLabMode === "permile" ? ` · TA-TCO (per-mile labor, Fig. 9, step 3)` : "";
    const dens = densText();
    const outl = outlText();
    const own = Object.keys(S.price).length ? " · your fuel prices" : "";
    const dl = Object.entries(S.deliv).filter(([, d]) => d.mode !== "paper").map(([f, d]) => d.mode === "mix" ? `${f} by a mix (${shares(f).filter(([, w]) => w > 0).map(([m, w]) => `${fmt(100 * w, 0)}% ${MODE_NAME[m]}`).join(", ")}) ${d.mi} mi` : d.mode === "rail" ? `${f} by rail ${d.mi} mi` : `${f} by ${HDSAM_MODE[d.mode] ? HDSAM_MODE[d.mode][1].toLowerCase() + " (HDSAM)" : HCSAM_MODE[d.mode] ? (d.mode === "hc_pipe" ? "pipeline" : "truck") + " (HCSAM)" : d.mode === "pipe" ? "pipeline" : "truck"} ${d.mi} mi`);
    const A = S.allow, allowTxt = (A.lb !== 2000 || !A.bet || A.h2) ? ` · weight allowance ${fmt(A.lb, 0)} lb for ${[A.bet && "BET", A.h2 && "HFCET, PHFCET"].filter(Boolean).join(" and ") || "none"}` : "";
    const head = S.name ? `${esc(S.name)}</strong> <span class="based">(${S.preset === "custom" ? "custom" : "based on study scenario " + S.preset})</span>` : `${S.preset === "custom" ? "Custom scenario" : "Study scenario " + S.preset}</strong>`;
    $("banner").innerHTML = `<strong>${head} · ${s.year} · ${VEHICLES[S.vehicle].label} · ${DUTY_LABEL[s.duty_cycle]} · ${opLabel(S.op)}${avText() ? " · " + avText() : ""}<br>${dens} · ${outl} · labor ${S.laborMode === "hour" || S.op.split("|")[2] === "Driverless" ? "$" + S.laborHr + "/h" : "$" + S.laborMi + "/mi"} · carbon price $${S.tau}/t${eqTxt}${ownChanged() ? ` · ${ownYears()}-year ownership` : ""}${own}${elecChanged() ? " · user-defined electricity mix" : ""}${femCount() ? " · user-defined fuel emission factors" : ""}${staOn() ? ` · maximum station spacing: ${staText()}` : ""}${allowTxt}${dl.length ? " · " + dl.join(", ") : ""}`;
    const vShow = T.SI_PT.filter((q) => DS.levels.pt.includes(q) && !S.hidePt.includes(q));   // v108: mark the trucks of the Supplementary Information
    if (vShow.length) $("banner").innerHTML += `<br>Trucks of the Supplementary Information shown: ${vShow.map((q) => T.PT_LABEL[q]).join(", ")}.`;
    annotateAcronyms($("banner"));
    const M = activeMetric();
    $("costTitle").textContent = S.tcoMode === "mile" ? "Standard total cost of ownership per mile (fixed annual VMT)"
      : S.tcoMode === "payload" ? "Payload-normalized total cost of ownership (fixed annual VMT)"
      : "Throughput-adjusted total cost of ownership (TA-TCO)";
    annotateAcronyms($("costTitle"));
    $("costSub").textContent = `${M.cost}, ${S.priceCase === "m" ? "medium" : S.priceCase === "l" ? "low" : "high"} energy prices${own ? " with your changes" : ""}, ${ownYears()}-year ownership at a ${+(S.econ.disc != null ? S.econ.disc : 100 * DS.meta.discount_rate).toFixed(2)}% discount rate${S.groupKey === "pt" ? ", each powertrain " + pwPoolText() : ""}` +
      (S.tcoMode === "mile" ? `, fixed ${fmt(tco.fixedVmt, 0)} mi/yr, diesel per-mile labor.`
        : S.tcoMode === "payload" ? `, fixed ${fmt(tco.fixedVmt, 0)} mi/yr, diesel per-mile labor ÷ ${S.stdPayMode === "delivered" ? "each truck's delivered payload (TM/VMT)" : S.stdPayMode === "weightout" ? "each truck's full weight-out payload" : fmt(tco.stdPayTons, 1) + " short tons (capped at legal limit)"}.`
        : S.tatcoLabMode === "permile" ? `, endogenous VMT & payload, diesel per-mile labor.` : ".");
    const ghgTitleEl = $("ghgTitle");
    if (ghgTitleEl) ghgTitleEl.textContent = S.ghgScope === "wtw" ? "Fuel-cycle (well-to-wheel) greenhouse-gas emissions" : noVc(S.ghgScope) ? SCOPE_NAME[S.ghgScope] + " greenhouse-gas emissions" : S.ghgScope === "vc" ? "Vehicle-cycle greenhouse-gas emissions (7-component detail)" : "Cradle-to-grave greenhouse-gas emissions";
    const tauHintEl = $("tauHint");
    if (tauHintEl) tauHintEl.textContent = `Carbon-adjusted TA-TCO (GC-TCO) = TA-TCO + carbon price × ${CB_LONG[S.carbonBasis] || CB_LONG.c2g}. The GHG chart boundary above is set separately.${S.idx.type === "none" ? "" : ` The carbon price is in ${dollarYear()} dollars.`}`;
    const recNote = noVc(S.ghgScope) ? "" : (S.vcRecycle === "eol" ? " · GREET2 EoL recycling credit ON" : " · GREET2 cut-off (no EoL credit)");
    $("ghgSub").textContent = `${S.ghgScope === "wtw" ? "Fuel cycle (WTW only)" : S.ghgScope === "wtt" ? "Well-to-tank (fuel production, delivery and conditioning)" : S.ghgScope === "ttw" ? "Tank-to-wheel (vehicle operation)" : S.ghgScope === "vc" ? "Vehicle cycle (manufacturing, ADR & replacements)" : "Cradle-to-grave (fuel + vehicle cycle)"} · ${M.ghg}${S.tcoMode === "mile" ? " driven" : " delivered"}, ${elecText()}${recNote}.`;
  }

  /* ---------------- update loop: controls follow every change, charts on Calculate (or automatically) ---------------- */
  let AUTO = false, dirty = false, pendingUi = false;
  function update() {
    if (pendingUi) return;
    pendingUi = true;
    setTimeout(() => {
      pendingUi = false;
      syncOps();
      syncUi();
      if (AUTO) calculate(); else setDirty(true);
    }, 0);
  }
  function setDirty(v) {
    dirty = v;
    $("calc").classList.toggle("dirty", v);
    document.querySelector(".results").classList.toggle("stale", v);
    if (v) $("calcStatus").textContent = "Settings changed: press Calculate to update the results.";
  }
  // names for screen readers: a label that holds an (i) button or an output would otherwise name that and not its box
  function nameControls() {
    document.querySelectorAll("label:not([for])").forEach((l) => {
      const c = l.querySelector("input, select, textarea");
      if (!c || l.control === c) return;
      if (!c.id) c.id = "ctl_" + (nameControls.n = (nameControls.n || 0) + 1);
      l.htmlFor = c.id;
      if (c.hasAttribute("aria-label") || c.hasAttribute("aria-labelledby")) return;
      const k = (l.querySelector(":scope > span") || l).cloneNode(true);
      k.querySelectorAll("button, output, input, select, textarea, svg").forEach((x) => x.remove());
      const t = k.textContent.replace(/\s+/g, " ").trim();
      if (t) c.setAttribute("aria-label", t);
    });
    document.querySelectorAll(".chart:not([aria-label])").forEach((g) => {
      let p = g.previousElementSibling;
      while (p && !p.matches(".chart-title, .panel-head, h3, h4")) p = p.previousElementSibling;
      const t = p ? (p.matches(".panel-head") ? p.querySelector("h3") : p) : g.closest(".panel") && g.closest(".panel").querySelector("h3");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", `Chart: ${t ? t.textContent.replace(/\s+/g, " ").trim() : "results"}`);
    });
  }
  function syncUi() {
    syncBuilder(); syncAv(); syncCosts(); syncMine(); syncPrices(); syncEcon();
    try { drawHero(); } catch (e) { console.warn("hero", e); }
    $("tauOut").textContent = `$${S.tau} / t CO₂e`; $("tau").value = S.tau;
    if ($("tankRefuel")) $("tankRefuel").checked = !!S.tankRefuel;
    syncOpsUi(); syncSta(); syncBattery();
    $("laborHr").value = S.laborHr; $("laborMi").value = S.laborMi; $("remote").value = S.remote;
    $("laborHrWrap").hidden = S.laborMode !== "hour"; $("laborMiWrap").hidden = S.laborMode !== "mile";
    $("gridMode").value = S.gridMode; $("gridCustomWrap").hidden = S.gridMode !== "custom"; $("gridCustom").value = S.gridCustom;
    syncElec(); syncFem();
    $("showCarbon").checked = S.showCarbon;
    for (const id of ["tcoMode", "tatcoLabMode", "stdPayMode", "priceCase", "laborMode", "groupKey", "costView", "ghgScope", "vcRecycle", "ghgBy", "ghgUnit", "tpView", "cmpMetric", "cmpStyle"]) {
      const el = $(id);
      if (!el) continue;
      el.querySelectorAll("button").forEach((b) => {
        const on = b.dataset.v === S[id];
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
      });
    }
    if ($("ghgScopeSide")) {
      $("ghgScopeSide").querySelectorAll("button").forEach((b) => {
        const on = b.dataset.v === S.ghgScope;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
      });
    }
    if ($("carbonBasis")) {
      $("carbonBasis").querySelectorAll("button").forEach((b) => {
        const on = b.dataset.v === (S.carbonBasis || "c2g");
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
      });
    }
    if ($("vcRecycleSide")) {
      $("vcRecycleSide").querySelectorAll("button").forEach((b) => {
        const on = b.dataset.v === S.vcRecycle;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
      });
    }
    if ($("vcRecycle")) $("vcRecycle").hidden = noVc(S.ghgScope);
    if ($("vcRecycleSideWrap")) $("vcRecycleSideWrap").hidden = noVc(S.ghgScope);
    if ($("cmpStyle")) $("cmpStyle").hidden = S.cmpMetric === "tp";
    if ($("ghgUnit")) $("ghgUnit").hidden = S.ghgBy !== "gas";
    $("lcaInd").value = S.lcaInd;
    $("lcaBy").querySelectorAll("button").forEach((b) => {
      const on = b.dataset.v === S.lcaBy;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", String(on));
    });
    $("lcaBy").hidden = LCA_IND[S.lcaInd].kind === "air";
    const srcBtn = $("lcaBy").querySelector('button[data-v="source"]');
    if (srcBtn) srcBtn.hidden = !(S.lcaInd === "en_total" || S.lcaInd === "en_fossil");
    document.querySelectorAll(".tabs button").forEach((b) => {
      const on = b.dataset.tab === S.tab;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("on", p.id === "tab-" + S.tab));
    const nCust = countCustomAssumptions(), mb = $("mobileChangesBadge");
    if (mb) { mb.hidden = !nCust; mb.textContent = `${nCust} custom`; }
    const all = selRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success, all: true });
    syncTcoControls(all);
    syncChips(all);
    banner(all);
    syncBoxes();
    writeHash();
  }
  function calculate() {
    syncOps();
    $("calcStatus").textContent = "Calculating…";
    $("calc").disabled = true;
    setTimeout(() => {
      try {
        const p = params();
        const rows = SIMULATED ? rowsNow() : [];
        drawStaNote(p);
        const msg = `Not simulated yet: ${opLabel(S.op)} in ${S.year}. See the note under “Cab”.`;
        if (!SIMULATED) {
          $("kpis").innerHTML = "";
          $("loadPanel").hidden = true;
          for (const id of ["costChart", "tpChart", "tpDriversChart", "ghgChart", "carbonChart", "abChart", "toChart", "spChart", "flChart", "msrpChart", "matChart", "lcaChart"]) empty(id, msg);
          AN_RUN++; MC_RUN++; MC = null; $("mcOut").hidden = true;
          for (const id of ["breakevenTable", "abTable", "abCap", "beTable", "beNone", "beCap", "toCap", "spCap", "anSum", "flKpis", "flTable", "flCap"]) $(id).innerHTML = "";
        } else {
          drawKpis(rows, p);
          if (S.tab === "cost") drawCost(rows, p);
          if (S.tab === "throughput") drawThroughput(rows, p);
          // life-cycle GHG at dense freight uses the paper's "full payload" rows (fig_lifecycle_ghg.py: all NMFC 65 rows)
          if (S.tab === "ghg") drawGhg(S.density === "weight" && S.vehicle !== "c8tank" ? rowsNow({ density: "full" }) : rows, p);
          if (S.tab === "carbon") { drawCarbon(rows, p); drawAbatement(rows, p); }
          if (S.tab === "sens") drawSens(rows, p).catch((e) => { console.error(e); $("beCap").textContent = "The analysis failed: " + e.message; });
          if (S.tab === "fleet") drawFleet(rows, p);
          if (S.tab === "vehicle") drawVehicle(rows, p);
          if (S.tab === "lca") drawLca(S.density === "weight" && S.vehicle !== "c8tank" ? rowsNow({ density: "full" }) : rows, p);
          if (S.tab === "lca") drawMaterials(rows, p);
        }
        if (S.tab === "compare") drawCompare();
        if (S.tab === "map") drawMap(p);
        if (S.tab === "bridge") drawBridge();
        if (S.tab === "day") drawDayTab();
        if (S.tab === "outlook") drawOutlook();
        setDirty(false);
        loaded();
        nameControls();
        if (TOUR_CALC) TOUR_CALC();
        LINKED = false;
        $("calcStatus").textContent = `Updated ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}.`;
      } catch (e) {
        console.error(e);
        loaded();
        if (LINKED) { toStudy(); return; } // settings of a link or file that cannot be calculated
        $("calcStatus").textContent = "Something went wrong while calculating: " + e.message + " Reset assumptions to start again.";
      } finally {
        $("calc").disabled = false;
      }
    }, 20);
  }

  /* ---------------- URL state ---------------- */
  function writeHash() {
    const d = {};
    for (const k in S) if (JSON.stringify(S[k]) !== JSON.stringify(DEFAULT[k]) && k !== "preset") d[k] = S[k];
    for (const k of ["laborHr", "laborMi", "remote"]) if (S[k] === base[k]) delete d[k];
    const h = Object.keys(d).length ? "#s=" + encodeURIComponent(JSON.stringify(d)) : "";
    if (location.hash !== h) history.replaceState(null, "", location.pathname + location.search + h);
  }
  // Settings from links, files and saved lists are not trusted: an unknown name or a value of the wrong kind or out of
  // bounds is left out, so the study's value stays. Returns { st: the readable settings, bad: how many were left out }.
  let LINKED = false; // the current settings came from outside and have not been calculated yet
  const badText = (n) => (n < 0 ? "This link is damaged, so the study's settings are shown." : `${n} ${n === 1 ? "setting" : "settings"} could not be read and ${n === 1 ? "was" : "were"} set to the study's value.`);
  function cleanState(d) {
    const obj = (v) => !!v && typeof v === "object" && !Array.isArray(v), st = {};
    if (!obj(d)) return { st, bad: -1 };
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), str = (v) => typeof v === "string", bool = (v) => typeof v === "boolean";
    const num = (lo, hi) => (v) => typeof v === "number" && v >= lo && v <= hi, or0 = (f) => (v) => v === null || f(v), strs = (v) => Array.isArray(v) && v.every(str);
    const opt = (id) => (v) => { const el = $(id); if (!el) return str(v); const l = el.tagName === "SELECT" ? [...el.options].map((o) => o.value) : [...el.querySelectorAll("[data-v]")].map((b) => b.dataset.v); return l.length ? l.includes(String(v)) : str(v); };
    let bad = 0;
    // an object's entries one by one; entries without a test are kept only where `other` says so
    const part = (tests, other) => (v) => { if (!obj(v)) return undefined; const o = {}; for (const k in v) { if (!own(v, k)) continue; const f = own(tests, k) ? tests[k] : other; if (!f) continue; if (f(v[k], k)) o[k] = v[k]; else bad++; } return o; };
    const modes = (f) => ["paper", "truck", "pipe", ...(MIX[f] ? ["mix"] : []), ...(f === "hydrogen" ? Object.keys(HDSAM_MODE) : []), ...(HCSAM[f] ? [...Object.keys(HCSAM_MODE), "rail"] : [])];
    const leg = (f) => (v) => { const o = part({ mode: (x) => modes(f).includes(x), mi: num(0, 3000) })(v); if (o && obj(v.sh)) o.sh = part({}, num(0, 100))(v.sh); return o; };
    const any = num(0, 1e7), seg = (id) => [id, opt(id)];
    const test = Object.assign(Object.fromEntries(["tcoMode", "tatcoLabMode", "stdPayMode", "priceCase", "laborMode", "groupKey", "costView", "ghgScope", "vcRecycle", "ghgBy", "ghgUnit", "tpView", "cmpMetric", "cmpStyle", "carbonBasis", "priceBasis", "density", "success", "lcaBy", "brSet"].map(seg)), {
      preset: (v) => v === "custom" || DS.meta.scenarios.some((x) => x.id === v), vehicle: (v) => str(v) && own(VEHICLES, v), duty: (v) => str(v) && own(DUTY_LABEL, v),
      year: (v) => DS.recs.some((r) => r.y === v), tab: (v) => str(v) && /^[a-z]+$/.test(v) && !!$("tab-" + v), metric: str, name: str,
      op: (v) => { if (!str(v)) return false; const q = v.split("|"); return q.length === 4 && own(LOG_LABEL, q[0]) && own(CAB_LABEL, q[1]) && own(ROLE_LABEL, q[2]) && ["Yes", "No"].includes(q[3]); },
      range: (v) => v === "best" || num(25, 2000)(v), rho: num(1, 60), cons: num(0, 50), tau: num(0, 2000), laborHr: or0(num(0, 500)), laborMi: or0(num(0, 20)), remote: or0(num(1, 1000)),
      gridMode: (v) => ["paper", "mix", "zero", "custom"].includes(v) || (str(v) && v.startsWith("reg:") && !!LCA && LCA.meta.regions.includes(v.slice(4)))
        || (str(v) && v.startsWith("aeo:") && !!ELX && !!ELX.aeo && ELX.aeo.cases.some((c) => c.id === v.slice(4))), gridCustom: num(0, 1500),
      pwMode: (v) => ["study", "median", "best", "pick"].includes(v),
      fixedVmt: or0(num(5000, 600000)), stdPayTons: or0(num(1, 35)), vmtPreset: str, payPreset: str, showCarbon: bool, tankRefuel: bool, trip2: bool, bat: (v) => v === "study" || v === "low", hidePt: strs, hidePw: strs, brPick: strs,
      cmpList: (v) => strs(v) && v.length >= 2 && v.length <= 4 && !v.some((k) => k.startsWith("tour:")), lcaInd: (v) => str(v) && own(LCA_IND, v), bndKey: str, bndWho: str, flowPt: or0(str), flowRng: or0(num(25, 2000)),
      mine: or0(obj), an: obj, fleet: obj, fem: obj, elMix: obj, av: obj, cost: obj, sta: obj, loads: obj, cmpBy: obj,
    });
    // objects whose entries are checked one by one
    const parts = { price: part(Object.fromEntries(PRICES.map((x) => [x.k, any]))), econ: part(Object.fromEntries(ECON.map((x) => [x.k, x.int ? num(x.min, x.max) : any]))),
      ngd: part({ deliv: or0(num(0, 20)), station: or0(num(0, 20)) }),
      pwPick: part(Object.fromEntries(Object.keys(T.PW_CHOICES).map((f) => [f, (x) => T.PW_CHOICES[f].includes(x)]))), allow: part({ lb: num(0, 6000), bet: bool, cng: bool, h2: bool }),
      ops: part({ load: num(0, 5), unload: num(0, 5), dwell: num(0, 5), dispatch: num(0.05, 1), tohMin: or0(num(0, 120)), stops: or0(num(1, 20)), depotKw: or0(num(10, 2000)), mw: or0(num(0.1, 10)), cFast: or0(num(0.1, 6)), cSlow: or0(num(0.05, 6)) }),
      dpar: part(Object.fromEntries(Object.keys(DEFAULT.dpar).map((k) => [k, DPAR_SEL.includes(k) ? str : num(0, 1e5)]))),
      deliv: (v) => { if (!obj(v)) return undefined; const o = {}; for (const f in DELIV) if (own(v, f)) { const x = leg(f)(v[f]); if (x) o[f] = x; else bad++; } return o; },
      idx: part({ type: (v) => v === "none" || own(INDEX, v), from: or0(num(1900, 2200)), to: or0(num(1900, 2200)), a: or0(num(0, 1e6)), b: or0(num(0, 1e6)) }) };
    for (const k in d) {
      if (!own(d, k)) continue;
      if (own(parts, k)) { const v = parts[k](d[k]); if (v) st[k] = v; else bad++; }
      else if (own(test, k)) { if (test[k](d[k])) st[k] = d[k]; else bad++; } // other names are from older versions
    }
    if (st.ops) st.ops = Object.assign({}, DEFAULT.ops, st.ops);
    if (st.ngd) st.ngd = Object.assign({}, DEFAULT.ngd, st.ngd);
    if (st.pwPick) st.pwPick = Object.assign({}, DEFAULT.pwPick, st.pwPick);
    if (st.idx && own(INDEX, st.idx.type) && Number(st.idx.from) !== (DS.meta.dollar_year || 2024)) st.idx = Object.assign({}, st.idx, { from: DS.meta.dollar_year || 2024, a: INDEX[st.idx.type].v[DS.meta.dollar_year || 2024] }); // costs are in the study's dollars
    if (st.mine && st.mine.name != null) st.mine = Object.assign({}, st.mine, { name: String(st.mine.name) });
    return { st, bad };
  }
  // the study's settings, after settings that cannot be shown
  function toStudy() {
    LINKED = false;
    const keep = { tab: S.tab };
    S = JSON.parse(JSON.stringify(DEFAULT)); Object.assign(S, base);
    if ($("tab-" + keep.tab)) S.tab = keep.tab;
    pendingUi = false;
    syncUi(); calculate();
    toast("These settings could not be calculated, so the study's settings are shown.", { duration: 7000 });
  }
  // show the settings of the address bar
  function openLink(bad) {
    if (bad === undefined) bad = readHash();
    BOX_MSG.clear();
    try { syncUi(); } catch (e) { console.error(e); toStudy(); return; }
    calculate();
    if (bad) toast(badText(bad), { duration: 7000 });
  }
  function readHash() {
    const m = location.hash.match(/s=([^&]+)/);
    if (!m) return 0;
    let bad = 0;
    LINKED = true;
    try {
      const q = cleanState(JSON.parse(decodeURIComponent(m[1]))), d = q.st;
      bad = q.bad;
      delete d.mult; // links from the first version (price sliders)
      delete d.util; // the utilization slider became "Hours with freight" in Operations
      delete d.metric; // results are always per ton-mile, as in the study
      Object.assign(S, d);
      if (![...$("density").options].some((o) => o.value === S.density)) S.density = DEFAULT.density;
      S.price = Object.assign({}, d.price || {});
      S.deliv = JSON.parse(JSON.stringify(DEFAULT.deliv));
      for (const f in d.deliv || {}) if (S.deliv[f]) Object.assign(S.deliv[f], d.deliv[f]);
      S.dpar = Object.assign({}, DEFAULT.dpar, d.dpar || {});
      S.econ = Object.assign({}, d.econ || {});
      S.idx = Object.assign({}, DEFAULT.idx, d.idx || {});
      S.allow = Object.assign({}, DEFAULT.allow, d.allow || {});
      S.pwPick = Object.assign({}, DEFAULT.pwPick, d.pwPick || {});
      cleanSta();
    } catch (e) { bad = -1; } // not readable at all
    return bad;
  }

  /* ---------------- downloads ---------------- */
  function toCsv(rows) {
    if (!rows || !rows.length) return "";
    const flat = rows.map((r) => { const o = {}; for (const k in r) { if (r[k] && typeof r[k] === "object") for (const q in r[k]) o[k + "_" + q] = r[k][q]; else o[k] = r[k]; } return o; });
    const cols = uniq(flat.flatMap(Object.keys));
    const esc = (v) => (v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
    return [cols.join(","), ...flat.map((o) => cols.map((c) => esc(o[c])).join(","))].join("\n");
  }
  function download(kind) {
    const head = `# Heavy-Duty Truck Decarbonization Explorer, data ${DS.meta.run_label || DS.meta.source_run} (${DS.meta.built}); view: ${location.href}\n`;
    const blob = new Blob([head + toCsv(LAST[kind])], { type: "text/csv" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `truck_explorer_${kind}_${(S.name || S.preset).replace(/[^A-Za-z0-9_-]+/g, "_")}.csv` });
    a.click(); URL.revokeObjectURL(a.href);
  }
  let toastTimer = null;
  function toast(msg, opts) {
    const t = $("toast");
    clearTimeout(toastTimer);
    t.innerHTML = "";
    t.appendChild(document.createTextNode(msg));
    if (opts && opts.actionLabel && opts.onAction) {
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "toast-action"; btn.textContent = opts.actionLabel;
      btn.addEventListener("click", () => {
        clearTimeout(toastTimer);
        t.classList.remove("show");
        opts.onAction();
      });
      t.appendChild(btn);
    }
    t.classList.add("show");
    toastTimer = setTimeout(() => t.classList.remove("show"), (opts && opts.duration) || 2400);
  }

  /* ---------------- checks of the number boxes ----------------
     A number that is not possible is not used: the box goes back to the number before, with a note. A blank box goes back
     to the study's value. A number far from the study's is used, with a note under the box and above the results. */
  const BOX_MSG = new Map(); // box id -> [kind, text] after an entry that was not used
  const BOX_LAST = new WeakMap();
  const boxText = (v) => { const a = Math.abs(v); return Number.isFinite(v) ? (a >= 1e6 ? fmt(v, 0) : Number(v.toPrecision(a >= 100 ? 6 : 4)).toLocaleString("en-US", { maximumFractionDigits: a >= 100 ? 0 : 4 })) : "–"; };
  const ECON_BOX = { disc: [50, 0, 15], taxExcise: [100, 0, 30], taxSales: [100, 0, 20], markup: [300, 0, 100], rvGamma: [100, 2, 40], ins: [10, 0.01, 1], insRv: [100, 0.1, 20], reg: [1e5, 0, 1e4], toll: [10, 0, 0.5], perm: [10, 0, 0.5], mrMult: [20, 0.3, 3] };
  // { lo, hi: limits; empty: what a blank box becomes (undefined: blank is allowed, null: blank is not); usual: [from, to]; study: text }
  function boxRule(el) {
    const id = el.id, k = id.slice(id.indexOf("_") + 1), is = (p) => id.startsWith(p), n = (x, d) => (x === "" ? d : Number(x));
    const r = { lo: n(el.min, -Infinity), hi: n(el.max, Infinity) };
    const set = (lo, hi, o) => Object.assign(r, { lo, hi }, o);
    const nums = /\(20\d\d/.test(el.placeholder) ? [] : (el.placeholder.match(/-?[\d,]*\.?\d+/g) || []).map((x) => Number(x.replace(/,/g, ""))).filter((x) => x > 0);
    const near = (lo, hi) => { if (nums.length) { r.usual = [Math.min(...nums) * lo, Math.max(...nums) * hi]; r.study = el.placeholder.replace(/^study: /, "").replace(/ \(.*/, ""); } };
    if (is("price_")) {
      const d = PRICES[Number(k)], pp = priceParts(d, S.year, S.priceCase), ref = S.priceBasis === "plant" && pp.rest != null ? pp.prod : pp.ref;
      const all = ["l", "m", "h"].map((c) => paperPrice(d, S.year, c)).concat(ref).filter((x) => x > 0);
      if (all.length) set(0, Number((25 * Math.max(...all)).toPrecision(2)), { empty: Number(ref).toFixed(d.d), study: Number(ref).toFixed(d.d), usual: [Math.min(...all) / 3, 3 * Math.max(...all)] });
    } else if (is("ngd_")) { const v = NG_STUDY(CASE_IX[S.priceCase], S.year)[k] * DSL_KWH_GAL; set(0, 20, { empty: v.toFixed(2), study: v.toFixed(2), usual: [0, 5 * v] }); }
    else if (is("econ_")) {
      const d = ECON[Number(k)], v = toShown(d, d.meta(DS.meta)), q = ECON_BOX[d.k], t = String(v);
      Object.assign(r, { empty: t, study: boxText(v) });
      if (q) Object.assign(r, { lo: 0, hi: q[0], usual: [q[1], q[2]] });
    } else if (is("cost_")) { set(0, COSTS.find((x) => x.k === k).hi); near(1 / 4, 4); }
    else if (is("mine_")) {
      set(MINE_NUM[k][0], MINE_NUM[k][1]);
      if (k === "rng") { const h = S.mine && mineHints(S.mine); if (h && h.tiers.length) set(h.tiers[0], h.tiers[h.tiers.length - 1], { why: "the ranges simulated for this powertrain" }); }
      else near(k === "price" ? 0.4 : 1 / 3, 3);
    } else if (is("fem_")) { const u = FEM_U[femi().u][1]; set(-1000 * u, 3000 * u, { usual: [-150 * u, 250 * u] }); near(0, 0); r.usual = [-150 * u, 250 * u]; }
    else if (is("av_")) set(AV_NUM[k][0], AV_NUM[k][1], { empty: String(DEFAULT.av[k]) });
    else if (is("ops")) { near(1 / 5, 5); if (/not used/.test(el.placeholder)) r.unused = "Not used here: this scenario is point-to-point service."; }
    else if (is("dmi_")) { r.empty = String(DEFAULT.deliv[k].mi); }
    else if (is("dsh_") || is("el_") || is("loadSh")) r.empty = "0";
    else if (/^(tr|pi|pay)_/.test(id)) r.empty = String(DEFAULT.dpar[id]);
    else if (id === "laborHr") set(0, 500, { empty: String(base.laborHr), study: boxText(base.laborHr), usual: [15, 120] });
    else if (id === "laborMi") set(0, 20, { empty: String(base.laborMi), study: boxText(base.laborMi), usual: [0.2, 3] });
    else if (id === "remote") set(1, 1000, { empty: String(base.remote), study: boxText(base.remote), usual: [1, 50] });
    else if (id === "rho") r.empty = String(DEFAULT.rho);
    else if (id === "loadTare") r.empty = String(DEFAULT.loads.tare);
    else if (id === "loadCut") r.empty = String(DEFAULT.loads.cut);
    else if (id === "allowLb") Object.assign(r, { empty: String(DEFAULT.allow.lb), study: "2,000", usual: [0, 2000] });
    else if (id === "gridCustom") r.empty = null;
    else if (id === "fixedVmt") r.usual = [10000, 250000];
    else if (id === "anPctV") r.empty = String(AN_DEF.pct);
    else if (id === "mcN") r.empty = String(AN_DEF.n);
    else if (id === "flN") r.empty = String(FL_DEF.n);
    return r;
  }
  const boxHidden = (el) => !!el.closest("[hidden]") || el.disabled;
  // the note of a number that is used but unusual, or ""
  function boxOdd(el) {
    if (el.value === "" || boxHidden(el)) return "";
    const v = Number(el.value), r = boxRule(el);
    if (r.unused) return r.unused;
    if (!r.usual || !Number.isFinite(v) || (v >= r.usual[0] * (1 - 1e-9) && v <= r.usual[1] * (1 + 1e-9))) return "";
    return (v > r.usual[1] ? "Very high" : "Very low") + (r.study ? ` (study: ${r.study})` : "") + ". The results use this number.";
  }
  function paintBox(el, kind, text) {
    const id = "msg_" + el.id;
    let p = $(id);
    el.classList.toggle("box-err", kind === "err"); el.classList.toggle("box-odd", kind === "odd");
    if (!text) { if (p) p.remove(); el.removeAttribute("aria-describedby"); return; }
    if (!p) {
      p = document.createElement("p"); p.id = id;
      (el.closest(".mix") || el.closest(".deliv .row") || el.closest("label") || el).after(p);
    }
    p.className = "box-msg " + kind; p.setAttribute("role", kind === "err" ? "alert" : "status");
    if (p.textContent !== text) p.textContent = text;
    el.setAttribute("aria-describedby", id);
  }
  const boxes = () => [...document.querySelectorAll("input[type=number][id]")];
  function syncBoxes() {
    const odd = [];
    for (const el of boxes()) {
      const m = BOX_MSG.get(el.id), t = boxOdd(el);
      if (t && $("controlsPanel").contains(el) && !/^Not used/.test(t)) odd.push(el);
      if (m && m[0] === "err") paintBox(el, m[0], m[1]); else if (t) paintBox(el, "odd", t); else if (m) paintBox(el, m[0], m[1]); else paintBox(el, "", "");
    }
    const n = $("boxNote");
    n.hidden = !odd.length;
    if (odd.length) $("boxNoteText").innerHTML = `<strong>Check ${odd.length === 1 ? "this unusual input" : `these ${odd.length} unusual inputs`}:</strong> ` + odd.slice(0, 4).map((el) => `${esc(labelOf(el))}, ${boxText(Number(el.value))}${boxRule(el).study ? ` (study: ${esc(boxRule(el).study)})` : ""}`).join("; ") + (odd.length > 4 ? `; and ${odd.length - 4} more` : "") + ".";
  }
  function showBox(el) {
    if (!el) return;
    const b = $("mobileControlsToggle"), panel = $("controlsPanel");
    if (b && panel.classList.contains("mobile-collapsed") && b.offsetParent) b.click();
    for (let d = el.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
    el.scrollIntoView({ block: "center", behavior: "instant" });
    el.focus({ preventScroll: true });
  }
  function wireBoxes() {
    const isBox = (el) => el && el.tagName === "INPUT" && el.type === "number" && el.id;
    document.addEventListener("focusin", (e) => { if (isBox(e.target)) BOX_LAST.set(e.target, e.target.value); });
    // before the box's own handler
    document.addEventListener("change", (e) => {
      const el = e.target;
      if (!isBox(el)) return;
      const r = boxRule(el), prev = BOX_LAST.has(el) ? BOX_LAST.get(el) : el.defaultValue, wrong = el.validity && el.validity.badInput, v = Number(el.value);
      BOX_MSG.delete(el.id);
      if (el.value === "" && !wrong && r.empty !== null) {
        if (r.empty !== undefined) { el.value = r.empty; if (r.empty !== "0") BOX_MSG.set(el.id, ["info", `Blank, so set to ${boxText(Number(r.empty))}.`]); }
      } else if (wrong || el.value === "" || !Number.isFinite(v) || v < r.lo || v > r.hi) {
        e.stopImmediatePropagation();
        const lim = Number.isFinite(r.lo) && Number.isFinite(r.hi) ? `a number from ${boxText(r.lo)} to ${boxText(r.hi)}` : Number.isFinite(r.lo) ? `a number of ${boxText(r.lo)} or more` : "a number";
        el.value = prev;
        BOX_MSG.set(el.id, ["err", `Not used. Enter ${lim}${r.why ? ` (${r.why})` : ""}. ${prev === "" ? "The study's value is kept." : `${boxText(Number(prev))} is kept.`}`]);
        syncBoxes();
        return;
      }
      BOX_LAST.set(el, el.value);
      if (!$("controlsPanel").contains(el)) paintBox(el, "", "");
    }, true);
    $("boxNoteGo").addEventListener("click", () => showBox(boxes().find((el) => $("controlsPanel").contains(el) && el.classList.contains("box-odd") && !boxHidden(el) && !/^Not used/.test(boxOdd(el)))));
  }

  /* ---------------- events ---------------- */
  let base = {};
  function wire() {
    const fmtOpt = (s) => {
      const v = s.table === "C8" ? (s.application === "Fuel Tanker" ? "Class 8 tanker" : "Class 8 dry van") : "Class 7 box truck";
      return `<option value="${s.id}">${s.id} · ${s.year} · ${v} · ${DUTY_LABEL[s.duty_cycle]} · ${ROLE_LABEL[s.human_role].split(" (")[0]}</option>`;
    };
    const mainSc = DS.meta.scenarios.filter((s) => scGroup(s) === "main");
    const siSc = DS.meta.scenarios.filter((s) => scGroup(s) === "si");
    const y25Sc = DS.meta.scenarios.filter((s) => scGroup(s) === "y25");
    $("preset").innerHTML = `<optgroup label="Main manuscript (S1–S14)">${mainSc.map(fmtOpt).join("")}</optgroup>` +
      (siSc.length ? `<optgroup label="SI Appendix F (2035–2050 &amp; counterfactuals)">${siSc.map(fmtOpt).join("")}</optgroup>` : "") +
      (y25Sc.length ? `<optgroup label="${Y25_LABEL}">${y25Sc.map(fmtOpt).join("")}</optgroup>` : "") +
      `<option value="custom">Custom (built below)</option>`;
    $("preset").addEventListener("change", (e) => { if (e.target.value !== "custom") { applyPreset(e.target.value); S.name = ""; } update(); });
    $("vehicle").addEventListener("change", (e) => { S.vehicle = e.target.value; update(); });
    $("duty").addEventListener("change", (e) => { S.duty = e.target.value; update(); });
    $("year").addEventListener("change", (e) => { S.year = Number(e.target.value); update(); });
    const setOp = (i, v) => { const q = S.op.split("|"); q[i] = v; S.op = q.join("|"); update(); };
    $("role").addEventListener("change", (e) => setOp(2, e.target.value));
    $("cab").addEventListener("change", (e) => setOp(1, e.target.value));
    $("rest").addEventListener("change", (e) => setOp(3, e.target.value));
    $("comboNote").addEventListener("click", (e) => { const y = e.target.dataset && e.target.dataset.year; if (y) { S.year = Number(y); update(); } });
    $("density").addEventListener("change", (e) => { S.density = e.target.value; update(); });
    wireLoads();
    $("rho").addEventListener("change", (e) => { S.rho = Math.min(60, Math.max(1, Number(e.target.value) || 13.5)); update(); });
    $("rhoPresets").addEventListener("click", (e) => { const v = e.target.dataset && e.target.dataset.rho; if (v) { S.rho = Number(v); update(); } });
    $("allowLb").addEventListener("change", (e) => { S.allow = Object.assign({ cng: true }, S.allow, { lb: Math.min(6000, Math.max(0, Number(e.target.value) || 0)) }); update(); });
    $("allowBet").addEventListener("change", (e) => { S.allow = Object.assign({ cng: true }, S.allow, { bet: e.target.checked }); update(); });
    if ($("allowCng")) $("allowCng").addEventListener("change", (e) => { S.allow = Object.assign({ cng: true }, S.allow, { cng: e.target.checked }); update(); });
    $("allowH2").addEventListener("change", (e) => { S.allow = Object.assign({ cng: true }, S.allow, { h2: e.target.checked }); update(); });
    $("scSave").addEventListener("click", () => saveScenario());
    $("scReplace").addEventListener("click", () => saveScenario("replace"));
    $("scCopy").addEventListener("click", () => saveScenario("copy"));
    $("scCancel").addEventListener("click", () => { $("scAsk").hidden = true; $("scName").focus(); });
    $("scName").addEventListener("input", () => { $("scAsk").hidden = true; });
    $("scName").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveScenario(); } });
    $("scName").addEventListener("change", (e) => { S.name = e.target.value.trim(); update(); });
    $("savedList").addEventListener("click", (e) => {
      const i = e.target.dataset && e.target.dataset.i, j = e.target.dataset && e.target.dataset.del, list = loadSaved();
      if (i != null) restoreSaved(i);
      if (j != null && list[j]) {
        const idx = Number(j), removed = list[idx];
        list.splice(idx, 1); storeSaved(list); syncSaved();
        const redo = () => { if (S.tab === "map" || S.tab === "day") calculate(); };
        redo();
        toast(`Deleted “${removed.name}”.`, {
          duration: 5000,
          actionLabel: "Undo",
          onAction: () => {
            const cur = loadSaved();
            cur.splice(Math.min(idx, cur.length), 0, removed);
            storeSaved(cur.slice(0, 30));
            syncSaved(); redo();
            toast(`Restored “${removed.name}” to saved list.`);
          },
        });
      }
    });
    moveNotes();
    annotateAcronyms(document.querySelector(".layout"));
    wireTips();
    $("cmpBreak").addEventListener("click", (e) => {
      const b = e.target && e.target.closest && e.target.closest("button[data-v]");
      if (!b) return;
      S.cmpBy = Object.assign({}, S.cmpBy || {}, { [S.cmpMetric || "cost"]: b.dataset.v });
      syncUi(); calculate();
    });
    $("success").addEventListener("change", (e) => { S.success = e.target.value; update(); });
    $("rangeMode").addEventListener("change", (e) => { S.range = e.target.value === "best" ? "best" : Number($("range").value); update(); });
    $("pwMode").addEventListener("change", (e) => { S.pwMode = e.target.value; update(); });
    $("pwPick").addEventListener("change", (e) => { const f = e.target.dataset && e.target.dataset.pwf; if (!f) return; S.pwPick = Object.assign({}, S.pwPick, { [f]: e.target.value }); update(); });
    $("range").addEventListener("input", (e) => { S.range = Number(e.target.value); update(); });
    $("rangeTicks").addEventListener("click", (e) => { const v = e.target.dataset && e.target.dataset.rng; if (v) { S.range = Number(v); update(); } });
    wireMine(); wireBoxes();
    $("tau").addEventListener("input", (e) => { S.tau = Number(e.target.value); update(); });
    if ($("tankRefuel")) $("tankRefuel").addEventListener("change", (e) => { S.tankRefuel = e.target.checked; DAYH.key = null; DAYT.key = null; update(); });
    wireOps(); wireAv();
    $("laborHr").addEventListener("change", (e) => { S.laborHr = Math.max(0, Number(e.target.value) || 0); update(); });
    $("laborMi").addEventListener("change", (e) => { S.laborMi = Math.max(0, Number(e.target.value) || 0); update(); });
    $("remote").addEventListener("change", (e) => { S.remote = Math.max(1, Number(e.target.value) || 1); update(); });
    $("gridMode").addEventListener("change", (e) => { S.gridMode = e.target.value; update(); });
    wireElec(); wireFem(); wireBound();
    $("gridCustom").addEventListener("change", (e) => { S.gridCustom = Math.max(0, Number(e.target.value) || 0); update(); });
    $("showCarbon").addEventListener("change", (e) => { S.showCarbon = e.target.checked; if (S.showCarbon && !S.tau) toast("Set a carbon price to see the carbon-cost segment."); update(); });
    for (const id of ["tcoMode", "tatcoLabMode", "stdPayMode", "priceCase", "laborMode", "groupKey", "costView", "ghgScope", "vcRecycle", "ghgBy", "ghgUnit", "tpView", "cmpMetric", "cmpStyle"]) {
      const el = $(id);
      if (el) el.addEventListener("click", (e) => {
        const v = e.target.dataset && e.target.dataset.v; if (!v) return;
        S[id] = v;
        if (["costView", "ghgScope", "vcRecycle", "ghgBy", "ghgUnit", "tpView", "cmpMetric", "cmpStyle"].includes(id)) { syncUi(); calculate(); }
        else update();
      });
    }
    if ($("ghgScopeSide")) $("ghgScopeSide").addEventListener("click", (e) => {
      const v = e.target.dataset && e.target.dataset.v; if (!v) return;
      S.ghgScope = v; syncUi(); calculate();
    });
    if ($("carbonBasis")) $("carbonBasis").addEventListener("click", (e) => {
      const v = e.target.dataset && e.target.dataset.v; if (!v) return;
      S.carbonBasis = v; syncUi(); calculate();
    });
    $("recBtn").addEventListener("click", () => { S.vcRecycle = S.vcRecycle === "eol" ? "cutoff" : "eol"; syncUi(); calculate(); });
    if ($("vcRecycleSide")) $("vcRecycleSide").addEventListener("click", (e) => {
      const v = e.target.dataset && e.target.dataset.v; if (!v) return;
      S.vcRecycle = v; syncUi(); calculate();
    });
    if ($("flowPt")) $("flowPt").addEventListener("change", (e) => { S.flowPt = e.target.value; S.flowRng = null; renderPowertrainFlow(); writeHash(); });
    if ($("flowRng")) $("flowRng").addEventListener("change", (e) => { S.flowRng = Number(e.target.value); renderPowertrainFlow(); writeHash(); });
    $("cmpSlots").addEventListener("change", (e) => {
      const idx = e.target.dataset && e.target.dataset.cmpIdx;
      if (idx == null) return;
      S.cmpList[Number(idx)] = e.target.value;
      drawCompare(); writeHash();
    });
    $("cmpSlots").addEventListener("click", (e) => {
      if (e.target.id === "cmpAdd" && S.cmpList.length < 4) {
        const next = DS.meta.scenarios.map((x) => x.id).find((id) => !S.cmpList.includes(id)) || "S10";
        S.cmpList.push(next);
        drawCompare(); writeHash();
      } else if (e.target.dataset && e.target.dataset.cmpRm != null && S.cmpList.length > 2) {
        S.cmpList.splice(Number(e.target.dataset.cmpRm), 1);
        drawCompare(); writeHash();
      }
    });
    $("fixedVmt").addEventListener("change", (e) => {
      const v = Number(e.target.value);
      if (v >= 5000) { S.vmtPreset = "custom"; S.fixedVmt = Math.min(600000, v); }
      else { S.vmtPreset = "lit"; S.fixedVmt = null; }
      update();
    });
    $("vmtPresets").addEventListener("click", (e) => {
      const k = e.target.dataset && e.target.dataset.vmt;
      if (!k) return;
      S.vmtPreset = k; S.fixedVmt = null; update();
    });
    $("stdPayTons").addEventListener("change", (e) => {
      const v = Number(e.target.value);
      if (v >= 1) { S.payPreset = "custom"; S.stdPayTons = Math.min(35, v); }
      else { S.payPreset = "min"; S.stdPayTons = null; }
      update();
    });
    $("payPresets").addEventListener("click", (e) => {
      const k = e.target.dataset && e.target.dataset.pay;
      if (!k) return;
      S.payPreset = k; S.stdPayTons = null; update();
    });
    // switching tabs draws that tab straight away (+ ArrowLeft/Right/Home/End keyboard nav)
    document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", (e) => {
      S.tab = b.dataset.tab; if (b.tagName === "A") e.preventDefault();
      syncUi(); calculate();
    }));
    const tabBtns = [...document.querySelectorAll('.tabs button[role="tab"]')];
    const tabList = document.querySelector(".tabs");
    if (tabList) tabList.addEventListener("keydown", (e) => {
      const idx = tabBtns.indexOf(document.activeElement);
      if (idx < 0) return;
      let next = null;
      if (e.key === "ArrowRight") next = (idx + 1) % tabBtns.length;
      else if (e.key === "ArrowLeft") next = (idx - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabBtns.length - 1;
      if (next != null) {
        e.preventDefault();
        tabBtns[next].focus();
        S.tab = tabBtns[next].dataset.tab;
        syncUi(); calculate();
      }
    });
    const toggleChip = (e) => {
      const c = e.target.closest(".chip"); if (!c) return;
      if (c.dataset.pt) { const p = c.dataset.pt; S.hidePt = S.hidePt.includes(p) ? S.hidePt.filter((x) => x !== p) : [...S.hidePt, p]; update(); }
      else if (c.dataset.pw) { const p = c.dataset.pw; S.hidePw = S.hidePw.includes(p) ? S.hidePw.filter((x) => x !== p) : [...S.hidePw, p]; update(); }
    };
    $("ptChips").addEventListener("click", toggleChip);
    $("pwChips").addEventListener("click", toggleChip);
    $("reset").addEventListener("click", () => { BOX_MSG.clear(); const keep = { vehicle: S.vehicle, duty: S.duty, year: S.year, op: S.op, tab: S.tab }; S = JSON.parse(JSON.stringify(DEFAULT)); Object.assign(S, base, keep); update(); toast("Assumptions reset to the study's values."); });
    $("share").addEventListener("click", async () => { writeHash(); try { await navigator.clipboard.writeText(location.href); toast("Link copied: it opens this exact view."); } catch (e) { toast("Copy the address bar to share this view."); } });
    // citation copy buttons
    const copyText = async (txt, okMsg) => {
      try { await navigator.clipboard.writeText(txt); toast(okMsg); }
      catch (e) { toast("Could not copy automatically — select the text manually."); }
    };
    if ($("copyCite")) $("copyCite").addEventListener("click", () => {
      const txt = `${$("citation").textContent.trim()} [Explorer: ${$("versionStamp").textContent.trim()}]`;
      copyText(txt, "Citation copied to clipboard.");
    });
    if ($("copyBibtex")) $("copyBibtex").addEventListener("click", () => {
      const bib = `@article{martinez2026heavyduty,\n  author  = {Martinez, K. J. and Wagh, R. L. and Avraamidou, S.},\n  title   = {Comparing heavy-duty truck powertrains on delivered freight: The roles of payload, freight density, and driverless operation},\n  journal = {Applied Energy},\n  note    = {Under review; Interactive explorer ${$("versionStamp").textContent.trim()}}\n}`;
      copyText(bib, "BibTeX entry copied to clipboard.");
    });
    document.querySelectorAll("[data-press]").forEach((b) => b.addEventListener("click", () => $(b.dataset.press).click()));
    // highlights at the top of the page
    document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => {
      const [to, tab] = b.dataset.go.split(":"), still = window.matchMedia("(prefers-reduced-motion: reduce)").matches, behavior = still ? "auto" : "smooth";
      if (tab) { const t = $("tabbtn-" + tab); t.click(); t.focus({ preventScroll: true }); t.closest(".tabs").scrollIntoView({ block: "start", behavior }); return; }
      const el = $(to === "mine" ? "mineOn" : "preset"), box = to === "mine" ? $("mineBox") : el.closest(".step"), panel = $("controlsPanel"), mb = $("mobileControlsToggle");
      if (panel.classList.contains("mobile-collapsed") && mb.offsetParent) mb.click();
      for (let d = el.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
      // the panel has its own scroll bar on wide screens: set it, then bring the panel into view
      if (panel.scrollHeight > panel.clientHeight + 4 && getComputedStyle(panel).overflowY !== "visible") {
        const bar = panel.querySelector(".calc-bar"), gap = (bar ? bar.offsetHeight : 0) + 12;
        panel.scrollTop += box.getBoundingClientRect().top - panel.getBoundingClientRect().top - gap;
        document.querySelector(".layout, #layout")?.scrollIntoView({ block: "start", behavior });
        if (!document.querySelector(".layout, #layout")) panel.parentElement.scrollIntoView({ block: "start", behavior });
      } else box.scrollIntoView({ block: "start", behavior });
      el.focus({ preventScroll: true });
      box.classList.add("flash"); setTimeout(() => box.classList.remove("flash"), 1800);
    }));
    // mobile collapsible controls drawer
    const mBtn = $("mobileControlsToggle"), panel = $("controlsPanel");
    const setMobileOpen = (open) => {
      if (!mBtn || !panel) return;
      panel.classList.toggle("mobile-collapsed", !open);
      mBtn.setAttribute("aria-expanded", String(open));
    };
    if (mBtn && panel) {
      setMobileOpen(window.innerWidth > 980);
      mBtn.addEventListener("click", () => setMobileOpen(panel.classList.contains("mobile-collapsed")));
    }
    document.querySelectorAll("[data-dl]").forEach((b) => b.addEventListener("click", () => download(b.dataset.dl)));
    $("outPt").addEventListener("change", () => drawOutlook());
    $("calc").addEventListener("click", () => {
      calculate();
      if (window.innerWidth <= 980 && panel && !panel.classList.contains("mobile-collapsed")) {
        setMobileOpen(false);
        $("results").scrollIntoView({ behavior: "smooth" });
      }
    });
    window.addEventListener("hashchange", () => {
      S = JSON.parse(JSON.stringify(DEFAULT));
      Object.assign(S, base);
      openLink();
    });
    try { AUTO = localStorage.getItem("truckExplorerAuto") === "1"; } catch (e) { AUTO = false; }
    $("autoCalc").checked = AUTO;
    $("autoCalc").addEventListener("change", (e) => {
      AUTO = e.target.checked;
      try { localStorage.setItem("truckExplorerAuto", AUTO ? "1" : "0"); } catch (err) { /* private mode */ }
      if (AUTO && dirty) calculate();
    });
    // redraw charts that the browser left blank while the page was in the background
    document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(() => visibleCharts().forEach(ensureDrawn), 100); });
    PHONE_MQ.addEventListener("change", () => calculate()); // a phone that is turned, a window made narrower
    window.addEventListener("resize", () => visibleCharts().forEach((id) => { if ($(id).data) Plotly.Plots.resize($(id)); }));
  }

  /* ---------------- masthead truck, drawn from the selected scenario ---------------- */
  const HERO_KIND = { DICET: "Diesel", HET: "Diesel hybrid", PHET: "Plug-in hybrid", BET: "Battery electric", "CNG-ICET": "Natural gas", "CNG-HET": "Natural gas hybrid",
    MICET: "Methanol", AICET: "Ammonia", "HFCET-350bar": "Hydrogen fuel cell", "HFCET-700bar": "Hydrogen fuel cell", "HFCET-cc": "Hydrogen fuel cell",
    "MeOH-HET": "Methanol hybrid", "NH3-HET": "Ammonia hybrid", "MeOH-PHET": "Methanol plug-in hybrid", "NH3-PHET": "Ammonia plug-in hybrid", "CNG-PHET": "Natural gas plug-in hybrid",
    "PHFCET-350bar": "Hydrogen fuel-cell plug-in hybrid", "PHFCET-700bar": "Hydrogen fuel-cell plug-in hybrid", "PHFCET-cc": "Hydrogen fuel-cell plug-in hybrid" };
  const HERO_ROLE_TXT = {
    Driver: "one driver on board",
    "Relay driving": "relay drivers: a fresh driver takes over at the relay point, so the truck keeps moving",
    Driverless: "driverless: no one on board, a remote supervisor watches several trucks",
    "Driver(last-mile)": "drives itself, with a driver paid for the whole trip",
  };
  const HERO = { key: "" };
  const SKIN = "#f6c08e";
  // standing person, feet at (x, y)
  const heroPerson = (x, y, fill) => `<g transform="translate(${x} ${y})" fill="${fill}"><circle cx="0" cy="-33" r="6"/>` +
    `<path d="M-8 -25h16a3 3 0 0 1 3 3v12h-4v10h-6v-9h-2v9h-6v-10h-4v-12a3 3 0 0 1 3-3z"/></g>`;
  // driver seen through the cab window: head and shoulders, shoulders end at y0 + 12
  const heroDriver = (cx, cy) => `<g class="h-driver" fill="${SKIN}"><circle cx="${cx}" cy="${cy}" r="4.6"/><path d="M${cx - 8} ${cy + 12}a8 6.5 0 0 1 16 0z"/></g>`;
  function heroState() {
    const [log, cab, role, rest] = S.op.split("|");
    const own = mineOn() ? mineRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success, range: S.range })[0] : null; // the user's own truck, where it runs
    return { id: S.preset, veh: S.vehicle, duty: S.duty, year: S.year, log, cab, role, rest,
      mine: own ? { name: S.mine.name, kind: mineKind(S.mine), rng: own.rng } : null };
  }
  // green guide sign: duty cycle and the miles driven so far today (updated by the day animation)
  const heroSign = (txt) => `<g transform="translate(196 10)"><rect width="130" height="42" rx="5" fill="#2e7d4f"/><rect x="3" y="3" width="124" height="36" rx="3" fill="none" stroke="#ffffff" stroke-opacity=".8"/>` +
    `<text x="65" y="17" text-anchor="middle" class="h-sign-s">${txt}</text><text x="65" y="33" text-anchor="middle" class="h-sign"><tspan id="hdMiles">0</tspan> MI TODAY</text><rect x="62" y="42" width="6" height="30" fill="#ffffff" fill-opacity=".45"/></g>`;
  function heroSvg(st) {
    const box = st.veh === "c7box", tank = st.veh === "c8tank";
    const auto = st.role === "Driverless" || st.role === "Driver(last-mile)";
    const out = [];
    /* scenery */
    const sc = [];
    if (st.duty === "Local") {
      sc.push(`<g fill="#ffffff" fill-opacity=".1"><rect x="8" y="104" width="26" height="67"/><rect x="38" y="86" width="20" height="85"/><rect x="62" y="98" width="28" height="73"/><rect x="380" y="92" width="22" height="79"/><rect x="406" y="74" width="16" height="97"/><rect x="426" y="102" width="14" height="69"/></g>`, heroSign("LOCAL"));
    } else if (st.duty === "Regional") {
      sc.push(heroSign("REGIONAL"));
    } else {
      sc.push(`<path d="M0 171L56 130 112 150 180 114 248 146 316 120 380 142 440 122V171z" fill="#ffffff" fill-opacity=".07"/>`,
        `<g fill="#ffffff">${[[176, 62], [338, 16], [356, 60], [300, 66], [150, 74], [372, 30]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.1 + (i % 3) * 0.3}"/>`).join("")}</g>`,
        heroSign("LONG-HAUL"));
    }
    out.push(`<g class="scenery">${sc.join("")}</g>`);
    // top left: model year, then overnight rest or continuous operation
    const restIco = st.rest === "No"
      ? `<circle r="8" fill="none" stroke="#ffffff" stroke-width="1.8"/><path d="M0-4.5V0l3.5 2.5" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>`
      : st.duty === "Long-Haul" && st.role === "Driver" ? `<path d="M-1-8a8 8 0 1 0 8 10a6.5 6.5 0 1 1-8-10z" fill="#f6e7c1"/>`
        : `<rect x="-8" y="-8" width="16" height="16" rx="3" fill="#ffffff" fill-opacity=".9"/><text y="4.6" text-anchor="middle" class="h-p">P</text>`;
    const restTxt = st.rest === "No" ? "runs 24 h" : st.duty === "Long-Haul" && st.role === "Driver" ? "sleeps in cab" : "parked overnight";
    out.push(`<g class="h-top"><text class="h-year" x="12" y="30">${st.year}</text><g transform="translate(82 23)">${restIco}</g><text x="95" y="27" class="h-label">${restTxt}</text></g>`);
    out.push(`<path d="M0 171h440" stroke="#ffffff" stroke-opacity=".35" stroke-width="2"/><path class="h-lane" d="M8 182h424" stroke="#ffffff" stroke-opacity=".22" stroke-width="2" stroke-dasharray="22 16"/>`);
    /* truck */
    const t = [];
    const stripe = (x, y, w) => `<g opacity=".95">${["#8c564b", "#bcbd22", "#ff7f0e", "#2ca02c"].map((c, i) => `<rect x="${x + i * w / 4}" y="${y}" width="${w / 4}" height="7" fill="${c}"/>`).join("")}</g>`;
    const label = (x, y, s, txt) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="${s}" font-weight="500" fill="#0d5566" opacity=".85">${txt}</text>`;
    // the trailer says what it is, or carries the user's own truck's name, fuel and range
    const side = (x, y, s, txt) => (st.mine ? label(x, y - s * 0.55, s, esc(st.mine.name)) + label(x, y + s * 0.65, s - 2, `${st.mine.kind} · ${st.mine.rng} mi`) : label(x, y, s, txt));
    if (box) {
      t.push(`<rect x="112" y="80" width="180" height="72" rx="4" fill="url(#hg-trailer)"/>`, stripe(112, 140, 180), side(202, 112, 10, "26-ft box · pallets"));
    } else if (tank) {
      t.push(`<rect x="34" y="94" width="242" height="56" rx="28" fill="url(#hg-tank)"/><g stroke="#9fb3b9" stroke-width="1.5"><path d="M96 96v52M156 95v54M216 96v52"/></g>`,
        `<rect x="74" y="89" width="164" height="4" rx="2" fill="#d9e4e7"/><g fill="#c9d6d9"><rect x="92" y="85" width="12" height="6" rx="2"/><rect x="150" y="85" width="12" height="6" rx="2"/><rect x="208" y="85" width="12" height="6" rx="2"/></g>`,
        side(155, 126, 12, "liquid fuel · 9,500 gal"));
    } else {
      t.push(`<rect x="30" y="88" width="250" height="64" rx="5" fill="url(#hg-trailer)"/>`, stripe(30, 140, 250), side(155, 121, 12, `53-ft dry van · ${S.density === "mix" ? "varying loads" : "full load"}`));
    }
    // cab, window and driver
    let pod = null, win = null, drv = null;
    if (box && st.cab === "cabless") {
      t.push(`<path d="M290 152V80h22a50 50 0 0 1 50 50v22z" fill="url(#hg-cab)"/><rect x="350" y="138" width="12" height="8" rx="2" fill="#d9e4e7"/>`);
      pod = [300, 72];
    } else if (box) {
      t.push(`<path d="M296 152V104a6 6 0 0 1 6-6h34l26 26v28z" fill="url(#hg-cab)"/><rect x="350" y="138" width="14" height="9" rx="2" fill="#d9e4e7"/>`);
      win = "304,106 334,106 352,124 304,124"; drv = [318, 113]; pod = [306, 90];
    } else if (st.cab === "cabless") {
      t.push(`<path d="M284 152V124a6 6 0 0 1 6-6h48l22 22v12z" fill="url(#hg-cab)"/><g fill="#0d5566" opacity=".35"><rect x="294" y="126" width="30" height="7" rx="2"/><rect x="294" y="138" width="30" height="7" rx="2"/></g>`);
      pod = [318, 110];
    } else if (st.cab === "sleeper") {
      t.push(`<path d="M262 152V78a6 6 0 0 1 6-6h56a6 6 0 0 1 6 6v16l30 30v28z" fill="url(#hg-cab)"/><rect x="270" y="82" width="22" height="10" rx="3" fill="#0d5566" opacity=".35"/>`);
      win = "300,102 330,102 350,122 300,122"; drv = [314, 109]; pod = [300, 64];
      if (st.role === "Driver" && st.rest === "Yes") t.push(`<text x="280" y="64" class="h-zz">z z</text>`);
    } else {
      t.push(`<path d="M284 152V100a6 6 0 0 1 6-6h40l30 30v28z" fill="url(#hg-cab)"/><rect x="290" y="70" width="5" height="26" rx="2" fill="#d9e4e7"/>`);
      win = "298,102 330,102 350,122 298,122"; drv = [313, 109]; pod = [310, 86];
    }
    if (win) {
      t.push(`<polygon points="${win}" fill="#0d5566" opacity="${auto ? 0.32 : 0.6}"/>`);
      if (auto) { const [x, y] = drv; t.push(`<ellipse cx="${x + 18}" cy="${y + 8}" rx="2.2" ry="5" fill="#0d5566" opacity=".55"/>`); }
      else t.push(heroDriver(drv[0], drv[1]));
    }
    if (!box && st.cab !== "cabless") t.push(`<rect x="352" y="138" width="14" height="9" rx="2" fill="#d9e4e7"/>`);
    if (auto && pod) t.push(`<g class="h-pod"><rect x="${pod[0] + 8}" y="${pod[1] + 6}" width="3" height="4" fill="#d9e4e7"/><rect x="${pod[0]}" y="${pod[1]}" width="20" height="8" rx="4" fill="#9fe3ee"/></g>`);
    // chassis and wheels
    const wheels = box ? [170, 336] : [62, 92, 226, 256, 302, 346];
    t.push(box ? `<rect x="108" y="152" width="258" height="6" rx="2" fill="#082a33"/>` : `<rect x="26" y="152" width="342" height="6" rx="2" fill="#082a33"/>`,
      `<g fill="#082a33" stroke="#ffffff" stroke-opacity=".9" stroke-width="3">${wheels.map((x) => `<circle cx="${x}" cy="160" r="12"/>`).join("")}</g>`,
      `<g fill="#c9d6d9">${wheels.map((x) => `<circle cx="${x}" cy="160" r="4"/>`).join("")}</g>`);
    out.push(`<g class="truck">${t.join("")}</g>`);
    /* who is driving */
    const o = [];
    if (auto) {
      o.push(`<g class="lidar" fill="none" stroke="#9fe3ee" stroke-width="2" stroke-linecap="round"><path d="M370 118a14 14 0 0 1 0 22"/><path d="M378 110a26 26 0 0 1 0 38"/><path d="M386 102a38 38 0 0 1 0 54"/></g>`);
      if (st.role === "Driverless") o.push(`<g transform="translate(14 42)"><rect width="34" height="22" rx="3" fill="#ffffff" fill-opacity=".9"/><rect x="3" y="3" width="28" height="16" rx="2" fill="#1d3f6e"/><path d="M8 14l5-5 4 3 6-6" fill="none" stroke="#9fe3ee" stroke-width="1.6"/><rect x="15" y="22" width="4" height="5" fill="#ffffff" fill-opacity=".9"/>` +
        `<circle cx="50" cy="8" r="5.5" fill="${SKIN}"/><path d="M41 27a9 9 0 0 1 18 0z" fill="${SKIN}"/><g fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width="1.6" stroke-linecap="round"><path d="M66 4a8 8 0 0 1 0 12"/><path d="M72 0a15 15 0 0 1 0 20"/></g></g>` +
        `<text x="98" y="54" class="h-label">remote</text><text x="98" y="66" class="h-label">supervisor</text>`);
      else o.push(heroPerson(414, 171, SKIN), `<text x="438" y="84" text-anchor="end" class="h-label">driver for</text><text x="438" y="96" text-anchor="end" class="h-label">the last mile</text>`);
    } else if (st.role === "Relay driving") {
      o.push(heroPerson(412, 171, "#ffffff"),
        `<path d="M340 96Q376 70 404 118" fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width="2" stroke-dasharray="4 4" marker-start="url(#hg-arr)" marker-end="url(#hg-arr)"/>`,
        `<text x="372" y="80" text-anchor="middle" class="h-label">driver swap</text>`);
    }
    out.push(`<g class="who">${o.join("")}</g>`);
    return out.join("");
  }
  function heroCaption(st) {
    const sc = DS.meta.scenarios.find((x) => x.id === st.id);
    const head = sc ? `${st.id} · ${st.year}` : `Custom · ${st.year}`;
    const parts = [VEHICLES[st.veh].label, `${DUTY_LABEL[st.duty] || st.duty}, ${LOG_LABEL[st.log] || st.log}`, (CAB_LABEL[st.cab] || st.cab).toLowerCase(),
      HERO_ROLE_TXT[st.role] || st.role, st.rest === "Yes" ? "parked overnight" : "runs continuously"];
    if (st.mine) parts.unshift(`your truck “${esc(st.mine.name)}” (${st.mine.kind.toLowerCase()}, ${st.mine.rng}-mile range)`);
    return `<b>${head}</b> ${parts.join(" · ")}`;
  }
  function drawHero() {
    const g = $("heroScene");
    if (!g || !DS) return;
    HERO.sig = JSON.stringify(S, (k, v) => (UI_KEYS.includes(k) ? undefined : v)); // the day is rebuilt when a setting changes
    const st = heroState();
    const key = JSON.stringify(st);
    if (key === HERO.key) return;
    HERO.key = key;
    g.innerHTML = heroSvg(st);
    $("heroArt").setAttribute("aria-label", "Illustration: " + heroCaption(st).replace(/<[^>]+>/g, ""));
    $("heroDesc").innerHTML = heroCaption(st);
    $("heroPreset").value = S.preset;
  }
  function initHero() {
    if (!$("heroScene")) return;
    const defs = $("heroArt").querySelector("defs");
    defs.insertAdjacentHTML("beforeend", `<marker id="hg-arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5 0 10z" fill="#ffffff"/></marker>`);
    $("heroPreset").innerHTML = $("preset").innerHTML;
    const ids = DS.meta.scenarios.map((s) => s.id);
    const pick = (id) => { $("preset").value = id; $("preset").dispatchEvent(new Event("change")); };
    $("heroPreset").addEventListener("change", (e) => { if (e.target.value !== "custom") pick(e.target.value); });
    const step = (d) => { let i = ids.indexOf(S.preset); if (i < 0) i = d > 0 ? -1 : 0; pick(ids[(i + d + ids.length) % ids.length]); };
    $("heroPrev").addEventListener("click", () => step(-1));
    $("heroNext").addEventListener("click", () => step(1));
  }

  /* ---------------- a day in the life: the duty cycle, animated (masthead and the "Day in the life" tab) ----------------
     Built from the model's own cycle for the scenario, powertrain and range (data/dayplan.json, made by
     rev12_build/scripts/dayplan.mjs with js/ops.js): loading, waiting at the dock (dwell), driving, en-route refueling or
     charging stops, unloading or delivery stops, driving back, and the end-of-trip recharge or refuel. Trips run back to
     back for the day's operating hours, then the truck rests (a battery truck charges at the depot first).
     Operating hours a day: one driver = the model's operable hours a year over 261 weekdays (at most the 14-hour
     hours-of-service window); relay, driverless and around-the-clock operation = operable hours a year over 365 days.
     A relay driver change is drawn every 11 driving hours; the model gives it no time. */
  let DAYPLAN = null;
  const DAY_ACT = {
    drive: ["Driving", "#3fb68b"], load: ["Loading", "#f2c14e"], unload: ["Unloading", "#f08a4b"], stop: ["Delivery stop", "#f08a4b"], stoprf: ["Delivery stop with refueling", "#f08a4b"],
    wait: ["Waiting at the dock", "#a9b8bf"], charge: ["Charging", "#b07cc6"], refuel: ["Refueling", "#4aa3df"],
    rest: ["Parked overnight", "#27476e"], sleep: ["Sleeper-cab rest", "#27476e"], maint: ["Out of service (maintenance, daily average)", "#7d8790"],
  };
  const DAY_IDLE = new Set(["rest", "sleep", "maint"]);
  const hhmm = (h) => { const m = Math.round(((h % 24) + 24) % 24 * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const durTxt = (h) => (h >= 1 ? `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, "0")} min` : `${Math.max(1, Math.round(h * 60))} min`);
  function dayPlanFor(id, pt, rng) {
    if (!DAYPLAN) return null;
    const P = DAYPLAN.plans, base = (id || "").match(/^(?:SI-)?(S\d+)-/);
    for (const sid of [id, base && base[1]].filter(Boolean)) {
      const keys = Object.keys(P).filter((k) => k.startsWith(sid + "|" + pt + "|"));
      if (!keys.length) continue;
      const k = keys.find((x) => Number(x.split("|")[2]) === Number(rng)) || keys.sort((a, b) => Number(a.split("|")[2]) - Number(b.split("|")[2]))[0];
      return opsPlan(Object.assign({ key: k, rng: Number(k.split("|")[2]), fromBase: sid !== id }, P[k]), sid, pt);
    }
    return null;
  }
  // cheapest range per powertrain (and the cheapest powertrain) for a study scenario, with the current settings
  const DAY_BEST = new Map();
  function dayBest(id) {
    const ck = id + "|" + JSON.stringify([S.tcoMode, S.tatcoLabMode, S.priceCase, S.price, S.success, S.density, S.hidePt, S.hidePw, S.laborHr, S.tankRefuel, S.rho, S.loads, S.cons, S.trip2, S.ngd, S.allow, S.ops, S.sta, S.av, S.cost, S.remote, S.bat, BATS, S.pwMode, S.pwPick, S.econ, S.deliv, S.dpar, S.priceBasis]);
    if (DAY_BEST.has(ck)) return DAY_BEST.get(ck);
    const s = DS.meta.scenarios.find((x) => x.id === id);
    let out = { win: null, rng: {} };
    try {
      if (s) {
        const rows = selRows(DS, s, { density: s.application === "Fuel Tanker" ? "weight" : S.density, success: S.success })
          .filter((r) => r.pt !== "MY" && !S.hidePt.includes(r.pt) && !S.hidePw.includes(r.pw));
        const cf = T.configs(DS, rows, Object.assign({}, params(s, rows), { carbonPrice: 0 }));
        for (const c of cf) if (!out.rng[c.pt] || c.ta < out.rng[c.pt].ta) out.rng[c.pt] = c;
        const w = T.winner(cf, 0); out.win = w ? w.c.pt : null;
        if (staOn()) out.far = T.selectRows(DS, s, { density: s.application === "Fuel Tanker" ? "weight" : S.density, success: S.success }).map((r) => r.pt).filter((pt) => !out.rng[pt] && !S.hidePt.includes(pt));
      }
    } catch (e) { console.warn(e); }
    DAY_BEST.set(ck, out);
    return out;
  }
  // Fuel tankers refueling or charging at the stations they deliver to (what-if, off in the study). The study's tanker
  // stops at a public station or charger for each en-route refuel (5-min detour plus fill time) and fills up at the
  // depot at night. With the option, en-route fills happen during the 15-min unloading at the first stations (every
  // fill is shorter than that), so the cycle loses its en-route stop time and more cycles fit in the same operable
  // hours: activity x t_duty / (t_duty - t_route). Duty cycles from the day plans (S11 driver, S12 relay, S13/S14
  // driverless with/without overnight rest), by powertrain and range. Energy use and prices are unchanged.
  const TANK_G = new Map(), opsDesign = (r) => { const q = (r._o || r)._src || { a: r._o || r }; return opsReady() ? window.TruckOps.designIx(q.a, q.d) : 0; };
  function tankG(r) {
    if (r.app !== "Fuel Tanker" || !DAYPLAN) return 1;
    const id = r.role === "Driver" ? "S11" : /^Relay/.test(r.role) ? "S12" : r.rest === "Yes" ? "S13" : "S14";
    const key = `${id}|${r.pt}|${r.rng}`, ck = key + (OPSV ? OPSV.key : "") + (r.pt === "MY" ? JSON.stringify(S.mine) : "") + "|" + r.y + "|" + r.succ + "|" + r.cab + "|" + opsDesign(r);
    if (TANK_G.has(ck)) return TANK_G.get(ck);
    // v116 (audit 2026-12-27): the truck's own cycle (model year, program case) under the current inputs; v115 used the
    // day plan's median S11-S14 cycle for every model year (up to 1.7% off). The day plan only when the cycle data are missing.
    let P = null;
    const c = opsCycle(r);
    if (c) P = { t_duty: c.b.tDuty, t_route: c.b.tRoute };
    else { P = DAYPLAN.plans[key]; if (P && OPSV) P = opsPlan(Object.assign({ rng: r.rng }, P), id, r.pt); }
    const g = P && P.t_duty > 0 && P.t_route > 0 && P.t_duty > P.t_route ? P.t_duty / (P.t_duty - P.t_route) : 1;
    TANK_G.set(ck, g);
    return g;
  }
  const tankAtStations = (sc) => !!S.tankRefuel && sc.application === "Fuel Tanker";
  // fuel: what the user's own truck refuels with ("hydrogen" or "other"), else from the powertrain
  function dayCycle(P, pt, sc, fuel) {
    const segs = [], bet = pt === "BET", multi = (P.m || 0) > 0, tank = sc.application === "Fuel Tanker";
    const atSt = tankAtStations(sc) && multi;
    const nS0 = Math.round(P.n_stop || 0), nS = atSt ? 0 : nS0, tS = nS ? (P.t_route || 0) / nS : 0, credit = P.t_credit || 0;
    const legs = multi ? Array.from({ length: P.m + 1 }, () => P.L / (P.m + 1)) : [P.d_out, P.d_ret];
    const stopAt = Array.from({ length: nS }, (_, k) => P.L * (k + 1) / (nS + 1));
    const fuelTxt = bet ? "Charging en route at a megawatt charger" : (fuel ? fuel === "hydrogen" : /^HFCET/.test(T.fuelPt(pt))) ? "Refueling hydrogen en route" : "Refueling en route", lhPlug = !bet && T.archPt(pt) === "PHET" && sc.duty_cycle === "Long-Haul" ? "; the battery charges during the stop" : "";
    segs.push({ k: "load", d: P.t_load, txt: tank ? "Loading fuel at the terminal" : multi ? "Loading the truck at the depot" : "Hooking a loaded trailer (drop and hook)" });
    if (P.t_dwell > 0) segs.push({ k: bet && P.e_dwell > 0 ? "charge" : "wait", d: P.t_dwell,
      txt: bet && P.e_dwell > 0 ? "Waiting at the dock and charging at the depot" : "Waiting at the dock (check-in, paperwork)" });
    const dirOf = (li) => (li === legs.length - 1 ? (multi ? "back to the depot" : "back to base") : multi ? `to ${tank ? "station" : "stop"} ${li + 1}` : "to the customer");
    let pos = 0, si = 0;
    legs.forEach((len, li) => {
      let rem = len;
      while (si < nS && stopAt[si] <= pos + rem + 1e-9) {
        const part = stopAt[si] - pos;
        if (part > 0) { segs.push({ k: "drive", d: part / P.v, mi: part, dir: dirOf(li) }); pos += part; rem -= part; }
        segs.push({ k: bet ? "charge" : "refuel", d: tS, txt: fuelTxt + lhPlug + (credit > 0 ? ` (${durTxt(credit / nS)} of it during the driver's required break)` : "") });
        si++;
      }
      if (rem > 0) { segs.push({ k: "drive", d: rem / P.v, mi: rem, dir: dirOf(li) }); pos += rem; }
      if (multi && li < P.m) {
        const rf = atSt && li < nS0;
        segs.push({ k: rf ? "stoprf" : "stop", d: P.t_unload / P.m, n: li + 1,
          txt: `${tank ? "Unloading at station" : "Delivery stop"} ${li + 1} of ${P.m}` + (rf ? (bet ? " · charging at the station's charger meanwhile" : " · refueling at the station's pump meanwhile") : "") });
      }
      if (!multi && li === 0) segs.push({ k: "unload", d: P.t_unload, txt: "Dropping the trailer at the customer, hooking an empty one" });
    });
    const stay = Math.min(P.t_reset, P.t_stay || 0); // recharging at the depot between two tours, nobody on duty
    if (stay > 0.004) segs.push({ k: "charge", d: stay, txt: "Recharging at the depot before the next trip" });
    if (P.t_reset - stay > 0.004) segs.push({ k: bet ? "charge" : "refuel", d: P.t_reset - stay, txt: bet ? "Recharging at a megawatt charger before the next trip" : "Refueling before the next trip" });
    return segs.filter((s) => s.d > 1e-6);
  }
  // the trucks of the current settings (any scenario, study or custom): the cheapest configuration of each powertrain, the
  // cheapest powertrain, and the cycle of one of them from the duty-cycle engine, in the form of data/dayplan.json
  function dayLive(sc = scen(), range = S.range) {
    if (!opsReady()) return null;
    const o = { density: sc.application === "Fuel Tanker" ? "weight" : S.density, success: S.success, range };
    const rows = selRows(DS, sc, o).filter((r) => !S.hidePt.includes(r.pt) && !S.hidePw.includes(r.pw));
    const out = { sc, rows, win: null, rng: {} };
    if (staOn()) out.far = uniq(selRows(DS, sc, Object.assign({ all: true }, o)).map((r) => r.pt)).filter((pt) => !S.hidePt.includes(pt) && !rows.some((r) => r.pt === pt));
    if (!rows.length) return out;
    const cf = T.configs(DS, rows, Object.assign({}, params(sc, rows), { carbonPrice: 0 }));
    for (const c of cf) if (!out.rng[c.pt] || c.ta < out.rng[c.pt].ta) out.rng[c.pt] = c;
    const w = T.winner(cf.filter((c) => c.pt !== "MY"), 0);
    out.win = w ? w.c.pt : null;
    return out;
  }
  function livePlan(L, pt) {
    const k = L.rng[pt];
    if (!k) return null;
    const cs = L.rows.filter((r) => r.pt === pt && r.pw === k.pw && r.rng === k.range).map((r) => opsCycle(r)).filter(Boolean);
    if (!cs.length) return null;
    const avg = (f) => cs.reduce((a, c) => a + (f(c) || 0), 0) / cs.length, b = (n) => avg((c) => c.b[n]), R = cs[0].R;
    return { rng: k.range, L: b("vmtC"), d_out: R.lin ? R.Do : 0, d_ret: R.lin ? R.Dr : 0, m: R.lin ? 0 : cs[0].b.m, v: R.v,
      t_load: b("tLoad"), t_unload: b("tUnload"), t_dwell: b("tDwell"), n_stop: b("nStop"), t_route: b("tRoute"), t_credit: b("tCredit"),
      t_reset_need: b("tNeed"), t_reset: b("tReset"), t_stay: b("tStay"), t_duty: b("tDuty"), e_dwell: b("eDw"), n_cyc: b("n"), h_op: b("hOp"), vmt_yr: b("vmtYr") };
  }
  function buildDay(id, pt, rng, live) {
    const sc = live ? live.sc : DS.meta.scenarios.find((x) => x.id === id), P = live ? live.P : sc && dayPlanFor(id, pt, rng);
    if (!P || !(P.v > 0) || !(P.t_duty > 0)) return null;
    const one = sc.human_role === "Driver", relay = sc.human_role === "Relay driving";
    const H = one ? Math.min(14, P.h_op / 261) : Math.min(24, P.h_op / 365);
    const cont = H > 20, t0 = cont ? 0 : 6, tEnd = t0 + H, cyc = dayCycle(P, pt, sc, live && live.fuel);
    const ev = [];
    let t = t0, mi = 0, drv = 0, trip = 0, cut = false;
    const push = (e) => { ev.push(Object.assign({ a: t, b: t + e.d, mi0: mi, mi1: mi + (e.mi || 0), trip }, e)); t += e.d; mi += e.mi || 0; };
    while (t < tEnd - 1e-6 && trip < 40) {
      trip++;
      for (const s0 of cyc) {
        let s = Object.assign({}, s0);
        if (t + s.d > tEnd) { const f = (tEnd - t) / s.d; s.d *= f; if (s.mi) s.mi *= f; cut = true; }
        if (relay && s.k === "drive" && drv + s.d > 11) { // relay: a fresh driver takes over after 11 driving hours
          const f = (11 - drv) / s.d, a = Object.assign({}, s, { d: s.d * f, mi: (s.mi || 0) * f });
          if (a.d > 0) push(a);
          ev.push({ k: "swap", a: t, b: t, mi0: mi, mi1: mi, trip, txt: "Driver change at the relay point" });
          drv = 0; s.d -= a.d; s.mi = (s.mi || 0) - a.mi;
        }
        if (s.k === "drive") drv += s.d;
        if (s.d > 1e-6) push(s);
        if (cut) break;
      }
      if (cut) break;
    }
    const tripsDay = H / P.t_duty;
    if (!cont || tEnd < 24) {
      const restH = t0 + 24 - t;
      if (cont) push({ k: "maint", d: restH, txt: `Out of service for maintenance: the model's yearly downtime, about ${fmt(restH * 365 / 24, 0)} days a year, shown as a daily average` });
      else {
        const sleeper = sc.cab_type === "sleeper", bet = pt === "BET";
        const need = P.t_reset > 0.004 ? 0 : Math.min(restH, P.t_reset_need || 0);
        const where = cut ? (sleeper ? "at a truck stop" : "along the route") : "at the depot";
        if (need > 0.02) push({ k: bet ? "charge" : "refuel", d: need, txt: bet ? `Charging overnight ${where} (${durTxt(need)})` : `Refueling ${where} for the next day${T.archPt(pt) === "PHET" && where === "at the depot" ? "; the battery charges at the depot overnight" : ""}`, night: true });
        push({ k: sleeper ? "sleep" : "rest", d: t0 + 24 - t, night: true,
          txt: (sleeper ? "Driver sleeps in the sleeper cab; the truck waits " + where : sc.human_role === "Driverless" ? "Parked outside the 14-hour service window" : "Driver off duty; truck parked " + where) + (cut ? "; the trip goes on tomorrow" : "") });
      }
    }
    return { id, sc, pt, P, rng: P.rng, t0, H, ev, miDay: mi, trips: tripsDay, cut, relay, swaps: ev.filter((e) => e.k === "swap").length };
  }
  const dayEvAt = (D, t) => {
    const tt = t < D.t0 ? t + 24 : t;
    return D.ev.find((e) => e.k !== "swap" && tt >= e.a && tt < e.b) || D.ev[D.ev.length - 1];
  };
  const dayMiAt = (D, t) => { // miles since midnight
    const tt = t < D.t0 ? t + 24 : t, e = dayEvAt(D, t);
    if (tt >= 24 && D.t0 > 0) return 0;
    return e.mi1 > e.mi0 ? e.mi0 + (e.mi1 - e.mi0) * Math.min(1, Math.max(0, (tt - e.a) / (e.b - e.a))) : e.mi0;
  };
  // 24-hour bar: segments placed on the clock (midnight to midnight)
  function dayBarHtml(D, cls) {
    const segs = [];
    for (const e of D.ev) {
      if (e.k === "swap") { segs.push(`<i class="db-swap" style="left:${(100 * (e.a % 24) / 24).toFixed(2)}%" title="${hhmm(e.a)} ${e.txt}"></i>`); continue; }
      const parts = e.b > 24 && e.a < 24 ? [[e.a, 24], [24, e.b]] : [[e.a, e.b]];
      for (const [a, b] of parts) {
        const w = (b - a) / 24 * 100, L = (a >= 24 ? a - 24 : a) / 24 * 100;
        if (w > 0) segs.push(`<i class="db-seg" style="left:${L.toFixed(3)}%;width:${w.toFixed(3)}%;background:${DAY_ACT[e.k][1]}" title="${hhmm(e.a)}–${hhmm(e.b)} ${esc(e.txt || DAY_ACT[e.k][0])}"></i>`);
      }
    }
    return `<div class="db ${cls || ""}">${segs.join("")}<i class="db-now"></i></div>`;
  }
  const dayLegend = () => Object.entries(DAY_ACT).filter(([k]) => !["sleep", "stop", "stoprf"].includes(k))
    .map(([k, [n, c]]) => `<span><i style="background:${c}"></i>${n}</span>`).join("") + `<span><i class="sw"></i>Driver change (relay)</span>`;

  /* masthead overlay: clock, green mile sign, what the truck is doing, night */
  const DAYH = { D: null, t: 6, play: true, last: 0, pause: 0, key: "", pt: "auto", lastEv: null };
  function heroDayProps() {
    return `<g id="hdNight" opacity="0" pointer-events="none"><rect width="440" height="190" fill="#020c14"/>` +
      `<g fill="#ffffff">${[[40, 20], [120, 40], [160, 14], [330, 60], [250, 70], [60, 66], [300, 22]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1 + (i % 2) * 0.4}"/>`).join("")}</g></g>` +
      `<g id="hdClock" transform="translate(350 6)"><rect width="84" height="30" rx="6" fill="#ffffff" fill-opacity=".92"/>` +
      `<g id="hdSun" transform="translate(15 15)"><circle r="6" fill="#f2a93b"/></g><g id="hdMoon" transform="translate(15 15)" display="none"><path d="M-2-7a7 7 0 1 0 8 9a5.5 5.5 0 1 1-8-9z" fill="#27476e"/></g>` +
      `<text id="hdTime" x="52" y="20.5" text-anchor="middle" class="hd-time">06:00</text></g>` +
      `<g id="hdProp" pointer-events="none"></g>`;
  }
  function heroPropSvg(k, D, xAt) {
    const rearX = xAt != null ? xAt + 26 : D && D.sc.application === "Fuel Tanker" ? 30 : D && D.sc.table !== "C8" ? 106 : 26;
    const x = xAt != null ? xAt : Math.max(4, rearX - 26);
    if (k === "charge") return `<g transform="translate(${x} 104)"><rect width="16" height="66" rx="3" fill="#ffffff" fill-opacity=".92"/><rect x="3" y="6" width="10" height="16" rx="2" fill="#b07cc6"/>` +
      `<path class="hd-bolt" d="M9 8l-4 7h3l-1 6 4-8h-3z" fill="#ffffff"/><path d="M16 40c14 0 12 26 ${rearX - x - 2} 26" fill="none" stroke="#ffffff" stroke-width="2.4"/></g>`;
    if (k === "refuel") return `<g transform="translate(${x} 110)"><rect width="18" height="60" rx="3" fill="#ffffff" fill-opacity=".92"/><rect x="3" y="6" width="12" height="9" rx="2" fill="#4aa3df"/>` +
      `<path d="M18 26h6v18" fill="none" stroke="#ffffff" stroke-width="2.4"/><circle class="hd-drop" cx="24" cy="50" r="2.4" fill="#9fe3ee"/></g>`;
    if (D && D.sc.application === "Fuel Tanker" && (k === "load" || k === "stop" || k === "stoprf")) {
      // product moves by hose, not pallets: top-loading arm at the terminal rack; drop hose to the station's tank
      if (k === "load") return `<g><path d="M14 171V58" stroke="#ffffff" stroke-width="4"/><path d="M10 60h8" stroke="#ffffff" stroke-width="3"/>` +
        `<path d="M14 64h84v14" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"/><circle cx="14" cy="64" r="3.2" fill="#ffffff"/>` +
        `<rect x="92" y="77" width="12" height="5" rx="1.5" fill="#ffffff"/><circle class="hd-drop" cx="98" cy="86" r="2.4" fill="#f2c14e"/>` +
        `<circle class="hd-drop" cx="98" cy="86" r="2.4" fill="#f2c14e" style="animation-delay:.45s"/><text x="20" y="54" class="h-label">loading rack</text></g>`;
      const hose = `<g><path d="M38 136c-16 2-20 14-22 25" fill="none" stroke="#1d2b30" stroke-width="3.6" stroke-linecap="round"/><circle cx="38" cy="136" r="3" fill="#1d2b30"/>` +
        `<rect x="6" y="161" width="20" height="10" rx="2" fill="#ffffff" fill-opacity=".92"/><path d="M6 166h20" stroke="#9fb3b9" stroke-width="1.2"/>` +
        `<circle class="hd-drop" cx="16" cy="150" r="2.2" fill="#f2c14e"/><circle class="hd-drop" cx="16" cy="150" r="2.2" fill="#f2c14e" style="animation-delay:.45s"/>` +
        `<text x="4" y="78" class="h-label">into the station's tank</text><path d="M14 82v40" stroke="#ffffff" stroke-opacity=".5" stroke-width="1" stroke-dasharray="2 3"/></g>`;
      return k === "stoprf" ? hose + heroPropSvg(D.pt === "BET" ? "charge" : "refuel", Object.assign({}, D, { sc: Object.assign({}, D.sc, { application: "_" }) }), 404) : hose;
    }
    if (k === "load" || k === "unload" || k === "stop" || k === "stoprf") {
      const out = k !== "load";
      return `<g transform="translate(${x - 2} 132)"><g class="${out ? "hd-out" : "hd-in"}"><rect width="20" height="14" rx="1.5" fill="#d9a35a"/><path d="M0 7h20M10 0v14" stroke="#8a5a2b" stroke-width="1.2"/></g>` +
        `<path d="M${out ? 22 : 30} -8h${out ? -18 : 18}" stroke="#ffffff" stroke-width="2.2" marker-end="url(#hg-arr)"/></g>`;
    }
    if (k === "wait") return `<g transform="translate(${x + 2} 120)"><path d="M0 0h16M0 26h16M2 0c0 9 12 9 12 13S2 17 2 26M14 0c0 9-12 9-12 13s12 4 12 13" fill="none" stroke="#ffffff" stroke-width="2"/><path class="hd-sand" d="M4 22h8l-4-6z" fill="#f2c14e"/></g>`;
    if (k === "maint") return `<g transform="translate(${x + 2} 126) rotate(-30)"><path d="M0 0l14 14m-2-16a6 6 0 1 0 6 6" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/></g>`;
    if (k === "swap") return `${heroPerson(x + 14, 171, SKIN)}<text x="${x + 2}" y="120" class="h-label">new driver</text>`;
    return "";
  }
  function heroDayKey() { return [HERO.sig, DAYH.pt, DAYPLAN ? 1 : 0, opsReady() ? 1 : 0, OPSV ? OPSV.key : ""].join("|"); }
  function heroDayRebuild() {
    DAYH.key = heroDayKey();
    const id = S.preset, strip = $("dayStrip"), old = DAYH.D;
    if (!strip) return;
    const sc0 = DS.meta.scenarios.find((x) => x.id === id);
    let L = null;
    try { L = dayLive(); if (L && !L.rows.length) L = null; } catch (e) { console.warn("day", e); }
    const pre = !opsReady() && sc0 && DAYPLAN ? dayBest(id) : null; // until the duty-cycle data has loaded
    const A = L || pre, have = (p) => A && A.rng[p] && (L ? livePlan(L, p) : dayPlanFor(id, p, A.rng[p].range));
    const pts = A ? T.PT_ORDER.filter((p) => p !== "MY" && have(p)) : [], own = !!(L && have("MY"));
    const cheap = A && A.win && pts.includes(A.win) ? A.win : pts.includes("DICET") ? "DICET" : pts[0];
    const want = DAYH.pt, pt = want === "auto" ? (own ? "MY" : cheap) : want === "best" || !pts.includes(want) ? cheap : want;
    $("dayPt").innerHTML = (own ? `<option value="auto">${esc(S.mine.name)} (your truck)</option>` : "") +
      `<option value="${own ? "best" : "auto"}">Least-cost truck (${esc(T.PT_LABEL[cheap] || cheap || "–")})</option>` + pts.map((p) => `<option value="${p}">${esc(T.PT_LABEL[p] || p)}</option>`).join("");
    $("dayPt").value = pt === "MY" ? "auto" : pts.includes(want) ? want : own ? "best" : "auto";
    const body = pt === "MY" ? S.mine.pt : pt; // the powertrain the user's truck is copied from
    const D = !pt ? null : L ? buildDay(id, body, L.rng[pt].range, { sc: L.sc, P: livePlan(L, pt), fuel: pt === "MY" ? mineFuelKind(S.mine) : null }) : buildDay(id, pt, A.rng[pt].range);
    DAYH.D = D; DAYH.lastEv = null;
    strip.hidden = !D;
    $("heroDay").setAttribute("display", D ? "" : "none"); // no duty cycle for this combination: the picture alone
    if (!D) { $("hero").classList.remove("is-night", "is-rest"); $("hero").classList.add("is-driving"); return; }
    D.sig = JSON.stringify([pt, D.sc, D.P]);
    if (!old || old.sig !== D.sig) DAYH.t = D.t0; // the same day goes on when a change does not affect it
    $("dayBar").innerHTML = dayBarHtml(D, "db-hero");
    const yr = L ? "" : D.P.yr_src ? ` Duty cycle of the ${D.P.yr_src} run.` : D.P.fromBase ? (scGroup(sc0) === "y25" ? " Duty cycle of the same scenario in 2030." : " Duty cycle of the main scenario.") : "";
    $("dayNote").innerHTML = `${esc(pt === "MY" ? S.mine.name : T.PT_LABEL[pt] || pt)}, ${D.rng}-mi range: ${fmt(D.miDay, 0)} mi and ${fmt(D.trips, 1)} trips of ${fmt(D.P.L, 0)} mi in ${fmt(D.H, 1)} operating hours a day ` +
      `(${fmt(D.P.h_op, 0)} h a year${D.sc.human_role === "Driver" ? " over 261 weekdays" : ""}).${D.cut && D.trips % 1 > 0.05 ? " Trips run back to back, so the last one carries over to the next day." : ""}${D.swaps ? ` ${D.swaps} relay driver change${D.swaps > 1 ? "s" : ""}.` : ""}${yr}`;
    heroDayFrame(DAYH.t);
  }
  const swapNowPre = (D, t) => D.ev.some((s) => s.k === "swap" && Math.abs(((s.a - t) % 24 + 24) % 24) < 0.25);
  function heroDayFrame(t) {
    const D = DAYH.D;
    if (!D) return;
    const e = dayEvAt(D, t), mi = dayMiAt(D, t), night = !!e.night || DAY_IDLE.has(e.k) && e.k !== "maint";
    const tod = ((t % 24) + 24) % 24, dark = night || tod < 5.5 || tod > 20.5;
    $("hdTime").textContent = hhmm(t);
    $("hdSun").setAttribute("display", dark ? "none" : ""); $("hdMoon").setAttribute("display", dark ? "" : "none");
    $("hdNight").setAttribute("opacity", dark ? ".42" : "0");
    const sign = $("hdMiles"); if (sign) sign.textContent = fmt(mi, 0);
    $("hero").classList.toggle("is-driving", e.k === "drive");
    $("hero").classList.toggle("is-night", dark);
    $("hero").classList.toggle("is-rest", DAY_IDLE.has(e.k) && !swapNowPre(D, t));
    const swapNow = D.ev.find((s) => s.k === "swap" && Math.abs(((s.a - t) % 24 + 24) % 24) < 0.25);
    if (e !== DAYH.lastEv || !!swapNow !== DAYH.swapShown) {
      DAYH.lastEv = e; DAYH.swapShown = !!swapNow;
      $("hdProp").innerHTML = heroPropSvg(swapNow ? "swap" : e.k, D);
    }
    let act = e.txt || DAY_ACT[e.k][0], dep = "";
    if (e.k === "drive") act = `Driving ${e.dir || ""} · ${fmt(D.P.v, 0)} mph average`;
    if (swapNow) act = "Driver change at the relay point";
    if (e.night || DAY_IDLE.has(e.k)) {
      const next = D.t0 + 24, tt = t < D.t0 ? t + 24 : t;
      if (e.k !== "maint") dep = ` · next departure ${hhmm(D.t0)}, in ${durTxt(next - tt)}`; // on the line below the bar: too long for this one
    } else if (e.k !== "drive") act += ` · ${durTxt(e.b - e.a)}`;
    $("dayClock").textContent = hhmm(t);
    $("dayAct").textContent = act; $("dayAct").title = act;
    $("dayAct").style.setProperty("--c", DAY_ACT[e.k][1]);
    $("dayMi").textContent = `${fmt(mi, 0)} mi today` + (DAY_IDLE.has(e.k) || e.night ? dep : ` · trip ${e.trip}`);
    const now = $("dayBar").querySelector(".db-now"); if (now) now.style.left = (100 * tod / 24).toFixed(2) + "%";
  }
  /* "Day in the life" tab: every study scenario on one clock */
  const DAYT = { t: 0, play: true, pt: "auto", rows: [], set: "main" };
  // the user's scenarios on this tab: the current setup (when it is not a study scenario, or has a fixed design range) and
  // the saved scenarios, with their design range and their own truck; everything else is at the current settings
  function dayOwn() {
    const list = mapOwn(), hit = DS.meta.scenarios.some((x) => sameScen(x, scen()));
    if (hit && S.range !== "best") {
      const same = list.some((x) => x.id === S.name && sameScen(x, scen()) && String(x.state.range) === String(S.range));
      if (!same) list.unshift(Object.assign(scen(), { id: S.name ? `${S.name} (current)` : "Current setup", own: "current" }));
    }
    return list.map((s) => Object.assign(s, { range: s.own === "saved" ? s.state.range : S.range,
      mine: s.own === "saved" && s.state.mine && s.state.mine.on ? cleanMine(s.state.mine) : mineOn() ? S.mine : null }));
  }
  // one row: the day of truck `want` ("auto" = lowest cost, "MY" = the user's own truck) in scenario sc
  function dayRow(sc, want) {
    const own = !!sc.own, my = want === "MY", mine = own ? sc.mine : mineOn() ? S.mine : null;
    const L = !own && !my ? null : withView({ mine }, () => dayLive(sc, own ? sc.range : "best"));
    if (!own && !my) {
      const best = dayBest(sc.id), pt = want === "auto" ? best.win : want;
      return { pt, far: best.far, D: pt && best.rng[pt] ? buildDay(sc.id, pt, best.rng[pt].range) : null };
    }
    const pt = want === "auto" ? L && L.win : want;
    const D = L && pt && L.rng[pt] ? withView({ mine }, () => buildDay(sc.id, my ? mine.pt : pt, L.rng[pt].range, { sc, P: livePlan(L, pt), fuel: my ? mineFuelKind(mine) : null })) : null;
    return { pt, far: L && L.far, D, name: my && mine ? mine.name : "", other: my && (!mine || vehicleOf(sc) !== mine.v) };
  }
  function drawDayTab() {
    const box = $("dayRows");
    if (!box || !DAYPLAN) { if (box) box.innerHTML = `<div class="empty">Duty-cycle data (data/dayplan.json) could not be loaded.</div>`; return; }
    const own = dayOwn(), anyMine = mineOn() || own.some((s) => s.mine);
    if (DAYT.pt === "MY" && !anyMine) DAYT.pt = "auto";
    $("dayTabPt").innerHTML = `<option value="auto">Least-cost truck in each scenario</option>` + (anyMine ? `<option value="MY">User-defined truck</option>` : "") +
      T.PT_ORDER.filter((p) => p !== "MY").map((p) => `<option value="${p}">${esc(T.PT_LABEL[p] || p)}</option>`).join("");
    $("dayTabPt").value = DAYT.pt;
    DAYT.rows = [];
    const row = (sc) => {
      let x = { pt: null, D: null };
      try { x = dayRow(sc, DAYT.pt); } catch (e) { console.warn("day", e); }
      const D = x.D, cur = sc.own ? sc.own === "current" || (sc.id === S.name && sameScen(sc, scen())) : sc.id === S.preset;
      const lab = x.name || T.PT_LABEL[x.pt] || x.pt || "";
      const att = sc.own ? ` data-own="${sc.own === "saved" ? sc.state.i : "cur"}"` : ` data-id="${esc(sc.id)}"`;
      const head = `<b${sc.own ? ` title="${esc(sc.id)}"` : ""}>${esc(sc.id)}</b><span title="${esc(scShort(sc))}">${esc(scShort(sc))}</span>`;
      if (!D) return `<div class="dt-row off${cur ? " cur" : ""}"${sc.own ? att : ""}><div class="dt-lab">${head}</div><div class="dt-none">${
        x.other ? "The user-defined truck is for another vehicle class" : x.pt && x.far && x.far.includes(x.pt) ? `${esc(lab)} infeasible at this station spacing` : lab ? `${esc(lab)} not simulated here`
          : x.far && x.far.length ? "No feasible truck at this station spacing" : "No simulated truck matches this scenario"}</div><div class="dt-num"></div></div>`;
      DAYT.rows.push(D);
      return `<div class="dt-row${cur ? " cur" : ""}"${att} data-i="${DAYT.rows.length - 1}"><div class="dt-lab">${head}<span class="dt-pt"><i style="background:${T.colorFor(DS.meta, x.name ? "MY" : D.pt, null)}"></i>${esc(lab)}, ${D.rng} mi</span></div>` +
        `${dayBarHtml(D, "db-tab")}<div class="dt-num"><b class="dt-mi">0</b> mi<br><span>${fmt(D.miDay, 0)} mi · ${fmt(D.trips, 1)} trips</span></div></div>`;
    };
    const html = DS.meta.scenarios.filter((s) => DAYT.set === "all" || scGroup(s) === "main").map(row).join("") +
      `<div class="dt-own">User-defined scenarios</div>` + (own.length ? own.map(row).join("") : `<div class="dt-hint">None yet. Change the truck or its operation, or save a scenario in the panel on the left, and it appears here.</div>`);
    box.innerHTML = `<div class="dt-axis"><span></span><div>${[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => `<i style="left:${100 * h / 24}%">${String(h % 24).padStart(2, "0")}:00</i>`).join("")}</div><span></span></div>` + html;
    $("dayLegend").innerHTML = dayLegend();
    dayTabFrame();
  }
  const scShort = (sc) => sc ? `${sc.year} ${DUTY_LABEL[sc.duty_cycle] || sc.duty_cycle}, ${sc.application === "Fuel Tanker" ? "tanker" : sc.table === "C8" ? "53-ft van" : "box truck"}, ${sc.human_role === "Relay driving" ? "relay" : sc.human_role.toLowerCase()}${sc.cab_type === "sleeper" ? ", sleeper" : ""}${sc.overnight_rest === "No" ? ", 24 h" : ""}` : "";
  function dayTabFrame() {
    const box = $("dayRows");
    if (!box) return;
    $("dayTabClock").textContent = hhmm(DAYT.t);
    box.querySelectorAll(".dt-row[data-i]").forEach((el) => {
      const D = DAYT.rows[+el.dataset.i], e = dayEvAt(D, DAYT.t);
      el.querySelector(".db-now").style.left = (100 * DAYT.t / 24).toFixed(2) + "%";
      el.querySelector(".dt-mi").textContent = fmt(dayMiAt(D, DAYT.t), 0);
      el.querySelector(".db-now").style.setProperty("--c", DAY_ACT[e.k][1]);
      el.title = `${hhmm(DAYT.t)}: ${e.txt || DAY_ACT[e.k][0]}`;
    });
  }
  // one animation loop for both; idle hours run 6x faster in the masthead
  function dayLoop(ts) {
    requestAnimationFrame(dayLoop);
    const dt = DAYH.last ? Math.min(0.1, (ts - DAYH.last) / 1000) : 0;
    DAYH.last = ts;
    if (!DS || document.hidden) return;
    if (DAYH.key !== heroDayKey()) heroDayRebuild();
    const D = DAYH.D;
    if (D && DAYH.play) {
      if (DAYH.pause > 0) DAYH.pause -= dt;
      else {
        // sim hours per real second: idle hours fast, driving 1 h/s, every other activity on screen for at least 1.8 s
        const e = dayEvAt(D, DAYH.t), len = Math.max(1e-3, e.b - e.a);
        const rate = (DAY_IDLE.has(e.k) || e.night ? 4.5 : e.k === "drive" ? 1.0 : Math.min(0.9, len / 1.8)) * DAYH.speed;
        const before = DAYH.t;
        DAYH.t += dt * rate;
        const sw = D.ev.find((s) => s.k === "swap" && ((s.a - before) % 24 + 24) % 24 < ((DAYH.t - before) % 24 + 24) % 24 + 1e-9 && ((s.a - before) % 24 + 24) % 24 > 0);
        if (sw) { DAYH.t = sw.a + 0.001; DAYH.pause = 1.4; }
        if (DAYH.t >= D.t0 + 24) DAYH.t -= 24;
      }
      heroDayFrame(DAYH.t);
    }
    if (S.tab === "day" && DAYT.play && DAYT.rows.length) {
      DAYT.t += dt * 0.9 * DAYT.speed;
      if (DAYT.t >= 24) DAYT.t -= 24;
      dayTabFrame();
    }
  }
  function initDay() {
    const svg = $("heroArt");
    if (svg) svg.insertAdjacentHTML("beforeend", `<g id="heroDay">${heroDayProps()}</g>`);
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    DAYH.play = !rm; DAYT.play = !rm; DAYH.speed = 1; DAYT.speed = 1;
    const btn = (id, o) => { const b = $(id); if (!b) return; const set = () => { b.textContent = o.play ? "❚❚" : "▶"; b.setAttribute("aria-label", o.play ? "Pause the day" : "Play the day"); }; set();
      b.addEventListener("click", () => { o.play = !o.play; set(); }); };
    btn("dayPlay", DAYH); btn("dayTabPlay", DAYT);
    if ($("dayPt")) $("dayPt").addEventListener("change", (e) => { DAYH.pt = e.target.value; heroDayRebuild(); heroDayFrame(DAYH.t); });
    if ($("dayBar")) $("dayBar").addEventListener("click", (e) => {
      const D = DAYH.D; if (!D) return;
      const r = $("dayBar").getBoundingClientRect(), h = 24 * (e.clientX - r.left) / r.width;
      DAYH.t = h < D.t0 ? h + 24 : h; heroDayFrame(DAYH.t);
    });
    if ($("dayTabPt")) {
      $("dayTabPt").addEventListener("change", (e) => { DAYT.pt = e.target.value; drawDayTab(); });
      $("dayTabSet").addEventListener("change", (e) => { DAYT.set = e.target.value; drawDayTab(); });
      $("dayTabSpeed").addEventListener("change", (e) => { DAYT.speed = DAYH.speed = Number(e.target.value); });
      $("dayRows").addEventListener("click", (e) => {
        const row = e.target.closest(".dt-row[data-id], .dt-row[data-own]"); if (!row) return;
        const bar = e.target.closest(".db");
        if (bar) { const r = bar.getBoundingClientRect(); DAYT.t = 24 * (e.clientX - r.left) / r.width; dayTabFrame(); return; }
        if (row.dataset.own == null) { $("preset").value = row.dataset.id; $("preset").dispatchEvent(new Event("change")); }
        else if (row.dataset.own !== "cur") restoreSaved(row.dataset.own);
        window.scrollTo({ top: 0, behavior: rm ? "auto" : "smooth" });
      });
    }
    requestAnimationFrame(dayLoop);
  }

  /* ---------------- guided tours: a quick one, and a detailed one with a worked example ----------------
     A step: el (what to highlight), tab (result view to show), open (section to open), ctl (it is in the settings panel),
     live (a line with the results of the current settings), act (a change the reader makes: the button of the card makes it too),
     test (a what-if change: the settings come back on leaving the step; keep: "B" stores the changed version for Compare),
     measure + show (a number before and after the change), ask (a question with answers), find (conclusions, collected for the last steps). */
  const secOf = (t) => [...document.querySelectorAll("#controlsPanel details > summary")].find((s) => s.textContent.includes(t))?.parentElement || null;
  const fieldOf = (id) => ($(id) ? $(id).closest(".field, .price-in, .num-field") || $(id) : null);
  const panelOf = (k) => $("tab-" + k);
  let TOUR_CALC = null; // called after every calculation while a tour is open
  let TOUR_KEEP = {}; // versions of the example made in the detailed tour, for the Compare tab
  const tourPrice = () => [...document.querySelectorAll("#priceInputs input")].find((x) => /Depot charging/.test(x.getAttribute("aria-label"))) || $("price_4");
  const tourOwn = () => [...document.querySelectorAll("#controlsPanel input[id^=econ_]")].find((x) => /Ownership/.test((x.closest("label") || x).textContent)) || $("econ_10");
  const poke = (e, v) => { e.value = v; for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); };
  const press = (id, v) => { const b = $(id).querySelector(`[data-v="${v}"]`); if (b) b.click(); };
  const tourDot = (pt, pw) => `<span class="dot" style="background:${T.colorFor(DS.meta, pt, pw)}"></span>`;
  const tourName = (pt, pw) => `${tourDot(pt, pw)}<b>${ptLab(pt, pw || null)}</b>`;
  const copyOf = (x) => JSON.parse(JSON.stringify(x));
  // least-cost and lowest-emission truck of the current settings, as in the summary cards
  function tourSum(any) {
    try {
      const p = params(), rows = any || SIMULATED ? rowsNow() : [], cfgs = rows.length ? T.configs(DS, rows, p) : [];
      if (!cfgs.length) return null;
      const w = T.winner(cfgs, S.tau), g = cfgs.reduce((a, c) => (c.ghg < a.ghg ? c : a)), M = activeMetric(), d0 = cfgs.filter((c) => c.pt === "DICET"), d1 = d0.filter((c) => c.pw === "Diesel (AEO)"), d = d1.length ? d1 : d0;
      return { pt: w.c.pt, pw: w.c.pw, v: w.v, tau: S.tau, cghg: w.c.ghg, txt: `${fmt(w.v, M.dCost)} ${M.cost}`, unit: M.cost, g, gtxt: `${fmt(g.ghg, M.dGhg)} ${M.ghg}`, dsl: d.length ? Math.min(...d.map((c) => c.ghg)) : null,
        next: T.winner(cfgs.filter((c) => c.pt !== w.c.pt || c.pw !== w.c.pw), S.tau),
        at: (t) => { const x = T.winner(cfgs, t); return x && x.c; } };
    } catch (e) { return null; }
  }
  const tourWith = (st, f) => { const a = S, b = OPSV; S = st; try { syncOps(); return f(); } catch (e) { return null; } finally { S = a; OPSV = b; } };
  const tourEval = (f) => { try { const st = copyOf(S); if (f) f(st); return evalScenarioState(st); } catch (e) { return null; } };
  // the versions of the example: A is the current scenario, B and C come from the steps of the tour (or are made here when those are skipped)
  function tourVer(k) {
    let st = TOUR_KEEP[k];
    if (!st) {
      st = Object.assign(copyOf(S), { name: "", preset: "custom" }, k === "B" ? { op: tourOp("S6") } : k === "C" ? { year: 2040 } : { duty: "Long-Haul", op: tourOp("S8") });
      TOUR_KEEP[k] = st;
    }
    const role = st.op.split("|")[2];
    return { label: `Version ${k} (${(DUTY_LABEL[st.duty] || st.duty).toLowerCase()}, ${{ Driver: "one driver", Driverless: "driverless", "Relay driving": "relay drivers" }[role] || role.toLowerCase()}, ${st.year})`, st: copyOf(st) };
  }
  const tourVers = () => [{ k: "A", label: "Version A", st: copyOf(S) }, ...["B", "C", "D"].map((k) => Object.assign({ k }, tourVer(k)))].map((x) => Object.assign(x, { s: tourWith(sameScope(copyOf(x.st)), () => tourSum(true)) }));
  const tourWin = (s) => `${tourName(s.pt, s.pw)}, ${s.txt}`;
  const tourHead = (s) => `<div>Lowest cost${s.tau > 0 ? ` at $${s.tau}/t CO₂e` : ""}: ${tourWin(s)}</div><div>Lowest emissions: ${tourName(s.g.pt, s.g.pw)}, ${s.gtxt}</div>`;
  const tourPct = (a, b) => { const x = 100 * (a / b - 1); return Math.abs(x) < 0.05 ? "the same" : `${fmt(Math.abs(x), 1)}% ${x > 0 ? "higher" : "lower"}`; };
  const tourBars = (o) => { const b = T.costBars(DS, rowsNow(), params(), Object.assign({ groupKey: "pt", range: S.range }, o)); return b.sort((x, y) => x.total - y.total); };
  const tourFleet = () => Object.fromEntries([...document.querySelectorAll("#flKpis .kpi")].map((x) => [x.querySelector(".lab").textContent.trim(), x.querySelector(".val").textContent.trim()]));
  const tourFleetOf = () => ((document.querySelector("#flKpis .det") || {}).textContent || "").split(" vs. ")[0].trim() || "the least-cost alternative"; // the replacement truck of the fleet analysis
  const tourMc = () => (MC && MC.done && MC.key === mcKey() ? [...MC.res].sort((x, y) => y.prob - x.prob) : null);
  const tourCmp = (key, hi) => S.cmpList.map((k) => stateForKey(k)).filter(Boolean).map((x, i) => {
    const d = evalScenarioState(x.st), nm = /^Version [BCD]/.test(x.label) ? x.label.slice(0, 9) : i === 0 ? "Version A" : `Scenario ${i + 1}`, e = Object.entries(d).filter(([k, v]) => v && v[key] != null && !S.hidePt.includes(k)).sort((a, b) => (hi ? b[1][key] - a[1][key] : a[1][key] - b[1][key]))[0];
    return e ? [nm, e[0], e[1]] : null;
  }).filter(Boolean);
  const TOUR_LIVE = {
    head: (s) => tourHead(s),
    mp: () => { const x = tourMP(); return x ? `<div class="u">Miles per year and payload per trip</div>` + TOUR_MP.filter((k) => x[k]).map((k) => tourMProw(k, x[k])).join("") : ""; },
    start: (s, from) => (from ? `<div>At the start: ${tourWin(from)}${from.tau > 0 ? ` (at $${from.tau}/t CO₂e)` : ""}</div><div>Now: ${tourWin(s)}${s.tau > 0 ? ` (at $${s.tau}/t CO₂e)` : ""}</div>` : tourHead(s)),
    cost: () => {
      const M = activeMetric(), b = tourBars(), d = b.find((x) => x.pt === "DICET");
      return (S.groupKey === "pt" ? `<div class="u">By powertrain, ${pwPoolText()}. The headline cards look at each pathway, so they can name another truck.</div>` : "") + b.slice(0, 2).map((x, i) => `<div>${i ? "Next" : "Lowest"}: ${tourName(x.pt)}, ${fmt(x.total, M.dCost)} ${M.cost}</div>`).join("") +
        (d && b.indexOf(d) > 1 ? `<div>Diesel: ${fmt(d.total, M.dCost)} ${M.cost}, ${fmt(100 * (d.total / b[0].total - 1), 0)}% above the lowest</div>` : "");
    },
    costpw: () => {
      const M = activeMetric(), b = tourBars({ groupKey: "ptpw" }), z = b[b.length - 1], same = b.filter((x) => x.pt === z.pt), f = (x) => `${tourName(x.pt, x.pw)}, ${fmt(x.total, M.dCost)} ${M.cost}`;
      return `<div>Lowest: ${f(b[0])}</div><div>Highest: ${f(z)}</div>` + (same.length > 1 ? `<div>The same truck with another fuel: ${f(same[0])}</div>` : "");
    },
    carbon: (s) => [0, 100, 200, 300].map((t) => { const c = s.at(t); return `<div>At $${t}/t: ${tourName(c.pt, c.pw)}</div>`; }).join(""),
    bridge: () => { const t = $("brSummary").textContent.match(/\d+ (?:scenario|case)s?; .*? in \d+\./); return t ? esc(t[0].replace(/^(\d+ (?:scenario|case)s?); t/, "$1: t")) : ""; },
    mc: () => {
      const R = tourMc();
      if (R) return R.filter((x) => x.prob >= 0.005).slice(0, 3).map((x) => `<div>${tourName(x.k)}: lowest cost in ${fmt(100 * x.prob, 0)}% of the draws</div>`).join("") + `<div class="u">Each powertrain at the median of its fuels.</div>`;
      return MC && !MC.done ? `<div>Calculating: ${esc($("mcStat").textContent || "starting")}</div>` : "";
    },
    fleet: () => Object.entries(tourFleet()).filter(([k]) => /Trucks required|Payback|Net present/.test(k)).map(([k, v]) => `<div>${esc(k)}: <b>${esc(v)}</b></div>`).join(""),
    ghg: (s) => `<div>Lowest: ${tourName(s.g.pt, s.g.pw)}, ${s.gtxt}</div>` + (s.dsl != null ? `<div>Diesel: ${fmt(s.dsl, activeMetric().dGhg)} ${activeMetric().ghg}</div>` : ""),
    scope: () => {
      const G = gBars(rowsNow(), params(), { range: S.range === "best" ? "all" : S.range, metric: "tonmi" }), s2 = elParts(S.year).s2;
      return `<div class="u">For the carrier, ${activeMetric().ghg}</div>` + [["DICET", "Diesel (AEO)"], ["BET", "Electricity (US grid avg)"]].map(([k, w]) => {
        const g = G.find((x) => x.pt === k && x.pw === w);
        if (!g) return "";
        const a = g.comps.ttw, b = (g.el_wtt || 0) * s2;
        return `<div>${tourName(k, w)}: Scope 1 ${fmt(a, 0)}, Scope 2 ${fmt(b, 0)}, Scope 3 ${fmt(g.total - a - b, 0)}</div>`;
      }).join("");
    },
    lca: () => {
      const L = [...(LAST.lca || [])].sort((a, b) => a.total - b.total), n = L.length, f = (x) => `${tourName(x.powertrain, x.pathway)}, ${fmt(x.total, LCA_IND[S.lcaInd].d)} ${x.unit}`;
      return S.tab === "lca" && n > 1 ? `<div>Lowest: ${f(L[0])}</div><div>Highest: ${f(L[n - 1])}</div>` : "";
    },
    price: () => {
      if (!VEH) return "";
      const v = vehicleBars(rowsNow(), params()), d = v.find((x) => x.pt === "DICET"), b = v.find((x) => x.pt === "BET");
      return [d, b].filter(Boolean).map((x) => `<div>${tourName(x.pt)} (${x.range} mi): $${fmt(x.total / 1000, 0)} thousand</div>`).join("");
    },
    tp: () => {
      const L = S.tab === "throughput" ? LAST.throughput || [] : [], d = L.find((x) => x.pt === "DICET"), a = L[0], z = L[L.length - 1];
      return a && z && a !== z ? `<div>Most freight: ${tourName(a.pt)}, ${fmt(a.tm_m_yr, 2)} million ton-miles per year</div><div>Least: ${tourName(z.pt)}, ${fmt(z.tm_m_yr, 2)} million${d && z !== d ? ` (${fmt(z.pct_vs_diesel, 0)}% against diesel)` : ""}</div>` : "";
    },
    cmpCost: () => tourCmp("cost").map(([i, k, d]) => `<div>${i}: ${tourName(k)}, ${fmt(d.cost, activeMetric().dCost)} ${activeMetric().cost}</div>`).join(""),
    cmpGhg: () => tourCmp("ghg").map(([i, k, d]) => `<div>${i}: ${tourName(k)}, ${fmt(d.ghg, activeMetric().dGhg)} ${activeMetric().ghg}</div>`).join(""),
    cmpTp: () => tourCmp("tp", true).map(([i, k, d]) => `<div>${i}: up to ${fmt(d.tp, 1)} million ton-miles per truck and year (${tourName(k)})</div>`).join(""),
  };
  // share of each cost item in the lowest bar of the cost chart
  const TOUR_ITEMS = { buy: "Truck purchase", energy: "Fuel or electricity", lab: "Driver labor" };
  function tourItems() { const b = tourBars()[0]; return { b, list: Object.keys(TOUR_ITEMS).map((k) => [k, 100 * (b.comps[k] || 0) / b.total]).sort((x, y) => y[1] - x[1]) }; }
  const TOUR_STAGE = { wtt: "Producing the electricity", ttw: "Driving the truck", vc: "Building the truck and its battery" };
  function tourStages() { const e = tourEval(), g = e && e.BET && e.BET.ghgParts; return g ? Object.keys(TOUR_STAGE).map((k) => [k, g[k], e.BET.ghg]).sort((x, y) => y[1] - x[1]) : null; }
  const TOUR_DENSE = ["DICET", "PHET", "BET"];
  // miles per year, payload and design range of the main trucks of the example, before and after a test
  const TOUR_MP = ["BET", "CNG-HET", "DICET"];
  function tourMP() { const e = tourEval(); return e ? Object.fromEntries(TOUR_MP.filter((k) => e[k] && e[k].vmtK != null).map((k) => [k, { m: e[k].vmtK, p: e[k].payT, r: e[k].range }])) : null; }
  const tourMProw = (k, x, y) => {
    const z = y || x, m = !y || fmt(x.m, 0) === fmt(y.m, 0) ? fmt(z.m, 0) : `${fmt(x.m, 0)} → <b>${fmt(y.m, 0)}</b>`, p = !y || fmt(x.p, 1) === fmt(y.p, 1) ? fmt(z.p, 1) : `${fmt(x.p, 1)} → <b>${fmt(y.p, 1)}</b>`;
    return `<div>${tourName(k)} (${y && y.r !== x.r ? `${x.r} → <b>${y.r}</b>` : z.r} mi): ${m} thousand mi, ${p} t</div>`;
  };
  const tourShowMP = (b, n) => `<div class="u">Miles per year and payload per trip</div>` + TOUR_MP.filter((k) => b[k] && n[k]).map((k) => tourMProw(k, b[k], n[k])).join("");
  const tourOp = (id) => { const x = stateForKey(id); return x ? x.st.op : S.op; }; // the driving mode of a study scenario
  const tourIf = (f) => { const st = copyOf(S); f(st); return tourWith(st, () => tourSum(true)); }; // the headline result of a changed copy of the settings
  const tourRelay = () => tourIf((st) => { st.op = tourOp("S6"); });
  const tourOpts = (w) => [...new Set(["BET", w ? w.pt : "CNG-HET", "DICET"])].map((k) => [k, `${T.PT_NAME[k]} (${T.PT_LABEL[k]})`]);
  const tourList = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  const tourChanged = (x) => x.b.pt !== x.a.pt || x.b.pw !== x.a.pw;
  const tourTests = (part) => Object.values(TOUR_NOTE.tests || {}).filter((x) => part == null || x.part === part);
  const tourTestLine = (x) => { const u = x.a.unit === x.b.unit ? 100 * (x.b.v / x.a.v - 1) : null; return `With ${x.what}: ${tourWin(x.b)}${tourChanged(x) ? ". <b>The answer changes.</b>" : `. The same truck${u != null && Math.abs(u) >= 0.5 ? `, ${fmt(Math.abs(u), 0)}% ${u > 0 ? "more" : "less"}` : ""}.`}`; };
  const tourTestFind = (part, none) => (s) => {
    const L = tourTests(part), n = L.filter(tourChanged).length;
    return L.length ? [`The carrier's answer: ${tourWin(s)}${s.tau > 0 ? ` at $${s.tau}/t CO₂e` : ""}.`, ...L.map(tourTestLine), L.length === 1 ? `This change ${n ? "changed" : "did not change"} the least-cost truck.` : `${n} of the ${L.length} changes you tested changed the least-cost truck.`] : [none];
  };
  function tourDense() { const e = tourEval((st) => { st.density = "weight"; }); return e ? TOUR_DENSE.filter((k) => e[k] && e[k].tp != null).map((k) => [k, e[k].tp, e.DICET ? 100 * (e[k].tp / e.DICET.tp - 1) : 0]).sort((x, y) => x[1] - y[1]) : []; }
  const tourGaps = () => { const e = tourEval(), g = (k) => (e && e[k] && e.DICET && e.DICET.tp ? 100 * (e[k].tp / e.DICET.tp - 1) : null); return [g("BET"), g("PHET")]; };
  const tourSigned = (x) => (Math.abs(x) < 0.05 ? "0%" : `${x > 0 ? "+" : "−"}${fmt(Math.abs(x), 1)}%`);
  const TOUR_NOTE = {}; // what the tests of the tour found, for the conclusions
  // conclusions, from the current settings
  const TOUR_FIND = {
    ops: tourTestFind(2, "Go back and test the changes of this part; their results are collected here."),
    prices: tourTestFind(3, "Go back and test the changes of this part; their results are collected here."),
    changes: (s, from, flips) => [
      `The least-cost truck is ${tourWin(s)}${s.tau > 0 ? `, with the carbon price of $${s.tau}/t` : ""}.`,
      flips.length ? `It changed ${flips.length === 1 ? "once" : flips.length === 2 ? "twice" : flips.length + " times"} on the way: ${flips.map((f) => `with ${f.by}, to ${ptLab(f.pt, f.pw)}`).join("; ")}.` : "It stayed the same through every change.",
      s.next ? `The next truck, ${tourName(s.next.c.pt, s.next.c.pw)}, costs ${fmt(100 * (s.next.v / s.v - 1), 1)}% more. ${s.next.v / s.v < 1.05 ? "That is a small gap, so a small change in an input can change the answer." : "That is a wide gap, so small changes in the inputs will not change the answer."}` : "",
    ],
    cost: (s) => {
      const q = tourItems(), z = s.at(0), R = tourMc(), F = tourFleet(), pay = F["Payback period"], npv = Object.entries(F).find(([k]) => /Net present/.test(k));
      return [
        z && (z.pt !== s.pt || z.pw !== s.pw) ? `The carbon price changes the result: without it the least-cost truck is ${tourName(z.pt, z.pw)}; at $${s.tau}/t it is ${tourName(s.pt, s.pw)}.` : `The least-cost truck is ${tourName(s.pt, s.pw)}, with or without the carbon price.`,
        `${TOUR_ITEMS[q.list[0][0]]} is the largest cost item, ${fmt(q.list[0][1], 0)}% of the cost of ${ptLab(q.b.pt, null)}.`,
        R ? `Among powertrains (each at the median of its fuels), ${tourName(R[0].k)} has the lowest cost in ${fmt(100 * R[0].prob, 0)}% of the Monte Carlo draws.${R[0].k !== s.pt ? ` On single pathways, ${tourName(s.pt, s.pw)} has the lowest cost.` : ""}` : "",
        pay && npv ? `Replacing ${S.fleet.n} diesel trucks with ${esc(tourFleetOf())}: the payback period is <b>${esc(pay.toLowerCase())}</b>, and the net present cost changes by <b>${esc(npv[1])}</b>, without the carbon price.` : "",
      ];
    },
    env: (s) => {
      const q = tourStages(), k4 = $("kpis").children[3], be = k4 && k4.querySelector(".val") ? k4.querySelector(".val").textContent.trim() : "", same = s.g.pt === s.pt && s.g.pw === s.pw;
      return [
        s.dsl ? `The least-cost truck, ${tourName(s.pt, s.pw)}, emits ${Math.abs(s.cghg / s.dsl - 1) < 0.0005 ? "as much as" : `${fmt(100 * Math.abs(s.cghg / s.dsl - 1), 0)}% ${s.cghg < s.dsl ? "less" : "more"} than`} diesel over its life cycle.` : "",
        same ? "It also has the lowest emissions." : `The lowest emissions come from ${s.g.pt === s.pt ? "the same powertrain on another fuel pathway" : "another truck"}, ${tourName(s.g.pt, s.g.pw)}${/^\$/.test(be) ? `. It has the lowest cost from a carbon price of <b>${esc(be)}</b>` : ""}.`,
        q ? `For battery electric trucks, the largest source is ${TOUR_STAGE[q[0][0]].replace(/^./, (c) => c.toLowerCase())}${TOUR_NOTE.grid ? `. With renewable charging, emissions fall from ${TOUR_NOTE.grid}` : ""}.` : "",
      ];
    },
    veh: () => {
      const v = VEH ? vehicleBars(rowsNow(), params()) : [], d = v.find((x) => x.pt === "DICET"), b = v.find((x) => x.pt === "BET"), g = tourGaps()[0], D = tourDense().find((x) => x[0] === "BET"), H = tourDense().find((x) => x[0] === "PHET");
      return [
        d && b ? `A battery electric truck costs ${fmt(b.total / d.total, 1)} times as much to buy as a diesel truck.` : "",
        g != null ? `With this freight, it moves ${Math.abs(g) < 0.5 ? "as much freight per year as diesel" : `${fmt(Math.abs(g), 1)}% ${g < 0 ? "less" : "more"} freight per year than diesel`}${D && S.density !== "weight" ? `; with dense freight, ${Math.abs(D[2]) < 0.5 ? "still as much" : `${fmt(Math.abs(D[2]), 1)}% ${D[2] < 0 ? "less" : "more"}`}` : ""}.` : "",
        H && H[2] < -0.5 && S.density !== "weight" ? `With dense freight the plug-in hybrid moves the least freight: ${fmt(-H[2], 1)}% less than diesel, because its weight leaves less payload.` : "",
        "The purchase price alone does not give the answer: energy, labor and the freight moved count as well.",
      ];
    },
    scen: () => {
      const L = tourVers().filter((x) => x.s), a = L[0], one = L.every((x) => x.s.pt === a.s.pt && x.s.pw === a.s.pw);
      return [...L.map((x) => `${x.label}: ${tourWin(x.s)}${x !== a ? `, ${tourPct(x.s.v, a.s.v)} than version A` : ""}.`.replace("the same than", "the same as")),
        one ? "The least-cost truck is the same in all versions." : (() => { const D = L.filter((x) => x.s.pt !== a.s.pt || x.s.pw !== a.s.pw), E = L.filter((x) => x !== a && !D.includes(x)), nm = (Z) => tourList(Z.map((x) => x.label.replace(/^V/, "v"))); return `<b>The least-cost truck differs from version A in ${nm(D)}</b>${E.length ? ` and is the same in ${nm(E)}` : ""}. Compare scenarios before you choose a powertrain.`; })()];
    },
  };
  const TOUR_ALL = (s, from) => {
    const c = TOUR_FIND.cost(s), e = TOUR_FIND.env(s).filter(Boolean), v = TOUR_FIND.veh(s), L = tourVers().filter((x) => x.s), a = L[0], F = tourFleet(), npv = Object.entries(F).find(([k]) => /Net present/.test(k));
    const alike = L.slice(1).filter((x) => x.s.pt === a.s.pt && x.s.pw === a.s.pw), diff = L.slice(1).filter((x) => !alike.includes(x));
    const X = tourTests(), ch = X.filter(tourChanged), same = X.filter((x) => !tourChanged(x));
    return [
      ["The answer", `${tourWin(s)}${s.tau > 0 ? ` at $${s.tau}/t CO₂e` : ""}.`],
      ["What changes it", (ch.length ? `The least-cost truck changes with ${tourList(ch.map((x) => x.what))}.` : "") + (same.length ? ` It stays the same with ${tourList(same.map((x) => x.what))}, although its cost can change.` : "") + (X.length ? "" : "Test the changes in parts 3 and 4 to see what moves the answer.")],
      ["How certain", (s.next ? `The next truck, ${tourName(s.next.c.pt, s.next.c.pw)}, costs ${fmt(100 * (s.next.v / s.v - 1), 1)}% more.` : "") + " " + c[0]],
      ["Environment", e.slice(0, 2).join(" ")],
      ["Investment", [v[0], F["Payback period"] && npv ? `Replacing ${S.fleet.n} diesel trucks with ${esc(tourFleetOf())}: payback period ${esc(F["Payback period"].toLowerCase())}; the net present cost changes by ${esc(npv[1])}.` : ""].filter(Boolean).join(" ")],
      ["Operation", (diff.length ? diff.map((x) => `In ${x.label.replace(/^V/, "v")}, the answer is ${tourName(x.s.pt, x.s.pw)}.`).join(" ") + (alike.length ? ` In ${tourList(alike.map((x) => x.label.replace(/^V/, "v")))}, it stays the same.` : "") : "The answer is the same in versions B, C and D.")],
    ].filter((x) => x[1].trim());
  };
  const TRY = "<p>Press <b>Set it for me</b>, or choose your own value in the highlighted box. You can also skip this step.</p>";
  const BACK = "<p>Your setting comes back when you leave this step.</p>";
  const TOUR_SETS = {
    quick: { name: "Quick tour", steps: [
      { el: () => $("pageNav"), title: "Home, Explorer and Learn", text: "<p>The bar at the top switches between three pages. <b>Home</b> introduces the explorer, <b>Explorer</b> holds the settings and the results, and <b>Learn</b> holds the glossary, the method and data, the FAQ and how to cite the study.</p>" },
      { el: () => $("preset"), ctl: true, title: "Choose a scenario", text: "<p>Start from a scenario of the article (S1–S14), of its supplementary information (SI), or from a model-year-2025 version. Your choice fills in every field below it.</p>" },
      { el: () => $("hero"), title: "The truck at the top", text: "<p>The picture follows your scenario: truck, cab, route, model year and driving mode. Below it, the truck goes through one operating day.</p>" },
      { el: () => $("vehicle").closest(".builder"), ctl: true, title: "Or build your own", text: "<p>Change the vehicle, duty cycle, model year, driving mode, cab or overnight rest. Any change makes it a custom scenario.</p>" },
      { el: () => fieldOf("density"), ctl: true, title: "Set the freight", text: "<p>Dense freight reaches the weight limit first, so a heavy battery or tank reduces the payload. Light freight fills the trailer first, so that weight matters less.</p>" },
      { el: () => document.querySelector(".mode-box"), ctl: true, title: "Basic or all settings", text: "<p><b>Basic</b> shows the scenario, the truck, energy prices, the carbon price and the trucks shown. <b>All settings</b> shows every input of the study, and your own truck. Inputs changed under All settings still apply in Basic, and the note under the switch counts them.</p><p>The tour shows all settings. Your choice comes back when it ends.</p>" },
      { el: () => $("mineBox"), ctl: true, title: "Add your own truck", text: "<p>Choose a powertrain, from diesel engine to fuel-cell plug-in hybrid, and a fuel of the study or your own. Then change what you know about the truck, by hand or from a spreadsheet. It appears in the charts with the others.</p>" },
      { el: () => secOf("Operations"), ctl: true, title: "Adjust the assumptions", text: "<p>The sections below hold every other input: loading times and chargers, energy prices, fuel delivery, labor, truck costs, taxes and ownership length, electricity mix and emission factors. An empty box keeps the study's value.</p>" },
      { el: () => secOf("Energy prices"), open: () => secOf("Energy prices"), ctl: true, title: "Energy prices", text: "<p>For example, type your own price for diesel, electricity or hydrogen here, or choose the low or high price path.</p>" },
      { el: () => fieldOf("tau"), open: () => secOf("Carbon price"), ctl: true, title: "Carbon price", text: "<p>Move the slider to add a price on greenhouse-gas emissions to the cost of every truck.</p>" },
      { el: () => document.querySelector(".calc-bar"), ctl: true, title: "Calculate", text: "<p>Press <b>Calculate</b> after a change, or check <b>Update automatically</b>.</p>" },
      { el: () => $("kpis"), live: "head", title: "Headline results", text: "<p>The least-cost truck without and with the carbon price, the lowest-emission truck, and the carbon price at which that truck becomes the least-cost truck.</p>" },
      { el: () => document.querySelector(".tab-nav") || document.querySelector(".tabs"), title: "Thirteen views of the results", text: "<p>The views are grouped in five categories: cost, decision analysis, environmental impacts, vehicle and operation, and comparison across scenarios. Choose a category, then one of its views in the bar below it.</p><p>The glossary, <b>Method &amp; data</b> and the <b>FAQ</b> are on the <b>Learn</b> page.</p>" },
      { tab: "cost", el: () => $("costChart"), live: "cost", title: "Cost", text: "<p>The cost of moving one ton of freight one mile, by powertrain and cost item. The shortest bar is the lowest cost. Whiskers show low and high energy prices.</p>" },
      { tab: "carbon", el: () => $("carbonChart"), live: "carbon", title: "Cost with a carbon price", text: "<p>Each line is a powertrain and fuel. The lowest line at a given carbon price is the least-cost choice there.</p>" },
      { tab: "ghg", el: () => $("ghgChart"), live: "ghg", title: "Greenhouse-gas emissions", text: "<p>Cradle-to-grave emissions per ton-mile: fuel production, vehicle operation and the manufacture of the truck.</p>" },
      { tab: "throughput", el: () => $("tpChart"), live: "tp", title: "Freight moved per year", text: "<p>Charging time and weight reduce the freight a truck can move in a year. This is why the lowest cost per mile is not always the lowest cost per ton-mile.</p>" },
      { tab: "sens", el: () => $("toChart"), title: "Test the results", text: "<p>Which inputs change the cost difference between two trucks, and at what value the least-cost truck changes. A Monte Carlo analysis further down varies all inputs together.</p>" },
      { tab: "compare", el: () => panelOf("compare"), title: "Compare scenarios", text: "<p>Put your scenario next to up to three others. Name and save a scenario under <b>Select a scenario</b> to find it here.</p>" },
      { el: () => document.querySelector(".masthead .toplinks"), title: "Report, cite and export", text: "<p><b>Generate report</b> prepares a PDF of your results. <b>Cite &amp; export</b> gives a link to your settings, a citation and a list of every input for a paper. Both are at the top of every page.</p>" },
    ] },
    full: { name: "Detailed tour", parts: ["Getting started", "Build the scenario", "Test the operation", "Test prices and technology", "Cost and decisions", "Environmental impacts", "Vehicle and operation", "Compare scenarios", "Conclusions"], steps: [
      { part: 0, title: "Welcome", text: "<p>A regional freight carrier will buy new Class 8 trucks of model year 2030. It plans with an internal carbon price of $100 per t CO₂e. <b>Which powertrain should it choose, and what would change the answer?</b></p><p>You will change the inputs of the example one at a time: the driving mode, the design range, the route, the freight, the energy prices, the carbon price and the model year. The tour shows when the least-cost truck changes and when only its cost changes. On the way, the tour opens every tab and collects your conclusions.</p><p>You can skip any step. Use the bar above to jump to another part. Your own settings come back at the end.</p>" },
      { el: () => $("pageNav"), title: "Home, Explorer and Learn", text: "<p>The bar at the top switches between three pages. <b>Home</b> introduces the explorer, <b>Explorer</b> holds the settings and the results, and <b>Learn</b> holds the glossary, the method and data, the FAQ and how to cite the study. The tour moves between them for you.</p>" },
      { el: () => $("hero"), title: "The truck at the top", text: "<p>The picture follows your settings: truck type, cab, route, model year, driving mode and overnight rest. Below it, the truck goes through one operating day: loading, driving, refueling or charging, and parking.</p><p>Use the menu to choose the powertrain, or select a point on the colored bar to move to that time.</p>" },
      { el: () => document.querySelector(".mode-box"), ctl: true, title: "Basic or all settings", text: "<p><b>Basic</b> shows the scenario, the truck, energy prices, the carbon price and the trucks shown. <b>All settings</b> shows every input of the study, and your own truck. Inputs changed under All settings still apply in Basic, and the note under the switch counts them.</p><p>The tour shows all settings. Your choice comes back when it ends.</p>" },
      { el: () => fieldOf("preset"), ctl: true, title: "Study scenarios", text: "<p>S1–S14 are the article's scenarios. The SI scenarios add model years 2035 and 2050 and automation-timing cases. The last group repeats the 2030 scenarios for model year 2025 (SI Appendix F). Your choice fills in every field below it.</p>" },
      { id: "s5", el: () => fieldOf("preset"), ctl: true, act: () => { const tab = S.tab; S = copyOf(DEFAULT); S.tab = tab; poke($("preset"), "S5"); }, done: () => S.preset === "S5", title: "Your turn: choose a starting point", text: "<p>The example starts from <b>S5</b>: a Class 8 dry van on regional routes, model year 2030, with one driver who rests overnight.</p>" + TRY },
      { el: () => $("kpis"), live: "head", first: true, title: "The starting point", text: "<p>These cards are the headline results. They show the least-cost truck without and with a carbon price, the lowest-emission truck, and the carbon price at which that truck becomes the least-cost truck.</p><p>Remember the first one. The next part adds the carrier's carbon price.</p>" },

      { part: 1, el: () => $("vehicle").closest(".builder"), ctl: true, title: "Truck and operation", text: "<p><b>Vehicle</b>: Class 8 dry van, Class 8 tanker or Class 7 box truck. <b>Duty cycle</b>: local, regional or long-haul. <b>Driving mode</b>, <b>cab</b> and <b>overnight rest</b> follow.</p><p>If a combination was not simulated, a note says so and offers the years that were.</p>" },
      { el: () => fieldOf("year"), ctl: true, title: "Model year", text: "<p>The model year sets the technology of each truck (battery, fuel cell, engine) and the energy prices of its years of operation. The example stays at 2030. Part 4 tests 2025 and 2040.</p>" },
      { el: () => ($("avBox").hidden ? fieldOf("role") : $("avBox")), ctl: true, title: "Driving mode", text: "<p><b>One driver</b> who rests overnight, <b>relay drivers</b> who keep the truck moving day and night, or a <b>driverless</b> truck. For a driverless truck, a box opens here for hub-to-hub service, trips without a driver on board, and platooning.</p><p>The example has one driver. Part 3 tests the other two.</p>" },
      { el: () => fieldOf("density"), ctl: true, title: "Freight density", text: "<p>Dense freight reaches the weight limit first (explorer default; the article reports light and dense freight), so every pound of battery or tank reduces the payload. Light freight fills the trailer first, and that weight matters less. <b>Loads that vary over the year</b> uses measured truck weights, shares by density or your own data. You then also choose whether freight above the legal payload travels with other freight or needs another trip.</p><p>The example keeps dense freight. Part 3 tests light freight.</p>" },
      { el: () => fieldOf("success"), ctl: true, title: "Technology outlook", text: "<p>Two outlooks of the U.S. Department of Energy (DOE) for vehicle cost and efficiency: <i>No Program</i> (slower progress) and <i>Program Success</i> (DOE targets met). The study uses the median of both.</p>" },
      { el: () => fieldOf("rangeMode"), ctl: true, title: "Truck design range", text: "<p>Each powertrain uses the design range with its lowest cost. You can set one range for every truck instead, in steps of 25 miles. Part 3 tests a long range.</p><p>The menu below it sets the battery of the plug-in and fuel-cell trucks: the study's choice (default), or the battery with the lowest cost for your inputs.</p>" },
      { el: () => $("mineBox"), ctl: true, title: "Add your own truck", text: "<p>Choose a powertrain: ICE, ICE hybrid, ICE plug-in hybrid, battery electric, fuel-cell hybrid or fuel-cell plug-in hybrid. Your truck starts from the study truck of that powertrain. Then choose a fuel the study used with it, or another fuel: enter its energy content, price, emissions, how it is stored and the tank type.</p><p>Then enter what you know: price, energy use, battery or tank size, refueling rate, payload, range or fuel price. Gray numbers are the copied truck's; boxes marked required have no study value. You can also load a CSV or Excel file. The file stays on your computer.</p>" },
      { el: () => secOf("Carbon price"), open: () => secOf("Carbon price"), ctl: true, title: "Carbon price and GHG boundary", text: "<p>A carbon price adds the price × life-cycle emissions to the cost of each truck; the result is called GC-TCO. The emissions boundary can be cradle-to-grave (study default), fuel cycle only (well-to-wheel), well-to-tank, tank-to-wheel, or vehicle cycle only, with an optional recycling credit.</p>" },
      { el: () => fieldOf("tau"), open: () => secOf("Carbon price"), ctl: true, by: "the carbon price of $100/t", act: () => poke($("tau"), "100"), done: () => S.tau === 100, title: "Your turn: the carbon price", text: "<p>The carrier plans with <b>$100 per t CO₂e</b>. The carbon price adds more to the cost of a truck with high life-cycle emissions.</p>" + TRY },
      { el: () => $("kpis"), find: "changes", title: "Conclusion: the carrier's scenario", text: "<p>This is the scenario that the rest of the tour tests. The headline cards show its results; the small labels compare it with the study's assumptions.</p>" },

      { part: 2, tab: "throughput", el: () => $("tpDriversChart"), live: "mp", title: "What the cost metric sees", text: "<p>The study's metric, <b>TA-TCO</b>, divides the cost of each truck by the freight it delivers: its own annual miles times its own payload. Two trucks with the same cost per mile can differ per ton-mile.</p><p>Here the natural-gas hybrid and the battery electric truck carry more freight per trip than the diesel truck, because by law they may weigh 2,000 lb more. Both drive fewer miles, because they stop on the route to refuel or charge.</p><p>The next steps change one thing at a time. Each change is undone when you leave the step.</p>" },
      { tab: "throughput", el: () => $("tpDriversChart"), title: "Question: day and night", text: "<p>Suppose the carrier uses <b>relay drivers</b>: one driver hands the truck to the next, so it runs day and night instead of resting overnight. Which truck has the lowest cost then, with the carbon price?</p>",
        ask: { opts: () => tourOpts(tourRelay()), right: () => tourRelay().pt, why: () => { const x = tourRelay(); return `With relay drivers: ${tourWin(x)}. Every truck drives more, but the battery electric truck loses the most miles, because it stands still while it charges. The next step lets you see it.`; } } },
      { el: () => fieldOf("role"), ctl: true, test: true, what: () => "relay drivers", measure: tourMP, show: tourShowMP, act: () => poke($("role"), "Relay driving"), done: () => /Relay/.test(S.op), title: "What if the trucks run day and night?", text: "<p>Set the driving mode to <b>Relay drivers</b>. Each truck now drives more than twice as many miles, so its purchase price is spread over more freight. The time a truck needs to charge is now time it could have driven.</p>" + BACK },
      { el: () => fieldOf("role"), ctl: true, test: true, what: () => "driverless trucks", measure: tourMP, show: tourShowMP, act: () => poke($("role"), "Driverless"), done: () => /Driverless/.test(S.op), title: "What if the trucks are driverless?", text: "<p>Set the driving mode to <b>Driverless</b>. The driver's pay disappears and the truck can run continuously instead of 60 hours a week, so the cost per ton-mile falls by about half. But as with relay drivers, the battery electric truck loses miles while it charges.</p>" + BACK },
      { el: () => fieldOf("opsDepot"), open: () => secOf("Operations"), ctl: true, test: true, what: () => "a 50 kW depot charger", measure: tourMP, show: tourShowMP, act: () => poke($("opsDepot"), "50"), done: () => S.ops && S.ops.depotKw === 50, title: "What if the depot charger is slow?", text: "<p>The study charges at the depot with 250 kW. Set the depot charger to <b>50 kW</b>. With one driver, the battery electric truck charges at its depot during the driver's 10-hour rest. The box shows whether the slower charger changes its miles per year or its least-cost design range.</p>" + BACK },
      { el: () => fieldOf("rangeMode"), ctl: true, test: true, what: () => "a 450-mile design range", measure: tourMP, show: tourShowMP, act: () => { poke($("rangeMode"), "one"); poke($("range"), "450"); }, done: () => S.range === 450, title: "What if every truck has a 450-mile range?", text: "<p>Some carriers want trucks that never stop for energy on the route. Set one design range, <b>450 miles</b>, for every truck. The battery electric truck now needs a battery more than twice as large as at its least-cost range: it costs more to buy and weighs more, so it carries less freight.</p>" + BACK },
      { el: () => $("vehicle").closest(".builder"), ctl: true, test: true, what: () => "long-haul routes", measure: tourMP, show: tourShowMP, act: () => poke($("duty"), "Long-Haul"), done: () => S.duty === "Long-Haul", title: "What if the routes are long-haul?", text: "<p>Set the duty cycle to <b>Long-haul</b>, with a sleeper cab. Longer trips need a larger battery and more charging on the route, so the battery electric truck drives fewer miles and carries less freight than the diesel truck.</p>" + BACK },
      { el: () => fieldOf("allowLb"), open: () => secOf("Weight allowance"), ctl: true, test: true, what: () => "no weight allowance", measure: tourMP, show: tourShowMP, act: () => poke($("allowLb"), "0"), done: () => S.allow && S.allow.lb === 0, title: "What if the weight allowance is removed?", text: "<p>Federal law lets battery electric and natural-gas trucks weigh up to 2,000 lb more than a diesel truck (23 U.S.C. § 127(s)). Set the allowance to <b>0 lb</b>. Both now carry one ton less on every trip.</p>" + BACK },
      { el: () => fieldOf("density"), ctl: true, test: true, what: () => "light freight", measure: tourMP, show: tourShowMP, act: () => poke($("density"), "cube"), done: () => S.density === "cube", title: "What if the freight is light?", text: "<p>Set the freight density to <b>Light freight</b>. The trailer is full long before the weight limit, so every truck carries the same load of about 7 tons. The cost per ton-mile more than triples, and the weight of the truck no longer changes the payload.</p>" + BACK },
      { find: "ops", title: "Conclusion: the operation", text: "<p>What each change of the operation did to the carrier's answer:</p>" },

      { part: 3, el: () => secOf("Energy prices"), open: () => secOf("Energy prices"), ctl: true, title: "Energy prices", text: "<p>Choose the low, medium or high price path, or type your own price for the model year. Later years scale with it. <b>Study prices</b> resets them.</p>" },
      { el: () => fieldOf(tourPrice().id), open: () => secOf("Energy prices"), ctl: true, test: true, what: () => "electricity at $0.25/kWh", act: () => poke(tourPrice(), "0.25"), done: () => Math.abs(Number(tourPrice().value) - 0.25) < 1e-9, title: "What if electricity costs more?", text: "<p>Suppose the carrier pays <b>$0.25 per kWh</b> at its depot, more than the study's price. The energy cost of the trucks with a plug rises, and the costs of the other trucks stay the same.</p>" + BACK },
      { el: () => fieldOf(tourPrice().id), open: () => secOf("Energy prices"), ctl: true, test: true, what: () => "electricity at $0.12/kWh for driverless trucks", from: (st) => { const q = st.op.split("|"); q[2] = "Driverless"; q[3] = "No"; st.op = q.join("|"); }, fromLab: "driverless, study price", act: () => { poke($("role"), "Driverless"); poke(tourPrice(), "0.12"); }, done: () => /Driverless/.test(S.op) && Math.abs(Number(tourPrice().value) - 0.12) < 1e-9, title: "Does low-cost electricity change the driverless result?", text: "<p>In part 3, the natural-gas hybrid also had the lowest cost with driverless trucks. Now combine driverless trucks with an electricity contract at <b>$0.12 per kWh</b>. A driverless truck drives so many miles that the electricity price affects its cost more than the charging time does. The box compares with driverless trucks at the study's price.</p>" + BACK },
      { el: () => fieldOf("tau"), open: () => secOf("Carbon price"), ctl: true, test: true, what: () => "no carbon price", act: () => poke($("tau"), "0"), done: () => S.tau === 0, title: "What if there is no carbon price?", text: "<p>Set the carbon price back to <b>$0</b>. The cost of the trucks with high life-cycle emissions falls the most. This is the answer you saw at the start.</p>" + BACK },
      { el: () => fieldOf("year"), ctl: true, test: true, what: () => "model year 2025", act: () => poke($("year"), "2025"), done: () => S.year === 2025, title: "What if the carrier buys in 2025?", text: "<p>Set the model year to <b>2025</b>. Batteries cost more and hold less energy per pound, so the battery truck costs more to buy and carries less.</p>" + BACK },
      { el: () => fieldOf("year"), ctl: true, test: true, what: () => "model year 2040", measure: tourMP, show: tourShowMP, act: () => poke($("year"), "2040"), done: () => S.year === 2040, title: "What if the carrier waits until 2040?", text: "<p>Set the model year to <b>2040</b>. Batteries, fuel cells and hydrogen tanks cost less, and batteries are lighter, so the least-cost design range of the battery electric truck is longer.</p>" + BACK },
      { el: () => fieldOf("year"), ctl: true, test: true, what: () => "driverless trucks in 2040", from: (st) => { const q = st.op.split("|"); q[2] = "Driverless"; q[3] = "No"; st.op = q.join("|"); }, fromLab: "driverless, 2030", act: () => { poke($("role"), "Driverless"); poke($("year"), "2040"); }, done: () => /Driverless/.test(S.op) && S.year === 2040, title: "What if driverless trucks are bought in 2040?", text: "<p>In part 3, the natural-gas hybrid had the lowest cost with driverless trucks of model year 2030. Now set the driving mode to <b>Driverless</b> and the model year to <b>2040</b>. By then fuel cells and hydrogen tanks cost much less, and the fuel cell truck has the lowest cost with and without the carbon price. Without a carbon price, its least-cost hydrogen pathway is <i>gray</i>, made from natural gas. At $100/t it is <i>blue</i>, made from natural gas with CO₂ capture. The box compares with driverless trucks in 2030.</p>" + BACK },
      { el: () => fieldOf("gridMode"), open: () => secOf("Electricity mix"), ctl: true, test: true, what: () => "renewable electricity", measure: () => { const e = tourEval(); return e && e.BET ? e.BET.ghg : null; }, act: () => poke($("gridMode"), "zero"), done: () => S.gridMode === "zero",
        show: (b, n) => { const M = activeMetric(); if (S.gridMode === "zero" && b !== n) TOUR_NOTE.grid = `${fmt(b, M.dGhg)} to ${fmt(n, M.dGhg)} ${M.ghg}`; return b === n ? "" : `<div class="u">Life-cycle emissions of ${tourName("BET")}: ${fmt(b, M.dGhg)} → <b>${fmt(n, M.dGhg)}</b> ${M.ghg} (${tourPct(n, b)})</div>`; }, title: "What if the electricity is renewable?", text: "<p>The study charges trucks from the U.S. average grid. Set the electricity mix to <b>100% renewable</b>. The emissions of the battery truck fall, and with the carbon price, so does its cost. The electricity price stays the same: it is a separate input.</p>" + BACK },
      { el: () => secOf("Labor"), open: () => secOf("Labor"), ctl: true, title: "Labor, truck costs and economics", text: "<p><b>Labor</b>: driver pay per on-duty hour (study default) or per mile, and how many driverless trucks one remote supervisor monitors. <b>Truck and automation costs</b>: your own costs for the automation kit, battery, fuel cell, tanks, engine and more. <b>Economic parameters</b>: ownership length, discount rate, taxes, resale value, fees and insurance, and the dollar year.</p>" },
      { el: () => secOf("Fuel delivery"), open: () => secOf("Fuel delivery"), ctl: true, title: "Fuel delivery and emission factors", text: "<p><b>Fuel delivery</b> replaces the study's delivery of methanol, ammonia and hydrogen with truck, pipeline, rail or liquid-hydrogen delivery. <b>Electricity mix</b> and <b>Fuel emission factors</b> change the emissions of each fuel, for example with your own values from GREET. They change emissions only, not prices.</p>" },
      { el: () => secOf("Powertrains and pathways"), open: () => secOf("Powertrains and pathways"), ctl: true, title: "Powertrains and pathways shown", text: "<p>Hide powertrains or fuels that are not an option for you. They leave the charts and the headline results. <b>Reset to study defaults</b> brings back every setting.</p>" },
      { el: () => document.querySelector(".calc-bar"), ctl: true, title: "Calculate", text: "<p>The tour has calculated after each of your changes. On your own, press <b>Calculate</b> after a change, or check <b>Update automatically</b>.</p>" },
      { find: "prices", title: "Conclusion: prices and technology", text: "<p>What each change of price, policy and model year did to the carrier's answer:</p>" },

      { part: 4, el: () => document.querySelector(".tab-nav") || document.querySelector(".tabs"), title: "The result views", text: "<p>The tests showed what changes the answer. The result views show why, and how certain the answer is. They are grouped in five categories; choose a category, then one of its views in the bar below it. The next steps open all thirteen views, and the method on the Learn page.</p>" },
      { tab: "cost", el: () => $("costChart"), live: "cost", title: "The cost chart", text: "<p>Cost per delivered ton-mile of each powertrain, by cost item. The shortest bar is the lowest cost; whiskers show low to high energy prices. Hover over a segment for its value.</p>" },
      { tab: "cost", el: () => $("costChart"), title: "Question: the largest cost", text: "<p>Look at the chart. Which of these is the largest cost of the truck with the shortest bar?</p>",
        ask: { opts: () => Object.entries(TOUR_ITEMS), right: () => tourItems().list[0][0], why: () => { const q = tourItems(); return `Of the cost of ${ptLab(q.b.pt, null)}, ${q.list.map(([k, v]) => `${TOUR_ITEMS[k].toLowerCase()} is ${fmt(v, 0)}%`).join(", ")}.` + (q.list[0][0] === "lab" ? " Every powertrain pays about the same for the driver, so the smaller items set the difference between them. This is why driverless operation lowers the cost so much." : ""); } } },
      { tab: "cost", el: () => panelOf("cost"), label: "Split by fuel", act: () => press("groupKey", "ptpw"), done: () => S.groupKey === "ptpw", live: "costpw", title: "Your turn: split the bars by fuel", text: "<p>One truck can run on several fuels. Press the button to see each fuel as its own bar. You can also group the cost items or add the carbon cost.</p>" },
      { tab: "carbon", el: () => $("carbonChart"), live: "carbon", title: "Cost with a carbon price", text: "<p>Each line is a powertrain and fuel. The carbon price grows from left to right, and the lowest line is the lowest cost. Where the two lowest lines cross, the answer changes.</p>" },
      { tab: "carbon", el: () => $("breakevenTable").closest(".table-wrap"), title: "Prices at which the answer changes", text: "<p>The table lists every truck and fuel, from the lowest cost up. The last column is the carbon price at which it costs the same as the least-cost truck without a carbon price.</p>" },
      { tab: "carbon", el: () => $("abChart"), title: "GHG abatement cost", text: "<p>The cost of avoiding one metric ton of CO₂e by replacing diesel. A truck marked <i>cost-saving</i> has both a lower cost and lower emissions.</p>" },
      { tab: "bridge", el: () => panelOf("bridge"), label: "Show the 48 cases", act: () => poke($("brSet"), "paper"), done: () => S.brSet === "paper", live: "bridge", title: "Your turn: the cost metric in the article's cases", text: "<p>The study's metric counts the freight each truck delivers. The <b>Metric bridge</b> shows what this does in the study: it starts from cost per mile and adds one thing at a time: payload, annual miles, and labor paid by the hour. Press the button to see the article's 48 cases. A colored flow marks cases in which the least-cost truck changed.</p>" },
      { tab: "bridge", el: () => $("brGap").closest(".br-grid"), title: "Why the metric matters", text: "<p>Left: the cost of each powertrain against diesel at every step. Right: how much payload, annual miles and labor each add. This is the article's metric-bridge figure (Figure 9).</p>" },
      { tab: "sens", el: () => $("beTable").closest(".table-wrap"), title: "Break-even analysis", text: "<p>How far can an input move before the answer changes? For the two trucks chosen above the table, it gives the value at which both cost the same. The closest one is listed first.</p>" },
      { tab: "sens", el: () => $("toChart"), title: "One-at-a-time sensitivity", text: "<p>Each bar changes one input from its low to its high value. The longest bars are the inputs that matter most for the cost difference between the two trucks. A diamond marks an input that changes the least-cost truck.</p>" },
      { tab: "sens", el: () => $("spChart"), title: "Station spacing", text: "<p>How far apart can stations be? A truck that cannot reach the next station drops out, and the bar on top shows the least-cost truck that remains. Short routes need no station, and then the chart says so.</p>" },
      { tab: "sens", el: () => ($("mcOut").hidden ? $("mcGo").closest(".an-head") : $("mcOut")), poll: true, label: "Run the analysis", act: () => { if (MC) return; S.an.n = 300; $("mcN").value = 300; $("mcGo").click(); }, done: () => !!tourMc(), live: "mc", title: "Your turn: how certain is the answer?", text: "<p>The tests changed one input at a time. A Monte Carlo analysis varies all inputs together, here 300 times, and counts how often each powertrain has the lowest cost. Press the button; it takes a few seconds, and you can go on while it runs.</p>" },
      { tab: "fleet", el: () => $("flN").closest(".bnd-ctl").parentElement, label: "Set 50 trucks", act: () => poke($("flN"), "50"), done: () => S.fleet.n === 50, live: "fleet", title: "Your turn: a whole fleet", text: "<p>The carrier has <b>50 diesel trucks</b>. The <b>Fleet investment analysis</b> replaces them with another powertrain that delivers the same freight. Enter the fleet size at the top, or press the button.</p>" },
      { tab: "fleet", el: () => $("flChart"), title: "When the investment pays back", text: "<p>The cumulative cost of both fleets, year by year. The lines cross at the payback period. The table below the chart gives capital, operating cost and emissions of each fleet.</p>" },
      { find: "cost", title: "Conclusion: cost", text: "<p>What the cost and decision tabs say about the carrier's choice:</p>" },

      { part: 5, tab: "ghg", el: () => $("boundBox"), open: () => $("boundBox"), title: "System boundary", text: "<p>Now the environmental side. The diagram shows the life-cycle stages of a powertrain and fuel, from feedstock to vehicle operation, plus the vehicle cycle. Select a bar (WTT, TTW, WTW, vehicle cycle or C2G) to set the boundary of the charts.</p>" },
      { tab: "ghg", el: () => $("ghgChart"), live: "ghg", title: "GHG emissions", text: "<p>Emissions per ton-mile by life-cycle stage. A bar below zero means that the fuel removes or avoids more than it emits, for example by capturing CO₂ or avoiding methane from manure.</p>" },
      { tab: "ghg", el: () => $("ghgChart"), title: "Question: a truck without a tailpipe", text: "<p>A battery electric truck has no tailpipe. Where do most of its life-cycle emissions come from?</p>",
        ask: { opts: () => (tourStages() ? Object.entries(TOUR_STAGE) : []), right: () => tourStages()[0][0], why: () => { const q = tourStages(), M = activeMetric(); return q.map(([k, v]) => `${TOUR_STAGE[k]}: ${fmt(v, M.dGhg)} ${M.ghg}`).join(". ") + "."; } } },
      { tab: "ghg", el: () => $("ghgChart"), label: "Show by scope", act: () => press("ghgBy", "scope"), done: () => S.ghgBy === "scope", live: "scope", title: "Your turn: GHG Protocol scopes", text: "<p>Companies report emissions in <b>Scopes 1, 2 and 3</b>. Press the button to color the bars by scope. With a battery electric truck, the carrier's tailpipe emissions (Scope 1) become purchased electricity (Scope 2).</p>" },
      { tab: "lca", enter: () => { S.lcaInd = "en_total"; }, el: () => $("lcaChart"), live: "lca", title: "Resources and air pollutants", text: "<p>Greenhouse gases are not the only impact. This tab covers life-cycle energy, water and air pollutants per ton-mile, from GREET 2025. Vehicle operation is what the truck emits; every other stage is upstream.</p>" },
      { tab: "lca", el: () => panelOf("lca"), label: "Show water use", act: () => poke($("lcaInd"), "Water"), done: () => S.lcaInd === "Water", live: "lca", title: "Your turn: water use", text: "<p>Choose another indicator in the menu above the chart, or press the button for water. A fuel with low emissions can still use a lot of water.</p>" },
      { tab: "lca", el: () => $("matChart"), title: "Materials and recycling", text: "<p>The mass of each material in the truck and trailer. Batteries and tanks add mass and other materials.</p><p>The chart below shows the steel and aluminum recovered at end of life. The study leaves out the credit for it; a link there adds it.</p>" },
      { tab: "lca", el: () => $("pathTable").closest(".table-wrap"), title: "Fuel pathways", text: "<p>The feedstock, production and delivery of every fuel in the study. Use it to look up what a name in a chart stands for, for example <i>blue</i> or <i>green</i> hydrogen.</p>" },
      { find: "env", title: "Conclusion: environment", text: "<p>What the environmental tabs add to the cost results:</p>" },

      { part: 6, tab: "vehicle", el: () => $("ptFlowCard"), label: "Show the natural-gas hybrid", act: () => poke($("flowPt"), "CNG-HET"), done: () => S.flowPt === "CNG-HET", title: "Your turn: look inside a truck", text: "<p>How energy flows through a powertrain, with the size, mass and cost of each component. Choose another powertrain in the menu, or press the button for the natural-gas hybrid, the least-cost truck of this example.</p>" },
      { tab: "vehicle", el: () => $("msrpChart"), live: "price", title: "Purchase price", text: "<p>The purchase price of each truck by component. Compare it with the cost chart: the truck with the lowest price is not always the one with the lowest cost.</p>" },
      { tab: "vehicle", el: () => $("sizeTable").closest(".table-wrap"), title: "Component sizes and weight", text: "<p>The design behind the price: engine or fuel cell, motor, battery, fuel on board, empty weight and payload capacity of each truck. A longer design range needs a larger battery and lowers the payload capacity: this is why the 450-mile battery electric truck of part 3 carried less freight.</p>" },
      { tab: "throughput", el: () => $("tpChart"), live: "tp", title: "Freight moved per year", text: "<p>The freight each truck delivers in a year, against diesel. This is the denominator of TA-TCO, and the reason that the operation changes the cost of each truck.</p>" },
      { tab: "throughput", el: () => $("tpDriversChart"), title: "The two reasons", text: "<p>Left, annual miles: with one driver, the annual miles of the trucks differ by only a few percent, because every truck refuels or charges at the depot during the driver's overnight rest. The differences come from stops on the route. Right, payload and weight limit: a heavy powertrain reduces the payload only when the truck reaches the limit.</p>" },
      { tab: "throughput", el: () => panelOf("throughput"), label: "Show every design range", act: () => press("tpView", "ranges"), done: () => S.tpView === "ranges", title: "Your turn: the design range", text: "<p>A longer range needs a bigger battery or tank but fewer stops. Press the button to see every range that was simulated for each truck.</p>" },
      { tab: "day", el: () => panelOf("day"), title: "Operating day", text: "<p>One day of every study scenario on a common clock: loading, driving, stops, refueling or charging, driver changes and rest. The miles count up on the right.</p><p>Compare S5, the carrier's scenario, with S6, which has relay drivers: the battery truck of S6 charges while the others drive.</p>" },
      { tab: "outlook", el: () => panelOf("outlook"), title: "Technology outlook", text: "<p>How each input changes with the model year under the two DOE outlooks: component costs, specific energy of the battery, energy use and payload.</p><p>Further down, the cost of each truck from 2025 to 2050, with diesel for comparison. This is why the least-cost truck of a scenario can change with the model year.</p>" },
      { find: "veh", title: "Conclusion: vehicle and operation", text: "<p>What the truck and its operation explain:</p>" },

      { part: 7, el: () => document.querySelector(".saved-box"), ctl: true, act: () => poke($("scName"), "Regional carrier, 2030"), done: () => !!S.name, label: "Fill in a name", title: "Your turn: name version A", text: "<p>The carrier's scenario becomes <b>version A</b>. Give it a name. If you also press <b>Save</b>, it stays in this browser after the tour.</p>" },
      { el: () => fieldOf("role"), ctl: true, test: true, keep: "B", act: () => poke($("role"), "Relay driving"), done: () => /Relay/.test(S.op), title: "Your turn: version B, relay drivers", text: "<p>Store the test of part 3 as a version: <b>relay drivers</b>, with trucks that run day and night. Press <b>Set it for me</b>, or change the driving mode yourself.</p><p>The tour stores the result as version B and returns to version A.</p>" },
      { el: () => fieldOf("year"), ctl: true, test: true, keep: "C", act: () => poke($("year"), "2040"), done: () => S.year === 2040, title: "Your turn: version C, model year 2040", text: "<p>Store version C: the same operation with trucks of <b>model year 2040</b>.</p><p>The tour stores the result as version C and returns to version A.</p>" },
      { el: () => $("vehicle").closest(".builder"), ctl: true, test: true, keep: "D", act: () => poke($("duty"), "Long-Haul"), done: () => S.duty === "Long-Haul", title: "Your turn: version D, long-haul", text: "<p>Store version D: <b>long-haul routes</b> with one driver and a sleeper cab.</p><p>The tour stores the result as version D and returns to version A.</p>" },
      { tab: "compare", enter: () => { S.cmpList = ["__current__", "tour:B", "tour:C", "tour:D"]; S.cmpMetric = "cost"; }, el: () => panelOf("compare"), live: "cmpCost", title: "Compare: cost", text: "<p>The four versions side by side. Scenario 1 is version A. Each powertrain is at the median of its fuels, without the carbon price. The table below gives the differences from scenario 1.</p>" },
      { tab: "compare", el: () => panelOf("compare"), label: "Show GHG emissions", act: () => press("cmpMetric", "ghg"), done: () => S.cmpMetric === "ghg", live: "cmpGhg", title: "Your turn: compare emissions", text: "<p>Press the button to compare emissions. Does the truck with the lowest emissions depend on the version?</p>" },
      { tab: "compare", el: () => panelOf("compare"), label: "Show throughput", act: () => press("cmpMetric", "tp"), done: () => S.cmpMetric === "tp", live: "cmpTp", title: "Your turn: compare throughput", text: "<p>Press the button to compare the freight moved per truck and year. Relay drivers move far more freight per truck than one driver; this is one of the main reasons why the versions differ in cost.</p>" },
      { tab: "compare", enter: () => { S.cmpMetric = "cost"; }, el: () => $("cmpTable").closest(".table-wrap"), title: "Question: the four versions", text: "<p>Version A is regional with one driver, B has relay drivers, C is model year 2040 and D is long-haul. Which version has the lowest cost per ton-mile, with the carbon price?</p>",
        ask: { opts: () => [["A", "Version A"], ["B", "Version B"], ["C", "Version C"], ["D", "Version D"]], right: () => tourVers().filter((x) => x.s).sort((a, b) => a.s.v - b.s.v)[0].k, why: () => tourVers().filter((x) => x.s).map((x) => `${x.label}: ${x.s.txt}`).join(". ") + (S.tau > 0 ? `, with the carbon price of $${S.tau}/t.` : ".") } },
      { find: "scen", title: "Conclusion: the four versions", text: "<p>The least-cost truck of each version, with the carbon price, as in the headline cards:</p>" },
      { tab: "map", el: () => panelOf("map"), title: "Decision map", text: "<p>The same question for every scenario at once. Each row is a scenario, the carbon price grows from left to right, and the color is the least-cost powertrain and fuel. A change of color is the price at which the answer changes.</p>" },

      { part: 8, find: "all", title: "The carrier's conclusions", text: "<p>Which powertrain should the carrier choose? This is what your example shows. Your own trucks, prices and freight can lead to another answer.</p>" },
      { tab: "about", el: () => $("tabbtn-about"), title: "Method and data", text: "<p>This view, on the <b>Learn</b> page, has the equations, data sources and abbreviations, the limits of the results, and the check of this explorer against the study's code. The <b>Glossary</b> and the <b>FAQ</b> are next to it.</p>" },
      { el: () => document.querySelector(".masthead .toplinks"), title: "Report, cite and export", text: "<p><b>Generate report</b> prepares a PDF with the charts and tables you select. <b>Cite &amp; export</b> gives a link to your settings, a citation, a methods statement and a list of every input, for a paper or its SI. Both are at the top of every page.</p>" },
    ] },
  };
  function initTour() {
    const btn = $("tourBtn");
    if (!btn) return;
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let root = null, steps = [], i = 0, saved = null, openedPanel = false, el = null, raf = 0, openState = null, setKey = "", timers = [], moved = false, seen = false, before = null, from = null, acted = false, chT = 0, snap = null, base = null, marks = {}, flips = {}, poll = 0;
    const mBtn = $("mobileControlsToggle"), panel = $("controlsPanel");
    const cur = () => steps[i] || {};
    const open = () => root && !root.hidden;
    const build = () => {
      root = document.createElement("div");
      root.className = "tour"; root.hidden = true;
      root.innerHTML = `<div class="tour-hole"></div><div class="tour-pop" role="dialog" aria-modal="true" aria-labelledby="tourTitle">
        <div class="tour-count"></div><div class="tour-bar"></div><div class="tour-where" hidden></div><div class="tour-body"><h3 id="tourTitle" tabindex="-1"></h3><div class="tour-text"></div><div class="tour-act"></div><div class="tour-res" aria-live="polite" hidden></div></div>
        <div class="tour-nav"><button type="button" class="btn ghost small" data-t="end">End tour</button><span class="sp"></span>
        <button type="button" class="btn ghost small" data-t="back">Back</button><button type="button" class="btn small" data-t="next">Next</button></div></div>`;
      document.body.appendChild(root);
      root.addEventListener("click", (e) => {
        const c = e.target.closest("[data-pick]"), q = e.target.closest("[data-go]"), b = e.target.closest("[data-t]");
        if (c) start(c.dataset.pick);
        else if (q) go(Number(q.dataset.go));
        else if (!b) return;
        else if (b.dataset.t === "end") end();
        else if (b.dataset.t === "keep") end(true);
        else if (b.dataset.t === "act") doAct();
        else if (b.dataset.t === "ans") { marks[i] = b.dataset.k; result(); root.querySelector('[data-t="next"]').focus({ preventScroll: true }); }
        else if (b.dataset.t === "back") go(i - 1);
        else if (i >= steps.length - 1) end(); else go(i + 1);
      });
    };
    const onKey = (e) => {
      if (!open()) return;
      const inPop = root.contains(e.target), field = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
      if (e.key === "Escape") { if (field && !inPop) { e.target.blur(); root.querySelector("#tourTitle").focus({ preventScroll: true }); return; } e.preventDefault(); end(); }
      else if (field) { if (e.key !== "Tab") return; }
      else if (e.key === "ArrowRight" && steps.length) { e.preventDefault(); if (i < steps.length - 1) go(i + 1); return; }
      else if (e.key === "ArrowLeft" && steps.length) { e.preventDefault(); if (i > 0) go(i - 1); return; }
      if (e.key === "Tab") { // stays in the card, and in the highlighted input at a "your turn" step
        const f = [...(cur().act && el ? el.querySelectorAll("button, input, select, textarea") : []), ...(cur().act && el && el.matches("input, select") ? [el] : []), ...root.querySelectorAll("button")].filter((x) => !x.disabled && x.getClientRects().length);
        const k = f.indexOf(document.activeElement);
        e.preventDefault();
        if (f.length) f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    // at a "your turn" step only the highlighted input and the card react
    const onPress = (e) => {
      if (!open() || !cur().act || !e.isTrusted) return;
      if (root.contains(e.target) || (el && el.contains(e.target)) || (e.target.closest && e.target.closest(".toast, .tip"))) return;
      e.preventDefault(); e.stopPropagation();
    };
    const onChange = (e) => {
      if (!open() || !cur().act || (e.target && root.contains(e.target))) return;
      if (e.type === "change") acted = true;
      clearTimeout(chT); chT = setTimeout(() => { if (open() && dirty) calculate(); else result(); }, 150);
    };
    const onMove = () => { moved = true; };
    // a button of the page that the reader presses at a "your turn" step
    const onClick = (e) => { if (open() && cur().act && !root.contains(e.target)) setTimeout(() => { if (open()) result(); }, 250); };
    // a what-if step ends: its settings are stored if the step asks for that, and the earlier ones come back
    const bare = (x) => JSON.stringify(Object.assign({}, typeof x === "string" ? JSON.parse(x) : x, { tab: "", cmpList: 0 }));
    const leave = () => {
      if (!snap) return;
      const changed = bare(S) !== bare(snap);
      if (changed) {
        if (cur().keep && SIMULATED) TOUR_KEEP[cur().keep] = Object.assign(copyOf(S), { name: "" });
        const tab = S.tab;
        BOX_MSG.clear(); S = Object.assign(JSON.parse(snap), { tab }); syncUi(); dirty = true;
      }
      snap = null;
    };
    // conclusions: a list, or at the end all the lists of the tour
    const conclusions = (k, s) => {
      if (k !== "all") {
        let L = [];
        try { L = TOUR_FIND[k](s, from, Object.values(flips)).filter(Boolean); } catch (e) { console.warn("tour", e); }
        return L.length ? `<ul>${L.map((x) => `<li>${x}</li>`).join("")}</ul>` : "";
      }
      try { return TOUR_ALL(s, from).map(([x, y]) => `<h4>${x}</h4><p>${y}</p>`).join(""); } catch (e) { console.warn("tour", e); return ""; }
    };
    const doAct = () => { acted = true; cur().act(); setTimeout(() => { if (open() && dirty) calculate(); else result(); }, 120); };
    // the result box and the button of the step, after every calculation
    const result = () => {
      if (!open()) return;
      const st = cur(), box = root.querySelector(".tour-res"), act = root.querySelector(".tour-act");
      const now = st.act || st.live || st.find ? tourSum() : null;
      if (st.act && !st.test && !st.label && st.by && now && before && before.id === i) { // the least-cost truck changed here
        const k = st.title; // also after a second visit
        if (!flips[k] || now.pt !== before.s.pt || now.pw !== before.s.pw) { if (now.pt !== before.s.pt || now.pw !== before.s.pw) flips[k] = { by: st.by, pt: now.pt, pw: now.pw }; else if (!st.done()) delete flips[k]; }
      }
      if (st.what && now && before && before.id === i && (now.pt !== before.s.pt || now.pw !== before.s.pw)) TOUR_NOTE.test = `${st.what()}, the answer changes to ${ptLab(now.pt, now.pw)}`;
      if (st.test && st.what && now && before && before.id === i) { // the tests of the detailed tour, for its conclusions
        let ok = false; try { ok = st.done(); } catch (e) { ok = false; }
        const R = TOUR_NOTE.tests || (TOUR_NOTE.tests = {});
        if (ok) R[st.title] = { part: st.part, what: st.what(), a: before.s, b: now };
      }
      if (st.ask) {
        const opts = st.ask.opts(), mine = marks[i];
        if (!opts.length) { box.hidden = true; act.innerHTML = ""; place(); return; }
        let right = null;
        try { right = st.ask.right(); } catch (e) { right = null; }
        const html = `<div class="tour-ask" role="group" aria-labelledby="tourTitle">${opts.map(([k, l]) => `<button type="button" class="tour-opt${mine && k === right ? " is-right" : mine === k ? " is-wrong" : ""}" data-t="ans" data-k="${k}"${mine ? " disabled" : ""}>${mine && k === right ? "✓ " : mine === k ? "✗ " : ""}${esc(l)}</button>`).join("")}</div>`;
        if (act.dataset.ask !== html) { act.innerHTML = html; act.dataset.ask = html; }
        box.innerHTML = mine ? `<div><b>${mine === right ? "Correct." : "Not correct."}</b> ${st.ask.why()}</div>` : "";
        box.hidden = !mine;
        place();
        return;
      }
      if (st.find) { box.innerHTML = now ? conclusions(st.find, now) : ""; box.hidden = !box.innerHTML; act.innerHTML = ""; place(); return; }
      let extra = "";
      if (st.measure && now) { const v = st.measure(); if (base && base.id === i && base.v != null && v != null) extra = st.show(base.v, v); }
      if (st.id === "s5" && now) box.innerHTML = `<div>Lowest cost: ${tourWin(now)}</div>`;
      else if (st.from && now && before && before.id === i && !(() => { try { return st.done(); } catch (e) { return false; } })()) box.innerHTML = `<div>Lowest cost (${st.fromLab}): ${tourWin(before.s)}</div>`;
      else if (st.act && !st.label && now && before && before.id === i) {
        const ch = 100 * (now.v / before.s.v - 1), same = now.txt === before.s.txt && now.pt === before.s.pt && now.pw === before.s.pw, at = now.tau > 0 ? ` at $${now.tau}/t CO₂e` : "";
        box.innerHTML = same ? `<div>Lowest cost${at}: ${tourWin(now)}</div>` + (acted ? "<div>No change in the lowest cost.</div>" : "") :
          `<div class="u">Before${st.fromLab ? ` (${st.fromLab})` : ""}: ${tourWin(before.s)}</div><div>Now${at}: ${tourWin(now)}${Number.isFinite(ch) && now.unit === before.s.unit && Math.abs(ch) >= 0.05 ? ` (${ch > 0 ? "+" : "−"}${fmt(Math.abs(ch), 1)}%)` : ""}</div>` +
          (now.pt !== before.s.pt || now.pw !== before.s.pw ? "<div><b>The least-cost truck changed.</b></div>" : "");
        box.innerHTML += extra;
      } else if (st.measure && now) box.innerHTML = extra; else if (st.act && !st.label && !now) box.innerHTML = "<div>This combination was not simulated. Choose another, or press Set it for me.</div>";
      else box.innerHTML = st.live && now ? TOUR_LIVE[st.live](now, from) : "";
      box.hidden = !box.innerHTML;
      if (box.innerHTML && !st.first && !st.act && st.tab !== "compare") box.insertAdjacentHTML("afterbegin", `<div class="u">In your scenario</div>`);
      const isSet = st.act && (() => { try { return st.done(); } catch (e) { return false; } })();
      const html = st.act ? `<button type="button" class="btn small${isSet ? " ghost" : ""}" data-t="act"${isSet ? " disabled" : ""}>${isSet ? "✓ Done" : st.label || "Set it for me"}</button>` : "";
      if (act.innerHTML !== html) { const f = act.contains(document.activeElement); act.innerHTML = html; if (f) root.querySelector('[data-t="next"]').focus({ preventScroll: true }); }
      place();
    };
    const place = () => {
      raf = 0;
      if (!open()) return;
      const hole = root.querySelector(".tour-hole"), pop = root.querySelector(".tour-pop");
      const vw = window.innerWidth, vh = window.innerHeight;
      root.classList.toggle("no-target", !el);
      if (!el) { pop.style.left = Math.max(12, (vw - pop.offsetWidth) / 2) + "px"; pop.style.top = Math.max(12, (vh - pop.offsetHeight) / 2) + "px"; return; }
      const r = el.getBoundingClientRect(), pad = 8;
      const top0 = Math.max(r.top - pad, -20), bot0 = Math.min(r.bottom + pad, vh + 20);
      Object.assign(hole.style, { left: r.left - pad + "px", top: top0 + "px", width: r.width + 2 * pad + "px", height: Math.max(0, bot0 - top0) + "px" });
      const pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 18;
      let top, left, corner = false, beside = false;
      if (r.bottom + pad + gap + ph <= vh - 12 && r.bottom > 0) { top = r.bottom + pad + gap; left = r.left + r.width / 2 - pw / 2; }
      else if (r.top - pad - gap - ph >= 12) { top = Math.min(r.top - pad - gap, vh - 12) - ph; left = r.left + r.width / 2 - pw / 2; }
      else if (r.right + pad + gap + pw <= vw - 12) { left = r.right + pad + gap; top = Math.min(Math.max(12, r.top), vh - ph - 12); }
      else if (r.left - pad - 10 - pw >= 4) { left = r.left - pad - 10 - pw; top = Math.min(Math.max(12, r.top), vh - ph - 12); beside = true; }
      else { left = vw - pw - 16; top = vh - ph - 16; corner = true; }
      if (r.width > vw * 0.6 && !corner && !beside) left = r.left;
      pop.style.left = Math.min(Math.max(beside ? 4 : 12, left), vw - pw - 12) + "px";
      pop.style.top = Math.max(12, Math.min(top, vh - ph - 12)) + "px";
    };
    const sched = () => { if (!raf) raf = requestAnimationFrame(place); };
    const card = (count, title, html, back, nextTxt) => {
      root.querySelector(".tour-count").textContent = count;
      root.querySelector("#tourTitle").textContent = title;
      root.querySelector(".tour-text").innerHTML = html;
      root.querySelector(".tour-body").scrollTop = 0;
      root.querySelector('[data-t="back"]').hidden = !back;
      const nx = root.querySelector('[data-t="next"]');
      nx.hidden = !nextTxt; nx.textContent = nextTxt || "";
    };
    const clear = () => { const ac = root.querySelector(".tour-act"); ac.innerHTML = ""; delete ac.dataset.ask; root.querySelector(".tour-res").hidden = true; root.querySelector(".tour-res").innerHTML = ""; root.querySelector(".tour-bar").innerHTML = ""; root.querySelector(".tour-where").hidden = true; for (const k of ["is-try", "is-find", "is-all"]) root.classList.remove(k); clearInterval(poll); };
    const chooser = () => {
      steps = []; el = null; setKey = "";
      clear();
      card("Guided tour", "Choose a tour",
        `<p>Your own settings come back when the tour ends.</p>
        <div class="tour-pick"><button type="button" class="tour-choice" data-pick="quick"><b>Quick tour</b><span>${TOUR_SETS.quick.steps.length + 1} steps, about 3 minutes. The main features.</span></button>
        <button type="button" class="tour-choice" data-pick="full"><b>Detailed tour</b><span>${TOUR_SETS.full.steps.length + 1} steps, about 25 minutes. Build an example, test fourteen changes and see which move the answer, open every tab, compare four versions and draw conclusions.</span></button></div>`, false, "");
      place();
      root.querySelector(".tour-choice").focus({ preventScroll: true });
    };
    const start = (k) => {
      leave();
      setKey = k; from = null; marks = {}; flips = {}; TOUR_KEEP = {}; for (const x of Object.keys(TOUR_NOTE)) delete TOUR_NOTE[x];
      let part = 0;
      steps = TOUR_SETS[k].steps.map((s) => { if (s.part != null) part = s.part; return Object.assign({}, s, { part }); });
      steps.push({ part, title: "End of the tour", live: k === "full" ? "start" : "", text: k === "full"
        ? `<p>You built a scenario, tested it and compared it with others. The same steps work for your own trucks.</p><p>Press <b>Finish</b> to get back the settings you had before the tour, or keep the scenario you built and continue with it.</p><p><button type="button" class="btn ghost small" data-t="keep">Keep this scenario</button></p>`
        : `<p>Press <b>Finish</b> to return to your own settings. The detailed tour explains every setting and tab, with an example you build yourself.</p><p><button type="button" class="btn ghost small" data-pick="full">Take the detailed tour</button></p>` });
      go(0);
    };
    // the progress bar: one piece per part, which can be selected to go there
    const bar = () => {
      const P = TOUR_SETS[setKey].parts, n = steps.length;
      root.querySelector(".tour-bar").innerHTML = P ? P.map((nm, k) => {
        const a = steps.findIndex((s) => s.part === k), m = steps.filter((s) => s.part === k).length, f = Math.max(0, Math.min(1, (i - a + 1) / m));
        return `<button type="button" data-go="${a}" style="flex-grow:${m}" title="${nm}" aria-label="Go to part ${k + 1}: ${nm}"${cur().part === k ? ' aria-current="step"' : ""}><i style="width:${(100 * f).toFixed(0)}%"></i></button>`;
      }).join("") : `<span><i style="width:${(100 * (i + 1) / n).toFixed(0)}%"></i></span>`;
    };
    // finds what the step highlights, also when its chart is drawn later, and brings it into view
    const seek = () => {
      if (!open() || !steps.length) return;
      const st = cur(), e = st.el ? st.el() : null;
      el = e && e.getClientRects().length ? e : null; // hidden here: the card stands alone
      if (el && !moved) {
        const r = el.getBoundingClientRect(), vh = window.innerHeight, small = window.innerWidth <= 760, tall = r.height > vh * 0.55;
        const lim = small ? vh - root.querySelector(".tour-pop").offsetHeight - 24 : vh;
        if (!seen || r.top < -4 || (!tall && r.bottom > lim + 4) || r.top > lim * 0.75) {
          el.classList.add("tour-target");
          el.scrollIntoView({ block: tall || small ? "start" : "center", behavior: rm.matches || seen ? "auto" : "smooth" });
          seen = true;
        }
      }
      place();
    };
    const go = (k) => {
      timers.forEach(clearTimeout); timers = [];
      leave();
      i = Math.max(0, Math.min(steps.length - 1, k));
      const st = cur();
      moved = false; seen = false; acted = false;
      if (st.enter) st.enter();
      if (st.tab && S.tab !== st.tab) { const tb = $("tabbtn-" + st.tab); if (tb) tb.click(); }
      else if (st.enter || dirty) calculate();
      if (st.open) { const d = st.open(); if (d) d.open = true; }
      if (st.ctl && mBtn && panel && panel.classList.contains("mobile-collapsed") && mBtn.offsetParent) { mBtn.click(); openedPanel = true; }
      const set = TOUR_SETS[setKey];
      clear();
      root.classList.toggle("is-try", !!st.act);
      root.classList.toggle("is-find", !!st.find); root.classList.toggle("is-all", st.find === "all");
      const tabs = [...document.querySelectorAll('.tabs button[role="tab"]')], tn = st.tab ? tabs.findIndex((x) => x.dataset.tab === st.tab) : -1, wh = root.querySelector(".tour-where");
      wh.hidden = tn < 0; wh.textContent = tn < 0 ? "" : `${txt(tabs[tn].closest(".tab-group") && tabs[tn].closest(".tab-group").querySelector(".tab-glabel")) || "Results"} › ${tabs[tn].textContent.trim()}`;
      root.querySelector(".tour-pop").setAttribute("aria-modal", String(!st.act));
      card(`${set.parts ? set.parts[st.part] : set.name} · ${i + 1} of ${steps.length}`, st.title, st.text, i > 0, i === steps.length - 1 ? "Finish" : "Next");
      bar();
      before = null;
      snap = st.test ? JSON.stringify(S) : null;
      base = st.measure ? { id: i, v: st.measure() } : null;
      if (st.poll) poll = setInterval(() => { if (open() && steps[i] === st) { result(); if (!moved) seek(); } }, 700);
      if (st.act && !st.label) { const s = st.from ? tourIf(st.from) : tourSum(); before = s ? { id: i, s } : null; } // a test can compare with another setting than the scenario
      if (setKey === "full" && !from && (st.first || st.part > 0)) from = tourSum();
      if (st.first) from = tourSum();
      result();
      seek();
      for (const ms of [250, 500, 900, 1400, 2000, 3000, 4500, 6500]) timers.push(setTimeout(seek, ms));
      root.querySelector('[data-t="next"]').focus({ preventScroll: true });
    };
    const wire = (on) => {
      const f = on ? "addEventListener" : "removeEventListener";
      window[f]("scroll", sched, { passive: true, capture: true }); window[f]("resize", sched);
      for (const t of ["wheel", "touchmove"]) window[f](t, onMove, { passive: true });
      for (const t of ["pointerdown", "mousedown", "touchstart", "click"]) window[f](t, onPress, { capture: true, passive: false });
      document[f]("keydown", onKey, true);
      document[f]("change", onChange); document[f]("input", onChange); document[f]("click", onClick);
    };
    const end = (keep) => {
      timers.forEach(clearTimeout); timers = []; clearInterval(poll);
      leave();
      root.hidden = true; TOUR_CALC = null;
      wire(false);
      if (openState) openState.forEach(([d, o]) => { d.open = o; });
      openState = null;
      if (saved && !keep) {
        const was = JSON.parse(saved), differs = JSON.stringify(Object.assign(JSON.parse(JSON.stringify(S)), { tab: "", cmpList: 0 })) !== JSON.stringify(Object.assign(JSON.parse(saved), { tab: "", cmpList: 0 }));
        if (differs) BOX_MSG.clear();
        S = was; syncUi();
        const tb = $("tabbtn-" + was.tab); if (tb) tb.click(); else calculate();
        if (differs) toast("Your settings from before the tour are back.", { duration: 4000 });
      } else if (saved) { if (S.cmpList.some((k) => /^tour:/.test(k))) { S.cmpList = ["__current__", S.preset === "S7" ? "S5" : "S7"]; dirty = true; } if (dirty) calculate(); toast("The scenario of the tour is kept.", { duration: 4000 }); }
      saved = null; TOUR_KEEP = {};
      if (openedPanel && mBtn && !panel.classList.contains("mobile-collapsed")) mBtn.click();
      openedPanel = false;
      window.scrollTo({ top: 0, behavior: rm.matches ? "auto" : "smooth" });
      btn.focus({ preventScroll: true });
    };
    btn.addEventListener("click", () => {
      if (!root) build();
      saved = JSON.stringify(S);
      openState = [...document.querySelectorAll("#controlsPanel details, #boundBox")].map((d) => [d, d.open]);
      root.hidden = false;
      TOUR_CALC = result;
      wire(true);
      chooser();
    });
  }
  /* ---------------- share & cite: a record of every setting, for papers and SI ---------------- */
  const SITE_VERSION = "v117";
  let RUN = "";
  const UI_KEYS = ["tab", "groupKey", "costView", "showCarbon", "lcaInd", "lcaBy", "ghgBy", "ghgUnit", "bndKey", "bndWho", "tpView", "cmpMetric", "cmpStyle", "cmpList", "cmpBy", "flowPt", "flowRng", "name", "an", "fleet"];
  const txt = (n) => (n ? n.textContent.replace(/\s+/g, " ").trim() : "");
  function labelOf(c) {
    const pin = c.closest(".price-in");
    if (pin) {
      let g = pin.previousElementSibling;
      while (g && !g.classList.contains("price-group")) g = g.previousElementSibling;
      const nm = txt(pin.querySelector(".name")), gn = txt(g);
      return `${gn && gn !== nm ? gn + ": " : ""}${nm}${/^fem_/.test(c.id) ? `, well-to-tank, ${txt($("femUnit").selectedOptions[0])}` : ""}`;
    }
    if ({ mineOn: 1, mineName: 1, minePt: 1, mineFs: 1, minePw: 1 }[c.id]) return { mineOn: "User-defined truck", mineName: "Your truck: name", minePt: "Your truck: powertrain", mineFs: "Your truck: fuel", minePw: "Your truck: fuel pathway" }[c.id];
    if (/^mineCf_/.test(c.id)) { const w = c.closest(".mine-in"), k = w.querySelector("span").cloneNode(true); k.querySelectorAll("button").forEach((x) => x.remove()); const u = txt(w.querySelector("em")); return `Your truck's fuel: ${txt(k).toLowerCase()}${u ? ", " + u : ""}`; }
    if (c.type === "checkbox") return txt(c.closest("label"));
    const f = c.closest(".field");
    const sp = f && f.querySelector(":scope > span");
    if (sp) { const k = sp.cloneNode(true); k.querySelectorAll("button, output, .ref").forEach((x) => x.remove()); const t = txt(k); if (t) return t; }
    if (/^mine_/.test(c.id)) { const w = c.closest(".mine-in"), k = w.querySelector("span").cloneNode(true); k.querySelectorAll("button").forEach((x) => x.remove()); const u = txt(w.querySelector("em")); return `Your truck: ${txt(k).toLowerCase()}${u ? ", " + u : ""}`; }
    const dv = c.closest(".deliv");
    if (dv) return `${txt(dv.querySelector(".head"))}: ${c.getAttribute("aria-label") || c.id}`;
    return c.getAttribute("aria-label") || c.id;
  }
  function sectionOf(c) {
    const parts = [];
    let d = c.closest("details");
    while (d && $("controlsPanel").contains(d)) {
      const s = d.querySelector(":scope > summary");
      parts.unshift(txt(s.querySelector(".sum-t") || s));
      d = d.parentElement.closest("details");
    }
    if (!parts.length) { const st = c.closest(".step"); const h = st ? txt(st.querySelector("h2")).replace(/^\d+\s*/, "") : "Settings"; parts.push(h === "Select a scenario" ? "Scenario definition" : h); }
    return parts.join(" › ");
  }
  function valueOf(c) {
    if (c.classList.contains("seg")) { const b = c.querySelector("button.on, button[aria-checked='true'], button[aria-pressed='true']"); return b ? txt(b) : ""; }
    if (c.tagName === "SELECT") return c.selectedIndex >= 0 ? txt(c.options[c.selectedIndex]) : "";
    if (c.type === "checkbox") return c.checked ? "yes" : "no";
    if (c.type === "range") { const o = c.closest(".field") && c.closest(".field").querySelector("output"); return o ? txt(o) : c.value; }
    if (c.value === "" && /^study: /.test(c.placeholder || "")) return c.placeholder.replace(/^study: /, "") + " (study)";
    if (c.value === "" && /^cost_/.test(c.id) && c.placeholder) return /not used/.test(c.placeholder) ? "not used" : c.placeholder + " (study)";
    if (c.value === "" && /not used/.test(c.placeholder || "")) return "not used";
    return c.value === "" ? "(blank)" : c.value;
  }
  // every model input as the page shows it now
  function readSettings() {
    const rows = [];
    const skip = new Set(["scName", "autoCalc", "recordFile"]);
    $("controlsPanel").querySelectorAll("select, input, .seg").forEach((c) => {
      if (skip.has(c.id) || c.closest(".calc-bar, .saved-box, [hidden], .seg") && !c.classList.contains("seg")) return;
      if (c.closest("[hidden]") || c.type === "file" || c.type === "hidden") return;
      if (c.tagName === "INPUT" && c.closest(".seg")) return;
      if (/^mine_/.test(c.id) && c.value === "") return; // as the copied truck
      if (/^el_/.test(c.id) && !(Number(c.value) > 0)) return; // power sources not in the mix
      rows.push({ key: c.id || labelOf(c), sec: sectionOf(c), label: labelOf(c), value: valueOf(c) });
    });
    const hp = S.hidePt.map((p) => T.PT_LABEL[p] || p), hw = S.hidePw.slice();
    rows.push({ key: "__hidePt", sec: "Powertrains and pathways shown", label: "Powertrains hidden", value: hp.length ? hp.join(", ") : "none" });
    rows.push({ key: "__hidePw", sec: "Powertrains and pathways shown", label: "Fuel pathways hidden", value: hw.length ? hw.join(", ") : "none" });
    return rows;
  }
  // the same settings at the study defaults for this scenario, to mark what was changed
  function defaultSettings() {
    const keep = JSON.stringify(S);
    const d = JSON.parse(JSON.stringify(DEFAULT));
    for (const k of ["preset", "vehicle", "duty", "year", "op", ...UI_KEYS]) { const v = S[k] === undefined ? DEFAULT[k] : S[k]; if (v !== undefined) d[k] = JSON.parse(JSON.stringify(v)); }
    d.fem.u = femi().u; // study emissions in the unit on screen
    const hash = location.hash;
    try { S = d; syncUi(); return readSettings(); }
    finally { S = JSON.parse(keep); syncUi(); if (location.hash !== hash) history.replaceState(null, "", location.pathname + location.search + hash); }
  }
  function scenarioLine() {
    const sc = DS.meta.scenarios.find((x) => x.id === S.preset) || DS.meta.scenarios.find((x) => sameScen(x, scen())); // a link does not carry the preset
    const [log, cab, role, rest] = S.op.split("|");
    return { id: sc ? sc.id : "Custom", text: `${sc ? "study scenario " + sc.id : "a user-defined scenario"}${S.name ? " (“" + S.name + "”)" : ""} (model year ${S.year}; ${VEHICLES[S.vehicle].label}; ${(DUTY_LABEL[S.duty] || S.duty).toLowerCase()} duty cycle, ${LOG_LABEL[log] || log}; ${(ROLE_LABEL[role] || role).split(" (")[0].toLowerCase()} operation; ${(CAB_LABEL[cab] || cab).toLowerCase()}; ${rest === "Yes" ? "overnight rest" : "no overnight rest"})` };
  }
  // marks each row of readSettings() that differs from the study defaults (def: defaultSettings()); the settings record and js/ux.js use it
  function markChanged(cur, def) {
    const dmap = new Map(def.map((r) => [r.key, r]));
    const plain = (v) => String(v).replace(/\s*\((study default|study)\)/gi, "").trim();
    const caseName = { l: "low", m: "medium", h: "high" }[S.priceCase] || S.priceCase;
    for (const r of cur) {
      const d = dmap.get(r.key);
      r.value = plain(r.value);
      r.def = d ? plain(d.value) : "not applicable";
      r.changed = !d || r.def !== r.value;
      const ld = d ? null : { loadSrc: txt($("loadSrc").options[S.vehicle === "c7box" ? 1 : 0]), loadTare: String(DEFAULT.loads.tare), loadCut: String(DEFAULT.loads.cut), consLoad: "0%" }[r.key] || (/^loadSh\d$/.test(r.key) ? String(DEFAULT.loads.sh[+r.key.slice(6)]) : null);
      if (ld) { r.def = ld; r.changed = r.value !== ld; } // boxes the study's scenario does not show
      const m = /^price_(\d+)$/.exec(r.key);
      if (m) { // prices follow the price case; only typed-in prices count as modifications
        const pd = PRICES[+m[1]];
        r.changed = Object.prototype.hasOwnProperty.call(S.price, pd.k);
        r.def = paperPrice(pd, S.year, S.priceCase).toFixed(pd.d) + (S.priceCase !== "m" ? ` (study value, ${caseName} price case)` : "");
      }
    }
    return cur;
  }
  // the inputs that differ from the study defaults, for the Basic settings note (js/ux.js); the defaults are kept until the scenario changes
  let DEF_ROWS = { k: "", rows: null };
  function changedInputs() {
    if (!DS || !S) return [];
    const k = JSON.stringify([S.preset, S.vehicle, S.duty, S.year, S.op, femi().u]);
    if (DEF_ROWS.k !== k) DEF_ROWS = { k, rows: defaultSettings() };
    return markChanged(readSettings(), DEF_ROWS.rows).filter((r) => r.changed);
  }
  window.TRUCK_EXPLORER = Object.assign(window.TRUCK_EXPLORER || {}, { changedInputs });
  function buildRecord() {
    writeHash();
    RUN = String(DS.meta.source_run).split(" ")[0];
    const now = new Date();
    const cur = markChanged(readSettings(), defaultSettings());
    const sc = scenarioLine();
    const det = (n) => (n ? n.innerHTML.split(/<br\s*\/?>/i).map((h) => txt(Object.assign(document.createElement("div"), { innerHTML: h }))).filter(Boolean).join("; ") : "");
    const kpis = [...document.querySelectorAll("#kpis .kpi")].map((k) => `${txt(k.querySelector(".lab"))}: ${txt(k.querySelector(".val"))}${k.querySelector(".det") ? " (" + det(k.querySelector(".det")) + ")" : ""}`);
    const changes = cur.filter((r) => r.changed && r.sec !== "Select a scenario" || r.changed && ["density", "success", "range", "rho"].includes(r.key));
    const dateLong = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const chTxt = changes.map((r) => `${r.label}, ${r.value} (default: ${r.def})`);
    const methods = `Results were obtained with the Heavy-Duty Truck Decarbonization Explorer (version ${SITE_VERSION}; simulation data ${RUN}; accessed ${dateLong}), the interactive companion to Martinez et al. The analysis used ${sc.text}.` +
      (changes.length ? ` The following inputs were modified from the study defaults: ${chTxt.join("; ")}. All remaining inputs were held at the study defaults.` : " All inputs were held at the study defaults.") +
      ` The configuration is archived at ${location.href}`;
    return {
      tool: "Heavy-Duty Truck Decarbonization Explorer", site_version: SITE_VERSION, data: txt($("versionStamp")) || DS.meta.source_run,
      accessed: now.toISOString(), accessed_text: `${dateLong}, ${now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}`,
      link: location.href, scenario: sc, view: txt($("tabbtn-" + S.tab)), banner: txt($("banner")), changes, settings: cur, results: kpis, methods,
      short: `Heavy-Duty Truck Decarbonization Explorer (version ${SITE_VERSION}; simulation data ${RUN}), ${sc.id === "Custom" ? "user-defined scenario" : "study scenario " + sc.id}${changes.length ? `, ${changes.length} input${changes.length > 1 ? "s" : ""} modified from the study defaults` : ", study defaults"}. Accessed ${dateLong}. ${location.href}`,
      citation: txt($("citation")),
      state: (location.hash.match(/s=([^&]+)/) || [])[1] ? JSON.parse(decodeURIComponent(location.hash.match(/s=([^&]+)/)[1])) : {},
    };
  }
  const groupBy = (rows) => rows.reduce((m, r) => ((m[r.sec] = m[r.sec] || []).push(r), m), {});
  const latex = (s) => String(s).replace(/\\/g, "\\textbackslash{}").replace(/([&%$#_{}])/g, "\\$1").replace(/~/g, "\\textasciitilde{}").replace(/\^/g, "\\textasciicircum{}")
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (c) => `\\textsubscript{${"₀₁₂₃₄₅₆₇₈₉".indexOf(c)}}`).replace(/·/g, "\\textperiodcentered{}").replace(/—/g, "---").replace(/–/g, "--")
    .replace(/×/g, "$\\times$").replace(/≤/g, "$\\leq$").replace(/≥/g, "$\\geq$").replace(/→/g, "$\\rightarrow$").replace(/“|”/g, '"').replace(/’/g, "'").replace(/§/g, "\\S{}").replace(/³/g, "\\textsuperscript{3}").replace(/²/g, "\\textsuperscript{2}");
  const csvq = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  function formatRecord(R, fmt, onlyChanged) {
    const rows = onlyChanged ? R.changes : R.settings;
    if (fmt === "json") return JSON.stringify({ tool: R.tool, site_version: R.site_version, data: R.data, accessed: R.accessed, link: R.link, scenario: R.scenario, results_view: R.view,
      changes_from_study_defaults: R.changes.map(({ sec, label, value, def }) => ({ group: sec, setting: label, value, study_default: def })),
      settings: R.settings.map(({ sec, label, value, def, changed }) => ({ group: sec, setting: label, value, study_default: def, changed })),
      headline_results: R.results, methods_text: R.methods, citation: R.citation, state: R.state }, null, 2);
    if (fmt === "csv") {
      const meta = [["Record", "Tool", R.tool], ["Record", "Version", `${R.site_version}; ${R.data}`], ["Record", "Accessed", R.accessed_text], ["Record", "Link", R.link], ["Record", "Scenario", R.scenario.text]];
      return ["group,setting,value,study_default,changed", ...meta.map((m) => [...m, "", ""].map(csvq).join(",")),
        ...rows.map((r) => [r.sec, r.label, r.value, r.def, r.changed ? "yes" : "no"].map(csvq).join(",")),
        ...R.results.map((k, n) => ["Headline results", `Result ${n + 1}`, k, "", ""].map(csvq).join(","))].join("\n");
    }
    if (fmt === "md") {
      const md = (s) => String(s).replace(/\|/g, "\\|");
      return [`### Heavy-Duty Truck Decarbonization Explorer: settings record`, "",
        `- **Scenario:** ${R.scenario.text}`, `- **Version:** ${R.site_version}; simulation data ${RUN}`, `- **Accessed:** ${R.accessed_text}`, `- **Configuration:** <${R.link}>`, "",
        `| Group | Setting | Value | Study default |`, `|---|---|---|---|`,
        ...(rows.length ? rows.map((r) => `| ${md(r.sec)} | ${md(r.label)} | ${r.changed ? "**" + md(r.value) + "**" : md(r.value)} | ${md(r.def)} |`) : ["| – | No inputs modified from the study defaults | – | – |"]),
        "", onlyChanged ? "" : "Values in bold are modified from the study defaults.", "", `**Headline results:**`, ...R.results.map((k) => `- ${md(k)}`), "", `**Methods statement:** ${R.methods}`, "", `**Reference:** ${R.citation}`].join("\n");
    }
    if (fmt === "tex") {
      const out = [`% Settings record, Heavy-Duty Truck Decarbonization Explorer (version ${R.site_version}; simulation data ${RUN})`, `% Accessed ${R.accessed_text}`,
        `% Configuration: ${R.link}`, `% Needs \\usepackage{booktabs}`,
        `\\begin{table}[htbp]`, `\\centering`, `\\small`,
        `\\caption{Settings used in the Heavy-Duty Truck Decarbonization Explorer (version ${latex(R.site_version)}; simulation data ${latex(RUN)}; accessed ${latex(R.accessed_text.split(",")[0])}) for ${latex(R.scenario.text)}. ${onlyChanged ? "Only inputs modified from the study defaults are listed; all remaining inputs were held at the study defaults." : "Inputs modified from the study defaults are marked with an asterisk."}}`,
        `\\label{tab:explorer-settings}`];
      if (onlyChanged) {
        out.push(`\\begin{tabular}{p{0.22\\linewidth}p{0.3\\linewidth}p{0.2\\linewidth}p{0.2\\linewidth}}`, `\\toprule`, `Group & Setting & Value & Study default \\\\`, `\\midrule`,
          ...(rows.length ? rows.map((r) => `${latex(r.sec)} & ${latex(r.label)} & ${latex(r.value)} & ${latex(r.def)} \\\\`) : [`\\multicolumn{4}{l}{No inputs were modified from the study defaults.} \\\\`]));
      } else {
        out.push(`\\begin{tabular}{p{0.26\\linewidth}p{0.38\\linewidth}p{0.28\\linewidth}}`, `\\toprule`, `Group & Setting & Value \\\\`, `\\midrule`);
        const g = groupBy(rows);
        Object.keys(g).forEach((sec, n) => { if (n) out.push(`\\addlinespace`); g[sec].forEach((r, j) => out.push(`${j ? "" : latex(sec)} & ${latex(r.label)} & ${latex(r.value)}${r.changed ? "$^{*}$" : ""} \\\\`)); });
      }
      out.push(`\\bottomrule`, `\\end{tabular}`, `\\end{table}`);
      return out.join("\n");
    }
    // plain text
    const g = groupBy(rows);
    return [`HEAVY-DUTY TRUCK DECARBONIZATION EXPLORER: SETTINGS RECORD`, ``, `Scenario:      ${R.scenario.text}`, `Version:       ${R.site_version}; simulation data ${RUN}`, `Accessed:      ${R.accessed_text}`, `Configuration: ${R.link}`, "",
      onlyChanged ? `Inputs modified from the study defaults (${R.changes.length}):` : `Complete input specification (* denotes a modification from the study default):`,
      ...(rows.length ? Object.keys(g).flatMap((sec) => [`  ${sec}`, ...g[sec].map((r) => `    ${onlyChanged || !r.changed ? "" : "* "}${r.label}: ${r.value}${r.changed ? ` [default: ${r.def}]` : ""}`)]) : ["  None. All inputs are at the study defaults."]),
      "", `Headline results (${R.view} view):`, ...R.results.map((k) => `  ${k}`), "", `Methods statement:`, `  ${R.methods}`, "", `Reference:`, `  ${R.citation}`].join("\n");
  }
  function fillPrintRecord(R) {
    const pr = $("printRecord");
    if (!pr) return;
    const rows = (list, withDef) => list.map((r) => `<tr><td>${esc(r.sec)}</td><td>${esc(r.label)}</td><td>${r.changed ? "<b>" + esc(r.value) + "</b>" : esc(r.value)}</td>${withDef ? `<td>${esc(r.def)}</td>` : ""}</tr>`).join("");
    pr.innerHTML = `<h2>Settings record: Heavy-Duty Truck Decarbonization Explorer</h2><p><b>Scenario:</b> ${esc(R.scenario.text)}<br><b>Version:</b> ${esc(R.site_version)}; simulation data ${esc(RUN)}<br><b>Accessed:</b> ${esc(R.accessed_text)}<br><b>Configuration:</b> <span class="pr-link">${esc(R.link)}</span></p>` +
      `<h3>Inputs modified from the study defaults (${R.changes.length})</h3>` + (R.changes.length ? `<table><thead><tr><th>Group</th><th>Setting</th><th>Value</th><th>Study default</th></tr></thead><tbody>${rows(R.changes, true)}</tbody></table>` : "<p>None. All inputs are at the study defaults.</p>") +
      `<h3>Methods statement</h3><p>${esc(R.methods)}</p><h3>Complete input specification</h3><table class="pr-all"><thead><tr><th>Group</th><th>Setting</th><th>Value</th></tr></thead><tbody>${rows(R.settings, false)}</tbody></table>` +
      `<p class="pr-cite"><b>Reference:</b> ${esc(R.citation)}</p>`;
  }
  function initRecord() {
    const dlg = $("recordDlg");
    if (!dlg) return;
    let R = null, fmt = "txt";
    const EXT = { txt: ["txt", "text/plain"], md: ["md", "text/markdown"], tex: ["tex", "application/x-tex"], csv: ["csv", "text/csv"], json: ["json", "application/json"] };
    const clip = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch (e) { toast("Copy did not work in this browser: select the text and copy it."); } };
    const render = () => {
      const only = $("recOnly").checked;
      $("recOut").textContent = formatRecord(R, fmt, only && fmt !== "json");
      $("recOnly").disabled = fmt === "json";
      $("recFmt").querySelectorAll("button").forEach((b) => { const on = b.dataset.v === fmt; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
    };
    const open = () => {
      R = buildRecord();
      $("recLink").value = R.link;
      $("recArticle").innerHTML = $("citation").innerHTML;
      $("recShort").textContent = R.short;
      $("recMethods").textContent = R.methods;
      $("recCount").textContent = R.changes.length ? `${R.changes.length} input${R.changes.length > 1 ? "s" : ""} modified from the study defaults` : "All inputs at the study defaults";
      render();
      if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    };
    document.querySelectorAll("[data-record]").forEach((b) => b.addEventListener("click", open));
    $("recClose").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    $("recFmt").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) { fmt = b.dataset.v; render(); } });
    $("recOnly").addEventListener("change", render);
    $("recCopyLink").addEventListener("click", () => clip(R.link, "Configuration link copied."));
    $("recCopyShort").addEventListener("click", () => clip(R.short, "Short citation copied."));
    $("recCopyMethods").addEventListener("click", () => clip(R.methods, "Methods statement copied."));
    $("recCopy").addEventListener("click", () => clip($("recOut").textContent, "Settings record copied."));
    $("recDownload").addEventListener("click", () => {
      const [ext, mime] = EXT[fmt];
      const stamp = new Date().toISOString().slice(0, 10);
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([$("recOut").textContent], { type: mime + ";charset=utf-8" })), download: `truck-explorer_${R.scenario.id}_${stamp}_settings.${ext}` });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    $("recPrint").addEventListener("click", () => { fillPrintRecord(R); dlg.close(); setTimeout(() => window.print(), 50); });
    window.addEventListener("beforeprint", () => { try { if (!dlg.open && !document.body.classList.contains("rp-open")) fillPrintRecord(buildRecord()); } catch (e) { console.warn(e); } });
    $("recordFile").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        const st = j.state || (j.link && (j.link.match(/s=([^&]+)/) || [])[1] ? JSON.parse(decodeURIComponent(j.link.match(/s=([^&]+)/)[1])) : null);
        if (!st || typeof st !== "object") throw new Error("no settings in this file");
        if (!Object.keys(cleanState(st).st).length && Object.keys(st).length) throw new Error("no readable settings in this file");
        S = JSON.parse(JSON.stringify(DEFAULT));
        history.replaceState(null, "", location.pathname + location.search + "#s=" + encodeURIComponent(JSON.stringify(st)));
        const bad = readHash();
        openLink(0);
        dlg.close();
        toast(`Settings loaded from ${f.name}.${bad ? " " + badText(bad) : ""}`, bad ? { duration: 7000 } : null);
      } catch (err) { toast("Could not read that file: choose a .json record saved from this explorer."); }
    });
  }
  /* ---------------- printable report: the charts and tables of the current settings, laid out for the browser's print window ---------------- */
  const RP_SECTIONS = [["cost", "Cost by component", 1], ["ghg", "Emissions by life-cycle stage", 1], ["vehicle", "Vehicle design, payload and annual ton-miles", 1], ["carbon", "Carbon price and GHG abatement cost", 1],
    ["sens", "Break-even, sensitivity and uncertainty analysis"], ["fleet", "Fleet investment analysis"], ["compare", "Scenario comparison and decision map"], ["lca", "Energy, water and air pollutants"]];
  const RP_NOTICE = "Draft: not for distribution"; // while the article is unpublished
  const RP_W = 900; // drawing width of the charts, scaled to the page
  let RP_RUN = 0;
  // run one drawing function with some view settings changed
  function withView(o, fn) {
    const old = {};
    for (const k in o) { old[k] = S[k]; S[k] = o[k]; }
    try { return fn(); } finally { Object.assign(S, old); }
  }
  const rpRel = (v, ref) => { // "12% below"
    const q = 100 * (v - ref) / Math.abs(ref);
    return !Number.isFinite(q) ? "" : Math.abs(q) < 0.05 ? "equal to" : `${fmt(Math.abs(q), Math.abs(q) < 10 ? 1 : 0)}% ${q < 0 ? "below" : "above"}`;
  };
  const rpPct = (v, ref) => (Number.isFinite(v) && Number.isFinite(ref) && Math.abs(ref) > 1e-12 ? sgn(100 * (v - ref) / Math.abs(ref), 1) + "%" : "–");
  const rpTable = (head, body, cls) => `<table class="rp-table ${cls || ""}"><thead><tr>${head.map((h, i) => `<th${i ? ' class="n"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const rpPairs = (rows) => `<table class="rp-table rp-pairs"><tbody>${rows.filter(Boolean).map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}</tbody></table>`;
  // a table or text of the page, without its tooltips and buttons
  function rpCopy(id, cls) {
    const src = $(id);
    if (!src || !src.innerHTML.trim()) return "";
    const n = src.cloneNode(true);
    n.querySelectorAll("button").forEach((x) => x.remove());
    for (const x of [n, ...n.querySelectorAll("*")]) for (const a of [...x.attributes]) if (a.name === "id" || a.name === "tabindex" || a.name === "role" || a.name.startsWith("data-") || a.name.startsWith("aria-")) x.removeAttribute(a.name);
    return n.tagName === "TABLE" ? `<table class="rp-table ${cls || ""}">${n.innerHTML}</table>` : `<p class="${cls || "rp-cap"}">${n.innerHTML}</p>`;
  }
  // a collected chart as vector graphics; its text stays text
  async function rpChart(c, id, alt, h) {
    if (!c) return "";
    if (c.msg) return `<p class="rp-none">${c.msg}</p>`;
    if (!c.data.length) return "";
    const height = Math.min(1060, Math.round(h || c.layout.height || c.h || 430)), layout = Object.assign({}, c.layout, { width: RP_W, height, autosize: false });
    const GREY = ["#f4f4f2", "#dcdcd8", "#bdbdb7", "#98988f"]; // hatched parts of the emission bars, as plain fills
    let hatched = 0;
    const data = c.data.map((t) => {
      if (!t.marker || !t.marker.pattern) return t;
      const m = Object.assign({}, t.marker, id === "ghgChart" ? (/credit/.test(t.name) ? {} : { color: GREY[hatched++ % 4], line: { color: "#6b6b6b", width: 0.6 } }) : { opacity: 0.55 });
      delete m.pattern;
      return Object.assign({}, t, { marker: m });
    });
    const url = await Plotly.toImage({ data, layout, config: { responsive: false } }, { format: "svg", width: RP_W, height });
    const svg = new DOMParser().parseFromString(decodeURIComponent(url.slice(url.indexOf(",") + 1)), "image/svg+xml").documentElement;
    if (svg.nodeName.toLowerCase() !== "svg") throw new Error(`the chart “${alt}” could not be drawn`);
    svg.querySelectorAll("script, foreignObject").forEach((x) => x.remove());
    for (const x of [svg, ...svg.querySelectorAll("*")]) for (const a of [...x.attributes]) if (/^on/i.test(a.name)) x.removeAttribute(a.name);
    svg.removeAttribute("width"); svg.removeAttribute("height");
    svg.setAttribute("viewBox", `0 0 ${RP_W} ${height}`); svg.setAttribute("class", "rp-svg"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", alt);
    return `<figure class="rp-fig">${new XMLSerializer().serializeToString(svg)}</figure>`;
  }
  function rpSummary(rows, p, R) {
    const M = activeMetric(), cfgs = T.configs(DS, rows, p), w0 = T.winner(cfgs, 0), wt = T.winner(cfgs, S.tau), g = cfgs.reduce((a, c) => (c.ghg < a.ghg ? c : a)), be = T.breakeven(w0.c, g);
    const dr = T.configs(DS, selRows(DS, scen(), { density: S.vehicle === "c8tank" ? "weight" : S.density, success: S.success, pts: ["DICET"], pathways: ["Diesel (AEO)"], range: S.range }), p);
    const d0 = dr.length ? T.winner(dr, 0) : null, dt = dr.length ? T.winner(dr, S.tau) : null, gt = { c: g, v: T.gctco(g, S.tau) };
    const key = (c) => c.pt + "|" + c.pw, lab = (c) => esc(ptLab(c.pt, c.pw)), priced = S.tau > 0, scope = (S.ghgScope === "vc" ? "vehicle-cycle" : SCOPE_NAME[S.ghgScope].toLowerCase());
    const still = priced && wt.c === w0.c;
    const cols = [[still ? `Least cost, at $0 and $${S.tau}/t CO₂e` : "Least cost, no carbon price", w0.c], priced && !still ? [`Least cost at $${S.tau}/t CO₂e`, wt.c] : null, ["Lowest emissions", g], d0 ? ["Diesel reference", d0.c] : null].filter(Boolean);
    const cost = (c) => `${fmt(c.ta, M.dCost)}`, vs = (v, r) => (r == null ? "–" : rpPct(v, r));
    const line = (l, f) => [l, ...cols.map(([, c]) => f(c))];
    const body = [line("Powertrain and fuel pathway", (c) => `<b>${lab(c)}</b>`), line("Design range", (c) => `${c.range} mi`), line(`${M.costShort}, ${M.cost}`, cost), line("Difference from diesel", (c) => vs(c.ta, d0 && d0.c.ta)),
      priced ? line(`GC-TCO at $${S.tau}/t, ${M.cost}`, (c) => fmt(T.gctco(c, S.tau), M.dCost)) : null, priced ? line("Difference from diesel", (c) => vs(T.gctco(c, S.tau), dt && dt.v)) : null,
      line(`${SCOPE_NAME[S.ghgScope]} emissions, ${M.ghg}`, (c) => fmt(c.ghg, M.dGhg)), line("Difference from diesel", (c) => vs(c.ghg, d0 && d0.c.ghg))].filter(Boolean);
    const beTxt = be === null ? "none: the lowest-emission option does not reduce the priced emissions" : be === 0 ? "none required: the lowest-emission option is also the least-cost option" : `${be > 1000 ? "above $1,000" : "$" + fmt(be, 0)} per t CO₂e`;
    const others = cfgs.filter((c) => c.pt !== w0.c.pt), n2 = others.length ? T.winner(others, 0) : null, F = [];
    F.push(`Without a carbon price, ${lab(w0.c)} with a ${w0.c.range}-mile design range is the least-cost option at ${fmt(w0.v, M.dCost)} ${M.cost}` +
      (d0 && key(w0.c) !== key(d0.c) ? `, ${rpRel(w0.v, d0.v)} diesel (${fmt(d0.v, M.dCost)} ${M.cost})` : "") + (n2 ? `; the next powertrain, ${lab(n2.c)}, costs ${fmt(100 * (n2.v / w0.v - 1), 1)}% more` : "") + ".");
    if (priced) F.push(key(wt.c) === key(w0.c) ? `At a carbon price of $${S.tau}/t CO₂e, ${lab(w0.c)} remains the least-cost option.` : `At a carbon price of $${S.tau}/t CO₂e, ${lab(wt.c)} becomes the least-cost option at ${fmt(wt.v, M.dCost)} ${M.cost} (GC-TCO).`);
    F.push(`${lab(g)} has the lowest ${scope} emissions at ${fmt(g.ghg, M.dGhg)} ${M.ghg}` + (d0 && key(g) !== key(d0.c) ? `, ${rpRel(g.ghg, d0.c.ghg)} diesel` : "") +
      (key(g) === key(w0.c) ? ", and is also the least-cost option." : be === null ? `, at a cost ${fmt(100 * (g.ta / w0.v - 1), 1)}% above the least-cost option; no carbon price closes this gap.` :
        `, at a cost ${fmt(100 * (g.ta / w0.v - 1), 1)}% above the least-cost option; the two reach cost parity at a carbon price ${be > 1000 ? "above $1,000" : "of $" + fmt(be, 0)}/t CO₂e.`));
    const [log, cab, role, rest] = S.op.split("|"), mi = rows[0] && rows[0].route_mi, av = avText(), hit = DS.meta.scenarios.find((x) => sameScen(x, scen()));
    const basis = !hit ? "User-defined truck and operation" : scGroup(hit) === "y25" ? `${hit.id} (model year 2025; SI Appendix F)` : `Study scenario ${hit.id}`;
    const n = R.changes.length;
    return `<div class="rp-find">${F.map((x) => `<p>${x}</p>`).join("")}</div>
      <h3>Scenario</h3>` + rpPairs([["Scenario", (S.name ? `${esc(S.name)} (${basis.toLowerCase()})` : basis)], ["Vehicle", esc(VEHICLES[S.vehicle].label) + (mineOn() ? `; includes a user-defined truck (${esc((S.mine && S.mine.name) || "unnamed")})` : "")],
      ["Route", `${DUTY_LABEL[S.duty] || S.duty}, ${LOG_LABEL[log] || log}${mi ? `; simulated route of ${fmt(mi, 0)} miles` : ""}`], ["Model year", String(S.year)],
      ["Operation", `${role === "Driver" ? "With a driver" : ROLE_LABEL[role] || role}${av ? `; ${esc(av)}` : ""}`], ["Cab", `${CAB_LABEL[cab] || cab}; ${rest === "Yes" ? "overnight rest" : "no overnight rest"}`], ["Freight", densText()[0].toUpperCase() + densText().slice(1)],
      ["Technology outlook", outlText()[0].toUpperCase() + outlText().slice(1)], ["Assumptions", n ? `<b>${n} input${n > 1 ? "s" : ""} changed from the study values</b> (listed on the next page)` : "Study default assumptions"]]) +
      ($("staNote") && !$("staNote").hidden ? rpCopy("staNoteText", "rp-cap") : "") +
      `<h3>Results</h3>` + rpTable(["", ...cols.map(([h]) => h)], body, "rp-sum") + rpPairs([["Break-even carbon price", `${beTxt}${be ? ` (${lab(g)} against ${lab(w0.c)})` : ""}`]]) +
      `<h3>Record</h3>` + rpPairs([["Report date", esc(R.accessed_text)], ["Website version", `${SITE_VERSION}; simulation data ${esc(RUN)}`], ["Link to these settings", `<a class="rp-link" href="${esc(R.link)}">Open these settings in the explorer</a> (full address on the last page)`]]);
  }
  function rpAssumptions(R) {
    const g = groupBy(R.changes), dash = (v) => (v === "" || v === "(blank)" ? "not set" : esc(v));
    if (!R.changes.length) return `<p><b>Study default assumptions.</b> Every input is at the value used in the study.</p>`;
    return `<p>${R.changes.length} input${R.changes.length > 1 ? "s differ" : " differs"} from the study values. Every other input is at the study value.${elecChanged() || femCount() ? " The changed electricity mix or fuel emission factors affect emissions only; energy prices do not follow them." : ""}</p><table class="rp-table rp-assume"><thead><tr><th>Input</th><th>Value in this report</th><th>Study value</th></tr></thead><tbody>` +
      Object.keys(g).map((s) => `<tr class="grp"><td colspan="3">${esc(s)}</td></tr>` + g[s].map((r) => `<tr><td>${esc(r.label)}</td><td><b>${dash(r.value)}</b></td><td>${dash(r.def)}</td></tr>`).join("")).join("") + "</tbody></table>";
  }
  function rpMethod(R, picks) {
    const M = activeMetric(), scopeTxt = { c2g: "Cradle-to-grave: fuel production, delivery and conditioning; vehicle operation; and the vehicle cycle (materials, manufacturing, assembly, component replacements and end of life).",
      wtw: "Well-to-wheel: fuel production, delivery and conditioning, and vehicle operation. The vehicle cycle is excluded.", wtt: "Well-to-tank: fuel production, delivery and conditioning. Vehicle operation and the vehicle cycle are excluded.",
      ttw: "Tank-to-wheel: vehicle operation only.", vc: "Vehicle cycle: materials, manufacturing, assembly, component replacements and end of life. The fuel cycle is excluded." }[S.ghgScope];
    const hit = DS.meta.scenarios.find((x) => sameScen(x, scen())), n = R.changes.length, disc = +(S.econ.disc != null ? S.econ.disc : 100 * DS.meta.discount_rate).toFixed(2), driverless = S.op.split("|")[2] === "Driverless";
    const own = n > 0 || !hit;
    const lim = ["Vehicle energy use, mass and payload come from vehicle simulations run for the study. Changed inputs update operations, costs and emissions; trucks are not sized or simulated again.",
      "Results are medians over the simulated trucks in the selection. Each powertrain is at its least-cost design range unless a fixed range is selected.",
      "Energy prices, technology costs and emission factors for future years are projections.",
      "HVO, e-diesel and bio-methanol with CO₂ capture are explorer additions that are not in the article.",
      mineOn() ? "The user-defined truck is based on a study truck with the values entered; no new vehicle simulation was run." : "",
      staOn() ? "Maximum station spacing excludes infeasible design ranges; detours and additional stops are not modeled." : "",
      driverless && isHub() ? "Hub-to-hub service: hub distance, local speed and hub fee are assumptions." : "",
      driverless && S.av && S.av.plat > 0 ? "Platooning: time to form platoons is not included. Platoon savings beyond the published track tests are estimates: with four or five trucks, each added truck saves what the middle truck of three saves, and a platoon of cab-less trucks has the drag reduction measured for trucks with a cab. Every truck, with or without a cab, is simulated." : "",
      picks.includes("sens") ? "Several parameter ranges in the sensitivity and uncertainty analysis are study assumptions without an outside source (marked in that section)." : "",
      picks.includes("lca") ? "Air pollutants: as in the article's Supplementary Information, the tailpipe exhaust of natural gas, methanol and ammonia engines is that of the diesel engine per unit of fuel." : ""].filter(Boolean);
    const methods = `Results were obtained with the Heavy-Duty Truck Decarbonization Explorer (version ${SITE_VERSION}; simulation data ${RUN}; accessed ${R.accessed_text.split(",")[0]}), the interactive companion to Martinez et al. The analysis used ${R.scenario.text}. ` +
      (n ? `${n} input${n > 1 ? "s were" : " was"} modified from the study defaults, as listed under Assumptions; all remaining inputs were held at the study defaults.` : "All inputs were held at the study defaults.");
    const refs = [...document.querySelectorAll("#tab-about ol.refs > li")].map((li) => `<li>${esc(txt(li))}</li>`).join("");
    return (own ? `<p class="rp-warn"><b>These results are not the published study's.</b> ${[n ? "Inputs were changed from the study values" : "", !hit ? "the truck and operation are not a study scenario" : ""].filter(Boolean).join(", and ").replace(/^t/, "T")}.</p>` : "") +
      `<h3>System boundary and functional unit</h3>` + rpPairs([["System boundary", scopeTxt + (noVc(S.ghgScope) ? "" : S.vcRecycle === "eol" ? " End-of-life metal recycling credit included (GREET2)." : " Recycling by the cut-off method (no end-of-life credit).") + " Greenhouse gases: CO₂, CH₄ and N₂O with IPCC AR6 100-year global warming potentials."],
        ["Functional unit", S.tcoMode === "mile" ? "One vehicle mile." : "One ton-mile of freight delivered (short tons)."], ["Cost", `${esc(M.costAxis)}, in ${dollarYear()} U.S. dollars, over ${ownYears()} years of ownership at a ${disc}% discount rate.`], ["Carbon price", `Applied to ${CB_LONG[S.carbonBasis] || CB_LONG.c2g}.`]]) +
      `<h3>Limitations</h3><ul>${lim.map((x) => `<li>${x}</li>`).join("")}</ul><h3>Methods statement</h3><p>${esc(methods)}</p><h3>Citation</h3><p>${esc(R.citation)}</p><h3>Data sources</h3><ol class="rp-refs">${refs}</ol><h3>Address of these settings</h3><p class="rp-url">${esc(R.link)}</p>`;
  }
  // collects every chart and table at the current settings; say(text) reports progress, live() is false once canceled
  async function buildReport(title, picks, say, live) {
    const p = params(), rows = rowsNow(), M = activeMetric(), has = (k) => picks.includes(k), tick = async (t) => { say(t); await new Promise((ok) => setTimeout(ok, 30)); if (!live()) throw new Error("canceled"); };
    if (!rows.length) throw new Error("no simulated trucks match this selection");
    await tick("Preparing the summary…");
    drawStaNote(p); drawKpis(rows, p);
    const R = buildRecord(), lcaRows = S.density === "weight" && S.vehicle !== "c8tank" ? rowsNow({ density: "full" }) : rows, out = [], C = {};
    out.push(["Summary", rpSummary(rows, p, R)], ["Assumptions", rpAssumptions(R)]);
    // draw into C instead of the page
    const grab = async (fn) => { CAP = {}; try { await fn(); } finally { const got = CAP; CAP = null; for (const k in got) { const e = $(k); C[k] = Object.assign({ h: e ? parseFloat(e.style.height) : 0 }, got[k]); } } };
    const bars = (c, horiz) => (c.data || []).filter((t) => t.type === "bar").map((t) => [t.name, horiz ? t.x : t.y]);
    if (has("cost")) {
      await tick("Cost by component…");
      await grab(() => withView({ costView: "detail" }, () => drawCost(rows, p)));
      const B = LAST.cost || [], ref = B.find((b) => b.pt === "DICET" && (!b.pw || b.pw === "Diesel (AEO)")), cs = bars(C.costChart);
      out.push(["Cost by component", `<p class="rp-cap">${esc($("costTitle").textContent)}. ${esc($("costSub").textContent.replace("with your changes", "with user-defined values"))} Error bars: low to high energy prices.${S.groupKey === "pt" ? ` Each powertrain ${pwPoolText()}${S.pwMode === "median" ? ", so it can differ from a single pathway in the summary" : ""}.` : ""}</p>` + await rpChart(C.costChart, "costChart", "Cost by component", B.length > 14 ? 600 : 470) +
        (B.length ? `<h3>Cost by component, ${M.cost}</h3>` + rpTable(["Powertrain", "Range, mi", ...cs.map(([l]) => esc(l)), "Total", "vs. diesel"], B.map((b, i) => [esc(ptLab(b.pt, S.groupKey === "pt" ? (pwNamed() ? b.pwSel : "") || "" : b.pw)), b.range, ...cs.map(([, y]) => (Math.abs(y[i] || 0) < 1e-12 ? "–" : fmt(y[i], M.dCost))), `<b>${fmt(b.total, M.dCost)}</b>`, !ref || b === ref ? "–" : rpPct(b.total, ref.total)]), "rp-wide") : "")]);
    }
    if (has("ghg")) {
      await tick("Emissions by life-cycle stage…");
      await grab(() => withView({ ghgBy: "stage" }, () => drawGhg(lcaRows, p)));
      const B = LAST.ghg || [], ref = B.find((b) => b.pt === "DICET" && (!b.pw || b.pw === "Diesel (AEO)")), cs = bars(C.ghgChart, true);
      out.push(["Emissions by life-cycle stage", `<p class="rp-cap">${esc($("ghgTitle").textContent)}. ${esc($("ghgSub").textContent)} ${lcaRows !== rows ? "Emissions are at full payload and averaged over design ranges, so they can differ slightly from the summary." : "Emissions are medians over design ranges, so they can differ slightly from the summary."}</p>` + await rpChart(C.ghgChart, "ghgChart", "Emissions by life-cycle stage") +
        (C.ghgChart && C.ghgChart.data ? `<h3>Emissions by life-cycle stage, ${M.ghg}</h3>` + rpTable(["Powertrain, pathway", ...cs.map(([l]) => esc(l)), "Total", "vs. diesel"], B.map((b, i) => [esc(ptLab(b.pt, b.pw)), ...cs.map(([, y]) => (Math.abs(y[i] || 0) < 1e-12 ? "–" : fmt(y[i], M.dGhg))), `<b>${fmt(b.total, M.dGhg)}</b>`, !ref || b === ref ? "–" : rpPct(b.total, ref.total)]), "rp-wide") : "")]);
    }
    if (has("vehicle")) {
      await tick("Vehicle design…");
      await grab(() => { drawVehicle(rows, p); drawThroughput(rows, p); });
      const D = LAST.throughput || [];
      out.push(["Vehicle design, payload and annual ton-miles", rpCopy("vehSub", "rp-cap").replace(/ \(as in the .*? tab\)/, "") + `<h3>Purchase price by component</h3>` + await rpChart(C.msrpChart, "msrpChart", "Purchase price by component", 400) + `<h3>Vehicle design</h3>` + rpCopy("sizeTable", "rp-tight") +
        (D.length ? `<div class="rp-keep"><h3>Payload and annual ton-miles</h3>` + rpTable(["Powertrain", "Range, mi", "Payload, short tons", "Legal payload limit, short tons", "Annual miles", "Annual ton-miles", "vs. diesel", "Trucks per diesel truck"],
          D.map((d) => [esc(d.label), d.range, fmt(d.payload_t, 1), fmt(d.limit_t, 1), fmt(1e3 * d.vmt_k_yr, 0), fmt(1e6 * d.tm_m_yr, 0), d.pt === "DICET" ? "–" : `${sgn(d.pct_vs_diesel, 1)}%`, d.fleet_mult ? fmt(d.fleet_mult, 2) : "–"]), "rp-tight") + "</div>" : "") +
        (C.loadChart ? `<h3>Freight loads over the year</h3>` + rpCopy("loadCap") + await rpChart(C.loadChart, "loadChart", "Freight loads over the year", 340) + rpCopy("loadTable", "rp-tight") : "")]);
    }
    if (has("carbon")) {
      await tick("Carbon price and abatement cost…");
      await grab(() => { drawCarbon(rows, p); drawAbatement(rows, p); });
      out.push(["Carbon price and GHG abatement cost", `<h3>Carbon-adjusted TA-TCO against the carbon price</h3>` + await rpChart(C.carbonChart, "carbonChart", "Carbon-adjusted TA-TCO against the carbon price", Math.max(470, 100 + 19 * ((C.carbonChart && C.carbonChart.data) || []).length)) + rpCopy("breakevenTable", "rp-tight") +
        `<div class="rp-keep"><h3>GHG abatement cost relative to diesel</h3>` + rpCopy("abCap") + await rpChart(C.abChart, "abChart", "GHG abatement cost relative to diesel", Math.min(900, (C.abChart && C.abChart.h) || 430)) + "</div>" + rpCopy("abTable", "rp-tight")]);
    }
    if (has("sens")) {
      await tick("Sensitivity analysis…");
      if (MC && !MC.done) { MC_RUN++; MC = null; }
      if (!(MC && MC.key === mcKey())) {
        const poll = setInterval(() => { if (MC && !MC.done) say(`Uncertainty analysis: ${txt($("mcStat")) || "starting"}`); }, 300);
        CAP = {};
        try { await runMc(); } finally { CAP = null; clearInterval(poll); }
        if (!live()) throw new Error("canceled");
      }
      await tick("Sensitivity analysis…");
      await grab(() => drawSens(rows, p));
      if (!live()) throw new Error("canceled");
      out.push(["Break-even, sensitivity and uncertainty analysis", rpCopy("anSum", "rp-lead") + `<h3>Break-even values</h3>` + rpCopy("beCap") + rpCopy("beTable") + rpCopy("beNone") + `<h3>One-at-a-time sensitivity</h3>` + rpCopy("toCap") + await rpChart(C.toChart, "toChart", "One-at-a-time sensitivity") +
        `<h3>Maximum station spacing</h3>` + rpCopy("spCap") + await rpChart(C.spChart, "spChart", "Cost against maximum station spacing") +
        (C.mcProb ? `<h3>Uncertainty analysis (Monte Carlo)</h3>` + rpCopy("mcCap") + await rpChart(C.mcProb, "mcProb", "Probability of least cost") + await rpChart(C.mcBox, "mcBox", "Distribution of cost") + `<h3>Parameter ranges</h3>` + mcRangesReport() : "")]);
    }
    if (has("fleet")) {
      await tick("Fleet investment analysis…");
      await grab(() => drawFleet(rows, p));
      const cards = [...$("flKpis").querySelectorAll(".kpi")].map((k) => [esc(txt(k.querySelector(".lab"))), `<b>${esc(txt(k.querySelector(".val")))}</b>${txt(k.querySelector(".det")) ? `: ${esc(txt(k.querySelector(".det")))}` : ""}`]);
      out.push(["Fleet investment analysis", rpCopy("flCap").replace("the cards show whole trucks", "the first table shows whole trucks") + rpPairs(cards) + `<h3>Cumulative cost over the ownership period</h3>` + await rpChart(C.flChart, "flChart", "Cumulative cost over the ownership period", 500) + rpCopy("flTable")]);
    }
    if (has("compare")) {
      await tick("Scenario comparison and decision map…");
      await grab(() => { drawCompare(); drawMap(p); });
      const names = S.cmpList.map((k) => stateForKey(k)).filter(Boolean).map((x, i) => `${i + 1}. ${esc(x.label)}`).join("; ");
      out.push(["Scenario comparison and decision map", `<h3>Scenario comparison</h3><p class="rp-cap">Scenarios: ${names}. Differences are relative to scenario 1.${cmpNote()}</p>` + await rpChart(C.cmpChart, "cmpChart", "Scenario comparison", 450) + rpCopy("cmpTable") +
        `<h3>Least-cost powertrain by scenario and carbon price</h3>` + `<p class="rp-cap">Every row uses the prices, wages, freight density, technology outlook and other settings of this report; tankers always fill by weight. Only the truck and its operation differ between rows. Rows below the line are the user's own scenarios.</p><p class="rp-legend">${[...$("mapLegend").querySelectorAll("span")].map((x) => `<span><i style="background:${x.querySelector("i").style.background}"></i>${esc(txt(x))}</span>`).join("")}</p>` + await rpChart(C.mapChart, "mapChart", "Least-cost powertrain by scenario and carbon price", Math.max(640, C.mapChart ? C.mapChart.h || 0 : 0))]);
    }
    if (has("lca")) {
      await tick("Energy, water and air pollutants…");
      const tab = new Map(), figs = [], inds = Object.keys(LCA_IND);
      for (const k of inds) {
        await grab(() => withView({ lcaInd: k, lcaBy: "stage" }, () => drawLca(lcaRows, p)));
        for (const b of LAST.lca || []) { const q = b.powertrain + "|" + b.pathway; if (!tab.has(q)) tab.set(q, { lab: ptLab(b.powertrain, b.pathway) }); tab.get(q)[k] = b.total; }
        if (["en_total", "Water", "NOx", "PM2.5"].includes(k)) figs.push(`<h3>${LCA_IND[k].label}</h3>` + await rpChart(C.lcaChart, "lcaChart", LCA_IND[k].label, Math.min(535, 150 + 21 * (LAST.lca || []).length)));
        await tick("Energy, water and air pollutants…");
      }
      const none = uniq(lcaRows.map((r) => r.pt + "|" + r.pw)).filter((k) => !tab.has(k)).map((k) => T.PW_SHORT[k.split("|")[1]] || k.split("|")[1]);
      const unit = (k) => (S.tcoMode === "mile" ? LCA_IND[k].unit.replace("/ton-mi", "/mi") : LCA_IND[k].unit);
      out.push(["Energy, water and air pollutants", `<p class="rp-cap">Cradle-to-grave (fuel cycle and vehicle cycle). R&amp;D GREET 2025; medians over design ranges and technology outlooks.${none.length ? ` Not available for: ${esc(uniq(none).join(", "))}.` : ""}</p>` +
        rpTable(["Powertrain, pathway", ...inds.map((k) => `${LCA_IND[k].label}, ${unit(k)}`)], [...tab.values()].sort((a, b) => a.en_total - b.en_total).map((r) => [esc(r.lab), ...inds.map((k) => fmt(r[k], LCA_IND[k].d))]), "rp-wide") + figs.join("")]);
    }
    await tick("Preparing the page layout…");
    out.push(["Methods and sources", rpMethod(R, picks)]);
    const when = R.accessed_text.split(",")[0];
    return out.map(([h, body], i) => `<table class="rp-page"><thead><tr><td><div class="rp-head"><b>${RP_NOTICE}</b><span>${esc(title)} · ${esc(when)}</span></div></td></tr></thead><tbody><tr><td><section>` +
      (i === 0 ? `<p class="rp-kicker">Heavy-Duty Truck Decarbonization Explorer</p><h1>${esc(title)}</h1>` : "") + `<h2>${h}</h2>${body}</section></td></tr></tbody></table>`).join("");
  }
  function initReport() {
    const dlg = $("reportDlg"), box = $("report");
    if (!dlg || !box) return;
    const busy = (on) => { $("rpGo").disabled = on; $("rpTitle").disabled = on; $("rpPicks").querySelectorAll("input").forEach((x) => { x.disabled = on; }); $("rpStat").hidden = !on; };
    $("rpPicks").innerHTML = RP_SECTIONS.map(([k, l, on]) => `<label class="auto"><input type="checkbox" value="${k}"${on ? " checked" : ""}> ${l}</label>`).join("");
    const stop = () => { if (RP_RUN % 2) { RP_RUN++; MC_RUN++; if (MC && !MC.done) MC = null; AN_RUN++; } };
    const open = () => {
      if (!SIMULATED) return toast("This combination has not been simulated, so there are no results to report.");
      const hit = DS.meta.scenarios.find((x) => sameScen(x, scen()));
      $("rpTitle").value = S.name || `Heavy-duty truck analysis: ${hit ? "scenario " + hit.id : "user-defined scenario"}, model year ${S.year}`;
      busy(false); $("rpErr").hidden = true;
      dlg.showModal(); $("rpTitle").select();
    };
    const leave = () => { // back to the explorer
      document.body.classList.remove("rp-open"); box.hidden = true; $("rpDoc").innerHTML = ""; document.title = oldTitle; window.scrollTo({ top: oldY, behavior: "instant" });
      calculate();
    };
    let oldTitle = document.title, oldY = 0;
    const go = async (e) => {
      e.preventDefault();
      const id = ++RP_RUN % 2 ? RP_RUN : ++RP_RUN, live = () => id === RP_RUN, title = $("rpTitle").value.trim() || "Heavy-duty truck analysis", picks = [...$("rpPicks").querySelectorAll("input:checked")].map((x) => x.value);
      busy(true); $("rpErr").hidden = true;
      try {
        const html = await buildReport(title, picks, (t) => { $("rpStat").textContent = t; }, live);
        if (!live()) return;
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        $("rpDoc").innerHTML = html;
        oldTitle = document.title; oldY = window.scrollY; document.title = title;
        dlg.close(); document.body.classList.add("rp-open"); box.hidden = false; $("rpPrint").focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" });
      } catch (err) {
        if (live()) { console.error(err); $("rpErr").hidden = false; $("rpErr").textContent = `The report could not be prepared: ${err.message}.`; calculate(); }
      } finally { if (live()) RP_RUN++; busy(false); }
    };
    document.querySelectorAll("[data-report]").forEach((b) => b.addEventListener("click", open));
    $("rpForm").addEventListener("submit", go);
    dlg.addEventListener("close", () => { if (RP_RUN % 2 && box.hidden) { stop(); calculate(); } });
    for (const x of ["rpCancel", "rpX"]) $(x).addEventListener("click", () => dlg.close());
    $("rpPrint").addEventListener("click", () => window.print());
    $("rpBack").addEventListener("click", leave);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) leave(); });
  }
  // the message over the results while the data load; bad: what to show if they cannot be loaded
  function loaded(bad) {
    const n = $("pageLoad");
    if (bad) { n.classList.add("is-bad"); $("loadTitle").textContent = bad[0]; $("loadText").textContent = bad[1]; return; }
    if (n) n.remove();
    document.body.classList.remove("is-loading");
  }
  async function init() {
    // all data files start loading at once
    const got = new Map(["data/results.json?v=117", "data/vehicles.json?v=117", "data/lca.json?v=117", "data/ghg_species.json?v=117", "data/elec_mix.json?v=117", "data/outlook.json?v=117", "data/dayplan.json?v=117", "data/ops.json?v=117", "data/platoon.json?v=117", "data/hub.json?v=117"].map((u) => [u, location.protocol === "file:" ? Promise.resolve(null) : fetch(u).catch(() => null)])); // from the disk: data/*.js below
    const early = async (u) => (await got.get(u)) || { ok: false };
    try {
      let json = null;
      try { const res = await early("data/results.json?v=117"); if (res.ok) json = await res.json(); } catch (e) { /* file:// */ }
      if (!json && window.TRUCK_DATA) json = window.TRUCK_DATA;
      if (!json) json = await new Promise((ok, fail) => {
        // fallback for pages opened from the disk: the same data as a script
        const sc = Object.assign(document.createElement("script"), { src: "data/results.js?v=117" });
        sc.onload = () => ok(window.TRUCK_DATA); sc.onerror = fail; document.head.appendChild(sc);
      });
      DS = T.loadDataset(json);
      try { const rv = await early("data/vehicles.json?v=117"); if (rv.ok) VEH = await rv.json(); } catch (e) { /* file:// */ }
      try { const rl = await early("data/lca.json?v=117"); if (rl.ok) LCA = await rl.json(); } catch (e) { /* file:// */ }
      try { const rg = await early("data/ghg_species.json?v=117"); if (rg.ok) GHG_SP = await rg.json(); } catch (e) { /* file:// */ }
      if (!GHG_SP) GHG_SP = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/ghg_species.js?v=117" });
        sc.onload = () => ok(window.TRUCK_EXPLORER_GHG_SPECIES || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      if (!LCA) LCA = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/lca.js?v=117" });
        sc.onload = () => ok(window.LCA || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      try { const rx = await early("data/elec_mix.json?v=117"); if (rx.ok) ELX = await rx.json(); } catch (e) { /* file:// */ }
      if (!ELX) ELX = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/elec_mix.js?v=117" });
        sc.onload = () => ok(window.ELEC_MIX || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      if (!VEH) VEH = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/vehicles.js?v=117" });
        sc.onload = () => ok(window.VEHICLES || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      try { const ro = await early("data/outlook.json?v=117"); if (ro.ok) OUTLOOK = await ro.json(); } catch (e) { /* file:// */ }
      if (!OUTLOOK) OUTLOOK = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/outlook.js?v=117" });
        sc.onload = () => ok(window.OUTLOOK || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      try { const rd = await early("data/dayplan.json?v=117"); if (rd.ok) DAYPLAN = await rd.json(); } catch (e) { /* file:// */ }
      if (!DAYPLAN) DAYPLAN = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/dayplan.js?v=117" });
        sc.onload = () => ok(window.TRUCK_EXPLORER_DAYPLAN || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      let OPSD = null; // duty-cycle inputs of the Operations what-if (build_ops.py)
      try { const rq = await early("data/ops.json?v=117"); if (rq.ok) OPSD = await rq.json(); } catch (e) { /* file:// */ }
      if (!OPSD) OPSD = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/ops.js?v=117" });
        sc.onload = () => ok(window.OPS_DATA || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      try { const rp = await early("data/platoon.json?v=117"); if (rp.ok) PLAT = await rp.json(); } catch (e) { /* file:// */ }
      if (!PLAT) PLAT = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/platoon.js?v=117" });
        sc.onload = () => ok(window.PLATOON || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      if (window.TruckOps) window.TruckOps.hooks.platoon = PLAT;
      let HUBD = null; // hub-to-hub legs on their parts of the drive cycle (build_hub.py)
      try { const rh = await early("data/hub.json?v=117"); if (rh.ok) HUBD = await rh.json(); } catch (e) { /* file:// */ }
      if (!HUBD) HUBD = await new Promise((ok) => {
        const sc = Object.assign(document.createElement("script"), { src: "data/hub.js?v=117" });
        sc.onload = () => ok(window.HUB || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
      });
      if (window.TruckOps) window.TruckOps.hooks.hub = HUBD;
      for (let i = DS.meta.n_study_records || DS.recs.length; i < DS.recs.length; i++) DS.recs[i].added = true; // build_cabs.mjs
      DS.meta.pt_colors.MY = T.colorFor(DS.meta, "MY");
      if (OPSD && window.TruckOps && OPSD.n_records === DS.recs.length) { window.TruckOps.load(OPSD, DS.meta); window.TruckOps.bind(DS.recs); }
      else console.warn("Operations what-if unavailable: data/ops.json missing or built for another results.json");
    } catch (e) {
      console.error(e);
      loaded(["The study's results could not be loaded.", location.protocol === "file:" ? "Keep all files of the folder together, or open the page through a web server (see README)." : "Check your connection and reload the page."]);
      return;
    }
    base = { laborHr: DS.meta.labor_rate_usd_per_hr, laborMi: DS.meta.labor_usd_per_mi_default, remote: DS.meta.remote_trucks_per_operator };
    Object.assign(DEFAULT, base);
    for (const f of ["methanol", "ammonia"]) for (const k of ["tr_", "pi_"]) DEFAULT.dpar[k + f] = +(DEFAULT.dpar[k + f] * CUI_TO_RUN(f)).toPrecision(4);
    if (DS.meta.dollar_year) DEFAULT.idx.from = DS.meta.dollar_year;
    S = JSON.parse(JSON.stringify(DEFAULT));
    const badLink = readHash();
    if (S.bat === "low") await getBatteries();
    buildPriceInputs();
    wire();
    initHero();
    initTour();
    initRecord();
    initReport();
    initDay();
    initBridge();
    initDecision();
    $("abbr").innerHTML = Object.entries(ABBR).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
    const stamp = `Data: run ${DS.meta.run_label || DS.meta.source_run}, built ${DS.meta.built}, ${(DS.meta.n_study_records || DS.meta.n_records).toLocaleString()} simulated truck-operations${DS.meta.n_study_records && DS.recs.length > DS.meta.n_study_records ? ` and ${(DS.recs.length - DS.meta.n_study_records).toLocaleString()} derived driverless ones` : ""}, model years ${DS.meta.years.join(", ")}.`;
    $("dataStamp").textContent = stamp;
    $("versionStamp").textContent = `data ${DS.meta.run_label || DS.meta.source_run} (${DS.meta.built})`;
    openLink(badLink); // first view is always drawn
    nameControls();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
