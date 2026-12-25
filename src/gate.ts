const gateLabels = {
  exhausted: 'That’s enough for today.',
  end: 'End of Short',
  paused: 'Playback paused',
  recordError: 'Unable to record playback. Go back or retry if this keeps happening.',
  mode: 'Intentional Mode required',
  otherWarning: 'Respond to the viewing warning in the other tab before continuing.',
  tooLong: 'This Short is too long for today’s limit.',
  restoreError: 'Unable to reload this Short',
  blocked: 'Next Short blocked',
  missing: 'Unable to find the player. Protection may be incomplete.',
  checking: 'Checking this Short…',
  loadError: 'Unable to load this Short',
  checkError: 'Unable to check this Short',
  play: 'Play this Short?',
  watch: 'Watch this one Short?'
}
type GateScreen = keyof typeof gateLabels

function createGate(
  signal: AbortSignal,
  selected: ClipSelection,
  isActive: () => boolean,
  leaveMode: () => void
) {
  let screen: GateScreen | 'warning' | undefined
  let continueTimer: number | undefined
  let actionButton: HTMLButtonElement | undefined
  const dialog = document.createElement('dialog')
  dialog.id = 'unscroll-gate'
  dialog.setAttribute('closedby', 'none')
  dialog.setAttribute('aria-labelledby', 'unscroll-heading')
  const reminders = [
    'The feed is endless. Your time isn’t.',
    'Make time for what you came here to do.',
    'A small pause protects the rest of your day.'
  ]
  const stopReminder = reminders[Math.floor(Math.random() * reminders.length)]
  function back() {
    if (history.length > 1) history.back()
    else location.assign(youtubeHome())
  }
  function button(text: string, action: () => void, primary = false) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = text
    if (primary) b.className = 'unscroll-primary'
    b.onclick = (event) => {
      if (event.isTrusted) action()
    }
    return b
  }

  const exit = button('Return to Strict Mode', leaveMode, true)
  exit.id = 'unscroll-exit'
  function placeExit() {
    if (!isActive() || signal.aborted || screen === 'warning') return exit.remove()
    const host = dialog.open ? dialog : (document.fullscreenElement ?? document.body)
    if (host && exit.parentElement !== host) host.append(exit)
  }
  document.addEventListener('fullscreenchange', placeExit, { signal })

  function show(next: GateScreen, run?: () => void) {
    if (!document.body || signal.aborted || (screen === 'warning' && next !== 'exhausted')) return
    if (dialog.open && screen === next) {
      if (actionButton)
        actionButton.onclick = run
          ? (event) => {
              if (event.isTrusted) run()
            }
          : null
      return
    }
    closeViewingWarning()
    screen = next
    actionButton = undefined
    const heading = document.createElement('h2')
    heading.id = 'unscroll-heading'
    heading.tabIndex = -1
    heading.textContent = gateLabels[next]
    const actions = document.createElement('div')
    actions.className = 'unscroll-actions'
    const nodes: Node[] = [heading]
    if (next === 'exhausted') {
      const reminder = document.createElement('p')
      reminder.id = 'unscroll-desc'
      reminder.textContent = stopReminder
      dialog.setAttribute('aria-describedby', 'unscroll-desc')
      nodes.push(reminder)
      actions.append(button('Back to YouTube', () => location.assign(youtubeHome()), true))
    } else {
      dialog.removeAttribute('aria-describedby')
      if (next !== 'end') actions.append(button('Go Back', back, true))
      else if (selected.source !== 'direct') {
        const label = selected.search
          ? 'Back to Search'
          : history.length > 1
            ? 'Back to the previous page'
            : 'Back'
        actions.append(
          button(
            label,
            () => {
              if (selected.search && selected.searchUrl) location.assign(selected.searchUrl)
              else back()
            },
            true
          )
        )
      }
      if (run) {
        const label =
          next === 'recordError'
            ? 'Retry'
            : next === 'end'
              ? 'Replay'
              : next === 'watch'
                ? 'Watch'
                : next === 'otherWarning'
                  ? 'Check again'
                  : 'Play'
        actionButton = button(label, run)
        actions.append(actionButton)
      }
    }
    nodes.push(actions)
    dialog.replaceChildren(...nodes)
    if (!dialog.isConnected) document.body.append(dialog)
    if (!dialog.open) dialog.showModal()
    heading.focus()
    placeExit()
  }
  function closeViewingWarning() {
    if (screen !== 'warning') return
    screen = undefined
    clearTimeout(continueTimer)
    dialog.removeAttribute('data-view-warning')
    dialog.removeAttribute('aria-describedby')
  }
  function showWarning(message: ViewingWarningMessage, onContinue: () => void) {
    screen = 'warning'
    dialog.setAttribute('data-view-warning', '')
    dialog.setAttribute('aria-describedby', 'unscroll-desc unscroll-cost')
    const headline = document.createElement('h2')
    headline.id = 'unscroll-heading'
    headline.textContent = 'Take a moment'
    const explanation = document.createElement('p')
    explanation.id = 'unscroll-desc'
    const hypothetical = projection(message.count)
    const example = `${hypothetical.hypothetical} Shorts a day without a limit, at 30 seconds each`
    const prompt = Math.random() < 0.5 ? `Imagine watching ${example}.` : `What if you watched ${example}?`
    explanation.textContent = `You’ve started ${message.count} Intentional plays today (including replays). ${prompt}`
    const cost = document.createElement('p')
    cost.id = 'unscroll-cost'
    cost.className = 'unscroll-projection'
    cost.textContent = `Hypothetically: ${hypothetical.daily} a day, or ${hypothetical.yearly} a year. This is not your actual usage or a prediction.`
    const err = document.createElement('p')
    err.className = 'unscroll-error'
    err.setAttribute('role', 'status')
    err.hidden = true

    const leave = button('Return to Strict Mode', leaveMode, true)
    const resume = button('Continue watching', async () => {
      if (screen !== 'warning') return
      resume.disabled = true
      err.hidden = true
      const ok = await request({ type: 'continueWarning', token: message.token }).catch(() => false)
      if (screen !== 'warning' || signal.aborted) return
      if (!ok) {
        resume.disabled = false
        err.textContent = 'Could not continue right now. Try again or return to Strict Mode.'
        err.hidden = false
        return
      }
      closeViewingWarning()
      onContinue()
    })
    resume.className = 'unscroll-continue'
    resume.disabled = true
    dialog.replaceChildren(headline, explanation, cost, leave, resume, err)
    exit.remove()
    const host = document.fullscreenElement ?? document.body
    if (!dialog.open && dialog.parentElement !== host) host.append(dialog)
    if (!dialog.open) dialog.showModal()
    leave.focus()
    continueTimer = window.setTimeout(
      () => {
        if (screen === 'warning') resume.disabled = false
      },
      Math.max(0, message.openedAt + 5000 - Date.now())
    )
  }

  dialog.oncancel = (event) => event.preventDefault()
  dialog.onclose = () => {
    if (screen && !signal.aborted && dialog.isConnected) dialog.showModal()
  }
  signal.addEventListener('abort', () => {
    closeViewingWarning()
    exit.remove()
    dialog.remove()
  })
  return {
    show,
    placeExit,
    showWarning,
    closeViewingWarning,
    get screen() {
      return screen
    },
    close() {
      closeViewingWarning()
      screen = undefined
      dialog.close()
      placeExit()
    }
  }
}
