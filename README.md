# MDP Analytical Platform — Frontend

The web UI of the MDP Analytical Platform: a React/TypeScript single-page app built and
deployed independently of the backend (`mdp-analytical-platform-be`).

Forked from the `superset-frontend` folder of Apache Superset at upstream commit
`d6d59386ed` (1 Dec 2026). See [Licensing](#licensing).

## How it talks to the backend

| Contract | Detail |
|---|---|
| REST API | All data and metadata come from the backend's `/api/v1/*` endpoints. |
| HTML shell | The backend renders the page shell and injects bootstrap data; it loads this app's JS/CSS from `manifest.json`. |
| Build manifest | `dist/static/assets/manifest.json`, read by the backend through its `FRONTEND_MANIFEST` setting (a file path or this service's URL). |
| Static assets | Served at `/static/assets/` by this service; the backend points at them with `STATIC_ASSETS_PREFIX`. |
| Translations | `.po` catalogs belong to the backend; `npm run build-translation` writes the `.json` files there (`MDP_BE_DIR`). |

## Run locally

Requires Node `^24.22.3` and npm `^11.19.1`.

```bash
export PATH=/opt/homebrew/opt/node@24/bin:$PATH   # if Node 24 is not your default
npm ci                                            # skip if node_modules is present
npm run dev-server                                # http://localhost:9000
```

The dev server serves assets from memory, writes `manifest.json` to
`dist/static/assets/`, and proxies every other request to the backend on
`http://localhost:8088` (override with `superset=http://host:port npm run dev-server`).
Start the backend with `MDP_FRONTEND_MANIFEST` pointing at that file (see the backend README).

## Export to PowerPoint

Dashboard > Download > **Export to PowerPoint** builds a `.pptx` in the
browser (`src/features/powerpoint/`, with `pptxgenjs`): a title slide with the
filters in effect and the sensitivity label, then one slide per chart or per
page, for the current tab or every top-level tab. Charts are captured as they
are on screen, like "Download as image"; labels that block images block it.
`webpack.config.js` strips the `node:` scheme from imports so packages such as
`pptxgenjs` build for the browser.

## Build for production

```bash
npm run build          # output: dist/static/assets/
```

Serve `dist/` from any static web server at `/static/assets/`, and set on the backend:

```
MDP_STATIC_ASSETS_PREFIX=https://<frontend-host>
MDP_FRONTEND_MANIFEST=https://<frontend-host>/static/assets/manifest.json
```

`MDP_FE_BUILD_DIR` overrides the output folder.

## Environment variables

| Variable | Default | Used by |
|---|---|---|
| `MDP_FE_BUILD_DIR` | `dist/static/assets` | webpack output folder |
| `MDP_BE_DIR` | `../mdp-analytical-platform-be` | translation scripts, release validation |

## Layout

```
src/            application (explore, dashboard, SqlLab, features…)
packages/       shared UI libraries (superset-ui-core, chart-controls, superset-core…)
plugins/        chart plugins
embedded-sdk/   SDK for embedding dashboards in other apps
playwright/     end-to-end tests
```

## Licensing

This project is a derivative of Apache Superset and is distributed under the
Apache License 2.0 (`LICENSE.txt`). Keep `LICENSE.txt` and `NOTICE`, keep the ASF
headers on files that came from Superset, and mark files you change as modified.

## Branches

Work follows the phases of the Power BI parity plan (tracker: https://claude.ai/artifact/UTSJCW6JtjPWw5zxfW6zY3).

| Branch | Purpose | Merges into |
|---|---|---|
| `main` | Released, working platform | — |
| `phase/0` … `phase/4` | Integration branch for one phase (0 enable, 1 no-code data & model, 2 report authoring, 3 distribution & Office, 4 AI) | `main`, when the phase is done |
| `phase/m` | Migration workstreams (converter, DAX translation, reconciliation) | `main` |
| `p<phase>/<tracker-id>-<name>` | One feature, e.g. `p1/dp10-column-builder` | its `phase/<n>` branch and `dev` |
| `dev` | Every finished feature together, for testing the whole platform before a phase reaches `main` | — (features merge in as they finish) |
| `feat/fastapi-migration` | Flask → FastAPI rewrite, done after the features | `main`, last |

Every feature branch name starts with its phase and tracker ID, so a branch, its pull
request and its tracker row can always be matched up.
