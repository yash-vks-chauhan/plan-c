# The ride, the station and the city

[Watch the split-screen ride](https://plan-c-transit.vercel.app/#ride) · [Try the station](https://plan-c-transit.vercel.app/#challenge) · [Watch the L line](https://plan-c-transit.vercel.app/#now) · [Replay October 22](https://plan-c-transit.vercel.app/#replay)

The [opening comparison](https://plan-c-transit.vercel.app/) uses one clock and two cameras. Both trains leave on the same cue. The opening hands off to the dashboard after the ride. Use **Open dashboard** to skip it or **Stay here** at the end to keep comparing. [Replay the ride](https://plan-c-transit.vercel.app/#ride) without an automatic handoff. Reduced motion starts paused.

On January 5 both platform lifts are scheduled for work. Move **EL610** to the hypothetical second night, then click **Compare rides**. The left view stops at a barricade. On the right the same rider can use EL610, cross the west mezzanine and take EL612 to 14 St. Drag the time slider back through the first elevator. Switch exits or change nights to test whether the result still holds.

The station represents the four lifts in the two modeled L exit chains. Its layout, elevations, dimensions, people, storefronts, rolling stock, timing and sounds are original illustrations. It cannot establish physical access, space for a particular chair, operating status, station travel time or the accessibility of the rest of a trip. Use [official information](https://www.mta.info/elevator-escalator-status) for travel.

## Controls

- Drag to turn the model, pinch or use the zoom buttons. The focused scene also accepts arrow keys, plus, minus and Home. Open an individual level to inspect a lift. The expand button gives the model more room.
- Select **Fail a lift**, then a labeled lift. The selected date controls the outage. The result under the model and the solver use the changed inputs.
- **Follow a rider** runs one journey. **Compare rides** locks the two cameras to a single playhead and tests the same exit on both schedules. A case that fails at the first lift stops there. The other ride can continue. The clock is an animation control.
- The speaker enables procedural station sounds after a user gesture. Ambient motion has a pause control and respects reduced motion. Use **2D** for the diagram. A browser without WebGL can still test the plan, inspect lift labels and follow the journey.
- In **Planner**, open **View L exits in 3D** to inspect the original plan and the selected proposal. Other journey checks and workload constraints still apply outside the scene.

## How it works

[Station state and motion](../src/ride.ts) reuse the same night checks as the optimizer. For a specified exit, the first unavailable lift determines the end of the ride. Without a chosen exit the simulator prefers a complete pair when one exists.

| Exit | Platform to mezzanine | Mezzanine to street |
| --- | --- | --- |
| East | EL609 | EL611 |
| West | EL610 | EL612 |

The renderer samples the rider, cabin, doors, wheels and camera from time. A drag backward recreates an earlier pose. Lift travel begins after the landing doors close. The rider boards and backs out through the same opening. [Tests](../tests/ride.test.ts) sample both complete paths at 100 Hz and compare the first barrier on each side with a direct calculation across 60,736 inputs. Those inputs cover all 16 local outage sets on each night of eight challenge schedules and 1,260 capacity-preserving planner schedules. These are software checks. They do not validate station geometry or rider behavior in the field.

[Three.js scene code](../app/scene) builds the model from geometry, instanced parts, signs and procedural light effects. [World](../app/ui/World.tsx) loads the renderer on the client, manages the render loop and releases resources on unmount. Both comparison views share a WebGL context. Labels and controls use ordinary HTML. [Stage](../app/ui/Stage.tsx) also drives the alternate SVG view. No model marketplace, hosted map tiles, camera, microphone or location information is required.

## Which clock am I looking at?

| View | What drives it | What it can answer |
| --- | --- | --- |
| Challenge and planner | Dated work windows plus edits | Which modeled pairs survive this schedule? |
| Four archive replays | [Transit Lab change archive](DATA.md#replay-method) | Which lifts were listed together at this instant? |
| Live station | Two independent MTA feeds | What has been reported recently and when is a train expected? |
| Explore NYC | Regular weekday GTFS, 08:00–09:00 New York time | How do the trains move through this setting and where could a journey be interrupted? |

At [Times Square](https://plan-c-transit.vercel.app/#replay/times-oct/scene), a pair of published alternatives point to each other. Visit the station, train and street views, step to the next report and inspect the two listed lifts. Try the [December recurrence](https://plan-c-transit.vercel.app/#replay/times-dec/scene) or [181 St](https://plan-c-transit.vercel.app/#replay/heights/scene). These [cutaways](../app/scene/archive.ts) use [archived equipment events](../src/incident.ts). The trains in the illustrations provide spatial context. There are no historical train positions in those events.

The October 22 replay at 14 St / 6 Av can be stepped, played or scrubbed. Starting a ride freezes the archive at that instant. The scene starts at the L platform. The separate lower-mezzanine passageway question in the replay depends on EL615, which is outside the illustrated pairs. Removal from a list does not prove a repair.

### Line and station feeds

[GET /api/arrivals](../app/api/arrivals/route.ts) retrieves the [MTA L train feed](https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-l) on the server. The [reader](../src/arrivals.ts) selects full, dated [GTFS Realtime](https://gtfs.org/documentation/realtime/reference/) messages. It checks trip and stop relationships, excludes cancellations and skipped stops, and separates arrival predictions from departure-only records across the L. L02N faces 8 Av and L02S faces Brooklyn. The response has a 15-second shared cache lifetime.

[Line view](../app/ui/LineMap.tsx) places reported vehicles at their referenced stops, preserving the reported relationship and timestamp. Multiple reports at one stop share a count. Step between reports or select any of the 24 stops. The map does not invent coordinates between stations.

On a trip with at least two usable predicted calls through 6 Av, **Ride to 6 Av** starts a separate, labeled simulation. [Trip playback](../src/journey.ts) holds one snapshot of a single vehicle’s stop predictions. It checks directions, order, freshness and timestamps. It accelerates time uniformly and preserves reported dwell intervals. The simulation follows the regular GTFS shape with an illustrative speed curve even if the service is rerouted. Each of the [five exaggerated cars](../app/scene/express.ts) follows the curve at a different distance. The timescale, report time and simulated clock remain visible. You can scrub through the estimates, skip to the platform or end the trip and return to recent reports.

[Choose a stop](https://plan-c-transit.vercel.app/#now/L26) to inspect the district, its complex-wide inventory and its entrances. Select an entrance to explore at street level. Use the map and touch controls or drag to look, WASD to move, E/Q to change height and Shift to move faster. Each stop also has a platform view. **6 Av station** opens the original cutaway. An arrival preview jumps to a few seconds before a predicted arrival, animates the approach and returns to the live clock. Boarding, speed, dwell, car geometry and paths are illustrative.

[GET /api/maintenance?kind=outages](../app/api/maintenance/route.ts) retrieves the [equipment feed](https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene.json). Only rows marked `isupcomingoutage=N` count as current listings. Unlisted equipment can still be unavailable. The time shown is when the data was retrieved.

The visible [station feed](../app/ui/Now.tsx) checks for updates every 30 seconds. [Freshness checks](../src/ticker.ts) use the GTFS header time, individual vehicle timestamps and the separate outage retrieval time. Delays over 60 seconds are flagged. After two minutes the affected readings are withheld. Missing or invalid outage data means unknown access. The live feeds never alter the pinned January jobs, proposals or historical incidents.

### Trains in the city

[Explore NYC](https://plan-c-transit.vercel.app/#city) opens at a Brooklyn crossing. The **Access** angle traces two step-free paths at [Livonia Av](https://plan-c-transit.vercel.app/#city/livonia/access).

| Trial | First platform | Across the overpass |
| --- | --- | --- |
| Both open | EL771 | EL771 → overpass → EL772 |
| Close EL772 | EL771 | Blocked at the far lift |
| Close EL771 | No street entry | No street entry |

The [MTA design case study, p. 2](https://future.mta.info/documents/Improve_Accessibility_ADA_CaseStudy.pdf#page=2) and [equipment descriptions](https://data.ny.gov/resource/94fv-bak7.json?station_complex_mrn=135) disagree about the direction served via the overpass. The [trial](../src/livonia.ts) uses the shared dependency only. It assumes a clear connection, assigns no travel direction and stays separate from the 14 St solver and current outage reports.

Four sections have both trackside and passenger cameras.

| Place | Camera | Service in the setting |
| --- | --- | --- |
| Livonia Av | [Inside the L](https://plan-c-transit.vercel.app/#city/livonia/train/window) | L below, 3 above |
| Court Square | [From the curb at sunset](https://plan-c-transit.vercel.app/#city/queens/street) · [Arrive on the 7](https://plan-c-transit.vercel.app/#city/queens/train/window) | 7 in Queens |
| Williamsburg Bridge | [Over the East River](https://plan-c-transit.vercel.app/#city/williamsburg/train/window) | J, M and Z |
| Near Brooklyn Bridge | [Look south from Manhattan Bridge](https://plan-c-transit.vercel.app/#city/brooklyn-bridge/train/window) | N and Q on the south side, B and D on the north side |

**Train** picks a direction. **Next train** finds another trip and **Repeat hour** wraps to the first passage. **Ride along** puts the camera in one coach until it leaves the section. Drag to look, pinch or scroll to zoom. Each car follows the track at its two truck positions. The boarding animation shares the train's door clock. A generated interior replaces the shell of the occupied coach. The opt-in [sound](../src/soundscape.ts) follows the position of the closest car, wheel speed, braking, doors and local gusts. Audio starts muted and fades on pause. No recordings are streamed.

Use **Locations** to choose among 12 chapters. The three primary views at every location, four tracking shots, four interiors, Court Square from the street and Livonia access give 46 camera choices. Change the light independently of the timetable. Press Space to pause, ←/→ to change places, Home to restore the shot and H to toggle controls. **Free camera** accepts the same movement controls as the street view. A browser without WebGL2 can inspect stills of all 46 views, including separate images for each simulated closure.

### How the sample works

[service.py](../scripts/service.py) extracts weekday calls intersecting the sample from the same [MTA schedule](https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip) as the map. [service.json](../data/service.json) contains eight sections. A trip can appear in more than one section. Each location opens at a selected moment, so switching places can also change the time. A single centerline stands in for nearby tracks, including different services on shared bridge spans. Timings between stops, short dwells where arrival equals departure, track spacing, platform sides, fleet models and rider paths are approximations. Weather, traffic, lighting and passenger counts are authored. The sample does not predict disruptions or establish train service during any planned closure.

[Service interpolation](../src/service.ts) · [Train cameras](../src/director.ts) · [Boarding tests](../tests/boarding.test.ts) · [Schedule tests](../tests/service.test.ts)

### Building the city

[The generator](../scripts/corridor.py) reads [regular subway GTFS](https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip) and three NYC Open Data layers. The included December 26 snapshot uses feed `20261028-fall-2026-pick-with-long-term-supplements` and shape `L..S21R`. The script verifies that all 24 parent station points lie on the 399-point shape. The [index](../data/corridor.json) supplies the paths for WebGL and the fallback map.

| NYC layer | Treatment | Exterior rings |
| --- | --- | ---: |
| [Borough boundaries](https://data.cityofnewyork.us/d/gthc-hcne) | Selected boroughs clipped to the scene | 45 |
| [Census blocks](https://data.cityofnewyork.us/d/wmsu-5muw) | Simplified street grid | 15,946 |
| [Building footprints](https://data.cityofnewyork.us/d/5zhs-2jue) | Roof heights of at least 190 feet in the selected area | 2,474 |

The conversion uses a local planar approximation in meters, repairs invalid polygons, clips and simplifies exteriors, discards small shapes and holes and rounds coordinates. The renderer exaggerates height for legibility. The [binary](../public/city-v1.bin) starts with `PC01` followed by each layer's ring count and then vertex count, roof meters and x/z pairs per ring, all signed 16-bit little-endian. The included file needs no network request to a map vendor.

[Districts](../scripts/districts.py) adds a denser local layer. [districts-v4.bin](../public/districts-v4.bin) stores half-meter horizontal coordinates for 76,976 building exteriors, 19,298 street segments, 65,581 street tree records, 796 park and cemetery exteriors and 4,308 parking, plaza and rail features. [districts.json](../data/districts.json) links the 24 L stops to 131 entrance and exit records and 33 elevator references. The 2024 entrance inventory, 2015 tree census and device records come from different dates. Complex-wide equipment can serve lines other than the L. An entrance location cannot establish a working step-free route.

The district file encodes signed differences between successive half-meter coordinates, including the first vertex of each path relative to the previous path's starting point. [The decoder](../src/district.ts) restores the coordinates before grouping them. The city and line views [share the downloads](../src/map-files.ts) for the lifetime of a page, with a retry on the next visit after a failed request. Switching views releases the renderer separately.

Geometry covers selected areas near the line and landmarks. Building height can be estimated where missing. The model uses a mix of reduced geometry at a distance, procedural architectural details up close and hand-built landmarks. [Trees](../app/scene/grove.ts) use branching meshes and leaf clusters at several resolutions, with [wind](../app/scene/breeze.ts) moving across the scene. Individual tree silhouettes, park plantings and the presence of any particular tree today are illustrative.

The scene clock also controls [street traffic and signals](../src/traffic.ts), the path of each pedestrian and the [planters](../app/scene/understory.ts). Gusts travel across the block. Curbside shadows follow the moving canopy. Nearby shop windows use a [layered interior](../app/scene/displays.ts) that shifts as the viewer moves. The lights at sunset are independent of the 8 AM timetable.

See [credits and data terms](CREDITS.md), [rebuild instructions](SETUP.md), the [station browser test](../scripts/station-audit.mjs) and the [city browser test](../scripts/city-audit.mjs).
