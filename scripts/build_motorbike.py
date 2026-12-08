#!/usr/bin/env python3
"""Can I ride a small motorbike with a German car licence? (researched estimate)

Input: data/input/motorbike.csv (overrides, with notes); everything else gets
the default for its region below. Region comes from data/parts/basics.json.
"""
import json
from common import entities, write_part, path

MOPED = {"Central Europe", "Eastern Europe", "Northern Europe", "Southern Europe", "Western Europe",
         "Southeast Europe", "Australia and New Zealand", "North America"}


def main():
    rows = {}
    for line in open(path("data", "input", "motorbike.csv"), encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#"):
            cid, key, note = (x.strip() for x in line.split("|"))
            rows[cid] = (key, note)
    basics = json.load(open(path("data", "parts", "basics.json"), encoding="utf-8"))["countries"]
    out = {}
    for e in entities():
        cid = e["id"]
        if cid in rows:
            key, note = rows[cid]
        else:
            key, note = ("moped" if basics.get(cid, {}).get("subregion") in MOPED else "lax"), ""
        out[cid] = {"moto": key, **({"moto_note": note} if note else {})}
    write_part("motorbike", out, "Researched estimate (national licence rules, traveller reports)", "2026-12-08")


if __name__ == "__main__":
    main()
