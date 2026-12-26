export function button(label: string, action: () => void): HTMLButtonElement {
  const control = document.createElement('button')
  control.type = 'button'
  control.textContent = label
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
