function popup() {
  requiredElement('#settings').onclick = () => {
    void browser.runtime.openOptionsPage().catch(failed)
  }
  const mode = requiredElement('#mode')
  const exit = requiredElement<HTMLButtonElement>('#exit')
  const notice = requiredElement('#notice')
  let revision = 0
  function failed() {
    notice.textContent = 'Unable to contact Unscroll. Reopen the popup to try again.'
    if (mode.textContent === 'Checking…') mode.textContent = 'Status unavailable'
  }
  async function refresh() {
    const req = ++revision
    const { active, available, allowed } = await request('status')
    if (req !== revision) return
    requiredElement('#private').hidden = allowed
    mode.textContent = active ? 'Intentional Mode' : 'Strict Mode'
    mode.classList.toggle('active', active)
    mode.classList.toggle('spent', !active && !available)
    exit.hidden = !active
    exit.disabled = false
    notice.textContent = active
      ? 'Choose a Short on YouTube Home or in search results, then press Play.'
      : available
        ? ''
        : 'That’s enough for today.'
  }

  exit.onclick = () => {
    exit.disabled = true
    void request('strict')
      .then(() => refresh())
      .catch(() => {
        exit.disabled = false
        failed()
      })
  }
  browser.storage.session.onChanged.addListener((changes) => {
    if (changes.active) void refresh().catch(failed)
  })
  browser.storage.local.onChanged.addListener(({ intentional }) => {
    if (intentional && Number(intentional.oldValue) > 0 !== Number(intentional.newValue) > 0)
      void refresh().catch(failed)
  })
  void refresh().catch(failed)
}
popup()
