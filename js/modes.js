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
    { key: "no", label: "Not yet", color: "var(--land-empty)" },
  ],
  classify: c => (c.visited ? "yes" : "no"),
  value: c => (c.visited ? "Visited" : "Not visited yet"),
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

/* ---- Practical: plugs & driving side (categorical, ≤3 colours) -------- */
window.PLUG = {
  text: { yes: "Fits (sockets C/E/F)", partly: "Some sockets fit, bring an adapter", adapter: "Adapter needed" },
};
MODES.push({
  id: "plugs",
  label: "Plugs: does a German plug fit?",
  title: "German plug (type F) fits?",
  legend: [
    { key: "yes", label: "Fits", color: "var(--cat-3)" },
    { key: "partly", label: "Some sockets fit", color: "var(--cat-1)" },
    { key: "adapter", label: "Adapter needed", color: "var(--cat-2)" },
  ],
  classify: c => c.plug_fit_de ?? null,
  value: c => (c.plugs ? `Types ${c.plugs.join(", ")} · ${c.voltage ?? "?"} V` : null),
  filterable: true,
  note: "IEC plug list. Low-voltage (100–127 V) countries are flagged on the card.",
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
