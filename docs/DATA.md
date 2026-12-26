# Source records and timing

## Pinned snapshot

The simulation is pinned to `nyc-2026-12-26.1`. The MTA schedule was downloaded at 04:54:08 UTC on December 26, 2026, equivalent to 11:54:08 PM on December 25 in New York. All January work windows refer to local start dates in 2027. Their scheduled ends fall on the next calendar day. Dates and times are subject to change.

| Artifact | Origin | Use |
| --- | --- | --- |
| [upcoming.json](../data/upcoming.json) | [MTA developer feeds](https://api.mta.info/), upcoming elevator and escalator work | 88 records. Nine elevator jobs at station complex 601 match the equipment inventory. |
| [equipment.json](../data/equipment.json) | [New York Open Data inventory, 94fv-bak7](https://data.ny.gov/Transportation/MTA-Subway-Elevator-and-Escalator-Asset-Inventory/94fv-bak7) | 25 selected records from an inventory pull of 759 rows, keeping the source fields and alternative text. |
| [history.json](../data/history.json) | [Transit Lab outages](https://docs.transitlab.nyc/datasets/elevator-outages/) and [equipment history](https://docs.transitlab.nyc/datasets/elevator-equipment/) | Four derived clips with source URLs, row IDs, observed changes, notices and one pair of earlier plans. |
| [extraction-gemma.json](../data/extraction-gemma.json) | Model evaluation on project examples | Predictions and times, alongside the development labels and literal baseline. |
| [recordings.json](../data/recordings.json) | Two actual model investigations | Recorded dependency decisions, timestamps and model usage. The scheduling search is always rerun. |

[SHA256SUMS](../data/SHA256SUMS) covers all five files. `npm run check:data` verifies them. Source files are kept separate from proposed schedules. Plan C downloads the feed on the server and serves its own copy. It may be delayed, incomplete or inaccurate. No MTA endorsement or guarantee is implied. See [MTA data conditions](https://www.mta.info/developers/terms-and-conditions) and [official service information](https://www.mta.info/elevator-escalator-status).

## Refresh without changing the demo

Use `npm run refresh` to download new MTA work and state equipment files into a timestamped `output/` folder. The [script](../scripts/refresh.ts) saves the responses, extracts the same equipment IDs and compares work windows, locations and notices. A live fetch cannot recreate an earlier snapshot after the source changes. Review any difference before designing a new scenario. Do not silently replace the dated evidence.

The application’s **Evidence → Source data** view compares refreshed jobs by ID and start/end time. It also shows separately fetched current outage listings. A missing current-outage response does not imply an elevator is working. A failed schedule refresh is labeled with the pinned snapshot date. The planning scenario never changes during refresh.

## Journey assumptions

- The two L-platform chains use EL609 with EL611, or EL610 with EL612. A complete chain needs both lifts available in that window.
- The lower-mezzanine notice for EL612 includes a passageway branch to EL615. The EL615 mezzanine notice directs people toward EL612. Keeping at least one of these exits outside work is the second check.
- EL616 and EL617 serve opposite directions on the numbered lines. Their notices describe using a train in the opposite direction before transferring. The local lift link is inferred by matching platform descriptions. An operator must confirm the train, station and construction conditions.
- EL613 and EL614 count for capacity. Their journeys are not verified. Each job occupies one slot. The tool does not schedule crews, sequence work within a night, establish actual travel paths or issue instructions to riders.

## City geometry and current data

[Station and line sources](STATION.md#building-the-city) include the open city layers, MTA path and station coordinates. These files are separate from the five planning inputs in the manifest. The app reads recent train and outage reports on the server only when requested. [Feed selection, clocks and handling of missing data](STATION.md#line-and-station-feeds) explain why the live screen can disagree with a dated plan or replay.

### Timetable and recent observations

The [city simulation](STATION.md#how-the-sample-works) uses [selected trips](../data/service.json) from the regular MTA subway timetable. GTFS version `20261028-fall-2026-pick-with-long-term-supplements`, service `Weekday` and seconds 28,800 through 32,400 define the sample. It repeats. A train approaching a camera is never a measured real-time position. The [district index](../data/districts.json) joins station, entrance and equipment records by identifier. The separate [Livonia experiment](STATION.md#trains-in-the-city) models a shared street lift under hypothetical closures.

Live L reports and elevator listings have separate timestamps. A reported stop can have a relationship such as arriving, stopped or in transit to the stop. A preview uses a future arrival estimate when one exists. The regular timetable never fills an empty live feed. The archive contains equipment listings, so train movements in the replay views are illustrative.

## Replay method

Transit Lab provides MTA-derived change feeds under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Plan C filters the Parquet records by equipment and time, selects the latest instruction known at the left edge, reconstructs the active listing set by equipment and incident, records each change and renders timestamps in New York time. These are adapted excerpts. Credit goes to Transit Lab and the underlying MTA data. The project is independent of both.

```sh
# Python 3.11+ and uv. The script pins DuckDB and caches the monthly files.
uv run scripts/evidence.py --check
# After the first successful fetch
uv run --offline scripts/evidence.py --check
```

[Reconstruction source](../scripts/evidence.py) · [State calculation](../src/replay.ts)

The intervals start when a conflict is first observed and end when the relevant listing disappears. They are clipped to each chosen observation window. Earlier rows can establish the initial state. The Times Square and 181 St examples use overlapping reports for the two named alternatives. For 14 St, the condition is EL612 reported out while at least one member of its three-lift alternative is also listed.

| Location and local date, 2026 | Observed overlap | Interpretation |
| --- | ---: | --- |
| Times Sq–42 St, Oct 25 | 5,099 s | EL231X and EL619 point toward one another. |
| Times Sq–42 St, Dec 6 | 9,016 s | A second interval for the same named pair. |
| 14 St / 6 Av, Oct 22 | 4,203 s | The L-platform alternative for EL612 was affected. The passageway exit via EL615 remained unconfirmed. |
| 181 St, Dec 5 | 1,800 s | EL517 and EL518 were scheduled from Dec 4 at 10 PM until Dec 5 at 6 AM. The active listings overlapped for 30 minutes in this clip. |

A planned window, the start field of an incident and the time an archive first observed a listing have different meanings. Polling gaps and removals affect these measurements. Removal means a listing is no longer observed. It cannot determine a repair time or prove that a station lost all access.
