# M1 · Firefox prototype

#in-progress · #current · [Progress index](README.md) · Q01, Q03, F02, F07–F10, P02

## Plan before execution

- [x] Record Firefox version, autoplay settings and test videos in a clean profile.
- [ ] Run [M1 tests 1–3](../M1-test-plan.md) first. Compare direct and internal routes, regular-player Shorts and pre-playback duration.
- [ ] Run tests 4–7 for consent, clip isolation, course playback, first-open behavior and private windows.

## Bugs encountered

#done A fresh direct visit reported the same Short as its own referrer. This incorrectly required Intentional Mode. Added a failing regression test, ignored self-referral when there is no opener or in-page navigation, and verified the Watch prompt in another fresh profile.

## Improvements

None recorded.

## What was implemented

Implemented a Firefox MV3 test build on m1/firefox-prototype. The content script checks the route, canonical link and Open Graph URL, then pauses recognized clips for consent. The background script checks an available opener and reads experimental session settings. These settings are fixed test inputs. Usage accounting and the Intentional Mode UI are not implemented.

## Verification

Record pass, fail or inconclusive for each case with reproduction steps. Report detection gaps and a Q01 recommendation.

**Environment** — Firefox 162.0.2 on Windows in fresh headless profiles. Autoplay allowed for loopback tests. Public smoke checks used blocked and allowed autoplay. The extension itself makes no external requests.

| M1 case | Result and evidence |
| --- | --- |
| 1. Entry | Partial. A direct visit and reload got Watch. The same fixture URL linked in the current tab and a new tab required Intentional Mode. Test real comment links, missing referrers, bookmarks and stale tab openers next. |
| 2. Detection | Partial. Open SUoZGi3LMIE via /shorts/, /watch?v= and youtu.be. All exposed matching Shorts canonical and Open Graph URLs. The short link redirected to /watch. Regular control nmBbcNTUkOg played without a gate. One pair cannot establish reliability. |
| 3. Duration | Partial. The public clip reported 59.781 seconds while paused. With 60 seconds of fixture balance, 90 seconds offered Watch and 91 was refused. Unknown duration passed the policy test. Runtime overrun enforcement is pending. |
| 4. Consent | Partial. The autoplay-enabled silent WAV fixture recorded zero playing events and was muted until Watch, then played. Reload re-prompted. The live Short was paused at position zero. Audible output and restored tabs remain unverified. |
| 5. Isolation | Partial. The fixture blocked wheel and ArrowDown and offered Replay only at the end. Verify touch, real feed controls, in-page transitions and course playlist advancement. |
| 6. Q01 | Pending. Compare both first-open behaviors under both autoplay preferences. |
| 7. Private browsing | Pending. No private-window limits or history claims. |

Run npm test and npm run test:firefox. The latter changes the host and initial balance only in a temporary extension copy. For the public checks, install the unmodified dist build in a disposable profile and inspect the player and page metadata before consenting.

**Next** — Expand entry tests with missing referrers and a same-length regular control, then exercise the remaining M1 cases. Keep Q01 and Q03 open.

## Setup handoff

Repository and [review roles](../team/README.md) prepared. Kilo and Goose responded to free-model checks. Codex covers all cases without an available reviewer. Implementation start announced. Begin with the clean Firefox test profile and cases 1–3.

### Review notes before execution

- M1.1 — Compare the same Short opened from a YouTube comment in a new tab and pasted into another new tab. In Strict Mode the former requires Intentional Mode and the latter requires Watch. Do not infer the source solely from the URL.
- M1.3 — Goose proposed a cutoff at video position 55 seconds for a 90-second clip at half speed with 60 seconds left. That answer fails the playback-time check. The expected cutoff is (60 + 30) × 0.5 = 45 seconds into the video. A paused tab adds no playback time. This is a planned assertion, not a Firefox test result.

### Agent availability update

Removed OpenCode and Cline from dispatch after quota and credit errors. Removed the inactive Antigravity project rule after standby. Pool CLI 1.0.16 was detected but free inference was unverified. Jcode was pending installation. No additional model calls were made.
