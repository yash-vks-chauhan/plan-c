# Setup and deployment

## Reproducible local demo

Use Node 22.x and npm with the committed lockfile. Run `npm ci`, `npm run check` and `npm run dev -- --hostname 127.0.0.1 --port 3217`. No setup file is required. The app uses recorded, validated routes and runs the optimizer on the server. In this mode the last 15 results are kept in browser storage. The browser can still export reports. Server links require storage.

The client bundles local fonts, the city data, the procedural Three.js scene and its SVG alternative. No map token, public model credential, geolocation, camera or microphone is needed. Static analysis and the release benchmark run against the included JSON files.

## Interactive scene

All geometry and fallbacks are included. With the app running on port 3217, install matching browsers using `npx playwright install --only-shell chromium webkit`. On Linux, include `--with-deps` if required.

```sh
REPLAY_ONLY=true npm run audit:ui
npm run audit:station
npm run audit:city
# Optional longer pass on a machine with Google Chrome and WebGL2
REAL_CHROME=1 ALL_STOPS=1 MOTION_AUDIT=1 npm run audit:city
```

The default station and city passes intercept train and equipment requests for repeatable checks. `STATION_LIVE=1 npm run audit:station` checks the app's actual feeds. The city suite tests desktop, touch WebKit and a 320-pixel layout with WebGL disabled. `ONLY=gallery` selects just the latter. `REAL_CHROME=1` selects an installed Google Chrome for accelerated desktop scenes. The longer pass opens the district, first entrance and platform at every stop, then checks the opening and handoff in motion.

The CI station pass uses `ONLY=fallback SKIP_SHOTS=1 npm run audit:station`. Its fixture includes two reports at the same selected stop to check the order of the station name and train count for speech controls. To check the same labels, feed failures and playback on larger layouts, omit `ONLY`.

For updated art, run `REAL_CHROME=1 npm run art` with the app running and inspect the cover and both opening stills in `output/art/` before copying those files to `public/`. `REAL_CHROME=1 npm run art:city` uses esbuild and a local browser page to render 48 WebP files straight to `public/shots/`. Override `SHOT_DIR` to stage the gallery elsewhere. Rendering needs WebGL2. No service key or map subscription is required.

### Optional map and schedule rebuild

Python 3.11+ and uv are needed only to rebuild the [public data extracts](STATION.md#building-the-city). Check the shipped outputs without changing them.

```sh
npm run city -- --check
npm run service -- --check
npm run districts -- --check
```

The first run downloads current public sources. Later runs reuse cached files in `.cache/` unless `--refresh` is passed. Sources can change. A new GTFS feed may require new shape IDs, and different building or entrance records may change the counts. Omitting `--check` **replaces** the outputs. Rebuild the corridor before the timetable and districts. Review all differences before publishing them. Check the pinned planning inputs separately with `npm run check:data`.

## Optional database

1. Provision a dedicated [Neon PostgreSQL database](https://neon.com/docs/introduction/plans). Keep it close to the application server. The demo uses the Washington, DC deployment region on Vercel.
2. On a fresh checkout, copy [.env.example](../.env.example) to `.env.local` if it does not exist. Set `DATABASE_URL` to the connection string for that database. Keep all settings server-side.
3. Run `npm run db`. It applies the idempotent [schema](../scripts/schema.sql) in a transaction. The only tables are `planc_runs`, `planc_cache` and `planc_limits`.
4. Restart the application and run a case. **Copy link** appears in the report after a successful save. It is a bearer link. Anyone who has it can read that result. Do not share sensitive information.

## Optional live model

Choose a single Cloudflare path. Both require the database for atomic quota reservations and `PLAN_C_GEMMA=true`. Keep the paid provider switch off. If a dependency is unavailable, the planner revalidates a recorded extraction and reports its origin.

### A. Signed Cloudflare Worker

The hosted build uses this path. The application needs a dedicated signing key. Cloudflare account credentials never go to the browser or the application hosting service.

1. Run `node scripts/relay-keys.mjs` once. This generates a P-256 pair and refuses to overwrite the existing private key. The private assignment is in `.cache/relay-key.env`. Keep it local or provision it as a secret in your deployment system. Add the value to `PLAN_C_SIGNING_KEY` in your private environment.
2. Install the separate CLI with `npm ci --prefix worker`. Select a unique Worker name in [worker/wrangler.jsonc](../worker/wrangler.jsonc). Keep the `AI` Workers AI binding. Authenticate Wrangler with your own account if needed.
3. From the repository root, run `npm run check --prefix worker` for a dry run, then `npm run deploy --prefix worker` to publish your own Worker. Configure the Worker binding `VERIFY_KEY` with the single line in `.cache/relay-public.txt`. For the CLI, run `(cd worker && npx wrangler secret put VERIFY_KEY < ../.cache/relay-public.txt)`. This is the public verification value. Until configured the template fails closed. Alternatively, the locally built `.cache/worker.mjs` has that public value substituted for dashboard deployment. Keep only the public half on the Worker.
4. Set `PLAN_C_WORKER` to the HTTPS Workers URL with no path or trailing slash, e.g. `https://your-name.your-subdomain.workers.dev`. Restart or redeploy the app. The server signs a short-lived request to `/review`. The Worker restricts length, time, model and completion size before calling its AI binding.

### B. Direct Cloudflare API

Leave both relay settings empty. Set `PLAN_C_CF_ACCOUNT` to your account ID and `PLAN_C_CF_TOKEN` to a dedicated token for [Workers AI](https://developers.cloudflare.com/workers-ai/get-started/rest-api/). This installation can call the API directly when its deployment environment can reach that endpoint. Never use a browser-visible environment variable for the token.

### Verify the configuration

```sh
node --env-file=.env.local --import tsx scripts/live-check.ts
```

This runs the two scenarios, two phrasings of an explicit lock, a directional lock and an impossible lock pair. It consumes inference allowance on cache misses and may save records. A `Gemma` result indicates a model response accepted in that run. `Cache` and `Replay` are separately labeled. A successful schedule alone does not prove new inference. Look at the mode and steps in `output/live-check.json`. There is no fallback to a paid model after a Gemma failure.

A separate experimental Anthropic adapter is disabled by default. It requires explicit `PLAN_C_LIVE=true`, `ANTHROPIC_API_KEY`, storage and no enabled Gemma provider. It has a 500-call project ceiling, which is a call count, not a dollar limit. It was not used to generate the included benchmark or the hosted demonstration. The local Ollama adapter is restricted to explicit development commands and is never selected by the web application.

## Deploy the application

Use your own [Vercel account](https://vercel.com/docs/plans/hobby) and a new Next.js project. Set Node 22.x. If needed, add only the selected **server** settings to that project's production environment. Keep `.env.local`, `.cache` and `.vercel` private. Build with `npm run build`. The [project settings](../vercel.json) give the run endpoint a 40-second ceiling. The app deployment excludes worker code and development artifacts. The Worker is deployed separately.

For a fork, update the public URL in [layout metadata](../app/layout.tsx) and the [snapshot citation in exported reports](../src/report.ts). Replace repository links in the evidence view and this documentation. Apply the database schema before enabling live review. Anonymous visitors need access to the production alias.

Run `DEMO_URL=https://your-public-host npm run audit:ui` after installing the browsers. Include `REPLAY_ONLY=true` to turn model review off in both scenarios. Use an empty browser profile and check a shared report separately. A full run against a live deployment can create saved results and consume quota. Keep the hosted project, database and Worker available throughout judging.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| “Gemma 4 replay” | Inspect the report for a failed lookup, timeout or limit. Without live credentials this is the expected mode. |
| No share button | Check database connectivity, schema and the save allowance. Local export still works. |
| Old link unavailable | Links stop resolving after 30 days. A newer snapshot can also reject an older report. |
| Refresh failed | The pinned schedule remains available. A failure of the current-outage feed does not imply service. |
| Browsers missing | Install the matching Playwright version from the lockfile, then `npx playwright install --only-shell chromium webkit`. Linux hosts may need `--with-deps`. |
