# Travel world map

Personal interactive world map, live at **https://cestmalte.eu/map**.
Colour the world by visa needs, risk, budget and more; click a country for its card.

- Static site: plain HTML/CSS/JS with D3, no build step. Open `index.html` via any static server.
- Design rules: [DESIGN.md](DESIGN.md)
- Data is a snapshot, rebuilt by the scripts in `scripts/` (Python 3, standard library only):

| Script | Output |
|---|---|
| `build_geo.py` | `data/world.topo.json`, `data/entities.json` (198 countries) |
| `build_visited.py` | `data/visited.json` from `data/input/my-countries.txt` |

To update the countries you've visited, edit `data/input/my-countries.txt` and run `python3 scripts/build_visited.py`.

Map shapes: Natural Earth (public domain).
