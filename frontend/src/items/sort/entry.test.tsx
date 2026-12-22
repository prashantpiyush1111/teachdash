import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { sortEntry, type SortContent } from './entry'

// The sort entry, `project`, `outlineText` and the View (web-item-sort R1-S1 to R1-S3, R3-S1 to
// R3-S9 and R3-S14 to R3-S16). The registry position of R1-S1 and the picker are read over the
// application's registry in group 5; the look and the layout of R3-S10 to R3-S13 are computed
// styles, which are in `e2e/itemSort.spec.ts`.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = sortEntry.View
const NBSP = '\u00a0'
const plain = (text: string | null) => (text ?? '').replace(/\u00a0/g, ' ')

test.each([
  {
    ui: 'en',
    names: [
      'Sort',
      'Sorting into columns',
      'The student sorts words into columns.',
    ],
  },
  {
    ui: 'ru',
    names: [
      'Группы',
      'Сортировка по столбцам',
      'Ученик раскладывает слова по столбцам.',
    ],
  },
])(
  '[web-item-sort/R1-S1] The sort entry, its names, its draft and its answer parts, UI language $ui',
  async ({ ui, names }) => {
    // given the UI language
    await i18next.changeLanguage(ui)

    // when the entry of the code `sort` is read
    const entry = sortEntry

    // then its names are the catalogue's keys and texts, and its icon is tSort
    expect(entry.code).toBe('sort')
    expect(entry.names).toEqual({
      short: 'items.types.sort.short',
      full: 'items.types.sort.full',
      description: 'items.types.sort.description',
    })
    expect([
      i18next.t(entry.names.short),
      i18next.t(entry.names.full),
      i18next.t(entry.names.description),
    ]).toEqual(names)
    expect(entry.icon).toBe('tSort')

    // and the starting payload is null and the draft one has two empty columns, a new object, a
    // new `columns` array, new column objects and new `words` arrays on each call, for either
    // language
    const blank = {
      columns: [
        { title: '', words: [] },
        { title: '', words: [] },
      ],
    }
    expect(entry.initialPayload('en')).toBeNull()
    expect(entry.initialPayload('ru')).toBeNull()
    expect(entry.draftPayload?.('en')).toEqual(blank)
    expect(entry.draftPayload?.('ru')).toEqual(blank)
    type Draft = { columns: { title: string; words: string[] }[] }
    const first = entry.draftPayload?.('en') as Draft
    const second = entry.draftPayload?.('en') as Draft
    expect(first).not.toBe(second)
    expect(first.columns).not.toBe(second.columns)
    expect(first.columns[0]).not.toBe(second.columns[0])
    expect(first.columns[0].words).not.toBe(second.columns[0].words)
    expect(first.columns[1].words).not.toBe(first.columns[0].words)

    // and it has an AnswerResult and a check, and no answerBody
    expect(entry.AnswerResult).toBeTypeOf('function')
    expect(entry.check).toBeTypeOf('function')
    expect(entry.answerBody).toBeUndefined()
  },
)

const STORED = {
  columns: [
    { title: 'Animals', words: ['cat', 'dog'] },
    { title: 'Fruit', words: ['apple', 'pear'] },
  ],
}
const project = (payload: unknown) =>
  sortEntry.project(payload as never) as SortContent
const outline = (payload: unknown) => sortEntry.outlineText(payload as never)
const sortedOf = (words: string[]) => [...words].sort()
const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, at) => value === b[at])

test('[web-item-sort/R1-S2] `project` gives the student shape, one shuffle of all words, never the stored order', () => {
  // when `project` is called with the payload, twice
  const first = project(STORED)
  const again = project(STORED)

  // then the result has the keys `titles` and `words` only, the titles in the stored order and
  // the four words in one list, and no word-to-column mapping anywhere in its JSON
  expect(Object.keys(first).sort()).toEqual(['titles', 'words'])
  expect(first.titles).toEqual(['Animals', 'Fruit'])
  expect(sortedOf(first.words)).toEqual(['apple', 'cat', 'dog', 'pear'])
  expect(JSON.stringify(first)).not.toMatch(/column|correct|index|answer/i)

  // and both calls are equal and the order is never the stored one
  expect(again).toEqual(first)
  expect(same(first.words, ['cat', 'dog', 'apple', 'pear'])).toBe(false)

  // and the same words in another arrangement give the same list unless the rotation applies:
  // here the list is never the stored arrangement either, whatever it is
  for (const columns of [
    [
      { title: 'Animals', words: ['apple', 'dog'] },
      { title: 'Fruit', words: ['cat', 'pear'] },
    ],
    [
      { title: 'Animals', words: first.words.slice(0, 2) },
      { title: 'Fruit', words: first.words.slice(2) },
    ],
    [
      { title: 'Animals', words: ['pear', 'dog', 'cat', 'apple'] },
      { title: 'Fruit', words: [] },
    ],
  ]) {
    const result = project({ columns }).words
    const stored = columns.flatMap((column) => column.words)
    expect(sortedOf(result)).toEqual(['apple', 'cat', 'dog', 'pear'])
    expect(same(result, stored)).toBe(false)
    // the one shuffle, or its rotation by one when it equals the stored arrangement
    expect(result).toEqual(
      same(first.words, stored)
        ? [...first.words.slice(1), first.words[0]]
        : first.words,
    )
  }

  // the same in Russian: another arrangement of the same words gives the same list
  const russian = project({
    columns: [
      { title: 'Животные', words: ['кошка', 'собака'] },
      { title: 'Фрукты', words: ['яблоко', 'груша'] },
    ],
  }).words
  const rearranged = [
    { title: 'Животные', words: ['груша', 'кошка'] },
    { title: 'Фрукты', words: ['собака', 'яблоко'] },
  ]
  const storedRu = rearranged.flatMap((column) => column.words)
  expect(project({ columns: rearranged }).words).toEqual(
    same(russian, storedRu) ? [...russian.slice(1), russian[0]] : russian,
  )

  // a payload with one word only has that word and no word under Fruit
  expect(
    project({
      columns: [
        { title: 'Animals', words: ['cat'] },
        { title: 'Fruit', words: [] },
      ],
    }),
  ).toEqual({ titles: ['Animals', 'Fruit'], words: ['cat'] })
})

test('[web-item-sort/R1-S2] `project` keeps the first of a repeated word, leaves out what is not a word, and never folds case', () => {
  // a word repeated is kept once
  const repeated = project({
    columns: [
      { title: 'A', words: ['cat', 'dog', 'cat'] },
      { title: 'B', words: ['pear'] },
    ],
  })
  expect(sortedOf(repeated.words)).toEqual(['cat', 'dog', 'pear'])

  // a word that is null, a number or blank is left out, a title that is not a text reads "", a
  // null column gives the title "" and no word, so every stored column keeps its place
  const mixed = project({
    columns: [
      { title: 5, words: [null, 5, '  ', 'cat'] },
      null,
      { title: 'Fruit', words: 'x' },
    ],
  })
  expect(mixed.titles).toEqual(['', '', 'Fruit'])
  expect(mixed.words).toEqual(['cat'])

  // the Russian payload: six words as a multiset, no case folding and no ё folding, two calls
  // equal, and the sort the shuffle is seeded from is by UTF-16 units
  const russian = {
    columns: [
      { title: 'Животные', words: ['ёж', 'еж', 'Ёж', 'кот'] },
      { title: 'Фрукты', words: ['яблоко', 'ель'] },
    ],
  }
  const ru = project(russian)
  expect(ru.titles).toEqual(['Животные', 'Фрукты'])
  expect(sortedOf(ru.words)).toEqual(['Ёж', 'еж', 'ель', 'кот', 'яблоко', 'ёж'])
  expect(sortedOf(ru.words)[0]).toBe('Ёж')
  expect(sortedOf(ru.words)[5]).toBe('ёж')
  expect(project(russian)).toEqual(ru)
  expect(same(ru.words, ['ёж', 'еж', 'Ёж', 'кот', 'яблоко', 'ель'])).toBe(false)

  // `null`, `{"columns": "x"}` and `{}` give an empty content without throwing
  for (const payload of [null, { columns: 'x' }, {}]) {
    expect(project(payload)).toEqual({ titles: [], words: [] })
  }
})

test('[web-item-sort/R1-S3] `outlineText` gives the non-blank titles joined by " / " and never throws', () => {
  const titled = (...titles: unknown[]) => ({
    columns: titles.map((title) => ({ title, words: [] })),
  })
  expect(outline(titled('Animals', 'Fruit'))).toBe('Animals / Fruit')
  // a blank title is skipped with no separator left over
  expect(outline(titled('Animals', '', 'Fruit'))).toBe('Animals / Fruit')
  expect(outline(titled('', '   '))).toBe('')
  // ten columns
  expect(
    outline(
      titled(
        'Animals',
        'Fruit',
        ...Array.from({ length: 8 }, (_, at) => `A${at + 3}`),
      ),
    ),
  ).toBe('Animals / Fruit / A3 / A4 / A5 / A6 / A7 / A8 / A9 / A10')
  // a null column is skipped, a title that is not a text counts as blank
  expect(outline({ columns: [null, { title: 'Fruit', words: [] }] })).toBe(
    'Fruit',
  )
  expect(outline({ columns: [{ title: 5 }, { title: 'Fruit' }] })).toBe('Fruit')
  expect(outline({ columns: [] })).toBe('')
  // null and unknown data
  expect(outline(null)).toBe('')
  expect(outline({ columns: 'x' })).toBe('')
  // Russian titles and titles that differ by case only, as stored
  expect(outline(titled('Животные', 'Фрукты'))).toBe('Животные / Фрукты')
  expect(outline(titled('Ёж', 'ёж'))).toBe('Ёж / ёж')
  // a no-break space is content, the separator is a space, an ASCII slash and a space
  expect(outline(titled('\u00a0', 'Fruit'))).toBe('\u00a0 / Fruit')
  expect(outline(titled('a', 'b'))).toBe('a / b')
})

// --- the View ---------------------------------------------------------------------------------

type Lang = {
  ui: string
  titles: [string, string]
  words: string[]
  bank: string
  here: string
  start: string
  hint: string
  allPlaced: string
  count: (n: number) => string
  untitled: (n: number) => string
}
const EN: Lang = {
  ui: 'en',
  titles: ['Animals', 'Fruit'],
  // pear, cat, apple, dog, bird, fig
  words: ['pear', 'cat', 'apple', 'dog', 'bird', 'fig'],
  bank: 'Words to sort',
  here: 'Put here',
  start: 'Start again',
  hint: 'Select a word, then select the column it belongs to. Select a placed word to take it back.',
  allPlaced: 'All words are placed.',
  count: (n) => `${n} ${n === 1 ? 'word' : 'words'}`,
  untitled: (n) => `Column ${n}`,
}
const RU: Lang = {
  ui: 'ru',
  titles: ['Животные', 'Фрукты'],
  words: ['груша', 'кот', 'яблоко', 'пёс', 'птица', 'инжир'],
  bank: 'Слова для сортировки',
  here: 'Положить сюда',
  start: 'Начать заново',
  hint: 'Выберите слово, затем столбец, в который оно относится. Чтобы вернуть слово, выберите его в столбце.',
  allPlaced: 'Все слова разложены.',
  count: (n) => {
    const word =
      n % 10 === 1 && n % 100 !== 11
        ? 'слово'
        : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
          ? 'слова'
          : 'слов'
    return `${n} ${word}`
  },
  untitled: (n) => `Столбец ${n}`,
}
const LANGS = [EN, RU]

// The content of R3-S1 (the four words) and of R3-S5 (the six words), in the received order.
const four = (l: Lang): SortContent => ({
  titles: [...l.titles],
  words: [l.words[0], l.words[1], l.words[2], l.words[3]],
})
const six = (l: Lang): SortContent => ({
  titles: [...l.titles],
  words: [...l.words],
})

function show(content: unknown, lang = 'en', extra: object = {}) {
  return render(
    <View content={content as SortContent} lang={lang} {...extra} />,
  )
}
const bankTexts = () => {
  const list = screen.queryByRole('list', {
    name: /^(Words to sort|Слова для сортировки)$/,
  })
  return list
    ? within(list)
        .getAllByRole('button')
        .map((button) => button.textContent)
    : []
}
const columnEls = () => screen.getAllByRole('group')
const placedTexts = (column: number) =>
  within(columnEls()[column])
    .queryAllByRole('listitem')
    .map((item) => item.textContent)
const countLine = (column: number) =>
  within(columnEls()[column]).getByText(/^\d+\s(слов|word)/).textContent
const bankButton = (text: string, nth = 0) =>
  within(
    screen.getByRole('list', {
      name: /^(Words to sort|Слова для сортировки)$/,
    }),
  ).getAllByRole('button', { name: text })[nth]
const placedButton = (column: number, text: string) =>
  within(columnEls()[column]).getByRole('button', { name: text })
const press = (button: HTMLElement) => fireEvent.click(button)
const put = (l: Lang, column: number) =>
  press(screen.getByRole('button', { name: `${l.here}: ${l.titles[column]}` }))
const startAgain = (l: Lang) =>
  screen.getByRole('button', { name: l.start }) as HTMLButtonElement
const statusText = () => screen.getByRole('status').textContent
// Where focus is: 'bank' or the index of the column that holds it, and the control's text.
const focused = () => {
  const node = document.activeElement as HTMLElement
  const column = node.closest('[role="group"]')
  return [
    column
      ? columnEls().indexOf(column as HTMLElement)
      : node.closest('ul')
        ? 'bank'
        : node.tagName,
    node.textContent,
  ]
}
// Place the words by their index in `words` into the column of the pair, in the order given.
function place(l: Lang, pairs: [number, number][]) {
  for (const [word, column] of pairs) {
    press(bankButton(l.words[word]))
    put(l, column)
  }
}

test.each(LANGS)(
  '[web-item-sort/R3-S1] The view shows the instruction, the bank, the columns with their count and "Put here", and "Start again", in this DOM order, UI language $ui',
  async (l) => {
    // given the content of the first run
    await i18next.changeLanguage(l.ui)

    // when the View is shown with no answer, onAnswer, disabled or errors prop
    const { container } = show(four(l), l.ui)

    // then the muted instruction line comes first, not live
    const view = container.firstElementChild as HTMLElement
    const hint = within(view).getByText(l.hint)
    expect(view.firstElementChild).toBe(hint)
    expect(hint.closest('[aria-live], [role="status"]')).toBeNull()

    // and in this DOM order: the bank, the columns and "Start again"
    const bank = screen.getByRole('list', { name: l.bank })
    const groups = columnEls()
    const start = startAgain(l)
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(hint, bank)).toBe(true)
    expect(follows(bank, groups[0])).toBe(true)
    expect(follows(groups[0], groups[1])).toBe(true)
    expect(follows(groups[1], start)).toBe(true)

    // the bank is a caption over a list of the same name with one native button per word in the
    // received order, each named by its text and carrying aria-pressed="false"
    expect(within(view).getAllByText(l.bank)).toHaveLength(1)
    expect(bankTexts()).toEqual(four(l).words)
    for (const button of within(bank).getAllByRole('button')) {
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(button.getAttributeNames().sort()).toEqual([
        'aria-pressed',
        'class',
        'type',
      ])
    }

    // the columns are role=group, named by the title and the count line joined by one space,
    // each with a level-4 heading, the count line, "Put here: <title>" natively disabled and no
    // list while it holds no word
    expect(groups).toHaveLength(2)
    groups.forEach((group, at) => {
      const name = `${l.titles[at]} ${l.count(0)}`
      expect(
        screen.getByRole('group', {
          name: (accessible) => plain(accessible) === name,
        }),
      ).toBe(group)
      expect(within(group).getByRole('heading', { level: 4 }).textContent).toBe(
        l.titles[at],
      )
      expect(plain(countLine(at))).toBe(l.count(0))
      const target = within(group).getByRole('button', {
        name: `${l.here}: ${l.titles[at]}`,
      })
      expect((target as HTMLButtonElement).disabled).toBe(true)
      expect(within(group).queryByRole('list')).toBeNull()
    })

    // "Start again" is disabled and never absent, the View has no heading of its own, no data-*
    // attribute, and no live region besides the one status, empty at mount
    expect(start.disabled).toBe(true)
    expect(within(view).queryAllByRole('heading', { level: 3 })).toHaveLength(0)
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

test('[web-item-sort/R3-S1] A title and a word that look like markup are text, in the nodes and in the accessible names', () => {
  // given the titles `<b>x</b>` and `**a**` with the words `$$a$$` and `[l](u)`
  const { container } = show({
    titles: ['<b>x</b>', '**a**'],
    words: ['$$a$$', '[l](u)'],
  })

  // then the headings and buttons hold the characters as text, no element made from them
  expect(
    columnEls().map((group) => within(group).getByRole('heading').textContent),
  ).toEqual(['<b>x</b>', '**a**'])
  expect(bankTexts()).toEqual(['$$a$$', '[l](u)'])
  expect(
    container.querySelector('b, strong, a, em, code, .katex, math'),
  ).toBeNull()

  // and the accessible names read the characters literally
  expect(
    screen.getByRole('group', {
      name: (name) => plain(name) === '<b>x</b> 0 words',
    }),
  ).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Put here: <b>x</b>' }),
  ).toBeTruthy()
})

test('[web-item-sort/R3-S1] Two equal words are two buttons, told apart by their slot', () => {
  // given the words go, go and went
  show({ titles: ['A', 'B'], words: ['go', 'go', 'went'] })

  // then there are two buttons named "go" and one "went", in the received order
  expect(bankTexts()).toEqual(['go', 'go', 'went'])
  expect(
    within(screen.getByRole('list', { name: 'Words to sort' })).getAllByRole(
      'button',
      { name: 'go' },
    ),
  ).toHaveLength(2)
})

test.each(LANGS)(
  '[web-item-sort/R3-S2] A press on a bank word picks it, a second press cancels, and another word moves the pick, UI language $ui',
  async (l) => {
    // given the View of R3-S1
    await i18next.changeLanguage(l.ui)
    show(four(l), l.ui)
    const [, cat, , dog] = l.words
    const pressed = () =>
      within(screen.getByRole('list', { name: l.bank }))
        .getAllByRole('button')
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.textContent)
    const targets = () =>
      l.titles.map(
        (title) =>
          (
            screen.getByRole('button', {
              name: `${l.here}: ${title}`,
            }) as HTMLButtonElement
          ).disabled,
      )
    const scroll = vi.fn()
    window.scrollTo = scroll

    // when "cat" is pressed, then the bank shows it pressed, every "Put here" is enabled, the
    // word stays, "Start again" is disabled and focus stays on "cat"
    press(bankButton(cat))
    expect(pressed()).toEqual([cat])
    expect(targets()).toEqual([false, false])
    expect(bankTexts()).toEqual(four(l).words)
    expect(startAgain(l).disabled).toBe(true)

    // and a second press cancels it
    press(bankButton(cat))
    expect(pressed()).toEqual([])
    expect(targets()).toEqual([true, true])

    // and a press on "cat" and then on "dog" moves the pick, nothing is placed
    press(bankButton(cat))
    press(bankButton(dog))
    expect(pressed()).toEqual([dog])
    expect(bankTexts()).toEqual(four(l).words)
    expect(startAgain(l).disabled).toBe(true)

    // and the View itself scrolls nothing
    expect(scroll).not.toHaveBeenCalled()
  },
)

test.each(LANGS)(
  '[web-item-sort/R3-S2] A press on a bank word moves no focus by itself: the browser leaves it on the button, UI language $ui',
  async (l) => {
    // given the View of R3-S1 and a spy on every focus call
    await i18next.changeLanguage(l.ui)
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    show(four(l), l.ui)

    // when words are picked, cancelled and moved
    press(bankButton(l.words[1]))
    press(bankButton(l.words[1]))
    press(bankButton(l.words[1]))
    press(bankButton(l.words[3]))

    // then the View called focus never
    expect(focus).not.toHaveBeenCalled()
  },
)

// R3-S3: the cases, each on a fresh copy, each its own test.
test.each(
  LANGS.flatMap((l) => [
    // a middle word of the bank, put in Animals: focus on the next word of the bank
    { l, name: 'a middle word', word: 1, column: 0, bank: [0, 2, 3], focus: 2 },
    // the first word, put in Fruit: the next, "cat"
    {
      l,
      name: 'the first word',
      word: 0,
      column: 1,
      bank: [1, 2, 3],
      focus: 1,
    },
    // the last word, with others remaining: the previous, "apple"
    { l, name: 'the last word', word: 3, column: 0, bank: [0, 1, 2], focus: 2 },
  ]),
)(
  '[web-item-sort/R3-S3] "Put here" puts $name in its column and focus goes to the word that took its place, UI language $l.ui',
  async ({ l, word, column, bank, focus }) => {
    // given the View of R3-S1
    await i18next.changeLanguage(l.ui)
    show(four(l), l.ui)

    // when the word is pressed and then "Put here" of the column
    press(bankButton(l.words[word]))
    put(l, column)

    // then it left the bank, the others stay in the received order, and it stands in its column
    // whose count line reads 1 word, the other column is unchanged
    expect(bankTexts()).toEqual(bank.map((at) => l.words[at]))
    expect(placedTexts(column)).toEqual([l.words[word]])
    expect(placedTexts(1 - column)).toEqual([])
    expect(plain(countLine(column))).toBe(l.count(1))
    expect(plain(countLine(1 - column))).toBe(l.count(0))

    // and "Put here" is disabled again, "Start again" is enabled
    for (const title of l.titles) {
      expect(
        (
          screen.getByRole('button', {
            name: `${l.here}: ${title}`,
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true)
    }
    expect(startAgain(l).disabled).toBe(false)

    // and focus is on the word that took its place, in the bank: never <body>
    expect(focused()).toEqual(['bank', l.words[focus]])
  },
)

test.each(LANGS)(
  '[web-item-sort/R3-S3] A word placed keeps the order of the placing and the other columns stay, UI language $ui',
  async (l) => {
    // given the View of R3-S1
    await i18next.changeLanguage(l.ui)
    show(four(l), l.ui)

    // when "dog" and then "cat" are put in the first column and "pear" in the second
    place(l, [
      [3, 0],
      [1, 0],
      [0, 1],
    ])

    // then the second word placed stands after the first, the counts follow
    expect(placedTexts(0)).toEqual([l.words[3], l.words[1]])
    expect(placedTexts(1)).toEqual([l.words[0]])
    expect(plain(countLine(0))).toBe(l.count(2))
    expect(plain(countLine(1))).toBe(l.count(1))
  },
)

test.each(LANGS)(
  '[web-item-sort/R3-S4] After the last bank word is placed focus goes to the word just placed, not to "Start again", UI language $ui',
  async (l) => {
    // given "pear", "cat" and "apple" placed, only "dog" in the bank
    await i18next.changeLanguage(l.ui)
    show(four(l), l.ui)
    place(l, [
      [0, 1],
      [1, 0],
      [2, 1],
    ])
    expect(bankTexts()).toEqual([l.words[3]])

    // when "dog" is pressed and put in Animals
    press(bankButton(l.words[3]))
    put(l, 0)

    // then the bank shows the muted line in its place, "dog" stands in Animals and focus is on it
    expect(bankTexts()).toEqual([])
    expect(screen.getByText(l.allPlaced).tagName).toBe('P')
    expect(placedTexts(0)).toEqual([l.words[1], l.words[3]])
    expect(focused()).toEqual([0, l.words[3]])
    expect(document.activeElement).not.toBe(startAgain(l))

    // and "Start again" is enabled, the status ends with the sentence, and a further press on
    // the focused word takes "dog" back (one more Enter or Space cannot clear everything)
    expect(startAgain(l).disabled).toBe(false)
    expect(statusText()?.endsWith(l.allPlaced)).toBe(true)
    press(document.activeElement as HTMLElement)
    expect(bankTexts()).toEqual([l.words[3]])
    expect(startAgain(l).disabled).toBe(false)
  },
)

// R3-S5: "Animals" holds cat, dog and bird, "Fruit" holds apple; the bank holds pear and fig.
const placeSix = (l: Lang) =>
  place(l, [
    [1, 0],
    [3, 0],
    [4, 0],
    [2, 1],
  ])

test.each(
  LANGS.flatMap((l) => [
    {
      l,
      name: 'a middle word',
      word: 3,
      column: 0,
      back: [0, 3, 5],
      focus: [0, 4],
    },
    {
      l,
      name: 'the first word',
      word: 1,
      column: 0,
      back: [0, 1, 5],
      focus: [0, 3],
    },
    {
      l,
      name: 'the last word',
      word: 4,
      column: 0,
      back: [0, 4, 5],
      focus: [0, 3],
    },
    // the only word of its column: focus goes to the word that returned to the bank
    {
      l,
      name: 'the only word of its column',
      word: 2,
      column: 1,
      back: [0, 2, 5],
      focus: ['bank', 2],
    },
  ]),
)(
  '[web-item-sort/R3-S5] A press on $name placed takes it back, and focus goes by case, UI language $l.ui',
  async ({ l, word, column, back, focus }) => {
    // given the six words with Animals holding cat, dog and bird, and Fruit holding apple
    await i18next.changeLanguage(l.ui)
    show(six(l), l.ui)
    placeSix(l)
    expect(bankTexts()).toEqual([l.words[0], l.words[5]])

    // when the placed word is pressed
    press(placedButton(column, l.words[word]))

    // then it is in the bank again at its own place by the received order
    expect(bankTexts()).toEqual(back.map((at) => l.words[at]))

    // and the count of its column fell, the status says so, and focus is where the case says
    const left = column === 0 ? 2 : 0
    expect(plain(countLine(column))).toBe(l.count(left))
    const status = plain(statusText())
    expect(status).toContain(l.words[word])
    expect(status).toContain(l.count(left))
    const target = focus[0] === 'bank' ? 'bank' : focus[0]
    expect(focused()).toEqual([target, l.words[focus[1] as number]])
    expect(document.activeElement?.tagName).toBe('BUTTON')
  },
)

test('[web-item-sort/R3-S5] The status of a take-back quotes the word and the column, and a pending pick stays pending', () => {
  // given the six words, cat, dog and bird in Animals, apple in Fruit, and "fig" picked
  show(six(EN))
  placeSix(EN)
  press(bankButton('fig'))

  // when "dog" is taken back
  press(placedButton(0, 'dog'))

  // then the status reads the sentence of the spec, the pick of "fig" stays, and a take-back
  // needed no pick
  expect(plain(statusText())).toBe('“dog” taken back. “Animals” has 2 words.')
  expect(bankButton('fig').getAttribute('aria-pressed')).toBe('true')
  expect(bankButton('dog').getAttribute('aria-pressed')).toBe('false')
  expect(
    (
      screen.getByRole('button', {
        name: 'Put here: Animals',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(false)
})

test.each(LANGS)(
  '[web-item-sort/R3-S6] "Start again" clears every placement and the pick, and focus goes to the first bank word, UI language $ui',
  async (l) => {
    // given "cat" placed in Animals and "apple" picked
    await i18next.changeLanguage(l.ui)
    show(four(l), l.ui)
    place(l, [[1, 0]])
    press(bankButton(l.words[2]))

    // when "Start again" is pressed
    press(startAgain(l))

    // then every column is empty, the bank reads every word in the received order, nothing is
    // picked, the status reads the sentence, and focus is on "pear" in the bank
    expect(placedTexts(0)).toEqual([])
    expect(bankTexts()).toEqual(four(l).words)
    expect(
      within(screen.getByRole('list', { name: l.bank }))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-pressed')),
    ).toEqual(['false', 'false', 'false', 'false'])
    expect(plain(statusText())).toBe(
      l.ui === 'en'
        ? 'Started again. 0 of 4 words placed.'
        : 'Начато заново. Разложено 0 из 4 слов.',
    )
    expect(focused()).toEqual(['bank', l.words[0]])

    // and "Start again" is disabled, so it cannot clear twice
    expect(startAgain(l).disabled).toBe(true)
  },
)

test.each(LANGS)(
  '[web-item-sort/R3-S6] "Start again" with the bank empty puts focus on the first word that returned, UI language $ui',
  async (l) => {
    // given all four words placed, the bank empty
    await i18next.changeLanguage(l.ui)
    show(four(l), l.ui)
    place(l, [
      [0, 1],
      [1, 0],
      [2, 1],
      [3, 0],
    ])
    expect(bankTexts()).toEqual([])

    // when "Start again" is pressed
    press(startAgain(l))

    // then focus is on "pear", the first word of the received order, and the button is disabled
    expect(bankTexts()).toEqual(four(l).words)
    expect(focused()).toEqual(['bank', l.words[0]])
    expect(startAgain(l).disabled).toBe(true)
  },
)

test('[web-item-sort/R3-S7] A word returns to its own place in the bank and equal words are told apart by slot', () => {
  // given the words go, go and went
  show({ titles: ['A', 'B'], words: ['go', 'go', 'went'] })

  // when "went" and the second "go" are put in column 1, then "went" and then "go" are taken back
  press(bankButton('went'))
  press(screen.getByRole('button', { name: 'Put here: A' }))
  press(bankButton('go', 1))
  press(screen.getByRole('button', { name: 'Put here: A' }))
  // then the bank reads one "go" (slot 1)
  expect(bankTexts()).toEqual(['go'])
  press(placedButton(0, 'went'))
  // "went" returns to its own place, after the word of slot 1
  expect(bankTexts()).toEqual(['go', 'went'])
  press(placedButton(0, 'go'))
  // the placed "go" returns before "went"
  expect(bankTexts()).toEqual(['go', 'go', 'went'])
  // and no pick is lost or doubled
  expect(
    within(screen.getByRole('list', { name: 'Words to sort' }))
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-pressed')),
  ).toEqual(['false', 'false', 'false'])
})

test('[web-item-sort/R3-S7] A take-back of the first "go" while the second is placed keeps the slots apart', () => {
  // given "go" (slot 1) placed and "go" (slot 2) in the bank
  show({ titles: ['A', 'B'], words: ['go', 'go', 'went'] })
  press(bankButton('go', 0))
  press(screen.getByRole('button', { name: 'Put here: B' }))

  // then the bank holds the second "go" and "went", and a press on the second picks only it
  expect(bankTexts()).toEqual(['go', 'went'])
  press(bankButton('go', 0))
  expect(bankButton('go', 0).getAttribute('aria-pressed')).toBe('true')
  expect(bankButton('went').getAttribute('aria-pressed')).toBe('false')
  expect(placedTexts(1)).toEqual(['go'])
})

const STATUS = {
  en: {
    selected: '“cat” selected. Select a column to put it in.',
    unselected: '“cat” is no longer selected.',
    placed: (n: string, title = 'Animals') =>
      `“cat” put in “${title}”. It has ${n}.`,
    taken: '“cat” taken back. “Animals” has 0 words.',
    last: '“dog” put in “Animals”. It has 2 words. All words are placed.',
    reset: 'Started again. 0 of 4 words placed.',
    dogSelected: '“dog” selected. Select a column to put it in.',
  },
  ru: {
    selected: 'Выбрано слово «кот». Выберите столбец, в который его положить.',
    unselected: 'Слово «кот» больше не выбрано.',
    placed: (n: string, title = 'Животные') =>
      `Слово «кот» помещено в столбец «${title}». В нём ${n}.`,
    taken: 'Слово «кот» возвращено. В столбце «Животные» 0 слов.',
    last: 'Слово «пёс» помещено в столбец «Животные». В нём 2 слова. Все слова разложены.',
    reset: 'Начато заново. Разложено 0 из 4 слов.',
    dogSelected:
      'Выбрано слово «пёс». Выберите столбец, в который его положить.',
  },
}

test.each(LANGS)(
  '[web-item-sort/R3-S8] Every action is announced once by one polite status that quotes the word and the column, UI language $ui',
  async (l) => {
    // given the View of R3-S1, whose status is empty at mount
    await i18next.changeLanguage(l.ui)
    show(four(l), l.ui)
    const s = STATUS[l.ui as 'en' | 'ru']
    const status = screen.getByRole('status')
    expect(status.textContent).toBe('')
    expect(status.getAttribute('aria-live')).toBeNull()
    const [, cat, , dog] = l.words

    // when "cat" is pressed, pressed again, pressed again and put in Animals
    press(bankButton(cat))
    expect(plain(statusText())).toBe(s.selected)
    press(bankButton(cat))
    expect(plain(statusText())).toBe(s.unselected)
    press(bankButton(cat))
    expect(plain(statusText())).toBe(s.selected)
    put(l, 0)
    expect(plain(statusText())).toBe(s.placed(l.count(1)))

    // and "cat" is taken back
    press(placedButton(0, cat))
    expect(plain(statusText())).toBe(s.taken)

    // and "pear" and "apple" are put in Fruit, "cat" and, last, "dog" in Animals
    place(l, [
      [0, 1],
      [2, 1],
      [1, 0],
    ])
    expect(plain(statusText())).toBe(s.placed(l.count(1)))
    press(bankButton(dog))
    put(l, 0)
    expect(plain(statusText())).toBe(s.last)

    // and "Start again" says the reset
    press(startAgain(l))
    expect(plain(statusText())).toBe(s.reset)

    // and in a further run "cat" and then "dog" is pressed: the second press writes the
    // "selected" text of "dog" only, moving the pick writes no "no longer selected"
    press(bankButton(cat))
    press(bankButton(dog))
    expect(plain(statusText())).toBe(s.dogSelected)

    // and there is still exactly one status region and no other live region
    expect(
      document.querySelectorAll('[role="status"], [aria-live]'),
    ).toHaveLength(1)
  },
)

test('[web-item-sort/R3-S8] A word and a title that look like markup are quoted as text in one text node', () => {
  // given the titles `<b>x</b>` and `**a**` and the words `$$a$$` and `[l](u)`
  show({ titles: ['<b>x</b>', '**a**'], words: ['$$a$$', '[l](u)'] })

  // when `$$a$$` is pressed and put in the first column
  press(bankButton('$$a$$'))
  press(screen.getByRole('button', { name: 'Put here: <b>x</b>' }))

  // then the status is the sentence with the typed characters as text, one text node
  const status = screen.getByRole('status')
  expect(plain(status.textContent)).toBe(
    '“$$a$$” put in “<b>x</b>”. It has 1 word.',
  )
  expect(status.childNodes).toHaveLength(1)
  expect(status.firstChild?.nodeType).toBe(Node.TEXT_NODE)
  expect(status.querySelector('*')).toBeNull()
})

test('[web-item-sort/R3-S8] A blank title is quoted as "Column n" in the status', () => {
  // given a blank second title
  show({ titles: ['Animals', ' '], words: ['cat', 'dog'] })

  // when "dog" is put in the second column
  press(bankButton('dog'))
  press(screen.getByRole('button', { name: 'Put here: Column 2' }))

  // then the status quotes "Column 2"
  expect(plain(statusText())).toBe('“dog” put in “Column 2”. It has 1 word.')
})

test.each(LANGS)(
  '[web-item-sort/R3-S9] The count of a column follows its words and is said with the right plural form, UI language $ui',
  async (l) => {
    // given a content of "Animals" and "Fruit" with 22 words in all
    await i18next.changeLanguage(l.ui)
    const words = Array.from({ length: 22 }, (_, at) => `w${at + 1}`)
    show({ titles: l.titles, words }, l.ui)
    const nameOf = (count: number) =>
      screen.getByRole('group', {
        name: (accessible) =>
          plain(accessible) === `${l.titles[0]} ${l.count(count)}`,
      })

    // when 0, 1, 2, 5, 11 and 21 words are in "Animals" in turn (placed, then taken back)
    const shown: number[] = []
    const check = (count: number) => {
      expect(plain(countLine(0))).toBe(l.count(count))
      expect(nameOf(count)).toBe(columnEls()[0])
      shown.push(count)
    }
    check(0)
    for (let at = 0; at < 21; at += 1) {
      press(bankButton(words[at]))
      put(l, 0)
      if ([1, 2, 5, 11, 21].includes(at + 1)) check(at + 1)
    }
    for (let count = 20; count >= 0; count -= 1) {
      press(placedButton(0, words[count]))
      if ([11, 5, 2, 1, 0].includes(count)) check(count)
    }

    // then the count line read each of them, and the number and its noun are joined by one
    // no-break space, by character code
    expect(shown).toEqual([0, 1, 2, 5, 11, 21, 11, 5, 2, 1, 0])
    const line = countLine(0)!
    expect(line.includes(NBSP)).toBe(true)
    expect(line.charCodeAt(line.indexOf(NBSP))).toBe(0xa0)
    expect(line.split(NBSP)).toHaveLength(2)
    expect(line.includes(' ')).toBe(false)

    // and the count line is no live region
    expect(
      columnEls()[0]
        .querySelector('p')!
        .closest('[aria-live], [role="status"]'),
    ).toBeNull()
  },
)

test('[web-item-sort/R3-S9] The count line of Russian reads the forms «слово», «слова» and «слов»', async () => {
  // given a Russian View with 21 words, and 22 for the "other" form
  await i18next.changeLanguage('ru')
  const words = Array.from({ length: 22 }, (_, at) => `с${at + 1}`)
  show({ titles: RU.titles, words }, 'ru')

  // when 1, 2 and 5 words are placed
  const seen: string[] = []
  for (let at = 0; at < 5; at += 1) {
    press(bankButton(words[at]))
    put(RU, 0)
    if ([0, 1, 4].includes(at)) seen.push(plain(countLine(0)))
  }

  // then the nouns are the right forms
  expect(seen).toEqual(['1 слово', '2 слова', '5 слов'])
})

test.each(LANGS)(
  '[web-item-sort/R3-S14] The state is local and kept by slot while the received words are unchanged, UI language $ui',
  async (l) => {
    // given "cat" placed in Animals and "apple" picked
    await i18next.changeLanguage(l.ui)
    const base = four(l)
    const { rerender } = show(base, l.ui)
    place(l, [[1, 0]])
    press(bankButton(l.words[2]))
    const view = (content: SortContent, extra: object = {}) =>
      rerender(<View content={content} lang={l.ui} {...extra} />)
    const pickedNow = () =>
      screen
        .queryAllByRole('button')
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.textContent)

    // when a title is changed: the placement and the pick stay
    view({ ...base, titles: ['Changed', l.titles[1]] })
    expect(placedTexts(0)).toEqual([l.words[1]])
    expect(pickedNow()).toEqual([l.words[2]])

    // when a third column is added: they stay
    view({ ...base, titles: ['Changed', l.titles[1], 'Third'] })
    expect(columnEls()).toHaveLength(3)
    expect(placedTexts(0)).toEqual([l.words[1]])
    expect(pickedNow()).toEqual([l.words[2]])

    // when "apple" is put in the third column and then the second column is removed: the
    // placements into the column that no longer exists are dropped (the word returns to the
    // bank) and the others stay
    press(screen.getByRole('button', { name: `${l.here}: Third` }))
    expect(placedTexts(2)).toEqual([l.words[2]])
    view({ ...base, titles: ['Changed', l.titles[1]] })
    expect(columnEls()).toHaveLength(2)
    expect(placedTexts(0)).toEqual([l.words[1]])
    expect(bankTexts()).toContain(l.words[2])

    // when the second of three columns is removed (a word in the second, one in the third): the
    // second's word returns to the bank, the first's stays, and the third's moves down with its
    // column, which is now the second
    view({ ...base, titles: ['Changed', l.titles[1], 'Third'] })
    press(bankButton(l.words[2]))
    press(screen.getByRole('button', { name: `${l.here}: ${l.titles[1]}` }))
    press(bankButton(l.words[3]))
    press(screen.getByRole('button', { name: `${l.here}: Third` }))
    expect(placedTexts(1)).toEqual([l.words[2]])
    expect(placedTexts(2)).toEqual([l.words[3]])
    view({ ...base, titles: ['Changed', 'Third'] })
    expect(columnEls()).toHaveLength(2)
    expect(placedTexts(0)).toEqual([l.words[1]])
    expect(placedTexts(1)).toEqual([l.words[3]])
    expect(bankTexts()).toContain(l.words[2])
    expect(bankTexts()).not.toContain(l.words[3])

    // when the text of one word changes: every placement and the pick are dropped
    press(bankButton(l.words[2]))
    view({ ...base, words: [l.words[0], l.words[1], 'changed', l.words[3]] })
    expect(placedTexts(0)).toEqual([])
    expect(pickedNow()).toEqual([])
    expect(bankTexts()).toEqual([l.words[0], l.words[1], 'changed', l.words[3]])

    // when the same words come in another order: dropped as well
    press(bankButton(l.words[0]))
    put(l, 0)
    expect(placedTexts(0)).toEqual([l.words[0]])
    view({ ...base, words: [l.words[1], l.words[0], l.words[2], l.words[3]] })
    expect(placedTexts(0)).toEqual([])

    // and an equal content changes nothing
    press(bankButton(l.words[1]))
    put(l, 0)
    view({ ...base, words: [l.words[1], l.words[0], l.words[2], l.words[3]] })
    expect(placedTexts(0)).toEqual([l.words[1]])
  },
)

test('[web-item-sort/R3-S14] Known limit: with equal neighbouring titles the later column counts as removed', () => {
  // given the titles Animals, Fruit and two blank ones, "cat" in column 3 and "apple" in column 4
  const base = four(EN)
  const titles = ['Animals', 'Fruit', '', '']
  const { rerender } = show({ ...base, titles })
  press(bankButton(EN.words[1]))
  press(screen.getByRole('button', { name: `${EN.here}: Column 3` }))
  press(bankButton(EN.words[2]))
  press(screen.getByRole('button', { name: `${EN.here}: Column 4` }))
  expect(placedTexts(2)).toEqual([EN.words[1]])
  expect(placedTexts(3)).toEqual([EN.words[2]])

  // when column 3 is removed: the View cannot tell it from column 4, so the words of column 4
  // return to the bank and the words of the removed column 3 stay in the column that is now 3
  rerender(<View content={{ ...base, titles: titles.slice(0, 3) }} lang="en" />)
  expect(columnEls()).toHaveLength(3)
  expect(placedTexts(2)).toEqual([EN.words[1]])
  expect(bankTexts()).toContain(EN.words[2])
})

test('[web-item-sort/R3-S14] Without `onAnswer` the other controlled props are ignored: the View works on its own state', () => {
  // given the View with answer, disabled and errors given and no onAnswer
  show(four(EN), 'en', {
    answer: { whatever: 1 },
    disabled: true,
    errors: { 0: ['REQUIRED'], 1: ['INVALID_FORMAT'] },
  })

  // when a word is pressed and put
  press(bankButton('cat'))
  put(EN, 0)

  // then the press changed the placements, nothing is disabled by the prop and nothing is
  // marked invalid
  expect(placedTexts(0)).toEqual(['cat'])
  expect((bankButton('pear') as HTMLButtonElement).disabled).toBe(false)
  expect(document.querySelector('[aria-invalid]')).toBeNull()
})

test('[web-item-sort/R3-S14] The status keeps its text when the placements are dropped, and the same text is then said again with one no-break space', () => {
  // given "cat" placed in Animals (the status reads the placement)
  const base = four(EN)
  const { rerender } = show(base)
  place(EN, [[1, 0]])
  const first = '“cat” put in “Animals”. It has 1 word.'
  expect(plain(statusText())).toBe(first)
  const raw = statusText()

  // when the text of one word changes, the placements are dropped and the status keeps its text
  const changed = { ...base, words: ['pear', 'cat', 'apple', 'dogs'] }
  rerender(<View content={changed} lang="en" />)
  expect(placedTexts(0)).toEqual([])
  expect(statusText()).toBe(raw)

  // and a press on "cat" writes its "selected" text (a placement is always preceded by a pick,
  // so the text equal to the current one is the pick's)
  const selected = '“cat” selected. Select a column to put it in.'
  press(bankButton('cat'))
  expect(statusText()).toBe(selected)

  // and when the words change again the pick is dropped and the status keeps its text, so the
  // same press writes the equal text with one no-break space after it
  rerender(
    <View
      content={{ ...changed, words: ['pear', 'cat', 'apple', 'dog'] }}
      lang="en"
    />,
  )
  expect(statusText()).toBe(selected)
  press(bankButton('cat'))
  const again = statusText()!
  expect(again).toBe(`${selected}${NBSP}`)
  expect(again.charCodeAt(again.length - 1)).toBe(0xa0)

  // and the text after that one is the equal text again, with the space dropped
  press(bankButton('cat'))
  press(bankButton('cat'))
  expect(statusText()).toBe(selected)
})

test('[web-item-sort/R3-S14] A focus move after a pointer press carries preventScroll, a key press does not', () => {
  // given the View of R3-S1 and a spy on the focus calls
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  show(four(EN))

  // when "cat" is put in Animals by a pointer (a click with a detail above 0)
  fireEvent.click(bankButton('cat'), { detail: 1 })
  fireEvent.click(screen.getByRole('button', { name: 'Put here: Animals' }), {
    detail: 1,
  })

  // then focus went to "apple" with the option
  expect(focus).toHaveBeenCalledTimes(1)
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(focus.mock.instances[0]).toBe(bankButton('apple'))

  // and a take-back by a pointer, and "Start again" by a pointer, carry it too
  fireEvent.click(placedButton(0, 'cat'), { detail: 2 })
  expect(focus).toHaveBeenCalledTimes(2)
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })

  // while a key press (a click with no detail) calls focus with no option
  focus.mockClear()
  fireEvent.click(bankButton('cat'))
  fireEvent.click(screen.getByRole('button', { name: 'Put here: Animals' }))
  expect(focus).toHaveBeenCalledTimes(1)
  expect(focus).toHaveBeenCalledWith(undefined)
})

test.each([
  { name: 'no titles and no words', content: { titles: [], words: [] } },
  { name: 'an empty object', content: {} },
  { name: 'null', content: null },
  {
    name: 'one title and two words',
    content: { titles: ['A'], words: ['x', 'y'] },
  },
  {
    name: 'two titles and no word',
    content: { titles: ['A', 'B'], words: [] },
  },
  {
    name: 'titles and words that are not lists',
    content: { titles: 'x', words: 'y' },
  },
])(
  '[web-item-sort/R3-S15] Content with $name shows the muted line and nothing else',
  ({ content }) => {
    // when the View is shown
    show(content)

    // then the muted line shows, with no bank, group or button
    expect(
      screen.getByText('The text appears here as students will see it.'),
    ).toBeTruthy()
    expect(screen.queryByRole('group')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  },
)

test('[web-item-sort/R3-S15] A blank title reads "Column n", a title that is not a text too, and the words that are not texts are left out', () => {
  // a blank second title: the group is named "Column 2 0 words"
  const { unmount } = show({ titles: ['Animals', ''], words: ['cat', 'dog'] })
  expect(
    columnEls().map((group) => within(group).getByRole('heading').textContent),
  ).toEqual(['Animals', 'Column 2'])
  expect(
    screen.getByRole('group', {
      name: (name) => plain(name) === 'Column 2 0 words',
    }),
  ).toBeTruthy()
  unmount()

  // titles 5, null and Fruit: the headings in the stored places
  const second = show({ titles: [5, null, 'Fruit'], words: ['cat', 'dog'] })
  expect(
    columnEls().map((group) => within(group).getByRole('heading').textContent),
  ).toEqual(['Column 1', 'Column 2', 'Fruit'])
  second.unmount()

  // the words null, 5, a blank string and cat: only cat in the bank, in the received order
  show({ titles: ['Animals', 'Fruit'], words: [null, 5, '  ', 'cat'] })
  expect(bankTexts()).toEqual(['cat'])
  expect(document.querySelector('[role="status"]')).not.toBeNull()
})

test.each(LANGS)(
  '[web-item-sort/R3-S16] An empty bank has a text and an empty column has an empty body, UI language $ui',
  async (l) => {
    // given the View of R3-S1 idle
    await i18next.changeLanguage(l.ui)
    show(four(l), l.ui)

    // then each empty column shows its title, the count line, the disabled "Put here" and an
    // empty body (no list, no text beyond the count line)
    columnEls().forEach((group, at) => {
      expect(within(group).queryByRole('list')).toBeNull()
      expect(group.textContent).toBe(
        `${l.titles[at]}${l.count(0).replace(' ', NBSP)}${l.here}`,
      )
    })

    // when "cat" is picked and put in Animals, then every word is placed
    place(l, [
      [1, 0],
      [0, 1],
      [2, 1],
      [3, 0],
    ])

    // then the bank shows the muted line, as a paragraph, in its place
    expect(bankTexts()).toEqual([])
    expect(screen.getByText(l.allPlaced).tagName).toBe('P')
    expect(screen.queryByRole('list', { name: l.bank })).toBeNull()
    expect(screen.getByText(l.bank)).toBeTruthy()
  },
)
