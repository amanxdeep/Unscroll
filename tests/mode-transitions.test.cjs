'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { extension, morning, hour } = require('./background-fixture.cjs')

const youtube = (id, windowId = 1, active = false) => ({
  id,
  windowId,
  active,
  url: `https://www.youtube.com/shorts/clip${id}`
})
const other = (id, windowId = 1, active = false) => ({ id, windowId, active, url: 'https://example.com/' })
const modes = (h, id) => h.sent.filter((s) => s.id === id && s.message?.type === 'mode').map((s) => s.message)

test('Replay accepts a slow response only for the original timely navigation', async () => {
  const h = extension()
  const hint = () => h.send({ type: 'link', id: 'clip', replay: 'direct' }, h.from(1))
  const arrive = (navigationStart) => h.send({ type: 'entry', id: 'clip', navigationStart }, h.from(1))
  await hint()
  const start = h.clock.now + 100
  h.advance(8000)
  assert.equal((await arrive(start)).replay, 'direct')
  assert.equal((await arrive(start)).replay, undefined)
  await hint()
  h.advance(5100)
  assert.equal((await arrive(h.clock.now)).replay, undefined)
  await hint()
  assert.equal((await arrive(undefined)).replay, undefined)
  await hint()
  const original = h.clock.now
  h.advance(30000)
  assert.equal((await arrive(original)).replay, undefined)
})

test('Replay tolerates clock rounding but rejects an earlier document', async () => {
  const h = extension()
  for (const offset of [-1, -2, -3, -5, -6, -100]) {
    await h.send({ type: 'link', id: 'clip', replay: 'direct' }, h.from(1))
    const navigationStart = h.clock.now + offset
    h.advance(5500)
    const result = await h.send({ type: 'entry', id: 'clip', navigationStart }, h.from(1))
    assert.equal(result.replay, offset >= -5 ? 'direct' : undefined)
  }
})

test('starts in Strict Mode and only Settings can enter Intentional Mode', async () => {
  const h = extension()
  assert.deepEqual(await h.status(), { active: false, available: true, allowed: true })
  assert.equal(await h.send('enable', h.from(1)), undefined)
  assert.equal(await h.send('enable', { url: 'moz-extension://unscroll/popup.html' }), undefined)
  assert.notEqual(h.session.active, true)
  assert.equal(await h.enable(), true)
  assert.equal(h.session.active, true)
  assert.deepEqual(modes(h, 1), [{ type: 'mode', active: true, intentional: 60 }])
  assert.equal(h.alarm(), undefined)
  assert.deepEqual(h.errors, [])
})

test('refuses Intentional Mode when the balance is spent or no YouTube tab is open', async () => {
  const spent = extension({ local: { due: morning, intentional: 0, direct: 300 } })
  assert.equal((await spent.status()).available, false)
  assert.equal(await spent.enable(), false)
  assert.equal(spent.session.active, false)
  assert.equal(await spent.send('canReveal', spent.from(1)), false)

  const none = extension({ tabs: [other(1, 1, true)] })
  assert.equal(await none.enable(), false)
  assert.equal(none.session.active, false)
  assert.equal(none.alarm(), undefined)
  assert.deepEqual(none.sent, [])
})

test('one exit ends access in every YouTube tab and keeps the unused balance', async () => {
  const h = extension({
    tabs: [youtube(1, 1, true), youtube(2), youtube(3, 2, true), other(4, 2)],
    local: { due: morning, intentional: 42, direct: 120, views: 1 }
  })
  assert.equal(await h.enable(), true)
  h.win.focused = false
  await h.emit('windows.onFocusChanged', -1)
  assert.ok(h.alarm())

  assert.equal(await h.strict(3), false)
  assert.equal(h.session.active, false)
  assert.equal(h.alarm(), undefined)
  for (const id of [1, 2, 3])
    assert.deepEqual(modes(h, id).at(-1), { type: 'mode', active: false, intentional: 42 })
  assert.deepEqual(modes(h, 4), [])
  assert.deepEqual([h.local.intentional, h.local.direct, h.local.views], [42, 120, 1])
  assert.deepEqual(await h.status(), { active: false, available: true, allowed: true })
  assert.equal(await h.enable(), true)
})

test('an unreachable tab and rapid mode changes leave one consistent Strict state', async () => {
  const h = extension({ tabs: [youtube(1, 1, true), youtube(2), youtube(3)] })
  h.unreachable.add(2)
  const results = await Promise.all([h.enable(), h.strict(), h.enable(), h.strict(), h.enable(), h.strict()])
  assert.deepEqual(results, [true, false, true, false, true, false])
  assert.equal(h.session.active, false)
  assert.equal(h.alarm(), undefined)
  for (const id of [1, 2, 3]) {
    assert.deepEqual(
      modes(h, id).map((m) => m.active),
      [true, false, true, false, true, false]
    )
  }
  assert.deepEqual(h.errors, [])
})

test('the Intentional allowance and search reveal exist only during the session', async () => {
  const h = extension({ local: { due: morning, intentional: 25, direct: 200 } })
  let state = await h.entry()
  assert.deepEqual([state.active, state.intentional, state.direct], [false, undefined, 200])
  assert.equal(await h.send('canReveal', h.from(1)), false)

  await h.enable()
  state = await h.entry()
  assert.deepEqual([state.active, state.intentional, state.direct], [true, 25, 200])
  assert.equal(await h.send('canReveal', h.from(1)), true)

  await h.strict()
  state = await h.entry()
  assert.deepEqual([state.active, state.intentional, state.direct], [false, undefined, 200])
  assert.equal(await h.send('canReveal', h.from(1)), false)
})

test('a restart or re-enable starts in Strict Mode with balances intact', async () => {
  const before = extension({ local: { due: morning, intentional: 60, direct: 300 } })
  await before.enable()
  await before.charge('intentional', 15)
  assert.equal(before.local.intentional, 45)

  // Session storage is gone after a restart; a stale alarm may still be delivered.
  const after = extension({
    now: before.clock.now + hour,
    local: before.local,
    alarms: [{ name: 'restore-strict', scheduledTime: before.clock.now }]
  })
  assert.deepEqual(await after.status(), { active: false, available: true, allowed: true })
  await after.fire('restore-strict')
  assert.notEqual(after.session.active, true)
  assert.deepEqual([after.local.intentional, after.local.direct, after.local.views], [45, 300, 1])
  assert.equal(after.local.due, morning)
  assert.equal(await after.enable(), true)
  assert.deepEqual(after.errors, [])
})
