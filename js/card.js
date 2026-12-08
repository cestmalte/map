/* Country card (DESIGN.md §6). Sections always appear in the same order. */
window.Card = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

  function kv(rows) {
    const body = rows.filter(r => r && r[1] !== undefined && r[1] !== null && r[1] !== "")
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("");
    return body ? `<dl class="kv">${body}</dl>` : `<p class="small">Data coming soon.</p>`;
  }

  const SECTIONS = [
    { title: "Entry", rows: c => [] },
    { title: "Safety", rows: c => [] },
    { title: "Money", rows: c => [] },
    { title: "Health", rows: c => [] },
    { title: "Practical", rows: c => [] },
    { title: "People & culture", rows: c => [] },
    { title: "Economy & population", rows: c => [] },
  ];

  function render(el, c) {
    if (!c) return empty(el);
    const badges = [
      c.visited
        ? `<span class="badge"><span class="sw" style="background:var(--red)"></span>Visited</span>`
        : `<span class="badge">Not visited yet</span>`,
    ];
    el.innerHTML = `
      <h2>${esc(c.name)}</h2>
      ${c.capital ? `<p class="sub">${esc(c.capital)}${c.region ? " · " + esc(c.region) : ""}</p>` : ""}
      <div class="badges">${badges.join("")}</div>
      ${SECTIONS.map(s => `<h3>${s.title}</h3>${kv(s.rows(c))}`).join("")}
      <h3>Sources</h3><p class="small">${esc(window.DATA_META?.sources || "Map: Natural Earth (public domain).")}</p>`;
    el.scrollTop = 0;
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

  return { render, esc, kv, SECTIONS };
})();
