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

2026-12-24 · The unsigned 13a3755 XPI contains 25 files and measures 29,350 bytes compressed, 85,337 bytes unpacked. SHA-256 is f0a3acd15b82fc05b2a86185f147b57eb2534071e783f67f5936dabba9e788b9. All workspace and clean-build file hashes matched. Firefox 162.0.2 installed the package temporarily in an isolated profile. Permanent installation returned ERROR_SIGNEDSTATE_REQUIRED. Obtain a signed test build before verifying persistent restart, disable/re-enable and upgrade. No security preferences were changed.

2026-12-24 · The clock precision fix in 82d1a1f supersedes the previous package. The review archive is 29,394 bytes compressed and 85,421 bytes unpacked. SHA-256 is 5078fb8d2db827404a3933908173393c3fe05c97ab98c49f7ad7ae7b3cec87db. It remains unsigned.

2026-12-24 · Unsigned candidate from 404051e, version 0.1.0. The 26 files measure 94,495 bytes unpacked and 31,669 bytes packed. SHA-256 is 7cb0d39723dfd066f2b2098fd0eaeb1db7d84ec66a897c278b7428fad9017f10. The packaged XPI installed temporarily on Windows Firefox 140.0 and 162.0.2. Mozilla addons-linter reported zero errors and one Android warning for data_collection_permissions before Android Firefox 142. This build targets Firefox Desktop. No signing credentials or signed test artifact were available. No submission or publication took place.

2026-12-24 · Unsigned Firefox Desktop candidate db9a8ea, version 0.1.0. The clean archive contains 26 files, 96,201 bytes unpacked and 31,001 bytes packed. SHA-256 is 43320ed07f9660476cc23932a8f548414cf02bbe25349067d34ec0e605b4b331. No signed package or store submission.
