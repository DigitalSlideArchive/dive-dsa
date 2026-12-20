# Visual parity harness

Checks that the DIVE-DSA web UI on a branch looks and lines up like a reference branch. It was
ported from DIVE's harness for the Vue 2 / Vuetify 2 → Vue 3 / Vuetify 3 migration, and works
for any UI-affecting change. DSA is web only: desktop fixtures and scenarios are not included.

For each scenario state it records:

- **a screenshot**, compared with `pixelmatch` (→ % of pixels changed + a diff image), and
- **a geometry snapshot**: position, size and ~27 computed styles of every element tagged
  `data-testid` / `data-parity`, plus "auto" elements (buttons, tabs, links, labels, headings)
  keyed by role + visible text, so it's useful before test ids exist.

A comparison says *what* moved and *why*, e.g.
`auto:button:UPLOAD dx -46 dw +23, padding-left 12.4px → 24px`, which is what an agent (or a
human) needs to fix alignment.

No backend is needed: `/api/v1/**` is answered in-browser from fixtures (`fixtures/*.ts`), media
frames are generated, Roboto is served from `@fontsource/roboto`, and every other external request
is blocked.

P0-2 includes enough scenarios to prove the harness on DSA (login, data browser, jobs, annotator
default). P0-7 adds the full DSA scenario set.

## Usage (from `client/`)

```bash
# 1. On the reference branch: record baselines
npm run parity:baseline

# 2. On the branch under test: capture and compare
npm run parity:check

# Subsets
npm run parity:check -- -g annotator             # by test title
npm run parity:check -- --project 1366x768       # one viewport
```

Set `PARITY_CHANNEL=chrome` to use system Chrome instead of Playwright's Chromium.

Output:

| Path | What |
|---|---|
| `parity/report/index.html` | Side-by-side slider per state, element table, console warnings |
| `parity/report/report.json` | Machine-readable results (agents read this) |
| `parity/report/{current,diff}/…png` | Current captures and diff images |
| `parity/report/playwright/<test>/parity-diagnostics.json` | On test failure: unmocked API requests + console errors |
| `parity/baselines/<viewport>/<scenario>/<state>.{png,json}` | Reference captures |

Baselines and reports are git-ignored. Share baselines as a CI artifact or copy the folder
between worktrees. To compare across worktrees, point `PARITY_BASELINE_DIR` at the reference
worktree's `client/parity/baselines` (absolute path).

### Reference baselines for the Vue 3 migration

Baselines are **not committed**: PNGs change on every re-record. Anyone can rebuild identical
baselines from a pinned reference commit.

Record baselines and check on the same machine and browser (`PARITY_CHANNEL`). Don't
symlink `node_modules` into a worktree: Vite refuses to serve files outside the checkout, so
icon fonts silently fail to load and every icon renders as a box.

### Moving baselines between branches

The usual flow uses two worktrees:

```bash
# in the reference worktree
npm run parity:baseline
# in the migration worktree
PARITY_BASELINE_DIR=/path/to/reference-worktree/client/parity/baselines npm run parity:check
```

### Running in several worktrees at once

Each checkout gets its own dev-server port, derived from its path, so parallel runs don't share a
server. Before capturing, the harness checks that the server on its port serves this checkout
(Vite answers 403 for `/@fs/` paths outside its own project). If it doesn't, the run stops with an
error instead of capturing another worktree's code. Set `PARITY_PORT` to pick a port by hand.

Console warnings are compared after stripping absolute paths up to `client/`, the dev-server origin
and Vite's dependency hashes. A warning recorded in one worktree therefore matches the same warning
in another.

## Status rules

| Status | Rule (defaults; override with env) |
|---|---|
| pass | pixel diff ≤ 1% (`PARITY_PASS_PIXEL_PCT`) and every element moved/resized ≤ 2px (`PARITY_PASS_PX`) |
| warn | pixel diff ≤ 4% (`PARITY_WARN_PIXEL_PCT`), elements ≤ 6px (`PARITY_WARN_PX`), a new or missing *auto* element, or a screenshot size change |
| fail | anything larger, a tagged (`data-testid`) element missing or changing visibility, or **new** `[Vue warn]` / `[Vuetify]` console warnings |

A branch vs itself run should give 0.00% / 0px on every state.

## Environment variables

| Var | Purpose |
|---|---|
| `PARITY_MODE` | `baseline` or `check` (set by the npm scripts) |
| `PARITY_CHANNEL` | `chrome` to use system Chrome instead of Playwright's Chromium |
| `PARITY_BASELINE_DIR` | Where baselines live (default `parity/baselines`) |
| `PARITY_INJECT_CSS` | Extra CSS appended to every page |
| `PARITY_PORT` | Port for the harness's Vite server. Default: derived from the checkout path (8100–8899) |
| `PARITY_BASE_URL` | Use an already-running app instead of starting Vite on `PARITY_PORT` |
| `PARITY_WORKERS` | Parallel workers (default: half the CPU cores, between 2 and 8) |
| `PARITY_HAR` / `PARITY_HAR_RECORD=1` | Replay / record API traffic from a real backend |
| `PARITY_PASS_PX`, `PARITY_WARN_PX`, `PARITY_PASS_PIXEL_PCT`, `PARITY_WARN_PIXEL_PCT`, `PARITY_PIXEL_THRESHOLD` | Thresholds |

## Writing a scenario

```ts
import { test } from '../lib/fixture';
import { openAnnotator } from '../fixtures/annotator';

test('annotator', async ({ page, parity }) => {
  await openAnnotator(page, parity);
  await parity.capture('default');
});
```

Helpers (`lib/helpers.ts`):

- `iconButton(scope, 'mdi-cog')`: visible buttons containing that Material Design icon.
- `clickAndPark(locator)`: click, then move the mouse to a corner so hover tooltips don't leak.

- Interact with **selectors that work in both Vuetify 2 and 3**: roles, visible text and
  Material icons. Avoid `.v-*` classes in scenarios.
- Missing fixture? Unanswered requests get a 404 and show up as unmocked API requests.
- **Prefer hiding over masking.** Hide GeoJS layers with CSS, as `openAnnotator` does.

## Scenario inventory (this unit)

| File | Scenarios |
|---|---|
| `web-shell` | login dialog, data browser (+ row selected), jobs (empty) |
| `web-pages` | shared, summary, admin tabs (recents, users, jobs, config, models, branding), metadata search/edit, upload, new folder, export, empty subfolder |
| `annotator` | viewer default, track selected |
| `annotator-menus` | tools, import, download, help, configuration |
| `annotator-sidebar` | type settings, track settings, type editor, type search, confidence advanced, track type combobox |
| `annotator-controls` | timeline events, timeline collapsed, image adjustments, lock-to-track, next frame, context sidebar |
| `annotator-details` | track details (empty, selected), attribute editor (edit, add), merge, group, delete-all-tracks |
| `annotator-context` | group manager, revision history, dataset info, threshold, attribute user review, visual masks, CustomUI, attribute details, add-filter dialog, panel picker |
| `annotator-dialogs` | delete confirmation |
| `annotator-dsa` | Action Editor, Action Shortcuts, UI Settings tabs, slicer task runner, CustomUI |

## Layout

```
parity/
  playwright.config.ts
  lib/
  fixtures/              web.ts, annotator.ts
  scenarios/             *.scenario.ts
```

## Known limits

- GeoJS layers are hidden in annotator captures (WebGL drawing isn't a Vuetify concern).
- The Vite dev server is used, not a production build.
- Prefer `[data-testid=...]` selectors from P0-6. Keep capture names stable.
