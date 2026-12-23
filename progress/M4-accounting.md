# M4 · Daily limits and playback

#in-review · #later · [Progress index](README.md) · F03, F06–F10, Q05

## Plan before execution

- [ ] Test both balances, delayed increases and the scheduled reset using a controlled clock.
- [ ] Coordinate foreground playback across tabs. Exclude paused and buffering time.
- [ ] Test duration checks, expiry notices and the 30-second grace period for both balances.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot branch implements the planned production paths. See [overnight report](../docs/OVERNIGHT-REPORT.md) for commits and observed unit-test evidence. Real Firefox integration remains unverified.

## Verification

Run A04–A06 including late opening, time-zone changes, unknown duration, rewind and tab switching.

**Results (Dot)** — unit/background-fixture checks passed; integrated browser regression, live YouTube and persistent-profile checks remain blocked in the Dot environment. No release acceptance claimed.
