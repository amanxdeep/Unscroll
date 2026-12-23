# M2 · Shorts blocking and isolation

#in-review · #current · [Progress index](README.md) · F01–F02, F07–F08, E01–E04

## Plan before execution

- [x] Use M1 findings to identify Shorts and test navigation changes inside YouTube.
- [x] Hide Shorts surfaces and prevent next-clip navigation by wheel, keyboard, swipe and autoplay.
- [x] Check the final frame, replay and return destinations for each entry route.

## Bugs encountered

- #done The initial fixture exposed a Shorts card on Home. Use CSS scoped to discovery cards, shelves and navigation, preserving ordinary links in comments and descriptions.
- #done A player can re-enable looping or load another clip without a page reload. Observe the selected player's loop attribute and block transitions to another Short until the viewer leaves the route.

## Improvements

Q01 was approved after M1. All internal Shorts now require Play, even if an old autoplay setting exists. Direct links still require Watch. The M1 comparison remains historical evidence.

## What was implemented

- CSS hides known Shorts surfaces before paint, including newly inserted cards. Search reveal applies only within the search container and resets on query changes.
- The background script checks for a positive Intentional session balance before offering the reveal button. Only the test harness currently sets this balance. User-facing mode entry is M3.
- The content script keeps the selected clip across in-page Shorts navigation and releases controls when leaving Shorts. The regular player retains scrolling and playback.

## Verification

- `npm test` — strict TypeScript build and five policy and timing checks passed.
- `npm run test:firefox` — headless Firefox 162.0.2 fixtures cover Strict and Intentional discovery, late results, query changes, manual Play, input handling, loop prevention, in-page changes, end actions, regular playlists and private balances.
- `npm run test:live` — signed-out Firefox search for NASA space shorts returned 10 Shorts links. None were visible. Regular results remained visible. Direct visits to SUoZGi3LMIE required Watch on three routes, hD6q5fAvLuQ stayed ungated and the MIT playlist advanced normally.

**Review limits** — The live run covers one search and one playlist. Home, sidebar, subscriptions, channel layouts, query reveal and simulated touchmove were checked with fixtures. A physical swipe, alternate YouTube layouts and real feed redirects back to Replay need further validation. No persistent daily balances or end-user mode selector yet.

**Next** — Check alternate live layouts and replay after forced feed advancement before closing M2. Keep M3 planned.
