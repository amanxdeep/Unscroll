# Unscroll — Product Requirements Document

> The feed is endless. Your time isn't.

| Field | Value |
| --- | --- |
| Document | PRD v0.1 · Draft for review |
| First release | Free, open-source extension for Firefox Desktop |
| Product stage | Requirements definition, before the technical prototype |
| Audience | Product owner, designers, developers, testers and coding agents |
| Supporting specification | [Software Requirements Specification (SRS)](Unscroll-SRS/README.md) |

## 1. Product goal

A learner opens YouTube for a course, follows a suggested Short and loses the study session to the feed. Deleting YouTube also removes access to the course. Unscroll keeps the course available and removes the path from one Short to the next.

**One deliberate selection opens one Short.** Neither mode permits continuous Shorts browsing. A person can still watch a useful shared clip or deliberately find a demonstration through search.

### Who this serves

- **Learners** want lectures, tutorials, playlists and subscriptions without Shorts competing for attention.
- **People receiving links** want to open a specific clip without entering a feed.
- **People changing viewing habits** want a deliberate entry process, an immediate exit and a private record of their Shorts use.

### What success looks like

A user can complete all three journeys below. Opening another tab, switching to a private window with access enabled or clearing history does not grant extra time. Verify this with local tests and voluntary feedback. Unscroll collects no product analytics. Reduced distraction is the intended outcome, not a measured claim.

### How to read the requirements

The rules below describe version 1. Items marked **Proposed** or **Open** need review before they become acceptance criteria. The F, P and E identifiers match the SRS. Keep those identifiers stable when refining features. If a prototype disproves an assumption, record the finding and reconcile both documents before changing the product rule.

## 2. Primary journeys

1. **Study without Shorts.** Install Unscroll and open YouTube. Strict Mode is already active. Search for a course, open a lesson and continue through its playlist. No Shorts shelves, links to the feed or extra prompts interrupt the lesson.
2. **Watch a shared clip.** Open a Short directly, from a shared link, bookmark or pasted URL. Confirm **Watch this one Short?** and watch it under the direct-link allowance. The final frame stays visible with Replay as the only suggested action. A viewer who started in Strict Mode stays there. A viewer who started in Intentional Mode stays there too.
3. **Find a specific Short.** Deliberately enter Intentional Mode. Search, select **Show Shorts** and choose a result. Watch it, then replay it or return to the search results. **Return to Strict Mode** ends the session in one click across all tabs.

## 3. Discovery and playback

### Entry rules · F01–F02

| Entry point | Strict Mode, the default | Intentional Mode |
| --- | --- | --- |
| Home, sidebar, subscriptions, recommendations and channel pages | Hide Shorts surfaces and feed controls | Keep them hidden |
| Search results | Hide Shorts and the reveal control | Hide by default. Reveal only for the current query after **Show Shorts** |
| Direct visit: shared link, bookmark or pasted URL | Confirm, then use direct-link time | Confirm, then use direct-link time |
| Navigation inside YouTube, including comments, descriptions and Open in new tab | Require Intentional Mode | Charge Intentional time |

A new query resets the reveal control. Opening a link never silently enables Intentional Mode. Unscroll does not try to tell shared links from pasted URLs, only direct visits from navigation inside YouTube. Never borrow time from the other allowance when one is exhausted.

### Direct-link confirmation · F02

> **Watch this one Short?**
>
> [Go Back] [Watch]

- The prompt is mandatory and cannot be configured. It has no countdown, typing or remaining time.
- Until **Watch** is selected, the Short stays paused and silent, and no time or view is recorded.
- **Watch** starts playback immediately. Scrolling to another Short stays blocked.
- Reload, Back and restored tabs show the prompt again.
- With no direct-link time left, show the stop screen instead.
- **Go Back** returns to the previous page, or to the YouTube homepage if there is none.
- Copying a recommended Short's URL and pasting it is an accepted loophole, limited by the daily allowance.

### The single video player · F07–F08

- Disable next and previous Short controls, feed scrolling, swipes, keyboard shortcuts for feed navigation, autoplay into another clip, automatic replay and related Shorts. Preserve accessible player controls, ordinary page scrolling and regular video playback.
- Only one Short may play across all tabs. Pause it on tab departure or when another Short begins. On return, wait for the viewer to press **Play**. Direct-link clips start immediately on **Watch**. First-open playback for search results and other internal YouTube links remains open under Q01.
- Freeze the final frame. Offer **Replay** and **Back to Search** for search results. For other Shorts opened from inside YouTube, including comments and descriptions, offer **Replay** and **Back to the previous page**. If the tab has no previous page, **Back** goes to the YouTube homepage. Direct-link clips offer **Replay** only. Ending a direct-link clip leaves the current mode unchanged, even when its allowance runs out. Charge replays to the original allowance. The stop screen takes precedence when that allowance is exhausted.
- Never track, block or interrupt regular videos because of a Shorts limit. Do not collect overall YouTube usage.

## 4. Modes and time limits

### Independent daily allowances · F03

| Allowance | Default | Available daily settings in minutes |
| --- | --- | --- |
| Intentional | 1 minute | 1, 2, 3, 4, 5, 10, 15, 20, 25, 30 |
| Direct-link | 5 minutes | 1, 2, 3, 4, 5 |

Both balances reset at 4 AM local time, at least 20 elapsed hours apart. If the next local 4 AM arrives too early, reset as soon as 20 hours have elapsed since the previous due time. Store the scheduled due time even if Firefox processes the reset later. Manual clock changes can bypass this safeguard. Within the same browser profile, each balance is shared by all protected tabs and windows. Count actual foreground playback from the first second, including replays. Paused, background and buffering time consume no allowance. A session ending never replenishes time.

- Increases take effect **24 hours after the request**, even if a daily reset happens sooner. Keep the old limit in force while waiting. Allow cancellation and show pending changes in settings.
- Apply decreases immediately. Retain time already used. If the new limit is below usage, no further clip may start.
- Time limits govern access. Video counts are for history and warnings. There is no separate daily video quota.

**Example.** With a 10-minute Intentional limit, six minutes of search playback and two minutes of shared clips leave four Intentional minutes and three direct-link minutes at the default direct-link limit. These balances belong in the accounting logic, not on the player.

### Entering and leaving Intentional Mode · F04–F06

Every entry requires deliberate confirmation. Make the return action prominent in the player, including fullscreen. It takes one click, with no confirmation or dedicated keyboard shortcut. Keep the control accessible without opening the extension popup.

There is no separate session duration selector. Unless an existing exit rule applies earlier, the session ends when the daily Intentional balance runs out and the final-clip rule completes. **Proposed entry flow.** Check three statements acknowledging intent, time commitment and local tracking as applicable. Wait 15 seconds and type `I CHOOSE TO WATCH SHORTS`. Confirm entry.

| Event | Required outcome |
| --- | --- |
| Select **Return to Strict Mode** | End Intentional access immediately across tabs |
| Close the last YouTube tab | Restore Strict Mode immediately |
| Leave YouTube in the background for five minutes | Restore Strict Mode |
| Restart the browser or re-enable the extension | Start in Strict Mode and preserve usage, settings, history and pending changes |
| Ignore a viewing warning for 30 seconds | Restore Strict Mode |
| Reach the Intentional limit | Apply the final-clip rule below, then restore Strict Mode |

### Expiry and the final clip · F09–F10

For both allowances, check before each start or replay and before the direct-link prompt. At zero, show the stop screen. With time left, allow unknown durations. If the full duration exceeds the remaining balance by more than 30 seconds, show **This Short is too long for today's limit.** Keep the balance unchanged.

Warn once at 10 seconds remaining. If a clip starts below that threshold and will cross zero, warn immediately. At zero, block new starts and replays. Only the current clip may continue until it ends or uses 30 additional seconds of actual foreground playback, whichever comes first. Record that time even during rewinds or slow playback. Show the stop screen at completion or cutoff after expiry.

Pausing, buffering and switching tabs preserve unused grace without resetting it. Returning requires Play. Leaving the clip ends grace. Restore Strict Mode when Intentional grace ends. Existing exit rules still apply, including immediate Return to Strict Mode and the five-minute background timeout.

When someone tries to use an exhausted allowance, show the same stop screen for both sources. Offer **Back to YouTube**. Do not display minutes, counts, a reset countdown or an immediate extension option.

> **That's enough for today.**
>
> You've given Shorts a lot of your time today. The feed is endless. Your time isn't.

Rotate the reminder. Keep detailed usage in Activity History.

## 5. Viewing warnings · F11–F13

Only Intentional viewing receives randomized interruptions. At the one-minute default, viewers may rarely reach the warning threshold. A direct-link clip is exempt, even when Intentional Mode is active. The one-time expiry notice is separate.

**Q07 resolved.** Both values below are shared across normal and private windows and survive session changes and browser restarts.

- **Daily Intentional view count.** Start at zero. Add one after three seconds of actual playback per Intentional play, replay or reopening. Pausing, switching tabs and choosing Continue watching resume the same play. Direct-link plays and replays never count toward warnings.
- **Next warning point.** Start at a random integer from 2 to 5. When reached, show the warning and immediately set the next point to the current count plus a fresh random integer from 2 to 5. Preserve the count for projections. At daily reset, zero the count and draw a new first point.

1. At each warning point, pause playback, block feed navigation and show a semi-transparent overlay.
2. Make **Return to Strict Mode** the large, immediately available action. Keep **Continue watching** as a smaller text link, disabled for five seconds. Never resume automatically.
3. After 30 seconds with no response, restore Strict Mode. Keep the ordinary player free of elapsed time, remaining time, progress bars for the allowance and running view counts.

### Hypothetical cost message

Use varied wording and highlight the hypothetical cost in red. Do not learn viewing patterns or present a random scenario as a prediction. Distinguish the actual count from the unrestricted example.

- Multiply the daily Intentional view count by a random integer from 80 through 100, then add a random integer from 1 through 99.
- Assume 30 seconds per hypothetical Short. Multiply the unrounded daily seconds by 365 for the annual figure. Display hours and minutes, including days for long totals. Drop partial minutes only when formatting.
- Example with three views, a multiplier of 100 and an addition of 47 gives 347 hypothetical Shorts.

> You started with one. You're on your third view today. What if you watched 347 Shorts a day without a limit?
>
> At 30 seconds each, that's about **2 hours 53 minutes a day** or **43 days 23 hours 27 minutes a year**.

The message illustrates potential cost. Its effectiveness remains untested.

## 6. History and privacy · F14–F16, P01–P03

| Data | Behavior |
| --- | --- |
| Shorts watch time | Record every second of actual playback, even below the view threshold. Include replay time. |
| Unique Shorts | Count each Short once per day after three seconds in a single play. Three full plays of one 30-second Short add one unique Short and 90 seconds. Include normal-window Intentional and direct-link plays. Label weekly and monthly counts **Sum of daily unique Shorts**. A Short watched on two days counts twice. |
| Normal-window history | Store locally until deliberately cleared. Each history day starts at the scheduled allowance reset, including any delay under the 20-hour rule. Use that boundary for daily unique Shorts and watch-time summaries. Provide daily, weekly and monthly summaries. Keep the two allowance balances independent. |
| Private windows | Enforce the same limits. Share allowance usage until reset. Private Intentional views affect both shared warning values until daily reset. A later normal-window projection may indirectly reveal private viewing. Exclude private activity from history and never save private video identifiers, titles or URLs. |
| Regular videos | No watch time, counts or combined YouTube totals. |

**Clearing history** must require a fixed, multi-step confirmation. Users cannot reduce the friction in settings. Clearing history preserves used time for both allowances, limit settings, pending limit changes, the daily Intentional view count used for warnings and the next warning point. **Proposed** steps are a 30-second wait, typing `DELETE MY HISTORY` and a final confirmation.

**Private browsing setup.** Explain how to grant Firefox private-window access and show when it is missing. Unscroll cannot enable that permission itself or enforce limits where it cannot run. The shared allowance can indirectly reveal that time was consumed, even though private history is excluded.

**Data boundaries.** No accounts, ads, telemetry, crash uploads, cloud storage, backup, browser sync or external analytics. Use the current profile only. Deleting the profile or uninstalling the extension can erase data. Accept voluntary bug reports on GitHub. Request only required YouTube and browser access. Add permissions for other platforms only when those features exist and the user opts in.

## 7. Interface and brand

- **Name and tagline.** Unscroll. “The feed is endless. Your time isn't.”
- **Icon.** A downward scroll arrow curves upward into a bold, slightly rounded U. Preserve the shape across states.
- **Visual states.** Green for Strict Mode, amber for Intentional Mode and red for exhausted access or warning emphasis. Keep history neutral. Pair colors with text so state never depends on color alone.
- **Themes.** Support light and dark presentation. **Proposed** default follows the browser theme with a manual override.
- **Accessibility.** Maintain readable contrast against moving video, visible keyboard focus, accessible button names and keyboard operation. A disabled Continue action must communicate its state. Never trap users in an overlay.
- **Surfaces.** The popup exposes mode controls. Settings cover allowances, pending changes, theme and history controls. Keep detailed activity in its own view. The player provides immediate exit and contextual warnings.

## 8. Engineering constraints · E01–E04

Favor fast startup, a small download and a small maintenance burden. Preserve room for future platforms by separating browser integration, YouTube detection, allowance rules, storage and presentation. Build only what the first release needs.

| Area | Direction |
| --- | --- |
| Foundation | Strict TypeScript, native HTML and CSS, Manifest V3 WebExtensions, browser local storage. Proposed bundler is esbuild. |
| Detection | Hide known elements with CSS. Handle dynamic navigation and playback with events. Use narrowly scoped MutationObservers only when needed. Centralize selectors and fallbacks in `selectors.ts`. No continuous polling. |
| Consistency | Keep one authoritative record of mode, active playback and balances per profile. Reconcile after restart, sleep and reset. Avoid double charging during tab changes. |
| Failure behavior | Warn if detection is incomplete. Continue protecting identifiable restricted Shorts routes. Keep courses, playlists and ordinary navigation usable. |
| Delivery | Keep test and build tools outside the distributed package. No backend. No requests to remote configuration services. |
| Proposed performance targets | Package under 100 KB, zero runtime dependencies, zero extension-initiated external requests and near-zero idle CPU usage. Measure on Firefox Desktop before claiming results. |

## 9. Acceptance and release checks

Use test-driven development for time, accounting and mode rules. Run type checks, unit tests, browser integration tests and build verification in GitHub Actions. Include Firefox Desktop checks against real playback and navigation before release. The cases below are expected outcomes, not completed tests.

| Case | Exercise | Pass condition |
| --- | --- | --- |
| A01 · F01–F02 | Start in Strict Mode and open a course playlist | Lessons advance normally. No Shorts surfaces or regular-video tracking appear. |
| A02 · F01–F02 | Reveal Shorts in a search, change the query and try wheel, swipe and keyboard navigation in a clip | The reveal resets. No action advances to a different clip. |
| A03 · F02–F03 | Open shared, bookmarked and pasted links, then open a Short in a new tab from inside YouTube | Direct visits stay silent until Watch, then immediately start playback using direct-link time. Internal navigation requires Intentional Mode. |
| A04 · F03–F06 | Enter Intentional Mode without a duration selector. Request an increase at 3 AM, cross 4 AM and restart | Balances reset, Strict Mode returns and the increase remains pending until 3 AM the next day on a normal 24-hour day. |
| A04a · Late opening | Firefox first opens at 11 PM after a normal 4 AM reset was due. | Record 4 AM as due. The next reset remains at 4 AM the following morning. |
| A04b · Time zone | Move six hours east after a reset. The next local 4 AM occurs after 18 elapsed hours. | Keep usage at 4 AM. Reset both balances at 6 AM local time, exactly 20 hours after the prior due time. |
| A05 · F05–F08 | Start a second Short in another tab, switch back, then leave YouTube in the background | One Short plays at a time. Return requires Play. Five minutes away restores Strict Mode. With time left, verify Replay plus Back to Search for search results, Replay plus Back to the previous page for comments and descriptions, and Replay alone for direct links. Open a Short from a comment or description in the same tab and in a new tab with no previous page. Verify Back returns to the source in the first case and the YouTube homepage in the second. Verify Back to Search returns to results. Direct-link completion preserves the starting mode. In M1, compare immediate playback with waiting for Play on first open from search results and internal YouTube links. Record both outcomes without selecting a default. |
| A06 · F08–F10 | Test both allowances | With 60 seconds left, allow 90 seconds and refuse 91 before any prompt. Cover unknown duration, late starts, slow playback and rewind. Switch tabs 12 seconds into grace. Manual resume permits at most 18 more seconds. Verify one warning, recorded overrun, no replay or next clip, a stop screen without statistics and an untouched second balance. Intentional expiry restores Strict Mode after grace. Direct-link expiry during Intentional Mode leaves that mode active. |
| A07 · F11–F13 | Exercise both interval endpoints and both response paths | Continue waits five seconds. Exit is immediate. Inaction restores Strict Mode at 30 seconds. Direct-link clips receive no random overlay. |
| A07a · Q07 | Set the first point to 2. Play and replay one Short for three seconds each. Draw 5, continue, switch tabs and restart. | Count stays 2 and next point stays 7. A qualifying private Intentional play raises the count to 3 without changing history. A direct-link replay leaves it at 3. Daily reset restores zero and a new point from 2 to 5. |
| A08 · F14–F16 | Test normal-window history across a delayed reset within one week, then clear it with a pending limit change | Two separate two-second plays add four seconds and no view. A single three-second play qualifies. Replays add time only to history for that day. A repeat after midnight but before a delayed reset still counts once. A qualifying play after reset brings the weekly sum to two. Clear history and verify summaries disappear while used time, settings, pending changes, daily warning count and next warning point stay unchanged. |
| A09 · P01–P03 | Play in an authorized private window, then inspect normal history and storage | Shared time falls. No permanent private viewing entry, title or URL remains. |
| A10 · E01–E04 | Break known selectors and inspect network, CPU and package size | Warn about incomplete protection. Preserve regular playback and route controls. Record measurements against targets. |

## 10. Prototype and release plan

Use **spec-driven development, iterative prototypes and test-driven implementation**. Select one requirement, define a failing check, implement the smallest working change, verify it and review the result before expanding scope.

| Stage | Deliverable |
| --- | --- |
| M0 · Current | Review this PRD and the linked specifications. Track unresolved decisions separately. |
| M1 · Firefox prototype | Validate Shorts detection and direct routes, isolate one clip, preserve course playback and test direct-visit detection, Shorts opened in the regular player, duration detection before playback and private-window enforcement. Document what Firefox can reliably distinguish. |
| M2–M4 · Core | Harden blocking, add the two modes, then implement daily accounting, tab coordination and expiry. |
| M5–M7 · Experience | Add interventions, private handling and history, then refine themes and accessibility. |
| M8–M9 · Release | Run beta and regression checks. Select an open-source license before distribution. Publish through Firefox Add-ons and GitHub releases. |

**Later scope.** Chrome Desktop follows Firefox, then Brave, Edge and Opera after compatibility testing. Firefox Android, voluntary Commitment Mode, additional platforms such as Instagram or Facebook, advanced analytics and storage migration remain future possibilities. Version 1 does not include these features.

## 11. Decisions still open

Resolve one question at a time. Prototype findings should guide decisions that depend on browser behavior.

| ID | Decision |
| --- | --- |
| Q01 | **Open for M1 Firefox testing.** Should Shorts opened from search results or elsewhere inside YouTube start immediately or wait for Play? Direct-link clips start on Watch. Returning to a tab requires Play. |
| Q02 | **Open.** Are comments visible, hidden or revealed on demand? **End screen resolved under F08.** For a Short opened from inside YouTube, offer Replay and Back to the previous page. If the tab has no previous page, **Back** goes to the YouTube homepage. Search results retain Replay and Back to Search. |
| Q03 | Which Firefox signals reliably separate direct visits from navigation inside YouTube? Can Shorts opened as `/watch` or `youtu.be` links be identified without extra network requests or blocking regular videos? Never classify by length alone. |
| Q04 | Confirm the entry checklist, wait, typed phrase and history deletion steps. |
| Q05 | Does an active session end at 4 AM? What happens if an inactivity warning coincides with expiry? |
| Q06 | Which icon appears when just one allowance is exhausted? |
| Q08 | Confirm theme controls, performance measurement thresholds, name availability and the open-source license before publication. |

## Requirement index

| SRS identifiers | PRD coverage |
| --- | --- |
| F01, F02 | Single-clip navigation and link classification in section 3 |
| F03, F04, F05, F06 | Allowances, confirmation, immediate exit and restoration in section 4 |
| F07, F08, F09, F10 | Playback, final frame, expiry and stop screen in sections 3 and 4 |
| F11, F12, F13 | Warning intervals, controls and hypothetical examples in section 5 |
| F14, F15, F16 | View counting, retention and deletion in section 6 |
| P01, P02, P03 | Local storage, private windows and permissions in section 6 |
| E01, E02, E03, E04 | Technology, detection, recovery and performance in section 8 |

## Supporting files

- [SRS index and entry rules](Unscroll-SRS/README.md)
- [Modes and playback](Unscroll-SRS/modes-and-playback.md)
- [Warnings and activity history](Unscroll-SRS/warnings-and-history.md)
- [Privacy and engineering](Unscroll-SRS/privacy-and-engineering.md)
- [Acceptance checks and unresolved decisions](Unscroll-SRS/acceptance-and-decisions.md)
