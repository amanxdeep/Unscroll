function historyPage() {
  const list = requiredElement('#daily')
  const summary = requiredElement('#summaries')
  const older = requiredElement<HTMLButtonElement>('#older')
  let rows: Array<Summary & { due: number }> = []
  let shown = 30
  const fmt = (t: number) => {
    const s = Math.floor(t)
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`
  }
  const day = (d: number) =>
    new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  function displayRows() {
    list.replaceChildren(
      ...rows.slice(0, shown).map((r) => {
        const li = document.createElement('li')
        li.textContent = `${day(r.due)} — Intentional: ${fmt(r.intentional)} · Direct links: ${fmt(r.direct)} · Unique Shorts: ${r.unique}`
        return li
      })
    )
    if (!rows.length) {
      const li = document.createElement('li')
      li.className = 'muted'
      li.textContent = 'No normal-window Shorts history.'
      list.append(li)
    }
    older.hidden = shown >= rows.length
  }
  const status = requiredElement('#history-status')
  let rev = 0
  let latestRefresh: Promise<void> | undefined
  function refresh(): Promise<void> {
    const id = ++rev
    const p: Promise<void> = (async () => {
      try {
        const data = await request('history')
        if (id !== rev && latestRefresh) return latestRefresh
        if (status.textContent === 'Unable to load history.') status.textContent = ''
        summary.replaceChildren()
        for (const [name, key] of [
          ['Today', 'day'],
          ['This week', 'week'],
          ['This month', 'month']
        ] as const) {
          const dt = document.createElement('dt')
          const dd = document.createElement('dd')
          const d = data[key]
          dt.textContent = name
          dd.textContent = `Intentional: ${fmt(d.intentional)} · Direct links: ${fmt(d.direct)} · ${key === 'day' ? 'Unique Shorts' : 'Sum of daily unique Shorts'}: ${d.unique}`
          summary.append(dt, dd)
        }
        rows = data.rows
        shown = rows.length ? Math.max(30, shown) : 30
        displayRows()
      } catch (err) {
        if (id !== rev && latestRefresh) return latestRefresh
        throw err
      }
    })()
    latestRefresh = p
    return p
  }
  older.onclick = () => {
    shown += 30
    displayRows()
  }
  const form = requiredElement<HTMLFormElement>('#clear-form')
  const begin = requiredElement<HTMLButtonElement>('#begin-clear')
  const phrase = requiredElement<HTMLInputElement>('#clear-phrase')
  const confirm = requiredElement<HTMLInputElement>('#clear-confirm')
  const submit = requiredElement<HTMLButtonElement>('#clear-final')
  const wait = requiredElement('#clear-wait')
  const cd = requiredElement('#clear-cd')
  const cancelBtn = requiredElement<HTMLButtonElement>('#clear-cancel')
  let timer: number | undefined
  let ready = Infinity
  let preparedAt: number | undefined
  let stage = ''
  let submitting = false
  let invalidated = false
  function tick() {
    const r = Math.max(0, Math.ceil((ready - Date.now()) / 1000))
    phrase.disabled = confirm.disabled = submitting || r > 0
    cancelBtn.disabled = submitting
    submit.disabled = submitting || r > 0 || phrase.value !== 'DELETE MY HISTORY' || !confirm.checked
    cd.textContent = r > 0 ? `${r}s remaining.` : ''
    const next = r > 10 ? 'a' : r > 0 ? 'b' : 'c'
    if (next !== stage) {
      stage = next
      wait.textContent =
        next === 'a'
          ? 'Wait 30 seconds before confirming.'
          : next === 'b'
            ? '10 seconds or less remaining.'
            : 'Type the phrase and confirm to delete.'
    }
    if (!r) clearInterval(timer)
  }
  async function close(send = true, focus = false, clearStatus = send) {
    if (send) {
      if (submitting) return
      submitting = true
      tick()
      try {
        await request('cancelClear')
      } catch (err) {
        submitting = false
        if (!form.hidden) tick()
        throw err
      }
    }
    clearInterval(timer)
    submitting = false
    invalidated = false
    form.reset()
    form.hidden = true
    begin.hidden = begin.disabled = false
    cancelBtn.disabled = false
    ready = Infinity
    preparedAt = undefined
    stage = cd.textContent = ''
    if (clearStatus) status.textContent = ''
    if (focus) begin.focus()
  }
  begin.onclick = async () => {
    begin.disabled = true
    status.textContent = ''
    clearInterval(timer)
    try {
      const at = await request('prepareClear')
      preparedAt = at
      ready = at + 30000
      stage = ''
      submitting = false
      invalidated = false
      form.hidden = false
      begin.hidden = true
      tick()
      timer = window.setInterval(tick, 500)
      cancelBtn.focus()
    } catch {
      begin.disabled = false
      status.textContent = 'Unable to start confirmation.'
    }
  }
  phrase.oninput = tick
  confirm.onchange = tick
  cancelBtn.onclick = () => {
    if (submitting) return
    void close(true, true, true).catch(() => {
      status.textContent = 'Unable to cancel confirmation.'
    })
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (submitting || submit.disabled) return
    submitting = true
    invalidated = false
    status.textContent = ''
    tick()
    try {
      const ok = await request({ type: 'clearHistory', phrase: phrase.value, confirm: confirm.checked })
      if (!ok) {
        if (invalidated) {
          await close(false, false, false)
          return
        }
        submitting = false
        if (!form.hidden) {
          status.textContent = 'Wait 30s, type DELETE MY HISTORY and check the box.'
          tick()
        }
        return
      }
      await close(false, true, true)
      await refresh().catch(() => {
        status.textContent = 'Unable to load history.'
      })
      if (!status.textContent) status.textContent = 'History cleared. Limits and warnings are unchanged.'
    } catch {
      if (invalidated) {
        await close(false, false, false)
        return
      }
      submitting = false
      if (!form.hidden) {
        status.textContent = 'Unable to clear history.'
        tick()
      }
    }
  }
  const load = () =>
    void refresh().catch(() => {
      status.textContent = 'Unable to load history.'
    })
  browser.storage.local.onChanged.addListener((c) => {
    if (
      !Object.entries(c).some(
        ([k, v]) => (k === 'history' || k.startsWith('history:')) && v.newValue === undefined
      )
    )
      return
    if (!form.hidden) {
      if (submitting) invalidated = true
      else
        void close(false, false, false).catch(() => {
          status.textContent = 'Unable to cancel confirmation.'
        })
    }
    void refresh().catch(() => {
      rows = []
      summary.replaceChildren()
      displayRows()
      status.textContent = 'Unable to load history.'
    })
  })
  browser.storage.session.onChanged.addListener((changes) => {
    if (!changes.clearRequests || form.hidden) return
    const next = changes.clearRequests.newValue
    if (
      !next ||
      typeof next !== 'object' ||
      (preparedAt !== undefined && !Object.values(next as Record<string, number>).includes(preparedAt))
    ) {
      if (submitting) invalidated = true
      else void close(false, false, false).catch(() => {})
    }
  })
  load()
}
historyPage()
