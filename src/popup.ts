function popup() {
  requiredElement('#settings').onclick = () => {
    void browser.runtime.openOptionsPage().catch(failed)
  }
  const form = requiredElement<HTMLFormElement>('form')
  const entryPhrase = requiredElement('b', form).textContent
  const mode = requiredElement('#mode')
  const begin = requiredElement('#begin')
  const exit = requiredElement('#exit')
  const notice = requiredElement('#notice')
  const phrase = requiredElement<HTMLInputElement>('#phrase')
  const confirm = requiredElement<HTMLButtonElement>('#confirm')
  let timer: number | undefined
  let ready = Infinity

  function failed() {
    notice.textContent = 'Unable to contact Unscroll. Reopen the popup to try again.'
    if (mode.textContent === 'Checking…') mode.textContent = 'Status unavailable'
    if (!form.hidden) tick()
  }
  async function refresh() {
    const { active, available, allowed } = await request('status')
    clearInterval(timer)
    form.reset()
    form.hidden = true
    requiredElement('#private').hidden = allowed
    mode.textContent = active ? 'Intentional Mode' : 'Strict Mode'
    mode.classList.toggle('active', active)
    mode.classList.toggle('spent', !active && !available)
    exit.hidden = !active
    begin.hidden = active || !available
    notice.textContent = active || available ? '' : 'That’s enough for today.'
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
    if (confirm.disabled) return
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
  requiredElement('#cancel').onclick = () => refresh().catch(failed)
  browser.storage.session.onChanged.addListener((changes) => {
    if (changes.active) void refresh().catch(failed)
  })
  void refresh().catch(failed)
}
popup()
