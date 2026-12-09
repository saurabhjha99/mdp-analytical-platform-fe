# MDP Analytical Platform — Frontend

The web UI of the MDP Analytical Platform: a React/TypeScript single-page app for
dashboards, charts, datasets, SQL Lab and the platform's own features (workspaces,
apps, scorecards, Ask AI, the admin console). It is built and deployed independently
of the backend, [`mdp-analytical-platform-be`](../mdp-analytical-platform-be), whose
README describes the whole system's design.

Forked from the `superset-frontend` folder of Apache Superset at upstream commit
`d6d59386ed` (1 Dec 2026). See [Licensing](#licensing).

## Contents

- [How it talks to the backend](#how-it-talks-to-the-backend)
- [Application design](#application-design)
- [Run locally](#run-locally)
- [Development workflow](#development-workflow)
- [Features](#features)
- [Build for production](#build-for-production) · [Environment variables](#environment-variables)
- [Layout](#layout) · [Licensing](#licensing) · [Branches](#branches)

## How it talks to the backend

| Contract | Detail |
|---|---|
| REST API | All data and metadata come from the backend's `/api/v1/*` endpoints, through `SupersetClient` (`@superset-ui/core`), which adds the CSRF token. |
| Streaming | Ask AI reads server-sent events from `/api/v1/agent/ask` (`src/features/agentLog/ask.ts`). |
| HTML shell | The backend renders the page shell and injects bootstrap data (user, roles, theme, feature flags); it loads this app's JS/CSS from `manifest.json`. |
| Build manifest | `dist/static/assets/manifest.json`, read by the backend through its `MDP_FRONTEND_MANIFEST` setting (a file path or this service's URL). |
| Static assets | Served at `/static/assets/` by this service; the backend points at them with `MDP_STATIC_ASSETS_PREFIX`. |
| Theme | Colours, fonts and radii come from the backend's theme tokens (`THEME_DEFAULT` in `mdp_config.py`, plus the Admin console's brand colour). |
| Translations | `.po` catalogs belong to the backend; `npm run build-translation` writes the `.json` files there (`MDP_BE_DIR`). |

## Application design

| Concern | How | Where |
|---|---|---|
| Entry and routing | React Router; every page is lazy-loaded from a route table | `src/views/routes.tsx`, `src/views/routePaths.ts` |
| Providers | Theme, Redux store, drag-and-drop, query params, extensions | `src/views/RootContextProviders.tsx` |
| State | Redux for dashboards, charts, Explore and SQL Lab; component hooks for platform features | `src/views/store.ts`, `src/dashboard/`, `src/explore/` |
| UI components | Ant Design 6 through wrappers in `@superset-ui/core/components`; never import `antd` directly | `packages/superset-ui-core/` |
| Styling | Emotion with theme tokens (`theme.colorPrimary`, `theme.sizeUnit`, …); avoid fixed colours | throughout |
| Platform look | The indigo-violet theme from the backend, plus an interaction layer (hover depth, motion, focus rings) on every page | `src/features/brand/PlatformStyles.tsx` |
| Charts | Chart plugins register with a registry; Explore and dashboards render them by `viz_type` | `plugins/`, `packages/superset-ui-chart-controls/` |
| Platform features | One folder per feature: its API client, components and tests | `src/features/<feature>/`, pages in `src/pages/` |

Platform feature folders:

| Folder | Feature |
|---|---|
| `agentChat/`, `agentLog/`, `aiReadiness/`, `dashboardAgent/` | Ask AI panel and tool-call trace, agent log, AI tab of the dataset editor, agent settings on a dashboard |
| `workspaces/`, `workspaceApps/`, `scorecards/` | Workspaces, apps, scorecards |
| `comments/`, `bookmarks/`, `share/`, `subscriptions/`, `persistentFilters/` | Collaboration in the dashboard header |
| `excel/`, `powerpoint/` | Analyze in Excel feeds, Export to PowerPoint |
| `sensitivityLabels/`, `personalData/`, `rls/`, `viewAs/` | Governance and access |
| `adminConsole/`, `brand/`, `monitoring/` | Admin console, platform look, monitoring |
| `prepareData/`, `columnBuilder/`, `semanticModel/`, `dataRefresh/`, `writeback/` | Data preparation and modelling |
| `globalSearch/`, `drillThrough/` | Search (Ctrl+K), drill-through |

## Run locally

Requires Node `^24.22.3` and npm `^11.19.1`, and the backend running on
`http://localhost:8088` (see the backend README).

```bash
export PATH=/opt/homebrew/opt/node@24/bin:$PATH   # if Node 24 is not your default
npm ci                                            # skip if node_modules is present
npm run dev-server                                # http://localhost:9000
```

The dev server serves assets from memory, writes `manifest.json` to
`dist/static/assets/`, and proxies every other request to the backend on
`http://localhost:8088` (override with `superset=http://host:port npm run dev-server`).
Start the backend with `MDP_FRONTEND_MANIFEST` pointing at that file;
`scripts/mdp/dev-env.sh` in the backend does this when the two repositories sit
side by side.

After switching branches, rebuild the shared packages' type declarations if the
type check or the dev server reports missing types:

```bash
npx tsc -b packages/superset-ui-core packages/superset-ui-chart-controls \
  plugins/plugin-chart-echarts plugins/plugin-chart-table plugins/plugin-chart-pivot-table
```

## Development workflow

| Task | Command |
|---|---|
| Unit tests (Jest + React Testing Library) | `npm run test -- <path>`; on a shared machine `JEST_MAX_WORKERS=2 npm run test -- <path>` |
| Test coverage, one area | `npx jest --coverage --collectCoverageFrom='src/features/agentChat/**/*.{ts,tsx}' src/features/agentChat` |
| Test coverage, platform features | `npx jest --coverage --collectCoverageFrom='src/features/**/*.{ts,tsx}' src/features` |
| Test coverage, everything (slow) | `npm run cover` |
| Type check | `npm run type` |
| Lint | `npm run lint` (oxlint); `npm run lint-fix` to fix |
| Format | `npx oxfmt <files>` (or `npm run format` for everything) |
| End-to-end tests | `npm run playwright:test` |

Conventions:

- TypeScript only, no `any`; functional components with hooks.
- Use `@superset-ui/core/components` wrappers and theme tokens; keep custom CSS small.
- Tests use `test()` rather than nested `describe()`, and the render helper in
  `spec/helpers/testing-library.tsx` (`useRedux`, `initialState`, `store`).
- New files carry the Apache license header.
- Format only the files you changed: some upstream files are not formatted yet, and
  reformatting them adds unrelated changes.

## Features

Most platform features are documented with their backend counterpart in the backend
README. Those that live only in the frontend:

### Export to PowerPoint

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

### Container image

`deploy/docker/Dockerfile` builds the app and serves it with unprivileged nginx on
port 8080 (`deploy/docker/nginx.conf`: hashed bundles cached for a year, the manifest
never cached):

```bash
docker build -f deploy/docker/Dockerfile -t <registry>/mdp-frontend:<tag> .
```

The backend repository's `deploy/k8s` manifests run it as `mdp-frontend` behind the
same ingress host; see "Deploy on Kubernetes" in the backend README.

## Environment variables

| Variable | Default | Used by |
|---|---|---|
| `MDP_FE_BUILD_DIR` | `dist/static/assets` | webpack output folder |
| `MDP_BE_DIR` | `../mdp-analytical-platform-be` | translation scripts, release validation |

## Layout

```
src/
  views/        entry, routes, providers, Redux store
  pages/        one folder per page (DashboardList, AgentLog, AdminConsole, Login, …)
  features/     platform features: API client, components and tests per feature
  dashboard/    dashboard view and editor
  explore/      chart builder
  SqlLab/       SQL editor
packages/       shared libraries (superset-ui-core components, chart-controls, superset-core theme)
plugins/        chart plugins (ECharts, tables, maps, deck.gl, …)
spec/           test helpers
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
