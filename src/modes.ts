function resetDue(now: number, previous = 0) {
  const morning = new Date(now)
  morning.setHours(4, 0, 0, 0)
  if (+morning > now) morning.setDate(morning.getDate() - 1)
  if (+morning <= previous) return previous
  const due = Math.max(+morning, previous + 20 * 3600000)
  return due <= now ? due : previous
}

async function balances(): Promise<DailyBalances> {
  const stored = (await browser.storage.local.get([
    'due',
    'intentional',
    'direct',
    'views',
    'nextWarning',
    'intentionalOverrun',
    'directOverrun',
    'limits',
    'pendingLimits'
  ])) as Partial<DailyBalances>
  const now = Date.now()
  if (stored.due !== undefined && (!Number.isFinite(stored.due) || stored.due <= 0))
    throw Error('Invalid reset boundary')
  if (
    stored.pendingLimits &&
    Object.keys(stored.pendingLimits).some((key) => key !== 'direct' && key !== 'intentional')
  )
    throw Error('Unknown pending limit')
  for (const bucket of buckets) {
    const limit = stored.limits?.[bucket]
    if (limit !== undefined && (typeof limit !== 'number' || !choices[bucket].includes(limit / 60)))
      throw Error('Invalid stored limit')
    const pending = stored.pendingLimits?.[bucket]
    if (
      pending !== undefined &&
      (!pending ||
        typeof pending.limit !== 'number' ||
        !Number.isFinite(pending.at) ||
        !choices[bucket].includes(pending.limit / 60))
    )
      throw Error('Invalid pending limit')
  }
  const due = resetDue(now, stored.due)
  if (due !== stored.due && (stored.due !== undefined || Object.keys(stored).length === 0)) {
    const daily: DailyBalances = {
      due,
      intentional: stored.limits?.intentional ?? defaultLimits.intentional,
      direct: stored.limits?.direct ?? defaultLimits.direct,
      views: 0,
      nextWarning: 2 + Math.floor(Math.random() * 4),
      intentionalOverrun: 0,
      directOverrun: 0
    }
    if (stored.limits) daily.limits = stored.limits
    if (stored.pendingLimits) daily.pendingLimits = stored.pendingLimits
    const state = applyDueLimits(daily, now)
    await browser.storage.local.set(state)
    scheduleAccountingWake(state)
    return state
  }
  if (stored.due === undefined) throw Error('Missing daily boundary')
  for (const bucket of buckets) {
    const value = stored[bucket]
    if (
      value === undefined ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > (stored.limits?.[bucket] ?? defaultLimits[bucket])
    )
      stored[bucket] = 0
    const overrun = stored[overrunKey(bucket)]
    if (overrun !== undefined && (!Number.isFinite(overrun) || overrun < 0)) throw Error('Invalid overrun')
  }
  // Earlier profiles may have a balance without an overrun counter.
  const state = { intentionalOverrun: 0, directOverrun: 0, ...stored } as DailyBalances
  const next = applyDueLimits(state, now)
  if (next !== state) {
    await browser.storage.local.set(next)
    scheduleAccountingWake(next)
  }
  return next
}

const accountingAlarm = 'accounting-due'
function scheduleAccountingWake(state: DailyBalances) {
  browser.alarms.create(accountingAlarm, { when: Math.max(Date.now() + 1, nextAccountingDue(state)) })
}

const idleAlarm = 'restore-strict'
const youtubeTabs = () => browser.tabs.query({ url: browser.runtime.getManifest().host_permissions })

async function changeMode(enabled: boolean) {
  const tabs = await youtubeTabs()
  const { intentional } = await balances()
  const active = enabled && intentional > 0 && tabs.length > 0
  await browser.storage.session.set({ active })
  if (!active) {
    const owner = await getLease()
    if (owner?.bucket === 'intentional' && !owner.revoked)
      await browser.storage.session.set({ playbackLease: { ...owner, revoked: true } })
    await clearViewingWarning()
    await dropIntentionalSuspensions()
  }
  await browser.alarms.clear(idleAlarm)
  for (const tab of tabs) {
    if (tab.id !== undefined) void notifyTab(tab.id, { type: 'mode', active, intentional }).catch(() => {})
  }
  if (active) await checkFocus()
  return active
}

async function restoreIfSpent() {
  if (!(await browser.storage.session.get('active')).active) return
  const state = await balances()
  if (state.intentional > 0) return
  const owner = await getLease()
  if (state.intentionalOverrun < 30) {
    if (
      owner?.bucket === 'intentional' &&
      !owner.revoked &&
      owner.due === state.due &&
      owner.total > (owner.dayBase ?? 0)
    )
      return
    if (
      Object.values(await suspendedPlays()).some(
        (play) => play.bucket === 'intentional' && play.grace && play.due === state.due
      )
    )
      return
  }
  await changeMode(false)
}

async function checkFocus() {
  if (!(await browser.storage.session.get('active')).active) return
  const tabs = await youtubeTabs()
  const alarm = await browser.alarms.get(idleAlarm)
  if (!tabs.length || (alarm && alarm.scheduledTime <= Date.now())) {
    await changeMode(false)
    return
  }
  const win = await browser.windows.getLastFocused()
  if (win.focused && tabs.some((tab) => tab.active && tab.windowId === win.id)) {
    if (alarm) await browser.alarms.clear(idleAlarm)
  } else if (!alarm) browser.alarms.create(idleAlarm, { delayInMinutes: 5 })
}

const checkTabs = () => {
  void serial(checkFocus)
}
browser.tabs.onActivated.addListener(checkTabs)
browser.tabs.onRemoved.addListener(checkTabs)
browser.tabs.onUpdated.addListener((_, change) => {
  if (change.status === 'complete') checkTabs()
})
browser.windows.onFocusChanged.addListener(checkTabs)
browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === idleAlarm) void serial(() => changeMode(false))
  if (alarm.name === accountingAlarm)
    void serial(async () => {
      scheduleAccountingWake(await balances())
    })
})
