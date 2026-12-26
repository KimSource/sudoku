import { bindText, type Pick } from '../i18n'
import { button } from './button'

export function createDialog(
  id: string,
  label: Pick,
  content: HTMLElement,
  options: { dismissLabel?: Pick; onDismiss?: () => void } = {},
) {
  const element = document.createElement('dialog')
  element.id = id
  element.className = 'app-dialog'
  let opener: HTMLElement | undefined

  const title = document.createElement('h2')
  title.id = `${id}-title`
  title.tabIndex = -1
  bindText(title, label)
  element.setAttribute('aria-labelledby', title.id)

  const header = document.createElement('header')
  header.className = 'dialog-header'
  header.append(
    title,
    button(options.dismissLabel ?? ((m) => m.close), () => {
      options.onDismiss?.()
      element.close()
    }),
  )
  content.classList.add('dialog-content')
  element.append(header, content)
  element.addEventListener('cancel', () => options.onDismiss?.())

  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || event.isComposing || event.defaultPrevented)
      return
    const controls = Array.from(
      element.querySelectorAll<HTMLElement>(
        'button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
      ),
    ).filter(
      (control) =>
        control.tabIndex >= 0 &&
        control.getClientRects().length > 0 &&
        !control.closest('[inert]'),
    )
    const first = controls[0]
    const last = controls.at(-1)
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === title)) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first?.focus()
    }
  })

  element.addEventListener('close', () => {
    if (element.open) return
    opener?.focus({ preventScroll: true })
    opener = undefined
  })

  return {
    element,
    focusTitle(): void {
      title.focus({ preventScroll: true })
    },
    close(): void {
      element.close()
    },
    open(focus: HTMLElement): void {
      if (element.open) return
      opener = focus
      element.showModal()
      element.scrollTop = 0
      title.focus({ preventScroll: true })
    },
  }
}
