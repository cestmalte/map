#!/usr/bin/env python3
"""Median age (CIA World Factbook 2024), Human Development Index (UNDP HDR 2026), Gini index (World Bank, latest survey),
Corruption Perceptions Index 2025, V-Dem Liberal Democracy Index. English, LGBTQ+ laws and air: see build_open.py.
"""
from common import entities, write_part
from names import resolver, read_pipe


def main():
    r = resolver()
    age = {r(x[0]): float(x[1]) for x in read_pipe("median-age-2024.csv")}
    hdi = {r(x[0]): float(x[1]) for x in read_pipe("hdi-2025.csv")}
    cpi = {r(x[0]): int(x[1]) for x in read_pipe("cpi-2025.csv")}
    # V-Dem Liberal Democracy Index 2025 (rows keyed by ISO3; first value column = 2025)
    vdem = {x[0]: float(x[1]) for x in read_pipe("vdem-ldi.csv") if x[1]}
    gini = {x[0]: (float(x[1]), int(x[2])) for x in read_pipe("gini-wb.csv")}
    out = {}
    for e in entities():
        cid = e["id"]
        o = {}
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
        out[cid] = o
    write_part("indices", out, "CIA World Factbook 2024 median age; UNDP HDR 2026 (HDI 2025); World Bank Gini; TI CPI 2025; V-Dem Liberal Democracy Index v16 (2025, CC BY-SA 4.0)", "2026-12-13")


if __name__ == "__main__":
    main()
