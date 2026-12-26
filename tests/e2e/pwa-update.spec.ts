import { expect, test } from '@playwright/test'
import { chooseExample, newGameDialog, startPointingGame } from './start-game'

test('a waiting update is opt-in, protects game history, and reopens offline', async ({
  page,
  context,
  request,
}) => {
  await page.goto('/sudoku/')
  await newGameDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('heading', { name: 'Sudoku' })).toBeVisible()
  await expect(page.getByRole('grid')).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)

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

  const second = await context.newPage()
  await startPointingGame(second)
  await expect(second.locator('html')).toHaveAttribute('data-build', 'a')

  const playing = await context.newPage()
  await startPointingGame(playing)
  await expect(playing.locator('html')).toHaveAttribute('data-build', 'a')

  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')
  await newGameDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await context.setOffline(false)

  expect((await request.post('/__test_switch')).status()).toBe(204)
  await page.getByRole('button', { name: 'Check for updates' }).click()
  await expect(page.getByRole('button', { name: 'Update now' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')
  await page.getByRole('button', { name: 'Later' }).click()
  await expect(page.getByRole('button', { name: 'Update now' })).toBeHidden()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')

  await page.getByRole('button', { name: 'Check for updates' }).click()
  await expect(page.getByRole('button', { name: 'Update now' })).toBeVisible()

  await playing.getByRole('button', { name: 'Check for updates' }).click()
  const applyWhilePlaying = playing.getByRole('button', { name: 'Update now' })
  await expect(applyWhilePlaying).toBeEnabled()
  const cell = playing.getByRole('gridcell', { name: /^Row 1, column 1,/ })
  await cell.click()
  await playing.keyboard.press('5')
  await playing.keyboard.press('u')
  await expect(cell).toBeEmpty()
  const redo = playing.getByRole('button', { name: 'Redo' })
  await expect(redo).toBeEnabled()
  await applyWhilePlaying.click()
  await expect(playing.getByRole('status')).toContainText('Update deferred')
  await expect(applyWhilePlaying).toBeDisabled()
  expect(
    await playing.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      return registration?.waiting?.state
    }),
  ).toBe('installed')
  await playing.getByRole('button', { name: 'Later' }).click()
  await expect(applyWhilePlaying).toBeHidden()

  await page.getByRole('button', { name: 'Update now' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'b')
  await expect(second.locator('html')).toHaveAttribute('data-build', 'a')
  await expect(second.getByRole('button', { name: 'Update now' })).toBeVisible()

  await expect(applyWhilePlaying).toBeVisible()
  await expect(applyWhilePlaying).toBeDisabled()
  await applyWhilePlaying.dispatchEvent('click')
  await expect(playing.getByRole('status')).toContainText('Update deferred')
  await expect(playing.locator('html')).toHaveAttribute('data-build', 'a')
  await redo.click()
  await expect(cell).toHaveAccessibleName('Row 1, column 1, entered 5')

  await second.getByRole('button', { name: 'Update now' }).click()
  await expect(second.locator('html')).toHaveAttribute('data-build', 'b')

  await playing.getByRole('button', { name: 'New Game' }).click()
  await chooseExample(playing, 'hard')
  await newGameDialog(playing)
    .getByRole('button', { name: 'Replace game' })
    .click()
  await expect(applyWhilePlaying).toBeEnabled()
  await applyWhilePlaying.click()
  await expect(playing.locator('html')).toHaveAttribute('data-build', 'b')

  await context.setOffline(true)
  const reopened = await context.newPage()
  await startPointingGame(reopened)
  await expect(reopened.getByRole('heading', { name: 'Sudoku' })).toBeVisible()
  await expect(reopened.locator('html')).toHaveAttribute('data-build', 'b')
  await expect(
    reopened.getByRole('gridcell', { name: /^Row 1, column 3, given 4$/ }),
  ).toBeVisible()
})
