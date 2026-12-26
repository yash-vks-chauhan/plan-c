# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely==2.2.0"]
# ///
"""Prepare the static L station index, route and compact city geometry.
Only the public data subset and quantized geometry ship. No map tiles, access
keys, train reports, user inputs or time-sensitive predictions are embedded.
"""

import csv
import gzip
import io
import json
import struct
import sys
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

from shapely import Polygon, box, get_parts, make_valid
from shapely.affinity import affine_transform
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache"
GTFS = "https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip"
WITHIN = "within_box(the_geom,40.786,-74.04,40.588,-73.845)"
ORIGIN = [-73.944, 40.698]
SCALE = [84335, -111100]
BOUNDS = box(-9740, -10100, 8280, 11800)
SHAPE_ID = "L..S21R"


def download(path, url):
    if not path.exists() or "--refresh" in sys.argv:
        path.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(url, headers={"Accept-Encoding": "gzip"})
        with urllib.request.urlopen(request, timeout=90) as response:
            data = response.read()
            if data[:2] == b"\x1f\x8b":
                data = gzip.decompress(data)
            path.write_bytes(data)
    return path


def regular_service():
    with zipfile.ZipFile(download(CACHE / "gtfs_subway.zip", GTFS)) as z:
        def rows(key):
            return csv.DictReader(io.StringIO(z.read(key + ".txt").decode("utf-8-sig")))
        stops = sorted([
            {"id": r["stop_id"], "name": r["stop_name"], "lat": float(r["stop_lat"]), "lon": float(r["stop_lon"])}
            for r in rows("stops") if r["stop_id"].startswith("L") and r["location_type"] == "1"
        ], key=lambda a: a["id"])
        assert len(stops) == 24 and stops[1]["id"] == "L02" and stops[1]["name"] == "6 Av"
        route = sorted([r for r in rows("shapes") if r["shape_id"] == SHAPE_ID],
                       key=lambda r: int(r["shape_pt_sequence"]))
        assert any(r["route_id"] == "L" and r["shape_id"] == SHAPE_ID for r in rows("trips"))
        coords = [[float(r["shape_pt_lon"]), float(r["shape_pt_lat"])] for r in route]
        assert all([r["lon"], r["lat"]] in coords for r in stops)
        return {"version": next(rows("feed_info"))["feed_version"], "origin": ORIGIN, "scale": SCALE,
                "stops": stops, "shape": SHAPE_ID, "line": coords}


def polygons(g):
    if g.is_empty:
        return
    if isinstance(g, Polygon):
        yield g
    elif g.geom_type in ("MultiPolygon", "GeometryCollection"):
        for sub in get_parts(g):
            yield from polygons(sub)


def layer(key, dataset, columns, where, detail):
    query = urllib.parse.urlencode({"$select": columns, "$limit": 50000, "$where": where})
    src = f"https://data.cityofnewyork.us/resource/{dataset}.geojson?{query}"
    cache = download(CACHE / "city" / f"{key}.geojson", src)
    features = json.loads(cache.read_bytes())["features"]
    assert 0 < len(features) < 50000, "Missing or truncated data"
    matrix = [*SCALE[:1], 0, 0, SCALE[1], -ORIGIN[0] * SCALE[0], -ORIGIN[1] * SCALE[1]]
    loops = []
    for r in features:
        g = affine_transform(shape(r["geometry"]), matrix)
        if not g.is_valid:
            g = make_valid(g)
        if not BOUNDS.contains(g):
            g = g.intersection(BOUNDS)
        roof_ft = float(r["properties"].get("height_roof") or 0)
        for polygon in polygons(g.simplify(detail, preserve_topology=False)):
            if polygon.area < (55 if key == "towers" else 600):
                continue
            # No interior holes are used at city scale. Each ring is oriented
            # on the client for triangulation, then extruded to stylized scale.
            xy = [(round(x), round(y)) for x, y in list(polygon.exterior.coords)[:-1]]
            if len(set(xy)) < 3:
                continue
            height = max(0, min(600, round(roof_ft * .3048)))
            start = min(range(len(xy)), key=xy.__getitem__)
            loops.append((height, xy[start:] + xy[:start]))
    # Signed 16-bit, little endian. Count, then (vertex count, roof metres,
    # x1, z1, ...). Sorting removes network response ordering from the build.
    assert len(loops) < 32768
    values = [len(loops)]
    for height, xy in sorted(loops):
        values.extend([len(xy), height])
        for point in xy:
            values.extend(point)
    print(key, len(features), "source features,", len(loops), "rings")
    return struct.pack("<" + str(len(values)) + "h", *values)


def deliver(path, data):
    if "--check" in sys.argv:
        assert (ROOT / path).read_bytes() == data, "Geometry mismatch in " + path
    else:
        (ROOT / path).write_bytes(data)
    print(path, len(data), "bytes")


if __name__ == "__main__":
    route = regular_service()
    print(route["version"], len(route["stops"]), "stops,", len(route["line"]), "shape points")
    city = b"PC01" + layer("boroughs", "gthc-hcne", "the_geom,boroname",
                          "borocode in ('1','3','4')", 9.0)
    city += layer("blocks", "wmsu-5muw", "the_geom", WITHIN, 6.2)
    city += layer("towers", "5zhs-2jue", "the_geom,height_roof", "height_roof>=190 AND " + WITHIN, 2)
    deliver("public/city-v1.bin", city)
    deliver("data/corridor.json", (json.dumps(route, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
