# M7 · Interface and accessibility

#in-progress · #later · [Progress index](README.md) · Q06, Q08

## Plan before execution

- [ ] Review icon states, theme controls, settings, prompts and history.
- [ ] Check keyboard focus, accessible labels, contrast and fullscreen exit.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot prepared native controls, regression gates and unsigned candidate packaging as applicable; see [overnight report](../docs/OVERNIGHT-REPORT.md) and [verification runbook](../docs/VERIFICATION-RUNBOOK.md).

## Verification

Verify each critical flow with a keyboard and confirm that mode and warnings remain clear without color.

**Results (Dot)** — compilation and local unit/package checks only; actual Firefox UI, performance, persistent installation and publication remain unverified.

2026-12-24 · Firefox rejected WebDriver script execution on privileged settings pages. The [test profile](../tests/profile.cjs) now runs the page checks inside a disposable extension copy. The settings increase and cancellation, history form and fullscreen exit passed. Real toolbar dimensions, keyboard coverage and theme contrast remain open.

2026-12-24 · The settings buttons had accessible names that excluded the visible words “Save limit”. Both names now include the label. The popup has a main landmark and level-one heading. The playback dialog uses CanvasText for keyboard focus. Axe-core 4.14.1 reported no violations in the tested WCAG A/AA and best-practice checks for settings, history, and both popup views in light and dark modes after the fixes. Firefox 162.0.2 opened the real toolbar popup at 342 × 242 CSS pixels. The checklist fit at 342 × 470 at default scale and 342 × 472 at 125% display scaling, with focus on its first checkbox. These disposable copies included test instrumentation. A screen reader walkthrough is still open.

2026-12-24 · UI/UX audit and accessibility refinement pass (`src/theme.css`, `src/icon.svg`, `src/popup.{html,css,ts}`, `src/settings.{html,css,ts}`, `src/history.{html,ts}`, `src/gate.{css,ts}`, `src/player.ts`, `build.cjs`). Added shared light/dark design tokens with `forced-colors: active` support across extension pages and playback gates; centered `icon.svg` to `x=24.0`; established primary/secondary/danger button hierarchy and neutral spent badge; fixed `#unscroll-exit` high-contrast dual focus ring, removed programmatic `<h2>` outline on gate open, fixed `.unscroll-continue` `rem`→`px` sizing on desktop YouTube, and fixed Firefox 162 Escape closing `#unscroll-gate` prior to user activation (`closedby="none"` + `onclose` guard). Fixed screen-reader live-region spam in History clear countdown, added one-time unlock announcements in Settings, preserved open activation checklist on missing YouTube tab, added inline action-specific limit feedback, and fixed stale popup/settings/history sync races. Verified with lint, format:check, 69/69 unit/package tests (`dist` < 88 KB), all 5 Firefox loopback suites, keyboard Tab-order and Escape verification, and independent fresh-context critique. Persistent signed installation and screen-reader audio walkthrough remain open.

2026-12-24 · F16 in the Antigravity stabilization run timed out in the browser-controls fixture. The observer started its 40-second deadline before the other tab opened and shared its result slot with the submitter. A 15-second delay before opening the submitting tab reproduced the same failure with the old fixture. The revised fixture starts the observer deadline at submission and records both outcomes independently. Firefox 162.0.2 passed the same delayed replay, a standalone browser-controls run and all five Firefox fixture suites. The checks still enforce the 30-second confirmation, both tabs updating and preservation of all non-history local data. Lint, formatting, build, 70 unit/package tests, coverage and all five stabilization checks also passed. Signed lifecycle and live YouTube checks for this build remain open.
