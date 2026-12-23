# Unscroll overnight completion (Dot)

## Baseline and boundaries

- Branch: `dot/overnight-completion` from M3 commit `2950629`. Main `c0660f6` lacks the implementation; M3 is its descendant.
- Codex owns review/merging. Do not edit Antigravity's mode-transitions, inactivity, or balances test files.
- Prior M3 results are baseline claims, not fresh verification. PRD/SRS remain authoritative; proposed Q02–Q08 decisions remain open unless previously resolved.
- Deadline requested from Amandeep; push requires authenticated remote access. No paid tools.

## Working sequence

1. Reproduce the existing tests; review the accounting/authorization boundary, reset and pause cases.
2. Prioritize single-player coordination and fresh balance checks (F03/F07/F09); no change to regular video behavior.
3. Add configured limits and guarded increases/decreases (F03), then warnings (F11–F13) and history (F14–F16/P02) if independently verifiable.
4. Stabilize; run focused tests and available browser checks. Record limitations rather than marking unverified behavior complete.

## Checkpoint — M4/M5 implementation

- Baseline: `npm ci --ignore-scripts --cache /tmp/unscroll-npm-cache` succeeded; eight original unit tests passed.
- `afdd63d`: separate limit settings, pending increases after 24 h, cancellation, immediate decreases without refunding usage. Focused unit tests pass.
- `a05243d`: opaque per-profile playback lease, foreground-tab/window check, cumulative idempotent receipts, pause acknowledgement before transfer, explicit resume, fail-closed transfer. Checkpoint at most once per second only during playback; a crash before a receipt can still lose a partial interval. Exact reset-boundary settlement remains to be verified.
- `269a14b`: native settings page, pending limits and private-access notice.
- M5 implemented randomized Intentional warning threshold, explicit 5 s Continue and background 30 s timeout. Projection is hypothetical; annual calculation uses unrounded seconds. Q05 interactions between warning and expiry remain provisional; stop screen takes precedence at cutoff.
- Latest full unit suite: 19 tests passed, including fake-storage/background tests. This is not Firefox evidence.
- Real `npm run test:firefox` failed before the driver/session: Node `os.networkInterfaces()` returned `uv_interface_addresses ... Unknown system error 1`. Requested isolated loopback regression execution; it returned the same environment failure. Do not claim browser passes. Persistent restart, disable/re-enable, actual toolbar popup, live YouTube and real multiple-window coordination still need Codex verification.
- No Antigravity-owned tests created or modified. No runtime dependencies or new permissions.

## Codex Integration Handoff

Work in progress. Review the lease/accounting dependency first, then the warning/session changes and settings. Do not merge before fresh Firefox tests.
