# Unscroll M1 Firefox test plan

**Firefox Desktop · Prototype checks completed** · [Results and limitations](progress/M1-firefox-prototype.md#verification)

Use a clean test profile. Record the Firefox version and autoplay setting. Choose a known Short, a regular video of similar length and a course playlist. Reuse the same videos across routes.

| Test | Procedure and expected evidence |
| --- | --- |
| 1. Entry route · Q03 | Open the same Short from a message, bookmark and pasted URL, then from YouTube search, comments and descriptions in the same tab and via Open in new tab. Repeat in both modes. Direct visits require Watch and use direct-link time. Internal visits require Intentional Mode. Record ambiguous routes and which allowance was charged. |
| 2. Regular player · Q03 | Compare the known Short and regular video using both /watch?v= and youtu.be links. Follow redirects. Record the earliest reliable signal and any extra requests. Flag missed Shorts and incorrectly blocked regular videos. Duration alone cannot establish identity. |
| 3. Duration · F09–F10 | With 60 seconds remaining, try 90- and 91-second Shorts. Check duration before playback and before the direct-link prompt. Allow 90, refuse 91. With missing metadata, verify the 30-second overrun cap still holds. |
| 4. Direct-link consent · F02 | With browser autoplay allowed, open, reload, return with Back and restore a direct-link tab. Before Watch, verify no playback, sound, time charge or view. Watch starts the clip in one click. At zero balance, expect the stop screen instead. |
| 5. Single clip and course · F07–F08 | Try scrolling, swiping, keyboard navigation and player controls. Let the clip end. Verify no next Short or automatic replay. Check Back to Search, internal Back including homepage fallback, and direct-link Replay only. Confirm the course can advance normally and consumes no allowance. |
| 6. First open · Q01 | In Intentional Mode, compare autoplay and explicit Play for search results and other internal links. Repeat with browser autoplay allowed and blocked. Record unexpected starts, failed starts and clicks to playback. Recommend a default for review. Direct links always require Watch and tab return requires Play. |
| 7. Private windows · P02 | With private access off, verify the missing-permission notice. Grant access and consume each allowance across normal and private windows. Verify shared limits, warning counts for Intentional plays only, and enforcement at exhaustion. Close private windows and check that no private history, identifiers, titles or URLs persist. |

For each case, record expected and observed behavior, pass/fail or inconclusive, and reproduction steps. Report unresolved detection gaps and Q01 findings before choosing an implementation.
