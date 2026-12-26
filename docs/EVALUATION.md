# Evaluation notes

All counts below use snapshot `nyc-2026-12-26.1`. The schedule experiment, raw model reading test and production walkthrough measure different things.

## Exact scheduling

Run `npm run check`, `npm run benchmark` and `npm run stress` after installing dependencies. They do not require a network connection, cloud credentials or a running app. The tests compare the capacity search against a separate enumeration and verify that tampering with a count, candidate or minimum is rejected.

With no extra outages the nine jobs have 3⁹ = 19,683 possible date assignments. The nightly counts leave 9! / (3! 2! 4!) = 1,260 schedules. Of those, 168 meet every modeled journey check. Six move just three jobs. With EL610 locked, 68 are feasible and four changes are necessary. With both EL609 and EL610 locked, neither L-platform exit can survive Jan 5 under these rules.

| Fewest changes with a given set of locks | Lock sets |
| --- | ---: |
| 3 | 144 |
| 4 | 24 |
| 5 | 4 |
| No feasible schedule | 340 |
| Total | 512 |

The [extended test](../scripts/stress.ts) also checks suggested lock releases and individual failure removals by solving again. Counts below include the no-failure case.

| Scenario | Lock sets | Outage sets | States checked | With a proposal | Impossible |
| --- | ---: | ---: | ---: | ---: | ---: |
| Challenge, any subset of 4 lifts × 2 nights | 8 | 256 | 2,048 | 95 | 1,953 |
| Planner, none or one of 9 lifts × 3 nights | 512 | 28 | 14,336 | 3,935 | 10,401 |

No disagreements were observed on those 16,384 inputs. The nine-job test covers every lock set and single failure. It does not enumerate every combination of multiple failures. The small case's hypothetical Jan 6 window has no staffing or capacity model.

### When optimal plans differ

The six minimum-change options all shift 28 calendar days in aggregate. The incident test takes one additional unblocked, modeled lift out on one night. Seven modeled lifts across three nights minus seven work slots leave 14 tests per option.

| Option | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Additional failures that break at least one check | 9 | 9 | 10 | 10 | 8 | 8 |

This comparison can help a reviewer choose among ties. It assigns no likelihood to an incident. It does not estimate passenger impact, downtime prevented or operational savings. [Reproduction test](../tests/resilience.test.ts)

## Reading full notices

[32 development questions](../src/knowledge.ts) cover explicit lift references, branch selection, indirect direction references and five cases with no supported local answer. For each, the model saw the disabled lift, origin, goal, full alternative instruction and local inventory. The expected answer was withheld. The baseline collected every unique explicit EL identifier from the full notice in first-mention order.

The pinned first pass used Google Gemma 4 26B A4B IT, temperature zero, structured JSON and one 16-second attempt per item. Exact match means the same ordered ID list. An empty list is the expected abstention. Timeouts are failures. This test intentionally feeds the **full** notice to the model. The production path separately retrieves the relevant branch and rejects unsupported dependencies.

| Reader | Exact | Missed |
| --- | ---: | ---: |
| Literal ID baseline | 17 / 32 | 15 |
| Gemma first pass | 24 / 32 | 8 |

Gemma returned the disabled lift or an extra lift on items 11, 18 and 26. Items 19 and 23 timed out. Items 29, 30 and 31 needed an abstention and received an unsupported answer. [All first-pass rows, times and recorded usage](../data/extraction-gemma.json) are included. The labels are project-authored. Some examples reuse planner records. This small development set does not measure accuracy on unseen stations. The parser was developed against these templates, so passing its regression tests is not an independent evaluation.

`npm run check:data` recomputes both match counts, checks the file digests and verifies the recorded routes without inference. To collect a new first pass with your own configured Gemma backend, use `node --env-file=.env.local --import tsx scripts/evaluate.ts`. It writes to `output/extraction-gemma.json` and reserves model quota. Use `scripts/capture.ts` with the same prefix for new scenario recordings. A rerun can vary. Never combine retried answers into a claimed first pass.

### Independent review is open

Run `npm run review` and open `output/independent-review.html` locally. The generated form contains the source notices, goals and inventory with no answer key or model predictions. A reviewer should select the ordered lifts, mark no supported lift when evidence is missing, or select unsure. The form saves progress in that browser. After all 32 items, export the JSON. Keep notes free of personal information.

Run `npm run review -- /path/to/plan-c-responses.json`. The scorer reports disagreements by question number, exclusions and both scores against the submitted judgments. Inspect disagreements against the actual notices before changing any label. A synthetic all-uncertain export was used for software testing only. No independent reviewer or transit operator validation is claimed.

## The 3D station

[Station checks](../tests/ride.test.ts) compare each possible first barrier with the availability of both lifts on that exit. They exercise 60,736 combinations of schedule, night and local outage mask and test both directions in each. Animation checks sample complete journeys at 100 Hz. The [train tests](../tests/journey.test.ts) also check order, reported dwell times and the coupling between cars. The motion tests are distinct from the 16,384 scheduler inputs above. No test establishes conditions in the real station.

The [December 26 browser record](checks/station-browser.json) includes the following passes. View counts overlap. Each pass checks navigation and horizontal fit. Selected views also run axe WCAG rules. No violations were reported in those automated scans. They cannot establish accessibility conformance or replace testing with riders and assistive technology.

| Pass | Views | Conditions |
| --- | ---: | --- |
| Public app | 47 | Chrome desktop and phone-sized WebKit. Challenge, conditions, report sharing, planner, replays, evidence and themes. |
| Public station | 30 | Desktop Chrome, phone-sized WebKit and 320-pixel Chromium with WebGL disabled. Real network feeds, both journeys, line and station playback. |
| Local production build | 33 | Controlled feed responses including a future outage, missing data, delay and expiry. The same three browser configurations. |

The public workflow reused cached route readings and rule-based clarification. The search and verification still ran for each submitted set of inputs. For the interactive checks, see [setup](SETUP.md#interactive-scene) and [the station script](../scripts/station-audit.mjs). The 36-view check below documents the earlier release before the 3D station was added.

## Earlier signed-out production check

On December 26, a clean Chrome context ran the live challenge, changed its locks and added an outage, opened a saved receipt in another tab, ran the full planner, compared options, added a failure, applied a written lock and forced an impossibility. The same browser script then used a phone-size WebKit context. The [recorded test summary](checks/browser.json) names the exercised views. This was WebKit emulation, not an iPhone hardware test.

Observed server-side analysis times from seven uncached, accepted Gemma responses in the desktop pass were 1,683, 1,367, 1,420, 3,828, 2,354, 2,388 and 2,318 ms. Median 2,318 ms. These times exclude response transfer, rendering and the final database save. The repeated base case and the phone pass reused cached decisions. Unsupported instructions followed the clarification path. Earlier development passes needed the recorded fallback on some inputs. The app explicitly identifies those modes. This small sample gives no latency guarantee.

The two contexts exercised 36 named views, including launch, the source dialog, locked and impossible cases, the outage matrix, history, reports, all four replay clips and dark mode. The script checks overflow across 12 widths, keyboard skip and dialog interactions, and selected views with axe-core. In the recorded pass it observed zero axe violations and zero other recorded problems. These checks do not establish complete WCAG compliance. Manual assistive-technology review is still valuable.

To reproduce the browser workflow, run `npm run build`, `npm run start -- --port 3217`, then in a second terminal install the engines with `npx playwright install --only-shell chromium webkit` and run `npm run audit:ui`. Set `REAL_CHROME=true` to use installed Chrome. The default desktop browser is Playwright Chromium. The script writes to `output/audit/`.

### A failure captured during the walkthrough

The [recording trace](checks/walkthrough.json) preserves three modes seen on the same deployment. A live Gemma response accepted the nine-job interpretation. A follow-up asking to keep EL610 and find another plan triggered two unsuccessful live attempts. The UI showed a replay and rechecked the recorded routes. A fresh search with that lock returned four moves. The final two-lock request used a validated cached reading and found no solution.

The same wording reproduced an inconsistency between a model action and the list of locks in development. A note can both request a lock and ask for another plan. The revised reader returns a list of locks and a separate clarification flag. The local check still rejects any disagreement. The [agent tests](../tests/agent.test.ts) preserve the combined instruction with a pre-existing lock.

After that revision, the [six-case backend check](checks/live-review.json) ran the actual server logic locally against the hosted signed Worker and Neon, including both spellings of the EL610 request. All six results used live Gemma decisions. Elapsed times including the database save ranged from 4,426 to 8,433 ms. These late checks are distinct from the earlier browser timings above. The [live-check script](../scripts/live-check.ts) lists each input in order. The trace files omit visitor identifiers, raw notes and run links.
