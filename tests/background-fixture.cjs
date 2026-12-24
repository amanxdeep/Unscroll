'use strict'
const vm = require('node:vm')
const { runtime, manifest } = require('./runtime.cjs')

// Runs the compiled background scripts in manifest order against small Firefox mocks.
const hour = 3600000
const morning = +new Date(2026, 0, 12, 4)
const flush = () => new Promise(setImmediate)
const plain = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)))

function extension({
  now = morning + 10 * hour,
  local = {},
  tabs,
  win = { id: 1, focused: true },
  alarms = []
} = {}) {
  const clock = { now }
  class FakeDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [clock.now]))
    }
    static now() {
      return clock.now
    }
  }
  const area = (data) => ({
    data,
    writes: [],
    async get(keys) {
      const copy = structuredClone(this.data)
      return keys == null
        ? copy
        : Object.fromEntries(
            [keys]
              .flat()
              .filter((k) => k in copy)
              .map((k) => [k, copy[k]])
          )
    },
    async remove(keys) {
      for (const key of [keys].flat()) delete this.data[key]
    },
    async set(items) {
      this.writes.push(structuredClone(items))
      Object.assign(this.data, structuredClone(items))
    }
  })
  tabs ??= [{ id: 1, windowId: 1, active: true, url: 'https://www.youtube.com/results?search_query=x' }]
  const scheduled = new Map(alarms.map((alarm) => [alarm.name, alarm]))
  const sent = [],
    errors = [],
    unreachable = new Set(),
    events = {}
  const on = (name) =>
    (events[name] = {
      listeners: [],
      addListener(f) {
        this.listeners.push(f)
      }
    })
  const browser = {
    storage: { local: area(structuredClone(local)), session: area({}) },
    tabs: {
      onCreated: on('tabs.onCreated'),
      onUpdated: on('tabs.onUpdated'),
      onRemoved: on('tabs.onRemoved'),
      onActivated: on('tabs.onActivated'),
      async query({ url }) {
        return structuredClone(tabs.filter((tab) => url.some((p) => tab.url.startsWith(p.slice(0, -1)))))
      },
      async get(id) {
        const tab = tabs.find((t) => t.id === id)
        if (!tab) throw new Error('Invalid tab')
        return structuredClone(tab)
      },
      async sendMessage(id, message) {
        sent.push({ id, message: plain(message) })
        if (unreachable.has(id)) throw new Error('Receiving end does not exist')
      }
    },
    windows: {
      onFocusChanged: on('windows.onFocusChanged'),
      async get(id) {
        return { id, focused: win.focused && win.id === id }
      },
      async getLastFocused() {
        return { ...win }
      }
    },
    alarms: {
      onAlarm: on('alarms.onAlarm'),
      async create(name, { delayInMinutes, when }) {
        scheduled.set(name, { name, scheduledTime: when ?? clock.now + delayInMinutes * 60000 })
      },
      async get(name) {
        const alarm = scheduled.get(name)
        return alarm && { ...alarm }
      },
      async clear(name) {
        return scheduled.delete(name)
      }
    },
    runtime: {
      onMessage: on('runtime.onMessage'),
      getManifest: () => manifest,
      getURL: (path) => 'moz-extension://unscroll/' + path
    },
    extension: {
      async isAllowedIncognitoAccess() {
        return true
      }
    },
    action: { async setBadgeText() {}, async setTitle() {} }
  }
  const context = runtime({
    browser,
    Date: FakeDate,
    URL,
    setTimeout: () => 0,
    console: { error: (error) => errors.push(error), log() {}, warn() {} }
  })
  const emit = async (name, ...args) => {
    for (const f of events[name].listeners) f(...args)
    await flush()
  }
  const from = (id) => ({
    tab: structuredClone(tabs.find((t) => t.id === id)),
    url: tabs.find((t) => t.id === id).url
  })
  const settings = { url: browser.runtime.getURL('settings.html') }
  const popup = { url: browser.runtime.getURL('popup.html') }
  async function send(message, sender) {
    const value = await events['runtime.onMessage'].listeners
      .map((f) => f(message, sender))
      .find((r) => r !== undefined)
    await flush()
    return plain(value)
  }
  return {
    clock,
    tabs,
    win,
    sent,
    errors,
    unreachable,
    scheduled,
    emit,
    send,
    from,
    local: browser.storage.local.data,
    session: browser.storage.session.data,
    localWrites: browser.storage.local.writes,
    random: (value) => vm.runInContext(`Math.random = () => ${value}`, context),
    alarm: () => scheduled.get('restore-strict'),
    advance: (ms) => {
      clock.now += ms
    },
    enable: () => send('enable', settings),
    status: () => send('status', popup),
    strict: (id = tabs[0].id) => send('strict', from(id)),
    entry: (id = tabs[0].id) => send({ type: 'entry', id: 'clip' }, from(id)),
    async charge(bucket, seconds) {
      const sender = from(tabs[0].id)
      if (bucket === 'intentional' && !browser.storage.session.data.active) await send('enable', settings)
      const token = bucket + clock.now
      const claim = await send(
        { type: 'claim', token, bucket, duration: seconds, total: 0, resume: false },
        sender
      )
      if (!claim.ok) throw Error(claim.reason)
      if (!Number.isFinite(claim.remaining)) throw Error('Invalid remaining time')
      return send({ type: 'release', token, total: seconds, at: clock.now }, sender)
    },
    async fire(name) {
      const alarm = scheduled.get(name) ?? { name, scheduledTime: clock.now }
      scheduled.delete(name)
      await emit('alarms.onAlarm', alarm)
    },
    async activate(id) {
      const target = tabs.find((t) => t.id === id)
      for (const tab of tabs) if (tab.windowId === target.windowId) tab.active = tab === target
      await emit('tabs.onActivated', { tabId: id, windowId: target.windowId })
    },
    async close(id) {
      const index = tabs.findIndex((t) => t.id === id)
      const [tab] = tabs.splice(index, 1)
      await emit('tabs.onRemoved', id, { windowId: tab.windowId, isWindowClosing: false })
    }
  }
}
module.exports = { extension, morning, hour }
