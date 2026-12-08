#!/usr/bin/env python3
"""Risk levels from the German Federal Foreign Office (Auswärtiges Amt) open data.

API: https://www.auswaertiges-amt.de/opendata/travelwarning  (no key needed)
Levels used on the map (3, as agreed):
  warning  = Reisewarnung (travel warning for the whole country)
  partial  = Teilreisewarnung (travel warning for parts of the country)
  none     = only the general safety advice (Reise- und Sicherheitshinweise)
Northern Cyprus uses Cyprus's entry (the AA covers it on the Cyprus page).
"""
import datetime
import json
import os
from common import fetch, entities, write_part, CACHE

URL = "https://www.auswaertiges-amt.de/opendata/travelwarning"
PAGE = "https://www.auswaertiges-amt.de/de/ReiseUndSicherheit/reise-und-sicherheitshinweise"


def load():
    try:
        return json.load(open(fetch(URL, "aa-travelwarning.json", refresh=True), encoding="utf-8"))
    except Exception as e:  # offline: fall back to the last snapshot
        print("  download failed, using cached snapshot:", e)
        return json.load(open(os.path.join(CACHE, "aa-travelwarning.json"), encoding="utf-8"))


def main():
    resp = load()["response"]
    latest = 0
    by_iso3 = {}
    for key, v in resp.items():
        if not isinstance(v, dict):
            continue
        latest = max(latest, v.get("lastModified") or 0)
        lvl = "warning" if v.get("warning") or v.get("situationWarning") else \
              "partial" if v.get("partialWarning") or v.get("situationPartWarning") else "none"
        by_iso3[v["iso3CountryCode"]] = lvl
    by_iso3.setdefault("CYN", by_iso3.get("CYP"))
    out = {}
    for e in entities():
        cid = e["id"]
        if cid == "DEU":
            out[cid] = {"risk": "home"}
        elif cid in by_iso3:
            out[cid] = {"risk": by_iso3[cid]}
        else:
            print("  no AA entry for", cid)
    latest = latest or resp.get("lastModified") or 0
    as_of = datetime.datetime.fromtimestamp(latest, datetime.timezone.utc).date().isoformat()
    write_part("risk", out, "Auswärtiges Amt travel warnings (open data)", as_of,
               note=PAGE)


if __name__ == "__main__":
    main()
