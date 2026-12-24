function popup() {
  requiredElement('#settings').onclick = () => {
    void browser.runtime.openOptionsPage().catch(failed)
  }
  const mode = requiredElement('#mode')
  const exit = requiredElement('#exit')
  const notice = requiredElement('#notice')
  function failed() {
    notice.textContent = 'Unable to contact Unscroll. Reopen the popup to try again.'
    if (mode.textContent === 'Checking…') mode.textContent = 'Status unavailable'
  }
  async function refresh() {
    const { active, available, allowed } = await request('status')
    requiredElement('#private').hidden = allowed
    mode.textContent = active ? 'Intentional Mode' : 'Strict Mode'
    mode.classList.toggle('active', active)
    mode.classList.toggle('spent', !active && !available)
    exit.hidden = !active
    notice.textContent = active
      ? 'Choose a Short on YouTube Home or in search results, then press Play.'
      : available
        ? ''
        : 'That’s enough for today.'
  }

  exit.onclick = () => request('strict').catch(failed)
  browser.storage.session.onChanged.addListener((changes) => {
    if (changes.active) void refresh().catch(failed)
  })
  void refresh().catch(failed)
}
popup()
