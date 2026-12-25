let viewingWarningHandler: ((message: ViewingWarningMessage) => boolean) | undefined

let leasePauseHandler: ((message: PauseMessage) => Promise<unknown> | undefined) | undefined
browser.runtime.onMessage.addListener((message: TabMessage) => {
  if (message?.type === 'pauseLease') return leasePauseHandler?.(message) ?? Promise.resolve(false)
  if (message?.type === 'viewingWarning') {
    return Promise.resolve(viewingWarningHandler?.(message) ?? false)
  }
})

function guard(
  signal: AbortSignal,
  id: string,
  selected: ClipSelection,
  navigated: boolean,
  searchSource: boolean
) {
  const advanced = selected.id !== id
  const loopGuard = new MutationObserver((records) => {
    for (const { target } of records) {
      if (target === allowed && allowed?.loop) allowed.loop = false
    }
  })
  let settings: Settings | undefined
  let fromYouTube = false
  let allowed: HTMLVideoElement | null = null
  let started = false
  let revision = 0
  let search = false
  let meter: PlaybackMeter | undefined
  let token: string | undefined
  let starting = false
  let pendingToken: string | undefined
  let timer: number | undefined
  let warned = false
  let startedAboveWarning = false
  const warning = document.createElement('div')
  warning.id = 'unscroll-warning'
  warning.setAttribute('role', 'status')
  let timedOut = false
  let pageReady = document.readyState === 'complete'
  let loadTimer: number | undefined
  const original = new Map<HTMLVideoElement, boolean>()
  const hold = (video: HTMLVideoElement) => {
    if (!original.has(video)) original.set(video, video.muted)
    if (!video.muted) video.muted = true
    video.pause()
  }
  document.addEventListener(
    'fullscreenchange',
    () => {
      if (warning.isConnected) (document.fullscreenElement ?? document.body).append(warning)
    },
    { signal }
  )
  const overlay = createGate(
    signal,
    selected,
    () => !!settings?.active,
    () => {
      allowed?.pause()
      void request('strict')
    }
  )
  const { show, placeExit, closeViewingWarning } = overlay
  function modeChanged(message: TabMessage) {
    if (message?.type !== 'mode' || !settings) return
    settings.active = message.active
    settings.intentional = message.active || !message.intentional ? message.intentional : undefined
    placeExit()
    if (!fromYouTube && selected.source !== 'intentional') return
    revision++
    if (!message.active) {
      closeViewingWarning()
      settle(true, true)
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
  function balancesChanged(changes: Record<string, browser.storage.StorageChange>) {
    if (!settings || signal.aborted) return
    if (!changes.direct && !changes.intentional) return
    if (changes.direct && typeof changes.direct.newValue === 'number')
      settings.direct = changes.direct.newValue
    if (changes.intentional && typeof changes.intentional.newValue === 'number') {
      const left = changes.intentional.newValue
      settings.intentional = settings.active || left === 0 ? left : undefined
    }
    const balance = fromYouTube ? changes.intentional : changes.direct
    if (balance && balance.oldValue === 0 && Number(balance.newValue) > 0 && overlay.screen === 'exhausted')
      started = false
    if (!balance || balance.oldValue === balance.newValue) return
    if (!started) update()
    else if (overlay.screen === 'end' && (fromYouTube ? settings.intentional : settings.direct) === 0)
      show('exhausted')
  }
  browser.storage.local.onChanged.addListener(balancesChanged)
  function finish() {
    if (fromYouTube && meter && meter.remaining <= 0) {
      meter = undefined
      void request('strict')
    }
  }
  function reconcile(current: PlaybackMeter, total: number, remaining: number) {
    current.reconcile(total, remaining)
    if (current.remaining > 10) {
      warning.remove()
      warned = false
      startedAboveWarning = true
    }
  }
  function settle(send = true, release = false) {
    clearTimeout(timer)
    if (!meter || !token) return undefined
    const { seconds } = meter.stop(performance.now())
    const receipt = { token, total: meter.total, at: Date.now() }
    if (send && (seconds > 0 || release)) {
      const settledToken = token
      void request({ type: release ? 'release' : 'receipt', ...receipt })
        .catch((error) => {
          if (release) throw error
          return request({ type: 'receipt', ...receipt })
        })
        .then((result) => {
          if (release || signal.aborted || token !== settledToken || !allowed || !meter) return
          if (!result?.ok) {
            const video = allowed
            allowed = null
            const final = settle(false)
            hold(video)
            // A reset updates the same lease; settle the tail before asking for
            // a fresh explicit Play. An invalid/revoked lease is never renewed silently.
            if (
              (result?.reason === 'reset' || result?.reason === 'focus') &&
              final &&
              final.total > receipt.total
            )
              void request({ type: 'receipt', ...final }).catch(() => {})
            if (result?.reason === 'stop') return show('exhausted')
            if (result?.reason === 'mode') return show('mode')
            show('paused', () => start(video, true))
          } else if (typeof result.remaining === 'number') {
            reconcile(meter, receipt.total, result.remaining)
          }
        })
        .catch(() => {
          if (signal.aborted || token !== settledToken) return
          const video = allowed
          allowed = null
          settle(false)
          if (video) hold(video)
          show('recordError', video ? () => start(video, true) : undefined)
        })
    }
    if (meter.remaining <= 0) warning.remove()
    return receipt
  }

  function pauseForLease(message: PauseMessage) {
    if (message?.type !== 'pauseLease') return
    if (pendingToken && message.token === pendingToken) revision++
    if (!token || message.token !== token) return Promise.resolve(false)
    const receipt = settle(false)
    const video = allowed
    allowed = null
    if (video) {
      hold(video)
      show('paused', () => start(video, true))
    }
    return Promise.resolve(receipt ?? false)
  }
  leasePauseHandler = pauseForLease

  function interruptViewing(message: ViewingWarningMessage) {
    if (
      signal.aborted ||
      token !== message.token ||
      !fromYouTube ||
      overlay.screen === 'warning' ||
      !settings?.active
    )
      return false
    const video = allowed ?? currentPlayer()
    if (!video || !meter || meter.remaining <= -30 || !document.body) return false
    revision++
    settle()
    allowed = null
    hold(video)
    overlay.showWarning(message, () => {
      if (video.ended) show('end', () => start(video))
      else void start(video, true)
    })
    return true
  }
  viewingWarningHandler = interruptViewing

  function replacePlayer() {
    if (!allowed || signal.aborted) return
    const old = allowed
    allowed = null
    settle()
    hold(old)
    if (!old.isConnected) original.delete(old)
    loopGuard.disconnect()
    warning.remove()
    show('paused', () => {
      const next = currentPlayer()
      if (!next || next.error) return show('missing')
      hold(next)
      void start(next, true)
    })
  }
  document.addEventListener(
    'emptied',
    (event) => {
      if (event.target === allowed) replacePlayer()
    },
    { capture: true, signal }
  )
  document.addEventListener(
    'loadedmetadata',
    () => {
      if (allowed && currentPlayer() !== allowed) replacePlayer()
    },
    { capture: true, signal }
  )
  function playing() {
    if (!allowed || allowed.paused || !meter || signal.aborted) return
    if (document.hidden || allowed.seeking || allowed.readyState < 3) {
      settle()
      return
    }
    if (!allowed.isConnected || currentPlayer() !== allowed) {
      replacePlayer()
      return
    }
    settle()
    if (meter.remaining <= -30) {
      const video = allowed
      allowed = null
      settle(true, true)
      hold(video)
      finish()
      return show('exhausted')
    }
    if (
      !warned &&
      meter.remaining > 0 &&
      meter.remaining <= 10 &&
      (startedAboveWarning ||
        !Number.isFinite(allowed.duration) ||
        (allowed.duration - allowed.currentTime) / allowed.playbackRate >= meter.remaining)
    ) {
      warned = true
      warning.textContent = 'Limit almost reached. This Short can run up to 30 seconds past it.'
      ;(document.fullscreenElement ?? document.body).append(warning)
    }
    meter.start(performance.now())
    timer = window.setTimeout(playing, Math.min(1000, Math.max(1, Math.ceil(meter.nextDelay() * 1000))))
  }

  async function start(video: HTMLVideoElement, resume = false) {
    if (starting || overlay.screen === 'warning' || signal.aborted || document.hidden || !video.isConnected)
      return
    starting = true
    try {
      const before = revision
      const playToken = resume && token && meter ? token : crypto.randomUUID()
      pendingToken = playToken
      const claim = await request({
        type: 'claim',
        token: playToken,
        id,
        bucket: fromYouTube ? 'intentional' : 'direct',
        duration: video.duration,
        resume: resume && !!meter,
        total: resume && meter ? meter.total : 0
      }).catch(() => undefined)
      if (
        before !== revision ||
        signal.aborted ||
        document.hidden ||
        !video.isConnected ||
        currentPlayer() !== video
      ) {
        if (claim?.ok)
          void request({ type: 'release', token: playToken, total: resume && meter ? meter.total : 0 }).catch(
            () => {}
          )
        if (!signal.aborted && !started) update()
        return
      }
      if (!claim?.ok) {
        if (claim?.reason === 'stop') return show('exhausted')
        if (claim?.reason === 'mode') return show('mode')
        if (claim?.reason === 'warning') return show('otherWarning', () => start(video, resume))
        if (claim?.reason === 'too-long') return show('tooLong')
        return show('paused', () => start(video, resume))
      }
      if (!resume || !meter) {
        meter = new PlaybackMeter(claim.remaining)
        warned = false
        startedAboveWarning = claim.remaining > 10
      } else {
        reconcile(meter, meter.total, claim.remaining)
      }
      token = playToken
      selected.source = fromYouTube ? 'intentional' : 'direct'
      selected.search = search
      allowed = video
      started = true
      overlay.close()
      video.loop = false
      loopGuard.observe(video, { attributes: true, attributeFilter: ['loop'] })
      video.muted = original.get(video) ?? false
      video.play().catch(() => {
        if (!signal.aborted && video === allowed) {
          allowed = null
          settle()
          hold(video)
          show('paused', () => start(video, true))
        }
      })
    } finally {
      starting = false
      pendingToken = undefined
    }
  }

  // A feed transition can replace both the URL and the media element.
  // Carry one explicit Replay across the reload, scoped to this tab and video.
  async function recover() {
    const ok = await request({
      type: 'link',
      id: selected.id,
      replay: selected.source,
      search: selected.search
    }).catch(() => false)
    if (signal.aborted) return
    if (ok) location.replace(selected.url)
    else show('restoreError')
  }

  function update() {
    if (signal.aborted || started) return
    const video = currentPlayer()
    if (video) hold(video)
    if (!settings) return
    if (advanced) {
      if (!selected.source) return show('blocked')
      if (settings[selected.source] === undefined) return show('mode')
      if ((settings[selected.source] ?? 0) <= 0) return show('exhausted')
      return show('end', recover)
    }
    const balance = fromYouTube ? settings.intentional : settings.direct
    if (balance === undefined) return show('mode')
    if (balance <= 0) return show('exhausted')
    if (timedOut && (!video || (!video.readyState && !video.error))) return show('missing')
    // YouTube can replace its initial player before the document finishes loading.
    if (!video || (!timedOut && ((!video.readyState && !video.error) || (!fromYouTube && !pageReady)))) {
      if (video) video.preload = 'metadata'
      return show('checking')
    }
    if (video.error) return show('loadError')
    if (gate(balance, video.duration) === 'too-long') return show('tooLong')
    if (settings.replay) {
      settings.replay = undefined
      return start(video)
    }
    show(fromYouTube ? 'play' : 'watch', () => {
      const player = currentPlayer()
      if (!player?.readyState || player.error) return update()
      if (player !== video) hold(player)
      void start(player)
    })
  }

  window.addEventListener(
    'load',
    () => {
      // shortcut: delay native consent for an immediate self-redirect, revisit if longer reloads recur.
      const delay = document.querySelector(selectors.shortsPlayer) ? 1000 : 0
      loadTimer = window.setTimeout(() => {
        pageReady = true
        update()
      }, delay)
    },
    { signal, once: true }
  )
  bindMediaEvents(
    signal,
    () => allowed,
    hold,
    update,
    playing,
    () => settle()
  )
  document.addEventListener(
    'ended',
    (event) => {
      if (event.target !== allowed || !allowed) return
      const video = allowed
      allowed = null
      settle(true, true)
      warning.remove()
      if (meter && meter.remaining <= 0) {
        finish()
        return show('exhausted')
      }
      show('end', () => start(video))
    },
    { capture: true, signal }
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && allowed) {
        const video = allowed
        allowed = null
        settle()
        hold(video)
        show('paused', () => start(video, true))
      }
    },
    { signal }
  )
  const metadataTimeout = window.setTimeout(() => {
    timedOut = true
    update()
  }, 8000)
  signal.addEventListener('abort', () => {
    browser.runtime.onMessage.removeListener(modeChanged)
    browser.storage.local.onChanged.removeListener(balancesChanged)
    if (leasePauseHandler === pauseForLease) leasePauseHandler = undefined
    if (viewingWarningHandler === interruptViewing) viewingWarningHandler = undefined
    settle(true, true)
    finish()
    allowed?.pause()
    warning.remove()
    loopGuard.disconnect()
    clearTimeout(metadataTimeout)
    clearTimeout(loadTimer)
    for (const [video, muted] of original) video.muted = muted
  })
  update()
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const navigationStart = navigation?.type === 'navigate' ? performance.timeOrigin : undefined
  request({ type: 'entry', id, navigationStart })
    .then((value: Settings) => {
      if (signal.aborted) return
      settings = value
      if (!advanced) selected.searchUrl = value.searchUrl
      search =
        searchSource ||
        value.search ||
        (URL.canParse(document.referrer) && new URL(document.referrer).pathname === '/results')
      fromYouTube = value.replay
        ? value.replay === 'intentional'
        : internal(document.referrer, value.youtubeOpener, navigated, id)
      update()
    })
    .catch(() => show('checkError'))
}

// Capture media events before the site's handlers. Aborting a route removes all listeners.
function bindMediaEvents(
  signal: AbortSignal,
  activeVideo: () => HTMLVideoElement | null,
  hold: (video: HTMLVideoElement) => void,
  update: () => void,
  playing: () => void,
  stop: () => void
) {
  const capture = { capture: true, signal }
  for (const name of ['volumechange', 'play']) {
    document.addEventListener(
      name,
      (event) => {
        const video = event.target
        if (video instanceof HTMLVideoElement && video !== activeVideo() && (name === 'play' || !video.muted))
          hold(video)
      },
      capture
    )
  }
  for (const name of ['loadstart', 'loadedmetadata', 'durationchange', 'error', 'DOMContentLoaded']) {
    document.addEventListener(name, update, capture)
  }
  for (const name of ['pause', 'waiting', 'seeking', 'emptied']) {
    document.addEventListener(
      name,
      (event) => {
        if (event.target === activeVideo()) stop()
      },
      capture
    )
  }
  for (const name of ['playing', 'seeked']) {
    document.addEventListener(
      name,
      (event) => {
        const video = activeVideo()
        if (video && event.target === video && (name === 'playing' || video.readyState >= 3)) playing()
      },
      capture
    )
  }
}
