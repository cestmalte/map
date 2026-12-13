#!/usr/bin/env python3
"""Openly licensed replacements used by the public version (/explore): data/parts/open.json.

- lgbt_rights / lgbt_wiki: Wikipedia "LGBTQ rights by country or territory" (data/input/lgbt-wikipedia.csv).
  Score 0-100 = share of 7 rights (yes 1, partial 1/2); 0 if same-sex acts are illegal and the death penalty applies.
- pm25_wb: World Bank PM2.5 mean annual exposure 2023 (data/input/pm25-worldbank-2023.csv).
- en_pct / en_l1 / en_native: Wikipedia "List of countries by English-speaking population"
  (data/input/english-wikipedia.csv); en_native = English is the main or an official language.
"""
import json
from common import entities, write_part, path
from names import read_pipe

VAL = {"Y": 1, "A": 0.5, "N": 0}


def main():
    lg = {x[0]: x[1] for x in read_pipe("lgbt-wikipedia.csv")}
    pm = {x[0]: float(x[1]) for x in read_pipe("pm25-worldbank-2023.csv")}
    en = {x[0]: x[1:] for x in read_pipe("english-wikipedia.csv")}
    basics = json.load(open(path("data", "parts", "basics.json"), encoding="utf-8"))["countries"]
    research = json.load(open(path("data", "parts", "research.json"), encoding="utf-8"))["countries"]
    out = {}
    for e in entities():
        cid, o = e["id"], {}
        if cid in lg:
            r = lg[cid]
            o["lgbt_rights"] = r[:7]
            o["lgbt_wiki"] = 0 if (r[0] == "N" and r.endswith("D")) else round(100 * sum(VAL[x] for x in r[:7]) / 7)
        if cid in pm:
            o["pm25_wb"] = pm[cid]
        if cid in en and en[cid][0]:
            o["en_pct"] = float(en[cid][0])
            if en[cid][1]:
                o["en_l1"] = float(en[cid][1])
        main_lang = (research.get(cid) or {}).get("main_lang", "")
        if main_lang.startswith("English") or "English" in (basics.get(cid) or {}).get("languages", []):
            o["en_native"] = True
        out[cid] = o
    write_part("open", out, "Wikipedia: LGBTQ rights by country, English-speaking population (CC BY-SA 4.0); World Bank PM2.5 exposure 2023 (GBD 2023, CC BY 4.0)", "2026-12-13")


if __name__ == "__main__":
    main()
