// Targeted Firefox regression checks for UA-01..UA-07, UA-09, UA-10 using disposable profiles.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const { once } = require('node:events')
const { Builder, By, Key } = require('selenium-webdriver')
const { Command } = require('selenium-webdriver/lib/command')
const firefox = require('selenium-webdriver/firefox')

const dist = path.resolve('dist')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml'
}

function makeDriver() {
  const options = new firefox.Options()
    .addArguments('-headless')
    .setPreference('media.volume_scale', '0.0')
    .setPreference('media.autoplay.default', 0)
    .setPreference('media.autoplay.blocking_policy', 0)
  if (process.env.FIREFOX_BINARY) options.setBinary(process.env.FIREFOX_BINARY)
  return new Builder().forBrowser('firefox').setFirefoxOptions(options).build()
}

function serveDistWithShim() {
  const shim = `<script>
    let __clockOffset = 0
    const __realNow = Date.now.bind(Date)
    Date.now = () => __realNow() + __clockOffset
    window.__advanceClock = (ms) => { __clockOffset += ms }
    window.__mock = {
      active: false, available: true, allowed: true,
      limits: { intentional: 60, direct: 300 }, pending: {},
      historyRows: [],
      calls: { enable: 0, clearHistory: 0, setLimit: 0, cancelLimit: 0, prepareClear: 0 },
      handlers: {},
      localListeners: [], sessionListeners: [],
      emitLocal(c) { for (const fn of this.localListeners) fn(c) },
      emitSession(c) { for (const fn of this.sessionListeners) fn(c) }
    }
    window.browser = {
      runtime: {
        openOptionsPage: () => Promise.resolve(),
        sendMessage: (msg) => {
          const m = window.__mock
          const key = typeof msg === 'string' ? msg : msg.type
          if (key in m.calls) m.calls[key]++
          if (m.handlers[key]) return m.handlers[key](msg)
          if (msg === 'status') return Promise.resolve({ active: m.active, available: m.available, allowed: m.allowed })
          if (msg === 'limits') return Promise.resolve({ limits: { ...m.limits }, pending: { ...m.pending } })
          if (msg === 'history') return Promise.resolve({ rows: m.historyRows, day: { intentional: 0, direct: 0, unique: 0 }, week: { intentional: 0, direct: 0, unique: 0 }, month: { intentional: 0, direct: 0, unique: 0 } })
          if (msg === 'prepareClear') return Promise.resolve(Date.now() - 31000)
          if (msg === 'cancelClear') return Promise.resolve(true)
          if (msg === 'enable') return Promise.resolve(false)
          if (msg === 'strict') { m.active = false; return Promise.resolve(false) }
          if (msg && msg.type === 'setLimit') return Promise.resolve(true)
          if (msg && msg.type === 'cancelLimit') { delete m.pending[msg.bucket]; return Promise.resolve(true) }
          if (msg && msg.type === 'clearHistory') return Promise.resolve(true)
          return Promise.resolve(null)
        }
      },
      extension: { isAllowedIncognitoAccess: () => Promise.resolve(window.__mock.allowed) },
      storage: {
        local: { onChanged: { addListener: (fn) => window.__mock.localListeners.push(fn) } },
        session: { onChanged: { addListener: (fn) => window.__mock.sessionListeners.push(fn) } }
      }
    }
  </script>`
  return http.createServer((req, res) => {
    const name = new URL(req.url, 'http://127.0.0.1').pathname.slice(1)
    const file = path.join(dist, name)
    if (!fs.existsSync(file)) {
      res.writeHead(404)
      return res.end()
    }
    const ext = path.extname(name)
    res.setHeader('Content-Type', mime[ext] || 'text/plain')
    let body = fs.readFileSync(file, 'utf8')
    if (ext === '.html') body = body.replace(/<script\s/, shim + '\n<script ')
    res.end(body)
  })
}

async function testPages(driver) {
  const srv = serveDistWithShim()
  srv.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  const base = 'http://127.0.0.1:' + srv.address().port + '/'
  try {
    // UA-09: compiled popup & settings preserve separating whitespace between adjacent buttons
    await driver.get(base + 'popup.html')
    await new Promise((r) => setTimeout(r, 200))
    const popupButtons = await driver.executeScript(() => {
      document.getElementById('exit').hidden = false
      const main = document.querySelector('main')
      return main.textContent
    })
    assert.ok(
      popupButtons.includes('Return to Strict Mode\nSettings'),
      'UA-09 popup spacing: ' + popupButtons
    )

    await driver.get(base + 'settings.html')
    await new Promise((r) => setTimeout(r, 250))
    const settingsButtons = await driver.executeScript(() => {
      document.getElementById('exit').hidden = false
      document.getElementById('begin').hidden = false
      return document.getElementById('intentional-options').textContent
    })
    assert.ok(
      settingsButtons.includes('Return to Strict Mode\nEnter Intentional Mode'),
      'UA-09 settings spacing'
    )
    console.log('PASS UA-09 compiled popup and Settings preserve whitespace between adjacent controls')

    // UA-04 / UA-05: cross-tab stale note, mid-save lock, superseded/failed refresh recovery, draft kept
    await driver.get(base + 'settings.html')
    await new Promise((r) => setTimeout(r, 250))
    const settingsRes = await driver.executeAsyncScript((done) => {
      ;(async () => {
        const m = window.__mock
        const intForm = document.querySelector('form[data-allowance="intentional"]')
        const intSel = document.getElementById('intentional')
        const dirSel = document.getElementById('direct')
        const intSave = intForm.querySelector('button[type=submit]')
        const intCancel = intForm.querySelector('.cancel')
        const intSub = intForm.querySelector('.sub')
        const tick = () => new Promise((r) => setTimeout(r, 40))

        // Draft on direct should stay untouched
        dirSel.value = '2'
        dirSel.dispatchEvent(new Event('change'))

        // 1. Mid-save lock while cross-tab refresh runs
        let finishSet
        m.handlers.setLimit = () =>
          new Promise((resolve) => {
            finishSet = () => {
              m.pending.intentional = { limit: 180, at: Date.now() + 86400000 }
              resolve(true)
            }
          })
        intSel.value = '3'
        intSel.dispatchEvent(new Event('change'))
        intSave.click()
        intSave.click() // duplicate click must be ignored
        await tick()
        m.emitLocal({ pendingLimits: { newValue: {} } })
        await tick()
        const midSaveLocked = intSel.disabled && intSave.disabled && m.calls.setLimit === 1
        finishSet()
        await tick()
        const scheduledNote = intSub.textContent

        // 2. Cross-tab cancellation clears stale .sub note (UA-04)
        delete m.pending.intentional
        m.emitLocal({ pendingLimits: { newValue: {} } })
        await tick()
        const clearedAfterCrossTab = intSub.textContent === '' && intCancel.hidden

        // 3. Superseded refresh where newer refresh fails must NOT strand disabled controls (UA-05)
        m.handlers.setLimit = () => {
          m.pending.intentional = { limit: 180, at: Date.now() + 86400000 }
          return Promise.resolve(true)
        }
        let limCall = 0
        let resolveFirstLim
        m.handlers.limits = () => {
          limCall++
          if (limCall === 1)
            return new Promise((resolve) => {
              resolveFirstLim = () => resolve({ limits: { ...m.limits }, pending: { ...m.pending } })
            })
          return Promise.reject(new Error('boom'))
        }
        intSel.value = '3'
        intSel.dispatchEvent(new Event('change'))
        intSave.click()
        await tick()
        m.emitLocal({ pendingLimits: { newValue: m.pending } })
        await tick()
        resolveFirstLim()
        await tick()
        const unlockedAfterFail = !intSel.disabled && !intSave.disabled && !intCancel.disabled
        const failNote = intSub.textContent
        const draftKept = dirSel.value === '2'

        // 4. Out-of-order refresh where older fails AFTER newer succeeds must NOT show stale error
        m.handlers.limits = undefined
        let lim2 = 0
        let rejectOld
        m.handlers.limits = () => {
          lim2++
          if (lim2 === 1)
            return new Promise((_, reject) => {
              rejectOld = () => reject(new Error('old'))
            })
          return Promise.resolve({ limits: { ...m.limits }, pending: { ...m.pending } })
        }
        m.emitLocal({ limits: {} })
        await tick()
        m.emitLocal({ limits: {} })
        await tick()
        rejectOld()
        await tick()
        const statusClean = document.getElementById('settings-status').textContent === ''
        done({
          midSaveLocked,
          scheduledNote,
          clearedAfterCrossTab,
          unlockedAfterFail,
          failNote,
          draftKept,
          statusClean
        })
      })()
    })
    assert.equal(settingsRes.midSaveLocked, true, 'UA-05 mid-save lock')
    assert.ok(settingsRes.scheduledNote.includes('3 minutes'), 'UA-04 scheduled note')
    assert.equal(settingsRes.clearedAfterCrossTab, true, 'UA-04 cross-tab clears stale note')
    assert.equal(settingsRes.unlockedAfterFail, true, 'UA-05 controls unlocked after failed refresh')
    assert.equal(settingsRes.failNote, 'Saved; reload to refresh display.', 'UA-05 accurate refresh error')
    assert.equal(settingsRes.draftKept, true, 'UA-05 unsaved draft preserved')
    assert.equal(settingsRes.statusClean, true, 'UA-05 stale refresh error ignored')
    console.log('PASS UA-04/UA-05 cross-tab feedback, mid-save lock, refresh recovery, and drafts')

    // UA-01: Activation revalidation, duplicate guard, late response after checkbox change / cancel
    await driver.get(base + 'settings.html')
    await new Promise((r) => setTimeout(r, 250))
    const actRes = await driver.executeAsyncScript((done) => {
      ;(async () => {
        const m = window.__mock
        const tick = () => new Promise((r) => setTimeout(r, 40))

        document.querySelector('#advanced > summary').click()
        document.querySelector('#intentional-options > summary').click()
        document.getElementById('begin').click()
        const form = document.getElementById('activation')
        const boxes = Array.from(form.querySelectorAll('input[type=checkbox]'))
        const phrase = document.getElementById('phrase')
        const confirm = document.getElementById('confirm')
        const notice = document.getElementById('mode-notice')
        for (const b of boxes) b.click()
        window.__advanceClock(16000)
        await new Promise((r) => setTimeout(r, 260))
        phrase.value = 'I CHOOSE TO WATCH SHORTS'
        phrase.dispatchEvent(new Event('input'))

        let resolveEnable
        m.handlers.enable = () =>
          new Promise((resolve) => {
            resolveEnable = resolve
          })
        confirm.click()
        // Duplicate submit + phrase input during in-flight request must NOT re-enable or fire second call
        phrase.dispatchEvent(new Event('input'))
        form.dispatchEvent(new Event('submit', { cancelable: true }))
        await tick()
        const dupBlocked = confirm.disabled && m.calls.enable === 1

        // Uncheck box while first request is still outstanding, then resolve enable=false
        boxes[0].click()
        resolveEnable(false)
        await tick()
        const invalidStaysLocked =
          confirm.disabled &&
          phrase.disabled &&
          phrase.value === '' &&
          !notice.textContent.includes('Open a YouTube tab')

        // Programmatic invalid submit must not call enable
        form.dispatchEvent(new Event('submit', { cancelable: true }))
        await tick()
        const invalidSubmitBlocked = m.calls.enable === 1

        // Re-complete fresh 15s wait, submit with no YT tab, then retry validly
        boxes[0].click()
        window.__advanceClock(16000)
        await new Promise((r) => setTimeout(r, 260))
        phrase.value = 'I CHOOSE TO WATCH SHORTS'
        phrase.dispatchEvent(new Event('input'))
        m.handlers.enable = () => Promise.resolve(false)
        confirm.click()
        await tick()
        const retryPrompt = notice.textContent.includes('Open a YouTube tab') && !confirm.disabled
        m.handlers.enable = () => {
          m.active = true
          return Promise.resolve(true)
        }
        confirm.click()
        await tick()
        const retrySucceeded = m.active === true && form.hidden === true

        done({ dupBlocked, invalidStaysLocked, invalidSubmitBlocked, retryPrompt, retrySucceeded })
      })()
    })
    assert.deepEqual(actRes, {
      dupBlocked: true,
      invalidStaysLocked: true,
      invalidSubmitBlocked: true,
      retryPrompt: true,
      retrySucceeded: true
    })
    console.log('PASS UA-01 activation revalidation, duplicate block, late-response safety, valid retry')

    // UA-02, UA-06, UA-10: History confirmation session isolation, re-entry lock, stale error clearing
    await driver.get(base + 'history.html')
    await new Promise((r) => setTimeout(r, 250))
    const histRes = await driver.executeAsyncScript((done) => {
      ;(async () => {
        const m = window.__mock
        const tick = () => new Promise((r) => setTimeout(r, 40))
        const begin = document.getElementById('begin-clear')
        const form = document.getElementById('clear-form')
        const phrase = document.getElementById('clear-phrase')
        const confirm = document.getElementById('clear-confirm')
        const submit = document.getElementById('clear-final')
        const cancel = document.getElementById('clear-cancel')
        const status = document.getElementById('history-status')

        // UA-10: fail prepareClear, then succeed -> stale error cleared
        m.handlers.prepareClear = () => Promise.reject(new Error('fail'))
        begin.click()
        await tick()
        const prepErr = status.textContent === 'Unable to start confirmation.'
        const prepAt = Date.now() - 31000
        m.handlers.prepareClear = () => Promise.resolve(prepAt)
        begin.click()
        await tick()
        const prepErrCleared = status.textContent === '' && !form.hidden

        // UA-02: unrelated session storage writes must keep form open
        m.emitSession({ active: { newValue: true } })
        m.emitSession({ playbackLease: { newValue: { tab: 1, total: 5 } } })
        await tick()
        const staysOpenUnrelated = !form.hidden

        // UA-06: during in-flight clearHistory, phrase/checkbox edits & cancel are blocked; failure restores controls
        phrase.value = 'DELETE MY HISTORY'
        phrase.dispatchEvent(new Event('input'))
        confirm.click()
        let rejectClear
        m.handlers.clearHistory = () =>
          new Promise((_, reject) => {
            rejectClear = reject
          })
        submit.click()
        await tick()
        const lockedInFlight = submit.disabled && cancel.disabled && phrase.disabled && confirm.disabled
        phrase.dispatchEvent(new Event('input'))
        confirm.dispatchEvent(new Event('change'))
        cancel.click()
        form.dispatchEvent(new Event('submit', { cancelable: true }))
        await tick()
        const reentryBlocked = submit.disabled && !form.hidden && m.calls.clearHistory === 1

        rejectClear(new Error('net'))
        await tick()
        const restoredAfterFail =
          !phrase.disabled &&
          !confirm.disabled &&
          !cancel.disabled &&
          !submit.disabled &&
          status.textContent === 'Unable to clear history.'

        // UA-10: cancel clears stale clearHistory error
        cancel.click()
        await tick()
        const cancelClearedErr = form.hidden && status.textContent === ''

        // UA-02: genuine clearRequests invalidation closes open form
        begin.click()
        await tick()
        m.emitSession({ clearRequests: { oldValue: { 1: prepAt }, newValue: undefined } })
        await tick()
        const closedOnInvalidation = form.hidden

        // Independent-review Defect 1: cross-tab invalidation during in-flight clearHistory closes cleanly
        begin.click()
        await tick()
        phrase.value = 'DELETE MY HISTORY'
        phrase.dispatchEvent(new Event('input'))
        confirm.click()
        let resolveFalse
        m.handlers.clearHistory = () =>
          new Promise((resolve) => {
            resolveFalse = () => resolve(false)
          })
        submit.click()
        await tick()
        m.emitSession({ clearRequests: { oldValue: { 1: prepAt }, newValue: undefined } })
        resolveFalse()
        await tick()
        const closedOnInFlightInvalidation = form.hidden && status.textContent === ''

        // Independent-review Defect 3: form locks and begin-clear stays hidden until cancelClear settles
        begin.click()
        await tick()
        let finishCancel
        m.handlers.cancelClear = () =>
          new Promise((resolve) => {
            finishCancel = () => resolve(true)
          })
        cancel.click()
        const lockedDuringCancel = cancel.disabled && !form.hidden && begin.hidden
        finishCancel()
        await tick()
        const unlockedAfterCancel = form.hidden && !begin.hidden && !begin.disabled

        // Independent-review Defect 2: stale history refresh rejection does not blank summaries or overwrite status
        let hCall = 0
        let rejectOldHist
        m.handlers.history = () => {
          hCall++
          if (hCall === 1)
            return new Promise((_, reject) => {
              rejectOldHist = () => reject(new Error('old'))
            })
          return Promise.resolve({
            rows: [],
            day: { intentional: 0, direct: 0, unique: 0 },
            week: { intentional: 0, direct: 0, unique: 0 },
            month: { intentional: 0, direct: 0, unique: 0 }
          })
        }
        m.emitLocal({ 'history:1': { newValue: undefined } })
        await tick()
        m.emitLocal({ 'history:2': { newValue: undefined } })
        await tick()
        rejectOldHist()
        await tick()
        const staleHistRejectedSafely =
          document.getElementById('summaries').children.length > 0 && status.textContent === ''

        done({
          prepErr,
          prepErrCleared,
          staysOpenUnrelated,
          lockedInFlight,
          reentryBlocked,
          restoredAfterFail,
          cancelClearedErr,
          closedOnInvalidation,
          closedOnInFlightInvalidation,
          lockedDuringCancel,
          unlockedAfterCancel,
          staleHistRejectedSafely
        })
      })()
    })
    assert.deepEqual(histRes, {
      prepErr: true,
      prepErrCleared: true,
      staysOpenUnrelated: true,
      lockedInFlight: true,
      reentryBlocked: true,
      restoredAfterFail: true,
      cancelClearedErr: true,
      closedOnInvalidation: true,
      closedOnInFlightInvalidation: true,
      lockedDuringCancel: true,
      unlockedAfterCancel: true,
      staleHistRejectedSafely: true
    })
    console.log('PASS UA-02/UA-06/UA-10 history session isolation, re-entry lock, and error clearing')
  } finally {
    srv.close()
  }
}

async function testShortViewportGate(driver) {
  const srv = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(
      '<!doctype html><meta charset=utf-8><title>Gate</title><body>' +
        (url.pathname.startsWith('/shorts/')
          ? '<div id="shorts-player"><video controls></video></div>'
          : '<a id="go" href="/shorts/demo">Open</a><div id="movie_player"><video controls></video></div>') +
        '<script>const v=document.querySelector("video");if(v){const c=document.createElement("canvas");v.srcObject=c.captureStream(10);setInterval(()=>c.getContext("2d").fillRect(0,0,10,10),100)}</script>'
    )
  })
  srv.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  const origin = 'http://127.0.0.1:' + srv.address().port
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'unscroll-ua07-'))
  try {
    fs.cpSync(dist, tmp, { recursive: true })
    const mf = path.join(tmp, 'manifest.json')
    const m = JSON.parse(fs.readFileSync(mf, 'utf8'))
    m.host_permissions = m.content_scripts[0].matches = ['http://127.0.0.1/*']
    fs.writeFileSync(mf, JSON.stringify(m))
    fs.appendFileSync(path.join(tmp, 'policy.js'), `\nonYouTube=u=>u.origin===${JSON.stringify(origin)}\n`)
    fs.appendFileSync(
      path.join(tmp, 'content.js'),
      `\nif(location.pathname==='/lab')document.addEventListener('go',async()=>{await browser.runtime.sendMessage({lab:true});document.body.dataset.ok='1'})\n`
    )
    fs.appendFileSync(
      path.join(tmp, 'background.js'),
      `\nbrowser.runtime.onMessage.addListener(msg=>{if(msg&&msg.lab)return serial(async()=>{await balances();await browser.storage.local.set({intentional:60});return changeMode(true)})})\n`
    )
    await driver.execute(
      new Command('install addon')
        .setParameter('path', tmp)
        .setParameter('temporary', true)
        .setParameter('allowPrivateBrowsing', true)
    )
    await driver.get(origin + '/lab')
    await driver.executeScript("document.dispatchEvent(new Event('go'))")
    await driver.wait(() => driver.executeScript('return document.body.dataset.ok==="1"'), 5000)

    await driver.get(origin + '/')
    await driver.findElement(By.id('go')).click()
    await driver.wait(
      () =>
        driver.executeScript(
          'return document.querySelector("#unscroll-gate[open] h2")?.textContent==="Play this Short?"'
        ),
      10000
    )

    for (const h of [600, 360, 250, 240, 220, 200, 180]) {
      await driver.manage().window().setRect({ width: 800, height: h })
      await new Promise((r) => setTimeout(r, 150))
      const geo = await driver.executeScript(() => {
        const heading = document.getElementById('unscroll-heading')
        const exit = document.getElementById('unscroll-exit')
        const hr = heading.getBoundingClientRect()
        const er = exit.getBoundingClientRect()
        const hit = document.elementFromPoint(hr.left + 20, hr.top + hr.height / 2)?.id
        const overlap = !(
          er.bottom <= hr.top ||
          er.top >= hr.bottom ||
          er.right <= hr.left ||
          er.left >= hr.right
        )
        return { innerH: window.innerHeight, hit, overlap, exitVisible: er.width > 0 && er.height > 0 }
      })
      assert.equal(geo.hit, 'unscroll-heading', `UA-07 hit at h=${h}: ${JSON.stringify(geo)}`)
      assert.equal(geo.overlap, false, `UA-07 overlap at h=${h}: ${JSON.stringify(geo)}`)
      assert.equal(geo.exitVisible, true, `UA-07 exit visible at h=${h}`)
    }

    // Escape remains blocked on short viewport, Play legitimately closes dialog, navigation cleans up
    await driver.actions().sendKeys(Key.ESCAPE).perform()
    await new Promise((r) => setTimeout(r, 250))
    assert.equal(
      await driver.executeScript('return !!document.querySelector("#unscroll-gate[open]")'),
      true,
      'UA-07 Escape must not close gate'
    )
    await driver.executeScript('document.getElementById("unscroll-exit").focus()')
    assert.equal(
      await driver.executeScript('return document.activeElement?.id'),
      'unscroll-exit',
      'UA-07 exit keyboard focusable'
    )
    await driver.findElement(By.xpath('//dialog[@id="unscroll-gate"]//button[text()="Play"]')).click()
    await driver.wait(
      () =>
        driver.executeScript(
          'return !document.querySelector("#unscroll-gate[open]") && !document.querySelector("video").paused'
        ),
      5000
    )
    await driver.executeScript(
      "history.pushState({}, '', '/watch?v=regular');document.dispatchEvent(new Event('yt-navigate-finish'))"
    )
    await driver.wait(
      () =>
        driver.executeScript(
          'return !document.getElementById("unscroll-gate") && !document.getElementById("unscroll-exit")'
        ),
      5000
    )
    console.log('PASS UA-07 short-viewport geometry (600..180px), Escape guard, close, and cleanup')
  } finally {
    srv.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

;(async () => {
  const driver = await makeDriver()
  try {
    await testPages(driver)
    await testShortViewportGate(driver)
  } finally {
    await driver.quit()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
