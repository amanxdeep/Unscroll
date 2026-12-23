# Codex verification gates (Firefox Desktop)

These are gates to run, not results. Keep the M3 status in review until actual browser evidence is collected.

1. From the integrated branch in a clean checkout: `npm ci --ignore-scripts`, `npm test`, `npm run test:firefox`. Use the existing Firefox profile fixture, not a normal browser profile. Record the Firefox and geckodriver versions. Run the three Antigravity-owned unit suites once integrated: `node --test tests/mode-transitions.test.cjs tests/inactivity.test.cjs tests/balances.test.cjs`. Rebuild first.
2. A03/F02: on a shared/bookmarked Short assert pause+mute before Watch, no usage, exact direct-route prompt after reload, Back and tab restoration. Try synthetic click (must not consent). Test internal same-tab/new-tab and search-route Play. Test regular course playlist continues normally, no counting or interruption.
3. F03/F07/F09: in two separately focused Firefox windows, one private if allowed, start and switch between Shorts; inspect pause, explicit resume, per-bucket monotonic receipts, normal/private aggregate usage, the 90/91-second duration boundary, unknown-duration cutoff, replay refusal at zero, preserved grace across a direct/Intentional switch, buffering, slow playback, rewinds and scheduled reset. Verify changing a setting during playback and next-day maturity. No regular-video accounting.
4. F04–F06 actual restart/disable/re-enable: use an isolated profile with a persistent **signed test install**, or a supported developer test installation on a dedicated Firefox test profile. A temporary about:debugging install cannot prove persistence. Set non-default usage, pending increase and warning count; enter Intentional; close Firefox fully and reopen the same profile; confirm Strict Mode and preserved local state. Repeat with extension disable/re-enable. Check last YouTube tab closure and real five-minute idle restoration. No ordinary user profile modification or security-policy change.
5. F11–F13: run the complementary browser-controls suite. Verify warning triggered by two qualifying plays, direct-link exemption, keyboard-visible primary exit, 5 s Continue, no auto-resume, 30 s timeout; check fullscreen and warning/expiry conflict. Mocked background tests do not prove overlay timing.
6. F14–F16/P02: seeded normal/direct/replay and private playback, inspect stored records after private window closure; no private ID/title/URL. Check daily/weekly/monthly arithmetic, rollover and actual 30 s deletion wait/phrase/final confirmation. History clear must preserve both balances, pending requests and warning state. 
7. F05/E03/M7: inspect actual toolbar popup at default scale and zoom, light/dark, tab order and visible focus, full-screen controls, missing selectors, normal-video continuation. Theme override/icon/branding remain Q06/Q08 decisions.
8. Live smoke test on public, logged-out YouTube in isolated profile: `npm run test:live`. Record actual routes, playback and failures. Do not treat fixture tests as live evidence.
9. Measure clean package bytes, idle CPU and extension-origin network requests in Firefox; no runtime dependencies or extra permissions. Check installation/upgrade with a properly signed test build. Do not publish until Codex accepts all P0 gates and owner decides license/name/AMO publication.

## Candidate package

On Windows PowerShell, after a clean build:

```powershell
npm ci --ignore-scripts
npm test
npm run test:firefox
Compress-Archive -Path .\dist\* -DestinationPath .\Unscroll-review.zip
```

The candidate archive root must contain manifest.json and all referenced JS/CSS/HTML; no source checkout, tests, dev dependencies, credentials or generated driver directories. An unsigned review XPI can be inspected via Firefox temporary add-on loading; it is not an installable public release.
