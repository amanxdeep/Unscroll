// Opt in after building dist: node tests/live.cjs
const path = require('node:path')
const { Builder, By, error } = require('selenium-webdriver')
const firefox = require('selenium-webdriver/firefox')

const short = 'SUoZGi3LMIE'
const regular = process.env.UNSCROLL_REGULAR_ID || 'hD6q5fAvLuQ'
const youtube = 'https://www.youtube.com'
const watch = 'Watch this one Short?'

async function main() {
  const options = new firefox.Options().addArguments('-headless').setPageLoadStrategy('eager')
    .setPreference('media.autoplay.default', 5)
    .setPreference('media.autoplay.blocking_policy', 0)
  if (process.env.FIREFOX_BINARY) options.setBinary(process.env.FIREFOX_BINARY)
  const driver = await new Builder().forBrowser('firefox').setFirefoxOptions(options).build()
  let shortDuration
  try {
    await driver.manage().setTimeouts({ pageLoad: 45000 })
    console.log('Firefox', (await driver.getCapabilities()).get('browserVersion'), 'autoplay blocked')
    await driver.installWebExtension(path.resolve('dist'), { permanent: false })
    const snapshot = () => driver.executeScript(function () {
      const video = document.querySelector('#movie_player video') ?? document.querySelector('video')
      const player = document.querySelector('#movie_player')
      const routeId = new URLSearchParams(location.search).get('v')
        ?? location.pathname.match(/^\/shorts\/([\w-]+)/)?.[1]
      return {
        route: location.pathname,
        routeId,
        playerId: player?.getVideoData?.()?.video_id,
        title: player?.getVideoData?.()?.title,
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        og: document.querySelector('meta[property="og:url"]')?.content,
        duration: Number.isFinite(video?.duration) ? video.duration : null,
        position: video?.currentTime,
        paused: video?.paused,
        muted: video?.muted,
        gate: document.querySelector('#unscroll-gate[open] h2')?.textContent,
      }
    })
    async function waitFor(check, ms = 18000) {
      try {
        return await driver.wait(check, ms)
      } catch (problem) {
        if (!(problem instanceof error.TimeoutError)) throw problem
      }
    }
    async function visit(url) {
      try {
        await driver.get(url)
        return true
      } catch (problem) {
        if (!(problem instanceof error.TimeoutError)) throw problem
        console.log('INCONCLUSIVE page load timed out')
        return false
      }
    }
    async function inspect(label, id, expectedGate) {
      const result = await waitFor(async () => {
        const state = await snapshot()
        if (state.routeId !== id) return
        if (expectedGate && state.gate === expectedGate &&
            (state.duration && state.paused && state.muted)) return state
        if (!expectedGate && state.playerId === id && state.duration) return state
      })
      const state = result ?? await snapshot()
      const classified = state.gate === watch || state.gate === 'Intentional Mode required' ||
        state.gate === 'This Short is too long for today’s limit.'
      const fail = state.routeId === id && (
        (classified && state.gate !== expectedGate) ||
        (expectedGate && state.duration && (state.paused === false || state.position > 0))
      )
      const status = fail ? 'FAIL' : result ? 'PASS' : 'INCONCLUSIVE'
      if (fail) process.exitCode = 1
      console.log(status, label, id, JSON.stringify(state))
      return result
    }
    const mainTab = await driver.getWindowHandle()
    for (const [label, url, id, expectedGate] of [
      ['Short native', youtube + '/shorts/' + short, short, watch],
      ['Short watch', youtube + '/watch?v=' + short, short, watch],
      ['Short short-link', 'https://youtu.be/' + short, short, watch],
      ['Regular watch', youtube + '/watch?v=' + regular, regular],
      ['Regular short-link', 'https://youtu.be/' + regular, regular],
    ]) {
      await driver.switchTo().newWindow('tab')
      if (await visit(url)) {
        const state = await inspect(label, id, expectedGate)
        if (id === short && state) shortDuration = state.duration
        if (id === regular && state && shortDuration && Math.abs(state.duration - shortDuration) > 15) {
          console.log('INCONCLUSIVE duration match', shortDuration, state.duration)
        }
      }
      await driver.close()
      await driver.switchTo().window(mainTab)
    }

    const search = youtube + '/results?search_query=NASA+space+shorts'
    if (await visit(search)) {
      const result = await waitFor(() => driver.executeScript(function () {
        const links = Array.from(document.querySelectorAll('a[href^="/shorts/"]'))
        if (!links.length || !document.querySelector('a[href^="/watch?"]')) return
        const visible = links.filter(link => link.getClientRects().length > 0)
        return {
          links: links.length,
          visible: visible.length,
          example: visible[0]?.closest('ytd-video-renderer,ytm-shorts-lockup-view-model,yt-lockup-view-model,ytd-reel-shelf-renderer')?.localName,
          regular: [...document.querySelectorAll('a[href^="/watch?"]')].some(link => link.getClientRects().length > 0),
          reveal: !!document.getElementById('unscroll-reveal')
        }
      }))
      if (!result) console.log('INCONCLUSIVE no mixed public search results')
      else {
        const ok = !result.visible && !result.reveal && result.regular
        console.log(ok ? 'PASS' : 'FAIL', 'Strict search', result)
        if (!ok) process.exitCode = 1
      }
    }

    const course = 'https://www.youtube.com/watch?v=nykOeWgQcHM&list=PLUl4u3cNGP63WbdFxL8giv4yhgdMGaZNA'
    if (await visit(course)) {
      const next = await waitFor(() => driver.executeScript(`
        const a = document.querySelector('ytd-playlist-panel-video-renderer:not([selected]) a[href*="index=2"]')
        return a && a.href`))
      if (!next) console.log('INCONCLUSIVE no second lesson in playlist')
      else {
        const id = new URL(next).searchParams.get('v')
        await inspect('Course 1', 'nykOeWgQcHM')
        await driver.findElement(By.css('.ytp-next-button')).click()
        await inspect('Course 2', id)
      }
    }

  } finally {
    await driver.quit()
  }
}

main().catch(problem => {
  console.error(problem)
  process.exitCode = 1
})
