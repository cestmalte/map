#!/usr/bin/env python3
"""Yearly series for the trend charts (card + hover): data/history.json.

- democracy: V-Dem Liberal Democracy Index 2006-2025 (data/input/vdem-ldi.csv)
- cpi: Corruption Perceptions Index 2012-2025 (data/input/cpi-history.csv)
- gdp_pc, population: World Bank 2000-2025 (data/input/wb-history.csv)
Format: {"series": {key: {cid: [[year, value], ...]}}, "meta": {...}}
"""
import json
from common import path
from names import resolver, read_pipe


def wide(name, years, cast):
    r = resolver()
    out = {}
    for x in read_pipe(name):
        cid = r(x[0])
        if not cid:
            continue
        pts = sorted([y, cast(v)] for y, v in zip(years, x[1:]) if v not in ("", "-"))
        if len(pts) >= 2:
            out[cid] = pts
    return out


def by_iso(name, years, cast):
    """Like wide(), but rows are keyed by ISO3 code."""
    out = {}
    for x in read_pipe(name):
        pts = sorted([y, cast(v)] for y, v in zip(years, x[1:]) if v not in ("", "-"))
        if len(pts) >= 2:
            out[x[0]] = pts
    return out


def main():
    vdem_years = list(range(2025, 2005, -1))
    cpi_years = list(range(2025, 2011, -1))
    series = {
        "democracy": by_iso("vdem-ldi.csv", vdem_years, float),
        "cpi": wide("cpi-history.csv", cpi_years, int),
        "gdp_pc": {},
        "population": {},
    }
    for cid, y, g, p in read_pipe("wb-history.csv"):
        if g:
            series["gdp_pc"].setdefault(cid, []).append([int(y), int(g)])
        series["population"].setdefault(cid, []).append([int(y), int(p)])
    meta = {
        "democracy": "V-Dem Liberal Democracy Index (0-1), v16",
        "cpi": "Transparency International CPI (0-100)",
        "gdp_pc": "World Bank, GDP per capita (current US$)",
        "population": "World Bank, population",
    }
    with open(path("data", "history.json"), "w", encoding="utf-8") as f:
        json.dump({"series": series, "meta": meta}, f, separators=(",", ":"))
    print("OK history:", {k: len(v) for k, v in series.items()})


if __name__ == "__main__":
    main()
