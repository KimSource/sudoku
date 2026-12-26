import { expect, test, type Locator, type Page } from '@playwright/test'
import { startPointingGame } from './start-game'

function cell(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^Row ${row}, column ${column},`),
  })
}

function mark(cell: Locator, digit: number) {
  return cell
    .locator('.cell-memos span')
    .filter({ hasText: new RegExp(`^${digit}$`) })
}

async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await expect(dialog).toBeVisible()
  return dialog
}

async function closeSettings(dialog: Locator) {
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(dialog).toBeHidden()
}

async function finalHint(page: Page) {
  const panel = page.getByRole('region', { name: 'Hint' })
  await page.getByRole('button', { name: 'Hint', exact: true }).click()
  for (let reveal = 0; reveal < 4; reveal++) await page.keyboard.press('h')
  await expect(
    panel.getByRole('button', { name: 'Apply', exact: true }),
  ).toBeVisible()
  return panel
}

test('opens modal settings and shortcut help, traps focus, and isolates play keys', async ({
  page,
}) => {
  await startPointingGame(page)
  const first = cell(page, 1, 1)
  await first.click()
  const dialog = await openSettings(page)
  const title = dialog.getByRole('heading', { name: 'Settings' })
  await expect(title).toBeFocused()
  await expect(
    dialog.getByRole('combobox', { name: 'Assist preset' }),
  ).toHaveValue('none')
  await expect(dialog.getByRole('checkbox')).toHaveCount(9)
  await expect(dialog.locator('input:checked')).toHaveCount(0)

  const last = dialog.getByRole('checkbox', {
    name: /differ from the solution/,
  })
  await page.keyboard.press('Shift+Tab')
  await expect(last).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(last).toBeFocused()
  await page.keyboard.press('h')
  await page.keyboard.press('5')
  await page.keyboard.press('Shift+Slash')
  await page
    .locator('.board-cell')
    .first()
    .dispatchEvent('keydown', { key: '5' })
  await expect(last).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  const more = page.getByRole('button', { name: 'More', exact: true })
  await expect(more).toBeFocused()
  await expect(first).toBeEmpty()
  await expect(page.getByRole('region', { name: 'Hint' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()

  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await more.click()
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click()
  await expect(help.getByText('Open or advance a hint')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(more).toBeFocused()

  await first.click()
  await first.dispatchEvent('keydown', {
    key: '?',
    shiftKey: true,
    isComposing: true,
  })
  await expect(help).toBeHidden()
  await page.keyboard.press('Shift+Slash')
  await expect(
    help.getByRole('heading', { name: 'Keyboard shortcuts' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(help).toBeHidden()
  await expect(first).toBeFocused()
})

test('updates a revealed hint and perimeter using independent coordinate settings', async ({
  page,
}) => {
  await startPointingGame(page)
  const grid = page.getByRole('grid')
  const bounds = await grid.boundingBox()
  const axes = page.locator('.board-axis')
  await expect(page.locator('.board-axis:visible')).toHaveCount(0)
  const panel = await finalHint(page)
  await expect(
    panel.getByText('Look for 5 in row 4 column 2 and row 5 column 2.'),
  ).toBeVisible()

  let dialog = await openSettings(page)
  await dialog
    .getByRole('combobox', { name: 'Coordinate notation' })
    .selectOption('r1c1')
  await closeSettings(dialog)
  await expect(panel.getByText('Look in block 4 and C2.')).toBeVisible()
  await expect(panel.getByText('Look for 5 in R4C2 and R5C2.')).toBeVisible()
  await expect(grid.getByRole('gridcell', { name: /^R4C2,/ })).toBeVisible()
  await expect(page.locator('.board-axis:visible')).toHaveCount(0)
  await expect(panel.getByRole('button', { name: 'Apply' })).toBeVisible()
  expect(await grid.boundingBox()).toEqual(bounds)

  dialog = await openSettings(page)
  await dialog.getByRole('checkbox', { name: 'Show board coordinates' }).check()
  await closeSettings(dialog)
  await expect(axes.nth(0).locator('span').nth(3)).toHaveText('R4')
  await expect(axes.nth(1).locator('span').nth(1)).toHaveText('C2')
  await expect(page.locator('.board-axis:visible')).toHaveCount(2)
  expect(await grid.boundingBox()).toEqual(bounds)

  dialog = await openSettings(page)
  await dialog
    .getByRole('combobox', { name: 'Coordinate notation' })
    .selectOption('excel')
  await closeSettings(dialog)
  await expect(panel.getByText('Look in block 4 and column B.')).toBeVisible()
  await expect(panel.getByText('Look for 5 in B4 and B5.')).toBeVisible()
  await expect(grid.getByRole('gridcell', { name: /^B4,/ })).toBeVisible()
  await expect(axes.nth(0).locator('span').nth(3)).toHaveText('4')
  await expect(axes.nth(1).locator('span').nth(1)).toHaveText('B')
  expect(await grid.boundingBox()).toEqual(bounds)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('groups view assists and merges automatic, manual, and conflicting digits', async ({
  page,
}) => {
  await startPointingGame(page)
  const grid = page.getByRole('grid')
  const selected = cell(page, 1, 2)
  const peer = cell(page, 4, 2)
  await peer.click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await selected.click()
  await page.keyboard.press('5')
  await page.keyboard.press('4')
  await expect(
    grid.locator(
      '.assist-peer, .assist-candidate, .auto-candidate, .memo-conflict',
    ),
  ).toHaveCount(0)

  let dialog = await openSettings(page)
  await dialog
    .getByRole('combobox', { name: 'Assist preset' })
    .selectOption('weak')
  await expect(dialog.locator('input:checked')).toHaveCount(3)
  await closeSettings(dialog)
  await expect(grid.locator('.assist-peer')).toHaveCount(20)
  await expect(mark(peer, 5)).toHaveClass('assist-candidate')
  await cell(page, 1, 3).click()
  await expect(grid.locator('.assist-number')).toHaveCount(8)
  await selected.click()

  dialog = await openSettings(page)
  const preset = dialog.getByRole('combobox', { name: 'Assist preset' })
  const automatic = dialog.getByRole('checkbox', {
    name: 'Show automatic candidates',
  })
  await automatic.check()
  await expect(preset).toHaveValue('custom')
  await automatic.uncheck()
  await expect(preset).toHaveValue('weak')
  await automatic.check()
  const conflict = dialog.getByRole('checkbox', {
    name: 'Highlight directly conflicting memos',
  })
  await conflict.check()
  await closeSettings(dialog)
  await expect(selected.locator('.cell-memos span')).toHaveText([
    '3',
    '4',
    '5',
    '7',
    '9',
  ])
  await expect(mark(selected, 3)).toHaveClass('auto-candidate')
  await expect(mark(selected, 5)).not.toHaveClass(
    /auto-candidate|memo-conflict/,
  )
  await expect(mark(selected, 4)).toHaveClass('memo-conflict')
  await expect(selected).toHaveAccessibleName(
    /memos 4, 5.*Directly conflicting memos 4/,
  )

  const panel = await finalHint(page)
  await panel.getByRole('button', { name: 'Apply' }).click()
  await expect(mark(selected, 5)).toHaveCount(0)
  await selected.click()
  await page.keyboard.press('5')
  await expect(mark(selected, 5)).toHaveCount(1)
  await expect(mark(selected, 5)).not.toHaveClass(
    /auto-candidate|memo-conflict/,
  )
  await expect(mark(selected, 4)).toHaveClass('memo-conflict')
})

test('applies cleanup on number entry and distinguishes duplicates from answer mismatch through undo', async ({
  page,
}) => {
  await startPointingGame(page)
  const first = cell(page, 1, 1)
  const notes = cell(page, 1, 2)
  const given = cell(page, 1, 3)
  await notes.click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await page.keyboard.press('4')

  let dialog = await openSettings(page)
  await dialog
    .getByRole('combobox', { name: 'Assist preset' })
    .selectOption('medium')
  await expect(dialog.locator('input:checked')).toHaveCount(5)
  await closeSettings(dialog)
  await first.click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await expect(notes).toHaveAccessibleName(/memos 4\./)
  await expect(mark(notes, 5)).toHaveCount(0)
  await page.keyboard.press('u')
  await expect(notes).toHaveAccessibleName(/memos 4, 5/)
  await page.keyboard.press('y')
  await expect(mark(notes, 5)).toHaveCount(0)
  await page.keyboard.press('u')

  dialog = await openSettings(page)
  await dialog
    .getByRole('checkbox', { name: 'Highlight duplicate numbers' })
    .check()
  await closeSettings(dialog)
  await first.click()
  await page.keyboard.press('4')
  await expect(first).toHaveClass(/number-conflict/)
  await expect(first).not.toHaveClass(/answer-mismatch/)
  await expect(given).not.toHaveClass(/number-conflict|answer-mismatch/)
  await expect(mark(notes, 4)).toBeVisible()
  await expect(mark(notes, 4)).not.toHaveClass(/memo-conflict/)
  await page.keyboard.press('u')

  dialog = await openSettings(page)
  await dialog
    .getByRole('combobox', { name: 'Assist preset' })
    .selectOption('strong')
  await expect(dialog.locator('input:checked')).toHaveCount(8)
  await closeSettings(dialog)
  await first.click()
  await page.keyboard.press('9')
  await expect(first).toHaveClass(/answer-mismatch/)
  await expect(first).not.toHaveClass(/number-conflict/)
  await expect(first).toHaveAccessibleName(
    /entered 9.*Does not match the solution/,
  )
  expect(
    await first.evaluate(
      (entry) => getComputedStyle(entry, '::before').borderBottomStyle,
    ),
  ).toBe('dotted')
  await page.keyboard.press('4')
  await expect(first).toHaveClass(/number-conflict/)
  await expect(first).toHaveClass(/answer-mismatch/)
  await expect(mark(notes, 4)).toHaveClass(/memo-conflict/)
  await page.keyboard.press('u')
  await expect(first).toHaveAccessibleName(
    /entered 9.*Does not match the solution/,
  )
  await expect(first).not.toHaveClass(/number-conflict/)
  // The given 4 still conflicts with this memo after the duplicate entry is undone.
  await expect(mark(notes, 4)).toHaveClass(/memo-conflict/)
  await page.keyboard.press('u')
  await expect(first).not.toHaveClass(/number-conflict|answer-mismatch/)
  await expect(notes).toHaveAccessibleName(/memos 4, 5/)
})

test('uses the current cleanup flag when applying a revealed placement', async ({
  page,
}) => {
  await startPointingGame(page)
  const peer = cell(page, 2, 7)
  await peer.click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  let panel = await finalHint(page)
  await panel.getByRole('button', { name: 'Apply' }).click()

  panel = await finalHint(page)
  await expect(panel.getByText('Place 5 in row 3 column 7.')).toBeVisible()
  const dialog = await openSettings(page)
  await dialog
    .getByRole('checkbox', { name: /Remove conflicting memos/ })
    .check()
  await closeSettings(dialog)
  await expect(peer).toHaveAccessibleName('Row 2, column 7, memos 5')
  await panel.getByRole('button', { name: 'Apply' }).click()
  await expect(cell(page, 3, 7)).toHaveAccessibleName(
    'Row 3, column 7, entered 5',
  )
  await expect(peer).toBeEmpty()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(peer).toHaveAccessibleName('Row 2, column 7, memos 5')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(peer).toBeEmpty()
})

async function glyphContrast(glyph: Locator) {
  return glyph.evaluate((element) => {
    const luminance = (color: string) => {
      const channels = color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number)
      const rgb = channels.map((channel) => {
        const value = channel / 255
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
    }
    let node = element
    while (
      node.parentElement &&
      getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)'
    )
      node = node.parentElement
    const foreground = luminance(getComputedStyle(element).color)
    const background = luminance(getComputedStyle(node).backgroundColor)
    return (
      (Math.max(foreground, background) + 0.05) /
      (Math.min(foreground, background) + 0.05)
    )
  })
}

test('follows the system theme, supports overrides, and keeps tiny glyphs legible', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await startPointingGame(page)
  const grid = page.getByRole('grid')
  const bounds = await grid.boundingBox()
  const light = 'rgb(255, 255, 255)'
  const dark = 'rgb(23, 34, 52)'
  await expect(grid).toHaveCSS('background-color', light)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(grid).toHaveCSS('background-color', dark)

  const target = cell(page, 1, 2)
  await target.click()
  await page.keyboard.press('m')
  await page.keyboard.press('4')
  let dialog = await openSettings(page)
  await dialog.getByRole('combobox', { name: 'Theme' }).selectOption('light')
  await dialog
    .getByRole('combobox', { name: 'Assist preset' })
    .selectOption('strong')
  await closeSettings(dialog)
  await expect(grid).toHaveCSS('background-color', light)
  await finalHint(page)
  const samples = [
    mark(target, 3),
    mark(cell(page, 2, 2), 2),
    mark(cell(page, 4, 2), 5),
    mark(target, 4),
    mark(target, 5),
  ]
  for (const glyph of samples)
    expect(await glyphContrast(glyph)).toBeGreaterThanOrEqual(4.5)

  await page.emulateMedia({ colorScheme: 'light' })
  dialog = await openSettings(page)
  await dialog.getByRole('combobox', { name: 'Theme' }).selectOption('dark')
  await closeSettings(dialog)
  await expect(grid).toHaveCSS('background-color', dark)
  for (const glyph of samples)
    expect(await glyphContrast(glyph)).toBeGreaterThanOrEqual(4.5)
  dialog = await openSettings(page)
  await dialog.getByRole('combobox', { name: 'Theme' }).selectOption('system')
  await closeSettings(dialog)
  await expect(grid).toHaveCSS('background-color', light)
  expect(await grid.boundingBox()).toEqual(bounds)
})

for (const width of [320, 390]) {
  test.describe(`mobile settings at ${width}px`, () => {
    test.use({
      viewport: { width, height: 720 },
      hasTouch: true,
      isMobile: true,
    })

    test('fits the modal and keeps board dimensions when toggling labels', async ({
      page,
    }) => {
      await startPointingGame(page)
      const grid = page.getByRole('grid')
      const before = await grid.boundingBox()
      const more = page.getByRole('button', { name: 'More', exact: true })
      await more.tap()
      await page.getByRole('button', { name: 'Settings', exact: true }).tap()
      const dialog = page.getByRole('dialog', { name: 'Settings' })
      const bounds = (await dialog.boundingBox())!
      expect(bounds.x).toBeGreaterThan(0)
      expect(bounds.x + bounds.width).toBeLessThan(width)
      expect(bounds.y + bounds.height).toBeLessThan(720)
      expect(await dialog.evaluate((el) => el.scrollWidth)).toBe(
        await dialog.evaluate((el) => el.clientWidth),
      )
      await dialog
        .getByRole('checkbox', { name: 'Show board coordinates' })
        .tap()
      await dialog.getByRole('button', { name: 'Close', exact: true }).tap()
      await expect(more).toBeFocused()
      await expect(page.locator('.board-axis:visible')).toHaveCount(2)
      expect(await grid.boundingBox()).toEqual(before)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)
    })
  })
}
