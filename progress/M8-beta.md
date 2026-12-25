# M8 · Beta and regression testing

#in-progress · #later · [Progress index](README.md) · E01–E04, Q08

## Plan before execution

- [ ] Run all PRD acceptance checks and repeat M1 cases on the release candidate.
- [ ] Measure package size, idle CPU and network requests. Simulate missing selectors.
- [ ] Record beta findings, reproduce defects and retest fixes.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot prepared native controls, regression gates and unsigned candidate packaging as applicable; see [overnight report](../docs/OVERNIGHT-REPORT.md) and [verification runbook](../docs/VERIFICATION-RUNBOOK.md).

## Verification

Link the test report and measurements. List unresolved defects and their release impact.

**Results (Dot)** — compilation and local unit/package checks only; actual Firefox UI, performance, persistent installation and publication remain unverified.

## Integration review

2026-12-24 · The recovered branch ends at f75cf5f. The bundle requires 2950629, which includes all previous main commits. The [shared test fixture](../tests/background-fixture.cjs) and Firefox controls were reconciled in cf0c677. The final code at d98457e passed 50 unit and package tests with Node 24.14.0. The full headless Firefox 162.0.2 run reported 24 passing checks across five scripts. After the Replay change, the affected [blocking suite](../tests/blocking.cjs) passed again with a 5.5-second response delay.

- Replay could return to Watch when a slow page outlasted the five-second hint. The tab and clip must still match. A new navigation must start within five seconds, and the one-use hint expires after 30 seconds. The [regression](../tests/mode-transitions.test.cjs) rejects late starts, reuse, missing timing and expired responses.
- The unsigned package passed live checks for native Shorts gating, /watch, youtu.be, regular videos, discovery surfaces and advancing a course playlist. A missing fixture player produced the protection warning. Firefox focused Return to Strict Mode on interruption.
- Open issue — clicking Watch immediately on the live native route sometimes returned to the consent prompt with a same-Short referrer and paused player. A separate packaged test waited for document completion and at least 5.5 seconds of page age. Watch and Replay then passed after a simulated feed transition. Reproduce the early click with navigation tracing before beta. Keep fresh consent on reload.
- Persistent restart and re-enable, actual toolbar layout, idle CPU, network measurement, clean permanent installation and upgrades remain unverified. No release acceptance.

### 2026-12-24 · Reliability review

A headless trace of the immediate Watch failure showed two consecutive documents for the same native Short. The second contained a ready video under `#shorts-player` and a second, unready video under `#movie_player`. The [selector order](../src/selectors.ts) now favors the active Short on native routes. The [player](../src/player.ts) waits briefly for the native redirect, resolves the video again on click and rechecks it after claiming playback. A reload still needs fresh consent. Longer redirects can still require a second click. The live test now fails if Watch never starts.

The clean Windows archive of 8fc0e59 failed formatting because Git supplied CRLF to the LF formatter. The [attributes](../.gitattributes) in 13a3755 fixed checkout consistency. A fresh install with lifecycle scripts disabled passed lint, formatting and 54 tests. Native V8 coverage was 94.87% of lines, 86.36% of branches and 84.26% of functions across ten compiled scripts loaded by the unit tests. These figures exclude browser-only scripts.

[CI](../.github/workflows/verify.yml) runs these checks and the loopback Firefox suite on main pushes, pull requests and manual dispatch. TypeScript handles unused declarations inside functions because Biome cannot see the cross-file symbols in classic WebExtension scripts. The stylesheet exception allows necessary overrides of host page styles.

The packaged smoke check used a disposable headless Firefox profile on an idle loopback page. WebDriver BiDi observed the loopback request and zero external HTTP(S) requests during temporary installation and idle observation. The Firefox process tree used 9.33 CPU seconds over 18.63 seconds before installation and 4.55 over 16.03 seconds after installation. Startup activity and concurrent tests make this comparison inconclusive for extension-only CPU overhead. A longer isolated profile is still needed for E04.

Clean verification of 13a3755 passed 26 Firefox fixture checks and 13 live checks on Firefox 162.0.2. There were no failed or inconclusive live results. Watch, Replay after simulated feed advancement, native and alternate routes, regular videos, search, discovery and two course playlist items passed. The earlier live Watch failure did not recur on either run after the player selection and redirect changes. These results cover the tested routes. Persistent installation and real toolbar sizing remain release checks.

### 2026-12-24 · Replay clock precision

The [first Linux workflow](https://github.com/amanxdeep/Unscroll/actions/runs/51520458394) timed out after pressing Replay. A local rerun with [fixture diagnostics](../tests/blocking.cjs) reproduced the same symptom. The original clip was ready, but Firefox reported the navigation start 1 ms before the background timestamp, so the gate requested fresh consent. A new [clock test](../tests/mode-transitions.test.cjs) failed before the fix. Commit 82d1a1f allows 2 ms of negative clock skew. The same tab, same clip, navigation type, five-second start window, 30-second response deadline and single-use checks still apply. The new test rejects 3 ms of negative skew. All 55 unit tests and both ordinary and slow-response Firefox Replay cases passed locally.

The [Linux workflow for 82d1a1f](https://github.com/amanxdeep/Unscroll/actions/runs/51521171171) passed dependency installation, lint, formatting, unit coverage and all five Firefox scripts before integration. The local live run passed all 13 checks with no inconclusive results. Final unit coverage was 94.88% of loaded lines, 86.36% of branches and 84.26% of functions.

### 2026-12-24 · Goose review

Nine regressions failed on f9088ec. The [lease tests](../tests/playback-lease.test.cjs) cover fresh and resumed plays, delayed receipts at reset, stale tabs, Strict Mode, exhaustion, late grace checkpoints, warning failure, storage retries and partial balances. The [Firefox tests](../tests/firefox.cjs) exercise replacement during play, a reused media element, late metadata, dialog focus and scrolling, and return to search in a new tab.

The clean Windows build passed lint, formatting and 67 unit tests. Node covered 95.34% of lines, 86.04% of branches and 82.88% of functions in loaded scripts only. All five Firefox scripts passed on Windows. The live check passed 13 cases, including both course lessons, with no inconclusive results. An inconclusive live check now returns a failing exit code. The unsigned build is 94,427 bytes unpacked.

Linux Firefox reported OnMediaSinkAudioError on the replacement element. The [workflow](https://github.com/amanxdeep/Unscroll/actions/runs/51529220220) passed with a virtual audio output and the same playback assertions.

A delayed checkpoint stops further play when received. A stalled browser can still overshoot, and persistent storage failure during unload can lose the last receipt. The icon is provisional. Signed lifecycle testing, minimum Firefox compatibility, screen reader and toolbar checks, performance measurements and final product decisions remain open.

### 2026-12-24 · Desktop candidate 404051e

The clean build passed 67 unit tests, lint and formatting. [Linux CI](https://github.com/amanxdeep/Unscroll/actions/runs/51573031973) passed all five Firefox scripts. On Windows, Firefox 140.0 could not read the driver-uploaded content scripts. Passing the disposable fixture directory directly to geckodriver fixed the load failure. All five scripts passed on 140.0, including a separate rerun for keyboard tab order and focus. Firefox 162.0.2 encountered an ad on the regular watch control in the first live run. The full rerun passed all 13 checks.

In one 45-second idle sample per condition on Firefox 162.0.2, browser process counters showed about 23 ms without Unscroll and 91 ms with it in the shared extensions process (0.05% and 0.20% of one core). The regular watch fixture hid its Shorts shelf only with Unscroll enabled. The HTTP observer counted zero requests attributed to the extension during the probe. Whole-browser CPU was noisy, so these figures do not isolate content-script cost or establish performance at high tab counts. See the [toolbar](M7-accessibility.md), [lifecycle](M3-modes.md) and [package](M9-release.md) results before distribution.

### Settings and Shorts QA

2026-12-24 · Reviewed the Goose patch against 029a963. The preview alone reproduced lost watch protection after a metadata change, oversized balances, exposed mobile and bare-host cards, cross-tab cancellation and a discarded unsaved draft. The integrated tests cover all eight findings.

- UQ-01 retains positive proof for the same watch ID and releases the guard after navigation to a regular lesson.
- UQ-02 rejects excess stored seconds before applying a matured increase.
- UQ-03/04/08 cover alternate hosts, late and replacement filter bars and entire Shorts shelves. Mixed shelves preserve regular links. Intentional reveal remains search-only.
- UQ-05/06 invalidate removed history in other tabs and scope confirmation waits to the requesting tab. The two-tab Firefox check includes the older-days control.
- UQ-07 preserves unsaved selections during unrelated saves and external changes.

The clean build passed lint, formatting and 69 tests. Coverage of scripts loaded by Node was 96.25% of lines, 86.84% of branches and 84.40% of functions. The live run passed all 13 cases. Scrolling search results left zero visible Shorts headings and four regular links. Firefox reported a Replay navigation 3 ms before the receipt timestamp. The guard now accepts up to 5 ms of skew and rejects 6 ms. Tab, video, navigation type and expiry checks remain in force.

The [Linux workflow](https://github.com/amanxdeep/Unscroll/actions/runs/51586833240) logged 31 Firefox passes, including Settings activation and immediate popup exit. Windows Firefox 162.0.2 passed the full five-minute idle check. The limits fixture initially timed out waiting for a private window and passed separately with the original timeout. The Windows blocking and mode suites passed on the clean build. Firefox 140.0 and 162.0.2 both installed the packaged XPI temporarily. Signed lifecycle checks, a screen reader walkthrough and long-session performance remain open.

### Intentional Mode discovery

The previous build timed out waiting for an automatically visible search result. Windows Firefox 162.0.2 passed the revised blocking and Settings tests, including the checklist heading, 15-second wait, exact phrase, Strict exit and touch guard. In a disposable build with a Settings test script, a logged-out live YouTube session showed 30 Short links on search and 20 on Home after viewing a clip. Pressing Play advanced the video, Down Arrow kept the same clip, and Strict Mode blocked it again. The clean build passed all 69 unit tests. The unsigned 585de70 XPI loaded in a separate Firefox profile and hid all 10 initial search links in Strict Mode.

The first Linux run sampled a direct balance before the final pause receipt settled. The test now waits for the pause event and queued writes before reading the balance. The unchanged assertion passed on Windows and in the [31-check Firefox workflow](https://github.com/amanxdeep/Unscroll/actions/runs/51592867409).

### 2026-12-25 · Fresh Firefox profile end-to-end test

Tested the current working tree based on `f602b3c` in fresh disposable Windows profiles on Firefox 162.0.2 with geckodriver 0.37.1. The build, lint, formatting, 70 unit and package tests, five Firefox fixture scripts, five stabilization checks and real five-minute inactivity test passed. The fixtures covered both autoplay settings, mode entry and exit, consent, single-clip playback, limits, warnings, private-window accounting, and history deletion. The first limits run stopped an unknown-duration fixture at 29.909 seconds and failed the 30-second minimum assertion. A fresh-profile rerun passed the unchanged assertion and all remaining limits checks.

The unmodified build on logged-out YouTube passed Watch and Replay, the native Shorts route, `/watch` and `youtu.be` classification, Strict discovery on Home, subscriptions and channel pages, and navigation between two course lessons. The stock live smoke test returned three inconclusive results. Follow-up profiles verified playback of the regular control via both URLs with autoplay enabled and verified the original search query with all 10 Shorts links hidden and six regular results visible.

A disposable copy automated the normal Settings checklist and 15-second wait on live YouTube. Intentional Mode revealed 27 Shorts links in search and enabled discovery on Home. An internal Short stayed paused and muted until Play. Down Arrow kept the same clip, and one-click exit stopped playback and hid Shorts discovery again.

The 33,189-byte XPI installed temporarily, opened the actual Firefox toolbar popup at 304 × 117 CSS pixels in both built-in themes, and could be disabled and re-enabled. Permanent installation returned `ERROR_SIGNEDSTATE_REQUIRED`. Next, use a signed test build to check restart and upgrade. Minimum-version compatibility, screen reader behavior and CPU and request measurements were outside this run.
