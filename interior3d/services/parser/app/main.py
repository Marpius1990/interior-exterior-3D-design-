from __future__ import annotations

from fastapi import FastAPI, File, Form, HTTPException, UploadFile

from .dxf_parser import parse_dxf_bytes
from .topology import rooms_from_segments

app = FastAPI(title="Interior3D parser")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/parse/dxf")
async def parse_dxf(
    file: UploadFile = File(...),
    scale_m_per_unit: float | None = Form(None),
) -> dict:
    data = await file.read()
    try:
        result = parse_dxf_bytes(data, scale_m_per_unit)
    except Exception as exc:  # file non valido o formato non supportato
        raise HTTPException(status_code=422, detail=f"DXF non leggibile: {exc}") from exc

    rooms = rooms_from_segments(result.segments)
    return {
        "scale_m_per_unit": result.scale_m_per_unit,
        "needs_calibration": result.needs_calibration,
        "layers_used": result.layers_used,
        "segments": [[list(a), list(b)] for a, b in result.segments],
        "rooms": rooms,
    }
