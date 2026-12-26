import { expect, test, type Page } from '@playwright/test'
import { exampleGivens } from '../../src/game/examples'
import {
  cell,
  expectPointingHistory,
  playPointingHistory,
  saved,
  useMediumAssist,
} from './persisted-game'
import { newGameDialog, startPointingGame } from './start-game'

test('restores a contradictory board with its proofs, notes, history and settings offline', async ({
  context,
  page,
}) => {
  await startPointingGame(page)
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)
  await useMediumAssist(page)
  await playPointingHistory(page)

  await context.setOffline(true)
  await page.reload()
  await expect(newGameDialog(page)).toBeHidden()
  await expectPointingHistory(page)
  await saved(page)

  // Selection, entry mode and hint previews are not restored.
  await page.reload()
  await expect(page.getByRole('gridcell', { selected: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Number' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('region', { name: 'Hint' })).toBeHidden()
})

test('restores imported progress that has no history', async ({ page }) => {
  await page.goto('/sudoku/')
  const givens = Array.from({ length: 9 }, (_, row) =>
    Array.from(
      exampleGivens({ difficulty: 'normal', index: 0 }).slice(
        row * 9,
        row * 9 + 9,
      ),
    ),
  )
  const cells: (number | number[])[][] = givens.map((row) =>
    row.map((digit) => (digit ? digit : [])),
  )
  cells[0][1] = [7, 3]
  cells[6][0] = 8
  const dialog = newGameDialog(page)
  await dialog.getByRole('button', { name: 'Import save file' }).click()
  await dialog.getByLabel('Save file').setInputFiles({
    name: 'sudoku-save.json',
    mimeType: 'application/json',
    buffer: (
      globalThis as unknown as { Buffer: { from(text: string): never } }
    ).Buffer.from(
      JSON.stringify({
        format: 'sudoku-save',
        version: 1,
        givens,
        cells,
        eliminations: [],
      }),
    ),
  })
  await dialog.getByRole('button', { name: 'Import file' }).click()
  await expect(dialog).toBeHidden()
  await saved(page)
  await page.reload()
  await expect(dialog).toBeHidden()
  await expect(cell(page, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, memos 3, 7',
  )
  await expect(cell(page, 7, 1)).toHaveAccessibleName(
    'Row 7, column 1, entered 8',
  )
  await expect(
    page.getByRole('button', { name: 'Undo', exact: true }),
  ).toHaveAttribute('aria-disabled', 'true')
})

test('keeps settings without a game, and only a confirmed game replaces the saved one', async ({
  page,
}) => {
  await startPointingGame(page)
  await useMediumAssist(page)
  await cell(page, 1, 1).click()
  await page.keyboard.press('5')
  await saved(page)

  // A cancelled New Game changes nothing.
  await page.getByRole('button', { name: 'New Game', exact: true }).click()
  const dialog = newGameDialog(page)
  await dialog
    .getByRole('combobox', { name: 'Difficulty' })
    .selectOption('hard')
  await dialog.getByRole('button', { name: 'Start puzzle' }).click()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await page.reload()
  await expect(cell(page, 1, 1)).toHaveAccessibleName(
    /^Row 1, column 1, entered 5/,
  )
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.getByRole('button', { name: 'New Game', exact: true }).click()
  await dialog
    .getByRole('combobox', { name: 'Difficulty' })
    .selectOption('hard')
  await dialog.getByRole('button', { name: 'Start puzzle' }).click()
  await dialog.getByRole('button', { name: 'Replace game' }).click()
  await saved(page)
  await page.reload()
  await expect(page.locator('#game-difficulty')).toHaveText('Hard')
  await expect(
    page.getByRole('button', { name: 'Undo', exact: true }),
  ).toHaveAttribute('aria-disabled', 'true')
})

async function writeRaw(page: Page, key: string, value: unknown) {
  await page.evaluate(
    ([key, value]) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('sudoku-learning-game', 1)
        opening.onupgradeneeded = () =>
          opening.result.createObjectStore('device-state')
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const db = opening.result
          const tx = db.transaction('device-state', 'readwrite')
          tx.objectStore('device-state').put(value, key as string)
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
      }),
    [key, value] as const,
  )
}

async function readRaw(page: Page, key: string) {
  return page.evaluate(
    (key) =>
      new Promise<unknown>((resolve, reject) => {
        const opening = indexedDB.open('sudoku-learning-game', 1)
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const db = opening.result
          const get = db
            .transaction('device-state')
            .objectStore('device-state')
            .get(key)
          get.onsuccess = () => {
            db.close()
            resolve(get.result)
          }
          get.onerror = () => reject(get.error)
        }
      }),
    key,
  )
}

test('reports unreadable saved data and keeps it until an explicit new game', async ({
  page,
}) => {
  await page.goto('/sudoku/')
  await newGameDialog(page).getByRole('button', { name: 'Cancel' }).click()
  const corrupt = {
    kind: 'sudoku-local-game',
    version: 1,
    revision: 4,
    difficulty: 'normal',
    example: null,
    history: { givens: 'not a board' },
  }
  await writeRaw(page, 'active-game', corrupt)
  await writeRaw(page, 'settings', { kind: 'sudoku-settings', version: 9 })
  await page.reload()
  const status = page.locator('#storage-status')
  await expect(status).toHaveText(
    'The saved game on this device could not be restored. It is kept until you start or import a new game.',
  )
  await expect(newGameDialog(page)).toBeVisible()
  await newGameDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await page.reload()
  await expect(status).toContainText('could not be restored')
  expect(await readRaw(page, 'active-game')).toEqual(corrupt)
  expect(await readRaw(page, 'settings')).toEqual({
    kind: 'sudoku-settings',
    version: 9,
  })

  await newGameDialog(page)
    .getByRole('button', { name: 'Start puzzle' })
    .click()
  await expect(newGameDialog(page)).toBeHidden()
  await saved(page)
  expect(await readRaw(page, 'active-game')).toMatchObject({
    kind: 'sudoku-local-game',
    revision: 5,
    difficulty: 'easy',
  })
  await page.reload()
  await expect(newGameDialog(page)).toBeHidden()
  await expect(page.locator('#game-difficulty')).toHaveText('Easy')
  // Unreadable settings are reported and kept until a setting changes.
  await expect(status).toHaveText(
    'Saved settings could not be read, so defaults are in use. Changing a setting replaces them.',
  )
})

test('a stale tab cannot overwrite newer progress and offers export', async ({
  context,
  page,
}) => {
  await startPointingGame(page)
  await saved(page)
  const other = await context.newPage()
  await other.goto('/sudoku/')
  await expect(newGameDialog(other)).toBeHidden()
  await expect(cell(other, 1, 1)).toHaveAccessibleName(
    /^Row 1, column 1, empty/,
  )

  await cell(page, 1, 1).click()
  await page.keyboard.press('5')
  await saved(page)
  // No automatic cross-tab sync.
  await expect(cell(other, 1, 1)).toHaveAccessibleName(
    /^Row 1, column 1, empty/,
  )
  await cell(other, 1, 2).click()
  await other.keyboard.press('3')
  await expect(other.locator('#storage-status')).toHaveText(
    'This game was changed in another tab, so changes in this tab are no longer saved. Use Export JSON to keep them, then reload to continue the saved game.',
  )
  const storage = other.locator('#storage')
  const downloading = other.waitForEvent('download')
  await storage.getByRole('button', { name: 'Export JSON' }).click()
  const download = await downloading
  let text = ''
  for await (const chunk of await download.createReadStream())
    text += String(chunk)
  expect(JSON.parse(text).cells[0].slice(0, 2)).toEqual([[], 3])

  await other.reload()
  await expect(cell(other, 1, 1)).toHaveAccessibleName(
    /^Row 1, column 1, entered 5/,
  )
  await expect(cell(other, 1, 2)).toHaveAccessibleName(
    /^Row 1, column 2, empty/,
  )
})

test('recovers from a stored game whose revision is a malformed object', async ({
  page,
}) => {
  await page.goto('/sudoku/')
  await newGameDialog(page).getByRole('button', { name: 'Cancel' }).click()
  const corrupt = {
    kind: 'sudoku-local-game',
    version: 1,
    revision: { nested: 1 },
    difficulty: 'normal',
    example: null,
    history: null,
  }
  await writeRaw(page, 'active-game', corrupt)
  await page.reload()
  const status = page.locator('#storage-status')
  const dialog = newGameDialog(page)
  await expect(status).toContainText('could not be restored')
  await expect(dialog).toBeVisible()

  // Kept untouched until an explicit replacement, across reopen.
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await page.reload()
  await expect(status).toContainText('could not be restored')
  expect(await readRaw(page, 'active-game')).toEqual(corrupt)

  await dialog.getByRole('button', { name: 'Start puzzle' }).click()
  await expect(dialog).toBeHidden()
  // Before the fix, the cloned object revision never matched: a conflict.
  await saved(page)
  await expect(status).not.toContainText(/could not be saved|another tab/)
  expect(await readRaw(page, 'active-game')).toMatchObject({
    kind: 'sudoku-local-game',
    revision: 1,
    difficulty: 'easy',
  })
  await cell(page, 1, 1).click()
  await page.keyboard.press('6')
  await saved(page)
  expect(await readRaw(page, 'active-game')).toMatchObject({ revision: 2 })

  await page.reload()
  await expect(dialog).toBeHidden()
  await expect(status).toBeEmpty()
  await expect(page.locator('#game-difficulty')).toHaveText('Easy')
  await expect(cell(page, 1, 1)).toHaveAccessibleName(
    /^Row 1, column 1, entered 6/,
  )
})
