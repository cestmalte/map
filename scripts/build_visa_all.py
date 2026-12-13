#!/usr/bin/env python3
"""Visa requirements for EVERY passport, for the public map (/explore).

Source: Wikipedia's "Visa requirements for <X> citizens" articles (CC BY-SA 4.0),
read by scripts/visa_wikipedia_scraper.js (runs in a browser, since Wikipedia
blocks the build container) into data/input/visa-wikipedia.json.
Because of ShareAlike, data/visa-all.json is CC BY-SA 4.0 too.

Writes data/visa-all.json, a compact matrix the browser loads once:
  {"asOf", "source", "licence", "dest": [ISO3...], "p": {PASSPORT_ISO3: [token per dest]}}
Tokens: number = visa-free days, "F" visa free (no limit given), "T" eTA,
"A" visa on arrival, "E" e-visa, "V" visa required, "N" no admission,
"H" own country, null = unknown.
Newer changes go in data/input/visa-overrides.csv (any passport).
"""
import csv
import json
from common import path

CODES = {"visa free": "F", "eta": "T", "visa on arrival": "A", "e-visa": "E",
         "visa required": "V", "no admission": "N"}
EU = "AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE".split()
SOURCE = "Wikipedia, “Visa requirements for … citizens” articles (CC BY-SA 4.0)"


def main():
    with open(path("data", "input", "visa-wikipedia.json"), encoding="utf-8") as f:
        wiki = json.load(f)
    dest = wiki["dest"]
    idx = {d: i for i, d in enumerate(dest)}
    p = wiki["p"]
    for row in p.values():
        # The Vatican has no border controls: whoever may enter Italy may visit ("1 day" on Wikipedia)
        if isinstance(row[idx["VAT"]], int):
            row[idx["VAT"]] = "F"
        # Thailand scrapped its 60-day visa exemption on 15 Sep 2026 and went back to 30 days
        # (nationthailand.com/news/general/40070641); not every article has caught up.
        if row[idx["THA"]] == 60:
            row[idx["THA"]] = 30
    # Northern Cyprus: EU and Turkish citizens enter with an ID card or passport, no visa
    for pp in EU + ["TUR"]:
        if pp in p and p[pp][idx["CYN"]] is None:
            p[pp][idx["CYN"]] = 90
    for pp in p:
        if pp in idx:
            p[pp][idx[pp]] = "H"
    with open(path("data", "input", "visa-overrides.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["passport"] in p and row["destination"] in idx:
                p[row["passport"]][idx[row["destination"]]] = int(row["days"]) if row["days"] else CODES[row["status"]]
    out = {"asOf": wiki["asOf"], "source": SOURCE, "licence": "CC BY-SA 4.0",
           "url": "https://en.wikipedia.org/wiki/Category:Visa_requirements_by_nationality",
           "dest": dest, "p": dict(sorted(p.items()))}
    with open(path("data", "visa-all.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    known = sum(t is not None for r in p.values() for t in r)
    print(f"OK visa-all: {len(p)} passports x {len(dest)} destinations, {known} cells known")


if __name__ == "__main__":
    main()
