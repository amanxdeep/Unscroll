function popup() {
  document.getElementById('settings')!.onclick = () => {void browser.runtime.openOptionsPage()}
  const form = document.forms[0]
  const mode = document.getElementById('mode')!
  const begin = document.getElementById('begin')!
  const exit = document.getElementById('exit')!
  const notice = document.getElementById('notice')!
  const phrase = document.querySelector<HTMLInputElement>('#phrase')!
  const confirm = document.querySelector<HTMLButtonElement>('#confirm')!
  let timer: number | undefined
  let ready = Infinity

  async function refresh() {
    const {active, available, allowed} = await browser.runtime.sendMessage('status')
    clearInterval(timer)
    form.reset()
    form.hidden = true
    document.getElementById('private')!.hidden = allowed
    mode.textContent = active ? 'Intentional Mode' : 'Strict Mode'
    mode.classList.toggle('active', active)
    exit.hidden = !active
    begin.hidden = active || !available
    notice.textContent = active || available ? '' : 'That’s enough for today.'
  }

  function tick() {
    const seconds = Math.ceil((ready - Date.now()) / 1000)
    phrase.disabled = seconds > 0
    confirm.disabled = phrase.disabled || phrase.value !== form.querySelector('b')!.textContent
    confirm.textContent = seconds > 0 && Number.isFinite(seconds) ? 'Wait ' + seconds + 's' : 'Enter Intentional Mode'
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
    form.querySelector('input')!.focus()
  }
  form.onchange = event => { if (event.target !== phrase) resetWait() }
  phrase.oninput = tick
  form.onsubmit = async event => {
    event.preventDefault()
    if (confirm.disabled) return
    confirm.disabled = true
    if (!await browser.runtime.sendMessage('enable')) {
      await refresh()
      if (!begin.hidden) notice.textContent = 'Open YouTube first.'
    }
  }
  exit.onclick = () => browser.runtime.sendMessage('strict')
  document.getElementById('cancel')!.onclick = refresh
  browser.storage.session.onChanged.addListener(changes => { if (changes.active) void refresh() })
  void refresh()
}
popup()
