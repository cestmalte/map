#!/usr/bin/env python3
"""Turn data/input/my-countries.txt (one country per line) into data/visited.json.

Territories count for their sovereign country (Hong Kong -> China,
Greenland -> Denmark ...). Unknown names stop the build so typos are caught.
Run after build_geo.py:  python3 scripts/build_visited.py
"""
import json
import os
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALIASES = {
    "united states of america": "USA", "usa": "USA", "us": "USA",
    "uk": "GBR", "great britain": "GBR", "england": "GBR", "scotland": "GBR",
    "hong kong": "CHN", "macao": "CHN", "macau": "CHN",
    "greenland": "DNK", "faroe islands": "DNK",
    "french guiana": "FRA", "martinique": "FRA", "guadeloupe": "FRA",
    "reunion": "FRA", "new caledonia": "FRA", "french polynesia": "FRA",
    "puerto rico": "USA", "guam": "USA", "aruba": "NLD", "curacao": "NLD",
    "northern cyprus": "CYN", "north cyprus": "CYN", "vatican": "VAT",
    "holy see": "VAT", "turkey": "TUR", "czech republic": "CZE",
    "palestine": "PSE", "ivory coast": "CIV", "swaziland": "SWZ",
    "east timor": "TLS", "cape verde": "CPV", "burma": "MMR",
    "republic of the congo": "COG", "democratic republic of the congo": "COD",
}


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return " ".join(s.lower().replace(".", "").split())


def main():
    ents = json.load(open(os.path.join(ROOT, "data", "entities.json"), encoding="utf-8"))
    by_name = {norm(e["name"]): e["id"] for e in ents}
    visited, unknown = set(), []
    with open(os.path.join(ROOT, "data", "input", "my-countries.txt"), encoding="utf-8") as f:
        for line in f:
            name = line.strip()
            if not name:
                continue
            key = norm(name)
            cid = ALIASES.get(key) or by_name.get(key)
            (visited.add(cid) if cid else unknown.append(name))
    if unknown:
        sys.exit(f"Unknown country names: {unknown}")
    with open(os.path.join(ROOT, "data", "visited.json"), "w", encoding="utf-8") as f:
        json.dump(sorted(visited), f, indent=1)
    print(f"OK: {len(visited)} countries visited")


if __name__ == "__main__":
    main()
