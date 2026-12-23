# M1 · Firefox prototype

#planned · #current · [Progress index](README.md) · Q01, Q03, F02, F07–F10, P02

## Plan before execution

- [ ] Record Firefox version, autoplay settings and test videos in a clean profile.
- [ ] Run [M1 tests 1–3](../M1-test-plan.md) first. Compare direct and internal routes, regular-player Shorts and pre-playback duration.
- [ ] Run tests 4–7 for consent, clip isolation, course playback, first-open behavior and private windows.

## Bugs encountered

None recorded.

## Improvements

None recorded.

## What was implemented

No changes recorded.

## Verification

Record pass, fail or inconclusive for each case with reproduction steps. Report detection gaps and a Q01 recommendation.

**Results** — No checks run yet.

## Setup handoff

Repository and [review roles](../team/README.md) prepared. Kilo and Goose responded to free-model checks. Codex covers all cases without an available reviewer. Implementation has not begun. Announce the start before writing extension code. Begin with the clean Firefox test profile and cases 1–3.

### Review notes before execution

- M1.1 — Compare the same Short opened from a YouTube comment in a new tab and pasted into another new tab. In Strict Mode the former requires Intentional Mode and the latter requires Watch. Do not infer the source solely from the URL.
- M1.3 — Goose proposed a cutoff at video position 55 seconds for a 90-second clip at half speed with 60 seconds left. That answer fails the playback-time check. The expected cutoff is (60 + 30) × 0.5 = 45 seconds into the video. A paused tab adds no playback time. This is a planned assertion, not a Firefox test result.

### Agent availability update

Removed OpenCode and Cline from dispatch after quota and credit errors. Removed the inactive Antigravity project rule after standby. Pool CLI 1.0.16 was detected but free inference was unverified. Jcode was pending installation. No additional model calls were made.
