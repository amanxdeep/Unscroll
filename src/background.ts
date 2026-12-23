// Drop the opener on completion. Firefox can keep it across later address-bar visits.
// These hints live only for a single navigation, never in extension storage.
type LinkHint = {id: string, search: boolean, replay?: 'direct' | 'intentional'}
const links = new Map<number, LinkHint>()
const newTabs = new Set<number>()
browser.tabs.onCreated.addListener(tab => {
  if (tab.id !== undefined && tab.openerTabId !== undefined) newTabs.add(tab.id)
})
browser.tabs.onUpdated.addListener((id, change) => {
  if (change.status === 'complete') newTabs.delete(id)
})
browser.tabs.onRemoved.addListener(id => {
  newTabs.delete(id)
  links.delete(id)
})

async function privateStatus() {
  const allowed = await browser.extension.isAllowedIncognitoAccess()
  await browser.action.setBadgeText({text: allowed ? '' : '!'})
  await browser.action.setTitle({title: allowed ? 'Unscroll · M1' :
    'Unscroll is off in private windows. Allow private access in Firefox Add-ons.'})
}
void privateStatus()

// Serialize storage updates from normal and private windows. Store only aggregates.
let pending = Promise.resolve()
browser.runtime.onMessage.addListener((message, sender) => {
  if (!sender.tab) return
  if (message?.type === 'link' && sender.tab.id !== undefined && typeof message.id === 'string') {
    const tabId = sender.tab.id
    const hint: LinkHint = {id:message.id, search:message.search === true}
    if (message.replay === 'direct' || message.replay === 'intentional') hint.replay = message.replay
    links.set(tabId, hint)
    setTimeout(() => { if (links.get(tabId) === hint) links.delete(tabId) }, 5000)
    return Promise.resolve(true)
  }
  if (message === 'canReveal') {
    return browser.storage.session.get('intentional').then(state => state.intentional > 0)
  }
  if (message?.type === 'entry') return entry(sender.tab, message.id)
  if (message?.type === 'charge' && ['direct','intentional'].includes(message.bucket)
      && Number.isFinite(message.seconds) && message.seconds > 0) {
    const write = pending.then(() => charge(message.bucket, message.seconds, message.qualifies === true))
    pending = write.catch(() => {})
    return write
  }
})

async function charge(bucket: 'direct' | 'intentional', seconds: number, qualifies: boolean) {
  const state = await browser.storage.session.get(null)
  const left = (state[bucket] ?? (bucket === 'direct' ? 300 : 0)) - seconds
  const update: Record<string, number> = { [bucket]: Math.max(0, left) }
  const overrun = bucket + 'Overrun'
  if (left < 0) update[overrun] = (state[overrun] ?? 0) - left
  if (qualifies && bucket === 'intentional') {
    update.views = (state.views ?? 0) + 1
    const interval = () => 2 + Math.floor(Math.random() * 4)
    const next = state.nextWarning ?? interval()
    update.nextWarning = update.views >= next ? update.views + interval() : next
  }
  await browser.storage.session.set(update)
}

async function entry(tab: browser.tabs.Tab, id: string) {
  const hint = tab.id === undefined ? undefined : links.get(tab.id)
  if (tab.id !== undefined) links.delete(tab.id)
  const clicked = hint && hint.id === id
  const opener = tab.id !== undefined && newTabs.has(tab.id) ? tab.openerTabId : undefined
  const parent = opener === undefined ? undefined : await browser.tabs.get(opener).catch(() => undefined)
  await pending
  const state = await browser.storage.session.get(['intentional','direct'])
  const source = parent?.url && URL.canParse(parent.url) ? new URL(parent.url) : undefined
  return {
    replay: clicked ? hint.replay : undefined,
    youtubeOpener: !!clicked || (!!source && onYouTube(source)),
    search: !!(clicked && hint.search) || source?.pathname === '/results',
    intentional: state.intentional,
    direct: state.direct ?? 300
  }
}
