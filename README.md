# Travel Atlas (interactive world map)

Colour the world by visa needs, travel warnings, budget, plugs, climate and more; click a country for its card.
The newest version is **v0.10**, live at **https://cestmalte.eu/explore** (that fixed address always forwards to the newest version, now `/v0.10/`).

## Where things live

| Version | Address | What it is | Code |
|---|---|---|---|
| 0.2 | /v0.2 | Personal map (Malte's passports and visited countries) | page in the website repo, code and data here |
| 0.3 | /v0.3 | Homepage-styled personal map | page in the website repo, code and data here |
| 0.4 | /v0.4 | Travel Atlas, public version for anyone (PWA) | page in the website repo, code and data here |
| 0.6 to 0.9 | /v0.6 ... /v0.9 | Explore 2 rounds: new maps, dark mode (0.8), Android app (0.8) | website repo, folder per version |
| **0.10** | **/v0.10** | Smooth movement, endless sideways map, start maps (political, plain, physical), Borders in history, climate zone overlay, phone pull-up card | website repo, `v0.10/` |

- **This repo** (cestmalte/map) serves /map/ and holds the original data pipeline (`scripts/`, `data/`). Versions 0.2 to 0.4 load their code and data from /map/ (css/, js/, data/, vendor/), so those paths must not move. Old addresses /map, /map2, /explore2 forward to the version addresses.
- **Website repo** (cestmalte/cestmalte.github.io) holds every version page from 0.6 on, the `/explore/` redirect (change `/v0.X/` in `explore/index.html`, 3 places, on each release), the Android app (`android/`, see its README) and the exchange-rate workflow (`.github/workflows/v0.6-fx.yml`, every 3 days).
- **v0.10 is self-contained**: it no longer loads anything from /map/. Its core data lives in `v0.10/data/core/`, copied from here with `python3 v0.10/scripts/copy_core_data.py ../map` (run in the website repo with this repo cloned next to it). The copy leaves out fields whose licence blocks commercial use (Global Peace Index, Equaldex, EF English, IQAir), so after rebuilding data here, rerun the copy to bring it into the app.
- v0.10 also builds its own extra layers: `v0.10/scripts/build_physical.sh` (Natural Earth relief), `build_history_climate.sh` (historical borders from historical-basemaps, GPL-3.0; Köppen climate zones from Beck et al. 2018, CC BY 4.0).

## Data pipeline (this repo)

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
- English, LGBTQ+ laws and air (PM2.5): openly licensed snapshots from Wikipedia and the World Bank, built in `build_open.py`. The Global Peace Index, Equaldex, EF EPI and IQAir data was removed on 2026-12-26 because its licences don't allow public commercial use.
- Time zone: IANA `zone.tab` (system tzdata), the zone closest to the capital.
- Religion detail (`build_religion.py`): Pew 2020 breakdown (`religion-pew-2020.csv`) and main branch (`religion-branch.csv`).
- Median age: CIA World Factbook 2024 via Wikipedia (`median-age-2024.csv`), built in `build_indices.py`.

## Shareable links

The URL hash holds the whole view (mode, month, country, legend highlight), so the Share button just copies it.

## Public version (`js/profile.js`)

Loaded only by the public versions. It swaps the personal bits for the visitor's own: passport(s) from `data/visa-all.json` (every passport, built by `scripts/build_visa_all.py`), home country for plugs, time difference and currency, and visited countries and wonders kept in localStorage. The scooter mode is left out because it assumes a German licence.

### Democracy (V-Dem)
`data/input/vdem-ldi.csv`: V-Dem Liberal Democracy Index 2006-2025 (v16, CC BY-SA 4.0), taken from Our World in Data's `liberal-democracy-index` grapher CSV, rows keyed by ISO3. Used by `build_indices.py` (latest year) and `build_history.py` (trend). Map bands: over 0.68 full, 0.46-0.68 flawed, 0.18-0.46 hybrid, 0.18 or less authoritarian (chosen to line up with the old EIU tiers). Replaced the EIU Democracy Index, which can't be redistributed. Next V-Dem release: March 2027.
