function settingsPage() {
  const status = document.querySelector<HTMLElement>('#settings-status')!
  const forms = Array.from(document.querySelectorAll<HTMLFormElement>('form[data-allowance]'))
  function bucketOf(form: HTMLFormElement): Allowance {
    return form.dataset.allowance === 'direct' ? 'direct' : 'intentional'
  }
  for (const form of forms) {
    const bucket = bucketOf(form)
    const select = form.querySelector('select')!
    for (const minutes of choices[bucket]) {
      const option = document.createElement('option')
      option.value = String(minutes)
      option.textContent = minutes + (minutes === 1 ? ' minute' : ' minutes')
      select.append(option)
    }
    form.onsubmit = async event => {
      event.preventDefault()
      await update(form,{type:'setLimit',bucket,minutes:Number(select.value)})
    }
    form.querySelector<HTMLButtonElement>('.cancel')!.onclick = () =>
      {void update(form,{type:'cancelLimit',bucket})}
  }
  async function refresh() {
    const info = await browser.runtime.sendMessage('limits')
    for (const form of forms) {
      const bucket = bucketOf(form)
      form.querySelector('select')!.value = String(info.limits[bucket]/60)
      const pending = info.pending[bucket] as PendingLimit | undefined
      form.querySelector('.pending')!.textContent = pending
        ? `Requested ${pending.limit/60} minutes; effective ${new Date(pending.at).toLocaleString()}` : ''
      form.querySelector<HTMLButtonElement>('.cancel')!.hidden = !pending
    }
    const allowed = await browser.extension.isAllowedIncognitoAccess()
    document.querySelector('#private-access')!.textContent = allowed
      ? 'Private-window protection is enabled.'
      : 'Protection is unavailable in private windows. Open Firefox Add-ons, choose Unscroll, and enable Run in Private Windows.'
  }
  async function update(form: HTMLFormElement, message: unknown) {
    const buttons = Array.from(form.querySelectorAll('button'))
    buttons.forEach(b => b.disabled = true)
    try {
      await browser.runtime.sendMessage(message)
      await refresh()
      status.textContent = 'Limit settings saved.'
    } catch {
      status.textContent = 'Unable to save settings. Try again.'
    } finally {buttons.forEach(b=>b.disabled=false)}
  }
  void refresh().catch(()=> {status.textContent='Unable to load limit settings.'})
}
settingsPage()
