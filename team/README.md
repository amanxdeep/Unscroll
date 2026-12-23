# M1 assignments

**Codex** leads development, integration and verification for all seven M1 cases. Codex directly covers regular-player detection, consent, playlist isolation, first-open playback and private-window checks. Only Codex edits the shared working tree, runs browser checks and records results. The following reviewers work independently on supplied cases. Never send credentials, browsing history, personal data or entire repositories. No paid fallback. A role file is an instruction, not a security boundary.

- [Kilo](Kilo.md) · M1.1 · Review entry classification, including new tabs, bookmarks and ambiguous origins.
- [Goose](Goose.md) · M1.3 · Check duration and accounting edge cases including unavailable metadata and the grace cutoff.

## Connection checks before M1

| Reviewer | Provider and model | Status | Project controls |
| --- | --- | --- | --- |
| Kilo | `kilo/nvidia/nemotron-3.5-lightning:free` | #ready · replied | [unscroll-kilo](../.kilo/kilo.jsonc), deny tools, run with --pure |
| Goose | OpenRouter `nvidia/nemotron-3-ultra-550b-a55b:free` | #ready · replied | [Recipe](goose.yaml), no extensions, run with --no-profile --no-session and explicit provider and model |

These are point-in-time results. Only dispatch to listed reviewers after confirming free access. Remove unavailable reviewers from rotation and return their cases to Codex. Reviewers receive only synthetic cases and return advice. A successful model reply does not verify Firefox behavior.

## Dispatch order

Use [the model budget](../AGENTS.md#model-budget). Assign routine reviews to Kilo Lightning. Goose Ultra is available by exception for difficult cases only. Skip unnecessary calls even when a model is free.
