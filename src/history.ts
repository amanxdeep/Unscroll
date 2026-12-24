function historyPage() {
  const list = requiredElement('#daily')
  const summary = requiredElement('#summaries')
  const older = requiredElement<HTMLButtonElement>('#older')
  let rows: Array<Summary & { due: number }> = []
  let shown = 30
  const minutes = (time: number) => {
    const secs = Math.floor(time)
    return Math.floor(secs / 3600) + 'h ' + Math.floor((secs % 3600) / 60) + 'm ' + (secs % 60) + 's'
  }
  const detail = (s: Summary, period: string) =>
    `Intentional: ${minutes(s.intentional)} · Direct links: ${minutes(s.direct)} · ${period}: ${s.unique}`
  function displayRows() {
    list.replaceChildren(
      ...rows.slice(0, shown).map((row) => {
        const li = document.createElement('li')
        li.textContent = new Date(row.due).toLocaleString() + ': ' + detail(row, 'Unique Shorts')
        return li
      })
    )
    if (!rows.length) {
      const li = document.createElement('li')
      li.textContent = 'No normal-window Shorts history.'
      list.append(li)
    }
    older.hidden = shown >= rows.length
  }
  let revision = 0
  async function refresh() {
    const requestId = ++revision
    const data = await request('history')
    if (requestId !== revision) return
    summary.replaceChildren()
    for (const [name, key] of [
      ['Today', 'day'],
      ['This week', 'week'],
      ['This month', 'month']
    ] as const) {
      const term = document.createElement('dt'),
        value = document.createElement('dd')
      term.textContent = name
      value.textContent = detail(data[key], key === 'day' ? 'Unique Shorts' : 'Sum of daily unique Shorts')
      summary.append(term, value)
    }
    rows = data.rows
    shown = 30
    displayRows()
  }
  older.onclick = () => {
    shown += 30
    displayRows()
  }
  const status = requiredElement<HTMLElement>('#history-status')
  const form = requiredElement<HTMLFormElement>('#clear-form')
  const begin = requiredElement<HTMLButtonElement>('#begin-clear')
  const phrase = requiredElement<HTMLInputElement>('#clear-phrase')
  const confirm = requiredElement<HTMLInputElement>('#clear-confirm')
  const submit = requiredElement<HTMLButtonElement>('#clear-final')
  const wait = requiredElement<HTMLElement>('#clear-wait')
  let timer: number | undefined,
    ready = Infinity
  function tick() {
    const remaining = Math.max(0, Math.ceil((ready - Date.now()) / 1000))
    phrase.disabled = confirm.disabled = remaining > 0
    submit.disabled = remaining > 0 || phrase.value !== 'DELETE MY HISTORY' || !confirm.checked
    wait.textContent =
      remaining > 0
        ? `Wait ${remaining} seconds before confirming.`
        : 'Type the phrase and confirm to delete.'
    if (!remaining) clearInterval(timer)
  }
  async function close() {
    clearInterval(timer)
    form.reset()
    form.hidden = true
    begin.hidden = false
    ready = Infinity
    await request('cancelClear')
  }
  begin.onclick = async () => {
    try {
      ready = (await request('prepareClear')) + 30000
      form.hidden = false
      begin.hidden = true
      tick()
      timer = window.setInterval(tick, 500)
    } catch {
      status.textContent = 'Unable to start confirmation.'
    }
  }
  phrase.oninput = tick
  confirm.onchange = tick
  requiredElement('#clear-cancel').onclick = () => {
    void close()
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (submit.disabled) return
    submit.disabled = true
    try {
      const ok = await request({ type: 'clearHistory', phrase: phrase.value, confirm: confirm.checked })
      if (!ok) {
        status.textContent = 'Complete the confirmation steps first.'
        tick()
        return
      }
      await close()
      await refresh()
      status.textContent = 'History cleared. Daily limits and warning counts are unchanged.'
    } catch {
      status.textContent = 'Unable to clear history.'
      tick()
    }
  }
  function load() {
    void refresh().catch(() => {
      status.textContent = 'Unable to load history.'
    })
  }
  browser.storage.local.onChanged.addListener((changes) => {
    if (
      !Object.entries(changes).some(
        ([key, change]) => (key === 'history' || key.startsWith('history:')) && change.newValue === undefined
      )
    )
      return
    rows = []
    summary.replaceChildren()
    displayRows()
    if (!form.hidden)
      void close().catch(() => {
        status.textContent = 'Unable to cancel confirmation.'
      })
    load()
  })
  load()
}
historyPage()
