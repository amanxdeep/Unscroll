function resetDue(now: number, previous = 0) {
  const morning = new Date(now)
  morning.setHours(4, 0, 0, 0)
  if (+morning > now) morning.setDate(morning.getDate() - 1)
  if (+morning <= previous) return previous
  const due = Math.max(+morning, previous + 20 * 3600000)
  return due <= now ? due : previous
}

async function balances(): Promise<Record<string, number>> {
  const state = await browser.storage.local.get(null)
  const due = resetDue(Date.now(), state.due)
  if (due === state.due) return state
  const daily = {due, intentional:60, direct:300, views:0, nextWarning:2 + Math.floor(Math.random() * 4),
    intentionalOverrun:0, directOverrun:0}
  await browser.storage.local.set(daily)
  return daily
}

const idleAlarm = 'restore-strict'
const youtubeTabs = () => browser.tabs.query({url:browser.runtime.getManifest().host_permissions})

async function changeMode(enabled: boolean) {
  const tabs = await youtubeTabs()
  const {intentional} = await balances()
  const active = enabled && intentional > 0 && tabs.length > 0
  await browser.storage.session.set({active})
  await browser.alarms.clear(idleAlarm)
  for (const tab of tabs) {
    if (tab.id !== undefined) void browser.tabs.sendMessage(tab.id, {type:'mode', active, intentional}).catch(() => {})
  }
  if (active) await checkFocus()
  return active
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
  if (win.focused && tabs.some(tab => tab.active && tab.windowId === win.id)) {
    if (alarm) await browser.alarms.clear(idleAlarm)
  } else if (!alarm) browser.alarms.create(idleAlarm, {delayInMinutes:5})
}

const checkTabs = () => { void serial(checkFocus) }
browser.tabs.onActivated.addListener(checkTabs)
browser.tabs.onRemoved.addListener(checkTabs)
browser.tabs.onUpdated.addListener((_, change) => {
  if (change.status === 'complete') checkTabs()
})
browser.windows.onFocusChanged.addListener(checkTabs)
browser.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === idleAlarm) void serial(() => changeMode(false))
})
