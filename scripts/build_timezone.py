#!/usr/bin/env python3
"""Time zone of each country's capital (IANA zone nearest to the capital in zone.tab),
its UTC offset in January and July, and how many distinct offsets the country spans."""
import json
import math
from datetime import datetime
from zoneinfo import ZoneInfo
from common import entities, write_part, fetch

RC = "https://gitlab.com/restcountries/restcountries/-/raw/master/src/main/resources/countriesV3.1.json"
ALIAS = {"XKX": "UNK"}
ISO2_FIX = {"XKX": "XK", "CYN": "CY"}
EXTRA_ZONES = {"XK": [("Europe/Belgrade", 42.67, 21.17)]}  # zone.tab has no Kosovo row


def zone_tab():
    zones = {}
    for line in open("/usr/share/zoneinfo/zone.tab", encoding="utf-8"):
        if line.startswith("#"):
            continue
        cc, coord, tz = line.rstrip("\n").split("\t")[:3]
        # +DDMM+DDDMM or +DDMMSS+DDDMMSS
        i = max(coord.rfind("+"), coord.rfind("-"))
        lat, lon = coord[:i], coord[i:]
        def dm(s, deg):
            sign = -1 if s[0] == "-" else 1
            s = s[1:]
            d, m, sec = int(s[:deg]), int(s[deg:deg + 2]), int(s[deg + 2:] or 0)
            return sign * (d + m / 60 + sec / 3600)
        zones.setdefault(cc, []).append((tz, dm(lat, 2), dm(lon, 3)))
    zones.update(EXTRA_ZONES)
    return zones


def offset(tz, month):
    return ZoneInfo(tz).utcoffset(datetime(2026, month, 15, 12)).total_seconds() / 3600


def main():
    zones = zone_tab()
    rc = {c["cca3"]: c for c in json.load(open(fetch(RC, "restcountries-v3.1.json"), encoding="utf-8"))}
    out = {}
    for e in entities():
        cid = e["id"]
        cc = ISO2_FIX.get(cid, e["iso2"])
        cands = zones.get(cc)
        if not cands:
            print("  no zone for", cid)
            continue
        cap = (rc.get(ALIAS.get(cid, cid), {}).get("capitalInfo") or {}).get("latlng")
        if cap:
            tz = min(cands, key=lambda z: math.hypot(z[1] - cap[0], (z[2] - cap[1]) * math.cos(math.radians(cap[0]))))[0]
        else:
            tz = cands[0][0]
        offs = {offset(z[0], 1) for z in cands} | {offset(z[0], 7) for z in cands}
        out[cid] = {"tz": tz, "utc_jan": offset(tz, 1), "utc_jul": offset(tz, 7), "tz_count": len({offset(z[0], 1) for z in cands})}
    write_part("timezone", out, "IANA time zone database (zone.tab), capital's zone", "2026-12-08")


if __name__ == "__main__":
    main()
