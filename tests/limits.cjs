// Run after npm run build against an isolated, headless Firefox profile.
const assert = require('node:assert/strict')
const { once } = require('node:events')
const http = require('node:http')
const { By } = require('selenium-webdriver')
const profile = require('./profile.cjs')

const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  if (url.pathname === '/media') {
    const samples = Number(url.searchParams.get('seconds')) * 8000
    const wav = Buffer.alloc(samples + 44, 128)
    wav.write('RIFF')
    wav.writeUInt32LE(samples + 36, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(8000, 24)
    wav.writeUInt32LE(8000, 28)
    wav.writeUInt16LE(1, 32)
    wav.writeUInt16LE(8, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(samples, 40)
    response.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': wav.length })
    return response.end(wav)
  }
  response.setHeader('Content-Type', 'text/html; charset=utf-8')
  const route = url.pathname.startsWith('/shorts/')
  const live = url.searchParams.has('live')
  const seconds = url.searchParams.get('seconds') ?? 45
  response.end(`<!doctype html><meta charset="utf-8"><title>${route ? 'Fixture Short' : 'Fixture page'}</title>
    ${route ? `<video autoplay controls ${live ? '' : `src="/media?seconds=${seconds}"`}></video>` : ''}
    <a href="/shorts/${url.searchParams.has('private') ? 'private-intentional' : 'normal-intentional'}?seconds=${seconds}">Open Short</a>
    ${
      route
        ? `<script>
      const video = document.querySelector('video')
      window.starts = 0
      video.onplaying = () => window.starts++
      ${
        live
          ? `const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        video.srcObject = canvas.captureStream(12)
        setInterval(() => {
          ctx.fillStyle = ctx.fillStyle === '#000000' ? 'white' : 'black'
          ctx.fillRect(0, 0, 20, 20)
        }, 80)`
          : ''
      }
      </script>`
        : ''
    }`)
})

async function run() {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const watch = 'Watch this one Short?'
  const play = 'Play this Short?'
  const exhausted = 'That’s enough for today.'
  try {
    await profile(0, async ({ install, lab }) => {
      await install(origin, false)
      const status = await lab()
      assert.equal(status.allowed, false)
      assert.equal(status.badge, '!')
      console.log('PASS private access disabled shows permission notice')
    })

    await profile(0, async ({ driver, page, install, lab }) => {
      const js = (script) => driver.executeScript(`return ${script}`)
      const visit = (route) => driver.get(origin + route)
      const click = (label) => driver.findElement(By.xpath(`//button[text()="${label}"]`)).click()
      const heading = () => js('document.querySelector("#unscroll-gate[open] h2")?.textContent')
      const prompt = (title) =>
        driver.wait(async () => (await heading()) === title, 12000, `Expected ${title}`)
      const paused = () => js('document.querySelector("video").paused')
      const noPlayback = () =>
        js(
          'window.starts === 0 && document.querySelector("video").paused && document.querySelector("video").muted'
        )
      const start = async (label) => {
        await click(label)
        await driver.wait(async () => !(await paused()), 5000, 'Playback did not begin')
      }
      const pause = () =>
        js(`new Promise(resolve => {
          const video = document.querySelector('video')
          if (video.paused) return resolve(true)
          video.addEventListener('pause', () => resolve(true), { once: true })
          video.pause()
        })`)
      const played = (seconds) =>
        driver.wait(
          () => js(`document.querySelector("video").currentTime >= ${seconds}`),
          7000,
          'Playback did not advance'
        )
      const link = () => driver.findElement(By.linkText('Open Short')).click()
      const switchTo = (handle) => driver.switchTo().window(handle)
      const status = async () => {
        await switchTo(page)
        return (await lab()).local
      }
      const charge = async (handle, route, title, label) => {
        await switchTo(handle)
        await visit(route)
        if (title === play) await link()
        await prompt(title)
        assert.equal(await noPlayback(), true)
        await start(label)
        await played(3.5)
        await pause()
        return status()
      }

      await install(origin, true)
      let state = await lab({ settings: { direct: 60, intentional: 60, nextWarning: 5, autoplay: false } })
      assert.equal(state.allowed, true)
      assert.equal(state.badge, '')
      await driver.switchTo().newWindow('tab')
      const normal = await driver.getWindowHandle()
      await visit('/shorts/edge?seconds=90')
      await prompt(watch)
      assert.equal(await noPlayback(), true)
      await visit('/shorts/edge?seconds=91')
      await prompt('This Short is too long for today’s limit.')
      assert.equal(await noPlayback(), true)
      assert.equal((await status()).direct, 60)
      console.log('PASS duration checked before consent at 90 and 91 seconds')

      await lab({ open: origin + '/shorts/private-direct' })
      const privateWindow = await driver.wait(
        async () =>
          (await driver.getAllWindowHandles()).find((handle) => handle !== page && handle !== normal),
        6000,
        'Private window did not open'
      )
      const normalDirect = await charge(normal, '/shorts/normal-direct', watch, 'Watch')
      assert.ok(normalDirect.direct < 59 && normalDirect.direct > 50)
      assert.equal(normalDirect.intentional, 60)
      assert.equal(normalDirect.views ?? 0, 0)
      const privateDirect = await charge(privateWindow, '/shorts/private-direct', watch, 'Watch')
      assert.ok(privateDirect.direct < normalDirect.direct - 1 && privateDirect.direct > 45)
      assert.equal(privateDirect.intentional, 60)
      assert.equal(privateDirect.views ?? 0, 0)
      const normalIntentional = await charge(normal, '/start', play, 'Play')
      assert.equal(normalIntentional.direct, privateDirect.direct)
      assert.ok(normalIntentional.intentional < 59 && normalIntentional.intentional > 50)
      assert.equal(normalIntentional.views, 1)
      const privateIntentional = await charge(privateWindow, '/start?private', play, 'Play')
      assert.equal(privateIntentional.direct, privateDirect.direct)
      assert.ok(
        privateIntentional.intentional < normalIntentional.intentional - 1 &&
          privateIntentional.intentional > 45
      )
      assert.equal(privateIntentional.views, 2)

      await lab({ settings: { direct: 1, intentional: 1 } })
      await switchTo(normal)
      await visit('/shorts/live?live')
      await prompt(watch)
      assert.equal(await js('Number.isFinite(document.querySelector("video").duration)'), false)
      assert.equal(await noPlayback(), true)
      await start('Watch')
      await played(1)
      await pause()
      const pauseStarted = Date.now()
      await driver.wait(() => Date.now() - pauseStarted >= 3000, 4500)
      assert.equal(await paused(), true)
      if ((await heading()) === 'Playback paused') await start('Play')
      else await js('document.querySelector("video").play()')
      await driver.wait(
        async () => (await heading()) === exhausted,
        35000,
        'Unknown-duration Short exceeded the grace cap'
      )
      assert.equal(await paused(), true)
      const playedSeconds = await js('document.querySelector("video").currentTime')
      assert.ok(playedSeconds >= 30 && playedSeconds < 32, `Stopped at ${playedSeconds}s`)
      const elapsed = (await status()).directOverrun
      assert.equal((await lab()).session.active, true, 'Direct expiry changed mode')
      assert.ok(elapsed >= 30 && elapsed < 31, `Recorded ${elapsed}s of overrun`)
      console.log('PASS unknown-duration Short gets at most 30 seconds of grace and paused time is excluded')

      await switchTo(privateWindow)
      await visit('/shorts/private-exhausted')
      await prompt(exhausted)
      assert.equal(await noPlayback(), true)
      await switchTo(page)
      await lab({ settings: { direct: 300 } })
      await switchTo(normal)
      await prompt(watch)
      assert.equal(await paused(), true)
      await switchTo(page)
      await lab({ settings: { direct: 0 } })
      await switchTo(privateWindow)
      await prompt(exhausted)
      console.log('PASS restored allowance requires fresh consent on the stopped clip')
      await visit('/start?private&seconds=5')
      await link()
      await prompt(play)
      await start('Play')
      await driver.wait(() => paused(), 10000, 'Intentional clip did not stop')
      await driver.close()
      await switchTo(normal)
      await visit('/start')
      await link()
      await prompt(exhausted)
      assert.equal(await noPlayback(), true)
      await switchTo(page)
      state = await lab()
      assert.equal(state.local.direct, 0)
      assert.equal(state.local.intentional, 0)
      assert.equal(state.local.views, 3)
      assert.equal(state.session.active, false)
      const history = Object.fromEntries(
        Object.entries(state.local).filter(([key]) => key.startsWith('history:'))
      )
      assert.ok(Object.keys(history).length, 'Normal-window viewing creates history')
      assert.doesNotMatch(
        JSON.stringify(history),
        /private-(direct|intentional|exhausted)|Fixture Short|\/shorts\//
      )
      assert.doesNotMatch(
        JSON.stringify(state.session),
        /private-(direct|intentional|exhausted)|Fixture Short|\/shorts\//
      )
      console.log(
        'PASS both limits and Intentional views are shared; private activity leaves no stored identifiers or history'
      )
      await lab({ settings: { direct: 6 } })
      await switchTo(normal)
      await visit('/shorts/refill?seconds=15')
      await prompt(watch)
      await start('Watch')
      await played(0.5)
      assert.equal(await js('document.querySelector("#unscroll-warning")!==null'), true)
      await switchTo(page)
      await lab({ settings: { matureDirect: true } })
      await switchTo(normal)
      await prompt('Playback paused')
      await start('Play')
      await played(3)
      assert.equal(await js('document.querySelector("#unscroll-warning")===null'), true)
      assert.ok((await status()).direct > 50)
      console.log('PASS a matured increase reaches the resumed player')
    })
  } finally {
    server.close()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
