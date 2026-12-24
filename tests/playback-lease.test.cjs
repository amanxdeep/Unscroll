const test = require('node:test')
const assert = require('node:assert/strict')
const { runtime } = require('./runtime.cjs')
function setup() {
  const storage = (seed) => {
    const data = { ...seed }
    return {
      data,
      get: async (key) =>
        key === null
          ? structuredClone(data)
          : Array.isArray(key)
            ? Object.fromEntries(key.filter((k) => k in data).map((k) => [k, structuredClone(data[k])]))
            : key in data
              ? { [key]: structuredClone(data[key]) }
              : {},
      set: async (values) => Object.assign(data, structuredClone(values)),
      remove: async (key) => {
        for (const k of Array.isArray(key) ? key : [key]) delete data[k]
      }
    }
  }
  const local = storage({}),
    session = storage({ active: true })
  const tabs = new Map([
    [1, { id: 1, active: true, windowId: 1, incognito: false }],
    [2, { id: 2, active: true, windowId: 2, incognito: true }]
  ])
  let focused = 1,
    finalTotal = 0,
    failPause = false,
    time = Date.now()
  const alarms = new Map()
  const alarmEvents = []
  const messages = []
  class Clock extends Date {
    static now() {
      return time
    }
  }
  const event = () => ({ addListener() {} })
  const browser = {
    storage: { local, session },
    tabs: {
      onCreated: event(),
      onUpdated: event(),
      onRemoved: event(),
      onActivated: event(),
      query: async () => [...tabs.values()],
      get: async (id) => {
        if (!tabs.has(id)) throw Error('closed')
        return tabs.get(id)
      },
      sendMessage: async (_id, message) => {
        if (failPause) throw Error('no response')
        if (message.type === 'viewingWarning') return true
        return message.type === 'pauseLease' ? { token: message.token, total: finalTotal } : undefined
      }
    },
    windows: {
      onFocusChanged: event(),
      get: async (id) => ({ focused: id === focused }),
      getLastFocused: async () => ({ id: focused, focused: true })
    },
    alarms: {
      onAlarm: { addListener: (fn) => alarmEvents.push(fn) },
      create: (name, options) => alarms.set(name, { ...options, scheduledTime: options.when }),
      clear: async (name) => alarms.delete(name),
      get: async (name) => alarms.get(name)
    },
    runtime: {
      onMessage: { addListener: (fn) => messages.push(fn) },
      getURL: (path) => 'moz-extension://fixture/' + path,
      getManifest: () => ({ host_permissions: ['https://www.youtube.com/*'] })
    },
    extension: { isAllowedIncognitoAccess: async () => true },
    action: { setBadgeText: async () => {}, setTitle: async () => {} }
  }
  const api = runtime({ browser, console, URL, setTimeout, Date: Clock })
  const claim = (tab, token, bucket = 'direct', total = 0, resume = false, id = 'fixture-video') =>
    api.serial(() =>
      api.claimPlayback(tab, {
        token,
        bucket,
        total,
        resume,
        duration: 1,
        id,
        due: resume ? local.data.due : undefined
      })
    )
  const receipt = (tab, token, total, release = false) =>
    api.serial(() => api.acceptReceipt(tab, { token, total, at: time }, release))
  return {
    claim,
    receipt,
    tabs,
    tabMessage: (id, msg) => messages[0](msg, { tab: tabs.get(id), frameId: 0 }),
    localStore: local,
    sessionStore: session,
    local: local.data,
    session: session.data,
    focus: (id) => {
      focused = id
    },
    pauseTotal: (t) => {
      finalTotal = t
    },
    blockPause: () => {
      failPause = true
    },
    enforce: () => api.serial(api.enforceForeground),
    advance: (ms) => {
      time += ms
    },
    setTime: (next) => {
      time = next
    },
    continue: (id, token) => api.serial(() => api.continueViewing(id, token)),
    fire: async (name) => {
      for (const fn of alarmEvents) fn({ name })
      await api.serial(async () => {})
    },
    project: api.projection,
    balances: () => api.serial(api.balances),
    send: (msg, page = 'history.html', tab = 1) =>
      messages[0](msg, { url: 'moz-extension://fixture/' + page, tab: { id: tab } })
  }
}
test('F07 only focused tab can claim; pause receipt settles before another claim', async () => {
  const a = setup()
  assert.equal((await a.claim(1, 'first')).ok, true)
  assert.equal((await a.claim(2, 'second')).ok, false)
  assert.equal((await a.receipt(1, 'first', 2)).remaining, 298)
  a.focus(2)
  a.pauseTotal(4)
  assert.equal((await a.claim(2, 'second')).remaining, 296)
  assert.equal((await a.receipt(1, 'first', 4)).ok, false)
  assert.equal((await a.receipt(2, 'second', 3)).remaining, 293)
  assert.equal(a.local.intentional, 60)
  assert.equal(a.session.playbackLease.tab, 2)
  assert.doesNotMatch(JSON.stringify(a.session.playbackLease), /videoId|title|https:/)
})
test('F07 duplicate or reordered cumulative receipts do not charge twice', async () => {
  const a = setup()
  await a.claim(1, 'one', 'intentional')
  await a.receipt(1, 'one', 3)
  await a.receipt(1, 'one', 3)
  await a.receipt(1, 'one', 2)
  assert.equal(a.local.intentional, 57)
  assert.equal(a.local.views, 1)
  await a.receipt(1, 'one', 5, true)
  assert.equal(a.local.intentional, 55)
  assert.equal(a.session.playbackLease, undefined)
})
test('F07 another tab cannot claim while the existing player cannot acknowledge pause', async () => {
  const a = setup()
  await a.claim(1, 'first')
  a.focus(2)
  a.blockPause()
  const result = await a.claim(2, 'second')
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'busy')
  assert.equal(a.session.playbackLease.tab, 1)
})
test('F09 original play can resume remaining grace but replay cannot', async () => {
  const a = setup()
  await a.claim(1, 'one', 'intentional')
  await a.receipt(1, 'one', 72)
  assert.equal(a.local.intentional, 0)
  assert.equal(a.local.intentionalOverrun, 12)
  const r = await a.claim(1, 'one', 'intentional', 72, true)
  assert.equal(r.ok, true)
  assert.equal(r.remaining, -12)
  await a.receipt(1, 'one', 90, true)
  assert.equal((await a.claim(1, 'two', 'intentional')).reason, 'stop')
  assert.equal(a.local.direct, 300)
})
test('F07 focus loss settles playback without resetting its grace or count', async () => {
  const a = setup()
  await a.claim(1, 'one', 'intentional')
  a.focus(2)
  a.pauseTotal(3)
  await a.enforce()
  assert.equal(a.local.intentional, 57)
  assert.equal(a.local.views, 1)
  a.focus(1)
  assert.equal((await a.claim(1, 'one', 'intentional', 3, true)).remaining, 57)
  await a.receipt(1, 'one', 5)
  assert.equal(a.local.views, 1)
})

test('F11 warning interval counts Intentional replays; direct receipt is exempt', async () => {
  const a = setup()
  await a.claim(1, 'intent', 'intentional')
  a.local.nextWarning = 2
  await a.receipt(1, 'intent', 3, true)
  await a.claim(1, 'direct', 'direct')
  await a.receipt(1, 'direct', 3, true)
  assert.equal(a.local.views, 1)
  await a.claim(1, 'replay', 'intentional')
  await a.receipt(1, 'replay', 3)
  assert.equal(a.local.views, 2)
  assert.ok(a.local.nextWarning >= 4 && a.local.nextWarning <= 7)
  assert.equal(a.session.viewingWarning.count, 2)
  assert.equal(await a.continue(1, 'replay'), false)
  a.advance(4999)
  assert.equal(await a.continue(1, 'replay'), false)
  a.advance(1)
  assert.equal(await a.continue(1, 'replay'), true)
  assert.equal(a.session.viewingWarning, undefined)
  await a.receipt(1, 'replay', 5)
  assert.equal(a.local.views, 2)
})
test('F12 ignored warning restores Strict on background alarm while retaining usage', async () => {
  const a = setup()
  await a.claim(1, 'one', 'intentional')
  a.local.views = 1
  a.local.nextWarning = 2
  await a.receipt(1, 'one', 3)
  assert.equal(a.session.active, true)
  a.advance(30000)
  await a.fire('viewing-warning-timeout')
  assert.equal(a.session.active, false)
  assert.equal(a.local.intentional, 57)
  assert.equal(a.local.views, 2)
})
test('F13 projection computes annual cost from unrounded seconds', () => {
  const a = setup()
  const draws = [0.999999, 46 / 99]
  const p = a.project(3, () => draws.shift())
  assert.equal(p.hypothetical, 347)
  assert.equal(p.daily, '2 hours 53 minutes')
  assert.equal(p.yearly, '43 days 23 hours 27 minutes')
})

test('F14 unique normal-window views are deduplicated by day across allowances', async () => {
  const a = setup()
  await a.claim(1, 'a', 'direct', 0, false, 'same')
  await a.receipt(1, 'a', 2, true)
  await a.claim(1, 'b', 'direct', 0, false, 'same')
  await a.receipt(1, 'b', 2, true)
  let h = await a.send('history')
  assert.equal(h.day.unique, 0)
  assert.equal(h.day.direct, 4)
  await a.claim(1, 'c', 'direct', 0, false, 'same')
  await a.receipt(1, 'c', 3, true)
  await a.claim(1, 'd', 'intentional', 0, false, 'same')
  await a.receipt(1, 'd', 3, true)
  h = await a.send('history')
  assert.equal(h.day.unique, 1)
  assert.equal(h.day.direct, 7)
  assert.equal(h.day.intentional, 3)
  assert.equal(h.rows.length, 1)
})
test('P02 private viewing charges shared balances without identifiers or history', async () => {
  const a = setup()
  await a.claim(1, 'normal', 'direct', 0, false, 'normal-fixture')
  await a.receipt(1, 'normal', 3, true)
  a.focus(2)
  await a.claim(2, 'private', 'intentional', 0, false, 'secret-private-video')
  await a.receipt(2, 'private', 3)
  assert.equal(a.local.intentional, 57)
  assert.equal(a.local.views, 1)
  assert.doesNotMatch(JSON.stringify(a.local), /secret-private-video/)
  assert.doesNotMatch(JSON.stringify(a.session), /secret-private-video/)
  const h = await a.send('history')
  assert.equal(h.day.intentional, 0)
  assert.equal(h.day.direct, 3)
  assert.equal(h.day.unique, 1)
})
test('F16 clearing history requires wait, exact phrase and final confirmation', async () => {
  const a = setup()
  await a.claim(1, 'normal', 'intentional', 0, false, 'normal-fixture')
  await a.receipt(1, 'normal', 3, true)
  await a.send({ type: 'setLimit', bucket: 'intentional', minutes: 5 }, 'settings.html')
  const before = JSON.stringify(
    Object.fromEntries(Object.entries(a.local).filter(([k]) => k !== 'history' && !k.startsWith('history:')))
  )
  await a.send('prepareClear')
  assert.equal(await a.send({ type: 'clearHistory', phrase: 'DELETE MY HISTORY', confirm: true }), false)
  a.advance(30000)
  assert.equal(await a.send({ type: 'clearHistory', phrase: 'DELETE MY HISTORY', confirm: false }), false)
  assert.equal(await a.send({ type: 'clearHistory', phrase: 'DELETE MY HISTORY', confirm: true }), true)
  assert.equal(Object.keys(a.local).filter((k) => k.startsWith('history:')).length, 0)
  assert.equal(JSON.stringify(a.local), before)
})
test('F15 reset preserves old history but unique count can qualify on new day', async () => {
  const a = setup()
  await a.claim(1, 'old', 'direct', 0, false, 'repeat')
  await a.receipt(1, 'old', 3, true)
  a.advance(25 * 3600000)
  await a.balances()
  await a.claim(1, 'new', 'direct', 0, false, 'repeat')
  await a.receipt(1, 'new', 3, true)
  const h = await a.send('history')
  assert.equal(h.rows.length, 2)
  assert.equal(h.day.unique, 1)
  assert.equal(
    h.rows.reduce((n, d) => n + d.unique, 0),
    2
  )
})

test('F03 rollover separates pre-reset and post-reset seconds and requires recheck', async () => {
  const a = setup()
  await a.claim(1, 'cross', 'direct', 0, false, 'crossing')
  const due = a.local.due
  const next = new Date(due)
  next.setDate(next.getDate() + 1)
  next.setHours(4, 0, 0, 0)
  a.setTime(+next - 500)
  await a.receipt(1, 'cross', 2.5)
  a.advance(1000)
  const split = await a.receipt(1, 'cross', 3.5)
  assert.equal(split.reason, 'reset')
  assert.equal(a.local.direct, 299.5)
  const old = a.local['history:' + due]
  assert.equal(old.direct, 3)
  assert.equal(old.unique.length, 1)
  assert.equal(a.local['history:' + +next].direct, 0.5)
  assert.equal(a.local['history:' + +next].unique.length, 0)
  assert.equal((await a.claim(1, 'cross', 'direct', 3.5, true, 'crossing')).ok, true)
  a.advance(2500)
  await a.receipt(1, 'cross', 6, true)
  assert.equal(a.local.direct, 297)
  assert.equal(a.local['history:' + +next].unique.length, 1)
})

test('F09 grace survives another tab using the separate direct allowance', async () => {
  const a = setup()
  await a.claim(1, 'intent', 'intentional')
  await a.receipt(1, 'intent', 72)
  a.focus(2)
  a.pauseTotal(72)
  assert.equal((await a.claim(2, 'shared', 'direct')).ok, true)
  await a.receipt(2, 'shared', 3)
  a.focus(1)
  a.pauseTotal(3)
  const resumed = await a.claim(1, 'intent', 'intentional', 72, true)
  assert.equal(resumed.ok, true)
  assert.equal(resumed.remaining, -12)
  await a.receipt(1, 'intent', 90, true)
  assert.equal(a.local.intentionalOverrun, 30)
  assert.equal(a.local.direct, 297)
  assert.equal((await a.claim(1, 'replay', 'intentional')).reason, 'stop')
})
test('F09 a play suspended before expiry cannot borrow grace after another play drains the same balance', async () => {
  const a = setup()
  await a.claim(1, 'first', 'intentional')
  a.local.nextWarning = 5
  await a.receipt(1, 'first', 5)
  a.focus(2)
  a.pauseTotal(5)
  await a.claim(2, 'second', 'intentional')
  await a.receipt(2, 'second', 55)
  a.focus(1)
  a.pauseTotal(55)
  assert.equal((await a.claim(1, 'first', 'intentional', 5, true)).reason, 'stop')
})

test('F07 receipt fails closed if focus changed before the event arrived', async () => {
  const a = setup()
  await a.claim(1, 'one')
  a.focus(2)
  assert.equal((await a.receipt(1, 'one', 1)).reason, 'focus')
  assert.equal(a.local.direct, 299)
  a.focus(1)
  assert.equal((await a.claim(1, 'one', 'direct', 1, true)).ok, true)
})

for (const store of ['sessionStore', 'localStore']) {
  test('F07 failed ' + store + ' write can be retried without losing or duplicating usage', async () => {
    const a = setup()
    await a.claim(1, 'retry', 'intentional')
    const storage = a[store]
    const save = storage.set
    storage.set = async () => {
      throw Error('simulated write failure')
    }
    await assert.rejects(a.receipt(1, 'retry', 3), /simulated write failure/)
    storage.set = save
    await Promise.all([a.receipt(1, 'retry', 3), a.receipt(1, 'retry', 3), a.receipt(1, 'retry', 4)])
    assert.equal(a.local.intentional, 56)
    assert.equal(a.local.views, 1)
    assert.equal((await a.send('history')).day.intentional, 4)
  })
}
test('F07 failed session update at rollover does not duplicate either day', async () => {
  const a = setup()
  await a.claim(1, 'split')
  const due = a.local.due
  const next = new Date(due)
  next.setDate(next.getDate() + 1)
  next.setHours(4, 0, 0, 500)
  a.setTime(+next)
  const save = a.sessionStore.set
  a.sessionStore.set = async () => {
    throw Error('simulated write failure')
  }
  await assert.rejects(a.receipt(1, 'split', 2), /simulated write failure/)
  a.sessionStore.set = save
  await a.receipt(1, 'split', 2)
  assert.equal(a.local.direct, 299.5)
  assert.equal(a.local['history:' + due].direct, 1.5)
})

const play = {
  type: 'claim',
  token: 'x',
  bucket: 'intentional',
  duration: 1,
  resume: true,
  total: 0,
  id: 'clip'
}
test('001 only a matching current-day lease exempts a resume from duration preflight', async () => {
  const a = setup()
  const long = { ...play, duration: 91 }
  assert.equal((await a.tabMessage(1, long)).reason, 'too-long')
  await a.tabMessage(1, { ...play, resume: false })
  await a.receipt(1, 'x', 4)
  assert.equal((await a.tabMessage(1, { ...long, total: 4 })).ok, true)
  assert.equal((await a.tabMessage(1, { ...long, token: 'y' })).reason, 'too-long')
})
test('001 private resumes need a matching unexpired active or suspended lease', async () => {
  const a = setup()
  const long = { ...play, duration: 91, total: 4 }
  a.focus(2)
  assert.equal((await a.tabMessage(2, long)).reason, 'too-long')
  await a.tabMessage(2, { ...play, resume: false })
  await a.receipt(2, 'x', 4)
  a.focus(1)
  await a.tabMessage(1, { ...play, token: 'other', resume: false })
  assert.equal(a.session.suspendedPlays[2].videoId, undefined)
  a.focus(2)
  assert.equal((await a.tabMessage(2, long)).ok, true)
  assert.equal(a.session.playbackLease.qualified, true)
  a.advance(25 * 3600000)
  assert.equal((await a.tabMessage(2, long)).reason, 'too-long')
})
test('002 untrusted cumulative totals cannot prequalify new viewing', async () => {
  const a = setup()
  await a.balances()
  const result = await a.tabMessage(1, { ...play, total: 4, due: a.local.due })
  assert.equal(result.ok, true)
  await a.receipt(1, 'x', 7)
  assert.equal(a.local.intentional, 57)
  assert.equal(a.local.views, 1)
  assert.equal((await a.send('history')).day.unique, 1)
})
test('003 multiple delayed receipts stay on the old day until the first crossing', async () => {
  const a = setup()
  await a.claim(1, 'x')
  const old = a.local.due
  const reset = new Date(old)
  reset.setDate(reset.getDate() + 1)
  reset.setHours(4, 0, 0, 0)
  a.setTime(+reset + 500)
  for (const [total, at] of [
    [0.8, -100],
    [0.89, -10],
    [0.89, -10],
    [1.09, 190]
  ]) {
    await a.tabMessage(1, { type: 'receipt', token: 'x', total, at: +reset + at })
  }
  assert.ok(Math.abs(a.local.direct - 299.81) < 1e-6)
  assert.ok(Math.abs(a.local['history:' + old].direct - 0.9) < 1e-6)
})
test('004 confirmed navigation off site retires an unreachable owner', async () => {
  const a = setup()
  await a.claim(1, 'old')
  a.tabs.get(1).url = 'https://example.org/'
  a.focus(2)
  a.blockPause()
  assert.equal((await a.claim(2, 'new')).ok, true)
  await a.receipt(1, 'old', 10, true)
  assert.equal(a.session.playbackLease.token, 'new')
})
test('005 missed Strict broadcast denies continuation and settles the final tail once', async () => {
  const a = setup()
  await a.claim(1, 'x', 'intentional')
  a.blockPause()
  await a.send('strict', 'popup.html')
  assert.equal((await a.receipt(1, 'x', 1)).ok, false)
  assert.equal((await a.receipt(1, 'x', 1)).ok, false)
  await a.receipt(1, 'x', 1.1, true)
  assert.equal(a.local.intentional, 58.9)
  assert.equal(a.session.playbackLease, undefined)
})
test('006 exhaustion restores Strict on release and settings-only decreases', async () => {
  const a = setup()
  await a.claim(1, 'x', 'intentional')
  await a.receipt(1, 'x', 61, true)
  assert.equal(a.session.active, false)
  const b = setup()
  await b.balances()
  b.local.limits = { intentional: 120 }
  b.local.intentional = 55
  await b.send({ type: 'setLimit', bucket: 'intentional', minutes: 1 }, 'settings.html')
  assert.equal(b.session.active, false)
})
test('008 delayed checkpoint denies more playback at the grace cutoff', async () => {
  const a = setup()
  await a.claim(1, 'x')
  assert.equal((await a.receipt(1, 'x', 333)).reason, 'stop')
  assert.equal(a.local.directOverrun, 33)
})
test('009 warning storage failure cannot silently authorize further viewing', async () => {
  const a = setup()
  await a.claim(1, 'x', 'intentional')
  a.local.views = 1
  a.local.nextWarning = 2
  const save = a.sessionStore.set
  a.sessionStore.set = async (data) => {
    if (data.viewingWarning) throw Error('warning failure')
    return save(data)
  }
  await a.receipt(1, 'x', 3).catch(() => {})
  a.sessionStore.set = save
  assert.equal(a.session.active, false)
  assert.equal(a.local.views, 2)
})
test('015 a missing bucket does not refill intact daily usage', async () => {
  const a = setup()
  await a.balances()
  Object.assign(a.local, { intentional: 7, views: 4, nextWarning: 5 })
  delete a.local.direct
  const s = await a.balances()
  assert.deepEqual([s.intentional, s.views, s.nextWarning, s.direct], [7, 4, 5, 0])
})

test('010 a failed final debit retries once even if the sender unloads', async () => {
  const a = setup()
  await a.claim(1, 'tail')
  const save = a.localStore.set
  let writes = 0
  a.localStore.set = async (data) => {
    if (++writes === 1) throw Error('storage')
    return save(data)
  }
  await a.tabMessage(1, { type: 'release', token: 'tail', total: 3 })
  assert.equal(writes, 2)
  assert.equal(a.local.direct, 297)
  assert.equal(a.session.playbackLease, undefined)
  await a.claim(1, 'next')
  writes = 0
  a.localStore.set = async () => {
    writes++
    throw Error('quota')
  }
  await assert.rejects(a.tabMessage(1, { type: 'release', token: 'next', total: 2 }), /quota/)
  assert.equal(writes, 2)
  assert.equal(a.local.direct, 297)
})
test('009 failure to notify the warning tab ends the session', async () => {
  const a = setup()
  await a.claim(1, 'w', 'intentional')
  a.local.views = 1
  a.local.nextWarning = 2
  a.blockPause()
  const result = await a.receipt(1, 'w', 3)
  assert.equal(result.ok, false)
  assert.equal(a.session.active, false)
  assert.equal(a.local.views, 2)
})

test('UQ-02 oversized balances cannot grant playback or inflate a matured increase', async () => {
  const a = setup()
  await a.balances()
  Object.assign(a.local, { intentional: 61, direct: 301 })
  assert.equal((await a.claim(1, 'x')).reason, 'stop')
  assert.equal((await a.balances()).intentional, 0)
  Object.assign(a.local, { direct: 300, intentional: 60 })
  assert.equal((await a.balances()).direct, 300)
  a.local.limits = { direct: 60 }
  a.local.direct = 61
  a.local.pendingLimits = { direct: { limit: 120, at: Date.now() - 1000 } }
  assert.equal((await a.balances()).direct, 60)
  assert.equal(a.local.intentional, 60)
})
test('UQ-06 clearing history is independent per tab and consumes every pending confirmation', async () => {
  const a = setup()
  const send = (tab, msg) => a.send(msg, 'history.html', tab)
  const clear = { type: 'clearHistory', phrase: 'DELETE MY HISTORY', confirm: true }
  await send(1, 'prepareClear')
  a.advance(20000)
  await send(2, 'prepareClear')
  await send(2, 'cancelClear')
  await send(2, 'prepareClear')
  a.advance(10000)
  assert.equal(await send(2, clear), false)
  assert.equal(await send(1, clear), true)
  a.advance(30000)
  assert.equal(await send(2, clear), false)
  assert.equal(await send(1, clear), false)
})
