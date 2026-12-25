function settingsPage() {
  const status = requiredElement('#settings-status')
  const forms = Array.from(document.querySelectorAll<HTMLFormElement>('form[data-allowance]'))
  const drafts = new Set<HTMLFormElement>()
  const busy = new Set<HTMLFormElement>()
  const saved: Record<Allowance, number> = { intentional: 0, direct: 0 }
  const noteState: Partial<Record<Allowance, string>> = {}
  let rev = 0
  let loaded = false
  let latestRefresh: Promise<CommandResults['limits']> | undefined
  const bucketOf = (f: HTMLFormElement): Allowance =>
    f.dataset.allowance === 'direct' ? 'direct' : 'intentional'
  const unit = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'}`
  const snap = (cur: number, p?: PendingLimit) => `${cur}|${p?.limit ?? ''}|${p?.at ?? ''}`
  function setDirty(f: HTMLFormElement, d: boolean) {
    d ? drafts.add(f) : drafts.delete(f)
    requiredElement('button[type=submit]', f).classList.toggle('primary', d)
  }
  for (const f of forms) {
    const b = bucketOf(f)
    const sel = requiredElement<HTMLSelectElement>('select', f)
    for (const m of choices[b]) sel.add(new Option(unit(m), String(m)))
    sel.onchange = () => {
      const d = Number(sel.value) !== saved[b]
      setDirty(f, d)
      if (d) {
        requiredElement('.sub', f).textContent = ''
        delete noteState[b]
      }
    }
    f.onsubmit = (e) => {
      e.preventDefault()
      void update(f, { type: 'setLimit', bucket: b, minutes: Number(sel.value) })
    }
    requiredElement('.cancel', f).onclick = () => void update(f, { type: 'cancelLimit', bucket: b })
  }
  function applyRefresh(info: CommandResults['limits'], allowed: boolean) {
    loaded = true
    status.textContent = ''
    for (const f of forms) {
      const b = bucketOf(f)
      const cur = info.limits[b] / 60
      saved[b] = cur
      const sel = requiredElement<HTMLSelectElement>('select', f)
      const btn = requiredElement<HTMLButtonElement>('button[type=submit]', f)
      const c = requiredElement<HTMLButtonElement>('.cancel', f)
      const locked = busy.has(f)
      sel.disabled = btn.disabled = c.disabled = locked
      if (!drafts.has(f)) {
        sel.value = String(cur)
        setDirty(f, false)
      }
      const p = info.pending?.[b]
      requiredElement('.pending', f).textContent = p
        ? `Pending increase to ${unit(p.limit / 60)}; effective ${new Date(p.at).toLocaleString()}. Current limit: ${unit(cur)}.`
        : ''
      c.hidden = !p
      const nextSnap = snap(cur, p)
      if (noteState[b] !== undefined && noteState[b] !== nextSnap) {
        requiredElement('.sub', f).textContent = ''
        delete noteState[b]
      }
    }
    requiredElement('#private-access').textContent = allowed
      ? 'Private-window protection is enabled.'
      : 'Unavailable in private windows. Enable “Run in Private Windows” in Firefox Add-ons.'
  }
  function refresh(): Promise<CommandResults['limits']> {
    const r = ++rev
    const p: Promise<CommandResults['limits']> = (async () => {
      try {
        const info = await request('limits')
        const allowed = await browser.extension.isAllowedIncognitoAccess()
        if (r !== rev && latestRefresh) return latestRefresh
        applyRefresh(info, allowed)
        return info
      } catch (err) {
        if (r !== rev && latestRefresh) return latestRefresh
        throw err
      }
    })()
    latestRefresh = p
    return p
  }
  async function update(f: HTMLFormElement, msg: LimitRequest) {
    if (!loaded || busy.has(f)) return
    busy.add(f)
    const prior = saved[msg.bucket]
    const sel = requiredElement<HTMLSelectElement>('select', f)
    const btns = Array.from(f.querySelectorAll('button'))
    const note = requiredElement('.sub', f)
    sel.disabled = true
    for (const x of btns) x.disabled = true
    let savedOk = false
    try {
      if (!(await request(msg))) throw Error()
      savedOk = true
      if (msg.type === 'setLimit') setDirty(f, false)
      const info = await refresh()
      const cur = info.limits[msg.bucket] / 60
      const p = info.pending?.[msg.bucket]
      if (msg.type === 'cancelLimit') {
        note.textContent = !p ? 'Pending increase canceled.' : ''
      } else if (p?.limit === msg.minutes * 60 && msg.minutes > cur) {
        note.textContent = `Increase to ${unit(msg.minutes)} scheduled (24 hours).`
      } else if (cur === msg.minutes) {
        note.textContent =
          msg.minutes < prior
            ? `Decreased to ${unit(msg.minutes)}. Applies now.`
            : p
              ? 'Limit unchanged. Pending increase kept.'
              : 'Limit unchanged.'
      } else {
        note.textContent = ''
      }
      if (note.textContent) noteState[msg.bucket] = snap(cur, p)
      else delete noteState[msg.bucket]
    } catch {
      note.textContent = savedOk ? 'Saved; reload to refresh display.' : 'Unable to save settings. Try again.'
      delete noteState[msg.bucket]
    } finally {
      busy.delete(f)
      sel.disabled = false
      for (const x of btns) x.disabled = false
    }
  }
  browser.storage.local.onChanged.addListener((c) => {
    if (c.limits || c.pendingLimits)
      void refresh().catch(() => {
        status.textContent = 'Unable to refresh settings.'
      })
  })
  void refresh().catch(() => {
    status.textContent = 'Unable to load limit settings.'
  })
}
settingsPage()

function activationSettings() {
  const form = requiredElement<HTMLFormElement>('#activation')
  const entryPhrase = requiredElement('b', form).textContent
  const advanced = requiredElement<HTMLDetailsElement>('#advanced')
  const options = requiredElement<HTMLDetailsElement>('#intentional-options')
  const begin = requiredElement<HTMLButtonElement>('#begin')
  const exit = requiredElement<HTMLButtonElement>('#exit')
  const notice = requiredElement('#mode-notice')
  const phrase = requiredElement<HTMLInputElement>('#phrase')
  const confirm = requiredElement<HTMLButtonElement>('#confirm')
  let timer: number | undefined
  let ready = Infinity
  let said = false
  let rev = 0
  let inFlight = false
  let formEpoch = 0
  let submitId = 0
  const allChecked = () => {
    const boxes = Array.from(form.querySelectorAll<HTMLInputElement>('input[type=checkbox]'))
    return boxes.length === 3 && boxes.every((b) => b.checked)
  }
  const isReady = () =>
    advanced.open &&
    options.open &&
    !form.hidden &&
    allChecked() &&
    Number.isFinite(ready) &&
    Date.now() >= ready &&
    phrase.value === entryPhrase
  const failed = () => {
    notice.textContent = 'Unable to contact Unscroll. Reload Settings to try again.'
    if (!form.hidden) tick()
  }
  async function refresh() {
    const r = ++rev
    const { active, available } = await request('status')
    if (r !== rev) return
    formEpoch++
    clearInterval(timer)
    form.reset()
    form.hidden = true
    ready = Infinity
    said = false
    phrase.disabled = true
    confirm.disabled = true
    confirm.textContent = 'Enter Intentional Mode'
    exit.hidden = !active
    exit.disabled = false
    begin.hidden = active || !available
    notice.textContent = active
      ? 'Intentional Mode is active. Go to YouTube Home or search, choose a Short and press Play.'
      : available
        ? ''
        : 'No time left today. Check again after the next daily reset (usually 4:00 AM local time).'
  }
  function tick() {
    const checked = allChecked()
    const s = Math.ceil((ready - Date.now()) / 1000)
    const readyNow = checked && Number.isFinite(ready) && s <= 0
    phrase.disabled = !readyNow
    confirm.disabled = inFlight || !isReady()
    confirm.textContent =
      checked && s > 0 && Number.isFinite(s) ? 'Wait ' + s + 's' : 'Enter Intentional Mode'
    if (readyNow) {
      clearInterval(timer)
      if (!said) {
        said = true
        notice.textContent = 'Ready. Type the phrase to continue.'
      }
    }
  }
  function resetWait() {
    formEpoch++
    clearInterval(timer)
    phrase.value = ''
    ready = Infinity
    said = false
    if (allChecked()) {
      ready = Date.now() + 15000
      notice.textContent = 'Wait 15 seconds, then type the phrase.'
      timer = window.setInterval(tick, 200)
    } else notice.textContent = ''
    tick()
  }
  begin.onclick = () => {
    begin.hidden = true
    form.hidden = false
    resetWait()
    requiredElement('input', form).focus()
  }
  form.onchange = (e) => {
    if (e.target !== phrase) resetWait()
  }
  phrase.oninput = tick
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (inFlight || !isReady()) return
    const gen = formEpoch
    const id = ++submitId
    inFlight = true
    confirm.disabled = true
    try {
      if (await request('enable')) {
        if (gen === formEpoch) await refresh()
        return
      }
      const s = await request('status')
      if (gen !== formEpoch) return
      if (!s.active && s.available) {
        if (isReady())
          notice.textContent = 'Open a YouTube tab first, then press Enter Intentional Mode again.'
        return
      }
      await refresh()
    } catch {
      if (gen !== formEpoch) return
      failed()
    } finally {
      if (id === submitId) {
        inFlight = false
        if (!form.hidden) tick()
      }
    }
  }
  exit.onclick = () => {
    exit.disabled = true
    void request('strict')
      .then(refresh)
      .catch(() => {
        exit.disabled = false
        failed()
      })
  }
  function cancel(restore = false) {
    formEpoch++
    clearInterval(timer)
    form.reset()
    form.hidden = true
    ready = Infinity
    said = false
    tick()
    void refresh()
      .then(() => {
        if (restore && !begin.hidden) begin.focus()
      })
      .catch(failed)
  }
  requiredElement('#cancel').onclick = () => cancel(true)
  advanced.ontoggle = () => {
    if (!advanced.open) {
      if (options.open) options.open = false
      else if (!form.hidden) cancel()
    }
  }
  options.ontoggle = () => {
    if (!options.open && !form.hidden) cancel()
  }
  browser.storage.local.onChanged.addListener(({ intentional }) => {
    if (intentional && Boolean(intentional.oldValue) !== Boolean(intentional.newValue))
      void refresh().catch(failed)
  })
  browser.storage.session.onChanged.addListener(({ active }) => {
    if (active && Boolean(active.oldValue) !== Boolean(active.newValue)) void refresh().catch(failed)
  })
  void refresh().catch(failed)
}
activationSettings()
