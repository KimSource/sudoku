import { expect, test, type Page } from '@playwright/test'
import { exampleGivens } from '../../src/game/examples'
import { chooseExample, newGameDialog, startPointingGame } from './start-game'

const pointing = exampleGivens({ difficulty: 'normal', index: 0 })
const formatted = pointing
  .join('')
  .replace(/0/g, '.')
  .match(/.{9}/g)!
  .map((row) => [...row].join(' '))
  .join('\n')
const classic =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const unclassified =
  '000000010002005308000342500000060000420800001010920000001007200007400600340200170'

function cell(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^Row ${row}, column ${column},`),
  })
}

async function pasteEditor(page: Page) {
  const dialog = newGameDialog(page)
  await dialog
    .getByRole('button', { name: 'Paste puzzle', exact: true })
    .click()
  return dialog.getByRole('textbox', { name: 'Puzzle text' })
}

test('enters a puzzle with the grid, corrects duplicate givens, and starts with immutable givens', async ({
  page,
}) => {
  await page.goto('/sudoku/')
  const dialog = newGameDialog(page)
  await dialog
    .getByRole('button', { name: 'Enter puzzle', exact: true })
    .click()
  const grid = dialog.getByRole('grid', { name: 'Puzzle entry board' })
  const keypad = dialog.getByRole('group', { name: 'Digit keypad' })
  await expect(grid.getByRole('gridcell')).toHaveCount(81)
  await expect(dialog.getByRole('textbox')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /Memo|Hint/ })).toHaveCount(0)
  await expect(
    keypad.getByRole('button', { name: '4', exact: true }),
  ).toBeDisabled()
  await cell(page, 1, 1).click()
  await page.keyboard.press('Shift+Numpad7')
  await expect(cell(page, 1, 1)).toHaveText('7')
  await page.keyboard.press('Delete')
  await expect(cell(page, 1, 1)).toBeEmpty()
  await page.keyboard.press('s')
  await expect(cell(page, 2, 1)).toBeFocused()
  await page.keyboard.press('w')
  await expect(cell(page, 1, 1)).toBeFocused()

  for (let row = 1; row <= 9; row++) {
    await cell(page, row, 1).click()
    for (let column = 1; column <= 9; column++) {
      const digit = pointing[(row - 1) * 9 + column - 1]
      if (digit !== 0) await page.keyboard.press(String(digit))
      if (column < 9) await page.keyboard.press(column % 2 ? 'ArrowRight' : 'd')
    }
  }

  const first = cell(page, 1, 1)
  await first.click()
  await keypad.getByRole('button', { name: '4', exact: true }).click()
  await expect(first).toHaveText('4')
  await expect(first).toHaveAttribute('aria-selected', 'true')
  await dialog.getByRole('button', { name: 'Validate puzzle' }).click()
  await expect(dialog.getByRole('alert')).toContainText('duplicate digits')
  await expect(grid.locator('.number-conflict')).toHaveCount(3)
  for (const conflict of [first, cell(page, 1, 3), cell(page, 5, 1)]) {
    await expect(conflict).toHaveClass(/number-conflict/)
  }
  await first.click()
  await page.keyboard.press('Backspace')
  await expect(first).toBeEmpty()
  await dialog.getByRole('button', { name: 'Validate puzzle' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('#game-difficulty')).toHaveText('Normal')
  const given = cell(page, 1, 3)
  await expect(given).toHaveAccessibleName('Row 1, column 3, given 4')
  await given.click()
  await page.keyboard.press('Delete')
  await expect(given).toHaveText('4')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('keeps paste drafts on syntax and validation errors, then starts a unique unclassified puzzle', async ({
  page,
}) => {
  await page.goto('/sudoku/')
  const dialog = newGameDialog(page)
  const input = await pasteEditor(page)
  const validate = dialog.getByRole('button', { name: 'Validate puzzle' })
  const cases = [
    { input: '?' + '0'.repeat(80), error: 'Use only digits' },
    { input: '0'.repeat(80), error: 'Found 80' },
    { input: '0'.repeat(82), error: 'Found 82' },
    { input: '1'.repeat(81), error: 'duplicate digits' },
    {
      input: classic.slice(0, 2) + '2' + classic.slice(3),
      error: 'no solution',
    },
    { input: '0'.repeat(81), error: 'more than one solution' },
  ]
  for (const attempt of cases) {
    await input.fill(attempt.input)
    await validate.click()
    await expect(dialog.getByRole('alert')).toContainText(attempt.error)
    await expect(input).toHaveValue(attempt.input)
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('grid')).toHaveCount(0)
  }
  await input.fill(unclassified)
  await validate.click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('#game-difficulty')).toHaveText('Unclassified')
  await expect(cell(page, 1, 8)).toHaveAccessibleName(
    'Row 1, column 8, given 1',
  )
})

test('keeps the active game on Back and Cancel and swaps only on confirmation', async ({
  page,
}) => {
  await startPointingGame(page)
  const dialog = newGameDialog(page)
  const launch = page.getByRole('button', { name: 'New Game', exact: true })
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('combobox', { name: 'Theme' }).selectOption('dark')
  await settings.getByRole('button', { name: 'Close', exact: true }).click()

  const noted = cell(page, 1, 2)
  await noted.click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await cell(page, 1, 1).click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await page.keyboard.press('u')
  await noted.click()
  for (let press = 0; press < 3; press++) await page.keyboard.press('h')
  const hint = page.getByRole('region', { name: 'Hint' })
  await expect(hint.getByRole('heading', { name: 'Pointing' })).toBeVisible()
  await expect(page.locator('.hint-candidate')).toHaveCount(2)

  await launch.click()
  let input = await pasteEditor(page)
  await input.fill(unclassified)
  await dialog.getByRole('button', { name: 'Validate puzzle' }).click()
  await expect(
    dialog.getByRole('button', { name: 'Replace game' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(input).toHaveValue(unclassified)
  await dialog.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(
    dialog.getByRole('button', { name: 'Start puzzle' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(hint.getByRole('heading', { name: 'Pointing' })).toBeVisible()
  await expect(page.locator('.hint-candidate')).toHaveCount(2)
  await expect(noted).toHaveAccessibleName(/memos 5/)
  await expect(noted).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled()

  await launch.click()
  input = await pasteEditor(page)
  await input.fill(unclassified)
  await dialog.getByRole('button', { name: 'Validate puzzle' }).click()
  await dialog.getByRole('button', { name: 'Replace game' }).click()
  await expect(dialog).toBeHidden()
  await expect(hint).toBeHidden()
  await expect(page.locator('#game-difficulty')).toHaveText('Unclassified')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(noted).toBeEmpty()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeDisabled()
})

test('terminates a pending browser worker and ignores its late response', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        this.addEventListener('message', (event) => {
          event.stopImmediatePropagation()
          document.documentElement.dataset.validation = 'held'
          document.addEventListener(
            'release-validation-result',
            () => this.onmessage?.(event),
            { once: true },
          )
        })
      }

      terminate(): void {
        document.documentElement.dataset.validation = 'terminated'
        super.terminate()
      }
    }
  })
  await page.goto('/sudoku/')
  const dialog = newGameDialog(page)
  const input = await pasteEditor(page)
  await input.fill(formatted)
  const validate = dialog.getByRole('button', { name: 'Validate puzzle' })
  await validate.click()
  await expect(dialog.getByRole('status')).toHaveText('Checking puzzle')
  await expect(validate).toBeDisabled()
  await expect(page.locator('html')).toHaveAttribute('data-validation', 'held')
  await dialog.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(input).toHaveValue(formatted)
  await expect(validate).toBeEnabled()
  await expect(page.locator('html')).toHaveAttribute(
    'data-validation',
    'terminated',
  )
  await dialog.getByRole('button', { name: 'Back', exact: true }).click()
  await chooseExample(page, 'easy')
  await expect(dialog).toBeHidden()
  await page.evaluate(() =>
    document.dispatchEvent(new Event('release-validation-result')),
  )
  await expect(page.locator('#game-difficulty')).toHaveText('Easy')
  await expect(cell(page, 1, 3)).toHaveAccessibleName(
    'Row 1, column 3, given 3',
  )
})

test('validates a whitespace-formatted custom puzzle after reopening offline', async ({
  context,
  page,
}) => {
  await page.goto('/sudoku/')
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)
  await context.setOffline(true)
  const reopened = await context.newPage()
  await reopened.goto('/sudoku/')
  const input = await pasteEditor(reopened)
  await input.fill(formatted)
  const dialog = newGameDialog(reopened)
  await dialog.getByRole('button', { name: 'Validate puzzle' }).click()
  await expect(dialog).toBeHidden()
  await expect(reopened.locator('#game-difficulty')).toHaveText('Normal')
  await expect(cell(reopened, 1, 3)).toHaveAccessibleName(
    'Row 1, column 3, given 4',
  )
})

for (const width of [320, 390]) {
  test.describe(`custom puzzle at ${width}px`, () => {
    test.use({
      viewport: { width, height: 720 },
      hasTouch: true,
      isMobile: true,
    })

    test('fits the numeric editor and uses a text control only for paste', async ({
      page,
    }) => {
      await page.goto('/sudoku/')
      const dialog = newGameDialog(page)
      await dialog.getByRole('button', { name: 'Cancel' }).tap()
      await page.getByRole('button', { name: 'More', exact: true }).tap()
      await page.getByRole('button', { name: 'Settings', exact: true }).tap()
      const settings = page.getByRole('dialog', { name: 'Settings' })
      await settings
        .getByRole('combobox', { name: 'Coordinate notation' })
        .selectOption('excel')
      await settings
        .getByRole('checkbox', { name: 'Show board coordinates' })
        .check()
      await settings
        .getByRole('combobox', { name: 'Theme' })
        .selectOption('dark')
      await settings.getByRole('button', { name: 'Close' }).tap()
      await page.getByRole('button', { name: 'New Game', exact: true }).tap()
      await dialog
        .getByRole('button', { name: 'Enter puzzle', exact: true })
        .tap()
      const grid = dialog.getByRole('grid', { name: 'Puzzle entry board' })
      const keypad = dialog.getByRole('group', { name: 'Digit keypad' })
      const bounds = (await grid.boundingBox())!
      expect(bounds.width).toBeCloseTo(bounds.height, 0)
      expect(bounds.x + bounds.width).toBeLessThan(width)
      expect((await keypad.boundingBox())!.y).toBeGreaterThan(
        bounds.y + bounds.height,
      )
      expect(await dialog.evaluate((el) => el.scrollWidth)).toBe(
        await dialog.evaluate((el) => el.clientWidth),
      )
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
      await expect(dialog.locator('.board-column-axis span').nth(1)).toHaveText(
        'B',
      )
      await expect(dialog.locator('.board-axis:visible')).toHaveCount(2)
      await expect(dialog.getByRole('textbox')).toHaveCount(0)
      await expect(
        grid.locator('input, textarea, [contenteditable]'),
      ).toHaveCount(0)
      const selected = grid.getByRole('gridcell', { name: /^B4,/ })
      await selected.tap()
      await keypad.getByRole('button', { name: '5', exact: true }).tap()
      await expect(selected).toHaveAccessibleName('B4, entered 5')
      await dialog.getByRole('button', { name: 'Erase', exact: true }).tap()
      await expect(selected).toHaveAccessibleName('B4, empty')
      await dialog.getByRole('button', { name: 'Back', exact: true }).tap()
      await dialog
        .getByRole('button', { name: 'Paste puzzle', exact: true })
        .tap()
      const input = dialog.getByRole('textbox', { name: 'Puzzle text' })
      await expect(input).toBeVisible()
      await expect(input).not.toBeFocused()
      await input.tap()
      await expect(input).toBeFocused()
    })
  })
}
