# M1 assignments

Codex coordinates integration and M1.5 (single-clip isolation and playlists). Only Codex edits the shared working tree, runs browser checks and records results. The following reviewers work independently on supplied cases. Never send credentials, browsing history, personal data or entire repositories. No paid fallback. A role file is an instruction, not a security boundary.

- [Kilo](Kilo.md) · M1.1 · Review entry classification, including new tabs, bookmarks and ambiguous origins.
- [OpenCode](OpenCode.md) · M1.2 · Review regular-player Shorts identification and false positives in normal videos.
- [Goose](Goose.md) · M1.3 · Check duration and accounting edge cases including unavailable metadata and the grace cutoff.
- [Cline](Cline.md) · M1.7 · Review private-window permissions, shared limits and history leakage.
- [Antigravity](Antigravity.md) · M1.4 and M1.6 · Evaluate silent consent and first-open playback options. Q01 stays open pending Firefox evidence.

## Connection checks before M1

| Reviewer | Provider and model | Status | Project controls |
| --- | --- | --- | --- |
| Kilo | `kilo/nvidia/nemotron-3.5-lightning:free` | #ready · replied | [unscroll-kilo](../.kilo/kilo.jsonc), deny tools, run with --pure |
| Goose | OpenRouter `nvidia/nemotron-3-ultra-550b-a55b:free` | #ready · replied | [Recipe](goose.yaml), no extensions, run with --no-profile --no-session and explicit provider and model |
| OpenCode | `opencode/deepseek-v4.1-flash-free` | #blocked · free limit reached, including on flint-v1.1-free | [unscroll-opencode](../opencode.json), deny tools |
| Cline | Cline `reflection/beam-free` | #blocked · provider requires available credits | [Workspace rule](../.clinerules/unscroll.md), Plan mode, --auto-approve false |
| Antigravity IDE | No verified free model | #standby · user request | [Workspace instructions](../.agents/rules/unscroll.md), no requests |

These are point-in-time results. Do not retry blocked agents automatically. Use Codex for uncovered cases. Reviewers receive only synthetic cases and return advice. A successful model reply does not verify Firefox behavior.

## Dispatch order

Use [the model budget](../AGENTS.md#model-budget). Assign routine reviews to Kilo Lightning. Goose Ultra is available by exception for difficult cases only. Skip unnecessary calls even when a model is free.
