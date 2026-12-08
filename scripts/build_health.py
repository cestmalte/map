#!/usr/bin/env python3
"""Vaccines per country, in three groups for the card:

  required            yellow fever certificate needed to enter (WHO list of countries
                      requiring it from all travellers; CDC "required" otherwise ignored
                      because it usually only applies when arriving from a risk country)
  highly recommended  CDC "recommended for most / all travelers"
  recommended         CDC "consider" / "for some travelers" / specific activities

Input: data/input/cdc-vaccines.txt (parsed from CDC destination pages; see header).
Routine vaccines (MMR, tetanus, hepatitis B, flu, COVID) are left out: they apply everywhere.
"""
import re
import unicodedata
from common import entities, write_part, path

NAMES = {"A": "Hepatitis A", "T": "Typhoid", "R": "Rabies", "J": "Japanese encephalitis",
         "C": "Cholera", "P": "Polio booster", "M": "Meningococcal", "E": "Tick-borne encephalitis",
         "Y": "Yellow fever"}
# WHO: countries requiring a yellow fever certificate from all arriving travellers
YF_ALL = {"AGO", "BEN", "BFA", "BDI", "CMR", "CAF", "COG", "CIV", "COD", "GAB", "GHA",
          "GNB", "LBR", "MLI", "NER", "SLE", "SSD", "TGO", "UGA"}
SLUG_ALIAS = {"the-bahamas": "BHS", "burma": "MMR", "ivory-coast": "CIV", "congo": "COG",
              "democratic-republic-of-congo": "COD", "the-gambia": "GMB", "east-timor": "TLS",
              "st-kitts-and-nevis": "KNA", "united-kingdom": "GBR", "united-arab-emirates": "ARE",
              "north-korea": "PRK", "south-korea": "KOR", "turkey": "TUR", "cape-verde": "CPV",
              "eswatini": "SWZ", "czechia": "CZE", "kosovo": "XKX", "russia": "RUS",
              "sao-tome-and-principe": "STP", "micronesia": "FSM", "vietnam": "VNM",
              "laos": "LAO", "syria": "SYR", "iran": "IRN", "brunei": "BRN", "moldova": "MDA",
              "bolivia": "BOL", "venezuela": "VEN", "tanzania": "TZA"}
# Countries without their own CDC page: use the closest one
BORROW = {"CYN": "CYP", "VAT": "ITA", "PSE": "ISR", "DEU": "DEU"}


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]+", "-", s).strip("-")


def main():
    ents = entities()
    by_slug = {slugify(e["name"]): e["id"] for e in ents}
    text = " ".join(l for l in open(path("data", "input", "cdc-vaccines.txt"), encoding="utf-8") if not l.startswith("#"))
    raw = {}
    for item in text.split():
        slug, codes = item.split("=", 1)
        cid = SLUG_ALIAS.get(slug) or by_slug.get(slug)
        if not cid:
            print("  unmatched CDC slug:", slug)
            continue
        raw[cid] = codes
    out = {}
    for e in ents:
        cid = e["id"]
        codes = raw.get(cid) if cid in raw else raw.get(BORROW.get(cid, ""), None)
        if codes is None:
            # CDC has no page for the USA (its home country); no travel vaccines beyond routine
            codes = ""
        req, high, rec, malaria = [], [], [], None
        for code, mod in re.findall(r"([ATRJCPMEYm])([+!]?)", codes):
            if code == "m":
                malaria = "all" if mod == "+" else "some"
                continue
            name = NAMES[code]
            if code == "Y" and mod == "!":
                (req if cid in YF_ALL else high).append(name)
            elif mod == "+":
                high.append(name)
            else:
                rec.append(name)
        o = {"vax_required": req, "vax_high": high, "vax_rec": rec}
        if malaria:
            o["malaria"] = malaria
        if cid in BORROW and cid != "DEU":
            o["vax_note"] = f"Based on CDC advice for {next(x['name'] for x in ents if x['id'] == BORROW[cid])}"
        out[cid] = o
    write_part("health", out, "CDC Travelers' Health destination pages; WHO yellow fever list", "2026-12-08")


if __name__ == "__main__":
    main()
