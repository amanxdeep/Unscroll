'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { extension } = require('./background-fixture.cjs')

const youtube = (id, windowId = 1, active = false) => ({
  id,
  windowId,
  active,
  url: `https://www.youtube.com/shorts/clip${id}`
})
const other = (id, windowId = 1, active = false) => ({ id, windowId, active, url: 'https://example.com/' })
const minute = 60000

async function session(options = {}) {
  const h = extension({ tabs: [youtube(1, 1, true), other(2), youtube(3)], ...options })
  assert.equal(await h.enable(), true)
  return h
}

test('five minutes in the background restores Strict Mode', async () => {
  const h = await session()
  const left = h.clock.now
  await h.activate(2)
  assert.equal(h.alarm().scheduledTime, left + 5 * minute)
  assert.equal(h.session.active, true)
  h.advance(5 * minute)
  await h.fire('restore-strict')
  assert.equal(h.session.active, false)
  assert.equal(h.sent.at(-1).message.active, false)
  assert.equal(h.local.intentional, 60)
})

test('returning early cancels the timeout for tabs and windows', async () => {
  const h = await session()
  await h.activate(2)
  h.advance(4 * minute)
  await h.activate(1)
  assert.equal(h.alarm(), undefined)

  h.win.focused = false
  await h.emit('windows.onFocusChanged', -1)
  assert.ok(h.alarm())
  h.advance(4 * minute)
  h.win.focused = true
  await h.emit('windows.onFocusChanged', 1)
  assert.equal(h.alarm(), undefined)
  h.advance(10 * minute)
  assert.equal(h.session.active, true)
})

test('repeated background events keep the original deadline', async () => {
  const h = await session({ tabs: [youtube(1, 1, true), other(2), other(4)] })
  const deadline = h.clock.now + 5 * minute
  await h.activate(2)
  h.advance(minute)
  await h.activate(4)
  h.win.focused = false
  await h.emit('windows.onFocusChanged', -1)
  h.advance(minute)
  await h.emit('tabs.onUpdated', 4, { status: 'complete' }, h.tabs[2])
  await h.emit('tabs.onRemoved', 99, { windowId: 1, isWindowClosing: false })
  assert.equal(h.alarm().scheduledTime, deadline)
})

test('closing the last YouTube tab restores Strict Mode immediately', async () => {
  const h = await session()
  await h.close(3)
  assert.equal(h.session.active, true)
  await h.close(1)
  assert.equal(h.session.active, false)
  assert.equal(h.alarm(), undefined)
})

test('navigating the last YouTube tab away restores Strict Mode', async () => {
  const h = await session({ tabs: [youtube(1, 1, true)] })
  h.tabs[0].url = 'https://example.com/'
  await h.emit('tabs.onUpdated', 1, { status: 'complete' }, h.tabs[0])
  assert.equal(h.session.active, false)
})

test('switching between YouTube tabs and windows is not inactivity', async () => {
  const h = await session({ tabs: [youtube(1, 1, true), youtube(3), youtube(5, 2, true)] })
  await h.activate(3)
  h.win.id = 2
  await h.emit('windows.onFocusChanged', 2)
  assert.equal(h.alarm(), undefined)
  assert.equal(h.session.active, true)
})

test('entering from a non-YouTube window starts the timeout', async () => {
  const h = await session({ tabs: [youtube(1, 1, true), other(2, 2, true)], win: { id: 2, focused: true } })
  assert.equal(h.alarm().scheduledTime, h.clock.now + 5 * minute)
})

test('an overdue alarm ends the session on the next tab event', async () => {
  const h = await session()
  await h.activate(2)
  h.advance(6 * minute)
  await h.activate(1)
  assert.equal(h.session.active, false)
  assert.equal(h.alarm(), undefined)
})

test('unrelated alarms are ignored and a stale alarm in Strict Mode stays harmless', async () => {
  const h = await session()
  await h.fire('daily-reset')
  assert.equal(h.session.active, true)

  await h.strict()
  await h.activate(2)
  assert.equal(h.alarm(), undefined)
  await h.fire('restore-strict')
  assert.equal(h.session.active, false)
  assert.equal(h.local.intentional, 60)
  assert.deepEqual(h.errors, [])
})
