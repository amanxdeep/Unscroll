# M6 · Private windows and history

#in-review · #later · [Progress index](README.md) · F14–F16, P01–P03

## Plan before execution

- [ ] Check private-access permission and shared limits without storing private viewing details.
- [ ] Test single-play qualification and daily unique counts across the allowance reset.
- [ ] Verify deliberate deletion preserves used time, limits, pending changes and both warning values.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot branch implements the planned production paths. See [overnight report](../docs/OVERNIGHT-REPORT.md) for commits and observed unit-test evidence. Real Firefox integration remains unverified.

## Verification

Run A08–A09. Inspect local storage after closing private windows and clearing history.

**Results (Dot)** — unit/background-fixture checks passed; integrated browser regression, live YouTube and persistent-profile checks remain blocked in the Dot environment. No release acceptance claimed.
