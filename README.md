# Unscroll

The feed is endless. Your time isn’t.

Firefox Desktop extension planned to block continuous YouTube Shorts browsing while preserving course playlists and intentional single-video playback.

## Project status

This experimental Firefox build tests Shorts classification, playback gating and shared session limits in normal and permitted private windows. Balances do not survive restart. Use a disposable profile.

### Build and test

Use Node 24, npm and Firefox Desktop. Run `npm ci`, then `npm test` for the strict TypeScript build and policy checks. Run `npm run test:firefox` for headless loopback tests. Selenium Manager may download geckodriver on first use. Set `FIREFOX_BINARY` if Firefox is outside its standard location.

The optional `npm run test:live` command contacts public YouTube pages in a disposable profile. Review the output for incomplete checks if the site changes or a result is unavailable. The other Firefox tests use loopback fixtures.

To inspect the unpacked prototype, choose **Load Temporary Add-on** in Firefox at `about:debugging#/runtime/this-firefox` and select `dist/manifest.json`. See the [M1 log](progress/M1-firefox-prototype.md) for known limitations.

- [Product requirements](PRD.md) and [specifications](Unscroll-SRS/README.md)
- [Progress](progress/README.md) and [Firefox test plan](M1-test-plan.md)
- [Agent guide](AGENTS.md) and [team assignments](team/README.md)
