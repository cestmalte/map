#!/usr/bin/env python3
"""Visa requirements for German (DEU) and Polish (POL) passports, for /map.

Taken from data/visa-all.json (built by build_visa_all.py from Wikipedia,
CC BY-SA 4.0, overrides in data/input/visa-overrides.csv already applied),
so /map and /explore always agree. Run build_visa_all.py first.
"""
import csv
import json
from common import entities, write_part, path

PASSPORTS = {"DEU": "de", "POL": "pl"}
# Special regions shown on the parent country's card
SUBREGIONS = {"HKG": ("CHN", "Hong Kong"), "MAC": ("CHN", "Macao")}
STATUS = {"F": "visa free", "T": "eta", "A": "visa on arrival", "E": "e-visa",
          "V": "visa required", "N": "no admission", "H": "home"}


def parse(t):
    if t is None:
        return None
    return {"status": "visa free", "days": t} if isinstance(t, int) else {"status": STATUS[t]}


def main():
    with open(path("data", "visa-all.json"), encoding="utf-8") as f:
        va = json.load(f)
    ids = {e["id"] for e in entities()}
    out = {i: {} for i in ids}
    since = {}
    with open(path("data", "input", "visa-overrides.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            since[(row["passport"], row["destination"])] = row["since"]
    for pp_iso, pp in PASSPORTS.items():
        for dest, t in zip(va["dest"], va["p"][pp_iso]):
            v = parse(t)
            if v is None:
                continue
            if (pp_iso, dest) in since:
                v["since"] = since[(pp_iso, dest)]
            if dest in ids:
                out[dest][f"visa_{pp}"] = v
            elif dest in SUBREGIONS:
                parent, name = SUBREGIONS[dest]
                out[parent].setdefault(f"visa_{pp}_sub", []).append({"name": name, **v})
    missing = [i for i in ids if "visa_de" not in out[i]]
    if missing:
        print("  no visa data for:", missing)
    write_part("visa", out, va["source"], va["asOf"])


if __name__ == "__main__":
    main()
