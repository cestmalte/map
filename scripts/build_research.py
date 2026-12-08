#!/usr/bin/env python3
"""Researched estimates: language family, religion, daily budget, tipping, friendliness.

Input: data/input/research.csv (pipe-separated; see the header comments for
definitions and sources). Daily budget is stored in EUR and converted to the
local currency with the exchange-rate snapshot (data/parts/money.json).
"""
import json
from common import entities, write_part, path


def main():
    rows = {}
    with open(path("data", "input", "research.csv"), encoding="utf-8") as f:
        lines = [l.rstrip("\n") for l in f if l.strip() and not l.startswith("#")]
    head = lines[0].split("|")
    for l in lines[1:]:
        r = dict(zip(head, l.split("|")))
        rows[r["id"]] = r
    money = json.load(open(path("data", "parts", "money.json"), encoding="utf-8"))["countries"]
    out = {}
    for e in entities():
        cid = e["id"]
        r = rows.get(cid)
        if not r:
            print("  no research row for", cid)
            continue
        o = {
            "main_lang": r["main_lang"], "lang_family": r["family"], "lang_branch": r["branch"],
            "religion": r["religion"], "religion_pct": int(r["rel_pct"]),
            "budget_eur": int(r["budget_eur"]), "tip": r["tip"], "friendly": int(r["friendly"]),
        }
        if r["tip_note"]:
            o["tip_note"] = r["tip_note"]
        fx = money.get(cid, {}).get("fx")
        if fx and fx["code"] != "EUR":
            o["budget_local"] = {"code": fx["code"], "amount": round(o["budget_eur"] * fx["rate"])}
        out[cid] = o
    extra = set(rows) - {e["id"] for e in entities()}
    if extra:
        print("  unknown ids in research.csv:", extra)
    write_part("research", out, "Researched estimates (language, religion ~Pew 2020, budget, tipping, friendliness)", "2026-12-08")


if __name__ == "__main__":
    main()
