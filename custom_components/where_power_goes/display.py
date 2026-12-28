"""What the panel and cards draw. Nothing here needs Home Assistant, so dev/preview.py runs the same code."""
from __future__ import annotations

import asyncio

FUELS = {"WIND": "wind", "CCGT": "gas", "OCGT": "gas", "NUCLEAR": "nuclear", "BIOMASS": "biomass", "NPSHYD": "hydro", "PS": "hydro", "SOLAR": "solar"}
SOURCES = ("nuclear", "gas", "wind", "solar", "hydro", "biomass", "imports", "other")
PATHS = {
    "summary": "summary", "best": "best-time?hours=3&within=24", "off": "figures/homes-off/history?span=day",
    **{t: f"tables/{t}" for t in ("forecast", "stations", "generation", "prices", "wasted-wind-today", "power-cuts", "undersea-links", "regions")},
}


async def gather(get, figures: dict, region: str) -> dict:
    """One small reply for every card. A source that fails leaves its own picture empty, not the whole panel."""
    replies = await asyncio.gather(*(get(p) for p in PATHS.values()), return_exceptions=True)
    got = {k: r for k, r in zip(PATHS, replies) if isinstance(r, dict)}
    if not got:
        raise next(r for r in replies if isinstance(r, BaseException))
    rows = lambda name: got.get(name, {}).get("data") or []  # noqa: E731
    summary, cables = got.get("summary", {}), {}
    for r in rows("undersea-links"):
        cables[r["country"]] = cables.get(r["country"], 0) + (r["mw"] or 0)
    mix = [[r["time"], *((r.get(f"{s}_mw") or 0) for s in SOURCES)] for r in rows("generation")]
    credits = {c.strip() for r in got.values() for c in (r.get("credit") or "").split(". ")}
    credits |= {s["credit"] for f in figures.values() for s in f.get("sources") or [] if s.get("credit")}
    return {
        "at": summary.get("at"), "headline": summary.get("headline"), "flow": summary.get("flow"), "best": got.get("best"),
        "figures": {k: f.get("value") for k, f in figures.items()},
        "carbon": [[r["time"], r["carbon_g_per_kwh"]] for r in rows("forecast") if r["carbon_g_per_kwh"] is not None],
        "mix": mix[::3] + mix[-1:] if len(mix) % 3 != 1 else mix[::3],
        "waste": [[r["time"], r["wasted_mw"] or 0] for r in rows("wasted-wind-today")],
        "prices": [[r["time"], r["price_per_mwh"]] for r in rows("prices") if r["price_per_mwh"] is not None],
        "off": [p for p in rows("off") if p[1] is not None][::4],
        "cables": sorted(cables.items(), key=lambda c: -c[1]),
        "stations": sorted(([r["lat"], r["lon"], r["mw"], FUELS[r["fuel"]]] for r in rows("stations") if r["fuel"] in FUELS and (r["mw"] or 0) > 25 and r["lat"] is not None), key=lambda s: -s[2]),
        "cuts": [[r["lat"], r["lon"]] for r in rows("power-cuts") if r["lat"] is not None and not r["planned"]],
        "regions": sorted(([r["name"], r["properties_off"] or 0] for r in rows("regions")), key=lambda r: -r[1]),
        "region": next((r for r in rows("regions") if r["region"] == region), None),
        "credits": sorted(c.rstrip(".") for c in credits if c),
    }


def outline(geo: dict) -> list:
    """Region shapes as rings of [lon, lat], without the specks that are too small to see."""
    rings = []
    for feature in geo["features"]:
        g = feature["geometry"]
        shapes = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        rings.append([[[round(x, 3), round(y, 3)] for x, y in ring] for shape in shapes for ring in shape if len(ring) > 5])
    return rings
