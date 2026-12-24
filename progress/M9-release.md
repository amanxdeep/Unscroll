# M9 · Firefox release

#in-progress · #later · [Progress index](README.md) · Q08 and PRD release scope

## Plan before execution

- [ ] Confirm name availability, license, permission explanations and release notes.
- [ ] Check the packaged build in a clean profile and verify install and upgrade behavior.
- [ ] Prepare Firefox Add-ons and GitHub release materials. Publish when authorized.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

Dot prepared native controls, regression gates and unsigned candidate packaging as applicable; see [overnight report](../docs/OVERNIGHT-REPORT.md) and [verification runbook](../docs/VERIFICATION-RUNBOOK.md).

## Verification

Record the released version, public links and installation verification.

**Results (Dot)** — compilation and local unit/package checks only; actual Firefox UI, performance, persistent installation and publication remain unverified.

2026-12-24 · The supplied bundle and XPI matched the accompanying SHA-256 list. All 21 files in the original unsigned package matched a rebuild of f75cf5f after normalizing line endings. A clean build of cf0c677 produced a 26,506-byte unsigned review XPI. No signing, store submission or release publication.

2026-12-24 · The final unsigned d98457e review build was 26,747 bytes. SHA-256 was b042653ad76f03d8abce8e9c7f1c1ce08c23c9a4683257d43451f97830d97084. Firefox loaded it temporarily. See [integration review](M8-beta.md#integration-review) for live results and remaining checks.
