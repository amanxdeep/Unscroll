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

## Codex Integration Handoff

Work in progress. No production changes yet. Review on dedicated branch only; do not merge before fresh Firefox tests.
