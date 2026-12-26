import { en } from './ui/en'

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`Missing element: ${id}`)
  return element as T
}

/**
 * Updates are opt-in. Before activating a waiting worker or reloading, the
 * current game and settings must be saved on the device; if saving fails,
 * nothing is activated or reloaded and the user can try again.
 */
export async function setupPwa(
  saveBeforeUpdate: () => Promise<boolean>,
): Promise<void> {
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
    prompt.hidden = false
    apply.disabled = applying
    status.textContent = en.update.ready
  }

  function saveFailed(): void {
    applying = false
    prompt.hidden = false
    apply.disabled = postpone.disabled = false
    status.textContent = en.update.saveFailed
  }

  /** Save the latest state again right before reloading (edits may race). */
  async function saveAndReload(): Promise<void> {
    if (await saveBeforeUpdate()) window.location.reload()
    else {
      reloadPending = true
      saveFailed()
    }
  }

  let controlled = Boolean(workers.controller)
  workers.addEventListener('controllerchange', () => {
    const wasControlled = controlled
    controlled = Boolean(workers.controller)
    if (!controlled || (!applying && !wasControlled)) return

    // Only the tab that asked for the update reloads; others just offer it.
    if (applying) {
      void saveAndReload()
      return
    }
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

  apply.addEventListener('click', async () => {
    if (applying) return
    applying = true
    apply.disabled = postpone.disabled = true
    status.textContent = en.update.saving
    if (!(await saveBeforeUpdate())) {
      saveFailed()
      return
    }
    const waiting = registration.waiting
    if (waiting) {
      status.textContent = en.update.applying
      waiting.postMessage({ type: 'SKIP_WAITING' })
    } else if (reloadPending) {
      await saveAndReload()
    } else {
      applying = false
      apply.disabled = postpone.disabled = false
    }
  })
}
