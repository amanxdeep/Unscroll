const assert = require('node:assert/strict')
const http = require('node:http')
const { By } = require('selenium-webdriver')
const profile = require('./profile.cjs')

// Runs in a background tab containing the actual extension Settings page in the disposable profile.
async function checkPopup() {
  const exit = document.getElementById('exit')
  for (let i = 0; i < 50 && exit.hidden; i++) await new Promise((resolve) => setTimeout(resolve, 100))
  if (!document.getElementById('begin') && !exit.hidden && document.getElementById('settings')) {
    exit.click()
    await browser.storage.session.set({ popupExit: true })
  }
}
async function exerciseSettings() {
  const get = (id) => document.getElementById(id)
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  while (get('begin').hidden) await wait(100)
  if (!document.querySelector('main h1')) throw Error('Missing settings heading')
  if (get('advanced').open || get('intentional-options').open) throw Error('Unexpected open section')
  get('advanced').querySelector('summary').click()
  get('intentional-options').querySelector('summary').click()
  get('begin').click()
  if (get('activation').querySelector('h3')?.textContent !== 'Check all three boxes first')
    throw Error('Missing checklist instruction')
  if (document.activeElement.type !== 'checkbox') throw Error('Checklist lacks focus')
  const checks = document.querySelectorAll('input[type=checkbox]')
  for (const box of checks) box.click()
  checks[0].click()
  const locked = get('phrase').disabled && get('confirm').disabled
  const start = Date.now()
  checks[0].click()
  while (get('phrase').disabled) await wait(100)
  const elapsed = Date.now() - start
  function type(value) {
    get('phrase').value = value
    get('phrase').dispatchEvent(new Event('input'))
  }
  type('I choose to watch shorts')
  const denied = get('confirm').disabled
  type('I CHOOSE TO WATCH SHORTS')
  await browser.storage.session.set({ locked, elapsed, denied })
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return
    const start = Date.now()
    for (let i = 0; i < 30; i++) {
      const alarm = await browser.alarms.get('restore-strict')
      if (alarm) {
        await browser.storage.session.set({ delay: alarm.scheduledTime - start })
        return
      }
      await wait(50)
    }
  })
  get('confirm').click()
}

const server = http.createServer((_req, res) => {
  res.setHeader('Content-Type', 'text/html')
  res.end(`<!doctype html><body><a href="/shorts/example">Open</a>
    <div id="player"><video></video><button id="full" onclick="this.parentNode.requestFullscreen()">Full</button></div>
    <script>
      const canvas=document.createElement('canvas')
      document.querySelector('video').srcObject=canvas.captureStream(10)
      setInterval(()=>canvas.getContext('2d').fillRect(0,0,10,10),100)
    </script>`)
})

server.listen(0, '127.0.0.1', async () => {
  const origin = 'http://127.0.0.1:' + server.address().port
  try {
    await profile(0, async ({ driver, page, install, lab }) => {
      const visit = (path) => driver.get(origin + path)
      const click = (id) => driver.findElement(By.id(id)).click()
      const until = (expression) =>
        driver.wait(() => driver.executeScript('return ' + expression), 8000, expression)
      const switchTo = (id) => driver.switchTo().window(id)
      await install(origin, true, checkPopup, exerciseSettings)
      assert.ok(!(await lab()).session.active)
      await driver.switchTo().newWindow('tab')
      const results = await driver.getWindowHandle()
      await visit('/results?search_query=lesson')
      await switchTo(page)
      await lab({ openPage: 'settings.html' })
      await driver.wait(async () => (await lab()).session.active, 35000, 'Settings entry')
      const { session, local } = await lab()
      assert.ok(session.locked && session.denied && session.elapsed >= 15000)
      assert.equal(local.intentional, 60)
      assert.equal(local.direct, 300)
      console.log('PASS Strict startup, actual settings checklist, wait and exact phrase')
      await switchTo(results)
      await until('document.documentElement.dataset.unscrollReveal === "search"')
      await visit('/')
      await until('document.documentElement.dataset.unscrollReveal === "home"')
      await driver.switchTo().newWindow('tab')
      const clip = await driver.getWindowHandle()
      await visit('/start')
      await driver.findElement(By.linkText('Open')).click()
      await until('document.querySelector("h2")?.textContent === "Play this Short?"')
      await driver.findElement(By.xpath('//button[text()="Play"]')).click()
      await until('document.querySelector("video").currentTime > 0.5')
      await click('full')
      await until('document.fullscreenElement?.contains(document.querySelector("#unscroll-exit")) === true')
      await click('unscroll-exit')
      await until(
        'document.querySelector("video").paused && document.querySelector("h2")?.textContent === "Intentional Mode required"'
      )
      await switchTo(results)
      await until(
        '!document.querySelector("#unscroll-reveal") && !document.documentElement.hasAttribute("data-unscroll-reveal")'
      )
      await switchTo(page)
      const stopped = await lab()
      assert.equal(stopped.session.active, false)
      assert.ok(stopped.local.intentional < 60 && stopped.local.direct === 300)
      console.log('PASS fullscreen exit stops playback and clears revealed results across tabs')
      await lab({ settings: { intentional: 50 } })
      await switchTo(clip)
      await until('document.querySelector("h2")?.textContent === "Play this Short?"')
      await driver.close()
      await switchTo(results)
      await driver.close()
      await switchTo(page)
      assert.equal((await lab()).session.active, true)
      const settingsTab = (await driver.getAllWindowHandles()).find((handle) => handle !== page)
      await switchTo(settingsTab)
      await driver.sleep(2000)
      await switchTo(page)
      const { delay } = (await lab()).session
      assert.ok(Math.abs(delay - 300000) < 5000, 'Expected five-minute timeout, got ' + delay)
      await driver.wait(async () => !(await lab()).alarm, 5000, 'Foreground did not cancel timeout')
      await lab({ expire: true })
      await driver.wait(async () => !(await lab()).session.active, 5000, 'Alarm exit')
      await lab({ settings: { intentional: 50 } })
      await lab({ popup: true })
      await driver.wait(
        async () => {
          const { session } = await lab()
          return session.popupExit && !session.active
        },
        10000,
        'Popup exit'
      )
      console.log('PASS toolbar popup has Settings and one-click exit without entry')
      await lab({ settings: { intentional: 50 } })
      const restarted = await lab({ restart: true })
      assert.ok(!restarted.session.active)
      assert.equal(restarted.local.intentional, 50)
      await lab({ settings: { intentional: 50 } })
      await driver.close()
      await switchTo(settingsTab)
      await driver.sleep(1000)
      await visit('/lab')
      assert.equal((await lab()).session.active, false)
      console.log('PASS alarm, session reset with preserved balance and closing last YouTube tab')
    })
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  } finally {
    server.close()
  }
})
