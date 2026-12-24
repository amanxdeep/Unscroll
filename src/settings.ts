function settingsPage() {
  const status = requiredElement<HTMLElement>('#settings-status')
  const forms = Array.from(document.querySelectorAll<HTMLFormElement>('form[data-allowance]'))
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
    for (const b of buttons) b.disabled = true
    try {
      if (!(await request(message))) throw Error('Update denied')
      await refresh()
      status.textContent = 'Limit settings saved.'
    } catch {
      status.textContent = 'Unable to save settings. Try again.'
    } finally {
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
