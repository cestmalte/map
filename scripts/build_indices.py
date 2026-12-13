#!/usr/bin/env python3
"""English level (EF EPI 2025), Global Peace Index 2026, Equaldex LGBT Equality Index, IQAir PM2.5 2025,
median age (CIA World Factbook 2024),
Human Development Index (UNDP HDR 2026), Gini index (World Bank, latest survey).

Inputs: data/input/ef-epi-2025.csv, gpi-2026.csv, equaldex.csv (snapshots, see headers).
Countries missing from EF whose main or official language is English count as English-speaking.
"""
import json
from common import entities, write_part, path
from names import resolver, read_pipe


def main():
    r = resolver()
    ef = {r(x[0]): (x[1], int(x[2])) for x in read_pipe("ef-epi-2025.csv")}
    gpi = {r(x[0]): (int(x[1]), float(x[2])) for x in read_pipe("gpi-2026.csv")}
    eq = {r(x[0]): x[1:] for x in read_pipe("equaldex.csv")}
    pm = {r(x[0]): float(x[1]) for x in read_pipe("iqair-2025.csv")}
    age = {r(x[0]): float(x[1]) for x in read_pipe("median-age-2024.csv")}
    hdi = {r(x[0]): float(x[1]) for x in read_pipe("hdi-2025.csv")}
    cpi = {r(x[0]): int(x[1]) for x in read_pipe("cpi-2025.csv")}
    # V-Dem Liberal Democracy Index 2025 (rows keyed by ISO3; first value column = 2025)
    vdem = {x[0]: float(x[1]) for x in read_pipe("vdem-ldi.csv") if x[1]}
    gini = {x[0]: (float(x[1]), int(x[2])) for x in read_pipe("gini-wb.csv")}
    basics = json.load(open(path("data", "parts", "basics.json"), encoding="utf-8"))["countries"]
    research = json.load(open(path("data", "parts", "research.json"), encoding="utf-8"))["countries"]
    out = {}
    for e in entities():
        cid = e["id"]
        o = {}
        main_lang = (research.get(cid) or {}).get("main_lang", "")
        langs = (basics.get(cid) or {}).get("languages", [])
        if main_lang.startswith("English"):
            o["english"] = "native"
        elif cid in ef:
            o["english"] = ef[cid][0].lower().replace(" ", "")  # veryhigh/high/moderate/low/verylow
            o["english_score"] = ef[cid][1]
        elif "English" in langs:
            o["english"] = "native"
            o["english_official"] = True
        if cid in age:
            o["median_age"] = age[cid]
        if cid in cpi:
            o["cpi"] = cpi[cid]
        if cid in vdem:
            o["democracy"] = vdem[cid]
        if cid in hdi:
            o["hdi"] = hdi[cid]
        if cid in gini:
            o["gini"], o["gini_year"] = gini[cid]
        if cid in pm:
            o["pm25"] = pm[cid]
        if cid in gpi:
            o["gpi_rank"], o["gpi"] = gpi[cid]
        src = "CYP" if cid == "CYN" else cid
        if src in eq:
            eqi, legal, op = eq[src]
            o["lgbt"] = int(eqi)
            o["lgbt_legal"] = int(legal)
            if op != "-":
                o["lgbt_opinion"] = int(op.rstrip("*"))
            if src != cid:
                o["lgbt_borrowed"] = src
        out[cid] = o
    write_part("indices", out, "EF EPI 2025; Global Peace Index 2026; Equaldex Equality Index; IQAir World Air Quality Report 2025; CIA World Factbook 2024 median age; UNDP HDR 2026 (HDI 2025); World Bank Gini; TI CPI 2025; V-Dem Liberal Democracy Index v16 (2025, CC BY-SA 4.0)", "2026-12-13")


if __name__ == "__main__":
    main()
