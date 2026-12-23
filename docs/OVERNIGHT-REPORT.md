# Unscroll overnight completion — Dot

## Scope and baseline

- Dedicated branch: `dot/overnight-completion`; base `295062976592c21a07c675d78065a94e59557a1e` (`origin/m3/modes`). Main `c0660f6` predates M3 implementation. Public clone succeeded after owner made repository accessible. No work was merged into, pushed to, or performed on main/M3.
- Codex owns review and integration. Antigravity's three exclusively assigned files (`tests/mode-transitions.test.cjs`, `tests/inactivity.test.cjs`, `tests/balances.test.cjs`) were neither created nor modified.
- PRD/SRS and stable F/P/E IDs preserved. Q01/Q07 accepted; other unresolved product choices not treated as confirmed. No paid model or service, no runtime dependencies, no added WebExtension permissions, telemetry or new external requests.
- No precise overnight deadline was provided. Stopped adding large features and stabilized the branch rather than assuming a deadline.

## Implementation checkpoints

| Commit | Scope |
| --- | --- |
| 93fd8a7 | Initial recovery/handoff report. |
| afdd63d | F03 configurable limits; increases mature after 24 hours, cancellations, decreases preserve consumed time and separate allowances. |
| a05243d | F07/F09 one active foreground lease; cumulative receipts, pause acknowledgement before transfer, explicit resume, deny uncertain transfers, common exhausted screen. |
| 269a14b | M7 native settings page; allowed limit options, pending dates, cancellation, private access notice. |
| 00a486e | F11–F13 Intentional qualification threshold, persisted daily counters, 5-second Continue and 30-second alarm; hypothetical projection and trusted consent clicks. |
| 395fd67 | Intermediate verification checkpoint. |
| 4b2c78c | F14–F16/P02 normal-only history and shared private time; daily unique IDs, separated time, history-only deletion challenge. |
| 9333787 | Reset-boundary accounting split, fresh gates, accounting alarms, stop/back labels and pause recovery. |
| 1a485a1 | Native dark/contrast/accessibility improvements. |
| 854a457 | Preserve only eligible original-clip grace across tabs, prevent borrowing after another play exhausts a balance, final foreground receipt check. |
| 8222a6a | Complementary browser-controls, synthetic-consent check, package test and CI workflow. |
| c293cff | Scoped history records by scheduled day; playback receipts no longer load or rewrite all history. |

## Fresh verification

- Built with the repository's pinned TypeScript 5.9 via `npm ci --ignore-scripts --cache /tmp/unscroll-npm-cache` and `npm test`. Initial **8 original unit tests passed**. Final **29 tests passed, 0 failed** (2026-12-24 local project time), including background/storage mocks, independent limit math, grace, warning, privacy, rollover and package structure checks.
- All existing and new CJS test scripts pass `node --check`. `git diff --check origin/m3/modes` passed. Diff ownership check confirms none of the three Antigravity files were changed.
- Candidate XPI: **26,340 bytes** ZIP, **77,887 bytes** uncompressed, 21 runtime files. Archive integrity passed; no dev/test files, remote script tags, runtime dependencies, new permissions or expanded host patterns. This is unsigned and is not a verified installable production release.
- Real `npm run test:firefox` attempted twice (including a request for isolated loopback execution). Both failed before a test browser session at Node `os.networkInterfaces()`: `uv_interface_addresses returned Unknown system error 1`. No Firefox integration pass claimed. New browser-controls suite is syntactically checked, not run; CI workflow not run.
- Baseline M3 eight unit/four Firefox passes are prior reported evidence only. Actual persistent restart, extension disable/re-enable, actual toolbar layout, live YouTube for M3, newer cross-window playback, warning interactions, and clean profile installation need fresh tests. No idle CPU or network measurement obtained.
- GitHub clone is public but write authentication is unavailable: `git push --dry-run origin HEAD:refs/heads/dot/overnight-completion` failed with “could not read Username … terminal prompts disabled”. No push or publishing performed. Supply a Git bundle based on M3 for Codex to fetch.

## Product decisions and limitations

- F14/F15 unique view count deduplicates across allowances; display one combined unique total and separate intentional/direct time. Weekly calendar starts Monday and monthly grouping uses local time. Confirm this presentation with Codex. Scheduled day boundary retained.
- Q04 proposed clearing friction (30 s, exact phrase, final confirmation) implemented provisionally alongside baseline provisional entry friction. Q02 comments visibility remains unchanged/open; Q03 alternate regular-player detection remains a known coverage gap.
- F09 precedence: stop screen wins when grace is exhausted; a pending viewing warning blocks additional Intentional starts, not the independent direct allowance. Confirm Q05 simultaneous warning/expiry/reset details. Same play resumes its own grace; a play suspended before expiry cannot borrow grace after another clip depletes the bucket.
- Focus, pause, and cumulative receipts rely on browser event delivery. The one-second active-playback checkpoint bounds ordinary deferred accounting, but abrupt process kill/storage failure may lose the unacknowledged tail; long system suspension or delayed/non-contiguous receipt around midnight can make a wall-clock split approximate. Do not claim adversarial-proof quotas or exact crash-tail accounting. Browser events and storage behavior must be tested on real Firefox. Manual clock change, uninstall/disable, and ungranted private permission remain specified limitations.
- History uses a key per scheduled day (normal-window ID only, never private IDs/titles/URLs). Retention until deliberate deletion means future storage pressure is possible; verify quota/error handling with long-lived profiles. Background charge failure pauses playback rather than granting unlimited viewing.
- Q06/Q08 icon state, manual theme overrides, name availability, license and publication remain open. System light/dark styling and text labels are implemented but actual toolbar dimensions and contrast require inspection. No signed XPI, AMO submission, GitHub release or external publication. Avoid changing rules just to reach a milestone.

## Codex Integration Handoff

**Recommended integration order:** fetch the review branch; inspect against M3 base, rather than merging main blindly. Review F03 allowance model first; then foreground lease, cumulative receipts and reset/grace corrections as a dependency group (a05243d, 9333787, 854a457). Next review warning behavior (00a486e), normal-only history and bounded per-day storage (4b2c78c, c293cff), settings/style (269a14b, 1a485a1), then complementary tests/CI (8222a6a) and final documentation. Commits depend on preceding commits; do not cherry-pick later deltas in isolation without checking dependencies.

**Special review:** `src/playback.ts`, `src/content.ts` and `src/background.ts` IPC ordering and browser focus semantics; `src/modes.ts` scheduled reset/alarms; `src/warning-session.ts` timeout and strict-mode transitions; `src/history-data.ts` privacy and day grouping. Reconcile with any new Antigravity regression expectations without changing their exclusive files.

**Potential conflicts:** Both agents may have edited background/modes/content or shared harness `tests/profile.cjs`; Dot adjusted old `tests/firefox.cjs` label expectation, `tests/limits.cjs` normal-only history assertion and deterministic warning fixture, and `tests/blocking.cjs` synthetic gate click. Antigravity's named files remain untouched. Codex should preserve all tests and inspect their expected local/session schema, not delete assertions to obtain green results. `package-lock.json` remains unchanged because no dependencies were added. M3 remains current; M4–M6 in review, M7–M9 incomplete.

**Assumptions requiring approval:** Q04 confirmation wording, Q05 warning/grace precedence and reset-boundary pause/recheck, Monday-start weekly presentation and combined unique count with separated time, Q06/Q08 icons/themes/license/release. See limitations above.

**Outstanding bugs/verification blockers:** No fresh real Firefox run; recovery from persistent restart and disable/re-enable, live routes, real toolbar/fullscreen warning, cross-window races, abrupt interruption and storage failures remain release-critical. Current prototype regular-player /watch and youtu.be evidence fallback is not proven universally. No write credentials on Dot. Address any failed real test before acceptance or packaging as a release.

**Tests Codex must rerun:** follow `docs/VERIFICATION-RUNBOOK.md`. Start with `npm test` (reconciled Antigravity suites included) and `npm run test:firefox` on an isolated Firefox-capable machine; then persistent-profile checks, live YouTube, popup and performance. The candidate must not ship on mock-only evidence.

**Exact next development step:** fetch the bundle into a remote-tracking reference without forcing any existing branch:
```powershell
git bundle verify .\Unscroll-dot-overnight.bundle
git fetch .\Unscroll-dot-overnight.bundle refs/heads/dot/overnight-completion:refs/remotes/dot/overnight-completion
git log --oneline origin/m3/modes..dot/overnight-completion
git diff --stat origin/m3/modes...dot/overnight-completion
```
The bundle requires the published M3 base commit. Inspect and reconcile with Antigravity; run the Firefox acceptance suite on Codex's actual desktop or CI. Only Codex decides merging and pushes using its authorized Git identity. No further large feature until P0 browser verification is resolved.
