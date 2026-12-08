#!/usr/bin/env python3
"""Basics, economy and population for every country.

- Capital, region, currencies, flag, area, landlocked: mledoze/countries (ODbL)
- Economy & population: World Bank indicators, latest available year
  (snapshot in data/input/worldbank-snapshot.csv, see FETCH_WB below to refresh)
- Gaps (Taiwan, Vatican, Northern Cyprus): data/input/manual-basics.json

To refresh the World Bank snapshot run this script on a computer with normal
internet access and --refresh-wb; it rewrites the CSV from the API.
"""
import csv
import json
import sys
import urllib.request
from common import fetch, entities, write_part, path

MLEDOZE = "https://raw.githubusercontent.com/mledoze/countries/master/countries.json"
ALIAS = {"XKX": "UNK"}  # mledoze uses UNK for Kosovo
WB_IND = {
    "gdp_pc_usd": "NY.GDP.PCAP.CD", "inflation_pct": "FP.CPI.TOTL.ZG",
    "unemployment_pct": "SL.UEM.TOTL.ZS", "population": "SP.POP.TOTL",
    "life_expectancy": "SP.DYN.LE00.IN", "urban_pct": "SP.URB.TOTL.IN.ZS",
    "age65_pct": "SP.POP.65UP.TO.ZS",
}
WB_CSV = path("data", "input", "worldbank-snapshot.csv")
WB_AS_OF = "2026-12-08"


def refresh_wb():
    def get(url):
        with urllib.request.urlopen(url, timeout=60) as r:
            return json.load(r)
    rows = {}
    for col, ind in WB_IND.items():
        data = get(f"https://api.worldbank.org/v2/country/all/indicator/{ind}?format=json&mrnev=1&per_page=20000")
        for d in data[1] or []:
            if d["value"] is not None and d["countryiso3code"]:
                rows.setdefault(d["countryiso3code"], {})[col] = d["value"]
    meta = get("https://api.worldbank.org/v2/country?format=json&per_page=400")[1]
    inc = {m["id"]: m["incomeLevel"]["id"] for m in meta}
    ids = {e["id"] for e in entities()}
    with open(WB_CSV, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["iso3", "income", *WB_IND])
        for c in sorted(ids & rows.keys()):
            w.writerow([c, inc.get(c, ""), *(rows[c].get(k, "") for k in WB_IND)])
    print("  World Bank snapshot refreshed")


def num(v):
    if v in ("", None):
        return None
    f = float(v)
    return int(f) if f.is_integer() else f


def main():
    if "--refresh-wb" in sys.argv:
        refresh_wb()
    mled = {c["cca3"]: c for c in json.load(open(fetch(MLEDOZE, "mledoze-countries.json"), encoding="utf-8"))}
    wb = {r["iso3"]: r for r in csv.DictReader(open(WB_CSV, encoding="utf-8"))}
    manual = json.load(open(path("data", "input", "manual-basics.json"), encoding="utf-8"))
    out = {}
    for e in entities():
        cid = e["id"]
        o = {}
        m = mled.get(ALIAS.get(cid, cid))
        if m:
            o.update({
                "capital": ", ".join(m.get("capital") or []),
                "region": m.get("region"), "subregion": m.get("subregion"),
                "flag": m.get("flag"), "area_km2": m.get("area"),
                "landlocked": m.get("landlocked"),
                "languages": list((m.get("languages") or {}).values()),
                "currencies": [{"code": k, "name": v.get("name"), "symbol": v.get("symbol")}
                               for k, v in (m.get("currencies") or {}).items()],
            })
        r = wb.get(cid)
        if r:
            o["income"] = r["income"] or None
            for k in WB_IND:
                o[k] = num(r[k])
        for k, v in manual.get(cid, {}).items():
            if k != "source":
                o[k] = v
        out[cid] = {k: v for k, v in o.items() if v not in (None, "", [])}
    write_part("basics", out, "mledoze/countries; World Bank indicators (latest year, mostly 2024-25)", WB_AS_OF)


if __name__ == "__main__":
    main()
