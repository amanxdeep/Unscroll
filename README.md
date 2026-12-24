# Unscroll

The feed is endless. Your time isn’t.

Firefox Desktop extension that blocks continuous YouTube Shorts browsing while preserving course playlists and intentional single-video playback.

## Project status

The development build starts in Strict Mode. Use the toolbar popup to enter Intentional Mode and press Play for an internal Short. Direct links require Watch and use a separate daily allowance. Settings manage limits and local history. Firefox private access is optional. When enabled, private playback uses the shared allowances and warning count but stays out of history.

Use a disposable Firefox profile. The review build is unsigned. A temporary installation cannot verify persistence across browser restarts or extension re-enabling. See the [current progress log](progress/README.md) for release checks.

## Build and test

Use Node 24, npm and Firefox Desktop. Start with `npm ci --ignore-scripts`. Selenium Manager may download geckodriver on first use. Set `FIREFOX_BINARY` if Firefox is outside its standard location.

| Command | Purpose |
| --- | --- |
| `npm run build` | Compile strict TypeScript and copy extension assets to `dist/`. |
| `npm run lint` | Check code with Biome and fail on warnings. |
| `npm run format:check` | Verify formatting. Use `npm run format` to apply it. |
| `npm test` | Build and run unit and package checks. |
| `npm run coverage` | Run the same suite with V8 coverage for compiled scripts loaded in Node. |
| `npm run test:firefox` | Run the headless Firefox suite against loopback fixtures. |
| `npm run test:live` | Open public YouTube pages in a disposable profile and test live navigation and playback. Review any inconclusive results. |

CI runs lint, formatting, coverage and the Firefox fixture suite on pull requests and pushes to main. The live test runs separately. Browser interactions are outside the Node coverage report.

To inspect the build, choose **Load Temporary Add-on** in Firefox at `about:debugging#/runtime/this-firefox` and select `dist/manifest.json`.

- [Product requirements](PRD.md) and [specifications](Unscroll-SRS/README.md)
- [Progress](progress/README.md) and [Firefox test plan](M1-test-plan.md)
- [Agent guide](AGENTS.md) and [team assignments](team/README.md)
