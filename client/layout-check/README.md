# Layout check

Opens the client's main screens, dialogs and menus in a headless browser and measures them for
layout problems: content spilling out of its container, dialog buttons out of view, field labels
crossing their box, overlapping controls, and errors raised while rendering.

It needs no baseline screenshots and no Girder server. API calls are answered from `fixtures/`.

## Running

From `client/`:

```sh
npx playwright install chromium   # once
npm run layout:check              # fails on any issue
npm run layout:report             # lists every issue without failing
npm run layout:check -- -g attribute-editor --project 1366x768
```

| Variable | Effect |
| --- | --- |
| `LAYOUT_INJECT_CSS` | Adds CSS to every page, to try a fix before editing source |
| `LAYOUT_SCREENSHOTS=all` | Saves a screenshot of every state, not only failing ones |
| `LAYOUT_CHANNEL=chrome` | Uses the installed Chrome instead of Playwright's Chromium |
| `LAYOUT_BASE_URL` | Reuses a running Vite dev server |
| `LAYOUT_PORT`, `LAYOUT_WORKERS` | Dev server port and parallelism |

CI runs `npm run layout:check` and uploads the report when it fails.

## Fixing an issue

1. Open `layout-check/report/summary.md`. Each issue names the element, the Vue component that
   rendered it, a suggested fix, and a screenshot with the element outlined.
2. Try a CSS change without editing source:
   `LAYOUT_INJECT_CSS='.my-box { padding-top: 16px }' npm run layout:check -- -g <scenario>`
3. Apply the fix in the component and rerun that scenario, then the full check.
4. If the layout is intentional, add an entry with a reason to `known-issues.ts`.

## Adding coverage

When a layout bug slips through, add a scenario that opens that screen in `scenarios/` and call
`layout.check('<state>')`. Add a rule to `lib/audit.ts` and `lib/rules.ts` when the problem is a new
kind, and extend `scenarios/audit.scenario.ts` to show it is caught.

## Static CSS check

`dive-common/vuetify/cssCheck.spec.ts` runs with `npm test`. It flags component styles that redefine
a Vuetify utility class or target a Vuetify 2 class name.
