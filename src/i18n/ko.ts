import type { Messages } from './messages'

/*
 * Korean particles (을/를, 이/가) depend on whether the preceding word ends in
 * a final consonant. Values here end in a Hangul syllable (행, 열, 블록) or a
 * digit read in Sino-Korean (영 일 이 삼 사 오 육 칠 팔 구).
 */
const DIGIT_FINAL = [
  true, // 영
  true, // 일
  false, // 이
  true, // 삼
  false, // 사
  false, // 오
  true, // 육
  true, // 칠
  true, // 팔
  false, // 구
]

function hasFinalConsonant(word: string): boolean {
  const last = word.trim().slice(-1)
  if (/^\d$/.test(last)) return DIGIT_FINAL[Number(last)]
  const code = last.charCodeAt(0)
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0
  return false
}

/** Object particle: "5를", "3을", "2열을". */
const object = (word: string | number) =>
  `${word}${hasFinalConsonant(String(word)) ? '을' : '를'}`
/** Subject particle: "5가", "3이". */
const subject = (word: string | number) =>
  `${word}${hasFinalConsonant(String(word)) ? '이' : '가'}`

/** Korean: polite 존댓말 for sentences, concise noun phrases for controls. */
export const ko: Messages = {
  title: '스도쿠',
  board: '스도쿠 보드',
  instructions: '칸을 선택한 뒤 숫자나 메모를 입력하세요.',
  keypad: '숫자 키패드',
  mode: '입력 모드',
  number: '숫자',
  memo: '메모',
  erase: '지우기',
  undo: '실행 취소',
  redo: '다시 실행',
  more: '더보기',
  exportJson: 'JSON 내보내기',
  close: '닫기',
  newGame: {
    title: '새 게임',
    cancel: '취소',
    noPuzzle: '새 게임을 눌러 스도쿠를 시작하세요.',
    difficulty: '난이도',
    difficulties: {
      easy: '쉬움',
      normal: '보통',
      hard: '어려움',
      unclassified: '미분류',
    },
    example: '예제 문제',
    exampleName: (number) => `예제 ${number}`,
    start: '시작하기',
    preparing: '문제를 준비하는 중',
    validating: '문제를 검사하는 중',
    failure:
      '문제를 준비하지 못했습니다. 다른 예제를 고르거나 다시 시도하세요.',
    validationFailure: '문제를 검사하지 못했습니다. 다시 시도하세요.',
    direct: '직접 입력',
    paste: '문제 붙여넣기',
    back: '뒤로',
    validate: '문제 검사',
    editorGrid: '문제 입력 보드',
    editorInstruction: '칸을 선택한 뒤 주어진 숫자를 입력하거나 지우세요.',
    pasteInput: '문제 텍스트',
    pasteInstruction:
      '숫자 1~9로 81칸을 입력하세요. 빈칸은 0이나 마침표(.)로 표시합니다. 공백과 줄바꿈은 사용할 수 있습니다.',
    invalidCharacter: '숫자 1~9, 0, 마침표, 공백만 사용할 수 있습니다.',
    invalidLength: (count) =>
      `정확히 81칸을 입력하세요. 현재 ${count}칸입니다.`,
    invalid: '같은 행, 열 또는 블록에 중복된 숫자가 있습니다.',
    noSolution:
      '이 문제는 해가 없습니다. 주어진 숫자를 확인한 뒤 다시 시도하세요.',
    multiple:
      '이 문제는 해가 둘 이상입니다. 주어진 숫자를 추가하거나 고친 뒤 다시 시도하세요.',
    importSave: '저장 파일 가져오기',
    importInstruction:
      '이 앱에서 내보낸 JSON 저장 파일을 선택하세요. 파일은 이 기기에서만 읽으며 업로드하지 않습니다.',
    saveFile: '저장 파일',
    importFile: '파일 가져오기',
    checkingFile: '저장 파일을 검사하는 중',
    chooseFile: '가져올 저장 파일을 선택하세요.',
    saveProblems: {
      'too-large': '파일이 너무 커서 스도쿠 저장 파일일 수 없습니다.',
      syntax: '올바른 JSON 파일이 아닙니다.',
      format: '스도쿠 저장 파일이 아닙니다.',
      version: '지원하지 않는 저장 파일 버전입니다.',
      structure: '저장 파일이 손상되었거나 허용 범위를 벗어난 값이 있습니다.',
      'givens-mismatch':
        '저장 파일의 숫자가 원본 문제의 주어진 숫자와 일치하지 않습니다.',
    },
    importInvalid:
      '저장 파일의 원본 문제에서 같은 행, 열 또는 블록에 중복된 숫자가 있습니다.',
    importNoSolution: '저장 파일의 원본 문제는 해가 없습니다.',
    importMultiple: '저장 파일의 원본 문제는 해가 둘 이상입니다.',
    importFailure: '저장 파일을 검사하지 못했습니다. 다시 시도하세요.',
    recover:
      '이 파일의 문제, 숫자, 메모는 올바르지만 논리적 후보 제거 기록을 보드에서 검증하지 못했습니다.',
    recoverQuestion:
      '후보 제거 기록을 모두 초기화하고 가져올까요? 숫자와 메모는 저장된 그대로 유지됩니다.',
    resetRecords: '기록 초기화 후 가져오기',
    confirm: '현재 문제와 실행 취소·다시 실행 기록을 바꿀까요?',
    replace: '게임 바꾸기',
    complete: '완성했습니다!',
  },
  settings: {
    title: '설정',
    general: '일반',
    assist: '어시스트',
    language: '언어',
    languages: { en: 'English', ko: '한국어', ja: '日本語' },
    coordinateNotation: '좌표 표기',
    notation: {
      natural: '기본 (4행 2열)',
      r1c1: 'R1C1 (R4C2)',
      excel: '엑셀 (B4)',
    },
    showCoordinates: '보드 좌표 표시',
    theme: '테마',
    themes: { light: '라이트', dark: '다크', system: '시스템' },
    preset: '어시스트 프리셋',
    presets: {
      none: '없음',
      weak: '약',
      medium: '중',
      strong: '강',
      custom: '사용자 설정',
    },
    options: {
      selectedPeers: '선택한 칸의 행·열·블록 강조',
      sameNumber: '같은 숫자 강조',
      sameCandidate: '같은 후보와 메모 강조',
      duplicateNumbers: '중복 숫자 강조',
      conflictingNotes: '직접 충돌하는 메모 강조',
      automaticCandidates: '자동 후보 표시',
      autoCleanNotes: '숫자 입력 시 충돌하는 메모 지우기',
      wrongAnswer: '정답과 다른 입력 표시',
    },
  },
  shortcuts: {
    title: '단축키',
    bindings: [
      ['방향키 또는 WASD', '선택 칸 이동'],
      ['1–9 또는 숫자 키패드', '숫자 또는 메모 입력'],
      ['Backspace 또는 Delete', '선택 칸 지우기'],
      ['M', '숫자/메모 모드 전환'],
      ['U 또는 Ctrl/Cmd+Z', '실행 취소'],
      ['Y, Ctrl/Cmd+Shift+Z 또는 Ctrl+Y', '다시 실행'],
      ['H', '힌트 열기 또는 다음 단계'],
      ['Shift+/ (?)', '단축키 보기'],
      ['Esc', '대화 상자 닫기'],
    ],
  },
  cell: {
    coordinate: (row, column) => `${row}행 ${column}열`,
    at: (coordinate, content) => `${coordinate}, ${content}`,
    given: (digit) => `주어진 숫자 ${digit}`,
    number: (digit) => `입력 ${digit}`,
    notes: (digits) => `메모 ${digits.join(', ')}`,
    empty: '빈칸',
    automatic: (digits) => `자동 후보 ${digits}`,
    conflictingNotes: (digits) => `직접 충돌하는 메모 ${digits}`,
    duplicate: '중복 숫자',
    answerMismatch: '정답과 다름',
    withDetails: (content, details) => `${content}. ${details.join('. ')}`,
  },
  hint: {
    title: '힌트',
    next: '다음 힌트',
    apply: '적용',
    directPlay: '직접 풀기',
    directPlayDescription: '힌트 표시를 보드에 남겨 둡니다.',
    close: '힌트 닫기',
    technique: {
      'full-house': '풀 하우스 (Full House)',
      'hidden-single': '히든 싱글 (Hidden Single)',
      'naked-single': '네이키드 싱글 (Naked Single)',
      pointing: '포인팅 (Pointing)',
      claiming: '클레이밍 (Claiming)',
      'naked-pair': '네이키드 페어 (Naked Pair)',
    },
    coordinate: (row, column) => `${row}행 ${column}열`,
    row: (label) => `${label}행`,
    column: (label) => `${label}열`,
    block: (number) => `${number}번 블록`,
    look: (units) => `${object(units)} 살펴보세요.`,
    evidence: (digits, cells) => `${cells}에 있는 후보 ${digits}에 주목하세요.`,
    fullHouse: (unit, cell, digit) =>
      `${unit}의 빈칸은 ${cell}뿐이고, 빠진 숫자는 ${digit}뿐입니다.`,
    hiddenSingle: (unit, cell, digit) =>
      `${unit}에서 ${subject(digit)} 들어갈 수 있는 칸은 ${cell}뿐입니다.`,
    nakedSingle: (cell, digit) => `${cell}에 남은 후보는 ${digit}뿐입니다.`,
    lockedCandidate: (source, target, digit) =>
      `${source}에서 ${subject(digit)} 들어갈 수 있는 칸은 모두 ${target}에 있습니다. 그중 한 칸에 반드시 ${subject(digit)} 들어가므로 ${target}의 나머지 칸에서 ${object(digit)} 제거할 수 있습니다.`,
    nakedPair: (unit, cells, digits) =>
      `${unit}의 ${cells}에는 ${digits}만 들어갈 수 있습니다. 이 두 숫자가 두 칸을 차지하므로 ${unit}의 다른 칸에서 이 숫자들을 제거할 수 있습니다.`,
    place: (digit, cell) => `${cell}에 ${object(digit)} 놓으세요.`,
    remove: (digit, cells) => `${cells}에서 ${object(digit)} 제거하세요.`,
    evidenceCandidate: (digits) => `힌트 근거 ${digits}`,
    placeCandidate: (digits) => `힌트 제안: ${digits} 배치`,
    removeCandidate: (digits) => `힌트 제안: ${digits} 제거`,
    readyToApply: '적용할 수 있습니다.',
    conflict: (unit, digit, cells) =>
      `${unit}에 ${subject(digit)} 두 번 이상 있습니다(${cells}). 중복을 지우면 힌트를 받을 수 있습니다.`,
    emptyCandidate: (cell) =>
      `${cell}에 들어갈 수 있는 숫자가 없습니다. 같은 행, 열, 블록의 입력을 확인하세요.`,
    missingDigit: (unit, digit) =>
      `${unit}에 ${subject(digit)} 들어갈 수 있는 칸이 없습니다. 이 주변의 입력을 확인하세요.`,
    noSolution: '현재 입력으로는 해가 없습니다. 입력한 숫자를 확인하세요.',
    complete: '보드가 완성되었습니다.',
    unsupported:
      '사용 가능한 기법으로는 이 보드에서 논리적 힌트를 찾지 못했습니다.',
    stale:
      '보드가 바뀌었습니다. 이 힌트를 닫고 힌트를 다시 열어 새 단계를 확인하세요.',
  },
  storage: {
    loading: '저장된 게임을 불러오는 중…',
    unavailable:
      '기기 저장소를 사용할 수 없습니다. 이 탭의 진행 상황은 저장되지 않습니다.',
    restoreFailed:
      '이 기기에 저장된 게임을 복원하지 못했습니다. 새 게임을 시작하거나 가져오기 전까지 그대로 보관됩니다.',
    settingsFailed:
      '저장된 설정을 읽지 못해 기본값을 사용합니다. 설정을 바꾸면 새로 저장됩니다.',
    failed:
      '진행 상황을 이 기기에 저장하지 못했습니다. 이 탭에 남아 있으며 저장을 다시 시도합니다. JSON 내보내기로 사본을 보관하세요.',
    conflict:
      '다른 탭에서 이 게임이 변경되어 이 탭의 변경 사항은 더 이상 저장되지 않습니다. JSON 내보내기로 보관한 뒤 새로고침하여 저장된 게임을 이어 하세요.',
  },
  update: {
    check: '업데이트 확인',
    prompt: '앱 업데이트',
    available: '새 버전이 있습니다.',
    apply: '지금 업데이트',
    later: '나중에',
    ready: '업데이트 준비가 끝났습니다.',
    offlineUnavailable:
      '오프라인 사용을 준비하지 못했습니다. 온라인에서 다시 시도하세요.',
    offlineReady: '오프라인에서 사용할 수 있습니다.',
    checking: '업데이트 확인 중…',
    noUpdate: '새 업데이트가 없습니다.',
    checkFailed: '업데이트를 확인하지 못했습니다. 온라인에서 다시 시도하세요.',
    postponed: '업데이트를 미뤘습니다. 나중에 업데이트 확인으로 적용하세요.',
    applying: '업데이트 적용 중…',
    saving: '업데이트 전에 게임을 저장하는 중…',
    saveFailed:
      '게임을 이 기기에 저장하지 못해 업데이트를 적용하지 않았습니다. 다시 시도하세요.',
  },
}
