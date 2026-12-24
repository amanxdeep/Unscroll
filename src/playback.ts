// A session lease coordinates normal and private tabs. Only normal-window leases
// may carry a video identifier for history; never store private IDs, titles or URLs.
type PlaybackLease = {
  tab: number
  token: string
  bucket: Allowance
  due: number
  total: number
  qualified: boolean
  dayBase?: number
  normal?: boolean
  videoId?: string
  grace?: boolean
  revoked?: boolean
}
async function getLease(): Promise<PlaybackLease | undefined> {
  const { playbackLease } = await browser.storage.session.get('playbackLease')
  if (!playbackLease?.pending) return playbackLease
  const { pending, ...previous } = playbackLease
  const { receiptRevision } = await browser.storage.local.get('receiptRevision')
  return receiptRevision === pending.revision ? { ...previous, ...pending.progress } : previous
}
async function suspendedPlays(): Promise<Record<string, PlaybackLease>> {
  return (await browser.storage.session.get('suspendedPlays')).suspendedPlays ?? {}
}
async function forgetSuspended(tab: number, token?: string) {
  const suspended = await suspendedPlays()
  if (!suspended[tab] || (token && suspended[tab].token !== token)) return
  delete suspended[tab]
  await browser.storage.session.set({ suspendedPlays: suspended })
}
async function dropIntentionalSuspensions() {
  const suspended = await suspendedPlays()
  for (const [tab, lease] of Object.entries(suspended))
    if (lease.bucket === 'intentional') delete suspended[tab]
  await browser.storage.session.set({ suspendedPlays: suspended })
}
async function foreground(tabId: number) {
  const tab = await browser.tabs.get(tabId).catch(() => undefined)
  if (!tab?.active || tab.windowId === undefined) return false
  const win = await browser.windows.get(tab.windowId).catch(() => undefined)
  return !!win?.focused
}
function validReceipt(value: unknown): value is Receipt {
  if (!value || typeof value !== 'object') return false
  const v = value as Receipt
  return (
    typeof v.token === 'string' &&
    v.token.length > 0 &&
    (v.at === undefined || Number.isFinite(v.at)) &&
    Number.isFinite(v.total) &&
    v.total >= 0
  )
}
async function charge(
  lease: PlaybackLease,
  state: DailyBalances,
  seconds: number,
  progress: Pick<PlaybackLease, 'due' | 'total' | 'dayBase' | 'qualified'>,
  extra: Record<string, HistoryDay> = {}
) {
  const bucket = lease.bucket
  const qualifies = seconds > 0 && progress.qualified && (!lease.qualified || lease.due !== state.due)
  const left = state[bucket] - seconds
  const update: Record<string, number | HistoryDay> = { ...extra, [bucket]: Math.max(0, left) }
  const overrun = overrunKey(bucket)
  if (left < 0) update[overrun] = (state[overrun] ?? 0) - left
  let warningCount: number | undefined
  if (qualifies && bucket === 'intentional') {
    const views = (state.views ?? 0) + 1
    update.views = views
    const interval = () => 2 + Math.floor(Math.random() * 4)
    const next = state.nextWarning ?? interval()
    if (views >= next) {
      warningCount = views
      update.nextWarning = views + interval()
    } else update.nextWarning = next
  }
  if (seconds > 0 && lease.normal === true)
    Object.assign(update, await historyUpdate(state.due, bucket, seconds, lease.videoId, qualifies))
  // Stage progress first. Only the revision written alongside the debit commits it.
  // The serialized queue prevents another receipt from using the same revision.
  const { receiptRevision = 0 } = await browser.storage.local.get('receiptRevision')
  const revision = receiptRevision + 1
  await browser.storage.session.set({ playbackLease: { ...lease, pending: { revision, progress } } })
  await browser.storage.local.set({ ...update, receiptRevision: revision })
  return warningCount
}

async function recordReceipt(lease: PlaybackLease, receipt: Receipt) {
  const state = await balances()
  const delta = Math.max(0, receipt.total - lease.total)
  const priorBase = lease.dayBase ?? 0
  if (lease.due !== state.due) {
    // A cumulative checkpoint normally arrives once per second or at a media
    // event. Allocate the portion ending after the scheduled boundary to today;
    // do not debit a fresh allowance for pre-reset time.
    const end =
      receipt.at !== undefined && Number.isFinite(receipt.at) ? Math.min(receipt.at, Date.now()) : Date.now()
    const after = Math.min(delta, Math.max(0, (end - state.due) / 1000))
    const before = delta - after
    const history =
      before > 0 && lease.normal === true
        ? await historyUpdate(
            lease.due,
            lease.bucket,
            before,
            lease.videoId,
            !lease.qualified && lease.total - priorBase + before >= 3
          )
        : {}
    const total = Math.max(lease.total, receipt.total)
    // Keep the old boundary until a receipt actually includes new-day playback.
    const progress =
      after === 0
        ? { due: lease.due, total, dayBase: priorBase, qualified: lease.qualified || total - priorBase >= 3 }
        : { due: state.due, total, dayBase: total - after, qualified: after >= 3 }
    const warningCount = await charge(lease, state, after, progress, history)
    if (warningCount !== undefined) await openViewingWarning(lease, warningCount)
    return { ok: false, reason: 'reset', remaining: state[lease.bucket] - after }
  }
  if (delta <= 0) return { ok: true, remaining: state[lease.bucket] - state[overrunKey(lease.bucket)] }
  const progress = {
    due: state.due,
    total: receipt.total,
    dayBase: priorBase,
    qualified: lease.qualified || receipt.total - priorBase >= 3
  }
  const warningCount = await charge(lease, state, delta, progress)
  if (warningCount !== undefined) await openViewingWarning(lease, warningCount)
  return { ok: true, remaining: state[lease.bucket] - state[overrunKey(lease.bucket)] - delta }
}

async function acceptReceipt(tab: number, receipt: Receipt, release = false) {
  const lease = await getLease()
  if (!lease || lease.tab !== tab || lease.token !== receipt.token) {
    if (release) {
      await forgetSuspended(tab, receipt.token)
      await restoreIfSpent()
    }
    return { ok: false }
  }
  const result = await recordReceipt(lease, receipt)
  const stopped = result.remaining <= -30
  if (
    lease.bucket === 'intentional' &&
    (lease.revoked || !(await browser.storage.session.get('active')).active)
  ) {
    if (release) await browser.storage.session.remove('playbackLease')
    return { ok: false, reason: 'mode' }
  }
  if (release) await browser.storage.session.remove('playbackLease')
  if (lease.bucket === 'intentional' && (release || stopped) && result.remaining <= 0) await changeMode(false)
  if (stopped) return { ok: false, reason: 'stop' }
  if (!release && result.ok && !(await foreground(tab))) return { ...result, ok: false, reason: 'focus' }
  return result
}
async function pauseLease(lease: PlaybackLease) {
  // The content handler returns the final cumulative receipt synchronously to
  // avoid a serial-queue deadlock. Any duplicate queued receipt is harmless.
  try {
    const receipt = await notifyTab(lease.tab, { type: 'pauseLease', token: lease.token })
    if (validReceipt(receipt) && receipt.token === lease.token) await recordReceipt(lease, receipt)
    // A new document may have no matching play but still acknowledge the message.
    else if (receipt !== false) return false
    return true
  } catch {
    // A closed tab has no live player. If it still exists, fail closed.
    const tab = await browser.tabs.get(lease.tab).catch(() => undefined)
    if (!tab) return true
    // Firefox can hide URLs outside host permissions. Verify a completed navigation by host query.
    if (!tab.url && tab.status === 'complete') return !(await youtubeTabs()).some((t) => t.id === lease.tab)
    return (
      !!tab.url &&
      URL.canParse(tab.url) &&
      !onYouTube(new URL(tab.url)) &&
      new URL(tab.url).hostname !== 'youtu.be'
    )
  }
}
async function claimPlayback(tab: number, request: Claim): Promise<ClaimResult> {
  if (
    !validReceipt(request) ||
    typeof request.resume !== 'boolean' ||
    typeof request.duration !== 'number' ||
    !buckets.includes(request.bucket) ||
    !(await foreground(tab))
  )
    return { ok: false, reason: 'focus' }
  if (request.bucket === 'intentional' && (await getViewingWarning())) return { ok: false, reason: 'warning' }
  let owner = await getLease()
  const same =
    !owner?.revoked &&
    (!owner?.videoId || owner.videoId === request.id) &&
    owner?.tab === tab &&
    owner?.token === request.token &&
    owner?.bucket === request.bucket
  if (owner && !same) {
    if (!(await pauseLease(owner))) return { ok: false, reason: 'busy' }
    const paused = await getLease()
    if (
      paused &&
      !paused.revoked &&
      paused.tab !== tab &&
      (await browser.tabs.get(paused.tab).catch(() => undefined))
    ) {
      const state = await balances()
      const suspended = await suspendedPlays()
      paused.grace =
        paused.due === state.due &&
        state[paused.bucket] === 0 &&
        state[overrunKey(paused.bucket)] < 30 &&
        paused.total > (paused.dayBase ?? 0)
      suspended[paused.tab] = paused
      await browser.storage.session.set({ suspendedPlays: suspended })
    }
    await browser.storage.session.remove('playbackLease')
    owner = undefined
  }
  // Recheck after waiting for the other tab's pause acknowledgement.
  if (!(await foreground(tab))) return { ok: false, reason: 'focus' }
  const state = await balances()
  if (request.bucket === 'intentional' && !(await browser.storage.session.get('active')).active)
    return { ok: false, reason: state.intentional <= 0 ? 'stop' : 'mode' }
  if (request.bucket === 'intentional' && (await getViewingWarning())) return { ok: false, reason: 'warning' }
  const remaining = state[request.bucket]
  const remembered = (await suspendedPlays())[tab]
  const resumable =
    request.resume &&
    remembered?.token === request.token &&
    remembered.bucket === request.bucket &&
    (!remembered.videoId || remembered.videoId === request.id) &&
    remembered.due === state.due
      ? remembered
      : undefined
  const sameDay = same && owner?.due === state.due
  const continuing = request.resume && (sameDay || !!resumable)
  const remainingWithGrace = remaining - state[overrunKey(request.bucket)]
  if (
    remaining <= 0 &&
    !(
      request.resume &&
      remainingWithGrace > -30 &&
      ((sameDay && owner && owner.total > (owner.dayBase ?? 0)) || resumable?.grace === true)
    )
  )
    return { ok: false, reason: 'stop' }
  if (!continuing && gate(remaining, request.duration) !== 'allow') return { ok: false, reason: 'too-long' }
  if (resumable) {
    owner = resumable
    // Claim reenables only this original play; a new play has a different token.
    await browser.storage.session.set({ playbackLease: owner })
  } else if (!continuing) {
    // Incognito must positively be known false before retaining an identifier.
    const source = await browser.tabs.get(tab).catch(() => undefined)
    const normal = source?.incognito === false
    owner = {
      tab,
      token: request.token,
      bucket: request.bucket,
      due: state.due,
      total: request.total,
      qualified: false,
      dayBase: request.total,
      normal
    }
    if (normal && typeof request.id === 'string' && /^[\w-]+$/.test(request.id)) owner.videoId = request.id
    await browser.storage.session.set({ playbackLease: owner })
  }
  await forgetSuspended(tab)
  return { ok: true, remaining: remainingWithGrace }
}
async function enforceForeground() {
  const lease = await getLease()
  if (lease && !(await foreground(lease.tab))) await pauseLease(lease)
}
browser.tabs.onActivated.addListener(() => {
  void serial(enforceForeground)
})
browser.windows.onFocusChanged.addListener(() => {
  void serial(enforceForeground)
})
// Keep a closed tab's lease until its final receipt or the next claim; the
// latter detects the closed tab. This avoids dropping a late pagehide receipt.
browser.tabs.onRemoved.addListener((id) => {
  void serial(async () => {
    await forgetSuspended(id)
    const owner = await getLease()
    if (owner?.tab === id && owner.bucket === 'intentional' && (await balances()).intentional === 0)
      await changeMode(false)
    else await restoreIfSpent()
  })
})
