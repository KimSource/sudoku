import type { Messages } from './messages'

/** Japanese: です・ます調 for sentences, concise labels for controls. */
export const ja: Messages = {
  title: '数独',
  board: '数独の盤面',
  instructions: 'マスを選んでから、数字またはメモを入力してください。',
  keypad: '数字キーパッド',
  mode: '入力モード',
  number: '数字',
  memo: 'メモ',
  erase: '消去',
  undo: '元に戻す',
  redo: 'やり直す',
  more: 'その他',
  exportJson: 'JSONを書き出す',
  close: '閉じる',
  newGame: {
    title: '新しいゲーム',
    cancel: 'キャンセル',
    noPuzzle: '「新しいゲーム」を選んで数独を始めましょう。',
    difficulty: '難易度',
    difficulties: {
      easy: 'かんたん',
      normal: 'ふつう',
      hard: 'むずかしい',
      unclassified: '未分類',
    },
    example: '例題',
    exampleName: (number) => `例題 ${number}`,
    start: '開始',
    preparing: '問題を準備しています',
    validating: '問題をチェックしています',
    failure:
      '問題を準備できませんでした。別の例題を選ぶか、もう一度お試しください。',
    validationFailure:
      '問題をチェックできませんでした。もう一度お試しください。',
    direct: '問題を入力',
    paste: '問題を貼り付け',
    back: '戻る',
    validate: '問題をチェック',
    editorGrid: '問題入力用の盤面',
    editorInstruction:
      'マスを選んでから、初期配置の数字を入力または消去してください。',
    pasteInput: '問題テキスト',
    pasteInstruction:
      '1〜9の数字で81マスを入力してください。空きマスは0またはドット（.）で表します。空白と改行も使えます。',
    invalidCharacter: '使える文字は1〜9、0、ドット、空白だけです。',
    invalidLength: (count) =>
      `ちょうど81マスを入力してください。現在は${count}マスです。`,
    invalid: '同じ行・列・ブロックに重複した数字があります。',
    noSolution:
      'この問題には解がありません。初期配置の数字を確認して、もう一度お試しください。',
    multiple:
      'この問題には複数の解があります。初期配置の数字を追加または修正して、もう一度お試しください。',
    importSave: 'セーブファイルを読み込む',
    importInstruction:
      'このアプリで書き出したJSONセーブファイルを選んでください。ファイルはこの端末内で読み込まれ、アップロードされません。',
    saveFile: 'セーブファイル',
    importFile: 'ファイルを読み込む',
    checkingFile: 'セーブファイルをチェックしています',
    chooseFile: '読み込むセーブファイルを選んでください。',
    saveProblems: {
      'too-large':
        'ファイルが大きすぎるため、数独のセーブファイルではありません。',
      syntax: '有効なJSONファイルではありません。',
      format: '数独のセーブファイルではありません。',
      version: 'このバージョンのセーブファイルには対応していません。',
      structure:
        'セーブファイルが壊れているか、許容範囲外の値が含まれています。',
      'givens-mismatch':
        'セーブファイルの数字が、元の問題の初期配置と一致しません。',
    },
    importInvalid:
      'セーブファイルの元の問題で、同じ行・列・ブロックに重複した数字があります。',
    importNoSolution: 'セーブファイルの元の問題には解がありません。',
    importMultiple: 'セーブファイルの元の問題には複数の解があります。',
    importFailure:
      'セーブファイルをチェックできませんでした。もう一度お試しください。',
    recover:
      'このファイルの問題・数字・メモは有効ですが、論理的な候補除外の記録を盤面で検証できませんでした。',
    recoverQuestion:
      '候補除外の記録をすべてリセットして読み込みますか？数字とメモは保存されたとおりに保持されます。',
    resetRecords: '記録をリセットして読み込む',
    confirm: '現在の問題と、元に戻す・やり直しの履歴を置き換えますか？',
    replace: 'ゲームを置き換える',
    complete: '完成しました！',
  },
  settings: {
    title: '設定',
    general: '一般',
    assist: 'アシスト',
    language: '言語',
    languages: { en: 'English', ko: '한국어', ja: '日本語' },
    coordinateNotation: '座標表記',
    notation: {
      natural: '標準（4行2列）',
      r1c1: 'R1C1（R4C2）',
      excel: 'Excel（B4）',
    },
    showCoordinates: '盤面の座標を表示',
    theme: 'テーマ',
    themes: { light: 'ライト', dark: 'ダーク', system: 'システム' },
    preset: 'アシストのプリセット',
    presets: {
      none: 'なし',
      weak: '弱',
      medium: '中',
      strong: '強',
      custom: 'カスタム',
    },
    options: {
      selectedPeers: '選択したマスの行・列・ブロックを強調',
      sameNumber: '同じ数字を強調',
      sameCandidate: '同じ候補とメモを強調',
      duplicateNumbers: '重複した数字を強調',
      conflictingNotes: '直接矛盾するメモを強調',
      automaticCandidates: '候補を自動表示',
      autoCleanNotes: '数字の入力時に矛盾するメモを消去',
      wrongAnswer: '正解と異なる入力に印を付ける',
    },
  },
  shortcuts: {
    title: 'キーボードショートカット',
    bindings: [
      ['矢印キーまたはWASD', '選択を移動'],
      ['1〜9またはテンキー', '数字またはメモを入力'],
      ['BackspaceまたはDelete', '選択したマスを消去'],
      ['M', '数字／メモモードを切り替え'],
      ['UまたはCtrl/Cmd+Z', '元に戻す'],
      ['Y、Ctrl/Cmd+Shift+Z、またはCtrl+Y', 'やり直す'],
      ['H', 'ヒントを開く・次へ進む'],
      ['Shift+/（?）', 'キーボードショートカットを開く'],
      ['Esc', 'ダイアログを閉じる'],
    ],
  },
  cell: {
    coordinate: (row, column) => `${row}行${column}列`,
    at: (coordinate, content) => `${coordinate}、${content}`,
    given: (digit) => `初期配置 ${digit}`,
    number: (digit) => `入力 ${digit}`,
    notes: (digits) => `メモ ${digits.join('、')}`,
    empty: '空き',
    automatic: (digits) => `自動候補 ${digits}`,
    conflictingNotes: (digits) => `直接矛盾するメモ ${digits}`,
    duplicate: '重複した数字',
    answerMismatch: '正解と異なる',
    withDetails: (content, details) => `${content}。${details.join('。')}`,
  },
  hint: {
    title: 'ヒント',
    next: '次のヒント',
    apply: '適用',
    directPlay: '盤面に戻る',
    directPlayDescription: 'ヒントの印を盤面に残します。',
    close: 'ヒントを閉じる',
    technique: {
      'full-house': 'フルハウス（Full House）',
      'hidden-single': 'ヒドゥンシングル（Hidden Single）',
      'naked-single': 'ネイキッドシングル（Naked Single）',
      pointing: 'ポインティング（Pointing）',
      claiming: 'クレーミング（Claiming）',
      'naked-pair': 'ネイキッドペア（Naked Pair）',
    },
    coordinate: (row, column) => `${row}行${column}列`,
    row: (label) => `${label}行`,
    column: (label) => `${label}列`,
    block: (number) => `ブロック${number}`,
    look: (units) => `${units}に注目してください。`,
    evidence: (digits, cells) => `${cells}の候補${digits}に注目してください。`,
    fullHouse: (unit, cell, digit) =>
      `${unit}の空きマスは${cell}だけで、足りない数字は${digit}だけです。`,
    hiddenSingle: (unit, cell, digit) =>
      `${unit}で${digit}が入るマスは${cell}だけです。`,
    nakedSingle: (cell, digit) => `${cell}に残っている候補は${digit}だけです。`,
    lockedCandidate: (source, target, digit) =>
      `${source}で${digit}が入るマスはすべて${target}にあります。そのどれかに必ず${digit}が入るので、${target}の残りのマスから${digit}を除外できます。`,
    nakedPair: (unit, cells, digits) =>
      `${unit}の${cells}には${digits}しか入りません。この2つの数字がこの2マスを占めるので、${unit}の他のマスからこれらの数字を除外できます。`,
    place: (digit, cell) => `${cell}に${digit}を置きます。`,
    remove: (digit, cells) => `${cells}から${digit}を除外します。`,
    evidenceCandidate: (digits) => `ヒントの根拠 ${digits}`,
    placeCandidate: (digits) => `ヒントの提案：${digits}を置く`,
    removeCandidate: (digits) => `ヒントの提案：${digits}を除外`,
    readyToApply: '適用できます。',
    conflict: (unit, digit, cells) =>
      `${unit}に${digit}が複数あります（${cells}）。重複を消すとヒントを表示できます。`,
    emptyCandidate: (cell) =>
      `${cell}に入る数字がありません。同じ行・列・ブロックの入力を確認してください。`,
    missingDigit: (unit, digit) =>
      `${unit}に${digit}が入るマスがありません。この周辺の入力を確認してください。`,
    noSolution: '現在の入力では解がありません。入力を確認してください。',
    complete: '盤面は完成しています。',
    unsupported:
      '使えるテクニックでは、この盤面の論理的なヒントが見つかりませんでした。',
    stale:
      '盤面が変わりました。このヒントを閉じて、もう一度ヒントを開いてください。',
  },
  storage: {
    loading: '保存したゲームを読み込んでいます…',
    unavailable:
      '端末のストレージを利用できません。このタブの進行状況は保存されません。',
    restoreFailed:
      'この端末に保存されたゲームを復元できませんでした。新しいゲームを開始するか読み込むまで、そのまま保持されます。',
    settingsFailed:
      '保存された設定を読み込めなかったため、既定の設定を使用しています。設定を変更すると置き換えられます。',
    failed:
      '進行状況をこの端末に保存できませんでした。このタブには残っており、保存を再試行します。「JSONを書き出す」でコピーを残してください。',
    conflict:
      'このゲームは別のタブで変更されたため、このタブの変更は保存されなくなりました。「JSONを書き出す」で残してから再読み込みし、保存済みのゲームを続けてください。',
  },
  update: {
    check: 'アップデートを確認',
    prompt: 'アプリのアップデート',
    available: '新しいバージョンがあります。',
    apply: '今すぐアップデート',
    later: 'あとで',
    ready: 'アップデートの準備ができました。',
    offlineUnavailable:
      'オフライン用の準備ができませんでした。オンラインでもう一度お試しください。',
    offlineReady: 'オフラインで使用できます。',
    checking: 'アップデートを確認しています…',
    noUpdate: 'アップデートはありません。',
    checkFailed:
      'アップデートを確認できませんでした。オンラインでもう一度お試しください。',
    postponed:
      'アップデートを延期しました。あとで「アップデートを確認」から適用できます。',
    applying: 'アップデートを適用しています…',
    saving: 'アップデートの前にゲームを保存しています…',
    saveFailed:
      'ゲームをこの端末に保存できなかったため、アップデートを適用しませんでした。もう一度お試しください。',
  },
}
