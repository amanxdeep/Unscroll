// Drop the opener on completion. Firefox can keep it across later address-bar visits.
// These hints live only for a single navigation, never in extension storage.
type LinkHint = { id: string; search: boolean; created: number; replay?: 'direct' | 'intentional' }
const links = new Map<number, LinkHint>()
const newTabs = new Set<number>()
browser.tabs.onCreated.addListener((tab) => {
  if (tab.id !== undefined && tab.openerTabId !== undefined) newTabs.add(tab.id)
})
browser.tabs.onUpdated.addListener((id, change) => {
  if (change.status === 'complete') newTabs.delete(id)
})
browser.tabs.onRemoved.addListener((id) => {
  newTabs.delete(id)
  links.delete(id)
})

async function privateStatus() {
  const allowed = await browser.extension.isAllowedIncognitoAccess()
  await browser.action.setBadgeText({ text: allowed ? '' : '!' })
  await browser.action.setTitle({
    title: allowed
      ? 'Unscroll'
      : 'Unscroll is off in private windows. Allow private access in Firefox Add-ons.'
  })
}
void privateStatus()

// Serialize storage updates from normal and private windows. Store only aggregates.
let pending = Promise.resolve()
function serial<T>(task: () => Promise<T>) {
  const result = pending.then(task)
  pending = result.then(
    () => {},
    (error) => console.error(error)
  )
  return result
}
void serial(async () => {
  scheduleAccountingWake(await balances())
})
browser.runtime.onMessage.addListener((input: Command | ActionRequest, sender) => {
  const message = typeof input === 'object' ? input : undefined
  const popupSource = sender.url === browser.runtime.getURL('popup.html')
  const settingsSource = sender.url === browser.runtime.getURL('settings.html')
  const historySource = sender.url === browser.runtime.getURL('history.html')
  if (historySource) {
    if (input === 'history')
      return serial(async () => {
        const state = await balances()
        return historySummary(await readHistory(), state.due)
      })
    const tab = sender.tab?.id
    if (tab === undefined) return
    if (input === 'prepareClear' || input === 'cancelClear' || message?.type === 'clearHistory')
      return serial(async () => {
        const { clearRequests = {} } = await browser.storage.session.get('clearRequests')
        if (input === 'prepareClear') {
          const at = Date.now()
          clearRequests[tab] = at
          await browser.storage.session.set({ clearRequests })
          return at
        }
        if (input === 'cancelClear') {
          delete clearRequests[tab]
          await browser.storage.session.set({ clearRequests })
          return true
        }
        const at = clearRequests[tab]
        if (
          !Number.isFinite(at) ||
          Date.now() - at < 30000 ||
          message?.type !== 'clearHistory' ||
          message.phrase !== 'DELETE MY HISTORY' ||
          message.confirm !== true
        )
          return false
        await removeHistory()
        await browser.storage.session.remove('clearRequests')
        return true
      })
  }
  if (popupSource || settingsSource) {
    if (settingsSource && input === 'enable') return serial(() => changeMode(true))
    if (input === 'limits')
      return serial(async () => {
        const state = await balances()
        return {
          limits: { intentional: limitFor(state, 'intentional'), direct: limitFor(state, 'direct') },
          pending: state.pendingLimits ?? {}
        }
      })
    if (
      message?.type === 'setLimit' &&
      buckets.includes(message.bucket) &&
      typeof message.minutes === 'number'
    )
      return serial(async () => {
        const state = changeLimit(await balances(), message.bucket, message.minutes, Date.now())
        await browser.storage.local.set(state)
        scheduleAccountingWake(state)
        if (message.bucket === 'intentional' && state.intentional === 0) await restoreIfSpent()
        return true
      })
    if (message?.type === 'cancelLimit' && buckets.includes(message.bucket))
      return serial(async () => {
        const state = cancelLimit(await balances(), message.bucket)
        await browser.storage.local.set(state)
        scheduleAccountingWake(state)
        return true
      })
    if (input === 'status')
      return serial(async () => ({
        active: !!(await browser.storage.session.get('active')).active,
        available: (await balances()).intentional > 0,
        allowed: await browser.extension.isAllowedIncognitoAccess()
      }))
  }
  if (input === 'strict') return serial(() => changeMode(false))
  if (!sender.tab) return
  if (message?.type === 'link' && sender.tab.id !== undefined && typeof message.id === 'string') {
    const tabId = sender.tab.id
    const hint: LinkHint = { id: message.id, search: message.search === true, created: Date.now() }
    if (message.replay === 'direct' || message.replay === 'intentional') hint.replay = message.replay
    links.set(tabId, hint)
    setTimeout(
      () => {
        if (links.get(tabId) === hint) links.delete(tabId)
      },
      hint.replay ? 30000 : 5000
    )
    return Promise.resolve(true)
  }
  if (input === 'canReveal') {
    return serial(
      async () => !!(await browser.storage.session.get('active')).active && (await balances()).intentional > 0
    )
  }
  if (message?.type === 'entry' && typeof message.id === 'string')
    return entry(sender.tab, message.id, message.navigationStart)
  if (sender.tab.id !== undefined && (sender.frameId === undefined || sender.frameId === 0)) {
    const tab = sender.tab.id
    if (message?.type === 'claim') return serial(() => claimPlayback(tab, message))
    if (message?.type === 'continueWarning' && typeof message.token === 'string')
      return serial(() => continueViewing(tab, message.token))
    const release = message?.type === 'release'
    if ((message?.type === 'receipt' || release) && validReceipt(message))
      return serial(async () => {
        try {
          return await acceptReceipt(tab, message, release)
        } catch (error) {
          // The sending page may be gone. Retry its final cumulative receipt once in this queue slot.
          if (!release) throw error
          return acceptReceipt(tab, message, true)
        }
      })
  }
})

async function entry(tab: browser.tabs.Tab, id: string, navigationStart?: number): Promise<Settings> {
  const hint = tab.id === undefined ? undefined : links.get(tab.id)
  if (tab.id !== undefined) links.delete(tab.id)
  // A slow Replay can take longer than five seconds to reach document_start.
  // Only the navigation initiated in that window may consume the one-shot hint.
  const clicked =
    hint &&
    hint.id === id &&
    (hint.replay
      ? typeof navigationStart === 'number' &&
        Number.isFinite(navigationStart) &&
        // Firefox rounds the page and background clocks independently.
        navigationStart >= hint.created - 5 &&
        navigationStart <= hint.created + 5000 &&
        Date.now() - hint.created < 30000
      : Date.now() - hint.created < 5000)
  const opener = tab.id !== undefined && newTabs.has(tab.id) ? tab.openerTabId : undefined
  const parent = opener === undefined ? undefined : await browser.tabs.get(opener).catch(() => undefined)
  const state = await serial(balances)
  const { active } = await browser.storage.session.get('active')
  const source = parent?.url && URL.canParse(parent.url) ? new URL(parent.url) : undefined
  return {
    replay: clicked ? hint.replay : undefined,
    youtubeOpener: !!clicked || (!!source && onYouTube(source)),
    searchUrl:
      source && onYouTube(source) && source.pathname === '/results' && parent?.incognito === tab.incognito
        ? source.href
        : undefined,
    search: !!(clicked && hint.search) || source?.pathname === '/results',
    active: !!active,
    intentional: active || !state.intentional ? state.intentional : undefined,
    direct: state.direct
  }
}
