type ViewingWarning = { tab: number; token: string; count: number; openedAt: number }
const warningAlarm = 'viewing-warning-timeout'
async function getViewingWarning(): Promise<ViewingWarning | undefined> {
  return (await browser.storage.session.get('viewingWarning')).viewingWarning
}
async function clearViewingWarning() {
  await browser.storage.session.remove('viewingWarning')
  await browser.alarms.clear(warningAlarm)
}
async function openViewingWarning(lease: PlaybackLease, count: number) {
  if (!(await browser.storage.session.get('active')).active || (await getViewingWarning())) return
  const warning: ViewingWarning = { tab: lease.tab, token: lease.token, count, openedAt: Date.now() }
  try {
    await browser.storage.session.set({ viewingWarning: warning })
    browser.alarms.create(warningAlarm, { when: warning.openedAt + 30000 })
    if ((await notifyTab(lease.tab, { type: 'viewingWarning', ...warning })) !== true) await changeMode(false)
  } catch {
    // A consumed threshold must interrupt access even if delivery fails.
    await changeMode(false)
  }
}
async function continueViewing(tab: number, token: string) {
  const warning = await getViewingWarning()
  if (!warning || warning.tab !== tab || warning.token !== token || !(await foreground(tab))) return false
  const elapsed = Date.now() - warning.openedAt
  if (elapsed >= 30000) {
    await changeMode(false)
    return false
  }
  if (elapsed < 5000 || !(await browser.storage.session.get('active')).active) return false
  await clearViewingWarning()
  return true
}
browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== warningAlarm) return
  void serial(async () => {
    const warning = await getViewingWarning()
    if (!warning) return
    if (Date.now() - warning.openedAt >= 30000) await changeMode(false)
    else browser.alarms.create(warningAlarm, { when: warning.openedAt + 30000 })
  })
})
