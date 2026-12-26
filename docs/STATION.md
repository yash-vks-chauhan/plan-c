# A ride through two schedules

[Watch the split-screen ride](https://plan-c-transit.vercel.app/#ride) · [Try the station](https://plan-c-transit.vercel.app/#challenge) · [Watch the L line](https://plan-c-transit.vercel.app/#now) · [Replay October 22](https://plan-c-transit.vercel.app/#replay)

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

## Three different clocks

| View | What drives it | What it can answer |
| --- | --- | --- |
| Challenge and planner | Dated work windows plus edits | Which modeled pairs survive this schedule? |
| Replay, October 22 | [Transit Lab change archive](DATA.md#replay-method) | Which lifts were listed together at this instant? |
| Live station | Two independent MTA feeds | What has been reported recently and when is a train expected? |

The October 22 replay at 14 St / 6 Av can be stepped, played or scrubbed. Starting a ride freezes the archive at that instant. The scene starts at the L platform. The separate lower-mezzanine passageway question in the replay depends on EL615, which is outside the illustrated pairs. Removal from a list does not prove a repair.

### Line and station feeds

[GET /api/arrivals](../app/api/arrivals/route.ts) retrieves the [MTA L train feed](https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-l) on the server. The [reader](../src/arrivals.ts) selects full, dated [GTFS Realtime](https://gtfs.org/documentation/realtime/reference/) messages. It checks trip and stop relationships, excludes cancellations and skipped stops, and separates arrival predictions from departure-only records for 6 Av. L02N faces 8 Av and L02S faces Brooklyn. The response has a 15-second shared cache lifetime.

[Line view](../app/ui/LineMap.tsx) places reported vehicles at their referenced stops, preserving the reported relationship and timestamp. Multiple reports at one stop share a count. Step between reports or select any of the 24 stops. The map does not invent coordinates between stations.

On a trip with at least two usable predicted calls through 6 Av, **Ride to 6 Av** starts a separate, labeled simulation. [Trip playback](../src/journey.ts) holds one snapshot of a single vehicle’s stop predictions. It checks directions, order, freshness and timestamps. It accelerates time uniformly and preserves reported dwell intervals. The simulation follows the regular GTFS shape with an illustrative speed curve even if the service is rerouted. Each of the [five exaggerated cars](../app/scene/express.ts) follows the curve at a different distance. The timescale, report time and simulated clock remain visible. You can scrub through the estimates, skip to the platform or end the trip and return to recent reports.

**6 Av station** opens the cutaway. An arrival preview jumps to a few seconds before a predicted arrival, animates the approach and returns to the live clock. Boarding, speed, dwell, car geometry and paths are illustrative.

[GET /api/maintenance?kind=outages](../app/api/maintenance/route.ts) retrieves the [equipment feed](https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene.json). Only rows marked `isupcomingoutage=N` count as current listings. Unlisted equipment can still be unavailable. The time shown is when the data was retrieved.

The visible [station feed](../app/ui/Now.tsx) checks for updates every 30 seconds. [Freshness checks](../src/ticker.ts) use the GTFS header time, individual vehicle timestamps and the separate outage retrieval time. Delays over 60 seconds are flagged. After two minutes the affected readings are withheld. Missing or invalid outage data means unknown access. The live feeds never alter the pinned January jobs, proposals or historical incidents.

### Building the city

[The generator](../scripts/corridor.py) reads [regular subway GTFS](https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip) and three NYC Open Data layers. The included December 26 snapshot uses feed `20261028-fall-2026-pick-with-long-term-supplements` and shape `L..S21R`. The script verifies that all 24 parent station points lie on the 399-point shape. The [index](../data/corridor.json) supplies the paths for WebGL and the fallback map.

| NYC layer | Treatment | Exterior rings |
| --- | --- | ---: |
| [Borough boundaries](https://data.cityofnewyork.us/d/gthc-hcne) | Selected boroughs clipped to the scene | 44 |
| [Census blocks](https://data.cityofnewyork.us/d/wmsu-5muw) | Simplified street grid | 15,888 |
| [Building footprints](https://data.cityofnewyork.us/d/5zhs-2jue) | Roof heights of at least 190 feet in the selected area | 2,447 |

The conversion uses a local planar approximation in meters, repairs invalid polygons, clips and simplifies exteriors, discards small shapes and holes and rounds coordinates. The renderer exaggerates height for legibility. The [binary](../public/city-v1.bin) starts with `PC01` followed by each layer's ring count and then vertex count, roof meters and x/z pairs per ring, all signed 16-bit little-endian. The included file needs no network request to a map vendor.

See [credits and data terms](CREDITS.md), [rebuild instructions](SETUP.md) and the [browser test](../scripts/station-audit.mjs).
