# Travel world map

Personal interactive world map, live at **https://cestmalte.eu/v0.2** (old address /map forwards there).

Version addresses: v0.2 = personal map (page in the website repo `v0.2/`), v0.3 = homepage-styled map (`v0.3/`), v0.4 = Travel Atlas (`v0.4/`), v0.6 = Explore 2 (`v0.6/`). Old addresses /map, /map2, /explore, /explore2 forward to them. This repo still serves the shared code and data at /map/ (css/, js/, data/, vendor/), so those paths must not move.
Colour the world by visa needs, risk, budget and more; click a country for its card.

- Static site: plain HTML/CSS/JS with D3, no build step. Open `index.html` via any static server.
- Design rules: [DESIGN.md](DESIGN.md)
- Data is a snapshot, rebuilt by the scripts in `scripts/` (Python 3, standard library only):

| Script | Output |
|---|---|
| `build_geo.py` | `data/world.topo.json`, `data/entities.json` (198 countries) |
| `build_visited.py` | `data/visited.json` from `data/input/my-countries.txt` |
| `build_visa_all.py` | Visa for every passport, `data/visa-all.json`, from Wikipedia (see below; corrections in `data/input/visa-overrides.csv`) |
| `build_visa.py` | German + Polish passports for /map, taken from `data/visa-all.json` (run `build_visa_all.py` first) |
| `build_risk.py` | Auswärtiges Amt travel warnings (open data API) |
| `build_basics.py` | Capital, currency, flag, languages (mledoze/countries) + World Bank economy/population snapshot (`--refresh-wb`) |
| `build_money.py` | Exchange rate vs. long-run average (`data/input/exchange-snapshot.csv`) |
| `build_practical.py` | Plug types, voltage, driving side |
| `build_research.py` | Researched estimates: language family, religion, daily budget, tipping, friendliness (`data/input/research.csv`) |
| `build_health.py` | Vaccines and malaria (CDC destination pages, `data/input/cdc-vaccines.txt`) |
| `build_history.py` | Yearly series for the trend charts (democracy, corruption, GDP per capita, population) into `data/history.json` |
| `merge.py` | Combines `data/parts/*.json` into `data/countries.json`, which the site loads |

Yearly refresh (optional): run the scripts above in order, then `merge.py`. Inputs that come from
pages without an API (exchange rates, CDC vaccines, World Bank snapshot) are stored in `data/input/`
with a header saying where they came from, so they can be refreshed by hand.

To update the countries you've visited, edit `data/input/my-countries.txt` and run `python3 scripts/build_visited.py`.

Map shapes: Natural Earth (public domain).

### Visa (`visa_wikipedia_scraper.js`, `build_visa_all.py`)
Source: Wikipedia's "Visa requirements for <X> citizens" articles, CC BY-SA 4.0. `data/visa-all.json` and `data/input/visa-wikipedia.json` are derived from them, so they are CC BY-SA 4.0 too (credit Wikipedia, share alike). Wikipedia blocks the build container, so the scrape runs in a browser: open en.wikipedia.org, paste `scripts/visa_wikipedia_scraper.js` into the console, save the printed JSON as `data/input/visa-wikipedia.json`, then run `build_visa_all.py`, `build_visa.py` and `merge.py`. Where a cell offers several ways in, the easiest wins. Tunisia is read from its 5 Dec 2026 revision (`OLDID` in the scraper), because the table was blanked on 13 Dec. Northern Cyprus has almost no data.

### Motorbike on a car licence (`build_motorbike.py`)
Researched estimate in `data/input/motorbike.csv` (overrides with notes); other countries get a regional default (Europe, North America, Australia/NZ: mopeds only; elsewhere: licence needed, rarely checked). Rerun after editing the CSV, then `merge.py`.

### Plug rating
`build_practical.py` rates German plugs as yes / mostly / hit / adapter from the socket types, corrected by `data/input/plug-overrides.csv` (which sockets actually dominate).

### Round 3 data (`build_climate.py`, `build_indices.py`, `build_timezone.py`)
- Climate: `data/input/climate-*.csv`, taken from Wikipedia climate tables (the cloud build box can't reach climate APIs). `climate-city.csv` (one city, all three series) wins over the list files. Small island states have no data.
- English (EF EPI 2025), Global Peace Index 2026, Equaldex: snapshots in `data/input/`, refresh by replacing the CSVs. Names are matched by `scripts/names.py`.
- Time zone: IANA `zone.tab` (system tzdata), the zone closest to the capital.
- Religion detail (`build_religion.py`): Pew 2020 breakdown (`religion-pew-2020.csv`) and main branch (`religion-branch.csv`).
- Air pollution: IQAir 2025 country PM2.5 (`iqair-2025.csv`), built in `build_indices.py`.
- Median age: CIA World Factbook 2024 via Wikipedia (`median-age-2024.csv`), built in `build_indices.py`.

## map2

The homepage-styled variant lives at cestmalte.eu/v0.3, in the website repo (cestmalte/cestmalte.github.io, folder `v0.3/`). It loads JS, CSS and data from /map/, so data changes here show up in both. `map2/index.html` here only redirects to /v0.3/.

## Shareable links

The URL hash holds the whole view (mode, month, country, legend highlight), so the Share button just copies it.

## Public version (/explore)

cestmalte.eu/v0.4 (was /explore) is a version for anyone, installable as a phone app (PWA). Its page, manifest, service worker and icons live in the website repo (`v0.4/`); it loads code and data from /map/ like map2.
`js/profile.js` (loaded only there) swaps the personal bits for the visitor's own: passport(s) from `data/visa-all.json` (every passport, built by `scripts/build_visa_all.py`), home country for plugs, time difference and currency, and visited countries and wonders kept in localStorage. The scooter mode is left out because it assumes a German licence.

### Democracy (V-Dem)
`data/input/vdem-ldi.csv`: V-Dem Liberal Democracy Index 2006-2025 (v16, CC BY-SA 4.0), taken from Our World in Data's `liberal-democracy-index` grapher CSV, rows keyed by ISO3. Used by `build_indices.py` (latest year) and `build_history.py` (trend). Map bands: over 0.68 full, 0.46-0.68 flawed, 0.18-0.46 hybrid, 0.18 or less authoritarian (chosen to line up with the old EIU tiers). Replaced the EIU Democracy Index, which can't be redistributed. Next V-Dem release: March 2027.
