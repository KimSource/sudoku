import { expect, type Page } from '@playwright/test'
import type { ExampleDifficulty } from '../../src/game/examples'

export function newGameDialog(page: Page) {
  return page.getByRole('dialog', { name: 'New Game' })
}

export async function chooseExample(
  page: Page,
  difficulty: ExampleDifficulty,
  index = 0,
) {
  const dialog = newGameDialog(page)
  await dialog
    .getByRole('combobox', { name: 'Difficulty' })
    .selectOption(difficulty)
  await dialog
    .getByRole('combobox', { name: 'Example puzzle' })
    .selectOption(String(index))
  await dialog.getByRole('button', { name: 'Start puzzle' }).click()
}

export async function startPointingGame(page: Page) {
  await page.goto('/sudoku/')
  await chooseExample(page, 'normal')
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'New Game', exact: true }),
  ).toBeFocused()
}
