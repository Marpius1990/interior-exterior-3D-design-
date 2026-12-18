"""Lettura di planimetrie DXF vettoriali con ezdxf."""

from __future__ import annotations

import os
import re
import tempfile
from dataclasses import dataclass

import ezdxf

from .topology import Segment, polyline_to_segments

# Codici $INSUNITS -> metri per unità di disegno.
INSUNITS_TO_M = {
    1: 0.0254,  # pollici
    2: 0.3048,  # piedi
    4: 0.001,  # millimetri
    5: 0.01,  # centimetri
    6: 1.0,  # metri
}

WALL_LAYER = re.compile(r"wall|muro|muri|mur|a-wall", re.IGNORECASE)


@dataclass
class DxfResult:
    segments: list[Segment]
    scale_m_per_unit: float
    needs_calibration: bool
    layers_used: list[str]


def _entity_segments(entity) -> list[Segment]:
    kind = entity.dxftype()
    if kind == "LINE":
        s, e = entity.dxf.start, entity.dxf.end
        return [((s.x, s.y), (e.x, e.y))]
    if kind == "LWPOLYLINE":
        pts = [(x, y) for x, y in entity.get_points("xy")]
        return polyline_to_segments(pts, bool(entity.closed))
    return []


def parse_dxf_file(path: str, scale_m_per_unit: float | None = None) -> DxfResult:
    doc = ezdxf.readfile(path)
    msp = doc.modelspace()

    insunits = int(doc.header.get("$INSUNITS", 0))
    needs_calibration = False
    if scale_m_per_unit is None:
        if insunits in INSUNITS_TO_M:
            scale_m_per_unit = INSUNITS_TO_M[insunits]
        else:
            # Unità non dichiarate: l'utente deve calibrare la scala (segmento di lunghezza nota).
            scale_m_per_unit = 1.0
            needs_calibration = True

    all_layers = sorted({e.dxf.layer for e in msp})
    wall_layers = [name for name in all_layers if WALL_LAYER.search(name)]
    layers = wall_layers or all_layers  # se nessun layer sembra "muri", usa tutto

    segments: list[Segment] = []
    for entity in msp:
        if entity.dxf.layer not in layers:
            continue
        for (ax, ay), (bx, by) in _entity_segments(entity):
            segments.append(
                (
                    (ax * scale_m_per_unit, ay * scale_m_per_unit),
                    (bx * scale_m_per_unit, by * scale_m_per_unit),
                )
            )

    return DxfResult(
        segments=segments,
        scale_m_per_unit=scale_m_per_unit,
        needs_calibration=needs_calibration,
        layers_used=layers,
    )


def parse_dxf_bytes(data: bytes, scale_m_per_unit: float | None = None) -> DxfResult:
    fd, path = tempfile.mkstemp(suffix=".dxf")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
        return parse_dxf_file(path, scale_m_per_unit)
    finally:
        os.unlink(path)
