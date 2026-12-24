# Unscroll development progress

[Agent guide](../AGENTS.md) · Read the current log only unless the task requires another file.

**In review** — [M3 Strict and Intentional modes](M3-modes.md#verification). Next, verify restart and re-enable with a persistent Firefox installation. M4–M6 are integrated for review. M7–M9 are in progress. See [Firefox integration results](M8-beta.md#integration-review) and the [original handoff](../docs/OVERNIGHT-REPORT.md).

#reference · The [PRD](../PRD.md) and [SRS](../Unscroll-SRS/README.md) define the requirements. These logs track execution. The individual plans expand the grouped PRD milestones and can change as evidence comes in.

| Milestone | Status | Reading |
| --- | --- | --- |
| [M0 · Requirements baseline](M0-baseline.md) | #done | #archive |
| [M1 · Firefox prototype](M1-firefox-prototype.md) | #done | #archive |
| [M2 · Shorts blocking and isolation](M2-blocking.md) | #done | #archive |
| [M3 · Strict and Intentional modes](M3-modes.md) | #in-review | #current |
| [M4 · Daily limits and playback](M4-accounting.md) | #in-review | #later |
| [M5 · Viewing warnings](M5-warnings.md) | #in-review | #later |
| [M6 · Private windows and history](M6-privacy-history.md) | #in-review | #later |
| [M7 · Interface and accessibility](M7-accessibility.md) | #in-progress | #later |
| [M8 · Beta and regression testing](M8-beta.md) | #in-progress | #later |
| [M9 · Firefox release](M9-release.md) | #in-progress | #later |

## Updating a log

1. Before work, review the plan and verification criteria. Set the same status here and in the milestone file.
2. During work, check off completed steps. Add dated bug entries with reproduction steps, expected and actual behavior, fix and retest. Record improvement ideas separately with their rationale and disposition.
3. After each change, record what shipped or changed, affected files and a commit or evidence link when available. Record actual test results and remaining risks. Keep earlier entries when status changes.

| Tag | Meaning |
| --- | --- |
| #planned | Execution has not started. |
| #in-progress | Work is underway. |
| #blocked | Record the blocker and what would unblock it. |
| #in-review | Changes await verification or review. |
| #done | The intended outcome has been verified and recorded. |
| #deferred | An item was postponed. Record why and when to revisit it. |
