import { expect, test, type Page } from '@playwright/test'
import { exampleGivens } from '../../src/game/examples'
import { chooseExample, newGameDialog, startPointingGame } from './start-game'

function cell(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^Row ${row}, column ${column},`),
  })
}

test('starts with no board, then opens the selected Easy example', async ({
  page,
}) => {
  await page.goto('/sudoku/')
  const dialog = newGameDialog(page)
  await expect(dialog.getByRole('heading', { name: 'New Game' })).toBeFocused()
  await expect(
    dialog.getByRole('combobox', { name: 'Difficulty' }),
  ).toHaveValue('easy')
  await expect(page.locator('.board')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  const newGame = page.getByRole('button', { name: 'New Game', exact: true })
  await expect(newGame).toBeFocused()
  await expect(
    page.getByText('Choose New Game to start a Sudoku puzzle.'),
  ).toBeVisible()
  await expect(page.getByRole('group', { name: 'Digit keypad' })).toHaveCount(0)
  await expect(newGame).toHaveCount(1)

  await newGame.click()
  await chooseExample(page, 'easy', 1)
  await expect(dialog).toBeHidden()
  await expect(
    page.locator('.app-header').getByText('Easy', { exact: true }),
  ).toBeVisible()
  await expect(cell(page, 1, 1)).toHaveAccessibleName(
    'Row 1, column 1, given 6',
  )
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('shows a cancellable preparation before validation without mounting a ghost board', async ({
  page,
}) => {
  await page.goto('/sudoku/')
  const dialog = newGameDialog(page)
  await dialog
    .getByRole('combobox', { name: 'Difficulty' })
    .selectOption('normal')
  const now = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: now })
  await page.clock.pauseAt(new Date(now.getTime() + 5_000))
  const start = dialog.getByRole('button', { name: 'Start puzzle' })
  // Start the real click handler while holding the animation frames that grant the loading paint.
  await start.evaluate((button: HTMLButtonElement) => button.click())
  await expect(dialog.getByRole('status')).toHaveText('Preparing puzzle')
  await expect(dialog.locator('.new-game-spinner')).toBeVisible()
  await expect(start).toBeDisabled()
  await expect(page.locator('.board')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.clock.runFor(100)
  await page.clock.resume()
  await expect(page.locator('.board')).toHaveCount(0)

  await page.getByRole('button', { name: 'New Game', exact: true }).click()
  await chooseExample(page, 'normal')
  await expect(dialog).toBeHidden()
  await expect(cell(page, 1, 3)).toHaveAccessibleName(
    'Row 1, column 3, given 4',
  )
})

test('cancels a validated replacement without losing progress and keeps settings on confirmation', async ({
  page,
}) => {
  await startPointingGame(page)
  const newGame = page.getByRole('button', { name: 'New Game', exact: true })
  const dialog = newGameDialog(page)
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('combobox', { name: 'Theme' }).selectOption('dark')
  await settings
    .getByRole('checkbox', { name: 'Show board coordinates' })
    .check()
  await settings.getByRole('button', { name: 'Close', exact: true }).click()

  const noted = cell(page, 1, 2)
  await noted.click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  const first = cell(page, 1, 1)
  await first.click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await page.keyboard.press('u')
  await noted.click()
  await page.keyboard.press('m')
  for (let press = 0; press < 3; press++) await page.keyboard.press('h')
  const hint = page.getByRole('region', { name: 'Hint' })
  await expect(
    hint.getByText('Look for 5 in row 4 column 2 and row 5 column 2.'),
  ).toBeVisible()
  const oldBoard = await page.locator('.board').elementHandle()

  await newGame.click()
  await chooseExample(page, 'hard', 1)
  await expect(
    dialog.getByText(
      'Replace the current puzzle and its undo and redo history?',
    ),
  ).toBeVisible()
  expect(await oldBoard?.evaluate((grid) => grid.isConnected)).toBe(true)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(hint.getByRole('heading', { name: 'Pointing' })).toBeVisible()
  await expect(page.locator('.hint-candidate')).toHaveCount(2)
  await expect(noted).toHaveAccessibleName('Row 1, column 2, memos 5')
  await expect(noted).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('button', { name: 'Memo' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await newGame.click()
  await chooseExample(page, 'hard', 1)
  await dialog.getByRole('button', { name: 'Replace game' }).click()
  await expect(dialog).toBeHidden()
  await expect(
    page.locator('.app-header').getByText('Hard', { exact: true }),
  ).toBeVisible()
  await expect(cell(page, 2, 3)).toHaveAccessibleName(
    'Row 2, column 3, given 2',
  )
  await expect(noted).toBeEmpty()
  await expect(page.getByRole('gridcell', { selected: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Number' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeDisabled()
  await expect(hint).toBeHidden()
  await expect(page.locator('.hint-candidate')).toHaveCount(0)
  await expect(page.locator('.board-axis:visible')).toHaveCount(2)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(await oldBoard?.evaluate((grid) => grid.isConnected)).toBe(false)

  await noted.click()
  await page.keyboard.press('m')
  await page.keyboard.press('3')
  await expect(noted).toHaveAccessibleName('Row 1, column 2, memos 3')
  await page.keyboard.press('u')
  await expect(noted).toBeEmpty()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('shows completion on the solved board with the existing New Game action', async ({
  page,
}) => {
  await startPointingGame(page)
  const givens = exampleGivens({ difficulty: 'normal', index: 0 })
  const solution =
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
  for (const [id, value] of givens.entries()) {
    if (value !== 0) continue
    await cell(page, Math.floor(id / 9) + 1, (id % 9) + 1).click()
    await page.keyboard.press(solution[id])
  }

  const completed = page.getByText('Puzzle complete!', { exact: true })
  await expect(completed).toBeVisible()
  await expect(page.getByRole('gridcell')).toHaveCount(81)
  await expect(
    page.getByRole('button', { name: 'New Game', exact: true }),
  ).toHaveCount(1)
  await expect(
    page.locator('.app-header').getByRole('button', { name: 'New Game' }),
  ).toBeVisible()
  await page.keyboard.press('u')
  await expect(completed).toBeHidden()
  await page.keyboard.press('y')
  await expect(completed).toBeVisible()
})

for (const width of [320, 390]) {
  test.describe(`New Game at ${width}px`, () => {
    test.use({
      viewport: { width, height: 720 },
      hasTouch: true,
      isMobile: true,
    })

    test('fits the mobile dialog and starts a square board', async ({
      page,
    }) => {
      await page.goto('/sudoku/')
      const dialog = newGameDialog(page)
      const bounds = (await dialog.boundingBox())!
      expect(bounds.x).toBeGreaterThan(0)
      expect(bounds.x + bounds.width).toBeLessThan(width)
      expect(bounds.y + bounds.height).toBeLessThan(720)
      await dialog.getByRole('button', { name: 'Start puzzle' }).tap()
      await expect(dialog).toBeHidden()
      const board = (await page.getByRole('grid').boundingBox())!
      expect(board.width).toBeCloseTo(board.height, 0)
      expect(board.x + board.width).toBeLessThanOrEqual(width)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)
    })
  })
}
