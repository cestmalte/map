#!/usr/bin/env python3
"""Build the map geometry and the list of the 198 countries.

Input : Natural Earth 1:50m admin-0 countries (public domain), downloaded to
        scripts/cache/ on first run.
Output: data/world.topo.json  - simplified shapes, each tagged with `id`
                                (the country it belongs to) and `part`
                                (its own ISO code, e.g. GRL for Greenland)
        data/entities.json    - the 198 countries: id, iso2, name

Countries = 193 UN members + Palestine, Vatican, Taiwan, Kosovo, Northern Cyprus.
Dependencies and territories (Greenland, Puerto Rico, Hong Kong ...) are drawn,
but belong to their sovereign country: clicking them opens that country and they
count as visited when the sovereign is visited.

Run: python3 scripts/build_geo.py   (needs `npx mapshaper` for simplification)
"""
import json
import os
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "scripts", "cache")
NE_URL = ("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
          "master/geojson/ne_50m_admin_0_countries.geojson")

# Natural Earth sovereign codes (SOV_A3) whose sovereign is not ADM0 itself
SOV_TO_ID = {
    "US1": "USA", "GB1": "GBR", "NZ1": "NZL", "NL1": "NLD", "KA1": "KAZ",
    "IS1": "ISR", "FR1": "FRA", "FI1": "FIN", "DN1": "DNK", "CU1": "CUB",
    "CH1": "CHN", "AU1": "AUS",
}
# Natural Earth ADM0_A3 -> our id, where they differ
ADM_TO_ID = {"KOS": "XKX", "PSX": "PSE", "SOL": "SOM", "SDS": "SSD"}
# Shapes that belong to no country in our list (drawn, not clickable)
NO_COUNTRY = {"ATA", "SAH", "KAS"}
# Shape codes that differ from ours (Somaliland stays its own shape, part of Somalia)
PART_FIX = {"KOS": "XKX", "PSX": "PSE", "SDS": "SSD"}

NAMES = {  # clean English names
    "USA": "United States", "GBR": "United Kingdom", "COD": "DR Congo",
    "COG": "Republic of the Congo", "CAF": "Central African Republic",
    "BIH": "Bosnia and Herzegovina", "DOM": "Dominican Republic",
    "GNQ": "Equatorial Guinea", "SSD": "South Sudan", "MHL": "Marshall Islands",
    "SLB": "Solomon Islands", "ATG": "Antigua and Barbuda",
    "KNA": "Saint Kitts and Nevis", "VCT": "Saint Vincent and the Grenadines",
    "LCA": "Saint Lucia", "STP": "São Tomé and Príncipe", "SWZ": "Eswatini",
    "CIV": "Côte d'Ivoire", "CYN": "Northern Cyprus", "XKX": "Kosovo",
    "PSE": "Palestine", "VAT": "Vatican City", "CZE": "Czechia",
    "TLS": "Timor-Leste", "CPV": "Cabo Verde", "FSM": "Micronesia",
    "BHS": "Bahamas", "GMB": "Gambia", "TUR": "Turkey", "SRB": "Serbia", "MKD": "North Macedonia",
    "PRK": "North Korea", "KOR": "South Korea", "LAO": "Laos", "SYR": "Syria",
    "IRN": "Iran", "RUS": "Russia", "VNM": "Vietnam", "BRN": "Brunei",
    "TZA": "Tanzania", "BOL": "Bolivia", "VEN": "Venezuela", "MDA": "Moldova",
}
ISO2_FIX = {"XKX": "XK", "CYN": "", "FRA": "FR", "NOR": "NO", "PSE": "PS"}


def load_ne():
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, "ne_50m_admin_0_countries.geojson")
    if not os.path.exists(path):
        print("Downloading Natural Earth 50m ...")
        urllib.request.urlretrieve(NE_URL, path)
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def country_id(p):
    adm, sov = p["ADM0_A3"], p["SOV_A3"]
    if adm in NO_COUNTRY:
        return None
    if adm in ADM_TO_ID:
        return ADM_TO_ID[adm]
    if sov in SOV_TO_ID:
        return SOV_TO_ID[sov]
    return adm


def main():
    ne = load_ne()
    entities = {}
    feats = []
    for f in ne["features"]:
        p = f["properties"]
        cid = country_id(p)
        part = PART_FIX.get(p["ADM0_A3"], p["ADM0_A3"])
        is_main = cid is not None and part == cid
        if is_main:
            iso2 = ISO2_FIX.get(cid, p["ISO_A2_EH"])
            entities[cid] = {
                "id": cid,
                "iso2": "" if iso2 == "-99" else iso2,
                "name": NAMES.get(cid, p["ADMIN"]),
            }
        feats.append({"type": "Feature",
                      "properties": {"id": cid or "", "part": part,
                                     "partName": p["NAME_LONG"]},
                      "geometry": f["geometry"]})
    ids = sorted(entities)
    if len(ids) != 198:
        sys.exit(f"Expected 198 countries, got {len(ids)}: check the mapping")

    tmp = os.path.join(CACHE, "tagged.geojson")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": feats}, f)
    out = os.path.join(ROOT, "data", "world.topo.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run(["npx", "--yes", "mapshaper", "-i", tmp,
                    "-simplify", "25%", "keep-shapes",
                    "-o", out, "format=topojson", "quantization=1e5",
                    "id-field=part"], check=True)
    with open(os.path.join(ROOT, "data", "entities.json"), "w",
              encoding="utf-8") as f:
        json.dump([entities[i] for i in ids], f, ensure_ascii=False, indent=1)
    print(f"OK: {len(ids)} countries, {len(feats)} shapes")


if __name__ == "__main__":
    main()
