# Plan C

[![Plan C, a three-level cutaway of the L platform, mezzanine and 14 St](public/cover.png)](https://plan-c-transit.vercel.app/)

**What happens when your backup plan fails?** During two incidents at Times Square, the published alternative for each of two elevators pointed toward the other. Both appeared on the outage list together. Plan C asks a maintenance planner a question before the work starts. Will the alternative still be there?

[Try the challenge](https://plan-c-transit.vercel.app/#challenge) · [Watch the 21-second comparison](https://plan-c-transit.vercel.app/#ride) · [Live L line](https://plan-c-transit.vercel.app/#now) · [Plan nine jobs](https://plan-c-transit.vercel.app/#planner) · [Replay a real incident](https://plan-c-transit.vercel.app/#replay) · [Inspect the evidence](https://plan-c-transit.vercel.app/#evidence)

This is an independent planning simulation for the Zyrelyx Global AI Hackathon. It cannot issue a work order or assure anyone of an accessible journey. For travel, check [official MTA information](https://www.mta.info/elevator-escalator-status).

## Try it in two minutes

1. **Try one change.** At 14 St / 6 Av, move EL610 to the hypothetical Jan 6 window. Click **Compare rides**. Watch one rider stop at the platform and the other reach 14 St. Switch exits, rewind or fail a lift. Then ask Plan C to solve.
2. **Planner.** Run the nine published jobs without a note. Three original checks fail. The first proposal moves three jobs and preserves the nightly counts of 3, 2 and 4. Open **Test another failure**. Options 1 and 5 cost the same, but they respond differently to another outage.
3. **Replan.** With no extra outage selected, enter `Keep EL610 on January 5. Find another solution without adding extra maintenance nights.` The minimum becomes four. Now also lock EL609 on the board and run again. No schedule fits. Neither lock is automatically released.
4. **Report.** Inspect the source clauses and independent counts. Download the selected option as PDF, CSV or JSON. A saved run can be opened by anyone with its link for 30 days.
5. **Replay.** Jump to Oct 25 at Times Square. The 85 minutes measure overlapping reports. Then open Oct 22 at 14 St / 6 Av and step through the changes in 3D.
6. **Explore the L line.** In [Live station](https://plan-c-transit.vercel.app/#now), select a reported train or zoom into a stop. Choose **Ride to 6 Av** when stop predictions are available, or enter **6 Av station** to see recent elevator listings and preview an expected arrival when predictions are available.

[Inside the 3D simulation](docs/STATION.md) explains the controls, cutaway, recorded incidents, data freshness and city geometry. Train markers represent reported stops. Motion and rider times are illustrative. The station also has a 2D fallback.

No sign-in is required. The label beside each answer tells you whether the run used a live model, a cached decision, a recorded extraction or local rules. The solver and second search run on the current inputs. Please keep personal information out of the optional note.

## Run locally

Use Node.js 22 and npm. A clean installation runs both scenarios, all four replays and the report exporters without credentials. Dependencies and fonts are local after installation. Live data refresh and model calls need network access.

```sh
git clone https://github.com/yash-vks-chauhan/plan-c.git
cd plan-c
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3217
```

Open [localhost](http://127.0.0.1:3217). For a production build, stop the development server, run `npm run build` and then `npm run start -- --hostname 127.0.0.1 --port 3217`. [Optional hosted inference and storage](docs/SETUP.md) require their own credentials. Nothing needs to be copied from a deployed installation.

## Planning architecture

![Six stages from dated jobs to a verified operator report](docs/architecture.svg)

The [TypeScript agent](src/agent.ts) orchestrates seven tools. Gemma 4 on Cloudflare Workers AI reads the route clauses and any operator instruction separately. The model can request inventory, return an interpretation or ask for clarification. The server checks every proposed dependency against the inventory and a reviewed set of source-specific rules, then builds the journey graph. A finite search proposes a schedule. A separate enumeration checks feasibility, the optimal move count and every displayed option.

The model is useful for a notice such as “take a downtown train” when no replacement lift is named. The equipment directory maps the direction to a local lift. That connection is still an inference. The operator has to confirm it. [Architecture, API and failure behavior](docs/ARCHITECTURE.md)

## Reproduce the checks

```sh
npm run check
npm run benchmark
npm run stress
```

| Nine-job planner, no extra outages | Result |
| --- | ---: |
| Job-to-night assignments before capacity filtering | 19,683 |
| Assignments preserving the three nightly counts | 1,260 |
| Satisfy all three checks on each night | 168 |
| Fewest jobs moved / plans attaining that minimum | 3 / 6 |
| Minimum with EL610 locked | 4 |
| Feasible / infeasible lock sets | 172 / 340 |

The two searches also agree over **16,384 tested states**. These include all lock and outage combinations for the three-job challenge, plus every lock set with zero or one extra outage in the full planner. The full planner also accepts multiple outages. The stress benchmark does not exhaust that larger space.

The raw-notice development test produced **24/32 exact Gemma matches**, including two timeouts counted as misses, and **17/32** for literal ID matching. These are project labels, with some source overlap with the planner. Independent human review remains open. [Evaluation, failures and review form](docs/EVALUATION.md)

For browser checks, install `npx playwright install --only-shell chromium webkit`. With the app running on port 3217, run `REPLAY_ONLY=true npm run audit:ui` for both scenarios and `npm run audit:station` for the interactive views and simulated feed failures. Results go to `output/audit/` and `output/station-audit/`. The [CI workflow](.github/workflows/ci.yml) tests the production build without deployment secrets.

## Scope and data

The nine-job case uses real MTA work windows for January 5, 11 and 19, 2027, scheduled from 10 PM to 6 AM the following day in New York. The pinned snapshot was retrieved **December 26, 2026 at 04:54:08 UTC**. Refreshed feeds stay separate. The challenge alone adds a hypothetical night.

The model checks two L-platform exit chains, a passageway alternative and one inferred opposite-direction relationship. EL613 and EL614 count toward workload. Their own platform alternatives are outside these checks. Operations staff still need to assess crews, durations, sequencing, train service, physical connections and other accessibility needs.

- [Source provenance, archival replay and limits](docs/DATA.md)
- [Third-party components, data terms and AI assistance](docs/CREDITS.md)
- [Complete npm dependency inventory](docs/DEPENDENCIES.md)
- [Project setup and deployment](docs/SETUP.md)

Built for Zyrelyx by Yash Chauhan with Codex assistance. Plan C is independent of the MTA.
