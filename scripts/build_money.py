#!/usr/bin/env python3
"""Exchange rate and "is it favourable?" per country.

Favourable = how many units of local currency one euro buys today, compared with
its long-run average:
  - 5-year average of ECB reference rates where the ECB publishes the currency
  - otherwise the average of monthly rates since April 2024
Countries with inflation above 15% are marked "high inflation": a stronger euro
there is eaten up by rising prices, so the comparison would mislead.

Input: data/input/exchange-snapshot.csv (see its header for sources/dates).
Refresh it by re-running the queries described there.
"""
import csv
from common import entities, write_part, path
import json

AS_OF = "2026-12-07"
PREFER = {"PAN": "USD", "FSM": "USD", "KIR": "AUD", "TUV": "AUD", "ZWE": "USD", "SLV": "USD",
          "ECU": "USD", "TLS": "USD", "BTN": "BTN", "CUB": "CUP"}
HIGH_INFLATION = 15


def main():
    rates = {}
    with open(path("data", "input", "exchange-snapshot.csv"), encoding="utf-8") as f:
        rows = [l for l in f if not l.startswith("#")]
    for r in csv.DictReader(rows):
        if r["latest"]:
            rates[r["code"]] = r
    basics = json.load(open(path("data", "parts", "basics.json"), encoding="utf-8"))["countries"]
    out = {}
    for e in entities():
        cid = e["id"]
        b = basics.get(cid, {})
        codes = [c["code"] for c in b.get("currencies", [])]
        code = PREFER.get(cid) if PREFER.get(cid) in rates else next((c for c in codes if c in rates), None)
        if not code:
            continue
        r = rates[code]
        latest = float(r["latest"])
        if code == "EUR":
            out[cid] = {"fx": {"code": "EUR", "rate": 1, "status": "euro"}}
            continue
        avg, basis = (float(r["avg_5y"]), "5-year average") if r["avg_5y"] else (float(r["avg_short"]), "average since Apr 2024")
        change = latest / avg - 1  # > 0: the euro buys more than usual
        fx = {"code": code, "rate": latest, "avg": avg, "basis": basis, "change": round(change, 4)}
        infl = b.get("inflation_pct")
        if infl is not None and infl > HIGH_INFLATION:
            fx["status"] = "high-inflation"
            fx["inflation"] = infl
        out[cid] = {"fx": fx}
    write_part("money", out, "Exchange rates: fawazahmed0 currency-api, ECB reference rates", AS_OF)


if __name__ == "__main__":
    main()
