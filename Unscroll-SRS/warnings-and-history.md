# Viewing warnings and activity history

**Draft 0.1** · Firefox Desktop · Version 1

[SRS index](README.md)

## Interruptions during Intentional Mode

### F11 — Warning trigger

**Q07 resolved.** Both values below are shared across normal and private windows and survive session changes and browser restarts.

- **Daily Intentional view count.** Start at zero. Add one after three seconds of actual playback per Intentional play, replay or reopening. Pausing, switching tabs and choosing Continue watching resume the same play. Direct-link plays and replays never count toward warnings.
- **Next warning point.** Start at a random integer from 2 to 5. When reached, show the warning and immediately set the next point to the current count plus a fresh random integer from 2 to 5. Preserve the count for projections. At daily reset, zero the count and draw a new first point.

At each warning point, pause playback and show a semi-transparent overlay. Block navigation while open. Keep elapsed time and balances off the player.

### F12 — Warning actions

Make Return to Strict Mode the primary button. Enable the smaller Continue watching link only after five seconds. Resume only on explicit selection. After 30 seconds without a response, return to Strict Mode.

### F13 — Illustrative projections

Rotate the wording without profiling the viewer. Highlight the hypothetical cost in red. Multiply the daily Intentional view count by a random integer from 80 to 100 and add a random integer from 1 to 99. Base the example on 30 seconds per Short and 365 days. Calculate from seconds before formatting hours and minutes.

## Example warning

“You started with one. You’re on your third view today. What if you watched 347 Shorts a day without a limit? At 30 seconds each, that’s about 2 hours 53 minutes a day or 43 days 23 hours 27 minutes a year.”

The example drops partial minutes. Make clear that the figures describe unrestricted viewing. They do not predict the viewer’s behavior or represent actual usage.

## Activity history

### F14 — Counting views

Count watch time from the first second. Count a Short as watched after three seconds of playback in a single play, once per unique Short per day. Three complete plays of one 30-second Short add one unique view and 90 seconds of watch time.

### F15 — History retention

Each history day starts at the scheduled allowance reset, including any delay under the 20-hour rule. Use that boundary for daily unique Shorts and watch-time summaries. Keep regular-window Shorts history locally until cleared. Show daily, weekly and monthly summaries of watch time and unique daily views. Keep the two allowances separate. Exclude regular videos and private activity from history. Include normal-window Intentional and direct-link plays. Label weekly and monthly counts **Sum of daily unique Shorts**. A Short watched on two days counts twice.

### F16 — Clearing history

Require a fixed, deliberate clearing process. The proposed flow uses a 30-second wait, typing “DELETE MY HISTORY” and final confirmation. Clearing history preserves used time for both allowances, limit settings, pending limit changes, the daily Intentional view count used for warnings and the next warning point. No setting removes the confirmation steps.
