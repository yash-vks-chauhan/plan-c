# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely==2.2.0"]
# ///
"""Extract a reproducible one-hour weekday motion study from the same
GTFS archive as corridor.py. This is a timetable, never a vehicle feed.
Keep service seconds (New York), intermediate arrivals and departures.
"""
import csv
import io
import json
import math
import zipfile
from collections import defaultdict

from corridor import CACHE, GTFS, ORIGIN, ROOT, SCALE, deliver, download

regular = json.loads((ROOT / "data/corridor.json").read_text())
# The first stop in each list is before the featured section. An extra
# lead-in means the first car can enter the shot before the train center.
segments = {
    "canarsie": ("L", regular["shape"], [s["id"] for s in regular["stops"]]),
    "livonia": ("3", "3..S06R", ["253", "254", "255"]),
    "queens": ("7", "7..S97R", ["716", "718", "719", "720"]),
    "broadway": ("7", "7..S97R", ["724", "725", "726"]),
    "heights": ("A", "A..S58R", ["A05", "A06", "A07"]),
    "williamsburg": ("JMZ", "J..S12R", ["M16", "M18"]),
    "north": ("BD", "D..S07R", ["D22", "R30", "R31", "D24"]),
    "south": ("NQ", "Q..S36R", ["Q01", "R30", "R31", "D24"]),
}
start, end = 8*3600, 9*3600


def seconds(v):
    h, m, s = map(int, v.split(":"))
    return h*3600 + m*60 + s


def coordinates(row, key):
    return tuple(float(row[key+"_"+suffix]) for suffix in ("lon", "lat"))


def local(p):
    return [round((p[i]-ORIGIN[i])*SCALE[i], 2) for i in (0, 1)]


def main():
    with zipfile.ZipFile(download(CACHE / "gtfs_subway.zip", GTFS)) as z:
        def read(n):
            with z.open(n+".txt") as f:
                yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"))

        version = next(read("feed_info"))["feed_version"]
        assert version == regular["version"], "Regenerate the corridor and timetable together"
        weekday = next(r for r in read("calendar") if r["service_id"] == "Weekday")
        assert all(weekday[d] == "1" for d in ("monday", "tuesday", "wednesday", "thursday", "friday"))
        stations = list(read("stops"))
        stops = {r["stop_id"]: coordinates(r, "stop") for r in stations}
        titles = {r["stop_id"]: r["stop_name"] for r in stations}
        shapes = {spec[1]: [] for spec in segments.values()}
        for r in read("shapes"):
            if r["shape_id"] in shapes:
                shapes[r["shape_id"]].append((int(r["shape_pt_sequence"]), coordinates(r, "shape_pt")))
        lines = set("".join(spec[0] for spec in segments.values()))
        trips = {r["trip_id"]: (r["route_id"], r["trip_headsign"]) for r in read("trips")
                 if r["service_id"] == "Weekday" and r["route_id"] in lines}
        calls = defaultdict(list)
        ids = set(s for spec in segments.values() for s in spec[2])
        for r in read("stop_times"):
            trip = r["trip_id"]
            stop = r["stop_id"][:-1]
            if trip in trips and stop in ids:
                calls[trip].append((int(r["stop_sequence"]), stop, seconds(r["arrival_time"]), seconds(r["departure_time"])))

    data = {}
    for key, (routes, shape, seq) in segments.items():
        # The Manhattan Bridge has a common alignment and two different
        # first stops on the Brooklyn side. Use the same distance for the
        # adjacent Atlantic Av platforms, regardless of which is served.
        itinerary = seq[:-2]+(["R31" if key == "north" else "D24"]) if key in ("north", "south") else seq
        path = [p for _, p in sorted(shapes[shape])]
        path = path[path.index(stops[itinerary[0]]):path.index(stops[itinerary[-1]])+1]
        points = [local(p) for p in path]
        chain = [0.]
        for a,b in zip(points,points[1:]):
            chain.append(chain[-1]+math.dist(a,b))
        distance = [round(chain[path.index(stops[s])],2) for s in itinerary]
        assert distance == sorted(distance) and len(set(distance)) == len(distance)
        runs = []
        for trip, times in calls.items():
            route, headsign = trips[trip]
            if route not in routes: continue
            events = [[min(len(distance)-1,seq.index(s)),a,d] for _,s,a,d in sorted(times) if s in seq]
            if len(events)<2 or events[0][1]>=end or events[-1][2]<start: continue
            if key in ("north","south") and not any(i==0 for i,_,_ in events): continue
            sign = 1 if events[0][0]<events[-1][0] else -1
            assert all((b[0]-a[0])*sign>0 and a[1]<=a[2]<b[1] for a,b in zip(events,events[1:])), (trip, events)
            assert headsign
            runs.append([route,events,headsign])
        runs.sort(key=lambda q:(q[1][0][1],q[0],q[1]))
        assert runs
        print(key,shape,len(runs),"trips","".join(sorted(set(q[0] for q in runs))),len(points),"points")
        data[key] = {"shape":shape,"stops":itinerary,"names":[titles[s] for s in itinerary],"points":[] if key=="canarsie" else points,"metres":distance,"runs":runs}

    sample = {"version":version,"service":"Weekday","start":start,"end":end,"sections":data}
    deliver("data/service.json",(json.dumps(sample,separators=(",",":"))+"\n").encode())


if __name__ == "__main__":
    main()
