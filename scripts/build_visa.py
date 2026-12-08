#!/usr/bin/env python3
"""Visa requirements for German (DEU) and Polish (POL) passports.

Source: Passport Index dataset, imorte/passport-index-data (MIT), tidy ISO3 CSV.
Changes after the dataset date go in data/input/visa-overrides.csv.
Requirement values: number of visa-free days, "visa free", "eta",
"visa on arrival", "e-visa", "visa required", "no admission", -1 (own country).
"""
import csv
from common import fetch, entities, write_part, path

URL = "https://raw.githubusercontent.com/imorte/passport-index-data/main/passport-index-tidy-iso3.csv"
AS_OF = "2026-02-17"
PASSPORTS = {"DEU": "de", "POL": "pl"}
# Not in the dataset: EU citizens enter Northern Cyprus with ID card or passport, no visa
MANUAL = {"CYN": {"status": "visa free", "days": 90}}
# Special regions shown on the parent country's card
SUBREGIONS = {"HKG": ("CHN", "Hong Kong"), "MAC": ("CHN", "Macao")}


def parse(req):
    req = req.strip()
    if req.lstrip("-").isdigit():
        n = int(req)
        return {"status": "home"} if n == -1 else {"status": "visa free", "days": n}
    return {"status": req}


def main():
    ids = {e["id"] for e in entities()}
    out = {i: {} for i in ids}
    with open(fetch(URL, "passport-index-tidy-iso3.csv", refresh=True), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            pp = PASSPORTS.get(row["Passport"])
            if not pp:
                continue
            dest = row["Destination"]
            v = parse(row["Requirement"])
            if dest in ids:
                out[dest][f"visa_{pp}"] = v
            elif dest in SUBREGIONS:
                parent, name = SUBREGIONS[dest]
                out[parent].setdefault(f"visa_{pp}_sub", []).append({"name": name, **v})
    for cid, v in MANUAL.items():
        for pp in PASSPORTS.values():
            out[cid][f"visa_{pp}"] = dict(v)
    # Newer changes than the dataset: data/input/visa-overrides.csv
    with open(path("data", "input", "visa-overrides.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            pp = PASSPORTS[row["passport"]]
            v = {"status": row["status"], "since": row["since"]}
            if row["days"]:
                v["days"] = int(row["days"])
            out[row["destination"]][f"visa_{pp}"] = v
    missing = [i for i in ids if "visa_de" not in out[i]]
    if missing:
        print("  no visa data for:", missing)
    write_part("visa", out, "Passport Index dataset (imorte/passport-index-data)", AS_OF)


if __name__ == "__main__":
    main()
