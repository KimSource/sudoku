import { en } from './ui/en'

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`Missing element: ${id}`)
  return element as T
}

export async function setupPwa(
  hasUnsavedProgress: () => boolean,
): Promise<(() => void) | undefined> {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return

  const status = requireElement('pwa-status')
  const check = requireElement<HTMLButtonElement>('check-update')
  const prompt = requireElement('update-prompt')
  const apply = requireElement<HTMLButtonElement>('apply-update')
  const postpone = requireElement<HTMLButtonElement>('postpone-update')
  const message = prompt.querySelector('p')
  if (!message) throw new Error('Missing update prompt text')
  check.textContent = en.update.check
  prompt.setAttribute('aria-label', en.update.prompt)
  message.textContent = en.update.available
  apply.textContent = en.update.apply
  postpone.textContent = en.update.later

  const workers = navigator.serviceWorker
  let registration: ServiceWorkerRegistration
  let applying = false
  let reloadPending = false

  function showUpdate(): void {
    const deferred = hasUnsavedProgress()
    prompt.hidden = false
    apply.disabled = deferred || applying
    status.textContent = deferred ? en.update.deferred : en.update.ready
  }

  let controlled = Boolean(workers.controller)
  workers.addEventListener('controllerchange', () => {
    const wasControlled = controlled
    controlled = Boolean(workers.controller)
    if (!controlled || (!applying && !wasControlled)) return

    if (applying && !hasUnsavedProgress()) {
      window.location.reload()
      return
    }
    applying = false
    postpone.disabled = false
    reloadPending = true
    showUpdate()
  })

  try {
    registration = await workers.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
      updateViaCache: 'none',
    })
  } catch {
    status.textContent = en.update.offlineUnavailable
    return
  }

  function observeInstalling(): void {
    const installing = registration.installing
    if (!installing) return
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && workers.controller) showUpdate()
    })
  }

  registration.addEventListener('updatefound', observeInstalling)
  observeInstalling()
  if (registration.waiting) showUpdate()

  void workers.ready.then(() => {
    if (prompt.hidden) status.textContent = en.update.offlineReady
  })

  check.hidden = false
  check.addEventListener('click', async () => {
    if (registration.waiting || reloadPending) {
      showUpdate()
      return
    }
    check.disabled = true
    status.textContent = en.update.checking
    try {
      await registration.update()
      if (registration.waiting || reloadPending) showUpdate()
      else if (!registration.installing) status.textContent = en.update.noUpdate
    } catch {
      status.textContent = en.update.checkFailed
    } finally {
      check.disabled = false
    }
  })

  postpone.addEventListener('click', () => {
    prompt.hidden = true
    status.textContent = en.update.postponed
  })

  apply.addEventListener('click', () => {
    if (applying) return
    // This game lives in memory. Keep the board and both history stacks intact.
    if (hasUnsavedProgress()) {
      showUpdate()
      return
    }
    const waiting = registration.waiting
    if (!waiting) {
      if (reloadPending) window.location.reload()
      return
    }
    applying = true
    apply.disabled = true
    postpone.disabled = true
    status.textContent = en.update.applying
    waiting.postMessage({ type: 'SKIP_WAITING' })
  })

  return () => {
    if (!prompt.hidden && !applying) showUpdate()
  }
}
