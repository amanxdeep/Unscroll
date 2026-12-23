// An opaque session lease coordinates normal and private tabs. It never contains
// a URL, video id, title, or history. Serialize claims, receipts and revocation.
type PlaybackLease = {
  tab: number, token: string, bucket: Allowance, due: number, total: number, qualified: boolean, dayBase?: number, normal?: boolean, videoId?: string
}
type Receipt = {token: string, total: number, at?: number}
type Claim = {token: string, bucket: Allowance, duration: number, resume: boolean, total: number, id?: string, due?: number, base?: number}
async function getLease(): Promise<PlaybackLease | undefined> {
  return (await browser.storage.session.get('playbackLease')).playbackLease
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
  return typeof v.token === 'string' && Number.isFinite(v.total) && v.total >= 0
}
async function recordReceipt(lease: PlaybackLease, receipt: Receipt) {
  const state = await balances()
  const delta = Math.max(0,receipt.total-lease.total)
  const priorBase = lease.dayBase ?? 0
  if (lease.due !== state.due) {
    // A cumulative checkpoint normally arrives once per second or at a media
    // event. Allocate the portion ending after the scheduled boundary to today;
    // do not debit a fresh allowance for pre-reset time.
    const end = Number.isFinite(receipt.at) ? Math.min(receipt.at!,Date.now()) : Date.now()
    const after = Math.min(delta,Math.max(0,(end-state.due)/1000))
    const before = delta-after
    if (before > 0 && lease.normal === true) {
      const qualifies = !lease.qualified && lease.total-priorBase+before >= 3
      state.history = recordHistory(state.history,lease.due,lease.bucket,before,lease.videoId,qualifies)
    }
    if (after > 0) {
      const warningCount = await charge(lease.bucket,after,after>=3,state,lease)
      if (warningCount !== undefined) await openViewingWarning(lease,warningCount)
    } else if (before > 0 && lease.normal === true && state.history) {
      await browser.storage.local.set({history:state.history})
    }
    lease.due=state.due
    lease.total=Math.max(lease.total,receipt.total)
    lease.dayBase=lease.total-after
    lease.qualified=after>=3
    await browser.storage.session.set({playbackLease:lease})
    return {ok:false,reason:'reset',remaining:state[lease.bucket]}
  }
  if (delta <= 0) return {ok:true,remaining:state[lease.bucket]-state[overrunKey(lease.bucket)]}
  const qualifies = receipt.total-priorBase >= 3 && !lease.qualified
  const warningCount = await charge(lease.bucket,delta,qualifies,state,lease)
  lease.total=receipt.total
  lease.qualified ||= qualifies
  await browser.storage.session.set({playbackLease:lease})
  if (warningCount !== undefined) await openViewingWarning(lease,warningCount)
  const updated = await balances()
  return {ok:true,remaining:updated[lease.bucket]-updated[overrunKey(lease.bucket)]}
}

async function acceptReceipt(tab: number, receipt: Receipt, release = false) {
  const lease = await getLease()
  if (!lease || lease.tab !== tab || lease.token !== receipt.token) return {ok:false}
  const result = await recordReceipt(lease,receipt)
  if (release || (!result.ok && result.reason !== 'reset')) await browser.storage.session.remove('playbackLease')
  return result
}
async function pauseLease(lease: PlaybackLease) {
  // The content handler returns the final cumulative receipt synchronously to
  // avoid a serial-queue deadlock. Any duplicate queued receipt is harmless.
  try {
    const receipt = await browser.tabs.sendMessage(lease.tab,{type:'pauseLease',token:lease.token})
    if (validReceipt(receipt) && receipt.token === lease.token) await recordReceipt(lease,receipt)
    // A new document may have no matching play but still acknowledge the message.
    else if (receipt !== false) return false
    return true
  } catch {
    // A closed tab has no live player. If it still exists, fail closed.
    return !(await browser.tabs.get(lease.tab).catch(() => undefined))
  }
}
async function claimPlayback(tab: number, request: Claim) {
  if (!validReceipt(request) || !buckets.includes(request.bucket) || !await foreground(tab))
    return {ok:false,reason:'focus'}
  if (request.bucket === 'intentional' && await getViewingWarning()) return {ok:false,reason:'warning'}
  let owner = await getLease()
  const same = owner?.tab === tab && owner?.token === request.token && owner?.bucket === request.bucket
  if (owner && !same) {
    if (!await pauseLease(owner)) return {ok:false,reason:'busy'}
    await browser.storage.session.remove('playbackLease')
    owner = undefined
  }
  // Recheck after waiting for the other tab's pause acknowledgement.
  if (!await foreground(tab)) return {ok:false,reason:'focus'}
  const state = await balances()
  if (request.bucket === 'intentional' && !(await browser.storage.session.get('active')).active)
    return {ok:false,reason:'mode'}
  if (request.bucket === 'intentional' && await getViewingWarning()) return {ok:false,reason:'warning'}
  const remaining = state[request.bucket]
  const sameDay = same && owner?.due === state.due
  const remainingWithGrace = remaining - state[overrunKey(request.bucket)]
  if (remaining <= 0 && !(request.resume && sameDay && owner && owner.total>(owner.dayBase ?? 0) && remainingWithGrace > -30))
    return {ok:false,reason:'stop'}
  if (!request.resume && gate(remaining,request.duration) !== 'allow')
    return {ok:false,reason:'too-long'}
  if (!sameDay) {
    // Incognito must positively be known false before retaining an identifier.
    const source = await browser.tabs.get(tab).catch(()=>undefined)
    const normal = source?.incognito === false
    const base = request.due===state.due && Number.isFinite(request.base) && request.base!>=0 && request.base!<=request.total
      ? request.base! : request.due===state.due ? 0 : request.total
    owner = {tab,token:request.token,bucket:request.bucket,due:state.due,
      total:request.total,qualified:request.total-base>=3,dayBase:base,normal}
    if (normal && typeof request.id === 'string' && /^[\w-]+$/.test(request.id)) owner.videoId=request.id
    await browser.storage.session.set({playbackLease:owner})
  }
  return {ok:true, remaining:remainingWithGrace,due:state.due,base:owner?.dayBase ?? 0}
}
async function enforceForeground() {
  const lease = await getLease()
  if (lease && !await foreground(lease.tab)) await pauseLease(lease)
}
browser.tabs.onActivated.addListener(() => {void serial(enforceForeground)})
browser.windows.onFocusChanged.addListener(() => {void serial(enforceForeground)})
// Keep a closed tab's lease until its final receipt or the next claim; the
// latter detects the closed tab. This avoids dropping a late pagehide receipt.
