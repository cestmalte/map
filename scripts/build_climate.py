#!/usr/bin/env python3
"""Monthly climate per country: mean temperature, rain, sunshine hours.

Inputs (data/input/): climate-city.csv (one city, all three series; wins),
climate-temp.csv, climate-sun.csv, climate-rain.csv (Wikipedia city lists).
Countries without own data borrow a neighbour's (BORROW) and say so.
"""
from common import entities, write_part
from names import resolver, read_pipe

BORROW = {"PSE": "ISR", "XKX": "MKD", "VAT": "ITA", "SMR": "ITA", "CYN": "CYP"}


def num(v):
    return float(v.replace("−", "-"))


def main():
    r = resolver()
    series = {"temp": {}, "sun": {}, "rain": {}}
    for kind, f in (("temp", "climate-temp.csv"), ("sun", "climate-sun.csv"), ("rain", "climate-rain.csv")):
        for row in read_pipe(f):
            series[kind].setdefault(r(row[0]), (row[1], [num(v) for v in row[2:14]]))
    city = {}
    for row in read_pipe("climate-city.csv"):
        cid = r(row[0])
        kind = {"MEAN": "temp", "RAIN": "rain", "SUN": "sun"}[row[2]]
        city.setdefault(cid, {})[kind] = (row[1], [num(v) for v in row[3:15]])
    out = {}
    for e in entities():
        cid = e["id"]
        src = BORROW.get(cid, cid)
        if src != cid and (src in city or src in series["temp"]):
            pass
        elif src != cid:
            src = cid
        d = city.get(src) or {k: series[k].get(src) for k in series}
        if not d.get("temp") and not d.get("sun"):
            continue
        o = {}
        for k in ("temp", "rain", "sun"):
            if d.get(k):
                o[k] = d[k][1]
                o.setdefault("city", d[k][0])
                if d[k][0] != o["city"]:
                    o[k + "_city"] = d[k][0]
        if src != cid:
            o["borrowed"] = src
        out[cid] = {"climate": o}
    print(f"  climate for {len(out)} countries; temp {sum('temp' in v['climate'] for v in out.values())}, "
          f"sun {sum('sun' in v['climate'] for v in out.values())}, rain {sum('rain' in v['climate'] for v in out.values())}")
    write_part("climate", out, "Wikipedia climate tables (WMO/national met service normals)", "2026-12-08")


if __name__ == "__main__":
    main()
