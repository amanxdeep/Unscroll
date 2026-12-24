// Opt in after building dist: node tests/live.cjs
const path = require('node:path')
const { Builder, By, error } = require('selenium-webdriver')
const firefox = require('selenium-webdriver/firefox')

const short = 'SUoZGi3LMIE'
const regular = process.env.UNSCROLL_REGULAR_ID || 'hD6q5fAvLuQ'
const youtube = 'https://www.youtube.com'
const watch = 'Watch this one Short?'

function inconclusive(...args) {
  process.exitCode = 1
  console.log(...args)
}
async function main() {
  const options = new firefox.Options()
    .addArguments('-headless')
    .setPageLoadStrategy('eager')
    .setPreference('media.volume_scale', '0.0')
    .setPreference('media.autoplay.default', 5)
    .setPreference('media.autoplay.blocking_policy', 0)
  if (process.env.FIREFOX_BINARY) options.setBinary(process.env.FIREFOX_BINARY)
  const driver = await new Builder().forBrowser('firefox').setFirefoxOptions(options).build()
  let shortDuration
  try {
    await driver.manage().setTimeouts({ pageLoad: 45000 })
    console.log('Firefox', (await driver.getCapabilities()).get('browserVersion'), 'autoplay blocked')
    await driver.installWebExtension(path.resolve('dist'), { permanent: false })
    const snapshot = () =>
      driver.executeScript(() => {
        const video =
          (location.pathname.startsWith('/shorts/') && document.querySelector('#shorts-player video')) ||
          document.querySelector('#movie_player video') ||
          document.querySelector('video')
        const player = document.querySelector('#movie_player')
        const routeId =
          new URLSearchParams(location.search).get('v') ?? location.pathname.match(/^\/shorts\/([\w-]+)/)?.[1]
        return {
          referrerPath: document.referrer ? new URL(document.referrer).pathname : null,
          route: location.pathname,
          routeId,
          playerId: player?.getVideoData?.()?.video_id,
          ad: player?.classList.contains('ad-showing'),
          title: player?.getVideoData?.()?.title,
          canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
          og: document.querySelector('meta[property="og:url"]')?.content,
          duration: Number.isFinite(video?.duration) ? video.duration : null,
          position: video?.currentTime,
          paused: video?.paused,
          muted: video?.muted,
          gate: document.querySelector('#unscroll-gate[open] h2')?.textContent
        }
      })
    const waitFor = async (check, ms = 18000) => {
      try {
        return await driver.wait(check, ms)
      } catch (problem) {
        if (!(problem instanceof error.TimeoutError)) throw problem
      }
    }
    const visit = async (url) => {
      try {
        await driver.get(url)
        return true
      } catch (problem) {
        if (!(problem instanceof error.TimeoutError)) throw problem
        inconclusive('INCONCLUSIVE page load timed out')
        return false
      }
    }
    const inspect = async (label, id, expectedGate) => {
      const result = await waitFor(async () => {
        const state = await snapshot()
        if (state?.routeId !== id) return
        if (expectedGate && state.gate === expectedGate && state.duration && state.paused && state.muted)
          return state
        if (!expectedGate && state.playerId === id && state.duration && !state.ad) return state
      })
      const state = result ?? (await snapshot())
      if (!state) throw Error('No live document for ' + label)
      const classified =
        state.gate === watch ||
        state.gate === 'Intentional Mode required' ||
        state.gate === 'This Short is too long for today’s limit.'
      const fail =
        state.routeId === id &&
        ((classified && state.gate !== expectedGate) ||
          (expectedGate && state.duration && (state.paused === false || state.position > 0)))
      const status = fail ? 'FAIL' : result ? 'PASS' : 'INCONCLUSIVE'
      if (fail || !result) process.exitCode = 1
      console.log(status, label, id, JSON.stringify(state))
      return result
    }
    const mainTab = await driver.getWindowHandle()
    for (const [label, url, id, expectedGate] of [
      ['Short native', youtube + '/shorts/' + short, short, watch],
      ['Short watch', youtube + '/watch?v=' + short, short, watch],
      ['Short short-link', 'https://youtu.be/' + short, short, watch],
      ['Regular watch', youtube + '/watch?v=' + regular, regular],
      ['Regular short-link', 'https://youtu.be/' + regular, regular]
    ]) {
      await driver.switchTo().newWindow('tab')
      if (await visit(url)) {
        const state = await inspect(label, id, expectedGate)
        if (id === short && state) shortDuration = state.duration
        if (label === 'Short native' && state) {
          const press = (name) =>
            driver
              .findElement(By.xpath('//dialog[@id="unscroll-gate"]//button[text()="' + name + '"]'))
              .click()
          await press('Watch')
          const started = () =>
            driver.executeScript(
              'return [...document.querySelectorAll("video")].some(v=>!v.paused && v.currentTime>0)'
            )
          if (await waitFor(started, 10000)) {
            // Simulate a feed history change without opening a second video.
            await driver.executeScript(
              "history.pushState({}, '', '/shorts/forced-m2');document.dispatchEvent(new Event('yt-navigate-finish'))"
            )
            const stopped = await waitFor(
              async () => (await snapshot())?.gate === 'End of Short' && !(await started()),
              6000
            )
            if (!stopped) throw new Error('Feed change did not pause playback')
            await press('Replay')
            const restored = await waitFor(async () => {
              const now = await snapshot()
              if (now?.routeId !== short) return false
              if (now.gate === 'Playback paused') await press('Play')
              return started()
            }, 30000)
            if (!restored)
              throw new Error(
                'Original Short did not resume after Replay: ' + JSON.stringify(await snapshot())
              )
            console.log('PASS live player recovery after simulated feed navigation')
          } else throw Error('Live Watch did not start: ' + JSON.stringify(await snapshot()))
        }
        if (id === regular && state && shortDuration && Math.abs(state.duration - shortDuration) > 15) {
          inconclusive('INCONCLUSIVE duration match', shortDuration, state.duration)
        }
      }
      await driver.close()
      await driver.switchTo().window(mainTab)
    }

    for (const route of [
      '/',
      '/feed/subscriptions',
      '/@NASA',
      '/@NASA/shorts',
      '/results?search_query=NASA+space+shorts'
    ]) {
      if (!(await visit(youtube + route))) continue
      const layout = await waitFor(
        () =>
          driver.executeScript(() => {
            const all = (css) => Array.from(document.querySelectorAll(css))
            if (all('a[href]').length < 20) return
            const visible = (el) => el.getClientRects().length > 0
            const links = all('a[href*="/shorts/"]')
            if (
              (location.pathname === '/results' || location.pathname === '/@NASA') &&
              !all('a[href^="/watch?"]').some(visible)
            )
              return
            if ((location.pathname === '/results' || location.pathname.endsWith('/shorts')) && !links.length)
              return
            const controls = all(
              'yt-tab-shape, button[role=tab], ytd-mini-guide-entry-renderer, ytd-guide-entry-renderer, grid-shelf-view-model :is(h2,h3,[role=heading])'
            ).filter((el) => el.textContent.trim() === 'Shorts')
            if (!links.length && !controls.length) return
            return {
              links: links.length,
              controls: controls.length,
              exposed: [...links, ...controls].filter(visible).map((el) => el.localName),
              regular: all('a[href^="/watch?"]').filter(visible).length,
              reveal: !!document.getElementById('unscroll-reveal')
            }
          }),
        25000
      )
      if (!layout) {
        inconclusive('INCONCLUSIVE no Shorts surfaces', route)
        continue
      }
      if (route.startsWith('/results')) {
        await driver.executeScript('window.scrollBy(0, innerHeight * 2)')
        await driver.sleep(1500)
        const after = await driver.executeScript(() => {
          const visible = (el) => el.getClientRects().length > 0
          const shelves = Array.from(document.querySelectorAll('grid-shelf-view-model')).filter(visible)
          return {
            headings: shelves.filter((el) =>
              Array.from(el.querySelectorAll('h2,h3,[role=heading]')).some(
                (h) => visible(h) && h.textContent.trim() === 'Shorts'
              )
            ).length,
            regular: Array.from(document.querySelectorAll('a[href^="/watch?"]')).filter(visible).length
          }
        })
        console.log('After scrolling', after)
        if (after.headings || !after.regular) process.exitCode = 1
      }
      const mixed = route.startsWith('/results') || route === '/@NASA'
      const ok = !layout.exposed.length && !layout.reveal && (!mixed || layout.regular)
      console.log(ok ? 'PASS' : 'FAIL', route, layout)
      if (!ok) process.exitCode = 1
    }

    const course = 'https://www.youtube.com/watch?v=nykOeWgQcHM&list=PLUl4u3cNGP63WbdFxL8giv4yhgdMGaZNA'
    if (await visit(course)) {
      const next = await waitFor(() =>
        driver.executeScript(`
        const a = document.querySelector('ytd-playlist-panel-video-renderer:not([selected]) a[href*="index=2"]')
        return a && a.href`)
      )
      if (!next) inconclusive('INCONCLUSIVE no second lesson in playlist')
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

main().catch((problem) => {
  console.error(problem)
  process.exitCode = 1
})
