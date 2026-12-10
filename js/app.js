/* World map: drawing, zoom, hover, selection, legend. Data-agnostic:
   everything country-specific comes from data/*.json and js/modes.js. */
(async function () {
  const BASE = window.MAP_BASE || "";  // map2 lives elsewhere and loads data from /map/
  const [topo, entities, visited, countryData, WONDERS] = await Promise.all([
    d3.json(BASE + "data/world.topo.json"),
    d3.json(BASE + "data/entities.json"),
    d3.json(BASE + "data/visited.json"),
    d3.json(BASE + "data/countries.json").catch(() => ({})),
    d3.json(BASE + "data/wonders.json").catch(() => []),
  ]);

  // ---- data model -------------------------------------------------------
  const visitedSet = new Set(visited);
  const COUNTRIES = {};
  for (const e of entities) {
    COUNTRIES[e.id] = { ...e, ...(countryData.countries?.[e.id] || {}), visited: visitedSet.has(e.id) };
  }
  window.COUNTRIES = COUNTRIES;
  window.DATA_META = countryData.meta || null;
  // yearly series for trend charts; loaded in the background so the map shows at once
  d3.json(BASE + "data/history.json").then(h => {
    window.HISTORY = h;
    if (state.selected) Card.render(cardEl, COUNTRIES[state.selected]);
  }).catch(() => {});

  const shapes = topojson.feature(topo, topo.objects[Object.keys(topo.objects)[0]]).features;

  // ---- elements ---------------------------------------------------------
  const svg = d3.select("#map");
  const tooltip = document.getElementById("tooltip");
  const cardEl = document.getElementById("card");
  const legendEl = document.getElementById("legend");
  const modeSelect = document.getElementById("mode");
  const visitedToggle = document.getElementById("visited-toggle");
  const search = document.getElementById("search");

  const state = { mode: MODES[0], selected: null, highlight: null, showVisited: false, k: 1, trip: {} };

  // ---- projection & layers ---------------------------------------------
  const defs = svg.append("defs");
  defs.append("pattern").attr("id", "hatch-visited").attr("patternUnits", "userSpaceOnUse")
    .attr("width", 5).attr("height", 5).attr("patternTransform", "rotate(45)")
    .append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 5)
    .attr("stroke", "var(--ink)").attr("stroke-width", 1.2).attr("stroke-opacity", .35);
  const nd = defs.append("pattern").attr("id", "hatch-nodata").attr("patternUnits", "userSpaceOnUse")
    .attr("width", 4).attr("height", 4).attr("patternTransform", "rotate(45)");
  nd.append("rect").attr("width", 4).attr("height", 4).attr("fill", "var(--land-empty)");
  nd.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 4)
    .attr("stroke", "var(--rule)").attr("stroke-width", 1);

  const g = svg.append("g");
  const projection = d3.geoEqualEarth();
  const path = d3.geoPath(projection);
  const sphere = g.append("path").datum({ type: "Sphere" }).attr("class", "sphere");
  const graticule = g.append("path").datum(d3.geoGraticule10()).attr("class", "graticule");
  const countryLayer = g.append("g");
  const hatchLayer = g.append("g").attr("class", "visited-hatch");
  const dotLayer = g.append("g");
  const wonderLayer = g.append("g").attr("class", "wonders").style("display", "none");

  const countryPaths = countryLayer.selectAll("path").data(shapes).join("path")
    .attr("class", d => "country" + (d.properties.id ? " clickable" : " inactive"))
    .attr("data-id", d => d.properties.id);

  const hatchPaths = hatchLayer.selectAll("path")
    .data(shapes.filter(d => d.properties.id && COUNTRIES[d.properties.id].visited)).join("path")
    .attr("fill", "url(#hatch-visited)");

  function layout() {
    const { width, height } = svg.node().getBoundingClientRect();
    // fit to the inhabited world (Antarctica would waste a third of the height)
    const land = { type: "FeatureCollection", features: shapes.filter(d => d.properties.part !== "ATA") };
    projection.fitExtent([[16, 16], [width - 16, height - 16]], land);
    sphere.attr("d", path);
    graticule.attr("d", path);
    countryPaths.attr("d", path);
    hatchPaths.attr("d", path);
    buildDots();
    placeWonders();
  }

  // Tiny countries get a clickable dot (DESIGN.md §5)
  let dots;
  function buildDots() {
    const areaById = d3.rollup(shapes.filter(d => d.properties.id), v => d3.sum(v, s => path.area(s)), d => d.properties.id);
    const mainShape = new Map(shapes.filter(d => d.properties.id && d.properties.part === d.properties.id).map(d => [d.properties.id, d]));
    const tiny = [...areaById].filter(([id, a]) => a < 25 && mainShape.has(id)).map(([id]) => {
      const f = mainShape.get(id);
      // centroid of the largest polygon, so island groups get a sensible spot
      let geom = f.geometry;
      if (geom.type === "MultiPolygon") {
        const best = d3.greatest(geom.coordinates, c => d3.geoArea({ type: "Polygon", coordinates: c }));
        geom = { type: "Polygon", coordinates: best };
      }
      return { id, area: areaById.get(id), xy: projection(d3.geoCentroid(geom)) };
    });
    dots = dotLayer.selectAll("circle").data(tiny, d => d.id).join("circle")
      .attr("class", "dot").attr("data-id", d => d.id)
      .attr("cx", d => d.xy[0]).attr("cy", d => d.xy[1]);
    sizeDots();
    bindEvents(dots);
    paint();
  }
  // dots shrink with zoom and disappear once the real shape is big enough to click
  function sizeDots() {
    if (dots) dots.attr("r", 3.5 / state.k).style("display", d => d.area * state.k * state.k > 60 ? "none" : null);
    if (stars) stars.attr("transform", d => `translate(${d.xy}) scale(${1 / state.k})`);
  }

  // ---- easter egg: the New Seven Wonders (press 7) ------------------------
  let stars;
  const starPath = d3.symbol(d3.symbolStar, 170)();
  function placeWonders() {
    WONDERS.forEach(w => { w.xy = projection([w.lon, w.lat]); });
    stars = wonderLayer.selectAll("path").data(WONDERS).join("path")
      .attr("class", d => "wonder" + (d.visited ? " seen" : "")).attr("d", starPath)
      .on("mousemove", (ev, d) => {
        ev.stopPropagation();
        tooltip.innerHTML = `<strong>${Card.esc(d.name)}</strong> <span class="tt-value">(${Card.esc(COUNTRIES[d.country].name)})</span><br>` +
          `<span class="tt-value">${d.visited ? "✓ Been there" : "Still to explore"}</span>`;
        const box = svg.node().getBoundingClientRect();
        tooltip.style.left = (ev.clientX - box.left + 14) + "px";
        tooltip.style.top = (ev.clientY - box.top + 14) + "px";
        tooltip.hidden = false;
        setHover(null);
      })
      .on("mouseleave", () => { tooltip.hidden = true; })
      .on("click", (ev, d) => { ev.stopPropagation(); select(d.country); });
    sizeDots();
  }
  const wonderNote = document.getElementById("wonder-note");
  function toggleWonders(on = wonderLayer.style("display") === "none") {
    wonderLayer.style("display", on ? null : "none");
    const n = WONDERS.filter(w => w.visited).length;
    wonderNote.innerHTML = `<strong>✦ New Seven Wonders</strong> · ${n} of ${WONDERS.length} visited` +
      `<span>${WONDERS.filter(w => !w.visited).map(w => Card.esc(w.name)).join(" and ")} still to go. Press 7 to hide.</span>`;
    wonderNote.hidden = !on;
  }
  document.getElementById("egg").onclick = () => toggleWonders();

  // ---- zoom -------------------------------------------------------------
  const zoom = d3.zoom().scaleExtent([1, 16]).on("zoom", ev => {
    state.k = ev.transform.k;
    g.attr("transform", ev.transform);
    sizeDots();
    // keep hatch stripes the same on-screen size at any zoom
    const inv = 1 / ev.transform.k;
    defs.selectAll("pattern").attr("patternTransform", `rotate(45) scale(${inv})`);
  });
  svg.call(zoom).on("dblclick.zoom", null);
  document.getElementById("zoom-in").onclick = () => svg.transition().call(zoom.scaleBy, 1.6);
  document.getElementById("zoom-out").onclick = () => svg.transition().call(zoom.scaleBy, 1 / 1.6);
  document.getElementById("zoom-reset").onclick = () => svg.transition().call(zoom.transform, d3.zoomIdentity);

  function zoomTo(id) {
    const fs = shapes.filter(d => d.properties.id === id && d.properties.part === id);
    if (!fs.length) return;
    const { width, height } = svg.node().getBoundingClientRect();
    const [[x0, y0], [x1, y1]] = path.bounds({ type: "FeatureCollection", features: fs });
    const k = Math.min(8, 0.5 / Math.max((x1 - x0) / width, (y1 - y0) / height));
    svg.transition().duration(600).call(zoom.transform,
      d3.zoomIdentity.translate(width / 2, height / 2).scale(Math.max(1, k)).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
  }

  // ---- colouring --------------------------------------------------------
  function colorFor(id) {
    if (!id) return null;
    const key = state.mode.classify(COUNTRIES[id]);
    if (key == null) return "url(#hatch-nodata)";
    const item = state.mode.legend.find(l => l.key === key);
    return item ? item.color : "var(--cat-other)";
  }
  function matches(c) {
    return state.mode.matches ? state.mode.matches(c, state.highlight) : state.mode.classify(c) === state.highlight;
  }
  // dimmed = fails the legend highlight or the trip finder
  function isDimmed(c) {
    return (state.highlight != null && !matches(c)) || !Trip.passes(c);
  }
  const expanded = new Set();  // legend rows opened into sub-rows (religion branches)
  function paint() {
    countryPaths.filter(d => d.properties.id).style("fill", d => colorFor(d.properties.id))
      .classed("dimmed", d => isDimmed(COUNTRIES[d.properties.id]));
    if (dots) dots.style("fill", d => colorFor(d.id))
      .classed("dimmed", d => isDimmed(COUNTRIES[d.id]));
    hatchLayer.style("display", state.showVisited && state.mode.showVisitedToggle !== false ? null : "none");
    countryPaths.classed("selected", d => d.properties.id && d.properties.id === state.selected);
    if (dots) dots.classed("selected", d => d.id === state.selected);
    // draw the selected country on top so its outline is not hidden by neighbours
    countryPaths.filter(".selected").raise();
    renderLegend();
  }

  function renderLegend() {
    const m = state.mode;
    const counts = d3.rollup(Object.values(COUNTRIES), v => v.length, c => m.classify(c));
    const items = m.legend.map(l => {
      const kids = m.children ? m.children(l.key) : [];
      const open = expanded.has(l.key);
      const toggle = kids.length ? `<button class="expand" data-parent="${Card.esc(l.key)}" aria-expanded="${open}" title="Show branches">${open ? "▾" : "▸"}</button>` : "";
      const row = `
      <li class="${m.filterable ? "clickable" : ""} ${state.highlight === l.key ? "active" : ""}" data-key="${Card.esc(l.key)}">
        <span class="sw" style="background:${l.color}"></span>${Card.esc(l.label)}${toggle}
        <span class="count">${counts.get(l.key) || 0}</span></li>`;
      const sub = open ? kids.map(k => `
      <li class="sub clickable ${state.highlight === k.key ? "active" : ""}" data-key="${Card.esc(k.key)}">${Card.esc(k.label)}<span class="count">${k.count}</span></li>`).join("") : "";
      return row + sub;
    }).join("");
    const nodata = counts.get(null) || counts.get(undefined) || 0;
    legendEl.innerHTML = `<h2>${Card.esc(m.title)}</h2><ul>${items}
      ${nodata ? `<li><span class="sw" style="background:repeating-linear-gradient(45deg,var(--rule) 0 1px,var(--land-empty) 1px 4px)"></span>No data<span class="count">${nodata}</span></li>` : ""}
      </ul>${m.note ? `<p class="note">${m.note}</p>` : ""}${m.filterable ? `<p class="note">Click a row to highlight it.</p>` : ""}`;
    legendEl.querySelectorAll("button.expand").forEach(b => b.onclick = ev => {
      ev.stopPropagation();
      const k = b.dataset.parent;
      expanded.has(k) ? expanded.delete(k) : expanded.add(k);
      renderLegend();
    });
    if (m.filterable) legendEl.querySelectorAll("li.clickable").forEach(li => li.onclick = () => {
      state.highlight = state.highlight === li.dataset.key ? null : li.dataset.key;
      paint();
      writeHash();
    });
  }

  // ---- interaction ------------------------------------------------------
  function idOf(d) { return d.properties ? d.properties.id : d.id; }
  function setHover(id) {
    countryPaths.classed("hover", d => id && d.properties.id === id);
    if (dots) dots.classed("hover", d => d.id === id);
  }
  function bindEvents(sel) {
    sel.on("mousemove", (ev, d) => {
      const id = idOf(d);
      if (!id) { tooltip.hidden = true; setHover(null); return; }
      const c = COUNTRIES[id];
      const part = d.properties && d.properties.part !== id ? ` <span class="tt-value">(${Card.esc(d.properties.partName)})</span>` : "";
      tooltip.innerHTML = `<strong>${Card.esc(c.name)}</strong>${part}<br><span class="tt-value">${Card.esc(state.mode.value(c) ?? "No data")}</span>` +
        Card.trendTooltip(state.mode.trend, c);
      const box = svg.node().getBoundingClientRect();
      tooltip.style.left = (ev.clientX - box.left + 14) + "px";
      tooltip.style.top = (ev.clientY - box.top + 14) + "px";
      tooltip.hidden = false;
      setHover(id);
    }).on("mouseleave", () => { tooltip.hidden = true; setHover(null); })
      .on("click", (ev, d) => { const id = idOf(d); if (id) select(id); });
  }
  bindEvents(countryPaths);

  function select(id, { zoomIn = false } = {}) {
    state.selected = id;
    // the sidebar only shows while a country is selected; the map takes the full width otherwise
    if (cardEl.hidden !== !id) { cardEl.hidden = !id; layout(); }
    if (id) { Card.render(cardEl, COUNTRIES[id]); cardEl.scrollTop = 0; }
    paint();
    if (zoomIn && id) zoomTo(id);
    writeHash();
  }
  svg.on("click", ev => { if (ev.target === svg.node() || ev.target.classList.contains("sphere")) select(null); });

  // Mode picker
  const GROUPS = [
    ["My travels", ["visited"]],
    ["Getting in", ["visa-de", "visa-pl"]],
    ["Safety & health", ["risk", "peace", "lgbt", "vaccines", "malaria", "air"]],
    ["Weather", ["weather", "sun"]],
    ["Money & costs", ["budget", "fx", "tipping", "inflation"]],
    ["On the ground", ["plugs", "drive", "moto", "english", "timezone"]],
    ["People & culture", ["religion", "langfamily", "friendly"]],
    ["Politics & society", ["democracy", "corruption", "gini"]],
    ["Economy & development", ["hdi", "gdp", "urban"]],
    ["Population", ["population", "age", "life"]],
  ];
  // modes with a yearly series get a small trend chart in the tooltip
  const TREND_OF = { democracy: "democracy", corruption: "cpi", gdp: "gdp_pc", population: "population" };
  MODES.forEach(m => { if (TREND_OF[m.id]) m.trend = TREND_OF[m.id]; });
  const byId = new Map(MODES.map(m => [m.id, m]));
  const grouped = new Set(GROUPS.flatMap(g => g[1]));
  modeSelect.innerHTML = GROUPS.map(([g, ids]) => `<optgroup label="${g}">${ids.filter(i => byId.has(i))
    .map(i => `<option value="${i}">${Card.esc(byId.get(i).label)}</option>`).join("")}</optgroup>`).join("") +
    MODES.filter(m => !grouped.has(m.id)).map(m => `<option value="${m.id}">${Card.esc(m.label)}</option>`).join("");
  modeSelect.onchange = () => setMode(modeSelect.value);
  function setMode(id) {
    state.mode = MODES.find(m => m.id === id) || MODES[0];
    state.highlight = null;
    modeSelect.value = state.mode.id;
    document.getElementById("visited-toggle-wrap").classList.toggle("disabled", state.mode.showVisitedToggle === false);
    monthWrap.hidden = !state.mode.monthly;
    paint();
    writeHash();
  }
  // Month picker for the weather modes
  const monthWrap = document.getElementById("month-wrap");
  const monthSelect = document.getElementById("month");
  monthSelect.innerHTML = MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join("");
  monthSelect.value = MONTH;
  monthSelect.onchange = () => {
    window.MONTH = Number(monthSelect.value);
    Trip.render();
    paint();
    if (state.selected) Card.render(cardEl, COUNTRIES[state.selected]);
    writeHash();
  };
  visitedToggle.onchange = () => { state.showVisited = visitedToggle.checked; paint(); };

  // Search
  const byName = new Map(Object.values(COUNTRIES).map(c => [c.name.toLowerCase(), c.id]));
  document.getElementById("country-list").innerHTML = Object.values(COUNTRIES)
    .sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${Card.esc(c.name)}">`).join("");
  search.addEventListener("change", () => {
    const id = byName.get(search.value.trim().toLowerCase());
    if (id) { select(id, { zoomIn: true }); search.value = ""; search.blur(); }
  });
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape") select(null);
    if (ev.key === "7" && document.activeElement !== search) toggleWonders();
    if (ev.key === "/" && document.activeElement !== search) { ev.preventDefault(); search.focus(); }
  });

  // URL hash keeps mode + country, so a view can be bookmarked
  function writeHash() {
    const p = new URLSearchParams();
    p.set("mode", state.mode.id);
    if (state.mode.monthly) p.set("m", MONTH + 1);
    if (state.selected) p.set("c", state.selected);
    if (state.highlight != null) p.set("hl", state.highlight);
    for (const [k, v] of Object.entries(state.trip)) if (v) p.set("t_" + k, v);
    history.replaceState(null, "", "#" + p.toString());
  }
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    const m = Number(p.get("m"));
    if (m >= 1 && m <= 12) { window.MONTH = m - 1; monthSelect.value = MONTH; }
    setMode(p.get("mode") || MODES[0].id);
    state.trip = {};
    for (const [k, v] of p) if (k.startsWith("t_") && Trip.FILTERS[k.slice(2)]) state.trip[k.slice(2)] = v;
    Trip.sync();
    if (p.has("hl")) { state.highlight = p.get("hl"); paint(); }
    const c = p.get("c");
    select(COUNTRIES[c] ? c : null, { zoomIn: !!COUNTRIES[c] });
  }

  // ---- Trip finder: combine conditions, dim every country that fails one --
  const Trip = (() => {
    const panel = document.getElementById("trip");
    const btn = document.getElementById("trip-btn");
    const temp = c => CLIMATE.temp(c);
    const FILTERS = {
      visa: { label: "Visa (German passport)", options: [
        ["", "Any"], ["free", "Visa-free only"], ["easy", "Visa-free, ETA or on arrival"], ["evisa", "Anything but an embassy visa"]],
        test: (c, v) => { const k = VISA.key(c.visa_de); return k === "home" || (v === "free" ? k === "free" : v === "easy" ? ["free", "easy"].includes(k) : ["free", "easy", "evisa"].includes(k)); } },
      risk: { label: "Auswärtiges Amt", options: [["", "Any"], ["none", "No travel warning"], ["partial", "No warning for the whole country"]],
        test: (c, v) => (v === "none" ? ["none", "home"].includes(c.risk) : c.risk !== "warning") },
      budget: { label: "Daily budget", options: [["", "Any"], ["45", "Under €45"], ["65", "Under €65"], ["100", "Under €100"], ["150", "Under €150"]],
        test: (c, v) => c.budget_eur != null && c.budget_eur < Number(v) },
      temp: { label: "Temperature in the month", monthly: true, options: [["", "Any"], ["warm", "Warm: 24 °C or more"], ["mild", "Pleasant: 18–28 °C"], ["cool", "Cool: under 18 °C"]],
        test: (c, v) => { const t = temp(c); return t != null && (v === "warm" ? t >= 24 : v === "mild" ? t >= 18 && t <= 28 : t < 18); } },
      plugs: { label: "Plugs", options: [["", "Any"], ["fit", "German plugs fit (mostly)"]],
        test: c => ["yes", "mostly"].includes(c.plug_fit_de) },
      english: { label: "English", options: [["", "Any"], ["moderate", "At least moderate"], ["high", "High or native"]],
        test: (c, v) => (v === "high" ? ["native", "veryhigh", "high"] : ["native", "veryhigh", "high", "moderate"]).includes(c.english) },
      peace: { label: "Peacefulness (GPI)", options: [["", "Any"], ["60", "Top 60"], ["100", "Top 100"]],
        test: (c, v) => c.gpi_rank != null && c.gpi_rank <= Number(v) },
      seen: { label: "Countries", options: [["", "All"], ["new", "Not visited yet"], ["been", "Visited"]],
        test: (c, v) => (v === "new" ? !c.visited : c.visited) },
    };
    const active = () => Object.entries(state.trip).filter(([k, v]) => v && FILTERS[k]);
    function passes(c) { return active().every(([k, v]) => FILTERS[k].test(c, v)); }
    function render() {
      const list = Object.values(COUNTRIES).filter(c => active().length && passes(c))
        .sort((a, b) => (a.budget_eur ?? 999) - (b.budget_eur ?? 999));
      panel.innerHTML = `<div class="trip-head"><h2>Trip finder</h2><button type="button" class="trip-close" aria-label="Close">×</button></div>
        <label class="trip-row"><span>Month</span><select data-month>${MONTHS.map((m, i) => `<option value="${i}" ${i === MONTH ? "selected" : ""}>${m}</option>`).join("")}</select></label>
        ${Object.entries(FILTERS).map(([k, f]) => `<label class="trip-row"><span>${f.label}</span><select data-k="${k}">${f.options
          .map(([v, l]) => `<option value="${v}" ${String(state.trip[k] || "") === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>`).join("")}
        <p class="trip-count">${active().length ? `<strong>${list.length}</strong> ${list.length === 1 ? "country matches" : "countries match"}` : "Pick conditions to narrow the map down."}
          ${active().length ? `<button type="button" class="link trip-reset">Reset</button>` : ""}</p>
        ${active().length ? `<ul class="trip-list">${list.slice(0, 60).map(c => `<li><button type="button" class="link" data-id="${c.id}">${c.flag || ""} ${Card.esc(c.name)}</button>${c.budget_eur ? `<span class="small">€${c.budget_eur}/day</span>` : ""}</li>`).join("")}</ul>` : ""}`;
      panel.querySelectorAll("select[data-k]").forEach(s => s.onchange = () => { state.trip[s.dataset.k] = s.value; changed(); });
      panel.querySelector("select[data-month]").onchange = ev => { monthSelect.value = ev.target.value; monthSelect.onchange(); };
      panel.querySelector(".trip-close").onclick = () => toggle(false);
      const reset = panel.querySelector(".trip-reset");
      if (reset) reset.onclick = () => { state.trip = {}; changed(); };
      panel.querySelectorAll("button[data-id]").forEach(b => b.onclick = () => select(b.dataset.id, { zoomIn: true }));
      btn.classList.toggle("on", active().length > 0);
      btn.textContent = active().length ? `Trip finder (${active().length})` : "Trip finder";
    }
    function changed() { render(); paint(); writeHash(); }
    function toggle(on = panel.hidden) { panel.hidden = !on; if (on) render(); }
    btn.onclick = () => toggle();
    // reopen with the filters when a shared link carries them
    function sync() { if (active().length) toggle(true); else if (!panel.hidden) render(); else btn.textContent = "Trip finder"; }
    return { FILTERS, passes, sync, render: () => { if (!panel.hidden) render(); } };
  })();

  // Share: the URL already holds the whole view; copy it
  const shareBtn = document.getElementById("share");
  shareBtn.onclick = async () => {
    writeHash();
    try { await navigator.clipboard.writeText(location.href); shareBtn.textContent = "Link copied ✓"; }
    catch { prompt("Copy this link:", location.href); }
    setTimeout(() => { shareBtn.textContent = "Share"; }, 1800);
  };

  window.addEventListener("hashchange", readHash);
  window.addEventListener("resize", layout);
  layout();
  readHash();
})();
