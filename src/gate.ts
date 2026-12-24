const gateLabels = {
  exhausted: 'That’s enough for today.',
  end: 'End of Short',
  paused: 'Playback paused',
  recordError: 'Unable to record playback. Protection may be incomplete.',
  mode: 'Intentional Mode required',
  otherWarning: 'Respond to the viewing warning in the other tab before continuing',
  tooLong: 'This Short is too long for today’s limit.',
  restoreError: 'Unable to restore this Short',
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
  function button(text: string, action: () => void) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = text
    b.onclick = (event) => {
      if (event.isTrusted) action()
    }
    return b
  }

  const exit = button('Return to Strict Mode', leaveMode)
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
      if (actionButton && run)
        actionButton.onclick = (event) => {
          if (event.isTrusted) run()
        }
      return
    }
    closeViewingWarning()
    screen = next
    actionButton = undefined
    const heading = document.createElement('h2')
    heading.id = 'unscroll-heading'
    heading.tabIndex = -1
    heading.textContent = gateLabels[next]
    dialog.replaceChildren(heading)
    if (next === 'exhausted') {
      const reminder = document.createElement('p')
      reminder.textContent = stopReminder
      dialog.append(
        reminder,
        button('Back to YouTube', () => location.assign(youtubeHome()))
      )
    } else {
      if (next !== 'end') dialog.append(button('Go Back', back))
      else if (selected.source !== 'direct') {
        const label = selected.search
          ? 'Back to Search'
          : history.length > 1
            ? 'Back to the previous page'
            : 'Back'
        dialog.append(
          button(label, () => {
            if (selected.search && selected.searchUrl) location.assign(selected.searchUrl)
            else back()
          })
        )
      }
      if (run) {
        actionButton = button(
          next === 'recordError' ? 'Retry' : next === 'end' ? 'Replay' : next === 'watch' ? 'Watch' : 'Play',
          run
        )
        dialog.append(actionButton)
      }
    }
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
  }
  function showWarning(message: ViewingWarningMessage, onContinue: () => void) {
    screen = 'warning'
    dialog.setAttribute('data-view-warning', '')
    const headline = document.createElement('h2')
    headline.id = 'unscroll-heading'
    headline.textContent = 'Take a moment'
    const explanation = document.createElement('p')
    const hypothetical = projection(message.count)
    const example = `${hypothetical.hypothetical} Shorts a day without a limit, at 30 seconds each`
    const prompt = Math.random() < 0.5 ? `Imagine watching ${example}.` : `What if you watched ${example}?`
    explanation.textContent = `You have chosen ${message.count} Intentional views today. ${prompt}`
    const cost = document.createElement('p')
    cost.className = 'unscroll-projection'
    cost.textContent = `Hypothetically: ${hypothetical.daily} a day, or ${hypothetical.yearly} a year. This is not your actual usage or a prediction.`

    const leave = button('Return to Strict Mode', leaveMode)
    const resume = button('Continue watching', async () => {
      if (screen !== 'warning') return
      resume.disabled = true
      const ok = await request({ type: 'continueWarning', token: message.token }).catch(() => false)
      if (screen !== 'warning' || signal.aborted) return
      if (!ok) {
        resume.disabled = false
        return
      }
      closeViewingWarning()
      onContinue()
    })
    resume.className = 'unscroll-continue'
    resume.disabled = true
    dialog.replaceChildren(headline, explanation, cost, leave, resume)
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
      screen = undefined
      dialog.close()
      placeExit()
    }
  }
}
