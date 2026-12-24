// Firefox's real autoplay policy and navigation, against a loopback fixture.
const http = require('node:http')
const assert = require('node:assert/strict')
const { By, Key } = require('selenium-webdriver')
const profile = require('./profile.cjs')

function silence(seconds) {
  const bytes = 8000 * seconds
  const buffer = Buffer.alloc(bytes + 44, 128)
  buffer.write('RIFF')
  buffer.writeUInt32LE(bytes + 36, 4)
  buffer.write('WAVEfmt ', 8)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(8000, 24)
  buffer.writeUInt32LE(8000, 28)
  buffer.writeUInt16LE(1, 32)
  buffer.writeUInt16LE(8, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(bytes, 40)
  return buffer
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  if (url.pathname === '/media') {
    const data = silence(url.searchParams.has('long') ? 91 : Number(url.searchParams.get('duration') ?? 90))
    res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': data.length })
    return res.end(data)
  }
  if (url.pathname === '/redirect') {
    const proof = url.searchParams.has('proof') ? '&proof' : ''
    res.writeHead(302, { Location: '/watch?v=a&duration=8' + proof })
    return res.end()
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  const media = url.pathname.startsWith('/shorts') || url.pathname === '/watch'
  const link = '/shorts/a?duration=8'
  res.end(`<!doctype html><meta charset="utf-8">
    ${url.searchParams.has('proof') ? '<link rel="canonical" href="/shorts/a">' : ''}
    <a href="${link}" target="_blank">New tab</a>
    <a href="${link}">Same tab</a>
    <a href="${link}" rel="noreferrer">No referrer</a>
    <a href="${link}" rel="noreferrer" target="_blank">New tab no referrer</a>
    <a href="/watch?v=b" target="_blank" rel="opener">Open regular video</a>
    ${media ? `<video autoplay controls src="/media${url.search}"></video>` : ''}
    <script>
      window.starts = 0
      window.advances = 0
      const video = document.querySelector('video')
      if (video) {
        // A seek can fire playing again without a new play request.
        video.onplay = () => { if (!video.paused) window.starts++ }
        if (new URLSearchParams(location.search).has('list')) {
          video.onended = () => {
            history.pushState({}, '', '/watch?v=next&list=course')
            document.dispatchEvent(new Event('yt-navigate-finish'))
            video.src = '/media?duration=8'
            window.advances++
          }
        }
      }
    </script>`)
})

const watch = 'Watch this one Short?'
const play = 'Play this Short?'
const paused = 'Playback paused'
const blocked = 'Intentional Mode required'
const end = 'End of Short'

async function run(origin, pref) {
  await profile(pref, async ({ driver, page, install, lab }) => {
    await install(origin, false)
    const visit = (route) => driver.get(origin + route)
    const js = (script) => driver.executeScript('return ' + script)
    const title = () => js('document.querySelector("#unscroll-gate[open] h2")?.textContent')
    async function prompt(expected, starts = 0) {
      await driver
        .wait(async () => (await title()) === expected, 8000, 'Expected ' + expected)
        .catch(async (err) => {
          console.error('Got', await title(), await driver.getCurrentUrl(), await js('document.referrer'))
          throw err
        })
      assert.deepEqual(await js('[document.querySelector("video").paused,window.starts]'), [true, starts])
      if (!starts) assert.equal(await js('document.querySelector("video").muted'), true)
    }
    const click = (label) => driver.findElement(By.xpath('//button[text()="' + label + '"]')).click()
    const link = (label) => driver.findElement(By.linkText(label)).click()
    const playing = (starts = 1) =>
      driver.wait(
        () =>
          js(
            `window.starts === ${starts} && !document.querySelector("video").paused && !document.querySelector("video").muted`
          ),
        6000,
        'Expected playback'
      )
    const noGate = () => js('!document.querySelector("#unscroll-gate")')
    const seekEnd = () =>
      driver.executeScript(
        'document.querySelector("video").currentTime=document.querySelector("video").duration-.05'
      )
    const numbers = ({ local }) => [local.direct, local.intentional]
    async function settings(values = {}) {
      await visit('/lab')
      return lab({ settings: { direct: 60, ...values } })
    }
    async function openTab(label) {
      const handles = await driver.getAllWindowHandles()
      await link(label)
      const child = await driver.wait(
        async () => (await driver.getAllWindowHandles()).find((id) => !handles.includes(id)),
        5000
      )
      await driver.switchTo().window(child)
      return child
    }
    async function returnToPage() {
      await driver.close()
      await driver.switchTo().window(page)
    }
    const results = '/results?search_query=shorts'
    const comments = '/watch?v=regular&duration=8#comments'

    if (pref === 0) {
      await settings()
      await visit('/shorts/a?duration=8')
      await prompt(watch)
      await driver.executeScript(`
        const original=document.querySelector('video')
        const replacement=original.cloneNode()
        replacement.autoplay=false
        replacement.controls=true
        const inactive=document.createElement('div')
        inactive.id='movie_player'
        original.before(inactive)
        inactive.append(original)
        const active=document.createElement('div')
        active.id='shorts-player'
        inactive.before(active)
        active.append(replacement)
        replacement.onplay=()=>{if(!replacement.paused)window.starts++}
      `)
      await driver.wait(() => js('document.querySelector("video").readyState>0'), 5000)
      await click('Watch')
      await playing()
      assert.equal(await js('document.querySelectorAll("video")[1].paused'), true)
      console.log('PASS Watch selects the active replacement player')
      await driver.executeScript(`
        const current=document.querySelector('video')
        window.detached=current
        const next=current.cloneNode()
        next.autoplay=true
        current.replaceWith(next)
      `)
      await driver.wait(async () => (await title()) === paused, 5000, 'Replacement requires Play')
      await driver.wait(
        () => js('document.querySelector("video").readyState >= 3'),
        5000,
        'Replacement ready'
      )
      assert.ok(await js('window.detached.paused && document.querySelector("video").paused'))
      await click('Play')
      await driver
        .wait(() => js('!document.querySelector("video").paused'), 5000, 'Replacement resumed')
        .catch(async (error) => {
          console.error(
            'Replacement state',
            await title(),
            await js(
              'Array.from(document.querySelectorAll("video"),v=>[v.readyState,v.paused,v.currentTime,v.duration,v.error?.message,v.muted])'
            ),
            await js('document.hidden')
          )
          throw error
        })
      await driver.executeScript('document.querySelector("video").src="/media?duration=7"')
      await driver.wait(async () => (await title()) === paused, 5000, 'Reused player requires Play')
      assert.equal(await js('document.querySelector("video").paused'), true)
      console.log('PASS replacement and source reuse stop playback until Play')
      await visit('/shorts/a?duration=12')
      await prompt(watch)
      await driver.executeScript('document.querySelector("video").muted = false')
      await driver.wait(
        () => js('document.querySelector("video").muted'),
        3000,
        'Site cleared mute before consent'
      )
      await click('Watch')
      await playing()
      for (const event of [
        'new WheelEvent("wheel",{cancelable:true})',
        'new Event("touchmove",{cancelable:true})',
        'new KeyboardEvent("keydown",{key:"N",shiftKey:true,cancelable:true})',
        ...['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].map(
          (key) => `new KeyboardEvent("keydown",{key:"${key}",cancelable:true})`
        )
      ])
        assert.equal(await js(`window.dispatchEvent(${event})`), false)
      assert.equal(new URL(await driver.getCurrentUrl()).pathname, '/shorts/a')
      await seekEnd()
      await prompt(end, 1)
      assert.deepEqual(
        await js('Array.from(document.querySelectorAll("#unscroll-gate button"), b=>b.textContent)'),
        ['Replay']
      )
      await click('Replay')
      await playing(2)

      await settings()
      await visit('/shorts/a?duration=8')
      await prompt(watch)
      await driver.navigate().refresh()
      await prompt(watch)
      await visit('/outside')
      await driver.navigate().back()
      await prompt(watch)
      await visit('/lab')
      assert.equal((await lab()).local.direct, 60)
      await driver.switchTo().newWindow('tab')
      await visit('/shorts/a?duration=8')
      await prompt(watch)
      await click('Watch')
      await playing()
      await returnToPage()
      const open = await driver.getAllWindowHandles()
      await lab({ restore: true })
      const restored = await driver.wait(
        async () => (await driver.getAllWindowHandles()).find((id) => !open.includes(id)),
        5000
      )
      await driver.switchTo().window(restored)
      await prompt(watch)
      await returnToPage()
      await settings({ direct: 0 })
      await visit('/shorts/a?duration=8')
      await prompt('That’s enough for today.')
      console.log('PASS M1.4 consent on open, reload, Back and tab restore; zero balance stops')

      await settings()
      await visit('/shorts/b?long')
      await prompt('This Short is too long for today’s limit.')
      await visit('/watch?v=a&proof')
      await prompt(watch)
      await visit('/watch?v=a')
      await playing()
      assert.equal(await noGate(), true)
      await visit('/redirect?proof')
      await prompt(watch)
      await visit('/redirect')
      await playing()
      assert.equal(await noGate(), true)
      await visit('/watch?v=late&duration=8')
      await playing()
      await driver.executeScript(`
        const proof=document.createElement('link')
        proof.rel='canonical'
        proof.href='/shorts/other'
        document.head.append(proof)
        document.dispatchEvent(new Event('yt-page-data-updated'))
      `)
      assert.equal(await noGate(), true)
      await driver.executeScript("document.querySelector('link[rel=canonical]').href='/shorts/late'")
      await prompt(watch, 1)
      assert.equal(
        await js('document.querySelector("video").paused && document.querySelector("video").muted'),
        true
      )
      assert.equal(await js('document.activeElement.id'), 'unscroll-heading')
      assert.equal(
        await js(
          'document.activeElement.dispatchEvent(new WheelEvent("wheel",{bubbles:true,cancelable:true}))'
        ),
        true
      )
      const tab = () => driver.actions().sendKeys(Key.TAB).perform()
      await tab()
      assert.equal(await js('document.activeElement.textContent'), 'Go Back')
      assert.equal(await js('getComputedStyle(document.activeElement).outlineWidth'), '3px')
      await tab()
      assert.equal(await js('document.activeElement.textContent'), 'Watch')
      await driver.executeScript(`
        document.querySelector('link[rel=canonical]').href='/watch?v=late'
        document.dispatchEvent(new Event('yt-page-data-updated'))
        document.querySelector('video').play().catch(()=>{})
      `)
      await driver.sleep(250)
      assert.equal(await title(), watch)
      assert.equal(await js('document.querySelector("video").paused'), true)
      await driver.executeScript(`
        history.pushState({},'', '/watch?v=lesson')
        document.dispatchEvent(new Event('yt-navigate-finish'))
        document.querySelector('video').play()
      `)
      await driver.wait(
        async () => (await noGate()) && (await js('!document.querySelector("video").paused')),
        5000
      )
      console.log('PASS late evidence, sticky proof, regular navigation and keyboard focus')
      await visit('/watch?v=regular')
      console.log('PASS M1.2 fixture regular and canonical-proven /watch, including local redirects')

      await openTab('New tab')
      await prompt(blocked)
      await returnToPage()
      await link('Same tab')
      await prompt(blocked)

      await visit(results)
      await openTab('Open regular video')
      await visit('/shorts/a?duration=8')
      await prompt(watch)
      await returnToPage()
      await openTab('New tab')
      await prompt(blocked)
      const child = await driver.getWindowHandle()
      await driver.switchTo().window(page)
      await driver.close()
      await driver.switchTo().window(child)
      await visit('/shorts/a?duration=8')
      await prompt(watch)
      console.log('PASS M1.1 fixture internal same/new-tab blocking and stale-opener direct consent')
      // Keep the survivor as the primary tab for the remaining cases.
    }

    for (const source of [results, comments]) {
      // A stale M1 autoplay preference must never bypass Q01.
      await settings({ intentional: 60, autoplay: true })
      await visit(source)
      await link('Same tab')
      await prompt(play)
      await click('Play')
      await playing()
      if (pref === 0 && source === results) {
        await seekEnd()
        await prompt(end, 1)
        await click('Back to Search')
        assert.equal(await driver.getCurrentUrl(), origin + results)
      }
      if (pref === 0 && source === comments) {
        await seekEnd()
        await prompt(end, 1)
        await click('Back to the previous page')
        assert.equal(await driver.getCurrentUrl(), origin + comments)
      }
    }
    console.log('PASS Q01 manual Play even with legacy autoplay enabled, Firefox pref', pref)

    if (pref === 0) {
      await settings({ intentional: 60, autoplay: false })
      await visit(results)
      await link('Same tab')
      await prompt(play)
      await click('Play')
      await playing()
      const active = await driver.getWindowHandle()
      await driver.switchTo().newWindow('tab')
      await visit('/lab')
      await driver.close()
      await driver.switchTo().window(active)
      await prompt(paused, 1)
      await click('Play')
      await playing(2)
      console.log('PASS M1.6 Play required after returning to a previously playing tab')
      for (const label of ['No referrer', 'New tab no referrer']) {
        const previous = await driver.getWindowHandle()
        await visit(results)
        if (label.startsWith('New tab')) await openTab(label)
        else await link(label)
        await prompt(play)
        if (label.startsWith('New tab')) {
          await driver.close()
          await driver.switchTo().window(previous)
        }
      }
      await visit(comments)
      const previous = await driver.getWindowHandle()
      await openTab('New tab')
      await prompt(play)
      await click('Go Back')
      await driver.wait(async () => (await driver.getCurrentUrl()) === origin + '/', 5000)
      await driver.close()
      await driver.switchTo().window(previous)

      await visit(results)
      await openTab('New tab')
      await prompt(play)
      await click('Play')
      await playing()
      await seekEnd()
      await prompt(end, 1)
      await click('Back to Search')
      await driver.wait(
        async () => (await driver.getCurrentUrl()) === origin + results,
        5000,
        'New tab lost original search'
      )
      await driver.close()
      await driver.switchTo().window(previous)
      console.log('PASS Back to Search in a new tab')
      const before = numbers(await settings({ intentional: 60 }))
      await visit('/watch?v=course&list=course&duration=2')
      await playing()
      await seekEnd()
      await driver.wait(() => js('window.advances === 1 && window.starts === 2'), 6000)
      assert.equal(await noGate(), true)
      await visit('/lab')
      assert.deepEqual(numbers(await lab()), before)
      console.log('PASS M1.5 input guard, Replay, return controls, homepage fallback and course advancement')
    }
  })
}

async function main() {
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const origin = 'http://127.0.0.1:' + server.address().port
    for (const pref of [0, 5]) await run(origin, pref)
  } finally {
    server.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
