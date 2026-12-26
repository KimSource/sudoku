import { expect, test, type Locator, type Page } from '@playwright/test'
import { startPointingGame } from './start-game'

function cell(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^Row ${row}, column ${column},`),
  })
}

test('reveals Pointing in order and applies only an explicit, undoable step', async ({
  page,
}) => {
  await startPointingGame(page)
  const board = page.getByRole('grid')
  const panel = page.getByRole('region', { name: 'Hint' })
  const hintButton = page.getByRole('button', { name: 'Hint', exact: true })
  const next = panel.getByRole('button', { name: 'Next hint' })
  const close = panel.getByRole('button', { name: 'Close hint' })
  const apply = panel.getByRole('button', { name: 'Apply', exact: true })
  const memoMode = page.getByRole('button', { name: 'Memo' })
  const memoCell = cell(page, 1, 2)
  const area = board.locator('.hint-area')
  const evidence = board.locator('.hint-evidence')
  const candidates = board.locator('.hint-candidate')
  const removals = board.locator('.hint-remove')
  const placement = board.locator('.hint-place')

  await memoCell.click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await expect(memoCell).toHaveAccessibleName('Row 1, column 2, memos 5')
  await expect(board.locator('.cell-memos span')).toHaveCount(1)

  await page.keyboard.press('h')
  await expect(panel.getByRole('heading', { name: 'Pointing' })).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'Hint' })).toBeFocused()
  expect((await panel.boundingBox())!.x).toBeGreaterThan(
    (await board.boundingBox())!.x + (await board.boundingBox())!.width,
  )
  await expect(page.getByRole('group', { name: 'Digit keypad' })).toBeVisible()
  await expect(area).toHaveCount(0)
  await expect(evidence).toHaveCount(0)
  await expect(panel.getByText(/block 4|row 4 column 2|remove 5/i)).toHaveCount(
    0,
  )
  await expect(apply).toHaveCount(0)

  await next.click()
  await expect(panel.getByText('Look in block 4 and column 2.')).toBeVisible()
  await expect(area).toHaveCount(15)
  await expect(cell(page, 6, 3)).toHaveClass(/hint-area/)
  await expect(cell(page, 9, 2)).toHaveClass(/hint-area/)
  await expect(cell(page, 1, 3)).not.toHaveClass(/hint-area/)
  await expect(candidates).toHaveCount(0)
  await expect(panel.getByText(/row 4 column 2|remove 5/i)).toHaveCount(0)

  await page.keyboard.press('h')
  await expect(
    panel.getByText('Look for 5 in row 4 column 2 and row 5 column 2.'),
  ).toBeVisible()
  await expect(evidence).toHaveCount(2)
  await expect(candidates).toHaveCount(2)
  await expect(cell(page, 4, 2).locator('.hint-candidate')).toHaveText('5')
  await expect(cell(page, 5, 2).locator('.hint-candidate')).toHaveText('5')
  await expect(removals).toHaveCount(0)
  await expect(panel.getByText(/remove 5/i)).toHaveCount(0)

  await close.click()
  await expect(panel).toBeHidden()
  await expect(memoCell).toBeFocused()
  await expect(memoMode).toHaveAttribute('aria-pressed', 'true')
  await expect(board.locator('.cell-memos span')).toHaveCount(1)
  await expect(memoCell).toHaveAccessibleName('Row 1, column 2, memos 5')
  await expect(area).toHaveCount(0)

  await hintButton.click()
  await expect(panel.getByRole('heading', { name: 'Pointing' })).toBeVisible()
  await expect(area).toHaveCount(0)
  for (let reveal = 0; reveal < 3; reveal++) await page.keyboard.press('h')
  await expect(
    panel.getByText(/Every position for 5 in block 4 is in column 2/),
  ).toBeVisible()
  await expect(
    panel.getByText(
      'Remove 5 from row 1 column 2, row 2 column 2, and row 3 column 2.',
    ),
  ).toBeVisible()
  await expect(removals).toHaveCount(3)
  for (const row of [1, 2, 3]) {
    await expect(cell(page, row, 2).locator('.hint-remove')).toHaveText('5')
  }
  await expect(memoCell.locator('.cell-memos span')).toHaveCount(1)
  await expect(memoCell).toHaveAccessibleName(/memos 5.*proposes removing 5/)
  await expect(placement).toHaveCount(0)
  await expect(apply).toHaveCount(0)

  await next.click()
  await expect(apply).toBeVisible()
  await expect(next).toBeFocused()
  await expect(next).toBeDisabled()
  await page.keyboard.press('h')
  await page.keyboard.press('h')
  await page.keyboard.press('Enter')
  await next.dispatchEvent('click')
  await expect(apply).toBeVisible()
  await expect(removals).toHaveCount(3)
  await expect(memoCell).toHaveAccessibleName(/memos 5.*proposes removing 5/)

  await apply.click()
  await expect(panel).toBeHidden()
  await expect(hintButton).toBeFocused()
  await expect(memoCell).toBeEmpty()
  await expect(area).toHaveCount(0)
  await expect(removals).toHaveCount(0)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(memoCell).toHaveAccessibleName('Row 1, column 2, memos 5')
  await hintButton.click()
  await expect(panel.getByRole('heading', { name: 'Pointing' })).toBeVisible()
  for (let reveal = 0; reveal < 3; reveal++) await page.keyboard.press('h')
  await expect(removals).toHaveCount(3)
  await close.click()
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(memoCell).toBeEmpty()

  await hintButton.click()
  await expect(
    panel.getByRole('heading', { name: 'Hidden Single' }),
  ).toBeVisible()
  await expect(panel.getByText(/row 3/)).toHaveCount(0)
  await next.click()
  await expect(panel.getByText('Look in row 3.')).toBeVisible()
  const hiddenSingle = cell(page, 3, 7)
  await next.click()
  await expect(hiddenSingle.locator('.hint-candidate')).toHaveText('5')
  await next.click()
  await expect(panel.getByText('Place 5 in row 3 column 7.')).toBeVisible()
  await expect(placement).toHaveCount(1)
  await expect(hiddenSingle.locator('.hint-place')).toHaveText('5')
  await expect(hiddenSingle).toHaveAccessibleName(/empty.*proposes placing 5/)
  await next.click()
  await apply.click()
  await expect(hiddenSingle).toHaveAccessibleName('Row 3, column 7, entered 5')
  await expect(panel).toBeHidden()
})

test('keeps the hint through memo edits and discards it after a number change', async ({
  page,
}) => {
  await startPointingGame(page)
  const panel = page.getByRole('region', { name: 'Hint' })
  const board = page.getByRole('grid')
  const initial = cell(page, 1, 2)
  const changed = cell(page, 1, 1)
  const memoMode = page.getByRole('button', { name: 'Memo' })
  const close = panel.getByRole('button', { name: 'Close hint' })

  await initial.click()
  await page.keyboard.press('m')
  for (let press = 0; press < 5; press++) await page.keyboard.press('h')
  await expect(panel.getByRole('button', { name: 'Apply' })).toBeVisible()

  await changed.click()
  await page.keyboard.press('2')
  await expect(changed).toHaveAccessibleName('Row 1, column 1, memos 2')
  await expect(board.locator('.hint-remove')).toHaveCount(3)
  await expect(panel.getByRole('button', { name: 'Apply' })).toBeVisible()

  await page.keyboard.press('m')
  await page.keyboard.press('4')
  await expect(panel.getByText(/The board changed/)).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Apply' })).toHaveCount(0)
  await expect(
    board.locator('.hint-area, .hint-evidence, .hint-remove'),
  ).toHaveCount(0)
  await close.click()
  await expect(initial).toBeFocused()
  await expect(initial).toHaveAttribute('aria-selected', 'true')
  await expect(memoMode).toHaveAttribute('aria-pressed', 'true')

  await page.keyboard.press('h')
  await expect(
    panel.getByText(/4 appears more than once in row 1/),
  ).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Next hint' })).toHaveCount(0)
  await expect(panel.getByRole('button', { name: 'Apply' })).toHaveCount(0)
  await close.click()
  await page.keyboard.press('u')
  await expect(changed).toHaveAccessibleName('Row 1, column 1, memos 2')
  await page.keyboard.press('h')
  await expect(panel.getByRole('heading', { name: 'Pointing' })).toBeVisible()
})

test('reports readiness failures and ignores H during composition and outside play', async ({
  page,
}) => {
  await startPointingGame(page)
  const panel = page.getByRole('region', { name: 'Hint' })
  const first = cell(page, 1, 1)
  await first.click()
  await first.dispatchEvent('keydown', { key: 'h', isComposing: true })
  await expect(panel).toBeHidden()

  const keypad = page.getByRole('group', { name: 'Digit keypad' })
  await keypad.evaluate((container) => {
    const input = document.createElement('input')
    container.append(input)
    input.focus()
  })
  await page.keyboard.press('h')
  await expect(keypad.getByRole('textbox')).toHaveValue('h')
  await expect(panel).toBeHidden()
  await keypad.getByRole('textbox').evaluate((input) => input.remove())

  const check = page.getByRole('button', { name: 'Check for updates' })
  await expect(check).toBeVisible()
  await check.focus()
  await page.keyboard.press('h')
  await expect(panel).toBeHidden()

  await first.click()
  await page.keyboard.press('9')
  await page.keyboard.press('h')
  await expect(
    panel.getByText(
      'The current entries leave no solution. Review your entries.',
    ),
  ).toBeVisible()
  await expect(panel.getByText(/row 1 column 1|\b9\b/)).toHaveCount(0)
  await panel.getByRole('button', { name: 'Close hint' }).click()
  await page.keyboard.press('u')

  await cell(page, 1, 2).click()
  await page.keyboard.press('5')
  await page.keyboard.press('h')
  await expect(
    panel.getByText(/no possible position for 5 in column 1/),
  ).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Apply' })).toHaveCount(0)
  await panel.getByRole('button', { name: 'Close hint' }).click()
  await first.click()
  await page.keyboard.press('9')
  await page.keyboard.press('h')
  await expect(
    panel.getByText(/row 3 column 2 has no possible digit/),
  ).toBeVisible()
})

for (const width of [320, 390]) {
  test.describe(`mobile hint at ${width}px`, () => {
    test.use({
      viewport: { width, height: 720 },
      hasTouch: true,
      isMobile: true,
    })

    test('replaces input in place and restores selection, mode, and focus', async ({
      page,
    }) => {
      await startPointingGame(page)
      const board = page.getByRole('grid')
      const selected = cell(page, 1, 2)
      const hintButton = page.getByRole('button', { name: 'Hint', exact: true })
      const mode = page.getByRole('button', { name: 'Memo' })
      const keypad = page.getByRole('group', { name: 'Digit keypad' })
      const panel = page.getByRole('region', { name: 'Hint' })
      // Page coordinates: tap() may scroll its target into view (e.g. with a
      // taller wrapped header), but the layout itself must not move.
      const pageBox = (locator: Locator) =>
        locator.evaluate((element) => {
          const box = element.getBoundingClientRect()
          return {
            x: box.left + window.scrollX,
            y: box.top + window.scrollY,
            width: box.width,
            height: box.height,
          }
        })
      const scrollY = () => page.evaluate(() => window.scrollY)
      await selected.tap()
      await mode.tap()
      const bounds = await pageBox(board)
      const slot = await pageBox(page.locator('.play-controls'))
      await hintButton.tap()
      const openedAt = await scrollY()
      const hintBounds = await pageBox(panel)
      expect(hintBounds.y).toBe(slot.y)
      expect(hintBounds.y).toBeGreaterThan(bounds.y + bounds.height)
      expect(hintBounds.x + hintBounds.width).toBeLessThanOrEqual(width)
      expect(await pageBox(board)).toEqual(bounds)
      await expect(keypad).toHaveCount(0)
      expect(
        await page
          .locator('.keypad button')
          .first()
          .evaluate((button: HTMLButtonElement) => {
            button.focus()
            return document.activeElement === button
          }),
      ).toBe(false)

      const next = panel.getByRole('button', { name: 'Next hint' })
      await next.tap()
      const evidenceCell = cell(page, 4, 2)
      await evidenceCell.tap()
      await page.keyboard.press('m')
      for (let press = 0; press < 3; press++) await page.keyboard.press('h')
      await expect(panel.getByRole('button', { name: 'Apply' })).toBeVisible()
      await expect(evidenceCell.locator('.hint-candidate')).toHaveText('5')
      expect(await pageBox(board)).toEqual(bounds)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)

      await panel.getByRole('button', { name: 'Direct play' }).tap()
      await expect(panel).toBeHidden()
      await expect(keypad).toBeVisible()
      await expect(hintButton).toBeFocused()
      await expect(selected).toHaveAttribute('aria-selected', 'true')
      await expect(mode).toHaveAttribute('aria-pressed', 'true')
      // Direct play returns to the scroll position the hint opened from.
      expect(await scrollY()).toBe(openedAt)
      expect(await pageBox(board)).toEqual(bounds)

      await expect(board.locator('.hint-remove')).toHaveCount(3)
      await selected.tap()
      await page.keyboard.press('5')
      await expect(selected).toHaveAccessibleName(
        /memos 5.*proposes removing 5/,
      )
      await page.keyboard.press('m')
      await page.keyboard.press('4')
      await expect(
        board.locator('.hint-area, .hint-evidence, .hint-remove'),
      ).toHaveCount(0)
    })
  })
}
