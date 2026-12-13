/* World map: drawing, zoom, hover, selection, legend. Data-agnostic:
   everything country-specific comes from data/*.json and js/modes.js. */
(async function () {
  const BASE = window.MAP_BASE || "";  // map2 lives elsewhere and loads data from /map/
  const [topo, entities, visited, countryData, WONDERS] = await Promise.all([
    d3.json(BASE + "data/world.topo.json"),
    d3.json(BASE + "data/entities.json"),
    window.PROFILE ? PROFILE.visited() : d3.json(BASE + "data/visited.json"),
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
  // public version (/explore): the visitor's passports, home country and wonders
  if (window.PROFILE) await PROFILE.apply(COUNTRIES, WONDERS, BASE);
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

  const state = { mode: MODES[0], selected: null, highlight: null, showVisited: false, k: 1 };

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

  let hatchPaths;
  function drawHatch() {
    hatchPaths = hatchLayer.selectAll("path")
      .data(shapes.filter(d => d.properties.id && COUNTRIES[d.properties.id].visited)).join("path")
      .attr("fill", "url(#hatch-visited)").attr("d", path);
  }
  drawHatch();

  function layout() {
    const { width, height } = svg.node().getBoundingClientRect();
    // fit to the inhabited world (Antarctica would waste a third of the height)
    const land = { type: "FeatureCollection", features: shapes.filter(d => d.properties.part !== "ATA") };
    // portrait phones: let the world fill the height and pan sideways instead of a tiny strip
    const vw = height > width ? Math.min(height * 1.9, width * 2.6) : width;
    projection.fitExtent([[(width - vw) / 2 + 16, 16], [(width + vw) / 2 - 16, height - 16]], land);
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
      .on("click", (ev, d) => {
        ev.stopPropagation();
        if (window.PROFILE) { PROFILE.toggleWonder(d); placeWonders(); toggleWonders(true); }
        select(d.country);
      });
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

  const mobileQuery = window.matchMedia("(max-width: 760px)");
  function isMobile() { return mobileQuery.matches; }
  function zoomTo(id) {
    const fs = shapes.filter(d => d.properties.id === id && d.properties.part === id);
    if (!fs.length) return;
    const { width, height: fullH } = svg.node().getBoundingClientRect();
    // on phones the card covers the lower part of the map: centre in the visible top part
    const height = isMobile() && !cardEl.hidden ? fullH * 0.42 : fullH;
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
  function isDimmed(c) {
    return state.highlight != null && !matches(c);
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
      .on("click", (ev, d) => { const id = idOf(d); if (id) select(id, { zoomIn: isMobile() && state.k < 2 }); });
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
  cardEl.addEventListener("click", ev => { if (ev.target.closest(".card-close")) select(null); });
  // phones: the legend folds to its title; tap the title to open it
  legendEl.addEventListener("click", ev => { if (ev.target.closest("h2")) legendEl.classList.toggle("open"); });
  svg.on("click", ev => { if (ev.target === svg.node() || ev.target.classList.contains("sphere")) select(null); });

  // Mode picker
  const GROUPS = (window.PROFILE ? PROFILE.groups : g => g)([
    ["My travels", ["visited"]],
    ["Entry", ["visa-de", "visa-pl"]],
    ["Safety", ["risk", "peace", "lgbt"]],
    ["Health", ["vaccines", "malaria", "air"]],
    ["Weather", ["weather", "sun"]],
    ["Money", ["budget", "fx", "tipping", "inflation"]],
    ["On the ground", ["plugs", "drive", "english", "timezone", "moto"]],
    ["People & culture", ["religion", "langfamily", "friendly"]],
    ["Politics", ["democracy", "corruption", "gini"]],
    ["Economy", ["hdi", "gdp"]],
    ["Population", ["population", "age", "life", "urban"]],
  ]);
  // modes with a yearly series get a small trend chart in the tooltip
  const TREND_OF = { democracy: "democracy", corruption: "cpi", gdp: "gdp_pc", population: "population" };
  MODES.forEach(m => { if (TREND_OF[m.id]) m.trend = TREND_OF[m.id]; });
  const byId = new Map(MODES.map(m => [m.id, m]));
  const grouped = new Set(GROUPS.flatMap(g => g[1]));
  modeSelect.innerHTML = GROUPS.map(([g, ids]) => `<optgroup label="${g}">${ids.filter(i => byId.has(i))
    .map(i => `<option value="${i}">${Card.esc(byId.get(i).label)}</option>`).join("")}</optgroup>`).join("") +
    MODES.filter(m => !grouped.has(m.id)).map(m => `<option value="${m.id}">${Card.esc(m.label)}</option>`).join("");
  modeSelect.onchange = () => setMode(modeSelect.value);

  // Mode picker: a button + panel listing every group, replacing the long dropdown
  const groupOf = new Map(GROUPS.flatMap(([g, ids]) => ids.map(i => [i, g])));
  const pickBtn = document.createElement("button");
  pickBtn.type = "button"; pickBtn.className = "mode-btn"; pickBtn.setAttribute("aria-haspopup", "true");
  const panel = document.createElement("div");
  panel.className = "mode-panel"; panel.hidden = true;
  panel.innerHTML = GROUPS.filter(([, ids]) => ids.some(i => byId.has(i))).map(([g, ids]) => `<section><h3>${Card.esc(g)}</h3>` +
    ids.filter(i => byId.has(i)).map(i => `<button type="button" data-id="${i}">${Card.esc(byId.get(i).label)}</button>`).join("") + `</section>`).join("");
  modeSelect.classList.add("visually-hidden");
  modeSelect.after(pickBtn);
  document.body.appendChild(panel);
  function openPanel(open) {
    panel.hidden = !open;
    pickBtn.setAttribute("aria-expanded", open);
    if (open) {
      const r = pickBtn.getBoundingClientRect();
      panel.style.setProperty("--top", r.bottom + 6 + "px");
      panel.style.setProperty("--left", Math.max(8, Math.min(r.left, innerWidth - panel.offsetWidth - 8)) + "px");
      panel.querySelector("button.on")?.focus();
    }
  }
  pickBtn.onclick = ev => { ev.stopPropagation(); openPanel(panel.hidden); };
  panel.onclick = ev => {
    const b = ev.target.closest("button[data-id]");
    if (b) { setMode(b.dataset.id); openPanel(false); }
  };
  document.addEventListener("click", ev => { if (!panel.hidden && !panel.contains(ev.target)) openPanel(false); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !panel.hidden) { openPanel(false); pickBtn.focus(); } });
  function updatePicker() {
    const g = groupOf.get(state.mode.id);
    pickBtn.innerHTML = `${g ? `<span class="mode-group">${Card.esc(g)}</span>` : ""}<span class="mode-name">${Card.esc(state.mode.label)}</span><span class="caret" aria-hidden="true">▾</span>`;
    panel.querySelectorAll("button[data-id]").forEach(b => b.classList.toggle("on", b.dataset.id === state.mode.id));
  }
  function setMode(id) {
    state.mode = MODES.find(m => m.id === id) || MODES[0];
    state.highlight = null;
    modeSelect.value = state.mode.id;
    document.getElementById("visited-toggle-wrap").classList.toggle("disabled", state.mode.showVisitedToggle === false);
    monthWrap.hidden = !state.mode.monthly;
    updatePicker();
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
    history.replaceState(null, "", "#" + p.toString());
  }
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    const m = Number(p.get("m"));
    if (m >= 1 && m <= 12) { window.MONTH = m - 1; monthSelect.value = MONTH; }
    setMode(p.get("mode") || MODES[0].id);
    if (p.has("hl")) { state.highlight = p.get("hl"); paint(); }
    const c = p.get("c");
    select(COUNTRIES[c] ? c : null, { zoomIn: !!COUNTRIES[c] });
  }

  // Share: the URL already holds the whole view; copy it
  const shareBtn = document.getElementById("share");
  shareBtn.onclick = async () => {
    writeHash();
    try { await navigator.clipboard.writeText(location.href); shareBtn.textContent = "Link copied ✓"; }
    catch { prompt("Copy this link:", location.href); }
    setTimeout(() => { shareBtn.textContent = "Share"; }, 1800);
  };

  // the public version changes visited countries from the card
  window.APP = {
    refresh() {
      drawHatch();
      paint();
      if (state.selected) Card.render(cardEl, COUNTRIES[state.selected]);
      else if (!cardEl.hidden) Card.render(cardEl, null);
    },
    select,
  };

  window.addEventListener("hashchange", readHash);
  window.addEventListener("resize", layout);
  layout();
  readHash();
  if (window.PROFILE) PROFILE.ready();
})();
