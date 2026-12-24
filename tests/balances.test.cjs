'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { extension, morning, hour } = require('./background-fixture.cjs')

const resets = (h) => h.localWrites.filter((write) => 'due' in write)

test('first run records the 4 AM due time with 60 and 300 second balances', async () => {
  const h = extension()
  h.random(0)
  assert.equal((await h.status()).available, true)
  assert.deepEqual(h.local, {
    due: morning,
    intentional: 60,
    direct: 300,
    views: 0,
    nextWarning: 2,
    intentionalOverrun: 0,
    directOverrun: 0
  })
})

test('charges one allowance at a time and records overrun', async () => {
  const h = extension({ local: { due: morning, intentional: 60, direct: 300 } })
  await h.charge('intentional', 75)
  await h.charge('direct', 10)
  assert.deepEqual(
    [h.local.intentional, h.local.intentionalOverrun, h.local.direct, h.local.directOverrun],
    [0, 15, 290, undefined]
  )
  assert.equal(h.local.views, 1)
})

test('balances stay until 4 AM, then reset usage, overrun and the warning point', async () => {
  const h = extension({ local: { due: morning, intentional: 60, direct: 300, views: 0, nextWarning: 3 } })
  await h.charge('intentional', 80)
  await h.charge('direct', 320)
  const spent = { ...h.local }

  h.clock.now = morning + 24 * hour - 1
  await h.status()
  assert.deepEqual(h.local, spent)

  h.random(0.999)
  h.clock.now = morning + 24 * hour
  await h.status()
  assert.deepEqual(h.local, {
    receiptRevision: spent.receiptRevision,
    due: morning + 24 * hour,
    intentional: 60,
    direct: 300,
    views: 0,
    nextWarning: 5,
    intentionalOverrun: 0,
    directOverrun: 0
  })
})

test('the daily reset keeps unrelated settings', async () => {
  const settings = {
    theme: 'dark',
    pending: { intentional: 120, after: morning + 30 * hour },
    history: [3, 1]
  }
  const h = extension({
    now: morning + 24 * hour,
    local: { due: morning, intentional: 0, direct: 12, ...settings }
  })
  await h.status()
  assert.equal(h.local.intentional, 60)
  for (const key of Object.keys(settings)) assert.deepEqual(h.local[key], settings[key])
})

test('concurrent messages at 4 AM reset once and keep the new charge', async () => {
  const h = extension({ now: morning + 24 * hour, local: { due: morning, intentional: 5, direct: 7 } })
  await Promise.all([
    h.status(),
    h.send('canReveal', h.from(1)),
    h.charge('intentional', 10),
    h.entry(),
    h.enable()
  ])
  assert.equal(resets(h).length, 1)
  assert.equal(h.local.intentional, 50)
  await h.status()
  await h.charge('direct', 20)
  assert.equal(resets(h).length, 1)
  assert.deepEqual([h.local.intentional, h.local.direct, h.local.due], [50, 280, morning + 24 * hour])
})
