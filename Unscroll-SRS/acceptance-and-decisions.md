# Acceptance checks and open decisions

**Draft 0.1** · Firefox Desktop · Version 1

[SRS index](README.md)

Run automated unit and browser integration tests through GitHub Actions. The following release checks describe expected results. No test results are claimed.

| Check | Expected result |
| --- | --- |
| Discovery   F01–02 | A course plays normally. Search reveals Shorts only on request in Intentional Mode. A second query hides them again. |
| A03 · F02–03 | Test shared, bookmarked and pasted links. Verify silence and zero accounting before Watch, immediate playback after it, repeat prompts on reload, Back and restore, homepage fallback and the exhausted stop screen. Opening a new tab from YouTube requires Intentional Mode. |
| Limits   F03–06 | Enter without a session duration selector. Use the default minute. Direct-link time remains intact. A requested increase stays pending across 4 AM until 24 hours pass. Restart restores Strict Mode. |
| A04a · Late opening | Firefox first opens at 11 PM after a normal 4 AM reset was due. Record 4 AM as due. The next reset remains at 4 AM the following morning. |
| A04b · Time zone | Move six hours east after a reset. The next local 4 AM occurs after 18 elapsed hours. Keep usage at 4 AM. Reset both balances at 6 AM local time, exactly 20 hours after the prior due time. |
| Playback F07–08 | Only one tab plays. Returning requires Play. With time left, verify Replay plus Back to Search for search results, Replay plus Back to the previous page for comments and descriptions, and Replay alone for direct links. Open a Short from a comment or description in the same tab and in a new tab with no previous page. Verify Back returns to the source in the first case and the YouTube homepage in the second. Verify Back to Search returns to results. Direct-link completion preserves the starting mode. In M1, compare immediate playback with waiting for Play on first open from search results and internal YouTube links. Record both outcomes without selecting a default. |
| A06 · F08–10 | Test both allowances. With 60 seconds left, allow 90 seconds and refuse 91 before any prompt. Cover unknown duration, late starts, slow playback and rewind. Switch tabs 12 seconds into grace. Manual resume permits at most 18 more seconds. Verify one warning, recorded overrun, no replay or next clip, a stop screen without statistics and an untouched second balance. Intentional expiry restores Strict Mode after grace. Direct-link expiry during Intentional Mode leaves that mode active. |
| Warnings   F11–13 | Test both interval endpoints. Continue stays disabled for five seconds. Ignoring the overlay for 30 seconds restores Strict Mode. Direct visits receive no random overlay. |
| A07a · Q07 | Set the first point to 2. Play and replay one Short for three seconds each. Draw 5, continue, switch tabs and restart. Count stays 2 and next point stays 7. A qualifying private Intentional play raises the count to 3 without changing history. A direct-link replay leaves it at 3. Daily reset restores zero and a new point from 2 to 5. |
| History   F14–16 | Test normal-window history across a delayed reset within one week with a pending limit change. Two separate two-second plays add four seconds and no view. A single three-second play qualifies. Replays add time only to history for that day. A repeat after midnight but before a delayed reset still counts once. A qualifying play after reset brings the weekly sum to two. Clear history and verify summaries disappear while used time, settings, pending changes, daily warning count and next warning point stay unchanged. |
| Privacy   P01–03 | With private access granted, private playback reduces the shared balance. No private viewing enters permanent summaries. |
| Recovery   E01–04 | Simulate missing selectors. Verify the warning, direct route protection and normal playback. Inspect package size, idle CPU and network activity. |

## Decisions still needed


- Q01. **Open for M1 Firefox testing.** Should Shorts opened from search results or elsewhere inside YouTube start immediately or wait for Play? Direct-link clips start on Watch. Returning to a tab requires Play.
- Q02. **Open.** Are comments visible, hidden or revealed on demand? **End screen resolved under F08.** For a Short opened from inside YouTube, offer Replay and Back to the previous page. If the tab has no previous page, **Back** goes to the YouTube homepage. Search results retain Replay and Back to Search.

- Q03. Which Firefox signals separate direct visits from internal navigation? Prototype detection of Shorts via `/watch` and `youtu.be` without extra requests or false positives. Until validated, regular-player detection remains a known gap. Never classify by duration alone.

- Q04. Confirm the entry checklist, wait, typed phrase and history deletion steps.
- Q05. Confirm the 4 AM session rule and how simultaneous inactivity and expiry warnings interact.
- Q06. Which icon appears when just one allowance is exhausted?
- Q08. Confirm theme controls, performance measurement thresholds, name availability and the open-source license before publication.

## Release path

Start the Firefox prototype by testing direct visits, Shorts in the regular player and duration detection before playback.

Publish through Firefox Add-ons and GitHub releases. Choose an open-source license before distribution. Chrome follows Firefox Desktop, then other Chromium browsers. Commitment Mode and mobile support are outside version 1.
