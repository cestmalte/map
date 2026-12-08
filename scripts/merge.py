#!/usr/bin/env python3
"""Merge data/parts/*.json into data/countries.json (what the site loads)."""
import glob
import json
import os
from common import path

merged, sources = {}, []
for f in sorted(glob.glob(path("data", "parts", "*.json"))):
    part = json.load(open(f, encoding="utf-8"))
    sources.append(part["meta"])
    for cid, fields in part["countries"].items():
        merged.setdefault(cid, {}).update(fields)
with open(path("data", "countries.json"), "w", encoding="utf-8") as f:
    json.dump({"meta": {"sources": sources}, "countries": merged}, f, ensure_ascii=False, separators=(",", ":"))
print(f"OK merged {len(sources)} parts, {len(merged)} countries")
