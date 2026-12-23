interface Settings {
  youtubeOpener: boolean
  intentional?: number
  direct: number
  autoplay: boolean
}

let active: AbortController | undefined
let currentId: string | null = null
let previous = location.href
let navigated = false

function scan() {
  if (location.href !== previous) navigated = true
  previous = location.href
  const evidence = Array.from(document.querySelectorAll(selectors.evidence), node =>
    node.getAttribute('href') ?? node.getAttribute('content') ?? '')
  const id = identify(location.href, evidence)
  if (currentId === id) return
  active?.abort()
  currentId = id
  if (id) {
    active = new AbortController()
    guard(active.signal, id)
  }
}

function guard(signal: AbortSignal, id: string) {
  const capture = { capture: true, signal }
  const dialog = document.createElement('dialog')
  dialog.id = 'unscroll-gate'
  dialog.setAttribute('aria-label', 'Unscroll')
  let settings: Settings | undefined
  let fromYouTube = false
  let allowed: HTMLVideoElement | null = null
  let started = false
  let timedOut = false
  const original = new Map<HTMLVideoElement, boolean>()
  const hold = (video: HTMLVideoElement) => {
    if (!original.has(video)) original.set(video, video.muted)
    video.muted = true
    video.pause()
  }
  function back() {
    if (history.length > 1) history.back()
    else location.assign('https://www.youtube.com/')
  }
  function button(text: string, action: () => void) {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = action
    return b
  }
  function show(text: string, label?: string, run?: () => void) {
    if (!document.body || signal.aborted) return
    const heading = document.createElement('h2')
    heading.textContent = text
    dialog.replaceChildren(heading, button('Go Back', back))
    if (label && run) dialog.append(button(label, run))
    if (!dialog.isConnected) document.body.append(dialog)
    if (!dialog.open) dialog.showModal()
  }
  function start(video: HTMLVideoElement) {
    allowed = video
    started = true
    dialog.close()
    video.loop = false
    video.muted = original.get(video) ?? false
    video.play().catch(() => {
      if (!signal.aborted && video === allowed) show('Playback paused', 'Play', () => start(video))
    })
  }
  function update() {
    if (signal.aborted || started) return
    const video = document.querySelector<HTMLVideoElement>(selectors.player) ?? document.querySelector('video')
    if (video) hold(video)
    if (!settings) return
    const balance = fromYouTube ? settings.intentional : settings.direct
    if (balance === undefined) return show('Intentional Mode required')
    if (balance <= 0) return show('That’s enough for today.')
    if (!video && timedOut) return show('Unable to find the player. Protection may be incomplete.')
    if (!video || (!video.readyState && !video.error && !timedOut)) {
      if (video) video.preload = 'metadata'
      return show('Checking this Short…')
    }
    if (video.error) return show('Unable to load this Short')
    if (gate(balance, video.duration) === 'too-long') return show('This Short is too long for today’s limit.')
    if (fromYouTube && settings.autoplay) return start(video)
    show(fromYouTube ? 'Play this Short?' : 'Watch this one Short?', fromYouTube ? 'Play' : 'Watch', () => start(video))
  }

  dialog.oncancel = event => event.preventDefault()
  document.addEventListener('play', event => {
    if (event.target instanceof HTMLVideoElement && event.target !== allowed) hold(event.target)
  }, capture)
  for (const event of ['loadstart', 'loadedmetadata', 'durationchange', 'error', 'DOMContentLoaded']) {
    document.addEventListener(event, update, capture)
  }
  document.addEventListener('ended', event => {
    if (event.target !== allowed || !allowed) return
    const video = allowed
    allowed = null
    show('End of Short', 'Replay', () => start(video))
    if (!fromYouTube) dialog.querySelector('button')?.remove()
  }, capture)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && allowed) {
      const video = allowed
      allowed = null
      video.pause()
      show('Playback paused', 'Play', () => start(video))
    }
  }, { signal })
  for (const name of ['wheel', 'touchmove']) {
    window.addEventListener(name, event => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }, { ...capture, passive: false })
  }
  window.addEventListener('keydown', event => {
    if (['ArrowDown','ArrowUp','PageDown','PageUp'].includes(event.key)) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, capture)
  const metadataTimeout = window.setTimeout(() => {
    timedOut = true
    if (!document.querySelector('video')?.readyState) update()
  }, 8000)
  signal.addEventListener('abort', () => {
    clearTimeout(metadataTimeout)
    dialog.remove()
    for (const [video, muted] of original) video.muted = muted
  })
  update()
  browser.runtime.sendMessage('entry').then((value: Settings) => {
    settings = value
    fromYouTube = internal(document.referrer, value.youtubeOpener, navigated, id)
    update()
  }).catch(() => show('Unable to check this Short'))
}

scan()
document.addEventListener('loadstart', scan, true)
document.addEventListener('DOMContentLoaded', scan)
document.addEventListener('yt-navigate-finish', scan)
window.addEventListener('popstate', scan)
window.addEventListener('pagehide', () => {
  active?.abort()
  currentId = null
})
window.addEventListener('pageshow', scan)
