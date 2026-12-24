# M7 · Interface and accessibility

#in-progress · #later · [Progress index](README.md) · Q06, Q08

## Plan before execution

- [ ] Review icon states, theme controls, settings, prompts and history.
- [ ] Check keyboard focus, accessible labels, contrast and fullscreen exit.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot prepared native controls, regression gates and unsigned candidate packaging as applicable; see [overnight report](../docs/OVERNIGHT-REPORT.md) and [verification runbook](../docs/VERIFICATION-RUNBOOK.md).

## Verification

Verify each critical flow with a keyboard and confirm that mode and warnings remain clear without color.

**Results (Dot)** — compilation and local unit/package checks only; actual Firefox UI, performance, persistent installation and publication remain unverified.

2026-12-24 · Firefox rejected WebDriver script execution on privileged settings pages. The [test profile](../tests/profile.cjs) now runs the page checks inside a disposable extension copy. The settings increase and cancellation, history form and fullscreen exit passed. Real toolbar dimensions, keyboard coverage and theme contrast remain open.
