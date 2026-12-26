import { expect, test, type Page } from '@playwright/test'
import { exampleGivens } from '../../src/game/examples'
import { saved } from './persisted-game'
import { newGameDialog, startPointingGame } from './start-game'

const pointing = exampleGivens({ difficulty: 'normal', index: 0 })

function cell(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^Row ${row}, column ${column},`),
  })
}

function cellJa(page: Page, row: number, column: number) {
  return page.getByRole('gridcell', {
    name: new RegExp(`^${row}行${column}列、`),
  })
}

/**
 * WCAG contrast of every visible element with its own text, against the
 * effective background (alpha-blended up the tree). Disabled controls are
 * exempt under WCAG 1.4.3 and reported separately.
 */
async function contrastFailures(page: Page) {
  return page.evaluate(() => {
    type RGBA = [number, number, number, number]
    const parse = (value: string): RGBA => {
      const parts = value.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]
      return [parts[0], parts[1], parts[2], parts[3] ?? 1]
    }
    const over = (top: RGBA, bottom: RGBA): RGBA => {
      const a = top[3] + bottom[3] * (1 - top[3])
      if (a === 0) return [0, 0, 0, 0]
      return [
        (top[0] * top[3] + bottom[0] * bottom[3] * (1 - top[3])) / a,
        (top[1] * top[3] + bottom[1] * bottom[3] * (1 - top[3])) / a,
        (top[2] * top[3] + bottom[2] * bottom[3] * (1 - top[3])) / a,
        a,
      ]
    }
    const background = (element: Element | null): RGBA => {
      const layers: RGBA[] = []
      for (let node = element; node; node = node.parentElement) {
        const color = parse(getComputedStyle(node).backgroundColor)
        if (color[3] > 0) layers.push(color)
        if (color[3] >= 1) break
      }
      let result: RGBA = [255, 255, 255, 1]
      for (const layer of layers.reverse()) result = over(layer, result)
      return result
    }
    const luminance = ([r, g, b]: RGBA) => {
      const channel = (value: number) => {
        const c = value / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }
    const failures: string[] = []
    let checked = 0
    for (const element of document.querySelectorAll('body *')) {
      const own = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      )
      if (!own || element.closest('[hidden], [aria-hidden="true"] *')) continue
      if (element.closest('.visually-hidden')) continue
      const rect = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      if (!rect.width || !rect.height || style.visibility === 'hidden') continue
      if (element.closest('dialog:not([open])')) continue
      const control = element.closest('button, select, option')
      if (
        control?.matches(':disabled, [aria-disabled="true"]') ||
        element.closest('select')
      )
        continue
      checked++
      const fg = over(parse(style.color), background(element))
      const bg = background(element)
      const [light, dark] = [luminance(fg), luminance(bg)].sort((a, b) => b - a)
      const ratio = (light + 0.05) / (dark + 0.05)
      const size = parseFloat(style.fontSize)
      const large =
        size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
      if (ratio < (large ? 3 : 4.5))
        failures.push(
          `${element.tagName.toLowerCase()}.${element.className} "${element.textContent?.trim().slice(0, 30)}" ${ratio.toFixed(2)}`,
        )
    }
    return { failures, checked }
  })
}

async function expectReadable(page: Page, minimum: number) {
  const { failures, checked } = await contrastFailures(page)
  expect(failures).toEqual([])
  expect(checked).toBeGreaterThanOrEqual(minimum)
}

for (const theme of ['light', 'dark'] as const) {
  test(`semantic colors keep readable contrast in the ${theme} theme`, async ({
    page,
  }) => {
    await startPointingGame(page)
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    const settings = page.getByRole('dialog', { name: 'Settings' })
    await settings.getByRole('combobox', { name: 'Theme' }).selectOption(theme)
    await settings
      .getByRole('combobox', { name: 'Assist preset' })
      .selectOption('strong')
    await settings
      .getByRole('checkbox', { name: 'Show board coordinates' })
      .check()
    await expectReadable(page, 20)
    await settings.getByRole('button', { name: 'Close' }).click()

    // Memos (including a direct conflict), automatic candidates, selection,
    // matching marks and the final hint stage's evidence and target marks.
    await cell(page, 1, 2).click()
    await page.keyboard.press('m')
    for (const digit of ['5', '4', '3']) await page.keyboard.press(digit)
    await page.keyboard.press('m')
    for (let stage = 0; stage < 5; stage++) await page.keyboard.press('h')
    await expect(page.locator('.hint-remove')).toHaveCount(3)
    await expect(page.locator('.hint-evidence')).toHaveCount(2)
    await expectReadable(page, 20)
    await page.getByRole('button', { name: 'Close hint' }).click()

    // A duplicate, a wrong entry and the hint's conflict message.
    await cell(page, 7, 1).click()
    await page.keyboard.press('8')
    await cell(page, 1, 1).click()
    await page.keyboard.press('9')
    await page.keyboard.press('h')
    await expect(page.locator('.number-conflict').first()).toBeVisible()
    await expect(
      page.locator('.answer-mismatch, [class*=mismatch]').first(),
    ).toBeVisible()
    await expectReadable(page, 20)
    await page.getByRole('button', { name: 'Close hint' }).click()

    await page.getByRole('button', { name: 'New Game', exact: true }).click()
    await newGameDialog(page)
      .getByRole('button', { name: 'Paste puzzle' })
      .click()
    await newGameDialog(page)
      .getByRole('button', { name: 'Validate puzzle' })
      .click()
    await expect(newGameDialog(page).getByRole('alert')).toBeVisible()
    await expectReadable(page, 20)
  })
}

const origin = 'http://127.0.0.1:4175'

async function controlled(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)
}

test('serves everything under /sudoku/ and precaches the shell, worker and icons', async ({
  page,
}) => {
  await page.goto('/sudoku/')
  await controlled(page)
  const { scope, cached } = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    const cached: string[] = []
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        cached.push(request.url)
    return { scope: registration?.scope, cached }
  })
  expect(scope).toBe(`${origin}/sudoku/`)
  expect(cached.every((url) => url.startsWith(`${origin}/sudoku/`))).toBe(true)
  for (const asset of [
    /\/sudoku\/index\.html/,
    /\/sudoku\/assets\/index-[\w-]+\.js/,
    /\/sudoku\/assets\/index-[\w-]+\.css/,
    /\/sudoku\/assets\/custom-validation\.worker-[\w-]+\.js/,
    /\/sudoku\/manifest\.webmanifest/,
    /\/sudoku\/icons\/icon-192\.png/,
  ])
    expect(
      cached.some((url) => asset.test(url)),
      String(asset),
    ).toBe(true)
  const links = await page.evaluate(() =>
    [...document.querySelectorAll('link[href], script[src]')].map(
      (node) =>
        (node as HTMLLinkElement).href || (node as HTMLScriptElement).src,
    ),
  )
  expect(links.every((url) => url.startsWith(`${origin}/sudoku/`))).toBe(true)
})

test.describe('cross-feature journeys', () => {
  test.beforeEach(async ({ request }) => {
    expect((await request.post('/__test_reset')).status()).toBe(204)
  })

  test('a pasted puzzle is played offline in Japanese, restored, and safely updated', async ({
    context,
    page,
    request,
  }) => {
    const requests: string[] = []
    context.on('request', (sent) => requests.push(sent.url()))
    await page.goto('/sudoku/')
    await newGameDialog(page).getByRole('button', { name: 'Cancel' }).click()
    await controlled(page)
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await page
      .getByRole('dialog', { name: 'Settings' })
      .getByRole('combobox', { name: 'Language' })
      .selectOption('ja')
    await page
      .getByRole('dialog', { name: '設定' })
      .getByRole('button', { name: '閉じる' })
      .click()
    await saved(page)

    // Offline: the cached app, Japanese catalog and validation worker.
    await context.setOffline(true)
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    const dialog = page.getByRole('dialog', { name: '新しいゲーム' })
    await dialog.getByRole('button', { name: '問題を貼り付け' }).click()
    await dialog
      .getByRole('textbox', { name: '問題テキスト' })
      .fill(pointing.join('').replace(/0/g, '.'))
    await dialog.getByRole('button', { name: '問題をチェック' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator('#game-difficulty')).toHaveText('ふつう')

    // All assists off: progressive hint, explicit Apply, undo and redo.
    const undo = page.getByRole('button', { name: '元に戻す', exact: true })
    const redo = page.getByRole('button', { name: 'やり直す', exact: true })
    await cellJa(page, 1, 2).click()
    await page.keyboard.press('m')
    await page.keyboard.press('5')
    await page.keyboard.press('m')
    for (let stage = 0; stage < 5; stage++) await page.keyboard.press('h')
    const hint = page.getByRole('region', { name: 'ヒント' })
    await expect(hint).toContainText(
      '1行2列、2行2列、3行2列から5を除外します。',
    )
    await expect(cellJa(page, 1, 2)).toHaveAccessibleName(/^1行2列、メモ 5/)
    await hint.getByRole('button', { name: '適用', exact: true }).click()
    await expect(cellJa(page, 1, 2)).toHaveAccessibleName('1行2列、空き')
    await undo.click()
    await expect(cellJa(page, 1, 2)).toHaveAccessibleName('1行2列、メモ 5')
    await redo.click()
    await expect(cellJa(page, 1, 2)).toHaveAccessibleName('1行2列、空き')

    // Medium assists: automatic candidates and memo cleanup with undo/redo.
    await page.getByRole('button', { name: 'その他', exact: true }).click()
    await page.getByRole('button', { name: '設定', exact: true }).click()
    const settings = page.getByRole('dialog', { name: '設定' })
    await settings
      .getByRole('combobox', { name: 'アシストのプリセット' })
      .selectOption('medium')
    await settings.getByRole('button', { name: '閉じる' }).click()
    // Automatic candidates exclude the applied Pointing removal.
    await expect(cellJa(page, 1, 2)).toHaveAccessibleName(
      '1行2列、空き。自動候補 3、7、9',
    )
    await cellJa(page, 1, 1).click()
    await page.keyboard.press('m')
    await page.keyboard.press('3')
    await page.keyboard.press('m')
    await expect(cellJa(page, 1, 1)).toHaveAccessibleName(/^1行1列、メモ 3/)
    await cellJa(page, 1, 2).click()
    await page.keyboard.press('3')
    await expect(cellJa(page, 1, 2)).toHaveAccessibleName('1行2列、入力 3')
    await expect(cellJa(page, 1, 1)).not.toHaveAccessibleName(/メモ 3/)
    await undo.click()
    await expect(cellJa(page, 1, 1)).toHaveAccessibleName(/^1行1列、メモ 3/)
    await redo.click()
    await expect(cellJa(page, 1, 1)).not.toHaveAccessibleName(/メモ 3/)
    await saved(page)

    // Reopen offline: language, settings, board and history are restored.
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    await expect(cellJa(page, 1, 2)).toHaveAccessibleName('1行2列、入力 3')
    await expect(cellJa(page, 2, 2)).toHaveAccessibleName(/自動候補 2、6、7$/)
    await undo.click()
    await expect(cellJa(page, 1, 1)).toHaveAccessibleName(/^1行1列、メモ 3/)
    await redo.click()
    await expect(redo).toHaveAttribute('aria-disabled', 'true')
    await saved(page)

    // Online again: an explicit update saves first; the other tab is not reloaded.
    await context.setOffline(false)
    const second = await context.newPage()
    await second.goto('/sudoku/')
    await expect(cellJa(second, 1, 2)).toHaveAccessibleName(/^1行2列、入力 3/)
    expect((await request.post('/__test_switch')).status()).toBe(204)
    await page.getByRole('button', { name: 'アップデートを確認' }).click()
    await page.getByRole('button', { name: '今すぐアップデート' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-build', 'b')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    await expect(cellJa(page, 1, 2)).toHaveAccessibleName(/^1行2列、入力 3/)
    await expect(undo).toHaveAttribute('aria-disabled', 'false')
    await expect(second.locator('html')).toHaveAttribute('data-build', 'a')
    await expect(
      second.getByRole('button', { name: '今すぐアップデート' }),
    ).toBeVisible()

    // A newer edit in the updated tab makes the old tab stale, not destructive.
    await cellJa(page, 1, 5).click()
    await page.keyboard.press('7')
    await saved(page)
    await cellJa(second, 1, 1).click()
    await second.keyboard.press('5')
    await expect(second.locator('#storage-status')).toContainText(
      'このゲームは別のタブで変更された',
    )
    await expect(
      second
        .locator('#storage')
        .getByRole('button', { name: 'JSONを書き出す' }),
    ).toBeVisible()
    await page.reload()
    await expect(cellJa(page, 1, 5)).toHaveAccessibleName(/^1行5列、入力 7/)
    await expect(cellJa(page, 1, 1)).not.toHaveAccessibleName(/入力 5/)

    // Gameplay used no backend or third-party requests.
    const outside = requests.filter(
      (url) => !url.startsWith(`${origin}/sudoku/`) && !url.startsWith('blob:'),
    )
    expect(outside).toEqual([])
  })

  test.describe('in Korean', () => {
    test.use({ locale: 'ko-KR' })

    test('shortcuts follow the physical key under a Hangul or kana input source', async ({
      page,
    }) => {
      await page.goto('/sudoku/')
      const dialog = page.getByRole('dialog', { name: '새 게임' })
      await dialog
        .getByRole('combobox', { name: '난이도' })
        .selectOption('normal')
      await dialog.getByRole('button', { name: '시작하기' }).click()
      await expect(dialog).toBeHidden()
      const target = page.getByRole('gridcell', { name: /^1행 2열,/ })
      await target.click()
      const press = (key: string, code: string) =>
        target.dispatchEvent('keydown', { key, code, bubbles: true })
      await press('ㅡ', 'KeyM') // M: Memo mode
      await expect(
        page.getByRole('button', { name: '메모', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true')
      await press('５', 'Digit5') // full-width 5 from a kana input source
      await expect(target).toHaveAccessibleName('1행 2열, 메모 5')
      await press('ㅕ', 'KeyU') // U: undo
      await expect(target).toHaveAccessibleName('1행 2열, 빈칸')
      await press('ㅛ', 'KeyY') // Y: redo
      await expect(target).toHaveAccessibleName('1행 2열, 메모 5')
      await press('ㅗ', 'KeyH') // H: hint
      await expect(page.getByRole('region', { name: '힌트' })).toBeVisible()
      // Characters typed during composition are still ignored.
      await page
        .getByRole('region', { name: '힌트' })
        .getByRole('button', { name: '힌트 닫기' })
        .click()
      await target.dispatchEvent('keydown', {
        key: 'ㅕ',
        code: 'KeyU',
        isComposing: true,
        bubbles: true,
      })
      await expect(target).toHaveAccessibleName('1행 2열, 메모 5')
    })

    test('an imported save with a proof is played offline, undone and restored', async ({
      context,
      page,
    }) => {
      await page.goto('/sudoku/')
      await controlled(page)
      await context.setOffline(true)
      await page.reload()
      const givens = Array.from({ length: 9 }, (_, row) =>
        Array.from(pointing.slice(row * 9, row * 9 + 9)),
      )
      const cells: (number | number[])[][] = givens.map((row) =>
        row.map((digit) => (digit ? digit : [])),
      )
      cells[0][1] = [5, 3] // contradicts the saved proof; kept exactly
      const dialog = page.getByRole('dialog', { name: '새 게임' })
      await dialog.getByRole('button', { name: '저장 파일 가져오기' }).click()
      await dialog.getByLabel('저장 파일').setInputFiles({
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
            eliminations: [
              {
                technique: 'pointing',
                evidence: {
                  kind: 'locked-candidate',
                  source: 21,
                  target: 10,
                  cells: [28, 37],
                  digit: 5,
                },
                targets: [0, 1, 2].map((row) => ({
                  cell: { row, col: 1 },
                  digit: 5,
                })),
              },
            ],
          }),
        ),
      })
      await dialog.getByRole('button', { name: '파일 가져오기' }).click()
      await expect(dialog).toBeHidden()

      // The imported proof is active: the next step is no longer Pointing.
      const cellKo = (row: number, column: number) =>
        page.getByRole('gridcell', {
          name: new RegExp(`^${row}행 ${column}열,`),
        })
      await expect(cellKo(1, 2)).toHaveAccessibleName('1행 2열, 메모 3, 5')
      await cellKo(1, 2).click()
      for (let stage = 0; stage < 5; stage++) await page.keyboard.press('h')
      const hint = page.getByRole('region', { name: '힌트' })
      await expect(
        hint.getByRole('heading', { name: '히든 싱글 (Hidden Single)' }),
      ).toBeVisible()
      await expect(hint).toContainText('3행 7열에 5를 놓으세요.')
      await hint.getByRole('button', { name: '적용', exact: true }).click()
      await expect(cellKo(3, 7)).toHaveAccessibleName('3행 7열, 입력 5')
      await page.getByRole('button', { name: '실행 취소', exact: true }).click()
      await expect(cellKo(3, 7)).toHaveAccessibleName('3행 7열, 빈칸')
      await page.getByRole('button', { name: '다시 실행', exact: true }).click()
      await saved(page)

      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
      await expect(cellKo(3, 7)).toHaveAccessibleName('3행 7열, 입력 5')
      await expect(cellKo(1, 2)).toHaveAccessibleName('1행 2열, 메모 3, 5')
      await page.getByRole('button', { name: '실행 취소', exact: true }).click()
      await cellKo(1, 2).click()
      await page.keyboard.press('h')
      // Restored proof: still Hidden Single, not Pointing again.
      await expect(
        hint.getByRole('heading', { name: '히든 싱글 (Hidden Single)' }),
      ).toBeVisible()
    })
  })
})

/*
 * Platform fonts differ (Linux CI uses wider DejaVu Sans), so force a wide
 * font and extra spacing: longer text must wrap, never widen the page or
 * move the board.
 */
for (const width of [320, 390]) {
  test.describe(`wide text at ${width}px`, () => {
    test.use({
      viewport: { width, height: 720 },
      hasTouch: true,
      isMobile: true,
    })

    test('keeps the page within the viewport and the board fixed', async ({
      page,
    }) => {
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          const style = document.createElement('style')
          style.textContent = `:root, button, input, select, textarea {
            font-family: Verdana, 'DejaVu Sans', sans-serif !important;
            letter-spacing: 0.05em !important;
          }`
          document.head.append(style)
        })
      })
      const fits = async () => {
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width)
        for (const name of ['New Game', 'More']) {
          const box = (await page
            .getByRole('button', { name, exact: true })
            .boundingBox())!
          expect(box.x).toBeGreaterThanOrEqual(0)
          expect(box.x + box.width).toBeLessThanOrEqual(width)
        }
      }
      await page.goto('/sudoku/')
      const dialog = newGameDialog(page)
      await expect(dialog).toBeVisible()
      await fits()
      await dialog.getByRole('button', { name: 'Start puzzle' }).tap()
      await expect(dialog).toBeHidden()
      await fits()
      const grid = page.getByRole('grid', { name: 'Sudoku board' })
      // Document coordinates: focus may scroll the page, layout must not move.
      const board = () =>
        grid.evaluate((element) => {
          const box = element.getBoundingClientRect()
          return {
            x: box.left + window.scrollX,
            y: box.top + window.scrollY,
            width: box.width,
            height: box.height,
          }
        })
      const start = await board()
      expect(start.x + start.width).toBeLessThanOrEqual(width)

      await cell(page, 1, 2).tap()
      await page.getByRole('button', { name: 'Hint', exact: true }).tap()
      const next = page.getByRole('button', { name: 'Next hint' })
      for (let stage = 0; stage < 4; stage++) await next.tap()
      await expect(
        page.getByRole('button', { name: 'Apply', exact: true }),
      ).toBeVisible()
      await fits()
      expect(await board()).toEqual(start)
      await page.getByRole('button', { name: 'Close hint' }).tap()

      await page.getByRole('button', { name: 'More', exact: true }).tap()
      await page.getByRole('button', { name: 'Settings', exact: true }).tap()
      const settings = page.getByRole('dialog', { name: 'Settings' })
      const labels = settings.getByRole('checkbox', {
        name: 'Show board coordinates',
      })
      for (const show of [true, false]) {
        await labels.setChecked(show)
        expect(await settings.evaluate((el) => el.scrollWidth)).toBe(
          await settings.evaluate((el) => el.clientWidth),
        )
        await fits()
        expect(await board()).toEqual(start)
      }
    })
  })
}
