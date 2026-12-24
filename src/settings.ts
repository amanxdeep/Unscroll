function settingsPage() {
  const status = requiredElement<HTMLElement>('#settings-status')
  const forms = Array.from(document.querySelectorAll<HTMLFormElement>('form[data-allowance]'))
  const drafts = new Set<HTMLFormElement>()
  function bucketOf(form: HTMLFormElement): Allowance {
    return form.dataset.allowance === 'direct' ? 'direct' : 'intentional'
  }
  for (const form of forms) {
    const bucket = bucketOf(form)
    const select = requiredElement<HTMLSelectElement>('select', form)
    for (const minutes of choices[bucket]) {
      const option = document.createElement('option')
      option.value = String(minutes)
      option.textContent = minutes + (minutes === 1 ? ' minute' : ' minutes')
      select.append(option)
    }
    select.onchange = () => drafts.add(form)
    form.onsubmit = async (event) => {
      event.preventDefault()
      await update(form, { type: 'setLimit', bucket, minutes: Number(select.value) })
    }
    requiredElement<HTMLButtonElement>('.cancel', form).onclick = () => {
      void update(form, { type: 'cancelLimit', bucket })
    }
  }
  async function refresh() {
    const info = await request('limits')
    for (const form of forms) {
      const bucket = bucketOf(form)
      if (!drafts.has(form))
        requiredElement<HTMLSelectElement>('select', form).value = String(info.limits[bucket] / 60)
      const pending = info.pending?.[bucket]
      requiredElement('.pending', form).textContent = pending
        ? `Requested ${pending.limit / 60} minutes; effective ${new Date(pending.at).toLocaleString()}`
        : ''
      requiredElement<HTMLButtonElement>('.cancel', form).hidden = !pending
    }
    const allowed = await browser.extension.isAllowedIncognitoAccess()
    requiredElement('#private-access').textContent = allowed
      ? 'Private-window protection is enabled.'
      : 'Protection is unavailable in private windows. Open Firefox Add-ons, choose Unscroll, and enable Run in Private Windows.'
  }
  async function update(form: HTMLFormElement, message: LimitRequest) {
    const buttons = Array.from(form.querySelectorAll('button'))
    const select = requiredElement<HTMLSelectElement>('select', form)
    select.disabled = true
    for (const b of buttons) b.disabled = true
    try {
      if (!(await request(message))) throw Error('Update denied')
      if (message.type === 'setLimit') drafts.delete(form)
      await refresh()
      status.textContent =
        message.bucket === 'direct' ? 'Direct link limit saved.' : 'Intentional viewing limit saved.'
    } catch {
      status.textContent = 'Unable to save settings. Try again.'
    } finally {
      select.disabled = false
      for (const b of buttons) b.disabled = false
    }
  }
  browser.storage.local.onChanged.addListener((changes) => {
    if (changes.limits || changes.pendingLimits)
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
  const begin = requiredElement('#begin')
  const exit = requiredElement('#exit')
  const notice = requiredElement('#mode-notice')
  const phrase = requiredElement<HTMLInputElement>('#phrase')
  const confirm = requiredElement<HTMLButtonElement>('#confirm')
  let timer: number | undefined
  let ready = Infinity

  function failed() {
    notice.textContent = 'Unable to contact Unscroll. Reload Settings to try again.'
    if (!form.hidden) tick()
  }
  async function refresh() {
    const { active, available } = await request('status')
    clearInterval(timer)
    form.reset()
    form.hidden = true
    exit.hidden = !active
    begin.hidden = active || !available
    notice.textContent = active
      ? 'Intentional Mode is active. Go to YouTube Home or search, choose a Short and press Play.'
      : available
        ? ''
        : 'No time available. Check again after the daily reset.'
  }

  function tick() {
    const seconds = Math.ceil((ready - Date.now()) / 1000)
    phrase.disabled = seconds > 0
    confirm.disabled = phrase.disabled || phrase.value !== entryPhrase
    confirm.textContent =
      seconds > 0 && Number.isFinite(seconds) ? 'Wait ' + seconds + 's' : 'Enter Intentional Mode'
    if (!phrase.disabled) clearInterval(timer)
  }
  function resetWait() {
    clearInterval(timer)
    phrase.value = ''
    ready = Infinity
    if (!form.querySelector('input[type=checkbox]:not(:checked)')) {
      ready = Date.now() + 15000
      timer = window.setInterval(tick, 200)
    }
    tick()
  }
  begin.onclick = () => {
    begin.hidden = true
    form.hidden = false
    resetWait()
    requiredElement('input', form).focus()
  }
  form.onchange = (event) => {
    if (event.target !== phrase) resetWait()
  }
  phrase.oninput = tick
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (confirm.disabled || !advanced.open || !options.open || form.hidden) return
    confirm.disabled = true
    try {
      if (!(await request('enable'))) {
        await refresh()
        if (!begin.hidden) notice.textContent = 'Open YouTube first.'
      }
    } catch {
      failed()
    }
  }
  exit.onclick = () => request('strict').catch(failed)
  function cancel() {
    clearInterval(timer)
    form.reset()
    form.hidden = true
    ready = Infinity
    tick()
    void refresh().catch(failed)
  }
  requiredElement('#cancel').onclick = cancel
  advanced.ontoggle = () => {
    if (!advanced.open) {
      options.open = false
      cancel()
    }
  }
  options.ontoggle = () => {
    if (!options.open) cancel()
  }
  browser.storage.local.onChanged.addListener(({ intentional }) => {
    if (intentional && Boolean(intentional.oldValue) !== Boolean(intentional.newValue))
      void refresh().catch(failed)
  })
  browser.storage.session.onChanged.addListener((changes) => {
    if (changes.active) void refresh().catch(failed)
  })
  void refresh().catch(failed)
}
activationSettings()
