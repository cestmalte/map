"""Shared helpers for the data build scripts (standard library only)."""
import json
import os
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "scripts", "cache")


def path(*p):
    return os.path.join(ROOT, *p)


def entities():
    with open(path("data", "entities.json"), encoding="utf-8") as f:
        return json.load(f)


def fetch(url, name, refresh=False):
    """Download url into scripts/cache/name once; return local path."""
    os.makedirs(CACHE, exist_ok=True)
    local = os.path.join(CACHE, name)
    if refresh or not os.path.exists(local):
        print(f"  downloading {url}")
        req = urllib.request.Request(url, headers={"User-Agent": "travel-map-builder"})
        with urllib.request.urlopen(req, timeout=60) as r, open(local, "wb") as f:
            f.write(r.read())
    return local


def write_part(topic, countries, source, as_of, note=None):
    """Write data/parts/<topic>.json, merged later by merge.py."""
    out = {"meta": {"topic": topic, "source": source, "asOf": as_of}, "countries": countries}
    if note:
        out["meta"]["note"] = note
    os.makedirs(path("data", "parts"), exist_ok=True)
    with open(path("data", "parts", f"{topic}.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1, sort_keys=True)
    print(f"OK {topic}: {len(countries)} countries")
