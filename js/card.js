/* Country card (DESIGN.md §6). Sections always appear in the same order. */
window.Card = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

  const fmtDate = iso => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  function kv(rows) {
    const body = rows.filter(r => r && r[1] !== undefined && r[1] !== null && r[1] !== "")
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("");
    return body ? `<dl class="kv">${body}</dl>` : `<p class="small">Data coming soon.</p>`;
  }

  const SECTIONS = [
    { title: "Entry", rows: c => {
      const rows = [];
      for (const [pp, label] of window.PASSPORT_ROWS || [["de", "🇩🇪 German"], ["pl", "🇵🇱 Polish"]]) {
        const v = c[`visa_${pp}`];
        if (!v) continue;
        let txt = esc(VISA.text(v));
        if (v.since) txt += ` <span class="small">since ${esc(fmtDate(v.since))}</span>`;
        for (const s of c[`visa_${pp}_sub`] || []) txt += `<br><span class="small">${esc(s.name)}: ${esc(VISA.text(s))}</span>`;
        rows.push([label + " passport", txt]);
      }
      return rows;
    } },
    { title: "Safety", rows: c => {
      const rows = [];
      if (c.risk && c.risk !== "home") {
        const r = RISK.info[c.risk];
        const meta = (window.DATA_META?.sources || []).find(s => s.topic === "risk");
        rows.push(["Auswärtiges Amt", `${r.icon ? r.icon + " " : ""}${esc(r.long)}`]);
        rows.push(["Details", `<a href="${esc(meta?.note || "https://www.auswaertiges-amt.de")}" target="_blank" rel="noopener">Reise- und Sicherheitshinweise ↗</a>`]);
      }
      if (c.gpi != null) rows.push(["Global Peace Index", `Rank ${c.gpi_rank} of 163 <span class="small">(score ${c.gpi.toFixed(2)}, 1 = most peaceful)</span>`]);
      if (window.CARD_FMT?.lgbt) { if (c.lgbt != null) rows.push(["LGBTQ+ laws", CARD_FMT.lgbt(c)]); }
      else if (c.lgbt != null) rows.push(["LGBTQ+ equality", `${c.lgbt}/100 <span class="small">laws ${c.lgbt_legal}, opinion ${c.lgbt_opinion ?? "n/a"}${c.lgbt_borrowed ? ", Cyprus value" : ""}</span>`]);
      return rows;
    } },
    { title: "Weather", rows: c => {
      const k = c.climate;
      if (!k || !k.temp) return [];
      const m = window.MONTH;
      const days = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      const cell = (v, i) => `<td class="${i === m ? "now" : ""}">${v}</td>`;
      const row = (label, arr, f) => arr ? `<tr><th>${label}</th>${arr.map((v, i) => cell(f(v, i), i)).join("")}</tr>` : "";
      const t = `<table class="climate"><tr><th></th>${"JFMAMJJASOND".split("").map((x, i) => cell(x, i)).join("")}</tr>` +
        row("°C", k.temp, v => Math.round(v)) + row("Rain mm", k.rain, v => Math.round(v)) +
        row("Sun h/day", k.sun, (v, i) => (v / days[i]).toFixed(0)) + `</table>`;
      const where = [k.city, k.sun_city && "sun: " + k.sun_city, k.borrowed && "nearby country's data"].filter(Boolean).join(" · ");
      return [["", t + `<span class="small">${esc(where.replace(/\.$/, ""))}. Monthly averages; ${MONTHS[m]} highlighted.</span>`]];
    } },
    { title: "Money", rows: c => {
      const cur = (c.currencies || []).map(x => `${esc(x.name)} (${esc(x.code)}${x.symbol ? ", " + esc(x.symbol) : ""})`).join("<br>");
      const rows = [["Currency", cur || null]];
      if (c.fx && c.fx.status !== "euro") {
        rows.push(["Exchange rate", esc(FX.rate(c.fx)) + ` <span class="small">7 Dec 2026</span>`]);
        rows.push(["Favourable?", esc(FX.verdict(c.fx))]);
      }
      const est = `<span class="estimate">Estimate</span>`;
      if (c.budget_eur != null) rows.push(["Daily budget", `${esc(budgetText(c))}${est}<br><span class="small">Mid-range, per person</span>`]);
      if (c.tip) rows.push(["Tipping", `${esc(TIP.text[c.tip])}${est}${c.tip_note ? `<br><span class="small">${esc(c.tip_note)}</span>` : ""}`]);
      return rows;
    } },
    { title: "Health", rows: c => {
      if (!c.vax_high && !c.vax_rec) return [];
      const list = a => (a && a.length ? esc(a.join(", ")) : `<span class="small">—</span>`);
      const rows = [
        ["Required", c.vax_required?.length ? `<strong>${list(c.vax_required)}</strong> <span class="small">certificate</span>` : `<span class="small">None</span>`],
        ["Highly recommended", list(c.vax_high)],
        ["Recommended", list(c.vax_rec)],
      ];
      if (window.CARD_FMT?.air) { if (c.pm25 != null) rows.push(["Air (PM2.5)", CARD_FMT.air(c)]); }
      else if (c.pm25 != null) rows.push(["City air (PM2.5)", `${c.pm25.toFixed(1)} µg/m³ <span class="small">${(c.pm25 / 5).toFixed(1)}× WHO guideline, IQAir 2025</span>`]);
      if (c.malaria) rows.push(["Malaria", c.malaria === "all" ? "Preventive medicine advised throughout" : "Preventive medicine advised in some areas"]);
      rows.push(["", `<span class="small">${c.vax_note ? esc(c.vax_note) + ". " : ""}Routine vaccines (MMR, tetanus, hepatitis B) assumed. Check with a travel doctor.</span>`]);
      return rows;
    } },
    { title: "Practical", rows: c => {
      const rows = [];
      if (c.plugs) {
        rows.push(["Plug types", c.plugs.map(t => `<span class="badge plug">${esc(t)}</span>`).join(" ")]);
        rows.push([window.PLUG_LABEL || "German plug", esc(PLUG.text[c.plug_fit_de] || "No data") + (c.plug_note ? `<div class="estimate-note">${esc(c.plug_note)}</div>` : "")]);
      }
      if (c.voltage) {
        const low = c.voltage < 200;
        rows.push(["Voltage", `${c.voltage} V${c.frequency ? ", " + c.frequency + " Hz" : ""}` +
          (low ? `<br><span class="small">⚠ Low voltage: check your device says 100–240 V</span>` : "")]);
      }
      if (c.drive) rows.push(["Driving", `On the ${c.drive}`]);
      if (c.utc_jan != null) {
        const summer = c.utc_jul !== c.utc_jan ? ` <span class="small">(summer ${TZ.utc(c.utc_jul)})</span>` : "";
        rows.push(["Time zone", `${TZ.utc(c.utc_jan)}${summer}<div class="estimate-note">${(window.TZ_REFS || [[1, "Germany", " (winter)"], [7, "Bangkok", ""]]).map(([h, n, x]) => TZ.diff(c.utc_jan, h, n) + (x || "")).join(" · ")}` +
          `${c.tz_count > 1 ? ` · country spans ${c.tz_count} time zones (capital shown)` : ""}</div>`]);
      }
      if (c.moto) rows.push(["Small scooter", esc(MOTO.text[c.moto]) + ' <span class="estimate">Estimate</span>' +
        `<div class="estimate-note">${c.moto_note ? esc(c.moto_note) + " " : ""}Without the right licence, insurance usually won't pay.</div>`]);
      return rows;
    } },
    { title: "People & culture", rows: c => {
      const langs = c.languages || [];
      const shown = langs.slice(0, 4).join(", ") + (langs.length > 4 ? ` and ${langs.length - 4} more` : "");
      const dots = n => "●".repeat(n) + "○".repeat(5 - n);
      return [
        ["Most spoken", c.main_lang ? esc(c.main_lang) : null],
        ["Official languages", shown ? esc(shown) : null],
        ["Language family", c.lang_family ? esc(c.lang_family) + (c.lang_branch && c.lang_branch !== c.lang_family ? ` <span class="small">(${esc(c.lang_branch)})</span>` : "") : null],
        ["Religion", c.religion ? religionHtml(c) : null],
        ["English", window.CARD_FMT?.english ? CARD_FMT.english(c) : c.english ? esc(ENGLISH[c.english]) + (c.english_score ? ` <span class="small">EF score ${c.english_score}</span>` : c.english_official ? ` <span class="small">official language</span>` : "") : null],
        ["Friendliness", c.friendly ? `<span title="${c.friendly} of 5">${dots(c.friendly)}</span><span class="estimate">Estimate</span>` : null],
      ];
    } },
    { title: "Politics & society", rows: c => [
        ["Democracy (V-Dem)", c.democracy == null ? null : esc(c.democracy.toFixed(2) + " / 1") + ` <span class="small">${REGIME(c.democracy)}</span>`],
        ["Democracy over time", trendHtml("democracy", c) || null],
        ["Corruption (CPI)", c.cpi == null ? null : esc(c.cpi + " / 100") + ` <span class="small">100 = very clean</span>`],
        ["Corruption over time", trendHtml("cpi", c) || null],
        ["Inequality (Gini)", c.gini == null ? null : esc(c.gini.toFixed(1)) + ` <span class="small">${c.gini_year} survey</span>`],
    ] },
    { title: "Economy & population", rows: c => {
      const INCOME = { LIC: "Low income", LMC: "Lower-middle income", UMC: "Upper-middle income", HIC: "High income" };
      const f = (v, fn) => (v == null ? null : esc(fn(v)));
      return [
        ["Population", f(c.population, FMT.pop)],
        ["Population over time", trendHtml("population", c) || null],
        ["Urban population", f(c.urban_pct, FMT.pct)],
        ["Median age", f(c.median_age, v => v.toFixed(1) + " years")],
        ["Aged 65+", f(c.age65_pct, FMT.pct)],
        ["Life expectancy", f(c.life_expectancy, v => v.toFixed(1) + " years")],
        ["GDP per capita", f(c.gdp_pc_usd, FMT.usd)],
        ["GDP per capita over time", trendHtml("gdp_pc", c) || null],
        ["Income group", c.income ? esc(INCOME[c.income] || c.income) : null],
        ["Development (HDI)", f(c.hdi, v => v.toFixed(3) + (v >= 0.8 ? " · very high" : v >= 0.7 ? " · high" : v >= 0.55 ? " · medium" : " · low"))],
        ["Inflation", f(c.inflation_pct, FMT.pct)],
        ["Unemployment", f(c.unemployment_pct, FMT.pct)],
        ["Area", f(c.area_km2, v => FMT.int(v) + " km²")],
      ];
    } },
  ];

  function render(el, c) {
    if (!c) return empty(el);
    const badges = [
      window.PROFILE ? PROFILE.badge(c) : c.visited
        ? `<span class="badge"><span class="sw" style="background:var(--red)"></span>Visited</span>`
        : `<span class="badge">Still to explore</span>`,
    ];
    if (c.risk && c.risk !== "none" && c.risk !== "home") {
      const r = RISK.info[c.risk];
      badges.push(`<span class="badge"><span class="sw" style="background:${r.color}"></span>${r.icon} ${esc(r.label)}</span>`);
    }
    el.innerHTML = `
      <button type="button" class="card-close" aria-label="Close card" title="Close (Esc)">×</button>
      <h2>${c.flag ? c.flag + " " : ""}${esc(c.name)}</h2>
      <p class="sub">${[c.capital && "Capital: " + esc(c.capital), esc(c.subregion || c.region || "")].filter(Boolean).join(" · ")}</p>
      <div class="badges">${badges.join("")}</div>
      ${SECTIONS.map(s => `<h3>${s.title}${fr(s.title)}</h3>${kv(s.rows(c))}`).join("")}
      <h3>Sources${fr("Sources")}</h3><p class="small">${sourcesHtml()}</p>`;
    el.scrollTop = 0;
  }

  // Largest religion, with an expandable breakdown (Pew 2020) and branches
  function religionHtml(c) {
    const b = mainBranch(c);
    const top = (c.religion_mix || []).find(([n]) => n === c.religion);
    const share = top ? Math.round(top[1]) : c.religion_pct;
    const head = `${esc(c.religion)} <span class="small">~${share}%${b ? (b === "Mixed branches" ? ", mixed branches" : `, mostly ${esc(b)}`) : ""}</span>`;
    if (!c.religion_mix || !c.religion_mix.length) return head;
    const branchFor = name => (c.religion_branch && BRANCH_OF[c.religion_branch] === name ? ` <span class="small">(mostly ${esc(c.religion_branch)})</span>` : "");
    const rows = c.religion_mix.map(([n, v]) => `<li><span class="rel-name">${esc(n)}${branchFor(n)}</span>` +
      `<span class="rel-bar"><span style="width:${Math.max(1, v)}%"></span></span><span class="rel-pct">${v < 1 ? "<1" : Math.round(v)}%</span></li>`).join("");
    return `<details class="religion"><summary>${head}</summary><ul>${rows}</ul><span class="small">Pew Research Center, 2020 estimates</span></details>`;
  }

  // ---- Trend charts (card + hover tooltip) -------------------------------
  // Series live in data/history.json (window.HISTORY); TRENDS says how to draw each.
  const TRENDS = {
    democracy: { title: "Democracy", min: 0, max: 1, guides: [0.18, 0.46, 0.68], fmt: v => v.toFixed(2),
      tick: v => String(v).replace(/^0/, ""),
      guideNote: "dotted lines: hybrid (0.18), flawed (0.46), full democracy (0.68)" },
    cpi: { title: "Corruption", min: 0, max: 100, guides: [30, 50, 70], fmt: v => String(v),
      guideNote: "higher = cleaner" },
    gdp_pc: { title: "GDP per capita", min: 0, fmt: v => FMT.usd(v), pct: true },
    population: { title: "Population", min: 0, fmt: v => FMT.pop(v), pct: true },
  };
  function series(key, c) { return window.HISTORY?.series?.[key]?.[c.id] || null; }
  function changeText(key, h) {
    const t = TRENDS[key], [y0, a] = h[0], b = h[h.length - 1][1];
    if (t.pct) { const p = (b / a - 1) * 100; return `${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(0)}% since ${y0}`; }
    const d = b - a;
    return `${d >= 0 ? "+" : "−"}${t.fmt(Math.abs(d))} since ${y0}`;
  }
  // small: no axis labels, for the tooltip
  function chartSvg(key, h, { small = false } = {}) {
    const t = TRENDS[key];
    const W = small ? 170 : 320, H = small ? 40 : 80, L = small ? 2 : 18, R = small ? 4 : 8, T = 5, B = small ? 4 : 16;
    const y0 = h[0][0], y1 = h[h.length - 1][0];
    let max = t.max ?? d3.max(h, d => d[1]) * 1.08, min = t.min ?? 0;
    if (small) {  // the tooltip zooms in on the data so small changes stay visible
      const [lo, hi] = d3.extent(h, d => d[1]), span = Math.max(hi - lo, (t.max ?? hi) * 0.08);
      min = Math.max(t.min ?? -Infinity, lo - span * 0.25); max = Math.min(t.max ?? Infinity, hi + span * 0.25);
    }
    const x = yr => L + (yr - y0) / (y1 - y0 || 1) * (W - L - R);
    const y = v => T + (max - v) / (max - min) * (H - T - B);
    const guides = (t.guides || []).filter(v => v > min && v < max).map(v =>
      `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="trend-guide"/>` +
      (small ? "" : `<text x="${L - 4}" y="${y(v) + 3}" class="trend-tick" text-anchor="end">${t.tick ? t.tick(v) : v}</text>`)).join("");
    const pts = h.map(([yr, v]) => `${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const dots = h.map(([yr, v]) => `<circle cx="${x(yr).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${yr === y1 ? 3 : small ? 0 : 1.6}" class="trend-dot"><title>${yr}: ${esc(t.fmt(v))}</title></circle>`).join("");
    const axis = small ? "" : `<text x="${L}" y="${H - 3}" class="trend-tick">${y0}</text><text x="${W - R}" y="${H - 3}" class="trend-tick" text-anchor="end">${y1}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="${small ? "spark" : ""}" role="img" aria-label="${t.title} ${y0} to ${y1}">${guides}<polyline points="${pts}" class="trend-line"/>${dots}${axis}</svg>`;
  }
  function trendHtml(key, c) {
    const h = series(key, c);
    if (!h || h.length < 2) return "";
    const t = TRENDS[key];
    return `<div class="trend">${chartSvg(key, h)}<span class="small">${changeText(key, h)}${t.guideNote ? " · " + t.guideNote : ""}. Hover a dot for the year.</span></div>`;
  }
  // used by the map tooltip: the trend behind the current colour mode
  function trendTooltip(key, c) {
    const h = key && series(key, c);
    if (!h || h.length < 2) return "";
    return `<div class="tt-trend">${chartSvg(key, h, { small: true })}<span class="tt-value">${h[0][0]}–${h[h.length - 1][0]}: ${changeText(key, h)}</span></div>`;
  }

  // map2 sets window.FR to add French twins to headings, like the homepage
  function fr(t) { return window.FR && window.FR[t] ? ` <span class="fr">${esc(window.FR[t])}</span>` : ""; }

  function sourcesHtml() {
    const list = (window.DATA_META?.sources || []).map(s =>
      `${esc(s.source)}${s.asOf ? ` (${esc(fmtDate(s.asOf))})` : ""}`);
    return ["Map shapes: Natural Earth", ...list].join("<br>");
  }

  function empty(el) {
    const all = Object.values(window.COUNTRIES);
    const n = all.filter(c => c.visited).length;
    el.innerHTML = `
      <div class="empty-state">
        <h2>Click a country</h2>
        <p class="small">Pick a colour mode at the top, then click any country for its card.</p>
        <p class="big">${n} <span class="small">/ ${all.length}</span></p>
        <p class="small">countries visited</p>
      </div>`;
  }

  return { render, esc, kv, SECTIONS, fmtDate, trendTooltip, TRENDS };
})();
