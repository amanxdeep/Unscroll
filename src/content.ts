interface Settings {
  active: boolean
  replay?: 'direct' | 'intentional'
  youtubeOpener: boolean
  search: boolean
  intentional?: number
  direct: number
}

let active: AbortController | undefined
let currentId: string | null = null
interface ClipSelection {
  id: string
  url: string
  source?: 'direct' | 'intentional'
  search: boolean
}
let selectedClip: ClipSelection | null = null
let previous = location.href
let navigated = false
let searchSource = false

// Keep reveal state scoped to this document and this exact search query.
let query: string | null = null
let searchVersion = 0
let viewingWarningHandler: ((message: ViewingWarningMessage) => void) | undefined
interface ViewingWarningMessage {type:string, token:string, count:number, openedAt:number}
let leasePauseHandler: ((message: {type:string,token:string}) => Promise<unknown> | undefined) | undefined
browser.runtime.onMessage.addListener(message => {
  if (message?.type === 'pauseLease') return leasePauseHandler?.(message) ?? Promise.resolve(false)
  if (message?.type === 'viewingWarning') {viewingWarningHandler?.(message); return}
  if (message?.type !== 'mode') return
  query = null
  syncSearch()
})
browser.storage.local.onChanged.addListener(changes => {
  const change=changes.intentional
  if (change && (Number(change.oldValue)>0)!==(Number(change.newValue)>0)) {query=null;syncSearch()}
})
const reveal = document.createElement('button')
reveal.id = 'unscroll-reveal'
reveal.type = 'button'
reveal.onclick = event => {
  if (!event.isTrusted) return
  const visible = document.documentElement.toggleAttribute('data-unscroll-reveal')
  reveal.textContent = visible ? 'Hide Shorts' : 'Show Shorts'
  reveal.setAttribute('aria-pressed', String(visible))
}

function syncSearch() {
  if (!document.body) return
  const next = location.pathname === '/results' ? new URLSearchParams(location.search).get('search_query') : null
  if (next === query) return
  query = next
  const version = ++searchVersion
  reveal.remove()
  document.documentElement.removeAttribute('data-unscroll-reveal')
  if (!query) return
  browser.runtime.sendMessage('canReveal').then(enabled => {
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
const controls = new MutationObserver(records => {
  const changed = new Set<Element>()
  for (const {target} of records) {
    const root = (target instanceof Element ? target : target.parentElement)?.closest(selectors.controls)
    if (root) changed.add(root)
  }
  changed.forEach(markControls)
})
function watchControls() {
  controls.disconnect()
  for (const root of document.querySelectorAll(selectors.controls)) {
    markControls(root)
    controls.observe(root, {childList:true, characterData:true, subtree:true})
  }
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
  const evidence = Array.from(document.querySelectorAll(selectors.evidence), node =>
    node.getAttribute('href') ?? node.getAttribute('content') ?? '')
  const id = identify(location.href, evidence)
  if (currentId === id) return
  active?.abort()
  currentId = id
  if (!id) selectedClip = null
  if (id) {
    active = new AbortController()
    selectedClip ??= {id, url:location.href, search:false}
    guard(active.signal, id, selectedClip)
  }
}

function guard(signal: AbortSignal, id: string, selected: ClipSelection) {
  const advanced = selected.id !== id
  const loopGuard = new MutationObserver(records => {
    for (const {target} of records) {
      if (target === allowed && allowed?.loop) allowed.loop = false
    }
  })
  const capture = { capture: true, signal }
  const dialog = document.createElement('dialog')
  dialog.id = 'unscroll-gate'
  dialog.setAttribute('aria-label', 'Unscroll')
  let settings: Settings | undefined
  let fromYouTube = false
  let allowed: HTMLVideoElement | null = null
  let started = false
  let revision = 0
  let search = false
  let meter: PlaybackMeter | undefined
  let token: string | undefined
  let playDue: number | undefined
  let playBase = 0
  let starting = false
  let pendingToken: string | undefined
  let warningOpen = false
  let continueTimer: number | undefined
  let timer: number | undefined
  let warned = false
  let startedAboveWarning = false
  const warning = document.createElement('div')
  warning.id = 'unscroll-warning'
  warning.setAttribute('role', 'status')
  const exhausted = 'That’s enough for today.'
  const reminders = ['The feed is endless. Your time isn’t.', 'Make time for what you came here to do.', 'A small pause protects the rest of your day.']
  const stopReminder = reminders[Math.floor(Math.random()*reminders.length)]
  let timedOut = false
  const original = new Map<HTMLVideoElement, boolean>()
  const hold = (video: HTMLVideoElement) => {
    if (!original.has(video)) original.set(video, video.muted)
    if (!video.muted) video.muted = true
    video.pause()
  }
  function back() {
    if (history.length > 1) history.back()
    else location.assign(youtubeHome())
  }
  function button(text: string, action: () => void) {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = event => {if(event.isTrusted) action()}
    return b
  }
  const exit = button('Return to Strict Mode', () => {
    allowed?.pause()
    void browser.runtime.sendMessage('strict')
  })
  exit.id = 'unscroll-exit'
  function placeExit() {
    if (!settings?.active || signal.aborted || warningOpen) return exit.remove()
    const host = dialog.open ? dialog : document.fullscreenElement ?? document.body
    if (host && exit.parentElement !== host) host.append(exit)
  }
  document.addEventListener('fullscreenchange', placeExit, {signal})
  function modeChanged(message: {type:string, active:boolean, intentional:number}) {
    if (message?.type !== 'mode' || !settings) return
    settings.active = message.active
    settings.intentional = message.active || !message.intentional ? message.intentional : undefined
    placeExit()
    if (!fromYouTube && selected.source !== 'intentional') return
    revision++
    if (!message.active) {
      closeViewingWarning()
      settle(true,true)
      if (allowed) hold(allowed)
      allowed = null
      meter = undefined
      token = undefined
      warned = false
      started = false
      warning.remove()
      settings.replay = undefined
    }
    update()
  }
  browser.runtime.onMessage.addListener(modeChanged)
  function balancesChanged(changes: Record<string,browser.storage.StorageChange>) {
    if (!settings || signal.aborted) return
    if (changes.direct && typeof changes.direct.newValue === 'number') settings.direct=changes.direct.newValue
    if (changes.intentional && typeof changes.intentional.newValue === 'number') {
      const left=changes.intentional.newValue
      settings.intentional=settings.active || left===0 ? left : undefined
    }
    const balance = fromYouTube ? changes.intentional : changes.direct
    if (balance && balance.oldValue === 0 && Number(balance.newValue) > 0 &&
        dialog.open && dialog.querySelector('h2')?.textContent === exhausted) started = false
    if (!started) update()
    else if (dialog.open && dialog.querySelector('h2')?.textContent==='End of Short'
             && (fromYouTube?settings.intentional:settings.direct)===0) show(exhausted)
  }
  browser.storage.local.onChanged.addListener(balancesChanged)
  function finish() {
    if (fromYouTube && meter && meter.remaining <= 0) {
      meter = undefined
      void browser.runtime.sendMessage('strict')
    }
  }
  function show(text: string, label?: string, run?: () => void) {
    if (!document.body || signal.aborted || (warningOpen && text !== exhausted)) return
    if (warningOpen) closeViewingWarning()
    // Repeated media events should not detach the focused consent button.
    if (dialog.open && dialog.firstElementChild?.textContent === text) {
      const last = dialog.lastElementChild === exit ? exit.previousElementSibling : dialog.lastElementChild
      if (!run) return
      if (last instanceof HTMLButtonElement && last.textContent === label) {
        last.onclick = event => {if(event.isTrusted) run()}
        return
      }
    }
    const heading = document.createElement('h2')
    heading.textContent = text
    if (text === exhausted) {
      const reminder = document.createElement('p')
      reminder.textContent = stopReminder
      dialog.replaceChildren(heading,reminder,button('Back to YouTube',() => location.assign(youtubeHome())))
    } else {
      dialog.replaceChildren(heading, button('Go Back', back))
      if (label && run) dialog.append(button(label, run))
    }
    if (!dialog.isConnected) document.body.append(dialog)
    if (!dialog.open) dialog.showModal()
    placeExit()
  }
  function settle(send = true, release = false) {
    clearTimeout(timer)
    if (!meter || !token) return undefined
    const {seconds} = meter.stop(performance.now())
    const receipt = {token,total:meter.total,at:Date.now()}
    if (send && (seconds > 0 || release)) {
      const settledToken = token
      void browser.runtime.sendMessage({type:release ? 'release' : 'receipt', ...receipt}).then(result => {
        if (release || signal.aborted || token !== settledToken || !allowed || !meter) return
        if (!result?.ok) {
          const video = allowed
          allowed = null
          const final = settle(false)
          hold(video)
          // A reset updates the same lease; settle the tail before asking for
          // a fresh explicit Play. An invalid/revoked lease is never renewed silently.
          if ((result?.reason === 'reset' || result?.reason === 'focus') && final && final.total > receipt.total)
            void browser.runtime.sendMessage({type:'receipt',...final}).catch(()=>{})
          show('Playback paused','Play',()=>start(video,true))
        } else if (typeof result.remaining === 'number') meter.remaining = Math.min(meter.remaining,result.remaining)
      }).catch(() => {
        if (signal.aborted || token !== settledToken) return
        const video = allowed
        allowed = null
        settle(false)
        if (video) hold(video)
        show('Unable to record playback. Protection may be incomplete.')
      })
    }
    if (meter.remaining <= 0) warning.remove()
    return receipt
  }

  function pauseForLease(message: {type:string, token:string}) {
    if (message?.type !== 'pauseLease') return
    if (pendingToken && message.token === pendingToken) revision++
    if (!token || message.token !== token) return Promise.resolve(false)
    const receipt = settle(false)
    const video = allowed
    allowed = null
    if (video) {
      hold(video)
      show('Playback paused','Play',() => start(video,true))
    }
    return Promise.resolve(receipt ?? false)
  }
  leasePauseHandler = pauseForLease

  function closeViewingWarning() {
    warningOpen = false
    clearTimeout(continueTimer)
    dialog.removeAttribute('data-view-warning')
  }
  function interruptViewing(message: ViewingWarningMessage) {
    if (signal.aborted || token !== message.token || !fromYouTube || warningOpen || !settings?.active) return
    const video = allowed ?? document.querySelector<HTMLVideoElement>(selectors.player) ?? document.querySelector('video')
    if (!video || !meter || meter.remaining <= -30 || !document.body) return
    revision++
    settle()
    allowed = null
    hold(video)
    warningOpen = true
    dialog.setAttribute('data-view-warning','')
    const headline = document.createElement('h2')
    headline.textContent = 'Take a moment'
    const explanation = document.createElement('p')
    const hypothetical = projection(message.count)
    const example = `${hypothetical.hypothetical} Shorts a day without a limit, at 30 seconds each`
    const prompt = Math.random() < 0.5 ? `Imagine watching ${example}.` : `What if you watched ${example}?`
    explanation.textContent = `You have chosen ${message.count} Intentional views today. ${prompt}`
    const cost = document.createElement('p')
    cost.className = 'unscroll-projection'
    cost.textContent = `Hypothetically: ${hypothetical.daily} a day, or ${hypothetical.yearly} a year. This is not your actual usage or a prediction.`
    const leave = button('Return to Strict Mode',() => {void browser.runtime.sendMessage('strict')})
    const resume = button('Continue watching',async () => {
      if (!warningOpen || !token) return
      resume.disabled = true
      const ok = await browser.runtime.sendMessage({type:'continueWarning',token}).catch(()=>false)
      if (!ok || !warningOpen || signal.aborted) {if(warningOpen) resume.disabled=false;return}
      closeViewingWarning()
      if (video.ended) endScreen(()=>start(video))
      else void start(video,true)
    })
    resume.className = 'unscroll-continue'
    resume.disabled = true
    dialog.replaceChildren(headline,explanation,cost,leave,resume)
    exit.remove()
    const host = document.fullscreenElement ?? document.body
    if (!dialog.open && dialog.parentElement !== host) host.append(dialog)
    if (!dialog.open) dialog.showModal()
    leave.focus()
    continueTimer = window.setTimeout(()=> {if(warningOpen) resume.disabled=false},Math.max(0,message.openedAt+5000-Date.now()))
  }
  viewingWarningHandler = interruptViewing

  function playing() {
    if (!allowed || allowed.paused || !meter || signal.aborted) return
    if (document.hidden || allowed.seeking || allowed.readyState < 3) {
      settle()
      return
    }
    settle()
    if (meter.remaining <= -30) {
      const video = allowed
      allowed = null
      settle(true,true)
      hold(video)
      finish()
      return show(exhausted)
    }
    if (!warned && meter.remaining > 0 && meter.remaining <= 10 &&
        (startedAboveWarning || !Number.isFinite(allowed.duration) || (allowed.duration - allowed.currentTime) / allowed.playbackRate >= meter.remaining)) {
      warned = true
      warning.textContent = 'Your limit is near. Only this Short can finish.'
      document.body.append(warning)
    }
    meter.start(performance.now())
    timer = window.setTimeout(playing, Math.min(1000, Math.max(1, Math.ceil(meter.nextDelay() * 1000))))
  }

  async function start(video: HTMLVideoElement, resume = false) {
    if (starting || warningOpen || signal.aborted || document.hidden || !video.isConnected) return
    starting = true
    try {
      const before = revision
      const playToken = resume && token && meter ? token : crypto.randomUUID()
      pendingToken = playToken
      const claim = await browser.runtime.sendMessage({type:'claim', token:playToken, id,
        bucket:fromYouTube ? 'intentional' : 'direct', duration:video.duration,
        resume:resume && !!meter, total:resume && meter ? meter.total : 0,due:resume ? playDue : undefined,base:resume ? playBase : 0}).catch(() => undefined)
      if (before !== revision || signal.aborted || document.hidden || !video.isConnected) {
        if (claim?.ok) void browser.runtime.sendMessage({type:'release',token:playToken,total:resume && meter ? meter.total : 0}).catch(() => {})
        return
      }
      if (!claim?.ok) {
        if (claim?.reason === 'stop') return show(exhausted)
        if (claim?.reason === 'mode') return show('Intentional Mode required')
        if (claim?.reason === 'warning') return show('Respond to the viewing warning in the other tab before continuing', 'Play', () => start(video,resume))
        if (claim?.reason === 'too-long') return show('This Short is too long for today’s limit.')
        return show('Playback paused','Play',() => start(video,resume))
      }
      if (!resume || !meter) {
        meter = new PlaybackMeter(claim.remaining)
        warned = false
        startedAboveWarning = claim.remaining > 10
      } else meter.remaining = playDue===claim.due ? Math.min(meter.remaining,claim.remaining) : claim.remaining
      playDue=claim.due
      playBase=claim.base ?? 0
      token = playToken
      selected.source = fromYouTube ? 'intentional' : 'direct'
      selected.search = search
      allowed = video
      started = true
      dialog.close()
      placeExit()
      video.loop = false
      loopGuard.observe(video, {attributes:true, attributeFilter:['loop']})
      video.muted = original.get(video) ?? false
      video.play().catch(() => {
        if (!signal.aborted && video === allowed) {
          allowed = null
          settle()
          hold(video)
          show('Playback paused', 'Play', () => start(video, true))
        }
      })
    } finally {starting = false; pendingToken = undefined}
  }

  function endScreen(replay: () => void) {
    show('End of Short', 'Replay', replay)
    const backButton = dialog.querySelector('button')
    if (selected.source === 'direct' && backButton?.textContent === 'Go Back') backButton.remove()
    else if (selected.search && backButton) backButton.textContent = 'Back to Search'
    else if (backButton && selected.source === 'intentional') backButton.textContent = history.length>1 ? 'Back to the previous page' : 'Back'
  }

  // A feed transition can replace both the URL and the media element.
  // Carry one explicit Replay across the reload, scoped to this tab and video.
  async function recover() {
    const ok = await browser.runtime.sendMessage({
      type:'link', id:selected.id, replay:selected.source, search:selected.search
    }).catch(() => false)
    if (signal.aborted) return
    if (ok) location.replace(selected.url)
    else show('Unable to restore this Short')
  }

  function update() {
    if (signal.aborted || started) return
    const video = document.querySelector<HTMLVideoElement>(selectors.player) ?? document.querySelector('video')
    if (video) hold(video)
    if (!settings) return
    if (advanced) {
      if (!selected.source) return show('Next Short blocked')
      if (settings[selected.source] === undefined) return show('Intentional Mode required')
      if ((settings[selected.source] ?? 0) <= 0) return show(exhausted)
      return endScreen(recover)
    }
    const balance = fromYouTube ? settings.intentional : settings.direct
    if (balance === undefined) return show('Intentional Mode required')
    if (balance <= 0) return show(exhausted)
    if (!video && timedOut) return show('Unable to find the player. Protection may be incomplete.')
    if (!video || (!video.readyState && !video.error && !timedOut)) {
      if (video) video.preload = 'metadata'
      return show('Checking this Short…')
    }
    if (video.error) return show('Unable to load this Short')
    if (gate(balance, video.duration) === 'too-long') return show('This Short is too long for today’s limit.')
    if (settings.replay) {
      settings.replay = undefined
      return start(video)
    }
    show(fromYouTube ? 'Play this Short?' : 'Watch this one Short?', fromYouTube ? 'Play' : 'Watch', () => start(video))
  }

  dialog.oncancel = event => event.preventDefault()
  document.addEventListener('volumechange', event => {
    const video = event.target
    if (video instanceof HTMLVideoElement && video !== allowed && !video.muted) hold(video)
  }, capture)
  document.addEventListener('play', event => {
    if (event.target instanceof HTMLVideoElement && event.target !== allowed) hold(event.target)
  }, capture)
  for (const event of ['loadstart', 'loadedmetadata', 'durationchange', 'error', 'DOMContentLoaded']) {
    document.addEventListener(event, update, capture)
  }
  document.addEventListener('playing', event => {
    if (event.target === allowed) playing()
  }, capture)
  for (const name of ['pause', 'waiting', 'seeking', 'emptied']) {
    document.addEventListener(name, event => {
      if (event.target === allowed) settle()
    }, capture)
  }
  document.addEventListener('seeked', event => {
    if (event.target === allowed && allowed && allowed.readyState >= 3) playing()
  }, capture)
  document.addEventListener('ended', event => {
    if (event.target !== allowed || !allowed) return
    const video = allowed
    allowed = null
    settle(true,true)
    warning.remove()
    if (meter && meter.remaining <= 0) {
      finish()
      return show(exhausted)
    }
    endScreen(() => start(video))
  }, capture)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && allowed) {
      const video = allowed
      allowed = null
      settle()
      hold(video)
      show('Playback paused', 'Play', () => start(video, true))
    }
  }, { signal })
  for (const name of ['wheel', 'touchmove']) {
    window.addEventListener(name, event => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }, { ...capture, passive: false })
  }
  window.addEventListener('keydown', event => {
    if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches('input, textarea'))) return
    if (['ArrowDown','ArrowUp','PageDown','PageUp'].includes(event.key) ||
        (event.shiftKey && ['n', 'p'].includes(event.key.toLowerCase()))) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, capture)
  const metadataTimeout = window.setTimeout(() => {
    timedOut = true
    if (!document.querySelector('video')?.readyState) update()
  }, 8000)
  signal.addEventListener('abort', () => {
    browser.runtime.onMessage.removeListener(modeChanged)
    browser.storage.local.onChanged.removeListener(balancesChanged)
    if (leasePauseHandler === pauseForLease) leasePauseHandler = undefined
    if (viewingWarningHandler === interruptViewing) viewingWarningHandler = undefined
    closeViewingWarning()
    exit.remove()
    settle(true,true)
    finish()
    allowed?.pause()
    warning.remove()
    loopGuard.disconnect()
    clearTimeout(metadataTimeout)
    dialog.remove()
    for (const [video, muted] of original) video.muted = muted
  })
  update()
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const navigationStart = navigation?.type === 'navigate' ? performance.timeOrigin : undefined
  browser.runtime.sendMessage({type:'entry', id, navigationStart}).then((value: Settings) => {
    if (signal.aborted) return
    settings = value
    search = searchSource || value.search || (URL.canParse(document.referrer) && new URL(document.referrer).pathname === '/results')
    fromYouTube = value.replay ? value.replay === 'intentional' : internal(document.referrer, value.youtubeOpener, navigated, id)
    update()
  }).catch(() => show('Unable to check this Short'))
}

// A same-tab noreferrer link loses both referrer and opener at navigation.
document.addEventListener('click', event => {
  if (!event.isTrusted || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return
  const link = event.target instanceof Element && event.target.closest('a')
  if (!link || (link.target && link.target !== '_self') || !link.href) return
  const id = identify(link.href, [])
  if (id) void browser.runtime.sendMessage({type:'link', id, search:location.pathname === '/results'})
}, true)

scan()
document.addEventListener('loadstart', scan, true)
document.addEventListener('DOMContentLoaded', scan)
document.addEventListener('DOMContentLoaded', watchControls)
document.addEventListener('yt-navigate-finish', watchControls)
document.addEventListener('yt-page-data-updated', watchControls)
window.addEventListener('pageshow', watchControls)
document.addEventListener('yt-navigate-finish', scan)
window.addEventListener('popstate', scan)
window.addEventListener('pagehide', () => {
  controls.disconnect()
  active?.abort()
  selectedClip = null
  currentId = null
  query = null
  reveal.remove()
  document.documentElement.removeAttribute('data-unscroll-reveal')
})
window.addEventListener('pageshow', scan)
