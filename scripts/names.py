"""Resolve country names from outside lists (EF, GPI, Equaldex, Wikipedia) to our ids."""
import json
import os
import unicodedata
from common import entities, CACHE

EXTRA = {
    "ivory coast": "CIV", "cote d'ivoire": "CIV", "east timor": "TLS", "timor-leste": "TLS",
    "turkiye": "TUR", "czechia": "CZE", "czech republic": "CZE", "the gambia": "GMB", "gambia": "GMB",
    "republic of the congo": "COG", "congo": "COG", "democratic republic of the congo": "COD", "dr congo": "COD", "d.r. congo": "COD", "palestinian territories": "PSE",
    "united states of america": "USA", "united states": "USA", "usa": "USA", "vatican city": "VAT",
    "federated states of micronesia": "FSM", "micronesia": "FSM", "eswatini": "SWZ", "swaziland": "SWZ",
    "cape verde": "CPV", "cabo verde": "CPV", "sao tome and principe": "STP", "palestine": "PSE",
    "north korea": "PRK", "south korea": "KOR", "laos": "LAO", "russia": "RUS", "syria": "SYR",
    "iran": "IRN", "vietnam": "VNM", "brunei": "BRN", "moldova": "MDA", "bolivia": "BOL",
    "venezuela": "VEN", "tanzania": "TZA", "kosovo": "XKX", "northern cyprus": "CYN", "taiwan": "TWN",
    "north macedonia": "MKD", "myanmar": "MMR", "burma": "MMR", "hong kong": None, "macau": None,
}


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().strip()
    return s.replace("’", "'")


def resolver():
    table = {}
    rc = os.path.join(CACHE, "restcountries-v3.1.json")
    if os.path.exists(rc):
        for c in json.load(open(rc, encoding="utf-8")):
            cid = "XKX" if c["cca3"] == "UNK" else c["cca3"]
            for n in [c["name"]["common"], c["name"]["official"], *c.get("altSpellings", [])]:
                table.setdefault(norm(n), cid)
    for e in entities():
        table[norm(e["name"])] = e["id"]
    for k, v in EXTRA.items():
        table[norm(k)] = v
    ids = {e["id"] for e in entities()}

    def resolve(name):
        cid = table.get(norm(name), "?")
        return cid if cid in ids or cid is None else "?"
    return resolve


def read_pipe(name):
    """Rows of a pipe-separated data/input file, skipping # comments."""
    from common import path
    out = []
    for line in open(path("data", "input", name), encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#"):
            out.append([x.strip() for x in line.split("|")])
    return out
