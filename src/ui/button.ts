import { bindText, type Pick } from '../i18n'

/** A string label is fixed (e.g. a digit); a picker follows the locale. */
export function button(
  label: string | Pick,
  action: () => void,
): HTMLButtonElement {
  const control = document.createElement('button')
  control.type = 'button'
  if (typeof label === 'string') control.textContent = label
  else bindText(control, label)
  control.addEventListener('click', () => {
    if (control.getAttribute('aria-disabled') !== 'true') action()
  })
  return control
}

export function setAvailable(
  control: HTMLButtonElement,
  available: boolean,
): void {
  // Keep focus when an action exhausts history or the next hint reveal.
  control.setAttribute('aria-disabled', String(!available))
}
