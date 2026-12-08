/* Colour modes. Each mode answers one question (DESIGN.md §1).
   A mode: { id, label, title, legend: [{key, label, color}], classify(country) -> key|null,
             value(country) -> text for the tooltip, filterable: bool }
   classify() returning null means "no data" (drawn hatched). */
window.MODES = [];

MODES.push({
  id: "visited",
  label: "Visited",
  title: "Where I've been",
  legend: [
    { key: "yes", label: "Visited", color: "var(--red)" },
    { key: "no", label: "Still to explore", color: "var(--land-empty)" },
  ],
  classify: c => (c.visited ? "yes" : "no"),
  value: c => (c.visited ? "Visited" : "Still to explore"),
  showVisitedToggle: false,
});

/* ---- Visa ------------------------------------------------------------- */
window.VISA = {
  key(v) {
    if (!v) return null;
    return { home: "home", "visa free": "free", eta: "easy", "visa on arrival": "easy",
      "e-visa": "evisa", "visa required": "required", "no admission": "required" }[v.status] ?? null;
  },
  text(v) {
    if (!v) return "No data";
    const t = {
      home: "Your passport", "visa free": "Visa-free", eta: "ETA (online authorisation)",
      "visa on arrival": "Visa on arrival", "e-visa": "e-Visa (apply online)",
      "visa required": "Visa required (embassy)", "no admission": "No admission",
    }[v.status] || v.status;
    return v.days ? `${t} · ${v.days} days` : t;
  },
  legend: [
    { key: "free", label: "Visa-free", color: "var(--seq-1)" },
    { key: "easy", label: "ETA or visa on arrival", color: "var(--seq-3)" },
    { key: "evisa", label: "e-Visa", color: "var(--seq-4)" },
    { key: "required", label: "Visa required / no entry", color: "var(--seq-5)" },
    { key: "home", label: "Own passport", color: "var(--land-empty)" },
  ],
};
for (const [pp, flag, who] of [["de", "🇩🇪", "German"], ["pl", "🇵🇱", "Polish"]]) {
  MODES.push({
    id: `visa-${pp}`,
    label: `Visa: ${who} passport`,
    title: `Visa · ${flag} ${who} passport`,
    legend: VISA.legend,
    classify: c => VISA.key(c[`visa_${pp}`]),
    value: c => VISA.text(c[`visa_${pp}`]),
    filterable: true,
    note: "Tourist stays. Check official sources before travel.",
  });
}

/* ---- Risk (Auswärtiges Amt) ------------------------------------------- */
window.RISK = {
  info: {
    warning: { label: "Travel warning", long: "Travel warning for the whole country", icon: "⛔", color: "var(--risk-full)" },
    partial: { label: "Partial travel warning", long: "Travel warning for parts of the country", icon: "⚠", color: "var(--risk-partial)" },
    none: { label: "No travel warning", long: "No travel warning (general safety advice applies)", icon: "", color: "var(--land-empty)" },
    home: { label: "Home", long: "Your home country", icon: "", color: "var(--land-empty)" },
  },
};
MODES.push({
  id: "risk",
  label: "Risk level (Auswärtiges Amt)",
  title: "Risk · Auswärtiges Amt",
  legend: ["warning", "partial", "none"].map(k => ({ key: k, label: `${RISK.info[k].icon} ${RISK.info[k].label}`.trim(), color: RISK.info[k].color })),
  classify: c => (c.risk === "home" ? "none" : c.risk ?? null),
  value: c => (c.risk ? RISK.info[c.risk].label : null),
  filterable: true,
  note: "German Federal Foreign Office. Partial = only some regions.",
});

/* ---- Numeric band modes (5 ordinal steps, DESIGN.md §2) --------------- */
window.FMT = {
  int: n => Math.round(n).toLocaleString("en-US"),
  pop(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + " billion";
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + " million";
    return Math.round(n).toLocaleString("en-US");
  },
  usd: n => "US$" + Math.round(n).toLocaleString("en-US"),
  pct: n => (Math.abs(n) < 10 ? n.toFixed(1) : Math.round(n)) + "%",
};
function bandMode({ id, label, title, field, cuts, labels, fmt, note }) {
  const colors = ["var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)"];
  return {
    id, label, title, note, filterable: true,
    legend: labels.map((l, i) => ({ key: String(i), label: l, color: colors[i] })),
    classify: c => {
      const v = c[field];
      if (v == null) return null;
      let i = 0;
      while (i < cuts.length && v >= cuts[i]) i++;
      return String(i);
    },
    value: c => (c[field] == null ? null : fmt(c[field])),
  };
}
MODES.push(bandMode({
  id: "gdp", label: "GDP per capita", title: "GDP per capita (US$)", field: "gdp_pc_usd",
  cuts: [1500, 5000, 15000, 40000],
  labels: ["Under $1,500", "$1,500 – 5,000", "$5,000 – 15,000", "$15,000 – 40,000", "Over $40,000"],
  fmt: FMT.usd, note: "World Bank, latest year (mostly 2025).",
}));
MODES.push(bandMode({
  id: "population", label: "Population", title: "Population", field: "population",
  cuts: [1e6, 1e7, 5e7, 1.5e8],
  labels: ["Under 1 million", "1 – 10 million", "10 – 50 million", "50 – 150 million", "Over 150 million"],
  fmt: FMT.pop, note: "World Bank, 2025.",
}));
MODES.push(bandMode({
  id: "inflation", label: "Inflation", title: "Inflation (consumer prices)", field: "inflation_pct",
  cuts: [2, 5, 10, 30],
  labels: ["Under 2%", "2 – 5%", "5 – 10%", "10 – 30%", "Over 30%"],
  fmt: FMT.pct, note: "Yearly change, World Bank (mostly 2025).",
}));

/* ---- Exchange rate: is it favourable? (diverging, DESIGN.md §2) ------- */
window.FX = {
  key(fx) {
    if (!fx) return null;
    if (fx.status === "euro") return "euro";
    if (fx.status === "high-inflation") return "infl";
    const p = fx.change * 100;
    if (p >= 15) return "p3"; if (p >= 7) return "p2"; if (p >= 3) return "p1";
    if (p > -3) return "mid"; if (p > -7) return "n1"; if (p > -15) return "n2"; return "n3";
  },
  rate(fx) {
    const r = fx.rate;
    const d = r >= 100 ? 0 : r >= 10 ? 1 : r >= 1 ? 2 : 4;
    return `1 € = ${r.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })} ${fx.code}`;
  },
  verdict(fx) {
    if (!fx) return "No data";
    if (fx.status === "euro") return "Uses the euro";
    const p = Math.round(Math.abs(fx.change) * 100);
    if (fx.status === "high-inflation") return `High inflation (${Math.round(fx.inflation)}%): rate comparison not meaningful`;
    if (p < 3) return `About normal (within 3% of its ${fx.basis})`;
    return `Euro ${p}% ${fx.change > 0 ? "stronger" : "weaker"} than its ${fx.basis}`;
  },
};
MODES.push({
  id: "fx",
  label: "Exchange rate: favourable?",
  title: "Euro vs. usual rate",
  legend: [
    { key: "p3", label: "Very favourable (+15% or more)", color: "var(--div-pos-3)" },
    { key: "p2", label: "Favourable (+7 to 15%)", color: "var(--div-pos-2)" },
    { key: "p1", label: "Slightly favourable (+3 to 7%)", color: "var(--div-pos-1)" },
    { key: "mid", label: "About normal (±3%)", color: "var(--div-mid)" },
    { key: "n1", label: "Slightly unfavourable (−3 to 7%)", color: "var(--div-neg-1)" },
    { key: "n2", label: "Unfavourable (−7 to 15%)", color: "var(--div-neg-2)" },
    { key: "n3", label: "Very unfavourable (−15% or more)", color: "var(--div-neg-3)" },
    { key: "euro", label: "Uses the euro", color: "var(--panel)" },
    { key: "infl", label: "High inflation (not comparable)", color: "var(--cat-other)" },
  ],
  classify: c => FX.key(c.fx),
  value: c => (c.fx ? (c.fx.status === "euro" ? "Euro" : `${FX.rate(c.fx)} · ${FX.verdict(c.fx)}`) : null),
  filterable: true,
  note: "Today's rate vs. the 5-year ECB average (or since Apr 2024 for other currencies). Rates of 7 Dec 2026.",
});

/* ---- Practical: plugs & driving side ---------------------------------- */
window.PLUG = {
  text: {
    yes: "Fits: sockets take Europlugs, mostly Schuko too",
    mostly: "Usually fits: universal or round-pin sockets are the norm",
    hit: "Hit and miss: some sockets fit, bring an adapter",
    adapter: "Adapter needed",
  },
};
MODES.push({
  id: "plugs",
  label: "Plugs: do German plugs fit?",
  title: "Do German plugs fit?",
  legend: [
    { key: "yes", label: "Fits", color: "var(--div-pos-2)" },
    { key: "mostly", label: "Usually fits", color: "var(--div-pos-1)" },
    { key: "hit", label: "Hit and miss", color: "var(--div-neg-1)" },
    { key: "adapter", label: "Adapter needed", color: "var(--div-neg-3)" },
  ],
  classify: c => c.plug_fit_de ?? null,
  value: c => (c.plugs ? `Types ${c.plugs.join(", ")} · ${c.voltage ?? "?"} V` : null),
  filterable: true,
  note: "Based on which sockets dominate, not just which exist (IEC list + traveller experience). Low voltage (100–127 V) is flagged on the card.",
});
MODES.push({
  id: "drive",
  label: "Driving side",
  title: "Driving side",
  legend: [
    { key: "right", label: "Drive on the right", color: "var(--cat-1)" },
    { key: "left", label: "Drive on the left", color: "var(--cat-2)" },
  ],
  classify: c => c.drive ?? null,
  value: c => (c.drive ? `Drive on the ${c.drive}` : null),
  filterable: true,
});

window.MOTO = {
  label: { free: "Up to 125cc", moped: "Mopeds only", lax: "Licence needed, rarely checked", strict: "Licence needed, checked" },
  text: {
    free: "Yes, scooters up to 125cc without a motorbike licence",
    moped: "Only mopeds (50cc / 45 km/h): your car licence includes AM",
    lax: "Motorbike licence needed (A/A1 on the IDP), though rentals rarely ask",
    strict: "Motorbike licence needed, and rentals or police check",
  },
};
MODES.push({
  id: "moto",
  label: "Motorbike on a car licence?",
  title: "Small motorbike with a car licence?",
  legend: [
    { key: "free", label: MOTO.label.free, color: "var(--div-pos-2)" },
    { key: "moped", label: MOTO.label.moped, color: "var(--div-pos-1)" },
    { key: "lax", label: MOTO.label.lax, color: "var(--div-neg-1)" },
    { key: "strict", label: MOTO.label.strict, color: "var(--div-neg-3)" },
  ],
  classify: c => c.moto ?? null,
  value: c => (c.moto ? MOTO.label[c.moto] : null),
  filterable: true,
  note: "Estimate for a German class B licence without B196. Riding without the right licence usually voids travel and rental insurance.",
});

/* ---- Researched estimates --------------------------------------------- */
window.TIP = {
  band: { none: "0", round: "1", "5-10": "2", "10": "3", "10-15": "3", "15-20": "4" },
  text: {
    none: "Not expected", round: "Round up / small change", "5-10": "5–10% in restaurants",
    "10": "About 10% in restaurants", "10-15": "10–15% in restaurants", "15-20": "15–20% expected in restaurants",
  },
};
window.money = (amount, code) => {
  const n = amount >= 1000 ? Math.round(amount / 10) * 10 : Math.round(amount);
  return `${code} ${n.toLocaleString("en-US")}`;
};
window.budgetText = c => {
  if (c.budget_eur == null) return null;
  return c.budget_local ? `${money(c.budget_local.amount, c.budget_local.code)} (€${c.budget_eur})` : `€${c.budget_eur}`;
};
function categoricalMode({ id, label, title, field, top, note }) {
  const colors = ["var(--cat-1)", "var(--cat-2)", "var(--cat-3)"];
  const counts = {};
  const mode = {
    id, label, title, note, filterable: true,
    classify: c => c[field] ?? null,
    value: c => c[field] ?? null,
    get legend() {
      if (!this._legend) {
        for (const c of Object.values(window.COUNTRIES || {})) if (c[field]) counts[c[field]] = (counts[c[field]] || 0) + 1;
        const keys = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
        this._legend = keys.map(k => ({ key: k, label: k, color: top.includes(k) ? colors[top.indexOf(k)] : "var(--cat-other)" }));
      }
      return this._legend;
    },
  };
  return mode;
}
MODES.push(bandMode({
  id: "budget", label: "Daily budget (estimate)", title: "Daily budget · mid-range, per person", field: "budget_eur",
  cuts: [45, 65, 100, 150],
  labels: ["Under €45", "€45 – 65", "€65 – 100", "€100 – 150", "Over €150"],
  fmt: v => `€${v} per day`, note: "Estimate: simple hotel (shared double), local restaurants, transport, one sight.",
}));
MODES.push({
  id: "tipping", label: "Tipping culture (estimate)", title: "Tipping in restaurants", filterable: true,
  legend: [
    { key: "0", label: "Not expected", color: "var(--seq-1)" },
    { key: "1", label: "Round up", color: "var(--seq-2)" },
    { key: "2", label: "5–10%", color: "var(--seq-3)" },
    { key: "3", label: "10–15%", color: "var(--seq-4)" },
    { key: "4", label: "15–20%", color: "var(--seq-5)" },
  ],
  classify: c => (c.tip ? TIP.band[c.tip] : null),
  value: c => (c.tip ? TIP.text[c.tip] : null),
});
MODES.push(categoricalMode({
  id: "langfamily", label: "Language family", title: "Language family (most spoken language)",
  field: "lang_family", top: ["Indo-European", "Afro-Asiatic", "Niger-Congo"],
  note: "Grey = smaller families.",
}));
MODES.push(categoricalMode({
  id: "religion", label: "Religion (largest group)", title: "Largest religious group",
  field: "religion", top: ["Christianity", "Islam", "Buddhism"], note: "Pew Research Center 2020 estimates, rounded.",
}));
MODES.push(bandMode({
  id: "friendly", label: "Friendliness (estimate)", title: "Friendliness towards visitors", field: "friendly",
  cuts: [2, 3, 4, 5],
  labels: ["1 · Reserved", "2", "3 · Polite but reserved", "4 · Friendly", "5 · Very warm"],
  fmt: v => `${v} / 5`, note: "Subjective estimate from expat surveys and travel reports.",
}));

/* ---- Health: vaccines & malaria --------------------------------------- */
MODES.push({
  id: "vaccines", label: "Vaccines", title: "Travel vaccines (beyond routine)", filterable: true,
  legend: [
    { key: "few", label: "Optional ones only", color: "var(--seq-1)" },
    { key: "hepa", label: "Hepatitis A advised", color: "var(--seq-2)" },
    { key: "high", label: "Several advised (e.g. typhoid)", color: "var(--seq-4)" },
    { key: "req", label: "Yellow fever required", color: "var(--seq-5)" },
  ],
  classify: c => {
    if (!c.vax_high && !c.vax_rec) return null;
    if (c.vax_required?.length) return "req";
    const others = (c.vax_high || []).filter(v => v !== "Hepatitis A");
    if (others.length) return "high";
    if (c.vax_high?.length) return "hepa";
    return "few";
  },
  value: c => {
    if (c.vax_required?.length) return "Yellow fever certificate required";
    if (c.vax_high?.length) return "Highly rec.: " + c.vax_high.join(", ");
    if (c.vax_rec?.length) return "Optional: " + c.vax_rec.join(", ");
    return "Routine vaccines only";
  },
  note: "CDC Travelers' Health. See a travel doctor 4–6 weeks before you go.",
});
MODES.push({
  id: "malaria", label: "Malaria risk", title: "Malaria (CDC: medicine advised)", filterable: true,
  legend: [
    { key: "no", label: "No preventive medicine needed", color: "var(--seq-1)" },
    { key: "some", label: "In some areas", color: "var(--seq-3)" },
    { key: "all", label: "Throughout the country", color: "var(--seq-5)" },
  ],
  classify: c => (c.vax_high || c.vax_rec ? (c.malaria || "no") : null),
  value: c => ({ all: "Malaria medicine advised everywhere", some: "Malaria medicine advised in some areas" }[c.malaria] || "No malaria medicine needed"),
});
