#!/usr/bin/env python3
"""Visa requirements for EVERY passport, for the public map (/explore).

Source: Passport Index dataset, imorte/passport-index-data (MIT), tidy ISO3 CSV.
Writes data/visa-all.json, a compact matrix the browser loads once:
  {"asOf", "dest": [ISO3...], "p": {PASSPORT_ISO3: [token per dest]}}
Tokens: number = visa-free days, "F" visa free (no limit given), "T" eTA,
"A" visa on arrival, "E" e-visa, "V" visa required, "N" no admission,
"H" own country, null = unknown.
Newer changes go in data/input/visa-overrides.csv (any passport).
"""
import csv
import json
from common import fetch, entities, path

URL = "https://raw.githubusercontent.com/imorte/passport-index-data/main/passport-index-tidy-iso3.csv"
AS_OF = "2026-02-17"
CODES = {"visa free": "F", "eta": "T", "visa on arrival": "A", "e-visa": "E",
         "visa required": "V", "no admission": "N"}
EXTRA_DEST = ["HKG", "MAC"]  # shown on China's card
EU = "AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE".split()


def token(req):
    req = req.strip()
    if req.lstrip("-").isdigit():
        n = int(req)
        return "H" if n == -1 else n
    return CODES[req]


def main():
    ids = sorted(e["id"] for e in entities())
    dest = ids + EXTRA_DEST
    idx = {d: i for i, d in enumerate(dest)}
    p = {}
    with open(fetch(URL, "passport-index-tidy-iso3.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            d = idx.get(row["Destination"])
            if d is None:
                continue
            p.setdefault(row["Passport"], [None] * len(dest))[d] = token(row["Requirement"])
    # Northern Cyprus is not in the dataset: EU and Turkish citizens enter visa free (90 days).
    for pp in EU + ["TUR"]:
        if pp in p:
            p[pp][idx["CYN"]] = 90
    # Thailand scrapped its 60-day visa exemption on 15 Sep 2026 and went back to 30 days
    # (nationthailand.com/news/general/40070641). Some nationalities went lower; check before travel.
    for row in p.values():
        if row[idx["THA"]] == 60:
            row[idx["THA"]] = 30
    for pp in p:
        if pp in idx:
            p[pp][idx[pp]] = "H"
    with open(path("data", "input", "visa-overrides.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["passport"] in p and row["destination"] in idx:
                p[row["passport"]][idx[row["destination"]]] = int(row["days"]) if row["days"] else CODES[row["status"]]
    out = {"asOf": AS_OF, "source": "Passport Index dataset (imorte/passport-index-data)",
           "dest": dest, "p": dict(sorted(p.items()))}
    with open(path("data", "visa-all.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"OK visa-all: {len(p)} passports x {len(dest)} destinations")


if __name__ == "__main__":
    main()
