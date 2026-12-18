import ezdxf
import pytest
from fastapi.testclient import TestClient

from app.dxf_parser import parse_dxf_bytes
from app.main import app
from app.topology import rooms_from_segments


def square(x0, y0, x1, y1):
    return [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))]


def test_single_room_area():
    rooms = rooms_from_segments(square(0, 0, 4, 4))
    assert len(rooms) == 1
    assert rooms[0]["area_m2"] == pytest.approx(16.0)


def test_two_rooms_split_by_partition():
    segs = square(0, 0, 6, 4) + [((3, 0), (3, 4))]
    rooms = rooms_from_segments(segs)
    assert len(rooms) == 2
    assert sorted(r["area_m2"] for r in rooms) == pytest.approx([12.0, 12.0])


def test_small_gap_is_snapped_closed():
    segs = [((0, 0), (4, 0)), ((4.01, 0), (4, 4)), ((4, 4), (0, 4)), ((0, 4), (0, 0.005))]
    rooms = rooms_from_segments(segs, tolerance=0.05)
    assert len(rooms) == 1


def test_tiny_polygons_are_dropped():
    assert rooms_from_segments(square(0, 0, 0.5, 0.5), min_area=1.0) == []


def _dxf_bytes(tmp_path, units: int, size: float) -> bytes:
    doc = ezdxf.new("R2010")
    doc.header["$INSUNITS"] = units
    msp = doc.modelspace()
    msp.add_lwpolyline([(0, 0), (size, 0), (size, size), (0, size)], close=True, dxfattribs={"layer": "A-WALL"})
    msp.add_line((0, 0), (1, 1), dxfattribs={"layer": "ARREDI"})  # layer da ignorare
    path = tmp_path / "plan.dxf"
    doc.saveas(path)
    return path.read_bytes()


def test_dxf_in_meters(tmp_path):
    result = parse_dxf_bytes(_dxf_bytes(tmp_path, units=6, size=4))
    assert result.layers_used == ["A-WALL"]
    assert not result.needs_calibration
    rooms = rooms_from_segments(result.segments)
    assert rooms[0]["area_m2"] == pytest.approx(16.0)


def test_dxf_in_millimeters_is_converted(tmp_path):
    result = parse_dxf_bytes(_dxf_bytes(tmp_path, units=4, size=4000))
    rooms = rooms_from_segments(result.segments)
    assert rooms[0]["area_m2"] == pytest.approx(16.0)


def test_unitless_dxf_requires_calibration(tmp_path):
    result = parse_dxf_bytes(_dxf_bytes(tmp_path, units=0, size=4))
    assert result.needs_calibration


def test_api_endpoint(tmp_path):
    client = TestClient(app)
    data = _dxf_bytes(tmp_path, units=6, size=5)
    res = client.post("/parse/dxf", files={"file": ("plan.dxf", data, "application/dxf")})
    assert res.status_code == 200
    body = res.json()
    assert body["rooms"][0]["area_m2"] == pytest.approx(25.0)
