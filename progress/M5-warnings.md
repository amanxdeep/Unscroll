# M5 · Viewing warnings

#in-review · #later · [Progress index](README.md) · F11–F13, Q07 resolved

## Plan before execution

- [x] Test qualifying plays, replays and resumptions against the daily count and next warning point.
- [x] Implement the interruption, immediate exit, delayed continuation and timeout.
- [x] Check hypothetical examples, rounding and the direct-link exemption.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot branch implements the planned production paths. See [overnight report](../docs/OVERNIGHT-REPORT.md) for commits and observed unit-test evidence. The original handoff predates the Firefox results below.

## Verification

Run A07 and A07a, including restart, threshold endpoints and reset.

**Results (Dot)** — unit/background-fixture checks passed; integrated browser regression, live YouTube and persistent-profile checks remain blocked in the Dot environment. No release acceptance claimed.

2026-12-24 · Firefox passed the [warning test](../tests/browser-controls.cjs) with a real pause, disabled Continue, explicit continuation and automatic Strict Mode after 30 seconds. The projection now varies its wording. Threshold, replay and rounding checks passed in the unit suite. Persistent restart and simultaneous expiry remain open.
