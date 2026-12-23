// An opaque session lease coordinates normal and private tabs. It never contains
// a URL, video id, title, or history. Serialize claims, receipts and revocation.
type PlaybackLease = {
  tab: number, token: string, bucket: Allowance, due: number, total: number, qualified: boolean, normal?: boolean, videoId?: string
}
type Receipt = {token: string, total: number}
type Claim = {token: string, bucket: Allowance, duration: number, resume: boolean, total: number, id?: string}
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
  if (lease.due !== state.due) return {ok:false, remaining:state[lease.bucket]}
  const delta = receipt.total - lease.total
  if (delta <= 0) return {ok:true,remaining:state[lease.bucket]-state[overrunKey(lease.bucket)]}
  if (delta > 0) {
    const qualifies = receipt.total >= 3 && !lease.qualified
    const warningCount = await charge(lease.bucket, delta, qualifies, state, lease)
    lease.total = receipt.total
    lease.qualified ||= qualifies
    await browser.storage.session.set({playbackLease:lease})
    if (warningCount !== undefined) await openViewingWarning(lease, warningCount)
  }
  const updated = await balances()
  return {ok:true,remaining:updated[lease.bucket]-updated[overrunKey(lease.bucket)]}
}
async function acceptReceipt(tab: number, receipt: Receipt, release = false) {
  const lease = await getLease()
  if (!lease || lease.tab !== tab || lease.token !== receipt.token) return {ok:false}
  const result = await recordReceipt(lease,receipt)
  if (release || !result.ok) await browser.storage.session.remove('playbackLease')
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
  if (remaining <= 0 && !(request.resume && sameDay && remainingWithGrace > -30))
    return {ok:false,reason:'stop'}
  if (!request.resume && gate(remaining,request.duration) !== 'allow')
    return {ok:false,reason:'too-long'}
  if (!sameDay) {
    // Incognito must positively be known false before retaining an identifier.
    const source = await browser.tabs.get(tab).catch(()=>undefined)
    const normal = source?.incognito === false
    owner = {tab,token:request.token,bucket:request.bucket,due:state.due,
      total:request.total,qualified:request.total >= 3,normal}
    if (normal && typeof request.id === 'string' && /^[\w-]+$/.test(request.id)) owner.videoId=request.id
    await browser.storage.session.set({playbackLease:owner})
  }
  return {ok:true, remaining:remainingWithGrace}
}
async function enforceForeground() {
  const lease = await getLease()
  if (lease && !await foreground(lease.tab)) await pauseLease(lease)
}
browser.tabs.onActivated.addListener(() => {void serial(enforceForeground)})
browser.windows.onFocusChanged.addListener(() => {void serial(enforceForeground)})
browser.tabs.onRemoved.addListener(id => {void serial(async () => {
  if ((await getLease())?.tab === id) await browser.storage.session.remove('playbackLease')
})})
