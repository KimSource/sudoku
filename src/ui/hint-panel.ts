import {
  requestHint,
  type HintDisclosure,
  type HintSession,
} from '../game/hint'
import type { GameState } from '../game/state'
import { button, setAvailable } from './button'
import { en } from './en'
import { hintDetails, hintMessage } from './hint-text'

export function createHintPanel(
  game: GameState,
  onPreview: () => void,
  onClose: () => void,
) {
  let session: HintSession | undefined
  let disclosure: HintDisclosure | undefined

  const element = document.createElement('section')
  element.id = 'hint-panel'
  element.className = 'hint-panel'
  element.hidden = true
  const title = document.createElement('h2')
  title.id = 'hint-title'
  title.tabIndex = -1
  title.textContent = en.hint.title
  element.setAttribute('aria-labelledby', title.id)
  const header = document.createElement('div')
  header.className = 'hint-header'
  header.append(title, button(en.hint.close, close))

  const content = document.createElement('div')
  content.className = 'hint-content'
  content.setAttribute('aria-live', 'polite')
  content.setAttribute('aria-atomic', 'true')

  const actions = document.createElement('div')
  actions.className = 'hint-actions'
  const next = button(en.hint.next, advance)
  const direct = button(en.hint.directPlay, returnToPlay)
  direct.setAttribute('aria-description', en.hint.directPlayDescription)
  actions.append(next, direct)
  const apply = button(en.hint.apply, applyHint)
  apply.className = 'hint-apply'
  apply.hidden = true
  element.append(header, content, actions, apply)

  function focus(): void {
    title.focus({ preventScroll: true })
  }

  function paragraph(text: string): HTMLParagraphElement {
    const line = document.createElement('p')
    line.textContent = text
    return line
  }

  function clearPreview(): void {
    session?.close()
    session = undefined
    disclosure = undefined
  }

  function showMessage(message: string): void {
    clearPreview()
    next.hidden = true
    direct.hidden = true
    apply.hidden = true
    content.replaceChildren(paragraph(message))
    onPreview()
  }

  function showDisclosure(hint: HintDisclosure): void {
    disclosure = hint
    const technique = document.createElement('h3')
    technique.textContent = en.hint.technique[hint.technique]
    content.replaceChildren(technique, ...hintDetails(hint).map(paragraph))
    next.hidden = false
    direct.hidden = hint.stage === 1
    setAvailable(next, hint.stage < 5)
    apply.hidden = hint.stage !== 5
    if (hint.stage === 5) {
      const notice = paragraph(en.hint.readyToApply)
      notice.className = 'visually-hidden'
      content.append(notice)
    }
    onPreview()
  }

  function open(): void {
    clearPreview()
    element.hidden = false
    const result = requestHint(game)
    if (result.kind === 'hint') {
      session = result.session
      const initial = session.current()
      if (initial) showDisclosure(initial)
      else showMessage(en.hint.stale)
    } else {
      showMessage(hintMessage(result))
    }
    focus()
  }

  function invalidate(): void {
    if (element.hidden) {
      clearPreview()
      return
    }
    if (element.contains(document.activeElement)) focus()
    showMessage(en.hint.stale)
  }

  function advance(): void {
    if (!session) return
    const hint = session.advance()
    if (!hint) invalidate()
    else if (hint.stage !== disclosure?.stage) showDisclosure(hint)
  }

  function applyHint(): void {
    if (disclosure?.stage !== 5 || !session) return
    const result = session.apply()
    if (result === 'applied') close()
    else if (result === 'stale') invalidate()
  }

  function returnToPlay(): void {
    element.hidden = true
    onClose()
  }

  function close(): void {
    clearPreview()
    returnToPlay()
    onPreview()
  }

  return {
    element,
    get disclosure() {
      return disclosure
    },
    open,
    focus,
    advance,
    validate(): void {
      if (session && !session.current()) invalidate()
    },
  }
}
