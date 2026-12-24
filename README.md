<p align="center">
  <img src="src/icon.svg" width="88" height="88" alt="Unscroll logo">
</p>

<h1 align="center">Unscroll</h1>

<p align="center"><strong>The feed is endless. Your time isn’t.</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/Firefox%20Desktop-140%2B-FF7139?style=flat-square&amp;logo=firefoxbrowser&amp;logoColor=white" alt="Firefox Desktop 140 or later">
  <img src="https://img.shields.io/badge/Build-Development%20preview-475569?style=flat-square" alt="Development preview">
  <a href="https://github.com/amanxdeep/Unscroll/actions/workflows/verify.yml?query=branch%3Amain"><img src="https://github.com/amanxdeep/Unscroll/actions/workflows/verify.yml/badge.svg?branch=main" alt="Firefox verification on main"></a>
</p>

<p align="center">
  <a href="#try-unscroll"><strong>Try Unscroll</strong></a> ·
  <a href="#strict-and-intentional-modes">Compare modes</a> ·
  <a href="https://github.com/amanxdeep/Unscroll/issues">Give feedback</a>
</p>

You open YouTube to learn something, solve a problem, or take a quick break. One Short becomes another. The video you came for is still waiting.

Unscroll is a Firefox extension that hides Shorts from everyday browsing while keeping regular videos and playlists available. When someone sends you a Short, you can still choose to watch it. Unscroll asks before playback, then keeps the feed from advancing to the next clip.

**Strict and Intentional modes** · **Separate daily limits** · **One clip at a time** · **24-hour wait for limit increases** · **Local-only history**

<p align="center">
  <img src="docs/assets/watch-confirmation.png" width="680" alt="Unscroll asks “Watch this one Short?” over a paused YouTube Short in Firefox, with Go Back and Watch buttons.">
</p>

## Try Unscroll

The current build is an **unsigned development preview**. You can try it as a temporary add-on in Firefox Desktop.

You’ll need **Firefox Desktop 140 or later**, **Node.js 24** with npm, and **Git**.

```bash
git clone https://github.com/amanxdeep/Unscroll.git
cd Unscroll
npm ci --ignore-scripts
npm run build
```

1. In a separate Firefox test profile, open `about:debugging#/runtime/this-firefox`.
2. Select **Load Temporary Add-on** and choose `dist/manifest.json`.
3. Open YouTube. Unscroll starts in **Strict Mode**. Open Unscroll from the Firefox toolbar to check the active mode or reach **Settings**.

Firefox removes temporary add-ons when it restarts. [Firefox’s temporary installation guide](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/)

## Strict and Intentional modes

| Mode | What you can do |
| --- | --- |
| **Strict** · default | Browse regular YouTube videos and playlists with Shorts discovery hidden. For an eligible shared link, bookmark, or pasted Shorts URL, choose **Watch** to open one clip. |
| **Intentional** · opt in | See available Shorts on Home and in search. Choose a clip and press **Play**. Direct links still use their own allowance. |

To enter **Intentional Mode**, keep a YouTube tab open and go to **Unscroll → Settings → Advanced → Intentional Mode**. Check all three boxes, wait 15 seconds, and type the confirmation phrase. Use **Return to Strict Mode** in the toolbar popup to end the session.

In either mode, each eligible Short needs your confirmation. Unscroll blocks controls that would advance the Shorts feed, such as scrolling or pressing the down arrow in the player.

```mermaid
flowchart TD
    A["Open an eligible Short"] --> B["Choose Watch or Play"]
    B --> C["Watch that clip"]
    C --> D["Replay if eligible or leave"]
```

## Daily limits

| Allowance | Default per day | Choices in Settings |
| --- | --- | --- |
| Intentional viewing | 1 minute | Presets from 1 to 30 minutes |
| Direct links | 5 minutes | 1 to 5 minutes |

Each allowance is charged for playback in the active tab of the focused window. Both normally reset at **4 a.m. local time**. Lower limits take effect immediately. Increases take effect after **24 hours**, so raising the limit can’t extend the session you’re in.

<details>
<summary>What happens when time runs low?</summary>

A Short can be refused if it’s too long for the remaining allowance. A clip already playing can receive up to 30 seconds of extra playback. Starting a replay requires time left in the relevant allowance.

During Intentional viewing, Unscroll can pause the clip for a reflection prompt. You can return to Strict Mode immediately or wait five seconds before choosing to continue. An unanswered prompt returns you to Strict Mode after 30 seconds. Any time estimates in the prompt are hypothetical examples.

Intentional Mode also ends when the last YouTube tab closes or after five minutes away from YouTube.

</details>

## Privacy and history

Unscroll keeps settings, usage and activity history in Firefox. It requires no account and uses no backend, external analytics or cloud sync.

- **Activity history** summarizes Shorts watched in normal windows. Open it from **Settings** to see your viewing time and counts. Clearing history preserves time already used today, your limit settings, pending increases and warning state.
- **Private-window protection** is optional. Enable **Run in Private Windows** for Unscroll in Firefox Add-ons. Private viewing is excluded from history. It still draws from the same allowances and can affect the shared warning count, so those changes can indirectly reveal that private viewing occurred.

## Development and verification

Unscroll uses Firefox Manifest V3, strict TypeScript, and plain HTML and CSS. `npm run build` compiles the scripts and assembles the loadable extension in `dist/`.

<details>
<summary>How the extension is put together</summary>

| Area | Responsibility |
| --- | --- |
| [YouTube integration](src/content.ts) | Detects supported Shorts routes and updates discovery as you navigate. |
| [Player controls](src/player.ts) | Pauses Shorts before consent, presents playback controls and measures foreground playback. |
| [Background coordination](src/background.ts) | Coordinates playback across tabs and updates mode, allowances, warnings and history. |
| [Extension pages](src/settings.html) | Provide the toolbar popup, settings and activity history. |

Firefox local storage holds settings and daily records. Session storage holds temporary state such as the active mode and which tab can play a Short. The manifest scopes site access to YouTube and `youtu.be` and requests `storage` and `alarms`. [Extension manifest](src/manifest.json)

</details>

<details>
<summary>Build and test commands</summary>

| Command | What it checks |
| --- | --- |
| `npm test` | Builds the extension and runs the Node unit and package tests. |
| `npm run lint` | Runs Biome lint and fails on warnings. |
| `npm run format:check` | Checks formatting. Use `npm run format` to apply it. |
| `npm run coverage` | Reports coverage for compiled scripts loaded by Node. |
| `npm run test:firefox` | Builds and exercises the add-on in headless Firefox against local fixtures. |
| `node tests/idle.cjs` | After a build, checks the five-minute inactivity timeout in real time. |
| `npm run test:live` | Builds and checks navigation and playback on public YouTube pages in a disposable Firefox profile. |

Selenium Manager may download GeckoDriver on first use. Set `FIREFOX_BINARY` if Firefox is installed outside its standard location.

GitHub Actions runs lint, formatting, Node coverage and the Firefox fixture suite on pull requests and pushes to `main`. The live YouTube suite runs separately. See the [verification workflow](.github/workflows/verify.yml) and [verification runbook](docs/VERIFICATION-RUNBOOK.md).

</details>

## Project status

Signed restart and upgrade checks remain open. The [milestone log](progress/README.md) tracks browser results and release work.

If YouTube shows a Shorts shelf you expected to be hidden, or the player moves to another clip, include the page URL, your Firefox version, the active mode and the steps you took. [Report an issue](https://github.com/amanxdeep/Unscroll/issues)

[Product requirements](PRD.md) · [Specifications](Unscroll-SRS/README.md) · [Firefox test plan](M1-test-plan.md) · [Agent guide](AGENTS.md) · [Team assignments](team/README.md)
