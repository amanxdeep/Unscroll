# M1 · Firefox prototype

#done · #archive · [Progress index](README.md) · Q01, Q03, F02, F07–F10, P02

## Plan before execution

- [x] Record Firefox version, autoplay settings and test videos in a clean profile.
- [x] Run [M1 tests 1–3](../M1-test-plan.md) first. Compare direct and internal routes, regular-player Shorts and pre-playback duration.
- [x] Run tests 4–7 for consent, clip isolation, course playback, first-open behavior and private windows.

## Bugs encountered

#done A fresh direct visit reported the same Short as its own referrer. This incorrectly required Intentional Mode. Added a failing regression test, ignored self-referral when there is no opener or in-page navigation, and verified the Watch prompt in another fresh profile.

- #done A stale opener could classify a pasted URL as internal. Limit opener evidence to the initial load. A missing referrer could also hide a genuine internal click. Keep a matching click hint in memory briefly.
- #done Firefox rejected autoplay and left the player unmuted. Pause and mute after rejection. Reapply mute when a gated video changes volume before consent. Reproduced with a failing loopback assertion before the fix.
- #done A seek caused a second playing event. Count qualifying plays independently of buffer or seek events. Measure foreground time without counting pauses.
- #done An async listener claimed unrelated extension messages. Return a promise only for recognized requests.

## Improvements

The test harness runs both Firefox permission states and both autoplay settings. The opt-in public checks use one known Short, a similarly short regular video and an MIT course playlist.

## What was implemented

Implemented a Firefox MV3 test build on m1/firefox-prototype. The content script checks the route, canonical link and Open Graph URL, then pauses recognized clips for consent. The background script checks an available opener and reads experimental session settings. A foreground playback meter now charges the shared session balances and counts qualifying Intentional views. A private-access badge reports missing permission. The Intentional Mode UI remains future work.

## Verification

Tested on Firefox 162.0.2, Windows, in disposable headless profiles. Run `npm ci`, `npm test`, `npm run test:firefox` and optionally `npm run test:live`. The Firefox suite substitutes the loopback host and adds test-only controls for session balances, private windows and tab restoration. Only that temporary manifest requests sessions access. Live checks run the unmodified build signed out.

| Case | Outcome and reproduction |
| --- | --- |
| 1. Entry | Firefox fixtures passed for direct navigation, internal same/new tabs, missing referrers and an existing tab whose opener remained open or closed. Live search for NASA space shorts opened -f_7c2HiMhM in Strict Mode by middle click and normal click. Both required Intentional Mode. Direct navigation represents a pasted URL. Native bookmark UI, OS chat handoffs and live comment links remain unverified. |
| 2. Regular player | Live pass for the public [Short](https://www.youtube.com/shorts/SUoZGi3LMIE) via /shorts, /watch and youtu.be. All prompted before playback. The [65-second control](https://www.youtube.com/watch?v=hD6q5fAvLuQ) stayed ungated through /watch and youtu.be. Matching canonical or Open Graph evidence was available without extension network requests. Redirect destinations varied between runs. |
| 3. Duration | Firefox fixture pass. With 60 seconds left, 90 prompted and 91 was refused before consent. A live canvas stream with non-finite duration and one second left stopped at about 31 seconds of playback despite a three-second pause. The live YouTube sample exposed about 60 seconds while paused. |
| 4. Consent | Firefox fixture pass with autoplay allowed. Watch required on entry, reload, history Back and closed-tab restoration. Zero balance showed the stop screen. Checked the media element and remaining balance. No audio recording. Live direct visits were paused and muted at position zero. |
| 5. Isolation | Firefox fixture pass for wheel, keyboard, synthetic touchmove, end actions, homepage fallback, replay and automatic course advancement without a charge. Live [MIT playlist](https://www.youtube.com/watch?v=nykOeWgQcHM&list=PLUl4u3cNGP63WbdFxL8giv4yhgdMGaZNA) advanced to Y6J8I056Ffw via Next with no gate. Physical swipes and live automatic playlist advancement remain unverified. |
| 6. First open | Firefox fixture pass across search and comments, both player modes and both browser autoplay preferences. Manual Play took one click in all four cases. Autoplay required zero clicks when permitted and one recovery click when denied. Tab return required Play. |
| 7. Private access | Firefox fixture pass with access denied (badge) and granted (real private window). Each balance decreased in both contexts. Direct-link plays left the view count unchanged. Intentional plays counted once after three seconds. Exhaustion applied in the other window. Local storage stayed empty and session aggregates contained no private video records. |

**Q01 recommendation** — Wait for Play on internal first opens. This avoids an unexpected start and gives consistent behavior across settings. Keep direct-link Watch and manual tab resume. This recommendation awaits product approval.

**Q03 finding** — Use explicit route or matching video metadata. Origin classification is best effort. New-tab opener hints expire at tab completion. Trusted same-tab clicks provide a short-lived hint. An unobserved link without a referrer, opener or click signal can still resemble direct navigation. A regular-player Short without matching metadata can escape detection. Do not infer Shorts from duration.

**Scope** — This is a session-only prototype. Test settings simulate Intentional Mode. Persistent daily resets, simultaneous playback arbitration, interruption UI and permanent normal-window history belong to later milestones. The shared count can indirectly reveal private usage. No user profile was modified by the tests.


**Next** — [M2](M2-blocking.md) is planned. Harden dynamic navigation and isolation before building the full modes and daily accounting.

## Original setup handoff

Repository and [review roles](../team/README.md) prepared. Kilo and Goose responded to free-model checks. Codex covers all cases without an available reviewer. Implementation start announced. Begin with the clean Firefox test profile and cases 1–3.

### Review notes before execution

- M1.1 — Compare the same Short opened from a YouTube comment in a new tab and pasted into another new tab. In Strict Mode the former requires Intentional Mode and the latter requires Watch. Do not infer the source solely from the URL.
- M1.3 — Goose proposed a cutoff at video position 55 seconds for a 90-second clip at half speed with 60 seconds left. That answer fails the playback-time check. The expected cutoff is (60 + 30) × 0.5 = 45 seconds into the video. A paused tab adds no playback time. This is a planned assertion, not a Firefox test result.

### Agent availability update

Removed OpenCode and Cline from dispatch after quota and credit errors. Removed the inactive Antigravity project rule after standby. Pool CLI 1.0.16 was detected but free inference was unverified. Jcode was pending installation. No additional model calls were made.
