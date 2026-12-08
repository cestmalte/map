#!/usr/bin/env python3
"""Plug types, voltage and driving side.

- Plugs/voltage: IEC World Plugs list, scraped by benjiao/world-plugs (CSV)
- Driving side: restcountries v3.1 data file (car.side)
- Gaps: data/input/manual-practical.json
Also rates how easy it is to use German plugs without an adapter (plug_fit_de):
  yes      - every socket type takes a Europlug (C), most take Schuko (F) too
  mostly   - universal or C-friendly sockets are the norm (e.g. Thailand)
  hit      - some sockets take C, many don't: carry an adapter
  adapter  - the main socket type doesn't take German plugs (e.g. G in Malaysia)
The IEC list only says which types exist, not which dominate, so the rule
below is corrected by data/input/plug-overrides.csv (traveller experience).
"""
import csv
import json
import re
from common import fetch, entities, write_part, path

PLUGS = "https://raw.githubusercontent.com/benjiao/world-plugs/master/world-plugs.csv"
RC = "https://gitlab.com/restcountries/restcountries/-/raw/master/src/main/resources/countriesV3.1.json"
ALIAS = {"XKX": "UNK"}
# socket types a Europlug (C, every phone/laptop charger) goes into
EURO_OK = {"C", "E", "F", "H", "J", "K", "L", "N"}


def german_fit(types):
    t = set(types)
    if t and t <= EURO_OK:
        return "yes"
    if "G" in t or not t & EURO_OK:
        return "adapter"  # where G exists it dominates (UK, Malaysia, Gulf...)
    return "hit"


def overrides():
    out = {}
    for line in open(path("data", "input", "plug-overrides.csv"), encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#"):
            cid, fit, note = (x.strip() for x in line.split("|"))
            out[cid] = (fit, note)
    return out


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
    over = overrides()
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
            if cid in over:
                o["plug_fit_de"], note = over[cid]
                if note:
                    o["plug_note"] = note
        out[cid] = o
        if not o.get("plugs") or not o.get("drive"):
            print("  incomplete:", cid, o)
    write_part("practical", out, "IEC World Plugs (via benjiao/world-plugs); restcountries", "2026-12-08")


if __name__ == "__main__":
    main()
