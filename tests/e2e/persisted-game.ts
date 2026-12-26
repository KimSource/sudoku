import { expect, type Page } from '@playwright/test'

export function cell(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^Row ${row}, column ${column},`),
  })
}

export async function saved(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-storage', 'saved')
}

export async function useMediumAssist(page: Page) {
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('combobox', { name: 'Theme' }).selectOption('dark')
  await settings
    .getByRole('combobox', { name: 'Assist preset' })
    .selectOption('medium')
  await settings.getByRole('button', { name: 'Close' }).click()
}

/**
 * Normal Example 1: memo 5 in R1C2, apply Pointing (removes 5 from R1–R3 C2),
 * then a duplicate 8 in unrelated R7C1. Leaves R1C7=9 on the redo stack.
 */
export async function playPointingHistory(page: Page) {
  await cell(page, 1, 2).click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await page.keyboard.press('m')
  for (let reveal = 0; reveal < 5; reveal++) await page.keyboard.press('h')
  await page
    .getByRole('region', { name: 'Hint' })
    .getByRole('button', { name: 'Apply', exact: true })
    .click()
  await cell(page, 7, 1).click()
  await page.keyboard.press('8')
  await cell(page, 1, 7).click()
  await page.keyboard.press('9')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await saved(page)
}

const withoutFive =
  'Row 2, column 2, empty. Automatic candidates 2, 3, 6, and 7'
const withFive =
  'Row 2, column 2, empty. Automatic candidates 2, 3, 5, 6, and 7'

/** Checks the restored board, then walks the restored undo/redo history. */
export async function expectPointingHistory(page: Page) {
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  const redo = page.getByRole('button', { name: 'Redo', exact: true })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('#game-difficulty')).toHaveText('Normal')
  await expect(cell(page, 7, 1)).toHaveAccessibleName(
    'Row 7, column 1, entered 8',
  )
  // The hint check sees the restored duplicate; reading it changes nothing.
  await cell(page, 7, 1).click()
  await page.keyboard.press('h')
  const hint = page.getByRole('region', { name: 'Hint' })
  await expect(hint).toContainText('8 appears more than once in row 7')
  await hint.getByRole('button', { name: 'Close hint' }).click()
  await expect(cell(page, 1, 7)).toHaveAccessibleName(/^Row 1, column 7, empty/)
  await expect(cell(page, 2, 2)).toHaveAccessibleName(withoutFive)
  await expect(cell(page, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, empty. Automatic candidates 3, 7, and 9',
  )
  await expect(redo).toHaveAttribute('aria-disabled', 'false')
  await redo.click()
  await expect(cell(page, 1, 7)).toHaveAccessibleName(
    'Row 1, column 7, entered 9',
  )
  await undo.click()
  // Undo the duplicate: the proven removal stays.
  await undo.click()
  await expect(cell(page, 7, 1)).toHaveAccessibleName(/^Row 7, column 1, empty/)
  await expect(cell(page, 2, 2)).toHaveAccessibleName(withoutFive)
  // Undo the hint: the manual 5 and the logical candidate 5 return.
  await undo.click()
  await expect(cell(page, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, memos 5. Automatic candidates 3, 7, and 9',
  )
  await expect(cell(page, 2, 2)).toHaveAccessibleName(withFive)
  await redo.click()
  await expect(cell(page, 1, 2)).toHaveAccessibleName(
    'Row 1, column 2, empty. Automatic candidates 3, 7, and 9',
  )
  await expect(cell(page, 2, 2)).toHaveAccessibleName(withoutFive)
  await redo.click()
  await expect(cell(page, 7, 1)).toHaveAccessibleName(
    'Row 7, column 1, entered 8',
  )
  await undo.click()
  await undo.click()
  await undo.click()
  await expect(cell(page, 1, 2)).toHaveAccessibleName(/^Row 1, column 2, empty/)
  await expect(undo).toHaveAttribute('aria-disabled', 'true')
}
