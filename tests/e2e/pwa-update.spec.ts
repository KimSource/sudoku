import { expect, test } from '@playwright/test'

test('a waiting update is opt-in, and the new build reopens offline', async ({
  page,
  context,
  request,
}) => {
  await page.goto('/sudoku/')
  await expect(page.getByRole('heading', { name: 'Sudoku' })).toBeVisible()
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
  await second.goto('/sudoku/')
  await expect(second.locator('html')).toHaveAttribute('data-build', 'a')

  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'a')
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
  await page.getByRole('button', { name: 'Update now' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-build', 'b')
  await expect(second.locator('html')).toHaveAttribute('data-build', 'a')
  await expect(second.getByRole('button', { name: 'Update now' })).toBeVisible()

  await context.setOffline(true)
  const reopened = await context.newPage()
  await reopened.goto('/sudoku/')
  await expect(reopened.getByRole('heading', { name: 'Sudoku' })).toBeVisible()
  await expect(reopened.locator('html')).toHaveAttribute('data-build', 'b')
})
