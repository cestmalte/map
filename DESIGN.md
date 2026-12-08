# Design guideline: cestmalte.eu/map

One rulebook so every part of the map looks like it belongs together. It borrows
the look of the cestmalte.eu redesign (warm paper, dark ink, deep red, serif
headings), so the map feels like part of the same site.

Scope for v1: laptop screens (1280 px and wider), light theme, English.

---

## 1. Principles

1. **The map is the hero.** Chrome (bars, panels, legends) stays quiet: paper
   backgrounds, hairlines, no shadows heavier than a hairline.
2. **One colour job per mode.** Each colour mode answers one question
   ("Do I need a visa?", "How expensive is it?"). Never mix two metrics in one fill.
3. **Colour never works alone.** Every coloured state also has a text label (legend,
   card badge), and risk levels also carry an icon.
4. **Facts vs. estimates.** Data from an official or open dataset is shown plainly.
   Researched values (daily budget, tipping, friendliness) wear an *Estimate* tag.
5. **Money is always local currency + euro**, e.g. `THB 1,200 (€32)`.

---

## 2. Tokens

Defined once as CSS custom properties in `css/tokens.css`; everything else uses
the role names, never raw hex.

### Surfaces and ink

| Token | Hex | Use |
|---|---|---|
| `--paper` | `#f7f4ed` | Page and map ocean background |
| `--panel` | `#fffdf8` | Country card, legend, mode picker |
| `--land-empty` | `#e6dfd3` | Country with no data in the active mode |
| `--ink` | `#25211f` | Primary text, selected-country outline |
| `--muted` | `#675d56` | Secondary text, legend labels, sources |
| `--rule` | `#d5ccc0` | Hairlines, panel borders, country borders |
| `--red` | `#a22720` | Brand accent: title, links, "Visited" mode |

### Sequential ramp (magnitude: budget, GDP, population…)

Five ordinal steps of one blue, light = low, dark = high. Validated against
`--paper` (light end 2.2:1, monotone lightness, single hue).

| Step | Hex |
|---|---|
| `--seq-1` | `#6aabf1` |
| `--seq-2` | `#338ced` |
| `--seq-3` | `#2370cd` |
| `--seq-4` | `#1757ac` |
| `--seq-5` | `#0e3d7e` |

Fewer steps (for example 4 visa categories) use `seq-1, seq-3, seq-4, seq-5`.

### Diverging ramp (exchange rate vs. 5-year average)

| Step | Hex | Meaning |
|---|---|---|
| `--div-pos-3` | `#0f4a96` | Euro much stronger than usual (very favourable) |
| `--div-pos-2` | `#2370cd` | |
| `--div-pos-1` | `#6aabf1` | |
| `--div-mid` | `#e3ddd2` | About normal (within ±3%) |
| `--div-neg-1` | `#ec837b` | |
| `--div-neg-2` | `#d9534c` | |
| `--div-neg-3` | `#b0302a` | Euro much weaker than usual (unfavourable) |

### Categorical (sockets, driving side, language family, religion)

At most **3 colours + Other** on the map, because more cannot be told apart on a
map (and for colour-blind readers). Validated on `--paper`, all pairs.

| Slot | Hex |
|---|---|
| `--cat-1` | `#257de0` |
| `--cat-2` | `#f47230` |
| `--cat-3` | `#00b894` |
| `--cat-other` | `#b9b0a4` |

For variables with many values (language family, socket types) the legend lists
every value; clicking one highlights only those countries in `--cat-1` and
dims the rest.

### Risk (Auswärtiges Amt, 3 levels; status colours, reserved for risk only)

| Level | Fill | Icon |
|---|---|---|
| No warning | `--land-empty` with `--rule` border | none |
| Partial travel warning | `#f18a59` | ⚠ outline triangle |
| Travel warning | `#dc3c3d` | ⛔ filled circle |

These two oranges/reds are not used anywhere else.

### Visited

- **Visited mode:** visited = `--red`, not visited = `--land-empty`.
- **In every other mode:** a "Show visited" toggle draws a thin 45° hatch in
  `--ink` at 35% opacity over visited countries, so the metric colour stays readable.

---

## 3. Typography

| Role | Font | Size / weight |
|---|---|---|
| Site title, country name | `Georgia, "Times New Roman", serif` | 28 px / 400 (country name 26 px) |
| Section headings in card | serif | 15 px / 700, small caps |
| Body, labels, UI | `system-ui, -apple-system, sans-serif` | 14 px / 400, line-height 1.5 |
| Small print (sources, dates) | sans | 12 px, `--muted` |
| Numbers in tables | sans with `font-variant-numeric: tabular-nums` | 14 px |

Only these sizes. No other fonts are loaded (fast, no external requests).

---

## 4. Layout (≥ 1280 px)

```
┌──────────────────────────────────────────────────────────────┬──────────────┐
│ c'est malte · World map      [Colour by: Visa (DE) ▾] [☐ Visited] [Search] │
├──────────────────────────────────────────────────────────────┬──────────────┤
│                                                              │              │
│                        MAP (zoom + pan)                      │ COUNTRY CARD │
│                                                              │   400 px     │
│ ┌─────────────┐                                              │  (scrolls)   │
│ │ LEGEND      │                                              │              │
│ └─────────────┘                                              │              │
└──────────────────────────────────────────────────────────────┴──────────────┘
```

- Top bar: 56 px, `--panel`, hairline bottom border.
- Card panel: 400 px wide, right side, `--panel`, hairline left border. Empty
  state shows a short "Click a country" hint plus visited count (e.g. 68 / 198).
- Legend: bottom-left over the map, `--panel`, 8 px radius, hairline border.
- Spacing scale: 4, 8, 12, 16, 24, 32 px only. Corner radius: 8 px (panels), 4 px (badges).

---

## 5. Map styling

- Projection: Equal Earth (fair sizes, looks familiar).
- Country border: 0.5 px `--paper` (a gap between fills, not a dark line).
- Hover: 1.5 px `--ink` outline + tooltip with name and the active value.
- Selected: 2 px `--ink` outline, stays until another country is clicked.
- Tiny states (Vatican, San Marino, Monaco, Liechtenstein, small islands):
  a 6 px dot in the mode colour, ringed by 1 px `--paper`, so they can be clicked.
- No data: `--land-empty` with a fine 45° hatch in `--rule`.
- Non-listed areas (e.g. Western Sahara, Antarctica): `--land-empty`, no interaction.

---

## 6. Country card

Same order for every country, so the eye learns where things are:

1. **Header:** name (serif), capital, region · Visited badge · Risk badge
2. **Entry:** visa for 🇩🇪 German passport, then 🇵🇱 Polish passport (status + max stay)
3. **Safety:** AA level, one-line summary, link to the AA page, as-of date
4. **Money:** currency, rate (`1 € = 36.2 THB`), favourable indicator, daily budget
   (Estimate), tipping (Estimate)
5. **Health:** vaccines in three groups: Required · Highly recommended · Recommended
6. **Practical:** plug types (small plug icons), voltage, driving side
7. **People & culture:** languages, language family, religion, friendliness (Estimate)
8. **Economy & population:** GDP per capita, population, median age, etc.
9. **Sources & data date** (small print)

Rows are a two-column key/value grid (label `--muted` left, value `--ink` right).
Badges are 4 px radius pills: text in `--ink`, light tinted background, never
colour alone.

---

## 7. Writing style

- English, short and plain. Sentence case for headings.
- Numbers: `1,234,567`, percentages with no decimals unless < 10%.
- Dates: `8 Dec 2026`.
- Money: `ISO-code amount (€amount)`, rounded to sensible precision.
- Estimates say so: small grey `Estimate` tag after the value.
