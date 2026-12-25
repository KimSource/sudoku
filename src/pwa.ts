function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`Missing element: ${id}`)
  return element as T
}

export async function setupPwa(): Promise<void> {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return

  const status = requireElement('pwa-status')
  const check = requireElement<HTMLButtonElement>('check-update')
  const prompt = requireElement('update-prompt')
  const apply = requireElement<HTMLButtonElement>('apply-update')
  const postpone = requireElement<HTMLButtonElement>('postpone-update')
  const workers = navigator.serviceWorker
  let registration: ServiceWorkerRegistration
  let applying = false
  let changedInAnotherTab = false

  function showUpdate(): void {
    prompt.hidden = false
    status.textContent = 'Update ready.'
  }

  const initiallyControlled = Boolean(workers.controller)
  workers.addEventListener('controllerchange', () => {
    if (applying) {
      window.location.reload()
    } else if (initiallyControlled) {
      changedInAnotherTab = true
      showUpdate()
    }
  })

  try {
    registration = await workers.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
      updateViaCache: 'none',
    })
  } catch {
    status.textContent = 'Offline setup unavailable. Try again online.'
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
    if (prompt.hidden) status.textContent = 'Ready for offline use.'
  })

  check.hidden = false
  check.addEventListener('click', async () => {
    if (registration.waiting || changedInAnotherTab) {
      showUpdate()
      return
    }
    check.disabled = true
    status.textContent = 'Checking for updates…'
    try {
      await registration.update()
      if (registration.waiting || changedInAnotherTab) showUpdate()
      else if (!registration.installing) status.textContent = 'No update found.'
    } catch {
      status.textContent = 'Could not check for updates. Try again online.'
    } finally {
      check.disabled = false
    }
  })

  postpone.addEventListener('click', () => {
    prompt.hidden = true
    status.textContent =
      'Update postponed. Check for updates to apply it later.'
  })

  apply.addEventListener('click', () => {
    if (applying) return
    // Before gameplay is added, connect this boundary to successful progress
    // persistence. Do not activate or reload if saving fails.
    const waiting = registration.waiting
    if (!waiting) {
      if (changedInAnotherTab) window.location.reload()
      return
    }
    applying = true
    apply.disabled = true
    postpone.disabled = true
    status.textContent = 'Applying update…'
    waiting.postMessage({ type: 'SKIP_WAITING' })
  })
}
