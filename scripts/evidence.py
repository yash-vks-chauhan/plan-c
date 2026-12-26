# /// script
# requires-python = ">=3.11"
# dependencies = ["duckdb==2.0.1"]
# ///
"""Rebuild the four replay excerpts from Transit Lab's dated public change feeds.
Use --check to compare against the committed evidence without modifying it.
"""
import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache" / "archive"
BASE = "https://data.transitlab.nyc/v1/"
CASES = [
    ("times-oct", "2026-10-25T15:50", "2026-10-25T17:56", ["EL231X", "EL619"]),
    ("times-dec", "2026-12-06T05:05", "2026-12-06T08:16", ["EL231X", "EL619"]),
    ("sixth", "2026-10-22T15:20", "2026-10-22T17:21", ["EL609", "EL610", "EL611", "EL612", "EL615"]),
    ("heights", "2026-12-05T05:15", "2026-12-05T06:25", ["EL517", "EL518"]),
]

def archive(kind, month):
    cache = CACHE / kind / f"{month}.parquet"
    url = f"{BASE}elevator_{kind}/year=2026/month={month}/2026-{month}.parquet"
    if not cache.exists():
        cache.parent.mkdir(exist_ok=True, parents=True)
        with urllib.request.urlopen(url, timeout=30) as result:
            cache.write_bytes(result.read())
    return str(cache), url

def iso(dt):
    return dt.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")

def rows(sql, params):
    res = duckdb.execute(sql, params)
    names = [c[0] for c in res.description]
    return [dict(zip(names, row)) for row in res.fetchall()]

def clip(key, start, end, assets):
    a, b = map(datetime.fromisoformat, (start, end))
    data, source = archive("outages", a.month)
    inventory, source2 = archive("equipment", a.month)
    # Baselines repeat daily. Retain the last known state of each incident
    # at the left edge, then apply every observed change inside the window.
    changes = rows("""
        with history as (
          select equipment, observed_at, event, outage_start, reason, row_id, is_upcoming,
            row_number() over (partition by equipment, outage_start, observed_at <= ?
                               order by observed_at desc,row_id desc) as rn
          from read_parquet(?) where equipment in (select unnest(?)) and observed_at <= ?
        )
        select * exclude (rn) from history where observed_at > ? or (rn=1 and event!='removed')
        order by observed_at, equipment, row_id
    """,[a, data, assets, b, a])
    evidence = rows("""
        select equipment, observed_at, record, row_id from read_parquet(?)
        where equipment in (select unnest(?)) and observed_at <= ?
        qualify row_number() over (partition by equipment order by observed_at desc)=1
    """,[inventory,assets,a])
    assert len(evidence)==len(assets)
    directions = {}
    for item in evidence:
        directions[item["equipment"]] = {
            "observedAt": iso(item["observed_at"]), "rowId":item["row_id"],
            "instructions": json.loads(item["record"])["alternativeroute"]
        }
    events=[]
    active=set()
    for row in changes:
        incident=(row["equipment"],row["outage_start"])
        if row["is_upcoming"] or row["event"]=="removed":
            if incident not in active:
                continue
            active.discard(incident)
        else:
            active.add(incident)
        events.append(dict(at=iso(row["observed_at"]),id=row["equipment"],
            state="reported" if incident in active else "unlisted",
            event=row["event"], reason=row["reason"], incident=row['outage_start'],
            rowId=row["row_id"]))
    # Keep planned windows separate from later reports, including records
    # whose incident IDs change when a scheduled outage becomes current.
    planned = []
    if key == "heights":
        planned = rows("""
            select equipment as id, outage_start as "start", estimated_return as "end",
                   observed_at as "observedAt", row_id as "rowId"
            from read_parquet(?) where equipment in (select unnest(?)) and is_upcoming
              and observed_at <= ? and outage_start like '12/04/2026%'
            qualify row_number() over (partition by equipment order by observed_at desc)=1
            order by equipment
        """,[data,assets,a])
        assert len(planned) == 2
        for x in planned:
            x["observedAt"] = iso(x["observedAt"])
    return dict(key=key, start=iso(a),end=iso(b),ids=assets, events=events,
        directions=directions, source=source, inventory=source2, planned=planned)

result = [clip(*case) for case in CASES]
out = ROOT / "data" / "history.json"
if "--check" in sys.argv:
    assert result == json.loads(out.read_text()), "Archive changed. Compare before updating."
else:
    out.write_text(json.dumps(result,indent=2,ensure_ascii=False,sort_keys=True)+"\n")
for case in result:
    print(case["key"],[(e["at"],e["id"],e["state"]) for e in case["events"]])
