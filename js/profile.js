/* Public version (cestmalte.eu/explore): the visitor's own passports, home country,
   visited countries and wonders. Everything is kept in this browser's localStorage,
   so nothing leaves the device and nothing has to be entered twice.
   Loaded after modes.js and card.js, before app.js; app.js calls PROFILE.apply(). */
window.PROFILE = (() => {
  const KEY = "worldmap.profile.v1";
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  let p;
  try { p = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { p = {}; }
  p = { passports: [], home: null, visited: [], wonders: [], ...p };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } };

  // Public version: only data whose licence allows public (and commercial) reuse.
  // Dropped: Global Peace Index. Swapped: Equaldex -> Wikipedia LGBTQ+ laws, IQAir -> World Bank PM2.5,
  // EF English -> Wikipedia English-speaking population (fields from data/parts/open.json).
  const DROP_MODES = ["peace"];
  const DROP_FIELDS = ["gpi", "gpi_rank", "english", "english_score", "english_official", "lgbt", "lgbt_legal", "lgbt_opinion", "lgbt_borrowed", "pm25"];
  for (let i = MODES.length - 1; i >= 0; i--) if (DROP_MODES.includes(MODES[i].id)) MODES.splice(i, 1);
  const RIGHTS = ["Same-sex relations legal", "Partnerships recognised", "Marriage", "Adoption", "Can serve in the military", "Anti-discrimination law", "Gender identity laws"];
  const EN_KEY = c => c.en_pct >= 80 || (c.en_native && c.en_pct == null) ? "native" : c.en_pct == null ? null
    : c.en_pct >= 50 ? "e50" : c.en_pct >= 25 ? "e25" : c.en_pct >= 10 ? "e10" : "e0";
  const EN_LABEL = { native: "English-speaking country", e50: "Most people (50–80%)", e25: "Many (25–50%)", e10: "Some (10–25%)", e0: "Few (under 10%)" };
  const enText = c => c.english == null ? null : EN_LABEL[c.english] + (c.en_pct != null ? ` · ${Math.round(c.en_pct)}% speak English` : " · official language");
  const swap = (id, patch) => { const m = MODES.find(x => x.id === id); if (m) Object.assign(m, patch); };
  swap("lgbt", {
    label: "LGBTQ+ laws", title: "LGBTQ+ rights in law · Wikipedia",
    legend: [
      { key: "0", label: "75–100: broad rights", color: "var(--div-pos-2)" },
      { key: "1", label: "55–74", color: "var(--div-pos-1)" },
      { key: "2", label: "35–54", color: "var(--div-mid)" },
      { key: "3", label: "15–34", color: "var(--div-neg-1)" },
      { key: "4", label: "Under 15: criminalised", color: "var(--div-neg-3)" },
    ],
    value: c => (c.lgbt == null ? null : `${c.lgbt}/100 · ${[...c.lgbt_rights].filter(x => x === "Y").length} of 7 rights`),
    note: "Wikipedia, LGBTQ rights by country (CC BY-SA 4.0): share of 7 rights in law (legal relations, partnerships, marriage, adoption, military, anti-discrimination, gender identity). Laws only, not public attitudes.",
  });
  swap("air", {
    label: "Air quality", title: "Air pollution (PM2.5) 2023 · World Bank",
    value: c => (c.pm25 == null ? null : `${c.pm25.toFixed(1)} µg/m³ · ${(c.pm25 / 5).toFixed(1)}× the WHO guideline`),
    note: "World Bank, PM2.5 mean annual exposure 2023 (Global Burden of Disease 2023, CC BY 4.0): average for the whole country, including desert dust. Cities and burning seasons can be much worse.",
  });
  swap("english", {
    title: "Share of people who speak English · Wikipedia",
    legend: [
      { key: "native", label: EN_LABEL.native, color: "var(--div-pos-3)" },
      { key: "e50", label: EN_LABEL.e50, color: "var(--div-pos-1)" },
      { key: "e25", label: EN_LABEL.e25, color: "var(--div-mid)" },
      { key: "e10", label: EN_LABEL.e10, color: "var(--div-neg-1)" },
      { key: "e0", label: EN_LABEL.e0, color: "var(--div-neg-3)" },
    ],
    value: enText,
    note: "Wikipedia, List of countries by English-speaking population (CC BY-SA 4.0). Survey years differ a lot by country; treat as rough. English-speaking country = 80%+ speak it, or it's the main/official language.",
  });
  window.CARD_FMT = {
    lgbt: c => `${c.lgbt}/100 <span class="small">${RIGHTS.filter((_, i) => c.lgbt_rights[i] === "Y").join(", ") || "none of the 7 rights"}</span>`,
    air: c => `${c.pm25.toFixed(1)} µg/m³ <span class="small">${(c.pm25 / 5).toFixed(1)}× WHO guideline, World Bank 2023</span>`,
    english: c => (c.english ? enText(c) : null),
  };

  let C = {}, VISA_ALL = null, WONDERS = [];
  const EXTRA = { HKG: "Hong Kong", MAC: "Macao" };   // passports/destinations that aren't separate countries
  const TOKEN = { F: "visa free", T: "eta", A: "visa on arrival", E: "e-visa", V: "visa required", N: "no admission", H: "home" };
  const nameOf = id => C[id]?.name || EXTRA[id] || id;
  let DEMONYM = {};
  const ppName = id => `${DEMONYM[id] || nameOf(id)} passport`;
  const flagOf = id => C[id]?.flag || (id === "HKG" ? "🇭🇰" : id === "MAC" ? "🇲🇴" : "");

  // ---- visa --------------------------------------------------------------
  function visaFor(pp, dest) {
    if (!VISA_ALL || !VISA_ALL.p[pp]) return null;
    const t = VISA_ALL.p[pp][VISA_ALL.idx[dest]];
    if (t == null) return null;
    return typeof t === "number" ? { status: "visa free", days: t } : { status: TOKEN[t] };
  }

  // ---- plugs: does the visitor's own plug fit? ----------------------------
  // Euro homes keep the researched rating (with traveller corrections); others get a socket-type rule.
  const ACCEPTS = { A: ["A", "B"], G: ["G"], I: ["I"], D: ["D"], M: ["M"], J: ["J"], L: ["L"], N: ["N"], H: ["H"], O: ["O"], K: ["K"], B: ["B"] };
  function homePlug(h) {
    if (!h?.plugs) return null;
    if (h.plug_fit_de === "yes") return "C/F";
    return ["G", "I", "A", "B", "D", "M", "J", "L", "N", "H", "O", "K"].find(t => h.plugs.includes(t)) || null;
  }
  function plugFit(plug, c) {
    if (!c.plugs || !plug) return null;
    const ok = ACCEPTS[plug] || [plug];
    const n = c.plugs.filter(t => ok.includes(t)).length;
    return n === c.plugs.length ? "yes" : n ? "hit" : "adapter";
  }

  // ---- money: everything relative to the home currency --------------------
  const fxOf = c => (c?.fx && c.fx.rate ? { rate: c.fx.rate, avg: c.fx.avg ?? c.fx.rate, code: c.fx.code } : null);

  function apply(COUNTRIES, wonders, BASE) {
    C = COUNTRIES; WONDERS = wonders;
    Object.values(C).forEach(c => {
      DROP_FIELDS.forEach(f => delete c[f]);
      if (c.lgbt_wiki != null) c.lgbt = c.lgbt_wiki;
      if (c.pm25_wb != null) c.pm25 = c.pm25_wb;
      const k = EN_KEY(c); if (k) c.english = k;
    });
    const visitedW = new Set(p.wonders);
    WONDERS.forEach(w => { w.visited = visitedW.has(w.name); });
    return Promise.all([d3.json(BASE + "data/visa-all.json").catch(() => null), d3.json(BASE + "data/demonyms.json").catch(() => ({}))]).then(([v, dm]) => {
      DEMONYM = dm || {};
      if (v) { VISA_ALL = v; v.idx = Object.fromEntries(v.dest.map((d, i) => [d, i])); }
      configure();
    });
  }

  function configure() {
    const pps = p.passports.filter(Boolean);
    const home = C[p.home] || C[pps[0]] || null;

    // Visa fields on every country, read by the modes and the card
    for (const c of Object.values(C)) {
      delete c.visa_de; delete c.visa_pl; delete c.visa_de_sub; delete c.visa_pl_sub;
      delete c.moto; delete c.moto_note;   // the scooter estimate only fits a German licence
      pps.forEach((pp, i) => {
        c[`visa_p${i}`] = visaFor(pp, c.id);
        if (c.id === "CHN") c[`visa_p${i}_sub`] = ["HKG", "MAC"].map(d => ({ name: EXTRA[d], ...(visaFor(pp, d) || { status: "unknown" }) }));
      });
    }
    window.PASSPORT_ROWS = pps.map((pp, i) => [`p${i}`, `${flagOf(pp)} ${ppName(pp).replace(/ passport$/, "")}`]);

    // Modes: replace Malte's passports with the visitor's, drop the German-licence scooter mode
    for (let i = MODES.length - 1; i >= 0; i--) if (/^visa-|^moto$/.test(MODES[i].id)) MODES.splice(i, 1);
    const visaModes = (pps.length ? pps : [null]).map((pp, i) => ({
      id: `visa-p${i}`,
      label: pp ? ppName(pp) : "Choose your passport",
      title: pp ? `Visa · ${flagOf(pp)} ${ppName(pp)}` : "Visa · choose your passport in Settings",
      legend: VISA.legend,
      classify: c => VISA.key(c[`visa_p${i}`]),
      value: c => (pp ? VISA.text(c[`visa_p${i}`]) : "Choose your passport in Settings"),
      filterable: true,
      note: "Tourist stays, from Wikipedia (CC BY-SA). Check official sources before travel.",
    }));
    MODES.splice(0, 0, ...visaModes);  // visa first: the default view

    const visited = MODES.find(m => m.id === "visited");
    visited.title = "Where you've been";
    visited.note = "Open a country and tap “Mark as visited”. Your list stays on this device.";

    // Plugs
    const plug = homePlug(home);
    const plugs = MODES.find(m => m.id === "plugs");
    if (home && plug && plug !== "C/F") {
      for (const c of Object.values(C)) { c.plug_fit_de = plugFit(plug, c); delete c.plug_note; }
      PLUG.text = {
        yes: "Fits: every socket type here takes your plug",
        hit: "Hit and miss: some sockets fit, bring an adapter",
        adapter: "Adapter needed",
      };
      plugs.legend = plugs.legend.filter(l => l.key !== "mostly");
      plugs.note = `Your plug: type ${plug} (from ${nameOf(home.id)}). Estimate from the socket types each country uses (IEC list). Low voltage (100–127 V) is flagged on the card.`;
    }
    plugs.label = "Plugs";
    plugs.title = home ? `Do plugs from ${nameOf(home.id)} fit?` : "Do your plugs fit?";
    window.PLUG_LABEL = plug ? `Your plug (${plug})` : "Your plug";

    // Time zone vs. home
    const tz = MODES.find(m => m.id === "timezone");
    const ref = home?.utc_jan ?? 0, refName = home ? nameOf(home.id) : "UTC";
    tz.label = "Time difference";
    tz.title = `Time difference to ${refName} (January)`;
    const base = tz.classify;
    tz.classify = c => (c.utc_jan == null ? null : base({ utc_jan: c.utc_jan - ref + 1 }));
    tz.value = c => (c.utc_jan == null ? null : `${TZ.utc(c.utc_jan)} · ${TZ.diff(c.utc_jan, ref, refName)}`);
    window.TZ_REFS = [[ref, refName, " (in January)"]];

    // Money: exchange rate and budget in the home currency
    const hfx = fxOf(home);
    if (hfx && hfx.code !== "EUR") {
      const code = hfx.code;
      for (const c of Object.values(C)) {
        const f = c.fx;
        if (!f) continue;
        if (f.code === code) { c.fx = { status: "euro", code, rate: 1 }; continue; }
        const cf = fxOf(c) || { rate: 1, avg: 1, code: "EUR" };
        const rate = cf.rate / hfx.rate, avg = cf.avg / hfx.avg;
        c.fx = { ...f, code: cf.code, rate, avg, change: rate / avg - 1, status: f.status === "euro" ? undefined : f.status,
          basis: "usual rate" };
        if (home.fx.status === "high-inflation") c.fx.status = "high-inflation", c.fx.inflation = home.fx.inflation;
      }
      const fxm = MODES.find(m => m.id === "fx");
      fxm.title = `${code} vs. usual rate`;
      fxm.legend = fxm.legend.map(l => (l.key === "euro" ? { ...l, label: `Uses the ${code}` } : l));
      fxm.note = `Your ${code} today vs. its usual rate (5-year or since-2024 average, via the euro). Rates of 7 Dec 2026.`;
      FX.rate = f => {
        const r = f.rate, d = r >= 100 ? 0 : r >= 10 ? 1 : r >= 1 ? 2 : 4;
        return `1 ${code} = ${r.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })} ${f.code}`;
      };
      const verdict = FX.verdict;
      FX.verdict = f => (f?.status === "euro" ? `Uses the ${code}` : verdict(f).replace(/^Euro /, `Your ${code} `));
      // budgets: local currency, € and the home currency
      const conv = eur => money(eur * hfx.rate, code);
      window.budgetText = c => {
        if (c.budget_eur == null) return null;
        const local = c.budget_local && c.budget_local.code !== code ? money(c.budget_local.amount, c.budget_local.code) + " · " : "";
        return `${local}${conv(c.budget_eur)} (€${c.budget_eur})`;
      };
      const b = MODES.find(m => m.id === "budget");
      const cuts = [45, 65, 100, 150];
      b.legend = b.legend.map((l, i) => ({ ...l, label: i === 0 ? `Under ${conv(cuts[0])}` : i === 4 ? `Over ${conv(cuts[3])}` : `${conv(cuts[i - 1])} – ${conv(cuts[i])}` }));
      b.value = c => (c.budget_eur == null ? null : `${conv(c.budget_eur)} (€${c.budget_eur}) per day`);
    }
    // the card's own country is "home"
    for (const c of Object.values(C)) if (c.risk === "home") c.risk = "none";
  }

  function groups(GROUPS) {
    return GROUPS.map(([g, ids]) => {
      if (g === "My travels") return ["Your travels", ids];
      if (g === "Entry") return [g, MODES.filter(m => m.id.startsWith("visa-p")).map(m => m.id)];
      return [g, ids.filter(i => i !== "moto" && !DROP_MODES.includes(i))];
    });
  }

  // ---- visited ------------------------------------------------------------
  function badge(c) {
    return c.visited
      ? `<button type="button" class="badge visit-toggle on" data-id="${c.id}" title="Tap to undo"><span class="sw" style="background:var(--red)"></span>Visited ✓</button>`
      : `<button type="button" class="badge visit-toggle" data-id="${c.id}">＋ Mark as visited</button>`;
  }
  function setVisited(ids) {
    p.visited = [...new Set(ids)].filter(id => C[id]);
    for (const c of Object.values(C)) c.visited = p.visited.includes(c.id);
    save();
    window.APP?.refresh();
    updateYou();
  }
  document.addEventListener("click", ev => {
    const b = ev.target.closest(".visit-toggle");
    if (!b) return;
    const id = b.dataset.id;
    setVisited(p.visited.includes(id) ? p.visited.filter(x => x !== id) : [...p.visited, id]);
  });
  function toggleWonder(w) {
    w.visited = !w.visited;
    p.wonders = WONDERS.filter(x => x.visited).map(x => x.name);
    save();
  }

  // ---- settings dialog ------------------------------------------------------
  function options(selected, { blank } = {}) {
    const ids = [...Object.keys(C).filter(id => VISA_ALL?.p[id] || !VISA_ALL), ...Object.keys(EXTRA).filter(id => VISA_ALL?.p[id])];
    ids.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    return (blank ? `<option value="">${blank}</option>` : `<option value="" disabled ${selected ? "" : "selected"}>Choose…</option>`) +
      ids.map(id => `<option value="${id}" ${id === selected ? "selected" : ""}>${esc(nameOf(id))}</option>`).join("");
  }
  function homeOptions(selected) {
    return `<option value="">Same as my passport</option>` + Object.values(C).sort((a, b) => a.name.localeCompare(b.name))
      .map(c => `<option value="${c.id}" ${c.id === selected ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  }
  function openSettings(first = false) {
    let dlg = document.getElementById("settings");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "settings"; document.body.appendChild(dlg); }
    dlg.innerHTML = `
      <form method="dialog" class="settings">
        <h2>${first ? "Welcome! Set up your map" : "Your settings"}</h2>
        <p class="small">Saved on this device only. No account, nothing is sent anywhere.</p>
        <label>Your passport<select name="pp0" required>${options(p.passports[0])}</select></label>
        <label>Second passport <span class="small">(optional)</span><select name="pp1">${options(p.passports[1], { blank: "None" })}</select></label>
        <label>Home country <span class="small">(for plugs, time difference and currency)</span><select name="home">${homeOptions(p.home && p.home !== p.passports[0] ? p.home : "")}</select></label>
        <div class="settings-visited">
          <p><strong>${p.visited.length}</strong> countries marked as visited.
          ${p.visited.length ? `<button type="button" class="link" data-act="share">Copy a link to my list</button> · <button type="button" class="link" data-act="clear">Clear list</button>` : "Open any country and tap “Mark as visited”."}</p>
          <p class="small" data-msg></p>
        </div>
        <div class="settings-actions">
          ${first ? "" : `<button type="button" class="btn" data-act="cancel">Cancel</button>`}
          <button type="submit" class="btn primary" value="save">Save</button>
        </div>
      </form>`;
    const f = dlg.querySelector("form");
    f.onsubmit = ev => {
      ev.preventDefault();
      const pp0 = f.pp0.value, pp1 = f.pp1.value;
      if (!pp0) { f.pp0.focus(); return; }
      const next = { passports: [pp0, pp1 && pp1 !== pp0 ? pp1 : null].filter(Boolean), home: f.home.value || (C[pp0] ? pp0 : "CHN") };
      const changed = JSON.stringify(next) !== JSON.stringify({ passports: p.passports, home: p.home });
      Object.assign(p, next);
      save();
      dlg.close();
      if (changed) location.reload();
    };
    dlg.querySelectorAll("[data-act]").forEach(b => b.onclick = async () => {
      const act = b.dataset.act, msg = dlg.querySelector("[data-msg]");
      if (act === "cancel") dlg.close();
      if (act === "clear") { setVisited([]); openSettings(); }
      if (act === "share") {
        const url = location.origin + location.pathname + "#visited=" + p.visited.join(".");
        try { await navigator.clipboard.writeText(url); msg.textContent = "Link copied. Whoever opens it can add your list to theirs."; }
        catch { msg.textContent = url; }
      }
    });
    dlg.oncancel = ev => { if (first) ev.preventDefault(); };
    if (!dlg.open) dlg.showModal();
  }

  // header button shows the chosen passport
  function updateYou() {
    const b = document.getElementById("you");
    if (!b) return;
    const pp = p.passports[0];
    b.innerHTML = pp ? `${flagOf(pp)} <span>${p.visited.length} visited</span>` : "Set up";
    b.title = "Your passport, home country and visited list";
  }

  // a shared visited list arrives as #visited=AAA.BBB
  function checkImport() {
    const m = location.hash.match(/visited=([A-Z.]+)/);
    if (!m) return;
    const ids = m[1].split(".").filter(id => C[id]);
    history.replaceState(null, "", location.pathname);
    if (!ids.length) return;
    const bar = document.createElement("div");
    bar.className = "import-bar";
    bar.innerHTML = `<span>Someone shared a list of <strong>${ids.length}</strong> visited countries.</span>
      <button class="btn primary" data-a="add">Add to mine</button><button class="btn" data-a="replace">Replace mine</button><button class="btn" data-a="no">Ignore</button>`;
    document.body.appendChild(bar);
    bar.onclick = ev => {
      const a = ev.target.dataset.a;
      if (!a) return;
      if (a === "add") setVisited([...p.visited, ...ids]);
      if (a === "replace") setVisited(ids);
      bar.remove();
    };
  }

  // registered before app.js's own hashchange listener, which rewrites the hash
  window.addEventListener("hashchange", () => { if (Object.keys(C).length) checkImport(); });

  // after app.js has drawn the map
  // Easter egg (New 7 Wonders) on phones: no "7" key, so press and hold the Travel Atlas logo.
  function eggOnLogo() {
    const logo = document.querySelector(".topbar .logo"), egg = document.getElementById("egg");
    if (!logo || !egg) return;
    let timer = null, fired = false;
    const stop = () => { clearTimeout(timer); timer = null; };
    logo.addEventListener("pointerdown", () => { fired = false; timer = setTimeout(() => { fired = true; egg.click(); navigator.vibrate?.(30); }, 700); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(t => logo.addEventListener(t, stop));
    logo.addEventListener("click", ev => { if (fired) { ev.preventDefault(); fired = false; } });
    logo.addEventListener("contextmenu", ev => ev.preventDefault());
    logo.style.webkitTouchCallout = "none";
    logo.style.userSelect = "none";
  }

  // ...or search for the wonders: "7 wonders", "seven wonders", "wonders".
  function eggInSearch() {
    const search = document.getElementById("search"), egg = document.getElementById("egg");
    if (!search || !egg) return;
    search.addEventListener("input", () => {
      if (/^\s*(7|seven)?\s*wonders?\s*$/i.test(search.value)) {
        search.value = ""; search.blur();
        if (document.querySelector(".wonders")?.style.display === "none") egg.click();
      }
    });
  }

  function ready() {
    eggOnLogo();
    eggInSearch();
    (window.DATA_META?.sources || []).forEach(src => {
      src.source = src.source.split("; ").filter(x => !/^(EF EPI|Global Peace Index|Equaldex|IQAir)/.test(x)).join("; ");
    });
    updateYou();
    document.getElementById("you")?.addEventListener("click", () => openSettings());
    checkImport();
    if (!p.passports.length) openSettings(true);
  }

  return {
    visited: () => p.visited.slice(),
    apply, groups, badge, toggleWonder, ready, openSettings,
  };
})();
