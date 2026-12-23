# M2 · Shorts blocking and isolation

#done · #archive · [Progress index](README.md) · F01–F02, F07–F08, E01–E04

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

- `npm test` — strict TypeScript build and six policy and timing checks passed.
- `npm run test:firefox` — headless Firefox 162.0.2 fixtures cover Strict and Intentional discovery, late results, query changes, manual Play, input handling, loop prevention, in-page changes, end actions, regular playlists and private balances.
- `npm run test:live` — signed-out Firefox search for NASA space shorts returned 10 Shorts links. None were visible. Regular results remained visible. Direct visits to SUoZGi3LMIE required Watch on three routes, hD6q5fAvLuQ stayed ungated and the MIT playlist advanced normally.

### M2 closeout · Firefox 162.0.2

- #done **Forced feed recovery.** Replay used to reopen the original URL as a new internal visit. It now carries the original allowance and search context once across the reload. The hint is scoped to one tab and video and expires after five seconds. The balance is checked again. Direct and Intentional fixture replays returned to the selected clip. The live player also returned after a simulated route change following Watch.
- #done **Alternate layouts.** Text-only Shorts controls survived the initial CSS. Hide channel tabs, sidebar labels, absolute recommendation links and filter chips. Observe small control bars for label changes. A reused Videos chip becomes visible again.
- #done **Entry and consent.** Preserve a direct visit through same-video /watch referrals and URL cleanup. Repeated player events no longer detach a focused confirmation button. The new self-referral regression failed before the fix.
- #done **Touch input.** A WebDriver touch pointer moved from (150,330) to (150,80). The ordinary-page control received movement. The Short blocked it and did not advance.
- #done **Final checks.** npm test, npm run test:firefox and npm run test:live exited successfully. The signed-out sample hid 20 Shorts links on Home, 12 on NASA’s Shorts tab and 30 in search. Regular links remained visible on Home (42), NASA (4) and search (6). The MIT course advanced. Subscription navigation was hidden. No private user profile was used.

**Limits** — No physical touchscreen was available for a hardware swipe. Signed-out Subscriptions showed navigation only. The populated feed was tested with fixtures. The forced history transition on the live player was injected by the test, not an observed automatic YouTube redirect. Language and layout variants outside these samples can differ. User-facing mode entry and persistent daily balances are later work.

**Next** — [M3](M3-modes.md) remains planned.
