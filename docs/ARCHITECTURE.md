# What the agent can decide

![Plan C architecture](architecture.svg)

A dispatcher can change locks or assume another lift fails. The agent can read source data, request more inventory, propose edges, ask for clarification and search a small space of candidate schedules. It has no connection to operational controls.

## Seven tools

| Step | Work | Output |
| --- | --- | --- |
| `getMaintenance` | Select jobs by equipment ID and station complex 601 from the pinned MTA snapshot. | Three jobs for the puzzle or nine for the planner. |
| `inspectEquipment` | Join equipment, identify the origin-specific branch of a notice, resolve a requested lookup and read platform descriptions. | Evidence with IDs, text and uncertainty. |
| `extractDependencies` | Use structured model calls to interpret local routes and the operator note separately. Verify each result. | Ordered local elevator chains, inferred directions, a clarification or a retry. |
| `simulateOutages` | Mark both maintenance and user-specified failures as unavailable. A chain requires every member. A journey needs one complete chain. | Failing journey and night pairs with the blocking lifts. |
| `optimizeSchedule` | Recursively assign each job once, respecting nightly counts. Filter by locks and outages. | Minimum changes, alternatives, conflict counts and possible constraints to review. |
| `verifyProposal` | Generate assignments a second way and check every result with direct predicates independent of the generated graph. | Counts for each number of changes, checked alternatives or a withheld answer. |
| `generateReport` | Compare alternative constraints, attach the evidence, trace and remaining operator checks. | A read-only run and client-generated PDF, CSV and JSON. |

[Orchestration](../src/agent.ts) · [Model and tool schema](../src/investigation.ts) · [Retry loop](../src/review.ts) · [Evidence checks](../src/grounding.ts) · [Solver](../src/engine.ts) · [Independent enumeration](../src/certificate.ts)

## Reading the instructions

The planner is deliberately scoped to known origins and goals. Retrieval selects the relevant branch before the live route reader sees a notice. For a named alternative the reader returns the ordered EL IDs. For an implicit transfer it returns the first boarding direction. A directory lookup must yield exactly one matching lift for the numbered lines. That edge remains marked **inferred** in the UI.

The model can choose an inventory inspection. The router only accepts new requests for known local records. Resolution requires one path per requested source, agreement with the source-specific parser and the development labels, and no unknown lift. This is a constrained system with curated rules. It cannot silently discover a new station topology and put it into use.

The separate note reader receives the text and a small platform directory. It cannot see the route-reader conversation. Locked jobs selected on the board stay authoritative. The parser accepts additive lock instructions with known IDs or an unambiguous 1/2/3 direction. It returns a clarification for mixed actions, unsupported dates or unclear destinations. A proposed lock list must agree with the local interpretation. The control panel handles releases and extra failures.

On a fresh run the server allows at most three investigation turns within a 19.5-second review signal. A transient response error can be retried once. Configuration or quota problems go to a labeled fallback. Requests and outputs use bounded schemas. A record, cache entry or local rule undergoes the same source confirmation before simulation. A route decision never supplies an executable schedule.

## Search and verification

A schedule maps job IDs to their January start nights. The full planner fixes the number of jobs on Jan 5, 11 and 19 to 3, 2 and 4. A lock keeps the original start night. A simulated outage is independent of the schedule, including the case where a job and a failure coincide. The objective is the number of changed dates, then the sum of absolute calendar-day shifts. A stable order breaks remaining ties. The UI shows up to six minimum-move schedules.

The primary search walks the capacity-constrained assignment tree. [The second search](../src/certificate.ts) treats each assignment as a number with nine base-three digits. It starts at 3⁹ assignments, tests capacity separately, then uses a lock mask and [direct availability predicates](../src/engine.ts). It compares total, eligible and feasible counts, minimum, tie count and the winning tie-break, and validates all displayed options. The three direct failure conditions on a given night are

- Either EL609 or EL611 is down **and** either EL610 or EL612 is down.
- Both EL612 and EL615 are down.
- Both EL616 and EL617 are down.

The puzzle uses only the first condition with three jobs and a hypothetical second night. Extra assumed failures can include EL612. Both verification paths share the dataset and the modeling assumptions. Agreement detects implementation errors and cannot establish physical accessibility.

For an impossible request, the solver can identify a minimum set of locks to reconsider or individual simulated failures whose removal would help. It does not change those inputs. When a proposal exists, [one-more-outage testing](../src/resilience.ts) removes each currently unblocked modeled lift for a single night and checks the result in both ways. These are counts of test cases. No probabilities or passenger-impact estimates are inferred.

## Rendering and time

The [interactive station](STATION.md) uses one data model for both the Three.js scene and the SVG diagram. The renderer receives a read-only view of planned jobs, a historical instant or a recent listing. A comparison uses two views of the same night with the same extra outages. The renderer never selects, certifies or persists a schedule. Live trains and listings are independent of the optimizer.

## API

All endpoints use the same origin. POST bodies must be JSON and no larger than 4,096 bytes. An operator note is limited to 240 characters. A run response can be JSON or a stream of newline-separated JSON events when `Accept: application/x-ndjson` is supplied.

| Method and path | Purpose |
| --- | --- |
| `GET /api/arrivals` | Recent MTA L train reports and 6 Av predictions with source and retrieval timestamps. Returns 503 when the server cannot read the feed. |
| `GET /api/scenarios` | Modes, original jobs, rules, snapshot, configured model and storage capability. This reports configuration, not a live health probe. |
| `POST /api/runs` | Analyze a case. Supply `mode`, `locks`, `faults` and optionally `request` and `live`. |
| `GET /api/runs/{uuid}` | Fetch a stored summary while its link is valid. No listing endpoint. |
| `POST /api/verify` | Validate one schedule for resolved `state`. It checks feasibility only. Use a full run for optimality. |
| `GET /api/maintenance?kind=snapshot` | The stored source rows and the retrieval timestamp. Use `upcoming` or `outages` for separately refreshed records. |

Try a local, credential-free request with the app running on port 3217.

```sh
curl -sS http://127.0.0.1:3217/api/runs \
  -H 'Content-Type: application/json' \
  -d '{"mode":"planner","locks":[],"faults":[],"request":"Keep EL610 on January 5.","live":false}'

curl -sS http://127.0.0.1:3217/api/verify \
  -H 'Content-Type: application/json' \
  -d '{"state":{"mode":"challenge","locks":[],"faults":[]},"schedule":{"609":5,"610":6,"611":5}}'
```

The first returns four moves under a lock on EL610. The second returns `ok: true` for the one-move puzzle solution. An extra outage uses an object such as `{"id":612,"night":5}` in `faults`. Invalid inputs produce a 400. A legitimate impossibility is an analysis result with `status: "impossible"` and no proposal.

## Failure handling, storage and limits

- A live session reserves up to 16 uncached investigations per 15-minute window using a time-scoped hashed client identifier. Shared addresses may share this limit. It is a rate limit, not authentication.
- The server reserves a conservative byte-and-completion estimate against 8,000 daily budget units for Gemma. This is a local cap, not a provider bill or an exact count. The signed Worker accepts only a fixed model, fresh requests and a bounded completion. Provider limits can still interrupt a run.
- The six-hour cache keys on configuration version, snapshot, model, state and a digest incorporating the lowercased note. Cache hits undergo revalidation. The application saves no raw note in its history, model cache or run summary. A supported note goes to the configured model provider when a fresh model call is requested. Keep sensitive data out.
- Server receipts have random UUIDs, with at most 1,800 saves per UTC day. Reads expire after 30 days. The first successful save reservation each active day attempts to prune expired rows. Old results may remain in a browser's local history until cleared. Clearing local history does not revoke shared links.
- Network or database failure can remove live inference or link sharing. No write access to the transit system exists. If the verifier disagrees, the UI withholds the proposal. An interrupted browser request can be retried with the same controls.
- A nine-job search is small enough to enumerate. For a larger network, independent connected components, crew calendars and a constraint-programming solver would need testing before a wider operational pilot. The public feed browser provides context while planning stays pinned to one complex.
