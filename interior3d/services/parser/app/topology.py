"""Pulizia topologica: da segmenti di muro a poligoni delle stanze."""

from __future__ import annotations

from typing import Iterable, Sequence

import shapely
from shapely.geometry import LineString
from shapely.ops import polygonize, unary_union

Point = tuple[float, float]
Segment = tuple[Point, Point]


def rooms_from_segments(
    segments: Iterable[Segment],
    tolerance: float = 0.02,
    min_area: float = 1.0,
) -> list[dict]:
    """Ricava le stanze (poligoni chiusi) da una nuvola di segmenti, in metri.

    - `tolerance`: griglia di snapping degli estremi, per chiudere gli spigoli quasi coincidenti.
    - `min_area`: scarta i poligoni più piccoli (pilastri, vani tecnici, artefatti).
    """
    lines = []
    for a, b in segments:
        line = LineString([a, b])
        if line.length == 0:
            continue
        lines.append(shapely.set_precision(line, tolerance))

    if not lines:
        return []

    # unary_union inserisce i nodi nelle intersezioni, condizione necessaria per polygonize.
    noded = unary_union(lines)
    rooms = []
    for poly in polygonize(noded):
        if poly.area < min_area:
            continue
        oriented = shapely.geometry.polygon.orient(poly, sign=1.0)  # antiorario
        rooms.append(
            {
                "polygon": [[round(x, 4), round(y, 4)] for x, y in oriented.exterior.coords[:-1]],
                "area_m2": round(poly.area, 3),
                "centroid": [round(poly.centroid.x, 4), round(poly.centroid.y, 4)],
            }
        )
    rooms.sort(key=lambda r: (-r["area_m2"], r["centroid"]))
    return rooms


def polyline_to_segments(points: Sequence[Point], closed: bool) -> list[Segment]:
    segs = [(points[i], points[i + 1]) for i in range(len(points) - 1)]
    if closed and len(points) > 2:
        segs.append((points[-1], points[0]))
    return segs
