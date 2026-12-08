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
