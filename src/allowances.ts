// All amounts are seconds. Preferences are separate from daily aggregates.
type Allowance = 'intentional' | 'direct'
type PendingLimit = { limit: number; at: number }
type DailyBalances = {
  due: number
  intentional: number
  direct: number
  views: number
  nextWarning: number
  intentionalOverrun: number
  directOverrun: number
  limits?: Partial<Record<Allowance, number>>
  pendingLimits?: Partial<Record<Allowance, PendingLimit>>
}
const choices: Record<Allowance, readonly number[]> = {
  intentional: [1, 2, 3, 4, 5, 10, 15, 20, 25, 30],
  direct: [1, 2, 3, 4, 5]
}
const buckets = ['intentional', 'direct'] as const
const defaultLimits: Record<Allowance, number> = { intentional: 60, direct: 300 }
function limitFor(state: DailyBalances, bucket: Allowance) {
  return state.limits?.[bucket] ?? defaultLimits[bucket]
}
function overrunKey(bucket: Allowance) {
  return bucket === 'direct' ? 'directOverrun' : 'intentionalOverrun'
}
function usedTime(state: DailyBalances, bucket: Allowance) {
  return Math.max(0, limitFor(state, bucket) - state[bucket] + state[overrunKey(bucket)])
}
function withLimit(state: DailyBalances, bucket: Allowance, limit: number) {
  const used = usedTime(state, bucket)
  return {
    ...state,
    limits: { ...state.limits, [bucket]: limit },
    [bucket]: Math.max(0, limit - used),
    [overrunKey(bucket)]: Math.max(0, used - limit)
  }
}
function changeLimit(state: DailyBalances, bucket: Allowance, minutes: number, now: number): DailyBalances {
  if (!choices[bucket].includes(minutes)) throw new Error('Invalid daily limit')
  const limit = minutes * 60
  const pendingLimits = { ...state.pendingLimits }
  const current = limitFor(state, bucket)
  if (limit > current) {
    // Repeating the same request does not move its maturity date.
    if (pendingLimits[bucket]?.limit !== limit) pendingLimits[bucket] = { limit, at: now + 24 * 3600000 }
    return { ...state, pendingLimits }
  }
  if (limit === current) return state
  delete pendingLimits[bucket]
  return { ...withLimit(state, bucket, limit), pendingLimits }
}
function cancelLimit(state: DailyBalances, bucket: Allowance): DailyBalances {
  const pendingLimits = { ...state.pendingLimits }
  delete pendingLimits[bucket]
  return { ...state, pendingLimits }
}
function applyDueLimits(state: DailyBalances, now: number): DailyBalances {
  let next = state
  for (const bucket of buckets) {
    const requested = next.pendingLimits?.[bucket]
    if (requested && requested.at <= now) next = cancelLimit(withLimit(next, bucket, requested.limit), bucket)
  }
  return next
}

function nextAccountingDue(state: DailyBalances) {
  const morning = new Date(state.due)
  morning.setHours(4, 0, 0, 0)
  if (+morning <= state.due) morning.setDate(morning.getDate() + 1)
  const reset = Math.max(+morning, state.due + 20 * 3600000)
  return Math.min(reset, ...Object.values(state.pendingLimits ?? {}).map((item) => item.at))
}
