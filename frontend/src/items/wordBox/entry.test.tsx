import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { wordBoxEntry, type WordBoxContent } from './entry'

// The word-box entry, `project`, `outlineText` and the View (web-item-word-box R1-S1 to R1-S3,
// R3-S1 to R3-S9, R3-S13 and R3-S14). The registry position of R1-S1 and the picker are read over
// the application's registry in group 5; the row of R1-S4 is in `Outline.test.tsx`; the look and
// the layout of R3-S10 to R3-S12 are computed styles and keys, which are in
// `e2e/itemWordBox.spec.ts`.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = wordBoxEntry.View
const NBSP = '\u00a0'
const plain = (text: string | null) => (text ?? '').replace(/\u00a0/g, ' ')

test.each([
  {
    ui: 'en',
    names: [
      'Words',
      'Gap fill with a word box',
      'The student fills the gaps from a box of words.',
    ],
  },
  {
    ui: 'ru',
    names: [
      'Слова',
      'Пропуски со списком слов',
      'Ученик заполняет пропуски словами из набора.',
    ],
  },
])(
  '[web-item-word-box/R1-S1] The word-box entry, its names, its draft and no answer parts, UI language $ui',
  async ({ ui, names }) => {
    // given the UI language
    await i18next.changeLanguage(ui)

    // when the entry of the code `gap-fill-word-box` is read
    const entry = wordBoxEntry

    // then its names are the catalogue's keys and texts, and its icon is tWordBox
    expect(entry.code).toBe('gap-fill-word-box')
    expect(entry.names).toEqual({
      short: 'items.types.gapFillWordBox.short',
      full: 'items.types.gapFillWordBox.full',
      description: 'items.types.gapFillWordBox.description',
    })
    expect([
      i18next.t(entry.names.short),
      i18next.t(entry.names.full),
      i18next.t(entry.names.description),
    ]).toEqual(names)
    expect(entry.icon).toBe('tWordBox')

    // and the starting payload is null and the draft one is empty, a new object and a new array
    // on each call, for either language
    const blank = { segments: [], extraWords: [] }
    expect(entry.initialPayload('en')).toBeNull()
    expect(entry.initialPayload('ru')).toBeNull()
    expect(entry.draftPayload?.('en')).toEqual(blank)
    expect(entry.draftPayload?.('ru')).toEqual(blank)
    type Draft = { segments: unknown[]; extraWords: unknown[] }
    const first = entry.draftPayload?.('en') as Draft
    const second = entry.draftPayload?.('en') as Draft
    expect(first).not.toBe(second)
    expect(first.segments).not.toBe(second.segments)
    expect(first.extraWords).not.toBe(second.extraWords)
    expect(first.segments).not.toBe(first.extraWords)

    // and it has no AnswerResult and no answerBody
    expect(entry.AnswerResult).toBeUndefined()
    expect(entry.answerBody).toBeUndefined()
  },
)

const text = (value: string) => ({ type: 'text', text: value })
const gap = (answer: unknown) => ({ type: 'gap', answer })
const A = {
  segments: [
    text('I '),
    gap('go'),
    text(' to school and '),
    gap('ran'),
    text(' home, '),
    gap('go'),
    text(' again.'),
  ],
  extraWords: ['swim', 'walk'],
}
const project = (payload: unknown) =>
  wordBoxEntry.project(payload as never) as WordBoxContent
const outline = (payload: unknown) => wordBoxEntry.outlineText(payload as never)
const sortedOf = (words: string[]) => [...words].sort()
const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, at) => value === b[at])

test('[web-item-word-box/R1-S2] `project` gives the student shape, one shuffled box that keeps equal words, never the written order', () => {
  // when `project` is called with (a), twice
  const first = project(A)
  const again = project(A)

  // then the keys are `segments` and `wordBox` only, the segments are as stored with each gap
  // as `{type: 'gap'}`, and the box holds the five words as a multiset
  expect(Object.keys(first).sort()).toEqual(['segments', 'wordBox'])
  expect(first.segments).toEqual([
    text('I '),
    { type: 'gap' },
    text(' to school and '),
    { type: 'gap' },
    text(' home, '),
    { type: 'gap' },
    text(' again.'),
  ])
  expect(sortedOf(first.wordBox)).toEqual(['go', 'go', 'ran', 'swim', 'walk'])
  expect(JSON.stringify(first)).not.toMatch(/answer|extraWords/)

  // and both calls are equal and the order is never the written one
  expect(again).toEqual(first)
  expect(same(first.wordBox, ['go', 'ran', 'go', 'swim', 'walk'])).toBe(false)

  // and (b), the answers in another order, never gives the written order either
  const other = project({
    ...A,
    segments: [gap('ran'), gap('go'), gap('go')],
  })
  expect(same(other.wordBox, ['ran', 'go', 'go', 'swim', 'walk'])).toBe(false)
  expect(sortedOf(other.wordBox)).toEqual(sortedOf(first.wordBox))
  // and it is the same list as (a) (the shuffle does not follow the written order)
  expect(other.wordBox).toEqual(first.wordBox)
})

test('[web-item-word-box/R1-S2] `project` rotates a shuffle that equals the written order, and keeps the one word and two equal words', () => {
  // one word and two equal words are the same list however they are rotated (c, d)
  expect(project({ segments: [gap('go')] }).wordBox).toEqual(['go'])
  expect(project({ segments: [gap('go'), gap('go')] }).wordBox).toEqual([
    'go',
    'go',
  ])

  // a payload whose words, in the written order, are what the shuffle gives is rotated by one
  // place, so the box is never the written order
  const shuffled = project({
    segments: ['a', 'b', 'c', 'd'].map((w) => gap(w)),
  }).wordBox
  const written = project({ segments: shuffled.map((w) => gap(w)) })
  expect(same(written.wordBox, shuffled)).toBe(false)
  expect(sortedOf(written.wordBox)).toEqual(sortedOf(shuffled))
})

test('[web-item-word-box/R1-S2] `project` leaves out a blank or non-string answer and extra word, and never folds case', () => {
  // (e) only `go` and `x` are in the box, and the first two gaps stay gaps
  const e = project({
    segments: [gap(''), gap(5), gap('go')],
    extraWords: ['', '  ', null, 7, 'x'],
  })
  expect(sortedOf(e.wordBox)).toEqual(['go', 'x'])
  expect(e.segments).toEqual([
    { type: 'gap' },
    { type: 'gap' },
    { type: 'gap' },
  ])

  // (f) `ёж`, `Ёж` and `еж` are three different words and `кот` a fourth, two calls are equal
  const f = {
    segments: [text('У меня есть '), gap('ёж'), text(' и '), gap('Ёж')],
    extraWords: ['еж', 'кот'],
  }
  expect(sortedOf(project(f).wordBox)).toEqual(['Ёж', 'еж', 'кот', 'ёж'])
  expect(project(f)).toEqual(project(f))

  // (g) a corrupt payload gives the empty content and never throws
  for (const corrupt of [
    null,
    { segments: 'x' },
    {},
    { segments: [null, { type: 'image' }, text(5 as never)] },
  ]) {
    expect(project(corrupt)).toEqual({ segments: [], wordBox: [] })
  }
})

test('[web-item-word-box/R1-S3] `outlineText` writes each gap as ___ and gives the first non-blank line, and never throws', () => {
  const cases: [unknown, string][] = [
    [{ segments: [text('I have a '), gap('cat'), text('.')] }, 'I have a ___.'],
    [{ segments: [gap('cat'), text(' is a pet')] }, '___ is a pet'],
    [{ segments: [gap('a'), gap('b')] }, '______'],
    [
      {
        segments: [text('\n\nFirst line '), gap('x'), text('\nSecond line')],
      },
      'First line ___',
    ],
    [{ segments: [] }, ''],
    [null, ''],
    [{ segments: 'x' }, ''],
    [{}, ''],
    [{ segments: [null, text('Hi')] }, 'Hi'],
    [
      { segments: [text('<b>x</b> '), gap('a'), text(' **b**')] },
      '<b>x</b> ___ **b**',
    ],
    [{ segments: [text('Я иду в '), gap('школу'), text('.')] }, 'Я иду в ___.'],
    [{ segments: [text('a'.repeat(500)), gap('x')] }, `${'a'.repeat(500)}___`],
  ]
  for (const [payload, expected] of cases)
    expect(outline(payload)).toBe(expected)
})

// ---- The View ----

type Lang = {
  ui: string
  hint: string
  box: string
  start: string
  texts: [string, string, string]
  words: [string, string, string]
  empty: (n: number) => string
  filled: (n: number, word: string) => string
  used: (word: string) => string
  live: {
    selected: (w: string) => string
    unselected: (w: string) => string
    placed: (w: string, n: number, filled: number, total: number) => string
    all: string
    emptied: (n: number, w: string) => string
    reset: (total: number) => string
    first: string
  }
}
const EN: Lang = {
  ui: 'en',
  hint: 'Select a word, then select the gap it goes in. Select a filled gap to empty it.',
  box: 'Word box',
  start: 'Start again',
  texts: ['I have a ', ' and a ', '.'],
  words: ['dog', 'bird', 'cat'],
  empty: (n) => `Gap ${n}, empty`,
  filled: (n, w) => `Gap ${n}: ${w}`,
  used: (w) => `${w}, used`,
  live: {
    selected: (w) => `“${w}” selected. Select a gap to put it in.`,
    unselected: (w) => `“${w}” is no longer selected.`,
    placed: (w, n, f, t) =>
      `“${w}” put in gap ${n}. Gaps filled: ${f} of ${t}.`,
    all: 'All gaps are filled.',
    emptied: (n, w) => `Gap ${n} emptied. “${w}” is back in the box.`,
    reset: (total) => `Started again. Gaps filled: 0 of ${total}.`,
    first: 'Select a word first.',
  },
}
const RU: Lang = {
  ui: 'ru',
  hint: 'Выберите слово, затем пропуск, в который его нужно вписать. Чтобы убрать слово из пропуска, выберите этот пропуск.',
  box: 'Набор слов',
  start: 'Начать заново',
  texts: ['У меня есть ', ' и ', '.'],
  words: ['пёс', 'птица', 'кот'],
  empty: (n) => `Пропуск ${n}, пусто`,
  filled: (n, w) => `Пропуск ${n}: ${w}`,
  used: (w) => `${w}, использовано`,
  live: {
    selected: (w) =>
      `Выбрано слово «${w}». Выберите пропуск, в который его вписать.`,
    unselected: (w) => `Слово «${w}» больше не выбрано.`,
    placed: (w, n, f, t) =>
      `Слово «${w}» вписано в пропуск ${n}. Заполнено пропусков: ${f} из ${t}.`,
    all: 'Все пропуски заполнены.',
    emptied: (n, w) => `Пропуск ${n} очищен. Слово «${w}» снова в наборе.`,
    reset: (total) => `Начато заново. Заполнено пропусков: 0 из ${total}.`,
    first: 'Сначала выберите слово.',
  },
}
const LANGS = [EN, RU]

// The content of R3-S1's first run: two gaps and the box in the order received.
const two = (l: Lang): WordBoxContent => ({
  segments: [
    { type: 'text', text: l.texts[0] },
    { type: 'gap' },
    { type: 'text', text: l.texts[1] },
    { type: 'gap' },
    { type: 'text', text: l.texts[2] },
  ],
  wordBox: [...l.words],
})
// The fourth run: three gaps and the box `go`, `went`, `go`.
const three: WordBoxContent = {
  segments: [
    { type: 'text', text: 'I ' },
    { type: 'gap' },
    { type: 'text', text: ' to school and ' },
    { type: 'gap' },
    { type: 'text', text: ' home, ' },
    { type: 'gap' },
    { type: 'text', text: '.' },
  ],
  wordBox: ['go', 'went', 'go'],
}

const show = (content: unknown, l: Lang = EN, lang: string = l.ui) =>
  render(<View content={content as WordBoxContent} lang={lang} />)
const boxList = (l: Lang = EN) => screen.getByRole('list', { name: l.box })
const boxTexts = (l: Lang = EN) =>
  within(boxList(l))
    .getAllByRole('button')
    .map((button) => button.textContent)
const boxButton = (word: string, nth = 0, l: Lang = EN) =>
  within(boxList(l)).getAllByRole('button', { name: word })[nth]
// jsdom's name computation trims each inline part, so the hidden prefix "Gap 1: " and the word
// join as "Gap 1:dog" there (a browser keeps the space, and the DOM's text does, which R3-S3
// asserts); the matcher puts the space back.
const gapButton = (name: string) =>
  screen.getByRole('button', {
    name: (accessible) => accessible.replace(/:(?=\S)/, ': ') === name,
  })
const press = (button: HTMLElement, init?: { detail: number }) =>
  fireEvent.click(button, init)
const startAgain = (l: Lang = EN) =>
  screen.getByRole('button', { name: l.start }) as HTMLButtonElement
const statusText = () => screen.getByRole('status').textContent
const isDisabled = (node: HTMLElement) => (node as HTMLButtonElement).disabled
// Pick the word at `index` of the box (received order) and press the gap button of `gapNumber`.
function put(l: Lang, word: number, gapNumber: number) {
  press(boxButton(l.words[word], 0, l))
  press(gapButton(l.empty(gapNumber)))
}

test.each(LANGS)(
  '[web-item-word-box/R3-S1] The view shows the instruction, the box, the text with its gaps and "Start again", in this DOM order, UI language $ui',
  async (l) => {
    // given the content of the first run
    await i18next.changeLanguage(l.ui)

    // when the View is shown with no answer, onAnswer, disabled or errors prop
    const { container } = show(two(l), l)

    // then the muted instruction line comes first, not live
    const view = container.firstElementChild as HTMLElement
    const hint = within(view).getByText(l.hint)
    expect(view.firstElementChild).toBe(hint)
    expect(hint.closest('[aria-live], [role="status"]')).toBeNull()

    // and in this DOM order: the box, the text and "Start again"
    const list = boxList(l)
    const paragraph = view.querySelector(':scope > p:last-of-type')!
    const start = startAgain(l)
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(hint, list)).toBe(true)
    expect(follows(list, paragraph)).toBe(true)
    expect(follows(paragraph, start)).toBe(true)

    // the box is a caption over a list of the same name with one native button per word in the
    // received order, each carrying aria-pressed="false", the word in a span with its language
    expect(within(view).getAllByText(l.box)).toHaveLength(1)
    expect(boxTexts(l)).toEqual(l.words)
    for (const button of within(list).getAllByRole('button')) {
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(button.querySelector('span')!.getAttribute('lang')).toBe(l.ui)
    }

    // the text is one paragraph in the stored order with the texts as text nodes and a native
    // button for each gap, enabled, with no aria-label, named by a hidden span and showing no text
    expect(paragraph.textContent).toBe(
      `${l.texts[0]}${l.empty(1)}${l.texts[1]}${l.empty(2)}${l.texts[2]}`,
    )
    const gaps = within(paragraph as HTMLElement).getAllByRole('button')
    expect(gaps.map((g) => g.textContent)).toEqual([l.empty(1), l.empty(2)])
    for (const [at, button] of gaps.entries()) {
      expect(button.getAttribute('type')).toBe('button')
      expect(button.hasAttribute('aria-label')).toBe(false)
      expect(isDisabled(button)).toBe(false)
      expect(button.getAttribute('aria-pressed')).toBeNull()
      expect(gapButton(l.empty(at + 1))).toBe(button)
      expect(button.querySelector('span')!.getAttribute('lang')).toBe(l.ui)
    }

    // "Start again" is disabled and never absent, the View has no heading of its own, no data-*
    // attribute, and no live region besides the one status, empty at mount
    expect(start.disabled).toBe(true)
    expect(within(view).queryAllByRole('heading')).toHaveLength(0)
    for (const element of Array.from(view.querySelectorAll('*'))) {
      expect(
        element.getAttributeNames().filter((name) => name.startsWith('data-')),
      ).toEqual([])
    }
    expect(view.querySelectorAll('[aria-live], [role="status"]')).toHaveLength(
      1,
    )
    expect(statusText()).toBe('')
  },
)

test('[web-item-word-box/R3-S1] The hidden parts carry the UI language and the words the content language', async () => {
  // given a Russian UI over an English course, "dog" placed in gap 1
  await i18next.changeLanguage('ru')
  show(two(EN), RU, 'en')
  press(boxButton('dog', 0, RU))
  press(gapButton('Пропуск 1, пусто'))

  // then the hidden prefix is Russian and the word English, in spans of their own
  const filled = gapButton('Пропуск 1: dog')
  const spans = filled.querySelectorAll('span')
  expect(spans[0].getAttribute('lang')).toBe('ru')
  expect(spans[1].getAttribute('lang')).toBe('en')
  expect(spans[1].textContent).toBe('dog')
  expect(
    boxButton('dog, использовано', 0, RU)
      .querySelector('span:last-child')!
      .getAttribute('lang'),
  ).toBe('ru')
})

test('[web-item-word-box/R3-S1] Words and texts that look like markup are text, in the nodes and in the accessible names', () => {
  // given the text `<b>x</b> `, gap, ` and `, gap, ` [l](u)` with the box `**a**`, `$$a$$`, `<i>y</i>`
  const { container } = show({
    segments: [
      { type: 'text', text: '<b>x</b> ' },
      { type: 'gap' },
      { type: 'text', text: ' and ' },
      { type: 'gap' },
      { type: 'text', text: ' [l](u)' },
    ],
    wordBox: ['**a**', '$$a$$', '<i>y</i>'],
  })

  // then the buttons' text nodes and the paragraph hold the characters as text
  expect(boxTexts()).toEqual(['**a**', '$$a$$', '<i>y</i>'])
  expect(container.textContent).toContain('<b>x</b> ')
  expect(container.textContent).toContain(' [l](u)')

  // and no element is made from them, also after a placement
  press(boxButton('<i>y</i>'))
  press(gapButton('Gap 1, empty'))
  expect(gapButton('Gap 1: <i>y</i>')).toBeTruthy()
  expect(
    container.querySelector('b, strong, a, i, em, .katex, code'),
  ).toBeNull()
})

test('[web-item-word-box/R3-S1] Equal words are two buttons, told apart by their slot, and the DOM tells no gap of a word', () => {
  // given the fourth content (three gaps, the box `go`, `went`, `go`)
  const { container } = show(three)

  // then two buttons are named "go" and nothing in the DOM tells which belongs to which gap
  expect(within(boxList()).getAllByRole('button', { name: 'go' })).toHaveLength(
    2,
  )
  expect(
    container.querySelector('[data-slot], [data-word], [data-gap]'),
  ).toBeNull()
  expect(container.innerHTML).not.toMatch(/answer|correct/)
})

test.each(LANGS)(
  '[web-item-word-box/R3-S2] A press on a word picks it, a second press cancels, and another word moves the pick, UI language $ui',
  async (l) => {
    // given the View of R3-S1
    await i18next.changeLanguage(l.ui)
    show(two(l), l)
    const [dog, , cat] = l.words
    const pressed = () =>
      within(boxList(l))
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-pressed'))

    // when "cat" is pressed, then it picks: the pick is the only pressed word, the gaps are as
    // before, "Start again" is still disabled and focus stays on "cat"
    press(boxButton(cat, 0, l))
    expect(pressed()).toEqual(['false', 'false', 'true'])
    expect(isDisabled(gapButton(l.empty(1)))).toBe(false)
    expect(isDisabled(gapButton(l.empty(2)))).toBe(false)
    expect(startAgain(l).disabled).toBe(true)
    expect(document.activeElement).toBe(boxButton(cat, 0, l))

    // and a second press cancels it, focus stays
    press(boxButton(cat, 0, l))
    expect(pressed()).toEqual(['false', 'false', 'false'])
    expect(document.activeElement).toBe(boxButton(cat, 0, l))

    // and "cat" then "dog" moves the pick, nothing is placed
    press(boxButton(cat, 0, l))
    press(boxButton(dog, 0, l))
    expect(pressed()).toEqual(['true', 'false', 'false'])
    expect(document.activeElement).toBe(boxButton(dog, 0, l))
    expect(startAgain(l).disabled).toBe(true)
    expect(boxTexts(l)).toEqual(l.words)
  },
)

test.each(LANGS)(
  '[web-item-word-box/R3-S3] A press on an empty gap puts the picked word there, marks it used, and focus goes to the next unused word, UI language $ui',
  async (l) => {
    await i18next.changeLanguage(l.ui)
    const [dog, bird, cat] = l.words

    // case 1: "dog" and then Gap 1: the gap reads the word, the word stays in its place, used
    show(two(l), l)
    put(l, 0, 1)
    const filled = gapButton(l.filled(1, dog))
    expect(filled.textContent).toBe(l.filled(1, dog))
    expect(boxTexts(l)).toEqual([l.used(dog), bird, cat])
    expect(isDisabled(boxButton(l.used(dog), 0, l))).toBe(true)
    expect(boxButton(l.used(dog), 0, l).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(isDisabled(gapButton(l.empty(2)))).toBe(false)
    expect(startAgain(l).disabled).toBe(false)
    expect(document.activeElement).toBe(boxButton(bird, 0, l))
    expect(
      within(boxList(l))
        .getAllByRole('button')
        .some((b) => b.getAttribute('aria-pressed') === 'true'),
    ).toBe(false)
    cleanup()

    // case 2: "cat" and Gap 2: no unused word follows "cat", so the previous one, "bird"
    show(two(l), l)
    put(l, 2, 2)
    expect(document.activeElement).toBe(boxButton(bird, 0, l))
    cleanup()

    // case 3: after "dog" is in gap 1, "cat" and Gap 2: all gaps filled, focus on "bird"
    show(two(l), l)
    put(l, 0, 1)
    put(l, 2, 2)
    expect(plain(statusText())).toBe(
      `${l.live.placed(cat, 2, 2, 2)} ${l.live.all}`,
    )
    expect(boxTexts(l)).toEqual([l.used(dog), bird, l.used(cat)])
    expect(document.activeElement).toBe(boxButton(bird, 0, l))
    expect(isDisabled(boxButton(bird, 0, l))).toBe(false)
  },
)

test('[web-item-word-box/R3-S3] With equal words focus goes to "went", then to the last "go", then stays on the gap', () => {
  // given the fourth content
  show(three)
  const go = () => within(boxList()).getAllByRole('button', { name: /^go/ })

  // when the first "go" is put in Gap 1, then focus is on "went"
  press(go()[0])
  press(gapButton('Gap 1, empty'))
  expect(document.activeElement).toBe(boxButton('went'))

  // and "went" in Gap 2 sends focus to the last "go" (the next unused after the slot of "went")
  press(boxButton('went'))
  press(gapButton('Gap 2, empty'))
  expect(document.activeElement).toBe(go()[1])

  // and the last "go" in Gap 3 leaves no unused word: focus stays on "Gap 3: go", never on
  // <body> or a disabled control
  press(go()[1])
  press(gapButton('Gap 3, empty'))
  expect(document.activeElement).toBe(gapButton('Gap 3: go'))
  expect(boxTexts()).toEqual(['go, used', 'went, used', 'go, used'])
})

test('[web-item-word-box/R3-S3] A press on a box word and a gap with a pointer carries preventScroll, a key press does not', () => {
  // given the View and a spy on the focus calls
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  show(two(EN))

  // when "dog" is put in Gap 1 by a pointer (a click with a detail above 0)
  press(boxButton('dog'), { detail: 1 })
  press(gapButton('Gap 1, empty'), { detail: 1 })

  // then focus went to "bird" with the option, and the pick's own focus carried it too
  expect(focus).toHaveBeenCalledTimes(2)
  expect(focus).toHaveBeenNthCalledWith(1, { preventScroll: true })
  expect(focus).toHaveBeenNthCalledWith(2, { preventScroll: true })
  expect(focus.mock.instances[1]).toBe(boxButton('bird'))

  // and emptying the gap and "Start again" by a pointer carry it too
  press(gapButton('Gap 1: dog'), { detail: 2 })
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
  put(EN, 0, 1)
  focus.mockClear()
  press(startAgain(), { detail: 1 })
  expect(focus).toHaveBeenCalledTimes(1)
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })

  // while a key press (a click with no detail) calls focus with no option
  focus.mockClear()
  press(boxButton('dog'))
  press(gapButton('Gap 1, empty'))
  expect(focus).toHaveBeenCalledTimes(2)
  expect(focus).toHaveBeenNthCalledWith(1, undefined)
  expect(focus).toHaveBeenNthCalledWith(2, undefined)
})

test('[web-item-word-box/R3-S4] Equal words are told apart by their slot, never by their text', () => {
  // given the fourth content
  show(three)
  const go = (nth: number) => boxButton('go', nth)

  // when the second "go" (slot 3) is put in Gap 1, then the slot is used and focus is on "went"
  press(go(1))
  press(gapButton('Gap 1, empty'))
  expect(boxTexts()).toEqual(['go', 'went', 'go, used'])
  expect(isDisabled(boxButton('go, used'))).toBe(true)
  expect(isDisabled(go(0))).toBe(false)
  expect(document.activeElement).toBe(boxButton('went'))

  // and the first "go" (slot 1) in Gap 3: both are used, "went" is enabled, focus on "went"
  press(go(0))
  press(gapButton('Gap 3, empty'))
  expect(boxTexts()).toEqual(['go, used', 'went', 'go, used'])
  expect(document.activeElement).toBe(boxButton('went'))

  // and "Gap 1: go" is emptied: the gap is empty, enabled and keeps focus, the slot of the second
  // "go" is enabled again and the first one stays used
  press(gapButton('Gap 1: go'))
  expect(gapButton('Gap 1, empty')).toBeTruthy()
  expect(document.activeElement).toBe(gapButton('Gap 1, empty'))
  expect(boxTexts()).toEqual(['go, used', 'went', 'go'])

  // and "went" in Gap 2: slots 1 and 2 used, slot 3 enabled and focused; the status says the word
  press(boxButton('went'))
  press(gapButton('Gap 2, empty'))
  expect(boxTexts()).toEqual(['go, used', 'went, used', 'go'])
  expect(document.activeElement).toBe(boxButton('go'))
  expect(plain(statusText())).toBe('“went” put in gap 2. Gaps filled: 2 of 3.')
})

test.each(LANGS)(
  '[web-item-word-box/R3-S5] A press on a filled gap empties it and a pending pick stays, UI language $ui',
  async (l) => {
    await i18next.changeLanguage(l.ui)
    const [dog, bird, cat] = l.words

    // given "dog" in gap 1 and "cat" in gap 2, when "Gap 1: dog" is pressed with no pick
    show(two(l), l)
    put(l, 0, 1)
    put(l, 2, 2)
    press(gapButton(l.filled(1, dog)))

    // then the word returns to the box, the gap reads empty and stays enabled, the status says
    // so and focus stays on the gap
    expect(boxTexts(l)).toEqual([dog, bird, l.used(cat)])
    expect(isDisabled(gapButton(l.empty(1)))).toBe(false)
    expect(plain(statusText())).toBe(l.live.emptied(1, dog))
    expect(document.activeElement).toBe(gapButton(l.empty(1)))
    cleanup()

    // and in the further run with only "dog" placed and "bird" picked, the gap is emptied the
    // same way, focus stays on it and "bird" stays picked
    show(two(l), l)
    put(l, 0, 1)
    press(boxButton(bird, 0, l))
    press(gapButton(l.filled(1, dog)))
    expect(document.activeElement).toBe(gapButton(l.empty(1)))
    expect(boxButton(dog, 0, l).hasAttribute('disabled')).toBe(false)
    expect(boxButton(bird, 0, l).getAttribute('aria-pressed')).toBe('true')

    // and one press on a filled gap never replaces the word with the picked one
    expect(gapButton(l.empty(1))).toBeTruthy()
  },
)

test.each(LANGS)(
  '[web-item-word-box/R3-S6] "Start again" empties every gap, cancels the pick and focus goes to the first word, UI language $ui',
  async (l) => {
    await i18next.changeLanguage(l.ui)
    const [dog, bird, cat] = l.words

    // given "dog" in gap 1 and "bird" picked, when "Start again" is pressed
    show(two(l), l)
    put(l, 0, 1)
    press(boxButton(bird, 0, l))
    press(startAgain(l))

    // then every gap is empty and enabled, every word enabled in the received order, nothing is
    // picked, the status says so and focus is on the first word, never on "Start again"
    expect(boxTexts(l)).toEqual(l.words)
    expect(gapButton(l.empty(1))).toBeTruthy()
    expect(gapButton(l.empty(2))).toBeTruthy()
    for (const button of within(boxList(l)).getAllByRole('button')) {
      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(isDisabled(button)).toBe(false)
    }
    expect(plain(statusText())).toBe(l.live.reset(2))
    expect(document.activeElement).toBe(boxButton(dog, 0, l))
    expect(startAgain(l).disabled).toBe(true)
    cleanup()

    // and with both gaps filled (two words used) it resets the same way
    show(two(l), l)
    put(l, 0, 1)
    put(l, 2, 2)
    expect(boxTexts(l)).toEqual([l.used(dog), bird, l.used(cat)])
    press(startAgain(l))
    expect(boxTexts(l)).toEqual(l.words)
    expect(document.activeElement).toBe(boxButton(dog, 0, l))
    expect(startAgain(l).disabled).toBe(true)
  },
)

test.each(LANGS)(
  '[web-item-word-box/R3-S7] A used word stays in the box, disabled, named ", used", and the Tab order skips it, UI language $ui',
  async (l) => {
    await i18next.changeLanguage(l.ui)
    const [dog, bird, cat] = l.words

    // given "dog" in gap 1
    const { container } = show(two(l), l)
    put(l, 0, 1)

    // then "dog" is in its place, natively disabled, named with the hidden ", used", and the
    // others are enabled
    const used = boxButton(l.used(dog), 0, l)
    expect(isDisabled(used)).toBe(true)
    expect(boxTexts(l)).toEqual([l.used(dog), bird, cat])

    // and the tabbable buttons, in DOM order, skip it and reach the gaps then "Start again"
    const tabbable = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
    ).map((b) => b.textContent)
    expect(tabbable).toEqual([bird, cat, l.filled(1, dog), l.empty(2), l.start])

    // and the status was written by the placement only: the box is no live region
    expect(plain(statusText())).toBe(l.live.placed(dog, 1, 1, 2))
    expect(boxList(l).closest('[aria-live], [role="status"]')).toBeNull()
    // and the only way back is to empty its gap
    press(gapButton(l.filled(1, dog)))
    expect(isDisabled(boxButton(dog, 0, l))).toBe(false)
  },
)

test.each(LANGS)(
  '[web-item-word-box/R3-S8] Empty gaps are enabled Tab stops and a press on one with nothing picked says "Select a word first.", UI language $ui',
  async (l) => {
    await i18next.changeLanguage(l.ui)
    const { container } = show(two(l), l)

    // then the gaps are enabled and come after the box words in the Tab order, and the static
    // instruction line says how it works
    const tabbable = () =>
      Array.from(
        container.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
      ).map((b) => b.textContent)
    expect(tabbable()).toEqual([...l.words, l.empty(1), l.empty(2)])
    expect(screen.getByText(l.hint)).toBeTruthy()

    // and a press on "Gap 1, empty" with nothing picked writes the status and changes nothing
    // else: no pick, the gap stays empty, "Start again" disabled, focus stays on the gap
    press(gapButton(l.empty(1)))
    expect(statusText()).toBe(l.live.first)
    expect(document.activeElement).toBe(gapButton(l.empty(1)))
    expect(startAgain(l).disabled).toBe(true)
    expect(
      within(boxList(l))
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-pressed')),
    ).toEqual(['false', 'false', 'false'])

    // and pressing it again writes the same text with one no-break space after it
    press(gapButton(l.empty(1)))
    expect(statusText()).toBe(`${l.live.first}${NBSP}`)
    press(gapButton(l.empty(1)))
    expect(statusText()).toBe(l.live.first)

    // and after the pick of the first word the order is the box, then the gaps in text order
    press(boxButton(l.words[0], 0, l))
    expect(statusText()).toBe(l.live.selected(l.words[0]))
    expect(tabbable()).toEqual([...l.words, l.empty(1), l.empty(2)])

    // and the gaps are never natively disabled, after any action
    press(gapButton(l.empty(1)))
    expect(isDisabled(gapButton(l.empty(2)))).toBe(false)
  },
)

test.each(LANGS)(
  '[web-item-word-box/R3-S9] Every action is announced once by one polite status, with a repeated text said again, UI language $ui',
  async (l) => {
    await i18next.changeLanguage(l.ui)
    const [dog, , cat] = l.words
    const { container } = show(two(l), l)

    // then the View holds exactly one status, empty at mount
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(statusText()).toBe('')

    // when the actions of the scenario are made, each writes its text
    const said: string[] = []
    const step = (action: () => void) => {
      action()
      said.push(plain(statusText()))
    }
    step(() => press(boxButton(dog, 0, l)))
    step(() => press(boxButton(dog, 0, l)))
    step(() => press(boxButton(dog, 0, l)))
    step(() => press(gapButton(l.empty(1))))
    step(() => press(gapButton(l.filled(1, dog))))
    step(() => press(boxButton(cat, 0, l)))
    step(() => press(gapButton(l.empty(1))))
    step(() => press(boxButton(dog, 0, l)))
    step(() => press(gapButton(l.empty(2))))
    step(() => press(startAgain(l)))

    // then the texts are those of the scenario, in order
    expect(said).toEqual([
      l.live.selected(dog),
      l.live.unselected(dog),
      l.live.selected(dog),
      l.live.placed(dog, 1, 1, 2),
      l.live.emptied(1, dog),
      l.live.selected(cat),
      l.live.placed(cat, 1, 1, 2),
      l.live.selected(dog),
      `${l.live.placed(dog, 2, 2, 2)} ${l.live.all}`,
      l.live.reset(2),
    ])
    cleanup()

    // and in the further run moving the pick writes the "selected" text of the new word only
    show(two(l), l)
    press(boxButton(cat, 0, l))
    press(boxButton(dog, 0, l))
    expect(statusText()).toBe(l.live.selected(dog))
  },
)

test('[web-item-word-box/R3-S9] The status quotes a word that looks like markup as text, in a span with the content language', () => {
  // given the content of the third run
  show(
    {
      segments: [
        { type: 'gap' },
        { type: 'text', text: ' and ' },
        { type: 'gap' },
      ],
      wordBox: ['**a**', '$$a$$', '<i>y</i>'],
    },
    EN,
    'en',
  )

  // when "**a**" is put in gap 1
  press(boxButton('**a**'))
  press(gapButton('Gap 1, empty'))

  // then the status reads the typed characters, the word in a span with the content language,
  // and no element is made from them
  const status = screen.getByRole('status')
  expect(status.textContent).toBe('“**a**” put in gap 1. Gaps filled: 1 of 2.')
  const word = status.querySelector('span')!
  expect(word.textContent).toBe('**a**')
  expect(word.getAttribute('lang')).toBe('en')
  expect(status.querySelector('b, strong, a, i, .katex')).toBeNull()
})

test('[web-item-word-box/R3-S9] A word quoted in the status is at most 100 characters', () => {
  // given a box word of 120 letters
  const long = 'a'.repeat(120)
  show({
    segments: [{ type: 'gap' }],
    wordBox: [long, 'b'],
  })

  // when it is picked
  press(boxButton(long))

  // then the status quotes the first 100 characters
  expect(screen.getByRole('status').querySelector('span')!.textContent).toBe(
    'a'.repeat(100),
  )
})

const equalContent = (l: Lang) => two(l)

test('[web-item-word-box/R3-S13] The state is kept by slot while the box and the gap count are unchanged, and dropped when either changes', () => {
  // given "dog" placed in gap 1 and "cat" picked
  const base = equalContent(EN)
  const { rerender } = show(base)
  put(EN, 0, 1)
  press(boxButton('cat'))
  const view = (content: WordBoxContent) =>
    rerender(<View content={content} lang="en" />)
  const intact = () => {
    expect(gapButton('Gap 1: dog')).toBeTruthy()
    expect(boxButton('cat').getAttribute('aria-pressed')).toBe('true')
  }

  // when a text segment changes, a text is added after the last gap, and an equal content is
  // shown again, then the placement and the pick stay
  view({
    ...base,
    segments: base.segments.map((s, at) =>
      at === 0 ? { type: 'text', text: 'I had a ' } : s,
    ),
  })
  intact()
  view({
    ...base,
    segments: [...base.segments, { type: 'text', text: ' More.' }],
  })
  intact()
  view(base)
  intact()

  // and the text of one box word changing drops the placements and the pick
  view({ ...base, wordBox: ['dog', 'birds', 'cat'] })
  expect(gapButton('Gap 1, empty')).toBeTruthy()
  expect(
    within(boxList())
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-pressed')),
  ).toEqual(['false', 'false', 'false'])
  expect(isDisabled(boxButton('dog'))).toBe(false)

  // and so does the same words in another order
  view(base)
  put(EN, 0, 1)
  expect(gapButton('Gap 1: dog')).toBeTruthy()
  view({ ...base, wordBox: ['bird', 'dog', 'cat'] })
  expect(gapButton('Gap 1, empty')).toBeTruthy()

  // and so does one gap fewer with the same list of words (a word moved to the extra words)
  view(base)
  put(EN, 0, 1)
  put(EN, 2, 2)
  expect(gapButton('Gap 1: dog')).toBeTruthy()
  expect(gapButton('Gap 2: cat')).toBeTruthy()
  press(boxButton('bird'))
  act(() => boxButton('bird').focus())
  view({
    ...base,
    segments: base.segments.slice(0, 3),
  })
  expect(gapButton('Gap 1, empty')).toBeTruthy()
  expect(startAgain().disabled).toBe(true)
  // the pick is dropped too, and focus that was inside the View goes to the first box word
  expect(
    within(boxList())
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-pressed')),
  ).toEqual(['false', 'false', 'false'])
  expect(isDisabled(boxButton('dog'))).toBe(false)
  expect(document.activeElement).toBe(
    within(boxList()).getAllByRole('button')[0],
  )
})

test('[web-item-word-box/R3-S13] The controlled props are ignored: the View works on its own state', () => {
  // given the View with answer, onAnswer, disabled and errors props
  const onAnswer = vi.fn()
  render(
    <View
      content={two(EN)}
      lang="en"
      answer={['x']}
      onAnswer={onAnswer}
      disabled
      errors={{ 0: ['WRONG'] }}
    />,
  )

  // when a word is put in a gap
  put(EN, 0, 1)

  // then it is placed, onAnswer is not called, nothing is disabled by the prop, nothing is marked
  expect(gapButton('Gap 1: dog')).toBeTruthy()
  expect(onAnswer).not.toHaveBeenCalled()
  expect(isDisabled(gapButton('Gap 2, empty'))).toBe(false)
  expect(isDisabled(boxButton('bird'))).toBe(false)
  expect(document.querySelector('[aria-invalid]')).toBeNull()
})

test('[web-item-word-box/R3-S13] The status keeps its text when the placements are dropped, and the same text is then said again with one no-break space', () => {
  // given "cat" picked (the status reads the pick)
  const base = two(EN)
  const { rerender } = show(base)
  press(boxButton('cat'))
  const selected = '“cat” selected. Select a gap to put it in.'
  expect(statusText()).toBe(selected)
  const raw = statusText()

  // when the text of one other word changes, the pick is dropped and the status keeps its text
  const changed = { ...base, wordBox: ['dog', 'birds', 'cat'] }
  rerender(<View content={changed} lang="en" />)
  expect(boxButton('cat').getAttribute('aria-pressed')).toBe('false')
  expect(statusText()).toBe(raw)

  // then picking "cat" again writes the equal text with one no-break space (U+00A0) after it
  press(boxButton('cat'))
  const again = statusText()!
  expect(again).toBe(`${selected}${NBSP}`)
  expect(again.charCodeAt(again.length - 1)).toBe(0xa0)

  // and the text after that one is the equal text again, with the space dropped
  press(boxButton('cat'))
  press(boxButton('cat'))
  expect(statusText()).toBe(selected)
})

test('[web-item-word-box/R3-S13] A reset moves focus to the first word only when focus was inside the View', () => {
  const base = two(EN)
  const changed = { ...base, wordBox: ['dog', 'birds', 'cat'] }
  const outside = <input aria-label="Editor text area" defaultValue="typing" />
  const mount = () =>
    render(
      <>
        {outside}
        <View content={base} lang="en" />
      </>,
    )
  const again = (rerender: (ui: React.ReactElement) => void) =>
    rerender(
      <>
        {outside}
        <View content={changed} lang="en" />
      </>,
    )

  // focus on a gap: after the reset focus is on the first word of the box
  const first = mount()
  gapButton('Gap 2, empty').focus()
  again(first.rerender)
  expect(document.activeElement).toBe(boxButton('dog'))
  cleanup()

  // focus on a box word: the same
  const second = mount()
  boxButton('cat').focus()
  again(second.rerender)
  expect(document.activeElement).toBe(boxButton('dog'))
  cleanup()

  // focus outside the View (the teacher typing in the editor): nothing moves
  const third = mount()
  const field = screen.getByLabelText('Editor text area')
  field.focus()
  again(third.rerender)
  expect(document.activeElement).toBe(field)

  // and with no change at all nothing moves either
  boxButton('cat').focus()
  third.rerender(
    <>
      {outside}
      <View content={changed} lang="en" />
    </>,
  )
  expect(document.activeElement).toBe(boxButton('cat'))
})

test('[web-item-word-box/R3-S13] A press by a pointer carries preventScroll on the focus call', () => {
  // given a spy on the focus calls and the View
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  show(two(EN))

  // when a word is picked by a pointer and a key
  press(boxButton('bird'), { detail: 1 })
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
  press(boxButton('bird'))
  expect(focus).toHaveBeenLastCalledWith(undefined)
})

test('[web-item-word-box/R3-S14] A content with no gap or no usable word shows the muted line, and a corrupt shape never throws', () => {
  const empty = 'The text appears here as students will see it.'
  const noBox = (c: unknown) => {
    const { container, unmount } = show(c)
    expect(screen.getByText(empty)).toBeTruthy()
    expect(container.querySelectorAll('button')).toHaveLength(0)
    expect(container.querySelector('ul')).toBeNull()
    unmount()
  }

  // the muted line shows for these: no segments and no words, `{}`, `null`, one gap and an empty
  // box, text only with two words, and a corrupt shape
  noBox({ segments: [], wordBox: [] })
  noBox({})
  noBox(null)
  noBox({ segments: [{ type: 'gap' }], wordBox: [] })
  noBox({
    segments: [{ type: 'text', text: 'Only text' }],
    wordBox: ['a', 'b'],
  })
  noBox({ segments: 'x', wordBox: 'y' })

  // a box of `[null, 5, "", "cat"]` shows the one word only
  show({ segments: [{ type: 'gap' }], wordBox: [null, 5, '', 'cat'] })
  expect(boxTexts()).toEqual(['cat'])
  cleanup()

  // a segment that is neither a text nor a gap is left out
  show({
    segments: [null, { type: 'image' }, { type: 'gap' }],
    wordBox: ['cat'],
  })
  expect(gapButton('Gap 1, empty')).toBeTruthy()
  expect(boxTexts()).toEqual(['cat'])
  cleanup()

  // a text with a line break keeps it and the trailing space, in a text node
  const { container } = show({
    segments: [{ type: 'text', text: 'Line one\nLine two ' }, { type: 'gap' }],
    wordBox: ['cat'],
  })
  const paragraph = (container.firstElementChild as HTMLElement).querySelector(
    ':scope > p:last-of-type',
  )!
  expect(paragraph.firstChild!.textContent).toBe('Line one\nLine two ')

  // and the View never changes the received order of the words
  cleanup()
  show({ segments: [{ type: 'gap' }], wordBox: ['z', 'a', 'm'] })
  expect(boxTexts()).toEqual(['z', 'a', 'm'])
})
