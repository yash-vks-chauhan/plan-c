# Credits and external work

Plan C was built by Yash Chauhan with OpenAI Codex assistance for the Zyrelyx Global AI Hackathon. Codex assisted with research, implementation, prompts, the model evaluation, data processing, verification scripts, the illustration code, documentation and demonstration preparation. The source-specific itinerary rules, two searches, application, custom tool router, interface, station illustration and original mark were created for this entry. The procedural 3D models, passengers, trains, vegetation, shaders, synthesized city and station sounds, animations and SVG diagrams were made for this entry. The gallery and cover images are rendered from those scenes. The station is an explanatory illustration. The city geometry uses the public data below.

## Data and model

| Source | Role and treatment |
| --- | --- |
| [MTA developer resources](https://api.mta.info/) and [feed conditions](https://www.mta.info/developers/terms-and-conditions) | Server-hosted records for upcoming work and refreshed outage data. Proposals are separate simulator output. |
| [MTA regular subway schedules](https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip) and [L train realtime feed](https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-l) · [source terms](https://www.mta.info/developers/terms-and-conditions) | Selected station coordinates, rail alignments and regular weekday stop times, plus server-parsed L stop reports and estimates. Data obtained from MTA and may be delayed or incomplete. |
| NYC Open Data [boroughs](https://data.cityofnewyork.us/d/gthc-hcne), [census blocks](https://data.cityofnewyork.us/d/wmsu-5muw), [building footprints](https://data.cityofnewyork.us/d/5zhs-2jue) · [terms](https://opendata.cityofnewyork.us/overview/#termsofuse) | Cropped, projected and simplified exteriors for the stylized [city model](STATION.md#building-the-city). |
| NYC Open Data [street centerlines](https://data.cityofnewyork.us/d/inkn-q76z), [neighborhoods](https://data.cityofnewyork.us/d/9nt8-h7nd), [park properties](https://data.cityofnewyork.us/d/ghu2-eden), [landmarks and cemeteries](https://data.cityofnewyork.us/d/b7j8-z8a7), [2015 Street Tree Census](https://data.cityofnewyork.us/d/uvpi-gqnh) | Projected local streets, area names, parks, tree points and diameter estimates. Census records describe the survey date. |
| NYC Open Data [rail](https://data.cityofnewyork.us/d/anc7-97cy), [parking](https://data.cityofnewyork.us/d/7cgt-uhhz) and [plazas](https://data.cityofnewyork.us/d/ue2e-9jm2) | Simplified local lines and surfaces. The [NYC data terms](https://opendata.cityofnewyork.us/overview/#termsofuse) apply to city layers. |
| MTA [subway stations](https://data.ny.gov/Transportation/MTA-Subway-Stations/39hk-dx4f) and [2024 entrances and exits](https://data.ny.gov/Transportation/MTA-Subway-Entrances-and-Exits-2024/i9wp-a4ja) | L stop identities, accessibility fields and entrance points matched by stop and complex. |
| [MTA L route](https://www.mta.info/maps/subway-line-maps/l-line) and station descriptions at [Atlantic](https://en.wikipedia.org/wiki/Atlantic_Avenue_station_(BMT_Canarsie_Line)), [Sutter](https://en.wikipedia.org/wiki/Sutter_Avenue_station), [New Lots](https://en.wikipedia.org/wiki/New_Lots_Avenue_station_(BMT_Canarsie_Line)) and [East 105](https://en.wikipedia.org/wiki/East_105th_Street_station) | Design references for the station approach, relative elevation and type of entrance. Interiors and bridge details are illustrative. |
| [Livonia Av case study](https://future.mta.info/documents/Improve_Accessibility_ADA_CaseStudy.pdf#page=2), [asset records for complex 135](https://data.ny.gov/resource/94fv-bak7.json?station_complex_mrn=135) and [location references](../src/places.ts) | Dependency and place references. [Why the simulation omits platform directions](STATION.md#trains-in-the-city). |
| [New York State Open Data](https://data.ny.gov/Transportation/MTA-Subway-Elevator-and-Escalator-Asset-Inventory/94fv-bak7) · [portal policies](https://data.ny.gov/dataset/OPEN-NY-Terms-Of-Use/77gx-ii52) | MTA asset inventory, lift descriptions and published alternative instructions. Selected records are preserved and cited. |
| Transit Lab [outage changes](https://docs.transitlab.nyc/datasets/elevator-outages/) and [equipment history](https://docs.transitlab.nyc/datasets/elevator-equipment/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | MTA-derived records filtered by lift and time, regrouped by incident and converted from UTC for display. [Adaptation details](DATA.md) |
| [Google Gemma 4 26B A4B IT](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) · [Gemma 4 license](https://ai.google.dev/gemma/docs/gemma_4_license) | Hosted pretrained model for route reading and note interpretation. No model weights or fine-tuning. Recorded outputs are labeled. |
| [Cloudflare Workers and Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Neon](https://neon.com/docs/introduction/plans), [Vercel](https://vercel.com/docs/plans/hobby), [GitHub](https://docs.github.com/) | Inference, signed relay, PostgreSQL persistence, application hosting, source and CI under their respective service terms. No account keys in the repository. |
| [Ollama](https://github.com/ollama/ollama) with [Qwen3.5 4B](https://ollama.com/library/qwen3.5:4b) | Optional local development experiments. The hosted planner and published measured model results use Gemma. |
| [Anthropic TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript) | Disabled experimental adapter, excluded from the hosted workflow. No Anthropic inference was used for the released results. |

No affiliation with, authorization of operational changes by, or endorsement from any data source is implied. Check the original sources for changes. Third-party data and code retain their respective terms.

## Software

The [npm inventory](DEPENDENCIES.md) lists every resolved app and Worker package, version and declared license, including transitive and optional packages. [License texts](../public/third-party.txt) cover direct app dependencies, including fonts. Regenerate both files with `npm run notices` after installing dependencies. Libraries are used as distributed. The framework starter configuration was adapted for the application. No external application code or artwork is presented as original work.

| Components | Use | License or terms |
| --- | --- | --- |
| [Node.js](https://nodejs.org/), [Next.js](https://nextjs.org/), [React and React DOM](https://react.dev/) | Runtime, App Router, server handlers, interface state and rendering | [Node distribution](https://github.com/nodejs/node/blob/main/LICENSE), MIT |
| [Tailwind CSS and PostCSS integration](https://tailwindcss.com/), [PostCSS](https://postcss.org/), [Motion](https://motion.dev/) | Styling, build transforms, transitions and reduced-motion handling | MIT |
| [Three.js](https://threejs.org/), [pbf](https://github.com/mapbox/pbf), [Shapely](https://shapely.readthedocs.io/) | WebGL rendering, protobuf decoding, offline polygon simplification | MIT, BSD-3-Clause, BSD-3-Clause respectively |
| [D3 Shape](https://github.com/d3/d3-shape), [Lucide React](https://lucide.dev/) | SVG path construction and UI icons | ISC and included Lucide/Feather notices |
| [Manrope](https://fontsource.org/fonts/manrope), [IBM Plex Sans](https://fontsource.org/fonts/ibm-plex-sans), [IBM Plex Mono](https://fontsource.org/fonts/ibm-plex-mono) via Fontsource | Self-hosted typefaces | SIL OFL 1.1 |
| [Neon serverless driver](https://github.com/neondatabase/serverless), [Zod](https://zod.dev/), [pdf-lib](https://pdf-lib.js.org/) | Parameterized PostgreSQL requests, validation and PDF export | MIT |
| [Anthropic SDK](https://github.com/anthropics/anthropic-sdk-typescript) | Optional server adapter | Apache 2.0 |
| [TypeScript](https://www.typescriptlang.org/), [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped), [tsx](https://tsx.is/), [Prettier](https://prettier.io/) | Types, scripts and source formatting | Apache 2.0, MIT |
| [esbuild](https://esbuild.github.io/) | Local bundle for generating stills from the 3D renderer | MIT |
| [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/), [axe-core](https://github.com/dequelabs/axe-core-npm) | Logic tests, desktop and WebKit interactions, accessibility checks, programmatic capture | MIT, Apache 2.0, MPL 2.0 |
| [Wrangler](https://github.com/cloudflare/workers-sdk), [Vercel CLI](https://github.com/vercel/vercel) | Worker and web deployment | MIT or Apache 2.0, Apache 2.0 |
| [Python](https://www.python.org/), [uv](https://github.com/astral-sh/uv), [DuckDB](https://duckdb.org/) | Reconstruction from Parquet | PSF, MIT or Apache 2.0, MIT |
| [actions/checkout](https://github.com/actions/checkout), [actions/setup-node](https://github.com/actions/setup-node) | Automated build and test workflow | MIT |
| [FFmpeg](https://ffmpeg.org/legal.html) | Local demo video processing | Distribution-dependent LGPL/GPL terms. No encoder binary is redistributed. |

The original logo, challenge illustration, diagrams and presentation graphics use authored vectors, the above fonts and the application itself. Credits for data and all applicable third-party licenses remain with their respective authors.
