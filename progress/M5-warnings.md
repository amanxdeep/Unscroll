# M5 · Viewing warnings

#in-review · #later · [Progress index](README.md) · F11–F13, Q07 resolved

## Plan before execution

- [ ] Test qualifying plays, replays and resumptions against the daily count and next warning point.
- [ ] Implement the interruption, immediate exit, delayed continuation and timeout.
- [ ] Check hypothetical examples, rounding and the direct-link exemption.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot branch implements the planned production paths. See [overnight report](../docs/OVERNIGHT-REPORT.md) for commits and observed unit-test evidence. Real Firefox integration remains unverified.

## Verification

Run A07 and A07a, including restart, threshold endpoints and reset.

**Results (Dot)** — unit/background-fixture checks passed; integrated browser regression, live YouTube and persistent-profile checks remain blocked in the Dot environment. No release acceptance claimed.
