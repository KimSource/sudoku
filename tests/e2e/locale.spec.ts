import { expect, test, type Page } from '@playwright/test'
import { saved } from './persisted-game'

const text = {
  en: {
    newGame: 'New Game',
    difficulty: 'Difficulty',
    example: 'Example puzzle',
    start: 'Start puzzle',
    cell: (row: number, column: number) => `Row ${row}, column ${column},`,
    title: 'Sudoku',
  },
  ko: {
    newGame: '새 게임',
    difficulty: '난이도',
    example: '예제 문제',
    start: '시작하기',
    cell: (row: number, column: number) => `${row}행 ${column}열,`,
    title: '스도쿠',
  },
  ja: {
    newGame: '新しいゲーム',
    difficulty: '難易度',
    example: '例題',
    start: '開始',
    cell: (row: number, column: number) => `${row}行${column}列、`,
    title: '数独',
  },
} as const
type Language = keyof typeof text

function cell(page: Page, language: Language, row: number, column: number) {
  const prefix = text[language].cell(row, column)
  return page.getByRole('gridcell', {
    name: new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
  })
}

async function startPointing(page: Page, language: Language) {
  const dialog = page.getByRole('dialog', { name: text[language].newGame })
  await dialog
    .getByRole('combobox', { name: text[language].difficulty })
    .selectOption('normal')
  await dialog
    .getByRole('combobox', { name: text[language].example })
    .selectOption('0')
  await dialog.getByRole('button', { name: text[language].start }).click()
  await expect(dialog).toBeHidden()
}

async function openSettings(page: Page, more: string, title: string) {
  await page.getByRole('button', { name: more, exact: true }).click()
  await page.getByRole('button', { name: title, exact: true }).click()
  return page.getByRole('dialog', { name: title })
}

async function noHorizontalOverflow(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true)
}

async function readGameRevision(page: Page) {
  return page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const opening = indexedDB.open('sudoku-learning-game', 1)
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const db = opening.result
          const get = db
            .transaction('device-state')
            .objectStore('device-state')
            .get('active-game')
          get.onsuccess = () => {
            db.close()
            resolve((get.result as { revision?: number } | undefined)?.revision)
          }
        }
      }),
  )
}

test.describe('Korean browser', () => {
  test.use({ locale: 'ko-KR' })

  test('opens in Korean with localized board names and hint steps', async ({
    page,
  }) => {
    await page.goto('/sudoku/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
    await expect(page).toHaveTitle('스도쿠')
    await expect(page.getByRole('heading', { name: '스도쿠' })).toBeVisible()
    await startPointing(page, 'ko')
    await expect(page.locator('#game-difficulty')).toHaveText('보통')
    await expect(page.getByRole('grid', { name: '스도쿠 보드' })).toBeVisible()
    await expect(cell(page, 'ko', 1, 3)).toHaveAccessibleName(
      '1행 3열, 주어진 숫자 4',
    )
    await cell(page, 'ko', 1, 2).click()
    await page.getByRole('button', { name: '메모', exact: true }).click()
    await page.keyboard.press('5')
    await expect(cell(page, 'ko', 1, 2)).toHaveAccessibleName('1행 2열, 메모 5')

    await page.getByRole('button', { name: '힌트', exact: true }).click()
    const hint = page.getByRole('region', { name: '힌트' })
    await expect(
      hint.getByRole('heading', { name: '포인팅 (Pointing)' }),
    ).toBeVisible()
    for (let stage = 0; stage < 4; stage++)
      await hint.getByRole('button', { name: '다음 힌트' }).click()
    await expect(hint).toContainText('4번 블록 및 2열을 살펴보세요.')
    await expect(hint).toContainText(
      '1행 2열, 2행 2열 및 3행 2열에서 5를 제거하세요.',
    )
    await hint.getByRole('button', { name: '적용', exact: true }).click()
    await expect(cell(page, 'ko', 1, 2)).toHaveAccessibleName('1행 2열, 빈칸')

    const settings = await openSettings(page, '더보기', '설정')
    await expect(settings.getByRole('combobox', { name: '언어' })).toHaveValue(
      'ko',
    )
    await settings
      .getByRole('combobox', { name: '좌표 표기' })
      .selectOption('excel')
    await settings.getByRole('checkbox', { name: '보드 좌표 표시' }).check()
    await settings.getByRole('button', { name: '닫기' }).click()
    await expect(
      page.getByRole('gridcell', { name: /^C1, 주어진 숫자 4/ }),
    ).toBeVisible()
    await expect(page.locator('.board-column-axis span').nth(2)).toHaveText('C')
  })
})

test.describe('Japanese browser', () => {
  test.use({ locale: 'ja-JP' })

  test('opens in Japanese, including help, import errors and settings', async ({
    page,
  }) => {
    await page.goto('/sudoku/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    await expect(page).toHaveTitle('数独')
    const dialog = page.getByRole('dialog', { name: '新しいゲーム' })
    await dialog
      .getByRole('button', { name: 'セーブファイルを読み込む' })
      .click()
    await dialog.getByRole('button', { name: 'ファイルを読み込む' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(
      '読み込むセーブファイルを選んでください。',
    )
    await dialog.getByLabel('セーブファイル').setInputFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: (
        globalThis as unknown as { Buffer: { from(text: string): never } }
      ).Buffer.from('{'),
    })
    await dialog.getByRole('button', { name: 'ファイルを読み込む' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(
      '有効なJSONファイルではありません。',
    )
    await dialog.getByRole('button', { name: '戻る', exact: true }).click()
    await startPointing(page, 'ja')
    await expect(page.locator('#game-difficulty')).toHaveText('ふつう')
    await expect(cell(page, 'ja', 1, 3)).toHaveAccessibleName(
      '1行3列、初期配置 4',
    )

    await page.getByRole('button', { name: 'その他', exact: true }).click()
    await page
      .getByRole('button', { name: 'キーボードショートカット', exact: true })
      .click()
    const help = page.getByRole('dialog', { name: 'キーボードショートカット' })
    await expect(help).toContainText('矢印キーまたはWASD')
    await help.getByRole('button', { name: '閉じる' }).click()

    const settings = await openSettings(page, 'その他', '設定')
    await settings
      .getByRole('combobox', { name: '座標表記' })
      .selectOption('r1c1')
    await settings.getByRole('button', { name: '閉じる' }).click()
    await expect(
      page.getByRole('gridcell', { name: /^R1C3、初期配置 4$/ }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'ヒント', exact: true }).click()
    const hint = page.getByRole('region', { name: 'ヒント' })
    await hint.getByRole('button', { name: '次のヒント' }).click()
    await hint.getByRole('button', { name: '次のヒント' }).click()
    await expect(hint).toContainText('R4C2、R5C2の候補5に注目してください。')
  })
})

test('switches language live without touching the game, history, selection, mode or hint', async ({
  page,
}) => {
  await page.goto('/sudoku/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await startPointing(page, 'en')
  await cell(page, 'en', 1, 2).click()
  await page.keyboard.press('m')
  await page.keyboard.press('5')
  await page.keyboard.press('m')
  await cell(page, 'en', 7, 1).click()
  await page.keyboard.press('8')
  await page.keyboard.press('u')
  // Back to R1C2 in Memo mode, with the 8 on the redo stack.
  await cell(page, 'en', 1, 2).click()
  await page.keyboard.press('m')
  await saved(page)
  const revision = await readGameRevision(page)

  // Leave the hint at stage 3 with play controls visible and R1C2 selected.
  await page.keyboard.press('h')
  await page.keyboard.press('h')
  await page.keyboard.press('h')
  const hintEn = page.getByRole('region', { name: 'Hint' })
  await expect(hintEn).toContainText('Look for 5 in row 4 column 2')

  const settings = await openSettings(page, 'More', 'Settings')
  await settings.getByRole('combobox', { name: 'Language' }).selectOption('ja')
  const settingsJa = page.getByRole('dialog', { name: '設定' })
  await expect(settingsJa.getByRole('heading', { name: '設定' })).toBeVisible()
  await expect(settingsJa.getByRole('combobox', { name: '言語' })).toHaveValue(
    'ja',
  )
  await settingsJa.getByRole('button', { name: '閉じる' }).click()
  await saved(page)

  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  await expect(page).toHaveTitle('数独')
  const hint = page.getByRole('region', { name: 'ヒント' })
  await expect(hint.getByRole('heading', { level: 3 })).toHaveText(
    'ポインティング（Pointing）',
  )
  await expect(hint).toContainText('ブロック4、2列に注目してください。')
  await expect(hint).toContainText('4行2列、5行2列の候補5に注目してください。')
  await expect(hint.getByRole('button', { name: '次のヒント' })).toBeVisible()
  await expect(page.locator('.hint-evidence')).toHaveCount(2)
  await expect(cell(page, 'ja', 1, 2)).toHaveAttribute('aria-selected', 'true')
  await expect(cell(page, 'ja', 1, 2)).toHaveAccessibleName(/^1行2列、メモ 5/)
  await expect(
    page.getByRole('button', { name: 'メモ', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page.getByRole('button', { name: 'やり直す', exact: true }),
  ).toHaveAttribute('aria-disabled', 'false')
  // Settings were saved; the game record was not rewritten.
  expect(await readGameRevision(page)).toBe(revision)

  await hint.getByRole('button', { name: '次のヒント' }).click()
  await expect(hint).toContainText('1行2列、2行2列、3行2列から5を除外します。')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  await expect(cell(page, 'ja', 1, 2)).toHaveAccessibleName('1行2列、メモ 5')
  await page.getByRole('button', { name: 'やり直す', exact: true }).click()
  await expect(cell(page, 'ja', 7, 1)).toHaveAccessibleName('7行1列、入力 8')

  const back = await openSettings(page, 'その他', '設定')
  await back.getByRole('combobox', { name: '言語' }).selectOption('en')
  await page
    .getByRole('dialog', { name: 'Settings' })
    .getByRole('button', { name: 'Close' })
    .click()
  await expect(cell(page, 'en', 7, 1)).toHaveAccessibleName(
    'Row 7, column 1, entered 8',
  )
  await expect(page).toHaveTitle('Sudoku')
})

test.describe('v1 settings from before languages', () => {
  test.use({ locale: 'ja-JP' })

  test('migrate to the browser language and keep the game and other options', async ({
    page,
  }) => {
    await page.goto('/sudoku/')
    await startPointing(page, 'ja')
    await cell(page, 'ja', 1, 1).click()
    await page.keyboard.press('5')
    await saved(page)
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const opening = indexedDB.open('sudoku-learning-game', 1)
          opening.onerror = () => reject(opening.error)
          opening.onsuccess = () => {
            const db = opening.result
            const tx = db.transaction('device-state', 'readwrite')
            tx.objectStore('device-state').put(
              {
                kind: 'sudoku-settings',
                version: 1,
                notation: 'r1c1',
                showCoordinates: true,
                theme: 'dark',
                assist: {
                  selectedPeers: true,
                  sameNumber: true,
                  sameCandidate: true,
                  duplicateNumbers: false,
                  conflictingNotes: false,
                  automaticCandidates: false,
                  autoCleanNotes: false,
                  wrongAnswer: false,
                },
              },
              'settings',
            )
            tx.oncomplete = () => {
              db.close()
              resolve()
            }
          }
        }),
    )
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('#storage-status')).toBeEmpty()
    await expect(
      page.getByRole('gridcell', { name: /^R1C1、入力 5/ }),
    ).toBeVisible()
    const settings = await openSettings(page, 'その他', '設定')
    await expect(settings.getByRole('combobox', { name: '言語' })).toHaveValue(
      'ja',
    )
    await expect(
      settings.getByRole('combobox', { name: 'アシストのプリセット' }),
    ).toHaveValue('weak')
  })
})

test.describe('storage and update messages', () => {
  test.use({ locale: 'ko-KR' })
  test.beforeEach(async ({ request }) => {
    expect((await request.post('/__test_reset')).status()).toBe(204)
  })

  test('follow the language, including a blocked update, and keep progress', async ({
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
          throw new DOMException(
            'Simulated quota failure',
            'QuotaExceededError',
          )
        return put.apply(this, args)
      }
    })
    await page.goto('/sudoku/')
    await startPointing(page, 'ko')
    await expect
      .poll(() =>
        page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
      )
      .toBe(true)
    await saved(page)
    await page.evaluate(
      () => (document.documentElement.dataset.failWrites = '1'),
    )
    await cell(page, 'ko', 1, 1).click()
    await page.keyboard.press('5')
    const storage = page.locator('#storage-status')
    await expect(storage).toHaveText(
      '진행 상황을 이 기기에 저장하지 못했습니다. 이 탭에 남아 있으며 저장을 다시 시도합니다. JSON 내보내기로 사본을 보관하세요.',
    )

    expect((await request.post('/__test_switch')).status()).toBe(204)
    await page.getByRole('button', { name: '업데이트 확인' }).click()
    await page.getByRole('button', { name: '지금 업데이트' }).click()
    const status = page.locator('#pwa-status')
    await expect(status).toHaveText(
      '게임을 이 기기에 저장하지 못해 업데이트를 적용하지 않았습니다. 다시 시도하세요.',
    )
    await expect(page.locator('html')).toHaveAttribute('data-build', 'a')

    // Switching language re-renders the current status messages in place.
    const settings = await openSettings(page, '더보기', '설정')
    await settings.getByRole('combobox', { name: '언어' }).selectOption('en')
    await page
      .getByRole('dialog', { name: 'Settings' })
      .getByRole('button', { name: 'Close' })
      .click()
    await expect(status).toHaveText(
      'The update was not applied because your game could not be saved on this device. Try again.',
    )
    await expect(storage).toContainText('Progress could not be saved')
    await expect(page.getByRole('button', { name: 'Update now' })).toBeEnabled()

    await page.evaluate(
      () => delete document.documentElement.dataset.failWrites,
    )
    await page.getByRole('button', { name: 'Update now' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-build', 'b')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(cell(page, 'en', 1, 1)).toHaveAccessibleName(
      /^Row 1, column 1, entered 5/,
    )
  })
})

for (const language of ['en', 'ko', 'ja'] as const) {
  test.describe(`offline in ${language}`, () => {
    test.use({ locale: { en: 'en-US', ko: 'ko-KR', ja: 'ja-JP' }[language] })

    test('reopens offline and plays a hint in the browser language', async ({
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
      await expect(reopened).toHaveTitle(text[language].title)
      await startPointing(reopened, language)
      await cell(reopened, language, 1, 2).click()
      await reopened.keyboard.press('h')
      await expect(reopened.locator('#hint-panel h3')).toContainText('Pointing')
    })
  })
}

for (const width of [320, 390]) {
  for (const language of ['ko', 'ja'] as const) {
    test.describe(`${language} at ${width}px`, () => {
      test.use({
        locale: language === 'ko' ? 'ko-KR' : 'ja-JP',
        viewport: { width, height: 720 },
        hasTouch: true,
        isMobile: true,
      })

      test('fits dialogs, the board and the hint without horizontal overflow', async ({
        page,
      }) => {
        await page.goto('/sudoku/')
        const dialog = page.getByRole('dialog', {
          name: text[language].newGame,
        })
        await expect(dialog).toBeVisible()
        expect(await dialog.evaluate((el) => el.scrollWidth)).toBe(
          await dialog.evaluate((el) => el.clientWidth),
        )
        await noHorizontalOverflow(page)
        await startPointing(page, language)
        await noHorizontalOverflow(page)
        await cell(page, language, 1, 2).tap()
        await page
          .getByRole('button', {
            name: language === 'ko' ? '힌트' : 'ヒント',
            exact: true,
          })
          .tap()
        const hint = page.getByRole('region', {
          name: language === 'ko' ? '힌트' : 'ヒント',
        })
        const next = hint.getByRole('button', {
          name: language === 'ko' ? '다음 힌트' : '次のヒント',
        })
        for (let stage = 0; stage < 4; stage++) await next.tap()
        await noHorizontalOverflow(page)
        const settings = await openSettings(
          page,
          language === 'ko' ? '더보기' : 'その他',
          language === 'ko' ? '설정' : '設定',
        )
        expect(await settings.evaluate((el) => el.scrollWidth)).toBe(
          await settings.evaluate((el) => el.clientWidth),
        )
        await noHorizontalOverflow(page)
      })
    })
  }
}
