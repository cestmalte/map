#!/usr/bin/env python3
"""Religion detail: full Pew 2020 breakdown and the main branch of the largest religion.

Inputs: data/input/religion-pew-2020.csv, data/input/religion-branch.csv.
Muslim-majority countries not listed in the branch file are Sunni-majority.
"""
import json
from common import entities, write_part, path
from names import resolver, read_pipe

COLS = ["Christianity", "Islam", "Unaffiliated", "Buddhism", "Hinduism", "Judaism", "Other / folk"]
BORROW = {"CYN": None}


def pct(v):
    return 0.0 if v.startswith("<") else float(v)


def main():
    r = resolver()
    pew = {r(x[0]): [pct(v) for v in x[1:8]] for x in read_pipe("religion-pew-2020.csv")}
    branch = {x[0]: x[1] for x in read_pipe("religion-branch.csv")}
    research = json.load(open(path("data", "parts", "research.json"), encoding="utf-8"))["countries"]
    out = {}
    for e in entities():
        cid = e["id"]
        o = {}
        if cid in pew:
            o["religion_mix"] = sorted([[n, v] for n, v in zip(COLS, pew[cid]) if v >= 0.5], key=lambda x: -x[1])
        main = (research.get(cid) or {}).get("religion")
        b = branch.get(cid)
        if not b and main == "Islam":
            b = "Sunni"
        if b:
            o["religion_branch"] = b
        out[cid] = o
    write_part("religion", out, "Pew Research Center religious composition 2020 (published 2026); branches: general reference", "2026-12-08")


if __name__ == "__main__":
    main()
