# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely==2.2.0"]
# ///
"""Build small offline street scenes around the regular L shape.

The line and stop IDs are pinned in corridor.json. LOD geometry, station
metadata and entrance records are reproducible from public data only. Buffer
sizes, height estimates and street widths are for visualization.
"""
import json
import math
import struct
import urllib.parse
from collections import Counter

from shapely import LineString, Point, STRtree, make_valid, prepare
from shapely.affinity import affine_transform
from shapely.geometry import shape

from corridor import CACHE, ROOT, SCALE, ORIGIN, deliver, download, polygons

DIR = CACHE / "atlas"
ROUTE = json.loads((ROOT / "data/corridor.json").read_bytes())
B = "within_box(the_geom,40.761,-74.022,40.63,-73.878)"
B2 = "within_box(the_geom,40.788,-74.052,40.685,-73.917)"
NY, CITY = "https://data.ny.gov", "https://data.cityofnewyork.us"
STREETS = "the_geom,trafdir,rw_type,streetwidth,full_street_name,number_travel_lanes"
BUILDINGS = [
    ("roof40.75", 40.750, -74.015, 40.725, -73.97),
    ("roof40.725", 40.725, -73.968, 40.697, -73.913),
    ("roof40.713", 40.713, -73.913, 40.68, -73.89),
    ("roof40.68", 40.68, -73.92, 40.658, -73.89),
    ("roof40.658", 40.658, -73.92, 40.635, -73.89),
    # Include footprints straddling the seams, then remove duplicate rings.
    ("edge0", 40.715, -73.916, 40.694, -73.909),
    ("edge1", 40.682, -73.919, 40.678, -73.89),
    ("edge2", 40.660, -73.918, 40.656, -73.89),
    ("edge3", 40.7, -73.924, 40.693, -73.91),
    ("midtown", 40.772, -74.017, 40.739, -73.956),
    ("downtown", 40.739, -74.027, 40.691, -73.973),
    ("dumbo", 40.723, -74.01, 40.684, -73.949),
    ("queens", 40.768, -73.966, 40.728, -73.915),
    ("greenpoint", 40.74, -73.975, 40.71, -73.925),
    ("liberty", 40.71, -74.055, 40.683, -74.016),
    ("central", 40.786, -74.005, 40.766, -73.951),
]
TREES = [
    (40.751, -74.019, 40.723, -73.969), (40.726, -73.97, 40.695, -73.901),
    (40.711, -73.922, 40.67, -73.883), (40.671, -73.926, 40.633, -73.88),
    (40.785,-74.02,40.75,-73.952), (40.751,-73.97,40.718,-73.924),
    (40.77,-73.952,40.751,-73.924), (40.723,-74.021,40.686,-73.97),
    (40.702,-73.97,40.686,-73.939)
]


def source(key, dataset, columns, where, kind="geojson", host=CITY):
    query = urllib.parse.urlencode({"$select": columns, "$where": where, "$limit": 50000})
    c = download(DIR / f"{key}.{kind}", f"{host}/resource/{dataset}.{kind}?{query}")
    data = json.loads(c.read_bytes())
    rows = data["features"] if kind == "geojson" else data
    assert 0 < len(rows) < 50000, f"Missing or truncated {key}"
    return rows


def project(lon, lat):
    return (float(lon) - ORIGIN[0]) * SCALE[0], (float(lat) - ORIGIN[1]) * SCALE[1]


def meters(f):
    return affine_transform(shape(f["geometry"]), [
        SCALE[0], 0, 0, SCALE[1], -ORIGIN[0] * SCALE[0], -ORIGIN[1] * SCALE[1],
    ])

def metro(key, dataset, columns):
    yield from source(key, dataset, columns, B)
    yield from source("nyc-" + key, dataset, columns, B2)


# Store half-metre coordinates. Round, drop coincident vertices and
# normalize each exterior before deduplicating features across queries.
def path(points):
    out = []
    for x, z in points:
        pt = round(x * 2), round(z * 2)
        if not out or pt != out[-1]:
            out.append(pt)
    return tuple(out)


def ring(p):
    pts = path(p.exterior.coords)[:-1]
    if len(set(pts)) < 3:
        return ()
    start = min(range(len(pts)), key=pts.__getitem__)
    return pts[start:] + pts[:start]


def to_station_index(streets):
    stations = source("stations", "39hk-dx4f",
                      "gtfs_stop_id,complex_id,structure,daytime_routes,ada,ada_notes,ada_northbound,"
                      "ada_southbound,borough,stop_name,gtfs_latitude,gtfs_longitude", "1=1", "json", NY)
    gates = source("entrances", "i9wp-a4ja", "gtfs_stop_id,complex_id,entrance_type,entry_allowed,"
                   "exit_allowed,entrance_latitude,entrance_longitude,daytime_routes", "1=1", "json", NY)
    devices = source("lifts", "94fv-bak7", "equipment_code,station_complex_mrn,service_status,street_access,"
                     "station_description,ada_compliant,elevator_platform_access,x_coordinate,y_coordinate",
                     "elevator_or_escalator='Elevator'", "json", NY)
    areas = source("areas", "9nt8-h7nd", "the_geom,ntaname,ntatype", "borocode in ('1','3','4')")
    nta = [(shape(a["geometry"]), a["properties"]["ntaname"]) for a in areas]
    roads = [LineString(x[-1]) for x in streets]
    index = STRtree(roads)
    out = []
    for stop in ROUTE["stops"]:
        (s,) = [r for r in stations if r["gtfs_stop_id"] == stop["id"]]
        center = Point(project(stop["lon"], stop["lat"]))
        assert center.distance(Point(project(s["gtfs_longitude"], s["gtfs_latitude"]))) < 75
        members = [r for r in stations if s["complex_id"] == r["complex_id"]]
        ids = {x["gtfs_stop_id"] for x in members}
        routes = sorted({v for x in members for v in x["daytime_routes"].split() if v != "L"})
        points = []
        # The older entrance table mixes complex identifiers at Union Square.
        # Join via individual GTFS IDs from the current complex membership.
        for p in gates:
            if p["gtfs_stop_id"] not in ids:
                continue
            x, z = project(p["entrance_longitude"], p["entrance_latitude"])
            assert center.distance(Point(x, z)) < 420 and 'L' in p["daytime_routes"].split()
            near = sorted(index.query_nearest(Point(2 * x, 2 * z)))[0]
            pts = roads[near]
            t = pts.project(Point(2 * x, 2 * z))
            a, b = pts.interpolate(max(0, t - 4)), pts.interpolate(t + 4)
            points.append({
                "type": p["entrance_type"], "x": round(x * 2), "z": round(z * 2),
                "heading": round(math.atan2(b.y - a.y, b.x - a.x), 3), "street": streets[near][0],
                "entry": p["entry_allowed"] == "YES", "exit": p["exit_allowed"] == "YES",
            })
        assert points
        lifts = sorted(x["equipment_code"] for x in devices if
                       x.get("station_complex_mrn") == s["complex_id"] and
                       x.get("ada_compliant") == "YES" and
                       x.get("service_status") == "Installed-Functioning-In Service")
        (area,) = [name for geom, name in nta if geom.contains(Point(stop["lon"], stop["lat"]))]
        out.append({"id": stop["id"], "area": area, "type": s["structure"],
                    "borough": {"Bk": "Brooklyn", "M": "Manhattan", "Q": "Queens"}[s["borough"]],
                    "ada": int(s["ada"]), "note": s["ada_notes"] if s.get("ada") == "2" else "",
                    "routes": routes, "lifts": lifts,
                    "gates": sorted(points, key=lambda p: (p["x"], p["z"], p["type"]))})
    print("Stations", len(out), "entrances", sum(len(a["gates"]) for a in out),
          "ADA elevator IDs", sum(len(a["lifts"]) for a in out))
    deliver("data/districts.json", (json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n").encode())


def layers():
    corridor = LineString([project(x, z) for x, z in ROUTE["line"]])
    # Build a continuous detailed area through Downtown, Midtown,
    # Long Island City, DUMBO, and the Brooklyn riverfront. The borough
    # scene is context, not an extension of the L line or its predictions.
    landmarks = [
      (-73.9851,40.7582,1420), (-73.9857,40.7484,1360),
      (-73.9778,40.7522,1260), (-73.9731,40.7684,1220),
      (-74.0027,40.7320,1390), (-73.9897,40.7397,1420),
      (-73.9973,40.7200,1540), (-74.0122,40.7077,1490),
      (-74.0445,40.6893,630), (-74.0395,40.6992,610),
      (-73.9946,40.7056,1560), (-73.9885,40.6950,1160),
      (-73.9672,40.7144,1460), (-73.9540,40.7261,1420),
      (-73.9586,40.7436,1220), (-73.9447,40.7485,1420),
      (-73.9565,40.7558,1080), (-73.9643,40.7581,1290),
      (-73.9906,40.7647,930), (-73.9799,40.7708,1210)
    ]
    near = corridor.buffer(980, quad_segs=8)
    for lon,lat,r in landmarks:
        near=near.union(Point(project(lon,lat)).buffer(r,quad_segs=8))
    large = near.buffer(800,quad_segs=6).union(corridor.buffer(2100, quad_segs=8))
    prepare(near)
    prepare(large)
    streets, parks, trees, buildings = set(), set(), set(), set()
    for f in metro("roads", "inkn-q76z", STREETS):
        r = f["properties"]
        if r.get("rw_type") not in ("1", "2", "3", "4", "8") or not r.get("full_street_name"):
            continue
        name = " ".join(r["full_street_name"].title().split()).replace("Fdr ", "FDR ").replace("Dekalb", "DeKalb")
        if name in ("Unnamed Street", "Unmapped"): continue
        ls = meters(f)
        if not large.intersects(ls): continue
        for road in ls.geoms if hasattr(ls, 'geoms') else [ls]:
            pts = path(road.simplify(0.58).coords)
            if len(pts) < 2 or road.length < 6: continue
            if r.get("trafdir") == "TF": pts = tuple(reversed(pts))
            direction = {"TW": 2, "FT": 1, "TF": 1}.get(r.get("trafdir"), 0)
            width = round(float(r.get("streetwidth") or 31) * .6096)
            streets.add((name, max(7, min(68, width)), direction, pts))
    print("Roads", len(streets), flush=True)
    to_station_index(sorted(streets))
    for f in metro("parks", "ghu2-eden", "the_geom,signname,typecatego"):
        g = meters(f)
        if not large.intersects(g): continue
        for p in polygons(make_valid(g).simplify(1.1, preserve_topology=False)):
            points = ring(p)
            if points and p.area > 115:
                parks.add((f["properties"].get("signname") or "Park", points))
    for f in source("landmarks", "b7j8-z8a7", "the_geom,name,sub_featur", B):
        name = f["properties"].get("name")
        if not name or "cemetery" not in name.lower(): continue
        g = meters(f)
        if not large.intersects(g): continue
        for p in polygons(make_valid(g).simplify(1.5, preserve_topology=False)):
            points = ring(p)
            if points and p.area > 250: parks.add((name, points))
    surfaces = set()
    for tag, name, dataset in [(1, "parking", "7cgt-uhhz"), (2, "squares", "ue2e-9jm2")]:
        for f in metro(name, dataset, "the_geom"):
            g = meters(f)
            if not near.intersects(g): continue
            for p in polygons(make_valid(g).simplify(.92, preserve_topology=False)):
                points = ring(p)
                if not points or p.area < 120: continue
                # Rotate painted parking bays into the dominant axis of the lot.
                (x,z),(a,b),*_ = p.minimum_rotated_rectangle.exterior.coords
                angle = round(math.atan2(z-b,x-a)*1000)
                surfaces.add((tag, angle, points))
    for f in metro("rail-bed", "anc7-97cy", "the_geom,name,sub_code"):
        g = meters(f)
        if not near.intersects(g): continue
        yard = "YARD" in (f["properties"].get("name") or "")
        for rail in g.geoms if hasattr(g,"geoms") else [g]:
            pts = path(rail.simplify(.65).coords)
            if len(pts)>1: surfaces.add((4 if yard else 3, 0, pts))
    print("Ground features", Counter(x[0] for x in surfaces),flush=True)
    for i, (top, left, bottom, right) in enumerate(TREES):
        where = f"latitude between {bottom} and {top} AND longitude between {left} and {right} AND status = 'Alive'"
        for r in source("trees" + str(i), "uvpi-gqnh", "longitude,latitude,tree_dbh", where, "json"):
            x, z = project(r["longitude"], r["latitude"])
            if near.contains(Point(x,z)):
                trees.add((round(x*2), round(z*2), min(50, max(1, int(r["tree_dbh"])))))
    print("Trees", len(trees), "Park exteriors", len(parks), flush=True)
    for key, top, left, bottom, right in BUILDINGS:
        data = source(key, "5zhs-2jue", "the_geom,height_roof", f"within_box(the_geom,{top},{left},{bottom},{right})")
        for f in data:
            g = meters(f)
            if not near.intersects(g): continue
            if not g.is_valid: g = make_valid(g)
            h = max(0, min(600, round(float(f["properties"].get("height_roof") or 0) * .3048)))
            for p in polygons(g.simplify(0.55, preserve_topology=False)):
                if p.area < 18: continue
                pts = ring(p)
                if pts: buildings.add((h, pts))
    print("Roofs", len(buildings), Counter(h == 0 for h, p in buildings))
    return sorted(streets), sorted(parks), sorted(buildings), sorted(trees), sorted(surfaces)


def write(streets, parks, buildings, trees, surfaces):
    names = sorted({r[0] for r in streets} | {p[0] for p in parks})
    key = {name: i for i, name in enumerate(names)}
    index = json.dumps(names, ensure_ascii=False, separators=(",", ":")).encode()
    index += b" " * (len(index)%2)
    # The sorted outlines have small offsets both within and between
    # paths. Keep every half-metre unit and store the signed offsets as
    # variable-length integers. Each new path starts at the previous
    # path's first point, independent of the number of vertices.
    body = bytearray()
    words = 0
    previous = (0, 0)

    def pack(*nums):
        nonlocal words
        words += len(nums)
        for num in nums:
            code = 2*num if num >= 0 else -2*num - 1
            while code >= 128:
                body.append(128 | (code & 127))
                code >>= 7
            body.append(code)

    def path(pts):
        nonlocal previous
        x, z = previous
        for u, v in pts:
            pack(u-x, v-z)
            x, z = u, v
        previous = pts[0]

    for name, width, direction, pts in streets:
        pack(key[name], width, direction, len(pts))
        path(pts)
    for name, pts in parks:
        pack(key[name], len(pts))
        path(pts)
    for height, pts in buildings:
        pack(height, len(pts))
        path(pts)
    for x, z, girth in trees:
        path([(x, z)])
        pack(girth)
    for tag, angle, pts in surfaces:
        pack(tag, angle, len(pts))
        path(pts)
    header = struct.pack("<4sIIIIIII", b"PCD3", len(index), len(streets), len(parks),
                         len(buildings), len(trees), len(surfaces), words)
    deliver("public/districts-v4.bin", header + index + body)


if __name__ == "__main__":
    write(*layers())
