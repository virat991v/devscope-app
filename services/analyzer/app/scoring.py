"""Balanced rubric v1 scoring (PLAN.md).

Missing source = excluded + renormalised + labelled "unavailable",
NEVER scored as zero. Platform scores stay separate from this total.
"""
from __future__ import annotations

RUBRIC_VERSION = "v1-balanced"
WEIGHTS: dict[str, int] = {
    "github": 300,
    "dsa": 250,
    "consistency": 150,
    "certificates": 150,
    "linkedin": 100,
    "growth": 50,
}
assert sum(WEIGHTS.values()) == 1000


def score(fractions: dict[str, float | None]) -> dict:
    """fractions: component -> 0..1 earned, or None if source unavailable."""
    unknown = set(fractions) - set(WEIGHTS)
    if unknown:
        raise ValueError(f"unknown rubric components: {sorted(unknown)}")

    components = []
    available_weight = 0
    earned = 0.0
    for name, weight in WEIGHTS.items():
        fraction = fractions.get(name)
        if fraction is None:
            components.append({
                "component": name, "weight": weight, "fraction": None,
                "points": None, "status": "unavailable",
            })
            continue
        if not 0.0 <= fraction <= 1.0:
            raise ValueError(f"{name} fraction out of range: {fraction}")
        points = weight * fraction
        available_weight += weight
        earned += points
        components.append({
            "component": name, "weight": weight, "fraction": fraction,
            "points": round(points, 2), "status": "scored",
        })

    # Renormalise earned points onto the full 1000 scale using only
    # available weight, so a missing source does not punish the student.
    total = round(earned / available_weight * 1000, 2) if available_weight else 0.0
    return {
        "rubric_version": RUBRIC_VERSION,
        "total": total,
        "max_possible": 1000,
        "available_weight": available_weight,
        "components": components,
    }
