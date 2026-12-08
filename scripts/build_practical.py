#!/usr/bin/env python3
"""Plug types, voltage and driving side.

- Plugs/voltage: IEC World Plugs list, scraped by benjiao/world-plugs (CSV)
- Driving side: restcountries v3.1 data file (car.side)
- Gaps: data/input/manual-practical.json
Also works out whether a German plug (type F "Schuko", fits C/E/F sockets) fits.
"""
import csv
import json
import re
from common import fetch, entities, write_part, path

PLUGS = "https://raw.githubusercontent.com/benjiao/world-plugs/master/world-plugs.csv"
RC = "https://gitlab.com/restcountries/restcountries/-/raw/master/src/main/resources/countriesV3.1.json"
ALIAS = {"XKX": "UNK"}
GERMAN_OK = {"C", "E", "F"}


def german_fit(types):
    t = set(types)
    if t and t <= GERMAN_OK:
        return "yes"
    if t & GERMAN_OK:
        return "partly"
    return "adapter"


def main():
    by_cc = {}
    for r in csv.DictReader(open(fetch(PLUGS, "world-plugs.csv"), encoding="utf-8")):
        d = by_cc.setdefault(r["country_code"], {"plugs": [], "voltage": None, "frequency": None})
        t = r["plug_type"].replace("Type", "").strip()
        if t not in d["plugs"]:
            d["plugs"].append(t)
        v = re.findall(r"\d+", r["voltage"])
        f = re.findall(r"\d+", r["frequency"])
        d["voltage"] = d["voltage"] or (int(v[0]) if v else None)
        d["frequency"] = d["frequency"] or (int(f[0]) if f else None)
    rc = {c["cca3"]: c for c in json.load(open(fetch(RC, "restcountries-v3.1.json"), encoding="utf-8"))}
    manual = json.load(open(path("data", "input", "manual-practical.json"), encoding="utf-8"))
    out = {}
    for e in entities():
        cid = e["id"]
        o = dict(by_cc.get(e["iso2"], {}))
        side = (rc.get(ALIAS.get(cid, cid), {}).get("car") or {}).get("side")
        if side:
            o["drive"] = side
        o.update({k: v for k, v in manual.get(cid, {}).items()})
        if o.get("plugs"):
            o["plugs"] = sorted(o["plugs"])
            o["plug_fit_de"] = german_fit(o["plugs"])
        out[cid] = o
        if not o.get("plugs") or not o.get("drive"):
            print("  incomplete:", cid, o)
    write_part("practical", out, "IEC World Plugs (via benjiao/world-plugs); restcountries", "2026-12-08")


if __name__ == "__main__":
    main()
