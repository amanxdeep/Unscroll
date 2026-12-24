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
