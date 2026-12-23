# Modes and daily allowances

**Draft 0.1** · Firefox Desktop · Version 1

[SRS index](README.md)

| Allowance | Default | Selectable daily limits |
| --- | --- | --- |
| Intentional viewing | 1 minute | 1, 2, 3, 4, 5, 10, 15, 20, 25 or 30 minutes |
| Direct-link | 5 minutes | 1, 2, 3, 4 or 5 minutes |

## Managing access

### F03 — Daily budgets

Both balances reset at 4 AM local time, at least 20 elapsed hours apart. If the next local 4 AM arrives too early, reset as soon as 20 hours have elapsed since the previous due time. Store the scheduled due time even if Firefox processes the reset later. Manual clock changes can bypass this safeguard. Charge playback to exactly one allowance. Ending a session preserves unused time. Increasing a limit takes 24 hours, even across a reset. Apply decreases immediately and allow pending increases to be cancelled.

### F04 — Entering Intentional Mode

There is no separate session duration selector. Unless an existing exit rule applies earlier, the session ends when the daily Intentional balance runs out and the final-clip rule completes. The proposed entry flow asks the viewer to acknowledge three statements, wait 15 seconds and type “I CHOOSE TO WATCH SHORTS”. The statements cover intent, time commitment and local activity tracking.

### F05 — Returning to Strict Mode

Keep Return to Strict Mode prominent during Intentional viewing, including fullscreen. One click ends access across tabs immediately. No keyboard shortcut or confirmation is required.

### F06 — Automatic restoration

Restore Strict Mode after five minutes of background inactivity, when the last YouTube tab closes, on browser restart or when the extension is re-enabled. Keep usage, history and pending changes intact.

## Playback and stopping

### F07 — Playback across tabs

Allow one playing Short across tabs. Pause it when the viewer leaves the tab or starts another Short. Returning to a tab requires pressing Play. Direct-link clips start immediately on **Watch**. **Q01 resolved.** In Intentional Mode, Shorts opened from search results or elsewhere inside YouTube stay paused and silent until **Play**. Paused or background time never uses an allowance.

### F08 — End of playback

Freeze the final frame. Offer **Replay** and **Back to Search** for search results. For other Shorts opened from inside YouTube, including comments and descriptions, offer **Replay** and **Back to the previous page**. If the tab has no previous page, **Back** goes to the YouTube homepage. Direct-link clips offer **Replay** only. Ending a direct-link clip leaves the current mode unchanged, even when its allowance runs out. Charge replays to the original allowance. The stop screen takes precedence when that allowance is exhausted.

### F09 — Grace period

For both allowances, check before each start or replay and before the direct-link prompt. At zero, show the stop screen. With time left, allow unknown durations. If the full duration exceeds the remaining balance by more than 30 seconds, show **This Short is too long for today's limit.** Keep the balance unchanged.

Warn once at 10 seconds remaining. If a clip starts below that threshold and will cross zero, warn immediately. At zero, block new starts and replays. Only the current clip may continue until it ends or uses 30 additional seconds of actual foreground playback, whichever comes first. Record that time even during rewinds or slow playback. Show the stop screen at completion or cutoff after expiry.

Pausing, buffering and switching tabs preserve unused grace without resetting it. Returning requires Play. Leaving the clip ends grace. Restore Strict Mode when Intentional grace ends. Existing exit rules still apply, including immediate Return to Strict Mode and the five-minute background timeout.

### F10 — Limit reached

After grace ends, the stop screen takes priority over Replay and the direct-link prompt.

Use the same message for either exhausted allowance. Show “That’s enough for today” and a rotating reminder such as “The feed is endless. Your time isn’t.” Offer Back to YouTube. Hide usage totals, reset countdowns and immediate extensions.
