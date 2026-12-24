# Unscroll Software Requirements Specification

**Draft 0.1** · Firefox Desktop · Version 1

Unscroll helps people use YouTube for courses, lectures and everyday viewing without drifting into an endless Shorts feed. The free, open-source extension starts in Strict Mode and lets viewers open one Short at a time.

## Release scope

Version 1 targets Firefox Desktop. Regular videos, playlists, subscriptions and course playback must keep working. Unscroll measures Shorts activity only. It never measures total YouTube time or time spent watching regular videos.

## How people reach a Short

| Entry point | Strict Mode | Intentional Mode |
| --- | --- | --- |
| Sidebar, subscriptions, recommendations beside videos and channel pages | Hide Shorts and their navigation controls. | Keep them hidden. |
| YouTube Home and search | Hide Shorts. | Show available Shorts automatically, including after changing the search query. |
| Shared link, bookmark or pasted URL | Confirm and charge direct-link time. | Confirm and charge direct-link time. |
| Inside YouTube, including comments, descriptions and Open in new tab | Block playback. Require Intentional Mode. | Use the Intentional allowance. |

## The central rule

### F01 — Single Short navigation

Never offer the next or previous Short. Disable feed scrolling, swipes, navigation shortcuts, automatic replay and suggested Shorts in both modes. Keep normal playback controls accessible.

### F02 — Link classification

A direct visit never enables Intentional Mode. A copied recommendation pasted into the address bar intentionally qualifies for the separate direct-link allowance. Never borrow from the other balance.

Show **Watch this one Short?** with **Go Back** and **Watch**. This mandatory prompt has no settings, typing, countdown or time display. Keep playback paused and silent without counting time or views until Watch starts playback immediately. Go Back returns to the prior page or YouTube home if none exists.

Repeat confirmation on reload, Back and tab restoration. If the allowance is exhausted, show the stop screen instead. Never allow navigation to the next Short.

## How to use this specification

This index covers F01 and F02. Follow the links for the remaining requirements. Proposed details and open decisions await review. Acceptance checks describe expected behavior, not test results.

- [Modes and daily allowances](modes-and-playback.md) — F03–F10
- [Viewing warnings and activity history](warnings-and-history.md) — F11–F16
- [Privacy and engineering requirements](privacy-and-engineering.md) — P01–P03 and E01–E04
- [Acceptance checks and open decisions](acceptance-and-decisions.md) — Test scenarios, open questions and release plans
