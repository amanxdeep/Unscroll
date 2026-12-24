# M4 · Daily limits and playback

#in-review · #later · [Progress index](README.md) · F03, F06–F10, Q05

## Plan before execution

- [x] Test both balances, delayed increases and the scheduled reset using a controlled clock.
- [ ] Coordinate foreground playback across tabs. Exclude paused and buffering time.
- [ ] Test duration checks, expiry notices and the 30-second grace period for both balances.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot branch implements the planned production paths. See [overnight report](../docs/OVERNIGHT-REPORT.md) for commits and observed unit-test evidence. The original handoff predates the Firefox results below.

## Verification

Run A04–A06 including late opening, time-zone changes, unknown duration, rewind and tab switching.

**Results (Dot)** — unit/background-fixture checks passed; integrated browser regression, live YouTube and persistent-profile checks remain blocked in the Dot environment. No release acceptance claimed.

2026-12-24 · A profile with a balance but no overrun counter produced a non-finite playback allowance. The reader now defaults missing counters to zero and the [fixture](../tests/background-fixture.cjs) checks each granted balance. A stopped direct clip could stay on the stop screen after refill. The [content script](../src/content.ts) now returns to a fresh consent check. Firefox verified 90/91-second gates, paused time, unknown duration and private sharing. The [lease tests](../tests/playback-lease.test.cjs) cover duplicate receipts, focus loss and rollover. Abrupt shutdown and suspended playback across a reset still need field checks.

### 2026-12-24 · Playback reliability

- Reproduced duplicate charging in the [lease tests](../tests/playback-lease.test.cjs). A failed session write after three seconds followed by repeated receipts through four seconds left 53 seconds instead of 56. A reset crossing also charged the new day twice. [Playback accounting](../src/playback.ts) stages progress in session storage before the local debit. Only a matching local revision commits that progress. No video, tab or play identifier is written to local storage for recovery.
- A matured increase was lost when the player always kept the smaller balance. The [meter](../src/meter.ts) now reconciles acknowledged totals, subtracts newer playback and ignores older totals. Both an increase and a later decrease passed the [unit test](../tests/meter.test.cjs).
- The first Firefox increase fixture carried over 30 seconds of grace usage from an earlier test. Explicitly seeding a fresh direct balance now resets its overrun. The test checks the near-limit warning before the increase and verifies its removal and the actual balance after resuming.

2026-12-24 · The clean [Firefox suite](../tests/limits.cjs) passed the warning, resume and stored-balance assertions after an increase. The private-window checks, unknown duration cutoff, paused time and fresh consent on refill also passed.
