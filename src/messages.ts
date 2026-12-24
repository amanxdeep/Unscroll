interface Settings {
  active: boolean
  replay?: 'direct' | 'intentional'
  youtubeOpener: boolean
  search: boolean
  intentional?: number
  direct: number
}

type Receipt = { token: string; total: number; at?: number }
type Claim = {
  token: string
  bucket: Allowance
  duration: number
  resume: boolean
  total: number
  id?: string
  due?: number
  base?: number
}

type ClaimResult =
  | { ok: true; remaining: number; due: number; base: number }
  | { ok: false; reason: 'focus' | 'warning' | 'busy' | 'mode' | 'stop' | 'too-long' }
type LimitRequest =
  { type: 'setLimit'; bucket: Allowance; minutes: number } | { type: 'cancelLimit'; bucket: Allowance }
type ActionRequest =
  | LimitRequest
  | { type: 'clearHistory'; phrase: string; confirm: boolean }
  | { type: 'link'; id: string; search: boolean; replay?: Allowance }
  | { type: 'entry'; id: string; navigationStart?: number }
  | ({ type: 'claim' } & Claim)
  | ({ type: 'receipt' | 'release' } & Receipt)
  | { type: 'continueWarning'; token: string }
type Command =
  'history' | 'prepareClear' | 'cancelClear' | 'limits' | 'status' | 'enable' | 'strict' | 'canReveal'
type CommandResults = {
  history: ReturnType<typeof historySummary>
  prepareClear: number
  limits: { limits: Record<Allowance, number>; pending: DailyBalances['pendingLimits'] }
  status: { active: boolean; available: boolean; allowed: boolean }
  entry: Settings
  claim: ClaimResult
  receipt: { ok: boolean; reason?: string; remaining?: number }
  release: { ok: boolean; reason?: string; remaining?: number }
}
type ResponseFor<T> = T extends keyof CommandResults ? CommandResults[T] : boolean
function request<T extends Command | ActionRequest>(
  message: T
): Promise<ResponseFor<T extends ActionRequest ? T['type'] : T>> {
  return browser.runtime.sendMessage(message)
}

type PauseMessage = { type: 'pauseLease'; token: string }
type ViewingWarningMessage = { type: 'viewingWarning' } & ViewingWarning
type TabMessage =
  PauseMessage | ViewingWarningMessage | { type: 'mode'; active: boolean; intentional: number }
function notifyTab(tab: number, message: TabMessage): Promise<unknown> {
  return browser.tabs.sendMessage(tab, message)
}
