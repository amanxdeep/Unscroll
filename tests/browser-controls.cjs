// Real Firefox integration, not a mock. The local test profile is disposable.
const assert = require('node:assert/strict')
const { once } = require('node:events')
const http = require('node:http')
const { By } = require('selenium-webdriver')
const profile = require('./profile.cjs')
const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  if (url.pathname === '/media') {
    const length = 16 * 8000
    const wav = Buffer.alloc(length + 44, 128)
    wav.write('RIFF')
    wav.writeUInt32LE(length + 36, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(8000, 24)
    wav.writeUInt32LE(8000, 28)
    wav.writeUInt16LE(1, 32)
    wav.writeUInt16LE(8, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(length, 40)
    response.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': wav.length })
    return response.end(wav)
  }
  response.setHeader('Content-Type', 'text/html; charset=utf-8')
  response.end(
    '<!doctype html><meta charset=utf-8><title>Unscroll fixture</title>' +
      (url.pathname === '/shorts/test'
        ? '<video autoplay controls src="/media"></video>'
        : '<a href="/shorts/test">Open Short</a>')
  )
})
async function exercisePage() {
  const get = (selector) => document.querySelector(selector)
  async function until(check, timeout = 40000) {
    const deadline = Date.now() + timeout
    while (!check()) {
      if (Date.now() > deadline) throw Error('Timeout waiting for ' + check)
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  if (location.pathname === '/settings.html') {
    await until(() => get('#private-access').textContent.includes('enabled'))
    if (get('#intentional').options.length !== 10) throw Error('Missing limit options')
    for (const button of document.querySelectorAll('button[aria-label]'))
      if (!button.ariaLabel.includes(button.textContent.trim())) throw Error('Accessible name excludes label')
    get('#direct').value = '2'
    get('#direct').dispatchEvent(new Event('change'))
    get('#intentional').value = '2'
    get('button[type=submit]').click()
    await until(() => get('.pending').textContent.includes('2 minutes'))
    await until(() => !get('.cancel').disabled)
    await browser.runtime.sendMessage({ type: 'setLimit', bucket: 'intentional', minutes: 3 })
    await until(() => get('.pending').textContent.includes('3 minutes'))
    get('.cancel').click()
    await until(() => get('.cancel').hidden)
    if (get('#direct').value !== '2') throw Error('Lost unsaved direct limit')
    return 'settings'
  }
  await until(() => get('#daily').textContent.includes('Unique Shorts'))
  if (!(await browser.storage.session.get('historyOpen')).historyOpen) {
    let submitted = false
    const onSubmission = (changes) => {
      if (changes.historySubmitting?.newValue === true) submitted = true
    }
    browser.storage.session.onChanged.addListener(onSubmission)
    await browser.storage.session.set({ historyOpen: true })
    try {
      // The observer's refresh deadline starts when the other tab submits.
      await until(() => submitted, 85000)
      await until(() => get('#daily').textContent.includes('No normal-window'))
      get('#older').click()
      if (!get('#older').hidden || get('#daily').textContent.includes('Unique Shorts'))
        throw Error('Stale history after deletion')
      await browser.storage.session.set({ historyObserverResult: 'cleared' })
    } catch (error) {
      await browser.storage.session.set({ historyObserverResult: String(error) })
    } finally {
      browser.storage.session.onChanged.removeListener(onSubmission)
    }
    return
  }
  get('#begin-clear').click()
  await until(() => !get('#clear-form').hidden)
  if (!get('#clear-final').disabled) throw Error('Early deletion enabled')
  get('#clear-cancel').click()
  await until(() => get('#clear-form').hidden)
  const start = Date.now()
  get('#begin-clear').click()
  await until(() => !get('#clear-form').hidden)
  await until(() => !get('#clear-phrase').disabled)
  if (Date.now() - start < 30000) throw Error('Deletion wait too short')
  get('#clear-phrase').value = 'DELETE MY HISTORY'
  get('#clear-phrase').dispatchEvent(new Event('input'))
  if (!get('#clear-final').disabled) throw Error('Missing final confirmation')
  get('#clear-confirm').click()
  if (get('#clear-final').disabled)
    throw Error('Deletion stayed disabled after checking confirmation: ' + get('#history-status').textContent)
  get('#clear-final').click()
  await browser.storage.session.set({ historySubmitting: true })
  try {
    await until(() => get('#daily').textContent.includes('No normal-window'))
  } catch (error) {
    throw Error(
      'History did not clear after submission: ' +
        JSON.stringify({
          status: get('#history-status').textContent,
          confirmationOpen: !get('#clear-form').hidden,
          submitDisabled: get('#clear-final').disabled,
          preparedRequests: (await browser.storage.session.get('clearRequests')).clearRequests,
          remainingDays: Object.keys(await browser.storage.local.get(null)).filter((key) =>
            key.startsWith('history:')
          ).length
        }),
      { cause: error }
    )
  }
  return 'history'
}
async function run() {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  try {
    await profile(0, async ({ driver, page, install, lab }) => {
      await install(origin, true, undefined, exercisePage)
      const js = (source) => driver.executeScript('return ' + source)
      const click = (label) => driver.findElement(By.xpath('//button[text()="' + label + '"]')).click()
      const heading = () => js('document.querySelector("#unscroll-gate[open] h2")?.textContent')
      const prompt = (title, ms = 10000) =>
        driver.wait(async () => (await heading()) === title, ms, 'Expected ' + title)
      async function exercise(name) {
        await lab({ openPage: name + '.html' })
        const result = await driver.wait(
          async () => {
            const value = (await lab()).session.pageResult
            return value && (name === 'settings' || value !== 'settings') && value
          },
          name === 'history' ? 85000 : 50000,
          'Expected ' + name
        )
        assert.equal(result, name)
      }
      await exercise('settings')
      const limits = (await lab()).local
      assert.equal(limits.intentional, 60)
      assert.deepEqual(limits.pendingLimits, {})
      console.log('PASS F03 pending increase and cancellation through settings UI')
      await lab({ settings: { intentional: 60, views: 1, nextWarning: 2 } })
      await driver.switchTo().newWindow('tab')
      const playTab = await driver.getWindowHandle()
      await driver.get(origin + '/shorts/missing')
      await prompt('Unable to find the player. Protection may be incomplete.', 15000)
      assert.equal(await js('document.querySelector("#unscroll-gate button").textContent'), 'Go Back')
      console.log('PASS E03 missing player warns and keeps the Short blocked')
      await driver.get(origin + '/start')
      await driver.findElement(By.linkText('Open Short')).click()
      await prompt('Play this Short?')
      await click('Play')
      await prompt('Take a moment', 12000)
      assert.equal(await js('document.querySelector("video").paused'), true)
      assert.equal(await js('document.activeElement.textContent'), 'Return to Strict Mode')
      const resume = await driver.findElement(By.xpath('//button[text()="Continue watching"]'))
      assert.equal(await resume.isEnabled(), false)
      await driver.wait(() => resume.isEnabled(), 8000)
      await resume.click()
      await driver.wait(() => js('!document.querySelector("video").paused'), 5000)
      console.log('PASS F11/F12 warning pauses and requires delayed explicit continuation')
      await driver.get(origin + '/start')
      await driver.switchTo().window(page)
      await lab({ settings: { intentional: 60, views: 2, nextWarning: 3 } })
      await driver.switchTo().window(playTab)
      await driver.findElement(By.linkText('Open Short')).click()
      await prompt('Play this Short?')
      await click('Play')
      await prompt('Take a moment', 12000)
      await prompt('Intentional Mode required', 35000)
      assert.equal(await js('document.querySelector("video").paused'), true)
      await driver.switchTo().window(page)
      const after = await lab()
      assert.equal(after.session.active, false)
      assert.equal(after.local.views, 3)
      console.log('PASS F12 unanswered warning restores Strict after 30 seconds')
      await lab({ openPage: 'history.html' })
      await driver.wait(async () => (await lab()).session.historyOpen, 5000)
      await exercise('history')
      const observerResult = await driver.wait(
        async () => (await lab()).session.historyObserverResult,
        45000,
        'Expected the other history tab to refresh after deletion'
      )
      assert.equal(observerResult, 'cleared')
      const cleared = (await lab()).local
      assert.ok(Object.keys(after.local).some((key) => key.startsWith('history:')))
      assert.deepEqual(
        cleared,
        Object.fromEntries(Object.entries(after.local).filter(([key]) => !key.startsWith('history:')))
      )
      console.log('PASS F16 history deletion after 30 seconds preserves all other data')
    })
  } finally {
    server.close()
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
