# M6 · Private windows and history

#in-review · #later · [Progress index](README.md) · F14–F16, P01–P03

## Plan before execution

- [x] Check private-access permission and shared limits without storing private viewing details.
- [x] Test single-play qualification and daily unique counts across the allowance reset.
- [x] Verify deliberate deletion preserves used time, limits, pending changes and both warning values.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot branch implements the planned production paths. See [overnight report](../docs/OVERNIGHT-REPORT.md) for commits and observed unit-test evidence. The original handoff predates the Firefox results below.

## Verification

Run A08–A09. Inspect local storage after closing private windows and clearing history.

**Results (Dot)** — unit/background-fixture checks passed; integrated browser regression, live YouTube and persistent-profile checks remain blocked in the Dot environment. No release acceptance claimed.

2026-12-24 · Firefox passed the [private-window checks](../tests/limits.cjs) and [history deletion](../tests/browser-controls.cjs). Cancellation, a real 30-second wait, the phrase and final confirmation were exercised against normal-window history. The post-deletion comparison preserved all non-history local data. The unit suite also covered pending increases, warning state and daily deduplication.
