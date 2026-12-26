import { expect, test, type Page } from '@playwright/test'
import {
  cell,
  expectPointingHistory,
  playPointingHistory,
  saved,
  useMediumAssist,
} from './persisted-game'
import { newGameDialog, startPointingGame } from './start-game'

test.beforeEach(async ({ request }) => {
  expect((await request.post('/__test_reset')).status()).toBe(204)
})

async function controlled(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)
}

async function waitingState(page: Page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    return registration?.waiting?.state
  })
}

test('an explicit update saves first, restores the game exactly, and leaves other tabs alone', async ({
  page,
  context,
  request,
}) => {
  await page.goto('/sudoku/')
  await newGameDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')
  await controlled(page)
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (!link) throw new Error('Missing application manifest')
    const response = await fetch(link.href)
    return response.json()
  })
  expect(manifest).toMatchObject({
    id: '/sudoku/',
    start_url: '/sudoku/',
    scope: '/sudoku/',
    display: 'standalone',
  })
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual([
    '192x192',
    '512x512',
  ])

  await page.getByRole('button', { name: 'New Game', exact: true }).click()
  await newGameDialog(page)
    .getByRole('combobox', { name: 'Difficulty' })
    .selectOption('normal')
  await newGameDialog(page)
    .getByRole('button', { name: 'Start puzzle' })
    .click()
  await useMediumAssist(page)
  await playPointingHistory(page)

  // A second tab restores the same saved game.
  const second = await context.newPage()
  await second.goto('/sudoku/')
  await expect(cell(second, 7, 1)).toHaveAccessibleName(
    'Row 7, column 1, entered 8',
  )
  await expect(second.locator('html')).toHaveAttribute('data-build', 'a')

  expect((await request.post('/__test_switch')).status()).toBe(204)
  await page.getByRole('button', { name: 'Check for updates' }).click()
  const apply = page.getByRole('button', { name: 'Update now' })
  await expect(apply).toBeVisible()
  await page.getByRole('button', { name: 'Later' }).click()
  await expect(apply).toBeHidden()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')

  await page.getByRole('button', { name: 'Check for updates' }).click()
  await apply.click()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'b')
  await expectPointingHistory(page)

  // The other tab is offered the update but is not reloaded.
  await expect(second.getByRole('button', { name: 'Update now' })).toBeVisible()
  await expect(second.locator('html')).toHaveAttribute('data-build', 'a')
  await expect(cell(second, 7, 1)).toHaveAccessibleName(
    'Row 7, column 1, entered 8',
  )
  await saved(page)
  await second.getByRole('button', { name: 'Update now' }).click()
  await expect(second.locator('html')).toHaveAttribute('data-build', 'b')
  // It now shows the newest saved state from the first tab.
  await expect(cell(second, 7, 1)).toHaveAccessibleName(
    /^Row 7, column 1, empty/,
  )

  await context.setOffline(true)
  const reopened = await context.newPage()
  await reopened.goto('/sudoku/')
  await expect(reopened.locator('html')).toHaveAttribute('data-build', 'b')
  await expect(newGameDialog(reopened)).toBeHidden()
  await expect(cell(reopened, 1, 3)).toHaveAccessibleName(
    /^Row 1, column 3, given 4/,
  )
})

test('a storage failure blocks the update until saving succeeds', async ({
  page,
  request,
}) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ) {
      if (document.documentElement.dataset.failWrites)
        throw new DOMException('Simulated quota failure', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })
  await startPointingGame(page)
  await controlled(page)
  await saved(page)
  await page.evaluate(() => (document.documentElement.dataset.failWrites = '1'))
  await cell(page, 1, 1).click()
  await page.keyboard.press('5')
  const storageStatus = page.locator('#storage-status')
  await expect(storageStatus).toHaveText(
    'Progress could not be saved on this device. It is kept in this tab and saving will be retried. Use Export JSON to keep a copy.',
  )
  await expect(
    page.locator('#storage').getByRole('button', { name: 'Export JSON' }),
  ).toBeVisible()

  expect((await request.post('/__test_switch')).status()).toBe(204)
  await page.getByRole('button', { name: 'Check for updates' }).click()
  const apply = page.getByRole('button', { name: 'Update now' })
  await apply.click()
  await expect(page.locator('#pwa-status')).toHaveText(
    'The update was not applied because your game could not be saved on this device. Try again.',
  )
  await expect(apply).toBeEnabled()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')
  expect(await waitingState(page)).toBe('installed')
  await expect(cell(page, 1, 1)).toHaveAccessibleName(
    /^Row 1, column 1, entered 5/,
  )

  await page.evaluate(() => delete document.documentElement.dataset.failWrites)
  await apply.click()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'b')
  await expect(cell(page, 1, 1)).toHaveAccessibleName(
    /^Row 1, column 1, entered 5/,
  )
  await expect(storageStatus).toBeEmpty()
})

test('an update activated by another tab reloads only after saving here', async ({
  page,
  context,
  request,
}) => {
  await startPointingGame(page)
  await controlled(page)
  const other = await context.newPage()
  await other.goto('/sudoku/')
  await expect(newGameDialog(other)).toBeHidden()

  expect((await request.post('/__test_switch')).status()).toBe(204)
  await other.getByRole('button', { name: 'Check for updates' }).click()
  await other.getByRole('button', { name: 'Update now' }).click()
  await expect(other.locator('html')).toHaveAttribute('data-build', 'b')

  // This tab keeps playing on build A and saves its latest edits before reloading.
  const apply = page.getByRole('button', { name: 'Update now' })
  await expect(apply).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')
  await cell(page, 1, 1).click()
  await page.keyboard.press('5')
  await apply.click()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'b')
  await expect(cell(page, 1, 1)).toHaveAccessibleName(
    /^Row 1, column 1, entered 5/,
  )
})
