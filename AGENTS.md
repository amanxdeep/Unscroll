# Unscroll agent guide

## Read only what the task needs

For development work, start with the [progress index](progress/README.md). Use its reading column to choose files. For a specific question or edit, go straight to the named file or relevant section. Skip the index if the task is already scoped.

| Reading tag | When to open |
| --- | --- |
| `#current` | Read the current milestone for ongoing work. Resume at the first unfinished step. |
| `#archive` | Skip completed logs unless investigating a regression, prior decision or explicit request. |
| `#later` | Skip future logs unless the task concerns that milestone or a dependency. |
| `#reference` | Search by requirement ID or heading and read only the matching section. |

Reading tags are independent of execution status. A planned milestone can be current. A tag does not authorize implementation.

## Reference map

| Need | Read on demand |
| --- | --- |
| Product scope, decisions or acceptance IDs | [PRD](PRD.md) |
| Entry and visibility F01–F02 | [SRS index](Unscroll-SRS/README.md) |
| Modes, playback and limits F03–F10 | [Modes and playback](Unscroll-SRS/modes-and-playback.md) |
| Warnings and history F11–F16 | [Warnings and history](Unscroll-SRS/warnings-and-history.md) |
| Privacy and engineering P01–P03, E01–E04 | [Privacy and engineering](Unscroll-SRS/privacy-and-engineering.md) |
| SRS checks or open questions | [Acceptance and decisions](Unscroll-SRS/acceptance-and-decisions.md) |
| Firefox prototype cases | [M1 test plan](M1-test-plan.md) |

Use the Markdown masters. Skip ZIP and Word copies, unrelated milestones, generated artifacts and broad directory scans unless the task requires them. Inspect relevant code, callers and tests before making changes.

## Avoid repeated reads

- Reuse content already available in this session. Reopen only changed sections or missing context needed for the task. Check a targeted diff when available.
- Across sessions, use the current log as the handoff. Record verified results, unresolved blockers and the next concrete step. Do not assume a previous agent’s reading carries over.
- Update status and reading tags together in the index and milestone header. Keep one current milestone. On completion, archive the finished log, move the current tag and update the next step. Preserve earlier findings.
- If sources conflict, report the discrepancy. Keep settled requirements intact unless the user changes them.

## M1 responsibilities

Use [team assignments](team/README.md) for delegation. Read only your own role file. No paid fallback. Only Codex integrates changes. Keep the prototype separate from setup.

Run agent tasks in the background through noninteractive CLI commands. Keep windows hidden and leave the desktop and browser alone unless UI interaction is necessary. Start only assigned work, collect results, and verify each claim before recording it as evidence. Keep Antigravity on standby. Do not start a persistent agent service.

## Model budget

- Use local checks for deterministic work. Skip model calls for routine file operations, arithmetic and formatting.
- For delegated work, use the smallest capable verified free model. Start with Kilo Lightning for routine reviews. Send only the relevant case and request a short answer. Avoid duplicate reviews.
- Reserve large or top-tier models, including Goose Ultra, for consequential ambiguity or a concrete failure that cheaper checks cannot resolve. Record the reason before escalating.
- Check free availability before dispatch. Stop on quota or credit errors. No paid fallback, automatic retries, subscriptions or top-ups. This policy applies to project dispatch and does not change the host chat model.
