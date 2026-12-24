let active: AbortController | undefined
let currentId: string | null = null
interface ClipSelection {
  id: string
  url: string
  source?: 'direct' | 'intentional'
  search: boolean
  searchUrl?: string
}
let selectedClip: ClipSelection | null = null
let previous = location.href
let navigated = false
let searchSource = false

// Keep reveal state scoped to this document and this exact search query.
let query: string | null = null
let searchVersion = 0
browser.runtime.onMessage.addListener((message: TabMessage) => {
  if (message?.type !== 'mode') return
  query = null
  syncSearch()
})
browser.storage.local.onChanged.addListener((changes) => {
  const change = changes.intentional
  if (!change) return
  const availableBefore = Number(change.oldValue) > 0
  const availableNow = Number(change.newValue) > 0
  if (availableBefore !== availableNow) {
    query = null
    syncSearch()
  }
})
const reveal = document.createElement('button')
reveal.id = 'unscroll-reveal'
reveal.type = 'button'
reveal.onclick = (event) => {
  if (!event.isTrusted) return
  const visible = document.documentElement.toggleAttribute('data-unscroll-reveal')
  reveal.textContent = visible ? 'Hide Shorts' : 'Show Shorts'
  reveal.setAttribute('aria-pressed', String(visible))
}

function syncSearch() {
  if (!document.body) return
  const next =
    location.pathname === '/results' ? new URLSearchParams(location.search).get('search_query') : null
  if (next === query) return
  query = next
  const version = ++searchVersion
  reveal.remove()
  document.documentElement.removeAttribute('data-unscroll-reveal')
  if (!query) return
  request('canReveal').then((enabled) => {
    if (!enabled || version !== searchVersion || query !== next) return
    reveal.textContent = 'Show Shorts'
    reveal.setAttribute('aria-pressed', 'false')
    document.body.append(reveal)
  })
}

// Some YouTube filters are text-only buttons. Observe just the small control bars.
function markControls(root: Element) {
  for (const el of root.querySelectorAll(selectors.control)) {
    el.toggleAttribute('data-unscroll-short-control', el.textContent?.trim() === 'Shorts')
  }
}
const controls = new MutationObserver((records) => {
  const changed = new Set<Element>()
  for (const { target } of records) {
    const root = (target instanceof Element ? target : target.parentElement)?.closest(selectors.controls)
    if (root) changed.add(root)
  }
  changed.forEach(markControls)
})
function observeBar(root: Element) {
  markControls(root)
  controls.observe(root, { childList: true, characterData: true, subtree: true })
}
const newBars = new MutationObserver((records) => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue
      if (node.matches(selectors.controls)) observeBar(node)
      else if (node.childElementCount) node.querySelectorAll(selectors.controls).forEach(observeBar)
    }
  }
})
function watchControls() {
  controls.disconnect()
  newBars.disconnect()
  document.querySelectorAll(selectors.controls).forEach(observeBar)
  if (document.body) newBars.observe(document.body, { childList: true })
  for (const root of document.querySelectorAll(selectors.controlHosts))
    newBars.observe(root, { childList: true, subtree: true })
}

function scan() {
  syncSearch()
  if (location.href !== previous) {
    const before = new URL(previous)
    const priorId = routeVideo(before)
    if (!priorId || priorId !== routeVideo(new URL(location.href))) {
      navigated = true
      searchSource = before.pathname === '/results'
    }
  }
  previous = location.href
  // YouTube may replace both metadata tags while the same Short is still playing.
  const url = new URL(previous)
  if (currentId && onYouTube(url) && url.pathname === '/watch' && routeVideo(url) === currentId) return
  const evidence = Array.from(
    document.querySelectorAll(selectors.evidence),
    (node) => node.getAttribute('href') ?? node.getAttribute('content') ?? ''
  )
  const id = identify(location.href, evidence)
  if (currentId === id) return
  active?.abort()
  currentId = id
  if (!id) selectedClip = null
  if (id) {
    active = new AbortController()
    selectedClip ??= { id, url: location.href, search: false }
    blockFeedNavigation(active.signal)
    guard(active.signal, id, selectedClip, navigated, searchSource)
  }
}

// A same-tab noreferrer link loses both referrer and opener at navigation.
document.addEventListener(
  'click',
  (event) => {
    if (!event.isTrusted || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return
    const link = event.target instanceof Element && event.target.closest('a')
    if (!link || (link.target && link.target !== '_self') || !link.href) return
    const id = identify(link.href, [])
    if (id) void request({ type: 'link', id, search: location.pathname === '/results' })
  },
  true
)

scan()
document.addEventListener('loadstart', scan, true)
document.addEventListener('DOMContentLoaded', scan)
document.addEventListener('DOMContentLoaded', watchControls)
document.addEventListener('yt-navigate-finish', watchControls)
document.addEventListener('yt-page-data-updated', watchControls)
window.addEventListener('pageshow', watchControls)
document.addEventListener('yt-navigate-finish', scan)
document.addEventListener('yt-page-data-updated', scan)
const evidenceObserver = new MutationObserver((records) => {
  if (
    records.some((record) =>
      record.type === 'attributes'
        ? record.target instanceof Element && record.target.matches('meta,link')
        : [...record.addedNodes].some((node) => node instanceof Element && node.matches(selectors.evidence))
    )
  )
    scan()
})
function watchEvidence() {
  if (document.head)
    evidenceObserver.observe(document.head, {
      childList: true,
      attributes: true,
      subtree: true,
      attributeFilter: ['rel', 'property', 'href', 'content']
    })
}
document.addEventListener('DOMContentLoaded', watchEvidence)
window.addEventListener('pageshow', watchEvidence)
window.addEventListener('popstate', scan)
window.addEventListener('pagehide', () => {
  controls.disconnect()
  newBars.disconnect()
  evidenceObserver.disconnect()
  active?.abort()
  selectedClip = null
  currentId = null
  query = null
  reveal.remove()
  document.documentElement.removeAttribute('data-unscroll-reveal')
})
window.addEventListener('pageshow', scan)

function blockFeedNavigation(signal: AbortSignal) {
  const capture = { capture: true, signal }
  for (const name of ['wheel', 'touchmove']) {
    window.addEventListener(
      name,
      (event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('#unscroll-gate, input, textarea, [role="slider"], [contenteditable="true"]')
        )
          return
        event.preventDefault()
        event.stopImmediatePropagation()
      },
      { ...capture, passive: false }
    )
  }
  window.addEventListener(
    'keydown',
    (event) => {
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest('input, textarea, [role="slider"], #unscroll-gate'))
      )
        return
      if (
        ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(event.key) ||
        (event.shiftKey && ['n', 'p'].includes(event.key.toLowerCase()))
      ) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    },
    capture
  )
}
