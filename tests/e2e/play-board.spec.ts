import { expect, test, type Page } from '@playwright/test'
import { startPointingGame } from './start-game'

function cell(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^Row ${row}, column ${column},`),
  })
}

test('protects givens and keeps number, memo, and erase actions in history', async ({
  page,
}) => {
  await startPointingGame(page)
  const board = page.getByRole('grid', { name: 'Sudoku board' })
  const one = page.getByRole('button', { name: '1', exact: true })
  const four = page.getByRole('button', { name: '4', exact: true })
  const undo = page.getByRole('button', { name: 'Undo' })
  const redo = page.getByRole('button', { name: 'Redo' })
  const erase = page.getByRole('button', { name: 'Erase' })
  await expect(board.getByRole('row')).toHaveCount(9)
  await expect(board.getByRole('gridcell')).toHaveCount(81)
  await expect(board.getByRole('gridcell', { selected: true })).toHaveCount(0)
  await expect(one).toBeDisabled()

  const given = cell(page, 1, 3)
  await given.click()
  await expect(given).toBeFocused()
  await expect(given).toHaveAttribute('aria-readonly', 'true')
  await expect(one).toBeDisabled()
  await page.keyboard.press('1')
  await page.keyboard.press('m')
  await page.keyboard.press('1')
  await page.keyboard.press('Delete')
  await expect(given).toHaveAccessibleName('Row 1, column 3, given 4')
  await expect(undo).toBeDisabled()

  const blank = cell(page, 1, 1)
  await blank.click()
  await expect(blank).toBeEmpty()
  await one.click()
  await four.click()
  await expect(blank).toHaveAccessibleName('Row 1, column 1, memos 1, 4')
  await page.getByRole('button', { name: 'Number' }).click()
  await one.click()
  await expect(blank).toHaveAccessibleName('Row 1, column 1, entered 1')
  await expect(blank).toHaveAttribute('aria-selected', 'true')

  await undo.click()
  await expect(blank).toHaveAccessibleName('Row 1, column 1, memos 1, 4')
  await undo.click()
  await expect(blank).toHaveAccessibleName('Row 1, column 1, memos 1')
  await redo.click()
  await expect(blank).toHaveAccessibleName('Row 1, column 1, memos 1, 4')
  await redo.click()
  await expect(blank).toHaveAccessibleName('Row 1, column 1, entered 1')
  await erase.click()
  await expect(blank).toHaveAccessibleName('Row 1, column 1, empty')
  await undo.click()
  await expect(blank).toHaveAccessibleName('Row 1, column 1, entered 1')
})

test('supports roving focus and shortcuts only in the game', async ({
  page,
}) => {
  await startPointingGame(page)
  const board = page.getByRole('grid')
  const keypad = page.getByRole('group', { name: 'Digit keypad' })
  const boardBounds = (await board.boundingBox())!
  const keypadBounds = (await keypad.boundingBox())!
  expect(keypadBounds.x).toBeGreaterThan(boardBounds.x + boardBounds.width)

  const first = cell(page, 1, 1)
  const selected = cell(page, 2, 2)
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('button', { name: 'More', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(first).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(first).toBeFocused()
  await page.keyboard.press('d')
  await page.keyboard.press('ArrowDown')
  await expect(selected).toBeFocused()
  await expect(board.locator('[tabindex="0"]')).toHaveCount(1)
  // Playwright's unshifted numpad key sends Home, as with Num Lock off.
  await page.keyboard.press('Shift+Numpad7')
  await expect(selected).toHaveAccessibleName('Row 2, column 2, entered 7')
  await expect(selected).toBeFocused()

  await page.keyboard.press('Control+z')
  await expect(selected).toBeEmpty()
  await page.keyboard.press('Meta+Shift+z')
  await expect(selected).toHaveText('7')
  await page.keyboard.press('Backspace')
  await expect(selected).toBeEmpty()
  await page.keyboard.press('u')
  await expect(selected).toHaveText('7')
  await page.keyboard.press('y')
  await expect(selected).toBeEmpty()
  await page.keyboard.press('Meta+z')
  await expect(selected).toHaveText('7')
  await page.keyboard.press('Control+y')
  await expect(selected).toBeEmpty()
  await page.keyboard.press('m')
  await page.keyboard.press('9')
  await expect(selected).toHaveAccessibleName('Row 2, column 2, memos 9')
  await expect(page.getByRole('button', { name: 'Memo' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  const composingHandled = await selected.evaluate((cell) => {
    const event = new KeyboardEvent('keydown', {
      key: 'Delete',
      isComposing: true,
      cancelable: true,
      bubbles: true,
    })
    cell.dispatchEvent(event)
    return event.defaultPrevented
  })
  expect(composingHandled).toBe(false)

  await keypad.evaluate((container) => {
    const input = document.createElement('input')
    container.append(input)
    input.focus()
  })
  await page.keyboard.press('1')
  await expect(keypad.getByRole('textbox')).toHaveValue('1')
  const check = page.getByRole('button', { name: 'Check for updates' })
  await expect(check).toBeVisible()
  await check.focus()
  await page.keyboard.press('8')
  await expect(selected).toHaveAccessibleName('Row 2, column 2, memos 9')
})

for (const width of [320, 390]) {
  test.describe(`mobile play at ${width}px`, () => {
    test.use({
      viewport: { width, height: 720 },
      hasTouch: true,
      isMobile: true,
    })

    test('keeps the board square and controls reachable during touch entry', async ({
      page,
    }) => {
      await startPointingGame(page)
      const board = page.getByRole('grid')
      const blank = cell(page, 1, 1)
      const keypad = page.getByRole('group', { name: 'Digit keypad' })
      const digit = keypad.getByRole('button', { name: '9' })
      const before = (await board.boundingBox())!
      const keypadBounds = (await keypad.boundingBox())!
      const keyBounds = (await digit.boundingBox())!
      expect(before.width).toBeCloseTo(before.height, 0)
      expect(before.x).toBeGreaterThanOrEqual(0)
      expect(before.x + before.width).toBeLessThanOrEqual(width)
      expect(keypadBounds.y).toBeGreaterThan(before.y + before.height)
      expect(keypadBounds.x + keypadBounds.width).toBeLessThanOrEqual(width)
      expect(keyBounds.width).toBeGreaterThanOrEqual(24)
      expect(keyBounds.height).toBeGreaterThanOrEqual(44)
      await expect(
        board.locator('input, textarea, [contenteditable]'),
      ).toHaveCount(0)

      await blank.tap()
      await digit.tap()
      await expect(blank).toHaveAccessibleName('Row 1, column 1, entered 9')
      await page.getByRole('button', { name: 'Erase' }).tap()
      await page.getByRole('button', { name: 'Memo' }).tap()
      await digit.tap()
      await expect(blank).toHaveAccessibleName('Row 1, column 1, memos 9')
      await page.getByRole('button', { name: 'Undo' }).tap()
      await expect(blank).toBeEmpty()
      await page.getByRole('button', { name: 'Redo' }).tap()
      await expect(blank).toHaveAccessibleName('Row 1, column 1, memos 9')
      await expect(blank).toHaveAttribute('aria-selected', 'true')
      expect(await board.boundingBox()).toEqual(before)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)
    })
  })
}
