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
