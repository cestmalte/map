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
    { key: "free", label: "Visa-free", color: "var(--visa-free)" },
    { key: "easy", label: "ETA or visa on arrival", color: "var(--visa-easy)" },
    { key: "evisa", label: "e-Visa", color: "var(--visa-evisa)" },
    { key: "required", label: "Visa required / no entry", color: "var(--visa-req)" },
    { key: "home", label: "Own passport", color: "var(--land-empty)" },
  ],
};
for (const [pp, flag, who] of [["de", "🇩🇪", "German"], ["pl", "🇵🇱", "Polish"]]) {
  MODES.push({
    id: `visa-${pp}`,
    label: `${who} passport`,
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
  label: "Travel warnings",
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
function bandMode({ id, label, title, field, cuts, labels, fmt, note, ramp = "seq" }) {
  const colors = [1, 2, 3, 4, 5].map(i => `var(--${ramp}-${i})`);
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
  id: "gdp", ramp: "dev", label: "GDP per person", title: "GDP per person (US$)", field: "gdp_pc_usd",
  cuts: [1500, 5000, 15000, 40000],
  labels: ["Under $1,500", "$1,500 – 5,000", "$5,000 – 15,000", "$15,000 – 40,000", "Over $40,000"],
  fmt: FMT.usd, note: "World Bank, latest year (mostly 2025).",
}));
MODES.push(bandMode({
  id: "population", ramp: "ppl", label: "Population", title: "Population", field: "population",
  cuts: [1e6, 1e7, 5e7, 1.5e8],
  labels: ["Under 1 million", "1 – 10 million", "10 – 50 million", "50 – 150 million", "Over 150 million"],
  fmt: FMT.pop, note: "World Bank, 2025.",
}));
MODES.push(bandMode({
  id: "inflation", ramp: "cost", label: "Inflation", title: "Inflation · consumer prices", field: "inflation_pct",
  cuts: [2, 5, 10, 30],
  labels: ["Under 2%", "2 – 5%", "5 – 10%", "10 – 30%", "Over 30%"],
  fmt: FMT.pct, note: "Yearly change, World Bank (mostly 2025).",
}));
MODES.push(bandMode({
  id: "hdi", ramp: "dev", label: "Human development", title: "Human Development Index 2025", field: "hdi",
  cuts: [0.55, 0.7, 0.8, 0.9],
  labels: ["Low (under 0.550)", "Medium (0.550–0.699)", "High (0.700–0.799)", "Very high (0.800–0.899)", "Very high, top (0.900+)"],
  fmt: v => `${v.toFixed(3)} · ${v >= 0.8 ? "very high" : v >= 0.7 ? "high" : v >= 0.55 ? "medium" : "low"} human development`,
  note: "UNDP Human Development Report 2026: health, education and income in one number. UNDP's top tier is 0.800+, split here at 0.900 because most of Europe sits above it. Not rated: Taiwan, Kosovo, North Korea, Monaco, Vatican, N. Cyprus.",
}));
MODES.push(bandMode({
  id: "gini", ramp: "cost", label: "Inequality", title: "Income inequality · Gini index", field: "gini",
  cuts: [30, 35, 40, 45],
  labels: ["Under 30 (very equal)", "30–35", "35–40", "40–45", "Over 45 (very unequal)"],
  fmt: v => `${v.toFixed(1)}`,
  note: "World Bank, latest survey (years vary; see the card). 0 = everyone has the same income, 100 = one person has all of it. Many poorer countries measure consumption, which reads a bit more equal.",
}));
MODES.at(-1).value = c => (c.gini == null ? null : `${c.gini.toFixed(1)} (${c.gini_year}${c.gini_year < 2010 ? ", old survey" : ""})`);
// V-Dem Liberal Democracy Index (0-1). Bands: this map's cut-offs, chosen so the tiers line up with the
// familiar four-tier scheme (full / flawed / hybrid / authoritarian).
window.REGIME = v => (v > 0.68 ? "Full democracy" : v > 0.46 ? "Flawed democracy" : v > 0.18 ? "Hybrid regime" : "Authoritarian");
MODES.push({
  id: "democracy", label: "Democracy", title: "Liberal Democracy Index 2025 · V-Dem", filterable: true,
  legend: [
    { key: "0", label: "Full democracy (over 0.68)", color: "var(--div-pos-2)" },
    { key: "1", label: "Flawed democracy (0.46–0.68)", color: "var(--div-pos-1)" },
    { key: "2", label: "Hybrid regime (0.18–0.46)", color: "var(--div-neg-1)" },
    { key: "3", label: "Authoritarian (0.18 or less)", color: "var(--div-neg-3)" },
  ],
  classify: c => (c.democracy == null ? null : c.democracy > 0.68 ? "0" : c.democracy > 0.46 ? "1" : c.democracy > 0.18 ? "2" : "3"),
  value: c => (c.democracy == null ? null : `${c.democracy.toFixed(2)} / 1 · ${REGIME(c.democracy)}`),
  note: "V-Dem (Varieties of Democracy) v16, 2025 data, CC BY-SA 4.0, via Our World in Data: free and fair elections plus press freedom, courts and checks on power, rated by about 4,000 experts. 0 = least, 1 = most democratic. Band names and cut-offs are this map's. Small states like Andorra or most Caribbean islands aren't covered.",
});
MODES.push({
  id: "corruption", label: "Corruption", title: "Corruption Perceptions Index 2025", filterable: true,
  legend: [
    { key: "0", label: "75–100 · very clean", color: "var(--div-pos-2)" },
    { key: "1", label: "60–74", color: "var(--div-pos-1)" },
    { key: "2", label: "45–59", color: "var(--div-mid)" },
    { key: "3", label: "30–44", color: "var(--div-neg-1)" },
    { key: "4", label: "Under 30 · highly corrupt", color: "var(--div-neg-3)" },
  ],
  classify: c => (c.cpi == null ? null : c.cpi >= 75 ? "0" : c.cpi >= 60 ? "1" : c.cpi >= 45 ? "2" : c.cpi >= 30 ? "3" : "4"),
  value: c => (c.cpi == null ? null : `${c.cpi} / 100`),
  note: "Transparency International, 2025: how corrupt the public sector is seen to be by experts and business people. 0 = highly corrupt, 100 = very clean. Global average 42.",
});
MODES.push(bandMode({
  id: "urban", ramp: "ppl", label: "City dwellers", title: "Share of people living in cities and towns", field: "urban_pct",
  cuts: [30, 50, 70, 85],
  labels: ["Under 30%", "30–50%", "50–70%", "70–85%", "Over 85%"],
  fmt: FMT.pct, note: "World Bank (UN World Urbanization Prospects), latest year. Each country defines 'urban' its own way, so compare loosely.",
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
  label: "Exchange rate",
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
  label: "Plugs",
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
  label: { none: "No licence needed", free: "Car licence covers 125cc", moped: "Car licence covers mopeds", lax: "Licence needed, rarely checked", strict: "Licence needed, checked" },
  text: {
    none: "No licence needed for small scooters",
    free: "Your car licence covers scooters up to 125cc",
    moped: "Your car licence covers mopeds (50cc / 45 km/h, category AM)",
    lax: "Motorbike licence needed (A/A1 on the IDP), though rentals rarely ask",
    strict: "Motorbike licence needed, and rentals or police check",
  },
};
MODES.push({
  id: "moto",
  label: "Scooter licence",
  title: "Small scooters: do I need a licence?",
  legend: [
    { key: "none", label: MOTO.label.none, color: "var(--div-pos-3)" },
    { key: "free", label: MOTO.label.free, color: "var(--div-pos-2)" },
    { key: "moped", label: MOTO.label.moped, color: "var(--div-pos-1)" },
    { key: "lax", label: MOTO.label.lax, color: "var(--div-neg-1)" },
    { key: "strict", label: MOTO.label.strict, color: "var(--div-neg-3)" },
  ],
  classify: c => c.moto ?? null,
  value: c => (c.moto ? MOTO.label[c.moto] : null),
  filterable: true,
  note: "Estimate for a German car licence (class B, no B196). Riding without the right licence usually voids travel and rental insurance.",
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
function categoricalMode({ id, label, title, field, hues, note }) {
  const counts = {};
  const mode = {
    id, label, title, note, filterable: true,
    classify: c => c[field] ?? null,
    value: c => c[field] ?? null,
    get legend() {
      if (!this._legend) {
        for (const c of Object.values(window.COUNTRIES || {})) if (c[field]) counts[c[field]] = (counts[c[field]] || 0) + 1;
        const keys = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
        this._legend = keys.map(k => ({ key: k, label: k, color: hues[k] ? `var(--hue-${hues[k]})` : "var(--cat-other)" }));
      }
      return this._legend;
    },
  };
  return mode;
}
MODES.push(bandMode({
  id: "budget", ramp: "cost", label: "Daily budget", title: "Daily budget · mid-range, per person", field: "budget_eur",
  cuts: [45, 65, 100, 150],
  labels: ["Under €45", "€45 – 65", "€65 – 100", "€100 – 150", "Over €150"],
  fmt: v => `€${v} per day`, note: "Estimate: simple hotel (shared double), local restaurants, transport, one sight.",
}));
MODES.push({
  id: "tipping", label: "Tipping", title: "Tipping in restaurants", filterable: true,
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
  field: "lang_family", hues: { "Indo-European": "blue", "Afro-Asiatic": "orange", "Niger-Congo": "aqua", Austronesian: "magenta", Turkic: "violet", "Sino-Tibetan": "red", Uralic: "saffron" },
  note: "Grey = smaller families.",
}));
window.BRANCH_OF = {
  Catholic: "Christianity", Protestant: "Christianity", Orthodox: "Christianity", "Armenian Apostolic": "Christianity",
  Sunni: "Islam", Shia: "Islam", Ibadi: "Islam", Theravada: "Buddhism", Mahayana: "Buddhism", Vajrayana: "Buddhism",
};
// branch of the largest religion, if known ("mixed" = no clear leader)
window.mainBranch = c => {
  const b = c.religion_branch;
  if (!b) return null;
  if (b === "mixed") return "Mixed branches";
  return BRANCH_OF[b] === c.religion ? b : null;
};
(() => {
  const m = categoricalMode({
    id: "religion", label: "Religion", title: "Largest religious group",
    field: "religion", hues: { Christianity: "blue", Islam: "green", Buddhism: "saffron", Hinduism: "magenta", Judaism: "violet", "Folk religion": "aqua", Unaffiliated: "slate" },
    note: "Pew Research Center 2020. Click ▸ to split a religion into its branches.",
  });
  m.expandable = true;
  m.children = parent => {
    const counts = {};
    for (const c of Object.values(window.COUNTRIES || {})) {
      if (c.religion !== parent) continue;
      const b = mainBranch(c) || "Not specified";
      counts[b] = (counts[b] || 0) + 1;
    }
    const keys = Object.keys(counts);
    if (keys.length < 2 && keys[0] === "Not specified") return [];
    return keys.sort((a, b) => counts[b] - counts[a]).map(k => ({ key: `${parent}/${k}`, label: k, count: counts[k] }));
  };
  m.matches = (c, key) => {
    const [parent, sub] = key.split("/");
    if (c.religion !== parent) return false;
    return sub == null || (mainBranch(c) || "Not specified") === sub;
  };
  m.value = c => { const b = mainBranch(c); return c.religion ? c.religion + (b && b !== "Mixed branches" ? ` (mostly ${b})` : "") : null; };
  MODES.push(m);
})();
MODES.push(bandMode({
  id: "friendly", ramp: "dev", label: "Friendliness", title: "Friendliness towards visitors", field: "friendly",
  cuts: [2, 3, 4, 5],
  labels: ["1 · Reserved", "2", "3 · Polite but reserved", "4 · Friendly", "5 · Very warm"],
  fmt: v => `${v} / 5`, note: "Subjective estimate from expat surveys and travel reports.",
}));

/* ---- Health: vaccines & malaria --------------------------------------- */
MODES.push({
  id: "vaccines", label: "Vaccines", title: "Travel vaccines beyond routine", filterable: true,
  legend: [
    { key: "few", label: "Optional ones only", color: "var(--div-mid)" },
    { key: "hepa", label: "Hepatitis A advised", color: "var(--cost-1)" },
    { key: "high", label: "Several advised (e.g. typhoid)", color: "var(--cost-3)" },
    { key: "req", label: "Yellow fever required", color: "var(--cost-5)" },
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
  id: "malaria", label: "Malaria", title: "Malaria · where CDC advises medicine", filterable: true,
  legend: [
    { key: "no", label: "No preventive medicine needed", color: "var(--div-mid)" },
    { key: "some", label: "In some areas", color: "var(--cost-2)" },
    { key: "all", label: "Throughout the country", color: "var(--cost-4)" },
  ],
  classify: c => (c.vax_high || c.vax_rec ? (c.malaria || "no") : null),
  value: c => ({ all: "Malaria medicine advised everywhere", some: "Malaria medicine advised in some areas" }[c.malaria] || "No malaria medicine needed"),
});

/* ---- Round 3: weather by month, sun, English, safety, LGBTQ, time zone ---- */
window.MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
window.MONTH = new Date().getMonth();  // changed by the month picker (app.js)
const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

window.CLIMATE = {
  temp: c => c.climate?.temp?.[MONTH] ?? null,
  sunDay: (c, m = MONTH) => (c.climate?.sun ? c.climate.sun[m] / DAYS[m] : null),
};
function cutIndex(v, cuts) { let i = 0; while (i < cuts.length && v >= cuts[i]) i++; return String(i); }

MODES.push({
  id: "weather", monthly: true,
  label: "Temperature",
  get title() { return `Average temperature · ${MONTHS[MONTH]}`; },
  legend: [
    { key: "0", label: "Below 0 °C", color: "var(--cold-3)" },
    { key: "1", label: "0–10 °C", color: "var(--cold-2)" },
    { key: "2", label: "10–18 °C", color: "var(--cold-1)" },
    { key: "3", label: "18–24 °C", color: "var(--div-mid)" },
    { key: "4", label: "24–28 °C", color: "var(--hot-1)" },
    { key: "5", label: "Above 28 °C", color: "var(--hot-3)" },
  ],
  classify: c => { const t = CLIMATE.temp(c); return t == null ? null : cutIndex(t, [0, 10, 18, 24, 28]); },
  value: c => { const t = CLIMATE.temp(c); return t == null ? null : `${t.toFixed(1)} °C in ${MONTHS[MONTH]} (${c.climate.city})`; },
  filterable: true,
  note: "Daily mean (day and night) in the capital or main city. Pick the month above. Rain and sun are on the card.",
});
MODES.push({
  id: "sun", monthly: true,
  label: "Sunshine",
  get title() { return `Sunshine · ${MONTHS[MONTH]}`; },
  legend: [
    { key: "0", label: "Under 4 h a day", color: "var(--sun-1)" },
    { key: "1", label: "4–6 h", color: "var(--sun-2)" },
    { key: "2", label: "6–8 h", color: "var(--sun-3)" },
    { key: "3", label: "8–10 h", color: "var(--sun-4)" },
    { key: "4", label: "Over 10 h", color: "var(--sun-5)" },
  ],
  classify: c => { const s = CLIMATE.sunDay(c); return s == null ? null : cutIndex(s, [4, 6, 8, 10]); },
  value: c => { const s = CLIMATE.sunDay(c); return s == null ? null : `${s.toFixed(1)} h of sun a day in ${MONTHS[MONTH]} (${c.climate.sun_city || c.climate.city})`; },
  filterable: true,
  note: "Average sunshine hours per day in the capital or main city.",
});

window.ENGLISH = {
  native: "English-speaking country", veryhigh: "Very high", high: "High", moderate: "Moderate", low: "Low", verylow: "Very low",
};
MODES.push({
  id: "english",
  label: "English",
  title: "How well people speak English",
  legend: [
    { key: "native", label: ENGLISH.native, color: "var(--div-pos-3)" },
    { key: "veryhigh", label: "Very high", color: "var(--div-pos-2)" },
    { key: "high", label: "High", color: "var(--div-pos-1)" },
    { key: "moderate", label: "Moderate", color: "var(--div-mid)" },
    { key: "low", label: "Low", color: "var(--div-neg-1)" },
    { key: "verylow", label: "Very low", color: "var(--div-neg-3)" },
  ],
  classify: c => c.english ?? null,
  value: c => (c.english ? ENGLISH[c.english] + (c.english_score ? ` (EF score ${c.english_score})` : "") : null),
  filterable: true,
  note: "EF English Proficiency Index 2025 (adults who took the EF test, so city-biased). English-speaking = English is the main or an official language.",
});

MODES.push({
  id: "peace",
  label: "Peacefulness",
  title: "How peaceful · Global Peace Index 2026",
  legend: [
    { key: "0", label: "Very peaceful (under 1.6)", color: "var(--div-pos-2)" },
    { key: "1", label: "Peaceful (1.6–1.9)", color: "var(--div-pos-1)" },
    { key: "2", label: "Medium (1.9–2.2)", color: "var(--div-mid)" },
    { key: "3", label: "Low (2.2–2.6)", color: "var(--div-neg-1)" },
    { key: "4", label: "Very low (over 2.6)", color: "var(--div-neg-3)" },
  ],
  classify: c => (c.gpi == null ? null : cutIndex(c.gpi, [1.6, 1.9, 2.2, 2.6])),
  value: c => (c.gpi == null ? null : `Rank ${c.gpi_rank} of 163 · score ${c.gpi.toFixed(2)}`),
  filterable: true,
  note: "Institute for Economics & Peace: crime, violence, conflict and militarisation (1 = most peaceful). Not a travel warning: check the Auswärtiges Amt mode for that.",
});

MODES.push({
  id: "lgbt",
  label: "LGBTQ+ equality",
  title: "LGBTQ+ equality · Equaldex",
  legend: [
    { key: "0", label: "75–100: very equal", color: "var(--div-pos-2)" },
    { key: "1", label: "55–74", color: "var(--div-pos-1)" },
    { key: "2", label: "35–54", color: "var(--div-mid)" },
    { key: "3", label: "15–34", color: "var(--div-neg-1)" },
    { key: "4", label: "Under 15: hostile", color: "var(--div-neg-3)" },
  ],
  classify: c => (c.lgbt == null ? null : String(4 - Number(cutIndex(c.lgbt, [15, 35, 55, 75])))),
  value: c => (c.lgbt == null ? null : `Equality index ${c.lgbt}/100 (laws ${c.lgbt_legal}, public opinion ${c.lgbt_opinion ?? "n/a"})`),
  filterable: true,
  note: "Equaldex Equality Index: average of laws (marriage, discrimination, criminalisation…) and public opinion surveys.",
});

window.TZ = {
  fmt(h) { const s = h < 0 ? "−" : "+"; const a = Math.abs(h); return `${s}${Math.floor(a)}${a % 1 ? ":" + String(Math.round((a % 1) * 60)).padStart(2, "0") : ""}`; },
  utc(h) { return "UTC" + (h === 0 ? "" : TZ.fmt(h)); },
  diff(h, ref, name) {
    const d = h - ref, a = TZ.fmt(Math.abs(d)).slice(1);
    return d === 0 ? `same time as ${name}` : `${a} h ${d > 0 ? "ahead of" : "behind"} ${name}`;
  },
};
MODES.push({
  id: "timezone",
  label: "Time difference",
  title: "Time difference to Germany (winter)",
  legend: [
    { key: "0", label: "9 h or more behind", color: "var(--behind-3)" },
    { key: "1", label: "4–8 h behind", color: "var(--behind-2)" },
    { key: "2", label: "1–3 h behind", color: "var(--behind-1)" },
    { key: "3", label: "Same time", color: "var(--div-mid)" },
    { key: "4", label: "1–4 h ahead", color: "var(--ahead-1)" },
    { key: "5", label: "4.5–7 h ahead", color: "var(--ahead-2)" },
    { key: "6", label: "7.5 h or more ahead", color: "var(--ahead-3)" },
  ],
  classify: c => {
    if (c.utc_jan == null) return null;
    const d = c.utc_jan - 1;
    return d <= -9 ? "0" : d <= -4 ? "1" : d < 0 ? "2" : d === 0 ? "3" : d <= 4 ? "4" : d <= 7 ? "5" : "6";
  },
  value: c => (c.utc_jan == null ? null : `${TZ.utc(c.utc_jan)} · ${TZ.diff(c.utc_jan, 1, "Germany")}`),
  filterable: true,
  note: "Capital's time zone in January. Summer time shifts some countries by an hour (see the card).",
});

MODES.push({
  id: "air",
  label: "Air quality",
  title: "City air pollution · PM2.5 2025",
  legend: [
    { key: "0", label: "Up to 5 µg/m³ (meets WHO)", color: "var(--div-pos-2)" },
    { key: "1", label: "5–10", color: "var(--div-pos-1)" },
    { key: "2", label: "10–15", color: "var(--div-mid)" },
    { key: "3", label: "15–25", color: "var(--div-neg-1)" },
    { key: "4", label: "25–50", color: "var(--div-neg-2)" },
    { key: "5", label: "Over 50", color: "var(--div-neg-3)" },
  ],
  classify: c => (c.pm25 == null ? null : cutIndex(c.pm25, [5.05, 10.05, 15.05, 25.05, 50.05])),
  value: c => (c.pm25 == null ? null : `${c.pm25.toFixed(1)} µg/m³ · ${(c.pm25 / 5).toFixed(1)}× the WHO guideline`),
  filterable: true,
  note: "IQAir World Air Quality Report 2025: yearly average of the country's monitored cities. Winter and burning season are often much worse (e.g. northern Thailand in March).",
});

MODES.push(bandMode({
  id: "life", ramp: "dev", label: "Life expectancy", title: "Life expectancy at birth", field: "life_expectancy",
  cuts: [65, 70, 75, 80],
  labels: ["Under 65 years", "65–70", "70–75", "75–80", "Over 80"],
  fmt: v => `${v.toFixed(1)} years`, note: "World Bank, latest year (mostly 2023).",
}));

MODES.push(bandMode({
  id: "age", ramp: "ppl", label: "Median age", title: "Median age · half the people are younger", field: "median_age",
  cuts: [20, 30, 38, 44],
  labels: ["Under 20 years", "20–30", "30–38", "38–44", "Over 44"],
  fmt: v => `${v.toFixed(1)} years`,
  note: "CIA World Factbook, 2024 estimates. The median says what age the typical person is; the mean age is rarely published per country.",
}));
