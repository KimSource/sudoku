import { expect, test, type Page } from '@playwright/test'
import { exampleGivens } from '../../src/game/examples'
import { newGameDialog, startPointingGame } from './start-game'

const pointingGivens = exampleGivens({ difficulty: 'normal', index: 0 })
const pointingRecord = {
  technique: 'pointing',
  evidence: {
    kind: 'locked-candidate',
    source: 21,
    target: 10,
    cells: [28, 37],
    digit: 5,
  },
  targets: [0, 1, 2].map((row) => ({ cell: { row, col: 1 }, digit: 5 })),
}

function cell(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^Row ${row}, column ${column},`),
  })
}

/** A Normal Example 1 save edited by `change`, as a local file payload. */
function saveFile(change: (save: Record<string, unknown>) => void = () => {}) {
  const givens = Array.from({ length: 9 }, (_, row) =>
    Array.from(pointingGivens.slice(row * 9, row * 9 + 9)),
  )
  const save: Record<string, unknown> = {
    format: 'sudoku-save',
    version: 1,
    givens,
    cells: givens.map((row) => row.map((digit) => (digit ? digit : []))),
    eliminations: [],
  }
  change(save)
  return fileOf(JSON.stringify(save, null, 2))
}

// The project has no Node type definitions; Playwright runs in Node.
const NodeBuffer = (
  globalThis as unknown as {
    Buffer: { from(text: string): Parameters<Page['setInputFiles']>[1] }
  }
).Buffer

function fileOf(text: string) {
  return {
    name: 'sudoku-save.json',
    mimeType: 'application/json',
    buffer: NodeBuffer.from(text) as never,
  }
}

function cells(save: Record<string, unknown>) {
  return save.cells as (number | number[])[][]
}

async function openImport(page: Page) {
  const dialog = newGameDialog(page)
  if (!(await dialog.isVisible()))
    await page.getByRole('button', { name: 'New Game', exact: true }).click()
  await dialog
    .getByRole('button', { name: 'Import save file', exact: true })
    .click()
  await expect(
    dialog.getByRole('heading', { name: 'Import save file' }),
  ).toBeFocused()
  return dialog.getByLabel('Save file')
}

test('exports only the active game locally and imports it back with a fresh history', async ({
  page,
}) => {
  const requests: string[] = []
  await page.goto('/sudoku/')
  await newGameDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'More', exact: true }).click()
  const exportButton = page.getByRole('button', { name: 'Export JSON' })
  await expect(exportButton).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Escape')

  await startPointingGame(page)
  await cell(page, 1, 2).click()
  await page.keyboard.press('h')
  for (let reveal = 0; reveal < 4; reveal++) await page.keyboard.press('h')
  await page
    .getByRole('region', { name: 'Hint' })
    .getByRole('button', { name: 'Apply', exact: true })
    .click()
  await cell(page, 1, 2).click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await page.keyboard.press('3')
  await page.keyboard.press('m')
  await cell(page, 1, 7).click()
  await page.keyboard.press('9')
  await expect(cell(page, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, memos 3, 5',
  )

  page.on('request', (request) => requests.push(request.url()))
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await expect(exportButton).toHaveAttribute('aria-disabled', 'false')
  const downloading = page.waitForEvent('download')
  await exportButton.click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('sudoku-save.json')
  let text = ''
  for await (const chunk of await download.createReadStream())
    text += String(chunk)
  expect(requests.filter((url) => !url.startsWith('blob:'))).toEqual([])
  expect(text).toContain('\n    [[], [3, 5], 4, 6, [], 8, 9, 1, 2],\n')
  const save = JSON.parse(text)
  expect(Object.keys(save)).toEqual([
    'format',
    'version',
    'givens',
    'cells',
    'eliminations',
  ])
  expect(save.format).toBe('sudoku-save')
  expect(save.version).toBe(1)
  expect(save.givens[0]).toEqual([0, 0, 4, 6, 0, 8, 0, 1, 2])
  expect(save.eliminations).toEqual([pointingRecord])
  expect(text).not.toMatch(/answer|solution|history|setting/i)

  // Undo once so the replaced game has distinctive history.
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(cell(page, 1, 7)).toHaveAccessibleName('Row 1, column 7, empty')
  const input = await openImport(page)
  await input.setInputFiles(fileOf(text))
  const dialog = newGameDialog(page)
  await dialog.getByRole('button', { name: 'Import file' }).click()
  await expect(
    dialog.getByText(
      'Replace the current puzzle and its undo and redo history?',
    ),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Replace game' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('#game-difficulty')).toHaveText('Normal')
  await expect(cell(page, 1, 7)).toHaveAccessibleName(
    'Row 1, column 7, entered 9',
  )
  await expect(cell(page, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, memos 3, 5',
  )
  for (const name of ['Undo', 'Redo'])
    await expect(
      page.getByRole('button', { name, exact: true }),
    ).toHaveAttribute('aria-disabled', 'true')
})

test('rejects damaged files and cancel without changing the current game', async ({
  page,
}) => {
  await startPointingGame(page)
  await cell(page, 1, 2).click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  const memo = 'Row 1, column 2, memos 5'
  await expect(cell(page, 1, 2)).toHaveAccessibleName(memo)

  const input = await openImport(page)
  const dialog = newGameDialog(page)
  const importButton = dialog.getByRole('button', { name: 'Import file' })
  const alert = dialog.getByRole('alert')
  await importButton.click()
  await expect(alert).toHaveText('Choose a save file to import.')
  await expect(input).toBeFocused()

  const cases: [ReturnType<typeof fileOf>, string][] = [
    [fileOf('{"format": "sudoku-save",'), 'This file is not valid JSON.'],
    [fileOf('{"format": "other"}'), 'This file is not a Sudoku save file.'],
    [
      saveFile((save) => (save.version = 2)),
      'This save file version is not supported.',
    ],
    [
      saveFile((save) => (cells(save)[0][0] = [1, 1])),
      'This save file is damaged or contains values outside the allowed ranges.',
    ],
    [
      saveFile((save) => (cells(save)[0][2] = 9)),
      'The numbers in this save file do not match its original givens.',
    ],
    [
      saveFile((save) => {
        save.givens = Array.from({ length: 9 }, () => Array(9).fill(0))
        save.cells = Array.from({ length: 9 }, () =>
          Array.from({ length: 9 }, () => []),
        )
      }),
      "The save file's original puzzle has more than one solution.",
    ],
  ]
  for (const [file, message] of cases) {
    await input.setInputFiles(file)
    await expect(alert).toBeHidden()
    await importButton.click()
    await expect(alert).toHaveText(message)
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(importButton).toBeFocused()
  }

  await input.setInputFiles(saveFile())
  await importButton.click()
  await expect(
    dialog.getByRole('button', { name: 'Replace game' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(cell(page, 1, 2)).toHaveAccessibleName(memo)
  await expect(
    page.getByRole('button', { name: 'Undo', exact: true }),
  ).toHaveAttribute('aria-disabled', 'false')
})

test('offers to reset unverifiable elimination records and keeps entries and memos', async ({
  page,
}) => {
  await startPointingGame(page)
  await cell(page, 7, 1).click()
  await page.keyboard.press('2')
  const stale = saveFile((save) => {
    cells(save)[0][6] = 9
    cells(save)[0][1] = 3 // fills a target of the saved Pointing proof
    cells(save)[1][1] = [7, 5]
    save.eliminations = [pointingRecord]
  })
  const input = await openImport(page)
  const dialog = newGameDialog(page)
  const recovery = dialog.getByText(
    'Import with all elimination records reset? Numbers and memos stay exactly as saved.',
  )
  await input.setInputFiles(stale)
  await dialog.getByRole('button', { name: 'Import file' }).click()
  await expect(recovery).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'New Game' })).toBeFocused()

  await dialog.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(recovery).toBeHidden()
  await expect(
    dialog.getByRole('button', { name: 'Import file' }),
  ).toBeFocused()
  await expect(cell(page, 7, 1)).toHaveAccessibleName(
    'Row 7, column 1, entered 2',
  )

  await dialog.getByRole('button', { name: 'Import file' }).click()
  await dialog.getByRole('button', { name: 'Reset records and import' }).click()
  await dialog.getByRole('button', { name: 'Replace game' }).click()
  await expect(dialog).toBeHidden()
  await expect(cell(page, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, entered 3',
  )
  await expect(cell(page, 2, 2)).toHaveAccessibleName(
    'Row 2, column 2, memos 5, 7',
  )
  await expect(cell(page, 7, 1)).toHaveAccessibleName('Row 7, column 1, empty')
})

test('imports a save file after reopening offline', async ({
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
  const input = await openImport(reopened)
  await input.setInputFiles(
    saveFile((save) => {
      cells(save)[0][6] = 9
      cells(save)[0][1] = [3, 5]
      save.eliminations = [pointingRecord]
    }),
  )
  const dialog = newGameDialog(reopened)
  await dialog.getByRole('button', { name: 'Import file' }).click()
  await expect(dialog).toBeHidden()
  await expect(reopened.locator('#game-difficulty')).toHaveText('Normal')
  await expect(cell(reopened, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, memos 3, 5',
  )
  await expect(cell(reopened, 1, 7)).toHaveAccessibleName(
    'Row 1, column 7, entered 9',
  )
})

test('Back while checking a save file keeps the game and ignores a late result', async ({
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
  await startPointingGame(page)
  await cell(page, 1, 2).click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  const input = await openImport(page)
  const dialog = newGameDialog(page)
  const importButton = dialog.getByRole('button', { name: 'Import file' })
  await input.setInputFiles(saveFile((save) => (cells(save)[0][6] = 9)))
  await importButton.click()
  await expect(dialog.getByRole('status')).toHaveText('Checking save file')
  await expect(importButton).toBeDisabled()
  await expect(input).toBeDisabled()
  await expect(page.locator('html')).toHaveAttribute('data-validation', 'held')
  await dialog.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute(
    'data-validation',
    'terminated',
  )
  await expect(importButton).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await page.evaluate(() =>
    document.dispatchEvent(new Event('release-validation-result')),
  )
  await expect(dialog).toBeHidden()
  await expect(cell(page, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, memos 5',
  )
  await expect(cell(page, 1, 7)).toHaveAccessibleName('Row 1, column 7, empty')
})
