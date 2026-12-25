# M3 · Strict and Intentional modes

#in-review · #current · [Progress index](README.md) · F01–F06, Q02, Q04

## Plan before execution

- [x] Check Strict startup, deliberate Intentional entry and one-click exit.
- [x] Connect search-only reveal, direct-link confirmation and the correct allowance to each route.
- [x] Test mode restoration across tabs, direct-link expiry and simulated session loss.
- [ ] Verify a full restart and disable/re-enable with a persistent extension installation.

## Bugs encountered

2026-12-24 · The prototype used the presence of an Intentional balance to grant access. Leaving it in place after exit would keep Shorts available. Separated session access from daily usage. The fullscreen exit test now checks both the blocked player and retained usage.

2026-12-24 · The direct Replay test failed because it counted the new global exit as an extra playback action. Updated the exact button list and verified that Replay still returns to the original clip.

## Improvements

Keep Q04 wording provisional. The popup implements the proposed checklist, 15-second wait and exact phrase. Q02 comment visibility remains open. Configurable limits and concurrent playback accounting belong to M4. Ignored warning handling depends on M5.

## What was implemented

The [toolbar popup](../src/popup.html) manages entry. [Mode handling](../src/modes.ts) uses session storage for access, a Firefox alarm for inactivity and local aggregates for both daily allowances. [Background](../src/background.ts) serializes updates. [Player controls](../src/content.ts) refresh search and gate state across tabs and expose one-click exit in fullscreen.

## Verification

Verify A02–A05. Before Watch, a direct link stays paused and silent with no usage recorded.

2026-12-24 · Eight unit tests passed, including both scheduled reset cases. Firefox 162.0.2 headless passed [blocking](../tests/blocking.cjs), [manual playback and routing](../tests/firefox.cjs), [private limits](../tests/limits.cjs) and [mode checks](../tests/modes.cjs) on loopback fixtures.

The popup ran in an extension tab with a real 15-second wait. Tests checked the five-minute schedule, foreground cancellation, accelerated alarm delivery, last-tab closure and clearing session storage while retaining local balances. The temporary installation cannot survive a browser restart. Next, check restart and re-enable with a persistent build, including actual toolbar sizing. Live YouTube was not rerun for M3.

2026-12-24 · Recovered Dot’s 14 commits through f75cf5f on top of 2950629. The [shared Firefox fixture](../tests/background-fixture.cjs) now implements storage removal, window focus and absolute alarms. It submits playback claims and cumulative receipts instead of the obsolete charge message. All 20 additional regressions passed alongside Dot’s 29 in a clean build of cf0c677. Firefox 162.0.2 and geckodriver 0.37.1 passed the popup document, fullscreen exit and simulated session reset. A temporary XPI cannot persist across a restart. Next, use a signed test build in an isolated profile and check restart and disable/re-enable with non-default limits and history.

2026-12-24 · [Route detection](../src/content.ts), [playback](../src/player.ts) and [dialogs](../src/gate.ts) have separate responsibilities. Typed [messages](../src/messages.ts) cover extension requests and tab events. Screen transitions use explicit states so copy changes cannot alter playback. The [Firefox test](../tests/firefox.cjs) now exercises a replacement player with an inactive regular player still in the page.

2026-12-24 · The clean Firefox profile rejected permanent installation of the unsigned [review build](M9-release.md) with ERROR_SIGNEDSTATE_REQUIRED. Keep M3 in review pending persistent checks on a signed build.

2026-12-24 · The [Goose review follow-up](M8-beta.md#2026-12-24--goose-review) covers missed Strict notifications, exhaustion after release and settings changes, and warning failures. Restart and re-enable still need a signed build.

2026-12-24 · The [five-minute test](../tests/idle.cjs) waited 305 seconds away from the fixture and found Strict Mode restored with unchanged local storage. In a separate instrumented temporary installation on Firefox 162.0.2, disabling and enabling through Firefox AddonManager cleared session access. Local state retained 47 direct seconds, three views, the warning threshold and a pending increase. A signed installation is still needed to repeat the lifecycle checks across a full restart and upgrade.

2026-12-24 · Entry moved from the popup to Settings → Advanced → Intentional Mode. Both sections start collapsed. The popup still offers immediate exit. Firefox verified three acknowledgements, a real 15-second wait, exact case, fullscreen exit and Strict Mode restoration. See the [QA results](M8-beta.md#settings-and-shorts-qa). A signed restart and upgrade remain open.

2026-12-24 · Intentional Mode now shows available Shorts automatically on YouTube Home and search, including new queries. The checklist starts with “Check all three boxes first”. Strict Mode still hides Shorts. Inside the player the viewer must press Play, and wheel, swipe and keyboard input cannot advance the feed. A signed restart test remains open.

2026-12-25 · Fresh Firefox 162.0.2 profiles passed the Settings checklist, fullscreen and popup exit, and real five-minute inactivity. Firefox could disable and re-enable the temporary XPI. It rejected permanent installation because the XPI was unsigned. The next step is a signed test build for restart and upgrade checks. [End-to-end results](M8-beta.md#2026-12-25--fresh-firefox-profile-end-to-end-test)
