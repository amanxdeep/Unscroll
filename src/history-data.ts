// Only normal-window Shorts are eligible for history. Keep the original day
// boundary; split watch time by allowance while deduplicating across sources.
type HistoryDay = { intentional: number; direct: number; unique: string[] }
type ActivityDays = Record<string, HistoryDay>
const historyPrefix = 'history:'
function historyKey(due: number) {
  return historyPrefix + String(due)
}
function addHistory(
  previous: HistoryDay | undefined,
  bucket: Allowance,
  seconds: number,
  id: string | undefined,
  qualifies: boolean
): HistoryDay {
  const day = previous ?? { intentional: 0, direct: 0, unique: [] }
  const unique = qualifies && id && !day.unique.includes(id) ? [...day.unique, id] : day.unique
  return { ...day, [bucket]: day[bucket] + seconds, unique }
}
async function historyUpdate(
  due: number,
  bucket: Allowance,
  seconds: number,
  id: string | undefined,
  qualifies: boolean
) {
  const key = historyKey(due)
  const stored = await browser.storage.local.get(key)
  const previous = stored[key] ?? (await browser.storage.local.get('history')).history?.[String(due)]
  return { [key]: addHistory(previous, bucket, seconds, id, qualifies) }
}
async function readHistory(): Promise<ActivityDays> {
  const state = await browser.storage.local.get(null)
  const days: ActivityDays = {}
  for (const [key, value] of Object.entries(state))
    if (key.startsWith(historyPrefix)) days[key.slice(historyPrefix.length)] = value
  // The pre-release Dot snapshot used one combined object. Merge only absent
  // days when reviewing an older snapshot; never overwrite newer day entries.
  for (const [key, value] of Object.entries(state.history ?? {}) as [string, HistoryDay][])
    days[key] ??= value
  return days
}
async function removeHistory() {
  const state = await browser.storage.local.get(null)
  const keys = Object.keys(state).filter((key) => key === 'history' || key.startsWith(historyPrefix))
  if (keys.length) await browser.storage.local.remove(keys)
}
type Summary = { intentional: number; direct: number; unique: number }
function historySummary(history: ActivityDays | undefined, due: number) {
  const rows = Object.entries(history ?? {})
    .map(([key, value]) => ({
      due: Number(key),
      intentional: value.intentional,
      direct: value.direct,
      unique: value.unique.length
    }))
    .sort((a, b) => b.due - a.due)
  const boundary = new Date(due)
  const week = new Date(boundary)
  week.setHours(0, 0, 0, 0)
  week.setDate(week.getDate() - ((week.getDay() + 6) % 7))
  const month = new Date(boundary)
  month.setDate(1)
  month.setHours(0, 0, 0, 0)
  const sum = (start: number): Summary =>
    rows
      .filter((row) => row.due >= start && row.due <= due)
      .reduce(
        (r, row) => ({
          intentional: r.intentional + row.intentional,
          direct: r.direct + row.direct,
          unique: r.unique + row.unique
        }),
        { intentional: 0, direct: 0, unique: 0 }
      )
  return { rows, day: sum(due), week: sum(+week), month: sum(+month) }
}
