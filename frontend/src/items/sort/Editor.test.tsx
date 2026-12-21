import { readFileSync } from 'node:fs'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { App } from '../../App'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'
import { setWide } from '../../test-viewport'
import { catalogueRowOf } from '../catalogue'
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
  type EditorProps,
} from '../registry'
import { SortEditor, type SortPayload } from './Editor'
import styles from './Editor.module.css'

// The sort Editor over a test registry (web-item-sort R2): the lesson page with the backend
// answered by `fetch` stubs. The entry is not registered yet (group 4 of the change), so the
// tests give the page the application's registry plus a sort entry whose Editor is wrapped in a
// spy (so the emitted payloads can be read), through `ItemTypesContext`, as the reorder tests do.

const fetchMock = vi.fn()
const css = readFileSync(`${import.meta.dirname}/Editor.module.css`, 'utf8')

type Emitted = { columns: { title: string; words: string[] }[] }
const emitted: Emitted[] = []

function SpiedEditor(props: EditorProps<SortPayload>) {
  return (
    <SortEditor
      {...props}
      onChange={(payload) => {
        emitted.push(payload as Emitted)
        props.onChange(payload)
      }}
    />
  )
}

const row = catalogueRowOf('sort')
const sortEntry: AnyItemTypeEntry = {
  code: row.code,
  names: row.names,
  icon: row.icon,
  initialPayload: () => null,
  draftPayload: () => ({
    columns: [
      { title: '', words: [] },
      { title: '', words: [] },
    ],
  }),
  outlineText: () => '',
  Editor: SpiedEditor,
  project: (payload: unknown) => payload,
  View: () => null,
}
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== row.code),
  sortEntry,
]

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
  emitted.length = 0
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
const problem = (status: number, code: string) =>
  new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

const itemsPath = 'teacher/courses/c1/lessons/l1/parts/p1/items'
const NBSP = '\u00a0'

type Col = { title: unknown; words: unknown }
const c = (title: string, ...words: string[]): Col => ({ title, words })
const payloadOf = (...columns: Col[]) => ({ columns })

function itemOf(payload: unknown, version = 1) {
  return {
    id: 's1',
    type: 'sort',
    title: null,
    payload,
    position: 1,
    version,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

type Route = (init?: RequestInit) => Response | Promise<Response>

function backend(
  items: unknown[],
  routes: Record<string, Route> = {},
  targetLanguage: string | null = null,
) {
  const all: Record<string, Route> = {
    'GET me': () =>
      json({
        id: '1',
        name: 'Anna Smith',
        email: 'anna@example.com',
        role: 'TEACHER',
        timeZone: 'UTC',
      }),
    'GET teacher/courses/c1': () =>
      json({
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'en',
        targetLanguage,
      }),
    'GET teacher/courses/c1/lessons': () =>
      json([{ id: 'l1', title: 'Greetings', position: 1 }]),
    'GET teacher/courses/c1/lessons/l1/parts': () =>
      json([{ id: 'p1', title: 'Vocabulary', position: 1 }]),
    [`GET ${itemsPath}`]: () => json(items),
    ...routes,
  }
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`
    const handler = all[key]
    return Promise.resolve(handler ? handler(init) : problem(404, 'NOT_FOUND'))
  })
}

// A Save that succeeds with the payload it was sent.
const savesAs: Route = (init) =>
  json(itemOf(JSON.parse(String(init?.body)).payload, 2))
const patch = `PATCH ${itemsPath}/s1`

const writes = () =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][])
    .map(
      ([url, init]) =>
        `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`,
    )
    .filter((call) => !call.startsWith('GET '))

function open(query: string) {
  return render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={[`/teacher/courses/c1/lessons/l1${query}`]}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
}

const pane = () => screen.getByRole('region', { name: /^(Item|Элемент)$/ })
const bundle = () => (i18next.language === 'ru' ? ru : en)
const label = () => bundle().items.sort.label
const groupEl = () => within(pane()).getByRole('group', { name: label() })
const tr = (key: string, values?: Record<string, unknown>) =>
  i18next.t(`items.sort.${key}`, values) as string
const blocks = () =>
  Array.from(
    groupEl().querySelectorAll(':scope > div > ol > li'),
  ) as HTMLLIElement[]
const inner = (number: number) =>
  blocks()[number - 1].querySelector('[role="group"]') as HTMLElement
const titleInput = (number: number) =>
  within(inner(number)).getByRole('textbox', {
    name: tr('titleLabel'),
  }) as HTMLInputElement
const area = (number: number) =>
  within(inner(number)).getByRole('textbox', {
    name: tr('wordsLabel'),
  }) as HTMLTextAreaElement
const countOf = (number: number) =>
  inner(number).querySelector(`.${styles.count}`) as HTMLElement
const button = (name: string | RegExp, scope: HTMLElement = pane()) =>
  within(scope).getByRole('button', { name }) as HTMLButtonElement
const saveButton = () => button(bundle().items.editor.save)
const discardButton = () => button(bundle().items.editor.discard)
const addColumn = () => button(tr('addColumn'), groupEl())
const removeColumn = (number: number) =>
  button(tr('removeColumnFor', { number }))
const heading = (number: number) => tr('columnHeading', { number })
const up = (number: number) =>
  button(i18next.t('items.move.upFor', { title: heading(number) }))
const down = (number: number) =>
  button(i18next.t('items.move.downFor', { title: heading(number) }))
const note = () =>
  saveButton().closest('footer')!.lastElementChild as HTMLElement
const counters = () =>
  Array.from(groupEl().querySelectorAll(`.${styles.counter}`)) as HTMLElement[]
const typeWords = (number: number, value: string) =>
  fireEvent.change(area(number), { target: { value } })
const typeTitle = (number: number, value: string) =>
  fireEvent.change(titleInput(number), { target: { value } })
const titles = () => blocks().map((_, at) => titleInput(at + 1).value)
const dialog = () => screen.getByRole('dialog')
const confirmRemove = () =>
  fireEvent.click(
    within(dialog()).getByRole('button', { name: tr('removeDialog.confirm') }),
  )
const cancelEvent = () =>
  fireEvent(dialog(), new Event('cancel', { cancelable: true }))
const lastEmitted = () => emitted[emitted.length - 1]
const after = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

async function openSaved(
  payload: unknown,
  routes: Record<string, Route> = {},
  targetLanguage: string | null = null,
) {
  backend([itemOf(payload)], routes, targetLanguage)
  open('?item=s1')
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('group', { name: label() })
}

async function openDraft() {
  backend([])
  open('')
  fireEvent.click(
    await screen.findByRole('button', { name: bundle().items.add }),
  )
  fireEvent.click(
    within(
      screen.getByRole('list', { name: bundle().items.picker.label }),
    ).getByRole('button', {
      name: new RegExp(bundle().items.types.sort.full),
    }),
  )
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('group', { name: label() })
}

async function press() {
  saveButton().focus()
  fireEvent.click(saveButton())
}

const lettered = (...letters: string[]) =>
  payloadOf(...letters.map((letter) => c(letter, `${letter}1`, `${letter}2`)))
const order = () => titles()

test.each([
  {
    ui: 'en' as const,
    target: null,
    first: c('Animals', 'cat', 'dog'),
    second: c('Fruit', 'apple', 'pear', 'ice cream'),
    group: 'Write one word per line. A word can be in one column only.',
    names: {
      heading: 'Column 1',
      up: 'Up: Column 1',
      down: 'Down: Column 1',
      remove: 'Remove column 1',
      removeText: 'Remove column',
      titleLabel: 'Column title',
      wordsLabel: 'Words, one per line',
      count: `2 of 25${NBSP}words`,
      add: 'Add column',
      counters: ['Columns: 2 of 10', 'Words in all columns: 5 of 50'],
    },
  },
  {
    ui: 'ru' as const,
    target: 'ru',
    first: c('Животные', 'кот', 'пёс'),
    second: c('Фрукты', 'яблоко', 'груша', 'сливочное мороженое'),
    group:
      'Пишите по одному слову в строке. Слово может быть только в одном столбце.',
    names: {
      heading: 'Столбец 1',
      up: 'Вверх: Столбец 1',
      down: 'Вниз: Столбец 1',
      remove: 'Удалить столбец 1',
      removeText: 'Удалить столбец',
      titleLabel: 'Название столбца',
      wordsLabel: 'Слова, по одному в строке',
      count: `2 из 25${NBSP}слов`,
      add: 'Добавить столбец',
      counters: ['Столбцов: 2 из 10', 'Слов во всех столбцах: 5 из 50'],
    },
  },
])(
  '[web-item-sort/R2-S1] The editor is a labelled group of column blocks with named controls, UI language $ui',
  async ({ ui, target, first, second, group, names }) => {
    await i18next.changeLanguage(ui)
    await openSaved(payloadOf(first, second), {}, target)

    // the group is named by its legend, described by the hint above the list
    expect(groupEl().tagName).toBe('FIELDSET')
    expect(label()).toBe(ui === 'ru' ? 'Столбцы' : 'Columns')
    const hint = document.getElementById(
      groupEl().getAttribute('aria-describedby')!,
    )!
    expect(hint.textContent).toBe(group)
    expect(hint.className).toContain(styles.hint)
    expect(after(hint, groupEl().querySelector('ol')!)).toBe(true)

    // the columns: items of one ordered list, each holding one inner group named by its h3
    expect(blocks()).toHaveLength(2)
    blocks().forEach((item, at) => {
      expect(item.hasAttribute('role')).toBe(false)
      expect(item.querySelectorAll(':scope > [role="group"]')).toHaveLength(1)
      const h3 = item.querySelector('h3')!
      expect(h3.textContent).toBe(heading(at + 1))
      expect(inner(at + 1).getAttribute('aria-labelledby')).toBe(h3.id)
    })
    expect(inner(1).querySelector('h3')!.textContent).toBe(names.heading)

    // the word buttons, muted, named by their position
    expect(button(names.up).className).toContain('muted')
    expect(button(names.down).className).toContain('muted')
    expect(button(names.remove).textContent).toBe(names.removeText)
    expect(button(names.remove).className).toContain('muted')

    // the title input: labelled, holding the title, the content language, no maxlength
    expect(titleInput(1).value).toBe(first.title)
    expect(titleInput(1).labels![0].textContent).toBe(names.titleLabel)
    expect(titleInput(1).lang).toBe(target ?? 'en')
    expect(titleInput(1).hasAttribute('maxlength')).toBe(false)
    expect(titleInput(2).value).toBe(second.title)

    // the words text area: labelled, one word per line, four rows, the language, no maxlength
    expect(area(1).labels![0].textContent).toBe(names.wordsLabel)
    expect(area(1).value).toBe((first.words as string[]).join('\n'))
    expect(area(2).value).toBe((second.words as string[]).join('\n'))
    expect(area(1).rows).toBe(4)
    expect(area(1).lang).toBe(target ?? 'en')
    expect(area(1).hasAttribute('maxlength')).toBe(false)
    expect(inner(1).querySelector('ul, ol')).toBeNull()

    // no autocapitalize, autocorrect or spellcheck on either input (#768)
    for (const control of [titleInput(1), area(1)]) {
      expect(control.hasAttribute('autocapitalize')).toBe(false)
      expect(control.hasAttribute('autocorrect')).toBe(false)
      expect(control.hasAttribute('spellcheck')).toBe(false)
    }

    // the order in a block: head, title input, text area, count
    expect(after(inner(1).querySelector('h3')!, titleInput(1))).toBe(true)
    expect(after(titleInput(1), area(1))).toBe(true)
    expect(after(area(1), countOf(1))).toBe(true)

    // the count: muted, tabular, no live region, no role; the no-break space joins "25" and
    // the noun by character code, the other spaces are ordinary
    expect(countOf(1).textContent).toBe(names.count)
    expect(countOf(1).hasAttribute('role')).toBe(false)
    expect(countOf(1).closest('[aria-live]')).toBeNull()
    expect(countOf(1).textContent!.split(NBSP)).toHaveLength(2)
    expect(
      countOf(1).textContent!.charCodeAt(
        countOf(1).textContent!.indexOf('25') + 2,
      ),
    ).toBe(0xa0)
    expect(countOf(1).className).not.toContain(styles.over)

    // under the last column: "Add column" with its icon and the two counters, ordinary spaces
    expect(addColumn().querySelector('svg')).not.toBeNull()
    expect(addColumn().textContent).toBe(names.add)
    expect(addColumn().className).toContain('quiet')
    expect(counters().map((each) => each.textContent)).toEqual(names.counters)
    for (const each of counters()) {
      expect(each.textContent).not.toContain(NBSP)
      expect(each.hasAttribute('role')).toBe(false)
      expect(each.closest('[aria-live]')).toBeNull()
    }
    expect(after(addColumn(), counters()[0])).toBe(true)
    expect(after(blocks()[1], addColumn())).toBe(true)
    expect(emitted).toEqual([])
    expect(saveButton()).toBeTruthy()
  },
)

test('[web-item-sort/R2-S2] A column is one stacked block with no container query and no width media query, in the order and with the gaps of the design', async () => {
  await openSaved(
    payloadOf(c('t'.repeat(100), 'w'.repeat(100)), c('Fruit', 'a', 'b', 'c')),
  )
  expect(css).not.toMatch(/@container/)
  expect(css).not.toMatch(/@media\s*\([^)]*(min|max)-(width|inline-size)/)
  expect(css).not.toMatch(/@media[^{]*width/)
  const block = inner(1)
  expect(block.className).toContain(styles.block)
  // the head, the title field and the words field are `--space-group` apart in one column
  expect(css).toMatch(/\.block\s*{[^}]*flex-direction: column/)
  expect(css).toMatch(/\.block\s*{[^}]*gap: var\(--space-group\)/)
  const head = block.querySelector(`.${styles.head}`)!
  expect(head.contains(up(1))).toBe(true)
  expect(head.contains(down(1))).toBe(true)
  expect(head.contains(removeColumn(1))).toBe(true)
  const words = block.querySelector(`.${styles.words}`)!
  expect(words.contains(area(1))).toBe(true)
  expect(words.contains(countOf(1))).toBe(true)
  expect(words.contains(titleInput(1))).toBe(false)
  // the control and its count stand `--space-adjacent` apart
  expect(css).toMatch(/\.words\s*{[^}]*gap: var\(--space-adjacent\)/)
  // the buttons are `--space-button-gap` apart across, `--space-inline` between lines
  expect(css).toMatch(
    /\.actions\s*{[^}]*gap: var\(--space-inline\) var\(--space-button-gap\)/,
  )
  expect(css).toMatch(/\.head\s*{[^}]*flex-wrap: wrap/)
  // columns are divided by a divider with `--space-section` of padding
  expect(css).toMatch(
    /\.column \+ \.column\s*{[^}]*padding-block-start: var\(--space-section\)/,
  )
  expect(css).toMatch(/\.column \+ \.column\s*{[^}]*var\(--color-divider\)/)
  // the counters wrap under "Add column"
  expect(css).toMatch(/\.addRow\s*{[^}]*flex-wrap: wrap/)
  // the long title and word stay in their own controls, whole
  expect(titleInput(1).value).toBe('t'.repeat(100))
  expect(area(1).value).toBe('w'.repeat(100))
  // no raw length or colour in the module
  expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|\d+px/i)
})

const COUNTERS = {
  en: {
    a: ['Columns: 2 of 10', 'Words in all columns: 0 of 50'],
    b: 'Columns: 10 of 10',
    c: 'Words in all columns: 50 of 50',
    d: 'Words in all columns: 51 of 50',
    e: ['Columns: 9 of 10', 'Words in all columns: 46 of 50'],
    f: `26 of 25${NBSP}words`,
    zero: `0 of 25${NBSP}words`,
  },
  ru: {
    a: ['Столбцов: 2 из 10', 'Слов во всех столбцах: 0 из 50'],
    b: 'Столбцов: 10 из 10',
    c: 'Слов во всех столбцах: 50 из 50',
    d: 'Слов во всех столбцах: 51 из 50',
    e: ['Столбцов: 9 из 10', 'Слов во всех столбцах: 46 из 50'],
    f: `26 из 25${NBSP}слов`,
    zero: `0 из 25${NBSP}слов`,
  },
}

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-sort/R2-S3] The counters follow the lists, and the limits are native disabled controls, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const expected = COUNTERS[ui]
    await openDraft()
    const read = () => counters().map((each) => each.textContent)

    // state A
    expect(read()).toEqual(expected.a)
    expect(removeColumn(1).disabled).toBe(true)
    expect(removeColumn(2).disabled).toBe(true)
    expect(up(1).disabled).toBe(true)
    expect(up(2).disabled).toBe(false)
    expect(down(1).disabled).toBe(false)
    expect(down(2).disabled).toBe(true)
    expect(addColumn().disabled).toBe(false)

    // state B: ten columns
    for (let at = 0; at < 8; at += 1) fireEvent.click(addColumn())
    expect(blocks()).toHaveLength(10)
    expect(addColumn().disabled).toBe(true)
    expect(read()[0]).toBe(expected.b)
    for (let at = 1; at <= 10; at += 1) {
      expect(removeColumn(at).disabled).toBe(false)
    }
    expect(up(1).disabled).toBe(true)
    expect(down(10).disabled).toBe(true)
    expect(up(2).disabled).toBe(false)
    expect(down(9).disabled).toBe(false)

    // state C: five words into each
    for (let at = 1; at <= 10; at += 1) typeWords(at, 'a\nb\nc\nd\ne')
    expect(read()[1]).toBe(expected.c)
    expect(counters()[1].className).not.toContain(styles.over)
    expect(counters()[1].querySelector('svg')).toBeNull()

    // state D: a sixth word in the first column
    typeWords(1, 'a\nb\nc\nd\ne\nf')
    expect(read()[1]).toBe(expected.d)
    expect(counters()[1].className).toContain(styles.over)
    expect(counters()[1].querySelector('svg')).not.toBeNull()
    expect(addColumn().disabled).toBe(true)
    expect(writes()).toEqual([])

    // state E: the tenth column removed through its dialog
    fireEvent.click(removeColumn(10))
    confirmRemove()
    expect(blocks()).toHaveLength(9)
    expect(read()).toEqual(expected.e)
    expect(addColumn().disabled).toBe(false)
    expect(counters()[1].className).not.toContain(styles.over)
    cleanup()

    // state F: 26 words in the second column of a fresh draft
    await openDraft()
    typeWords(2, Array.from({ length: 26 }, (_, at) => `w${at}`).join('\n'))
    expect(countOf(2).textContent).toBe(expected.f)
    expect(countOf(2).className).toContain(styles.over)
    expect(countOf(2).querySelector('svg')).not.toBeNull()
    expect(countOf(1).textContent).toBe(expected.zero)
    expect(countOf(1).className).not.toContain(styles.over)
    expect(countOf(1).querySelector('svg')).toBeNull()

    // a disabled control shows no tooltip; the counts are no live region and have no role
    expect(addColumn().hasAttribute('title')).toBe(false)
    expect(removeColumn(1).hasAttribute('title')).toBe(false)
    expect(countOf(2).closest('[aria-live]')).toBeNull()
    expect(countOf(2).hasAttribute('role')).toBe(false)
    expect(css).toMatch(/\.count\s*{[^}]*font-variant-numeric: tabular-nums/)
    expect(css).toMatch(/\.counter\s*{[^}]*font-variant-numeric: tabular-nums/)
  },
)

test('[web-item-sort/R2-S4] Typing emits the columns as typed, and mounting emits nothing', async () => {
  await openSaved(
    payloadOf(
      c('Animals', 'cat', 'dog'),
      c('Fruit', 'apple', 'pear', 'ice cream'),
    ),
  )
  expect(emitted).toEqual([])
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  typeTitle(2, 'Fruits')
  expect(emitted).toHaveLength(1)
  expect(emitted[0]).toEqual({
    columns: [
      { title: 'Animals', words: ['cat', 'dog'] },
      { title: 'Fruits', words: ['apple', 'pear', 'ice cream'] },
    ],
  })
  expect(note().textContent).toBe(en.items.editor.note.unsaved)
  typeTitle(2, 'Fruit')
  expect(emitted).toHaveLength(2)
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  typeWords(2, 'apple\npear\nice cream\npear\nfig')
  expect(emitted).toHaveLength(3)
  expect(lastEmitted().columns[1]).toEqual({
    title: 'Fruit',
    words: ['apple', 'pear', 'ice cream', 'pear', 'fig'],
  })
  expect(lastEmitted().columns[0]).toEqual({
    title: 'Animals',
    words: ['cat', 'dog'],
  })

  typeTitle(1, '')
  expect(lastEmitted().columns[0].title).toBe('')
  typeTitle(1, '   ')
  expect(lastEmitted().columns[0].title).toBe('   ')
  expect(titleInput(1).value).toBe('   ')
  typeTitle(1, ' Animals ')
  expect(lastEmitted().columns[0].title).toBe(' Animals ')
  expect(titleInput(1).value).toBe(' Animals ')
  expect(emitted).toHaveLength(6)

  // the fields keep exactly what was typed, a column with no word is `{title, words: []}`
  typeWords(1, '')
  expect(lastEmitted().columns[0]).toEqual({ title: ' Animals ', words: [] })
  expect(lastEmitted().columns).toHaveLength(2)
  expect(writes()).toEqual([])
})

const CUTS: {
  id: string
  text: string
  words: string[]
  count: number
}[] = [
  {
    id: 'a',
    text: 'cat\ndog\nhorse',
    words: ['cat', 'dog', 'horse'],
    count: 3,
  },
  { id: 'b', text: '  cat  \n\tdog', words: ['cat', 'dog'], count: 2 },
  { id: 'c', text: 'cat\n\n   \ndog\n', words: ['cat', 'dog'], count: 2 },
  { id: 'd', text: 'cat\r\ndog', words: ['cat', 'dog'], count: 2 },
  {
    id: 'e',
    text: 'ice cream\nice  cream',
    words: ['ice cream', 'ice  cream'],
    count: 2,
  },
  { id: 'f1', text: '', words: [], count: 0 },
  { id: 'f2', text: '   \n\n  ', words: [], count: 0 },
  {
    id: 'g',
    text: `${'a'.repeat(100)}\n${'b'.repeat(101)}`,
    words: ['a'.repeat(100), 'b'.repeat(101)],
    count: 2,
  },
  {
    id: 'h',
    text: `${NBSP}\nв${NBSP}лесу`,
    words: [NBSP, `в${NBSP}лесу`],
    count: 2,
  },
  { id: 'i', text: 'Ёж\nёж', words: ['Ёж', 'ёж'], count: 2 },
  { id: 'j', text: 'cat\u2028dog', words: ['cat\u2028dog'], count: 1 },
]

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-sort/R2-S5] The words text is cut at line breaks, each line is trimmed, and blank lines are dropped, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    await openDraft()
    for (const run of CUTS) {
      // each run starts from another text, so the change always fires
      typeWords(1, 'zzz')
      const before = emitted.length
      typeWords(1, run.text)
      expect(emitted.length, run.id).toBe(before + 1)
      expect(lastEmitted().columns[0].words, run.id).toEqual(run.words)
      // the text area keeps the typed characters
      expect(area(1).value.replace(/\r\n/g, '\n'), run.id).toBe(
        run.text.replace(/\r\n/g, '\n'),
      )
      // the count follows at once, with no mark for a word over 100
      expect(countOf(1).textContent, run.id).toBe(
        tr('wordCount', { count: run.count, max: 25 }),
      )
      expect(inner(1).querySelector('[aria-invalid]'), run.id).toBeNull()
      for (const word of lastEmitted().columns[0].words) {
        expect(word.trim() === '' && word !== NBSP, run.id).toBe(false)
      }
    }
    // the counter follows the last run (one word)
    expect(counters()[1].textContent).toBe(
      tr('totalCounter', { count: 1, max: 50 }),
    )
    expect(writes()).toEqual([])
  },
)

const STORED = payloadOf(c('Animals', 'cat', 'dog'), c('Fruit', 'apple'))
const ODD = payloadOf(
  c('A', ' cat ', 'dog'),
  c('B', 'a\nb', 'ice cream'),
  c('C', 'x', '', 'y'),
)

test('[web-item-sort/R2-S6] A saved column is shown with its words one per line', async () => {
  await openSaved(STORED)
  expect(area(1).value).toBe('cat\ndog')
  expect(area(2).value).toBe('apple')
  expect(emitted).toEqual([])
})

test('[web-item-sort/R2-S6] Words the cut cannot reproduce stay until the column is edited, and Discard shows the saved words again', async () => {
  await openSaved(ODD)
  expect(area(1).value).toBe(' cat \ndog')
  expect(area(2).value).toBe('a\nb\nice cream')
  expect(area(3).value).toBe('x\n\ny')
  expect(emitted).toEqual([])

  typeTitle(3, 'Cz')
  expect(emitted).toHaveLength(1)
  expect(emitted[0]).toEqual({
    columns: [
      { title: 'A', words: [' cat ', 'dog'] },
      { title: 'B', words: ['a\nb', 'ice cream'] },
      { title: 'Cz', words: ['x', '', 'y'] },
    ],
  })

  typeWords(2, 'a\nb\nice creams')
  expect(lastEmitted().columns[1].words).toEqual(['a', 'b', 'ice creams'])
  expect(lastEmitted().columns[0].words).toEqual([' cat ', 'dog'])
  expect(lastEmitted().columns[2].words).toEqual(['x', '', 'y'])

  typeWords(1, ' cat \ndogs')
  expect(lastEmitted().columns[0].words).toEqual(['cat', 'dogs'])

  fireEvent.click(discardButton())
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(area(1).value).toBe(' cat \ndog'))
  expect(area(2).value).toBe('a\nb\nice cream')
  expect(area(3).value).toBe('x\n\ny')
  expect(titles()).toEqual(['A', 'B', 'C'])
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(inner(1).querySelector('[aria-invalid]')).toBeNull()
})

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-sort/R2-S7] "Add column" appends an empty column and puts focus on its title input, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    await openSaved(payloadOf(c('A', 'a'), c('B', 'b')))
    fireEvent.click(addColumn())
    expect(blocks()).toHaveLength(3)
    expect(inner(3).querySelector('h3')!.textContent).toBe(heading(3))
    expect(titleInput(3).value).toBe('')
    expect(area(3).value).toBe('')
    expect(countOf(3).textContent).toBe(tr('wordCount', { count: 0, max: 25 }))
    expect(emitted).toHaveLength(1)
    expect(emitted[0]).toEqual({
      columns: [
        { title: 'A', words: ['a'] },
        { title: 'B', words: ['b'] },
        { title: '', words: [] },
      ],
    })
    expect(counters().map((each) => each.textContent)).toEqual([
      tr('columnCounter', { count: 3, max: 10 }),
      tr('totalCounter', { count: 2, max: 50 }),
    ])
    await waitFor(() => expect(document.activeElement).toBe(titleInput(3)))
    expect(document.activeElement).not.toBe(document.body)
    // the new input is brought into view clear of the sticky footer
    expect(
      (Element.prototype.scrollIntoView as ReturnType<typeof vi.fn>).mock
        .contexts,
    ).toContain(titleInput(3))
    expect(groupEl().querySelector('[aria-invalid]')).toBeNull()
    expect(within(groupEl()).queryByRole('alert')).toBeNull()
    expect(writes()).toEqual([])
  },
)

test('[web-item-sort/R2-S7] The tenth column takes the focus and "Add column" is disabled', async () => {
  await openSaved(
    payloadOf(...Array.from({ length: 9 }, (_, at) => c(`T${at}`, `w${at}`))),
  )
  fireEvent.click(addColumn())
  expect(blocks()).toHaveLength(10)
  expect(addColumn().disabled).toBe(true)
  await waitFor(() => expect(document.activeElement).toBe(titleInput(10)))
  expect(document.activeElement).not.toBe(document.body)
})

test.each([
  {
    ui: 'en' as const,
    title: 'Remove column 2?',
    body: 'Column 2, its title and its words are removed from the editor. The item changes when you save.',
    keep: 'Keep column',
    remove: 'Remove column',
    close: 'Close dialog',
  },
  {
    ui: 'ru' as const,
    title: 'Удалить столбец 2?',
    body: 'Столбец 2, его название и его слова удаляются из редактора. Упражнение изменится, когда вы сохраните.',
    keep: 'Оставить столбец',
    remove: 'Удалить столбец',
    close: ru.ui.closeDialog,
  },
])(
  '[web-item-sort/R2-S8] "Remove column" asks first, and each way out of the dialog puts focus on a named control, UI language $ui',
  async ({ ui, title: dialogTitle, body, keep, remove, close }) => {
    await i18next.changeLanguage(ui)
    await openSaved(lettered('A', 'B', 'C', 'D'))
    const emittedBefore = emitted.length

    const opener = removeColumn(2)
    opener.focus()
    fireEvent.click(opener)
    expect(
      within(dialog()).getByRole('heading', { name: dialogTitle }),
    ).toBeTruthy()
    expect(within(dialog()).getByText(body)).toBeTruthy()
    expect(
      within(dialog()).queryByText(/cannot be undone|нельзя отменить/i),
    ).toBeNull()
    const names = within(dialog())
      .getAllByRole('button')
      .map((each) => each.textContent || each.getAttribute('aria-label'))
    expect(names.indexOf(keep)).toBeGreaterThanOrEqual(0)
    expect(names.indexOf(keep)).toBeLessThan(names.indexOf(remove))
    expect(document.activeElement).toBe(button(keep, dialog()))
    expect(button(keep, dialog()).className).toContain('secondary')
    expect(button(remove, dialog()).className).toContain('danger')
    expect(button(close, dialog())).toBeTruthy()
    expect(blocks()).toHaveLength(4)
    expect(emitted).toHaveLength(emittedBefore)
    expect(writes()).toEqual([])

    fireEvent.click(button(keep, dialog()))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeColumn(2))
    expect(order()).toEqual(['A', 'B', 'C', 'D'])
    expect(area(2).value).toBe('B1\nB2')

    fireEvent.click(removeColumn(2))
    cancelEvent()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeColumn(2))

    fireEvent.click(removeColumn(2))
    fireEvent.click(button(close, dialog()))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeColumn(2))
    expect(emitted).toHaveLength(emittedBefore)
    expect(removeColumn(2).className).toContain('muted')
    expect(removeColumn(2).className).not.toContain('danger')
    expect(document.activeElement).not.toBe(document.body)
    expect(writes()).toEqual([])
  },
)

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-sort/R2-S9] A confirmed removal puts focus on the title input that took its place, per case, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const four = () => openSaved(lettered('A', 'B', 'C', 'D'))
    const remove = (number: number) => {
      fireEvent.click(removeColumn(number))
      confirmRemove()
    }

    await four()
    remove(1)
    expect(emitted).toHaveLength(1)
    expect(lastEmitted().columns.map((each) => each.title)).toEqual([
      'B',
      'C',
      'D',
    ])
    await waitFor(() => expect(document.activeElement).toBe(titleInput(1)))
    expect(titleInput(1).value).toBe('B')
    expect(counters().map((each) => each.textContent)).toEqual([
      tr('columnCounter', { count: 3, max: 10 }),
      tr('totalCounter', { count: 6, max: 50 }),
    ])
    cleanup()

    emitted.length = 0
    await four()
    remove(2)
    expect(lastEmitted().columns.map((each) => each.title)).toEqual([
      'A',
      'C',
      'D',
    ])
    await waitFor(() => expect(document.activeElement).toBe(titleInput(2)))
    expect(titleInput(2).value).toBe('C')
    cleanup()

    emitted.length = 0
    await four()
    remove(4)
    expect(lastEmitted().columns.map((each) => each.title)).toEqual([
      'A',
      'B',
      'C',
    ])
    await waitFor(() => expect(document.activeElement).toBe(titleInput(3)))
    expect(titleInput(3).value).toBe('C')
    expect(document.activeElement).not.toBe(document.body)
    cleanup()

    // two columns: "Remove column" is disabled on both, a press opens nothing
    await openSaved(lettered('A', 'B'))
    expect(removeColumn(1).disabled).toBe(true)
    expect(removeColumn(2).disabled).toBe(true)
    fireEvent.click(removeColumn(1))
    expect(screen.queryByRole('dialog')).toBeNull()
    cleanup()

    // the defensive state of one column: disabled too, and the item opens
    await openSaved(lettered('A'))
    expect(blocks()).toHaveLength(1)
    expect(removeColumn(1).disabled).toBe(true)
    expect(up(1).disabled).toBe(true)
    expect(down(1).disabled).toBe(true)
    expect(writes()).toEqual([])
  },
)

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-sort/R2-S10] "Up" and "Down" move a column and focus follows it, per case, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const three = () => openSaved(lettered('A', 'B', 'C'))
    await three()
    fireEvent.click(down(1))
    expect(order()).toEqual(['B', 'A', 'C'])
    expect(emitted).toHaveLength(1)
    expect(document.activeElement).toBe(down(2))
    expect(up(1).disabled).toBe(true)
    expect(down(3).disabled).toBe(true)

    fireEvent.click(down(2))
    expect(order()).toEqual(['B', 'C', 'A'])
    expect(document.activeElement).toBe(up(3))
    expect(up(1).disabled).toBe(true)
    expect(down(3).disabled).toBe(true)

    fireEvent.click(up(3))
    expect(order()).toEqual(['B', 'A', 'C'])
    expect(document.activeElement).toBe(up(2))
    cleanup()

    emitted.length = 0
    await three()
    fireEvent.click(up(3))
    expect(order()).toEqual(['A', 'C', 'B'])
    expect(document.activeElement).toBe(up(2))
    fireEvent.click(up(2))
    expect(order()).toEqual(['C', 'A', 'B'])
    expect(document.activeElement).toBe(down(1))
    expect(document.activeElement).not.toBe(document.body)
    expect(lastEmitted().columns.map((each) => each.title)).toEqual([
      'C',
      'A',
      'B',
    ])
    expect(writes()).toEqual([])
  },
)

test('[web-item-sort/R2-S10] A column takes its title, words and text with it when it moves, and the headings renumber', async () => {
  await openSaved(payloadOf(c('First', 'a', 'b'), c('Second', 'c')))
  fireEvent.click(down(1))
  expect(titleInput(2).value).toBe('First')
  expect(area(2).value).toBe('a\nb')
  expect(countOf(2).textContent).toBe(tr('wordCount', { count: 2, max: 25 }))
  expect(inner(2).querySelector('h3')!.textContent).toBe(heading(2))
  expect(titleInput(1).value).toBe('Second')
})

test('[web-item-sort/R2-S11] The columns keep the typed text, the caret and the focus while typing and after a Save', async () => {
  await openSaved(payloadOf(c('First', 'one'), c('Second', 'two')), {
    [patch]: savesAs,
  })
  typeWords(1, 'one\ntwoo')
  const field = area(1)
  field.focus()
  typeWords(1, 'onxe\ntwoo')
  field.setSelectionRange(2, 2)
  expect(area(1)).toBe(field)
  expect(document.activeElement).toBe(field)
  const input = titleInput(2)
  typeTitle(2, 'Seconds')
  expect(titleInput(2)).toBe(input)

  await press()
  await waitFor(() =>
    expect(note().textContent).toBe(en.items.editor.note.saved),
  )
  expect(writes()).toEqual([patch])
  expect(area(1)).toBe(field)
  expect(field.value).toBe('onxe\ntwoo')
  expect(field.selectionStart).toBe(2)
  expect(titleInput(2)).toBe(input)
})

test('[web-item-sort/R2-S11] A payload that the cut would produce differently matches its own columns, and one of the same shape keeps every input mounted', () => {
  const props = (payload: SortPayload, onChange = () => {}) => (
    <SortEditor
      payload={payload}
      onChange={onChange}
      errors={{}}
      lang="en"
      onBusy={() => {}}
      registerCheck={() => {}}
    />
  )
  const onChange = vi.fn()
  const view = render(
    props(payloadOf(c('A', ' go ', 'home'), c('B', 'x', 'y')), onChange),
  )
  const field = screen.getAllByRole('textbox', {
    name: 'Words, one per line',
  })[1] as HTMLTextAreaElement
  field.focus()
  view.rerender(
    props(payloadOf(c('A', ' go ', 'home'), c('B', 'z', 'w')), onChange),
  )
  const fields = screen.getAllByRole('textbox', { name: 'Words, one per line' })
  expect(fields[1]).toBe(field)
  expect(field.value).toBe('z\nw')
  expect(document.activeElement).toBe(field)
  // the stored words stay as stored while the payload still matches
  expect((fields[0] as HTMLTextAreaElement).value).toBe(' go \nhome')
  expect(onChange).not.toHaveBeenCalled()
})

test('[web-item-sort/R2-S11] "Discard changes" shows the saved columns and drops the unsaved edits', async () => {
  await openSaved(payloadOf(c('First', 'one', 'two'), c('Second', 'three')))
  typeWords(1, 'changed')
  typeTitle(2, 'Other')
  fireEvent.click(addColumn())
  expect(blocks()).toHaveLength(3)
  fireEvent.click(discardButton())
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(blocks()).toHaveLength(2))
  expect(area(1).value).toBe('one\ntwo')
  expect(titles()).toEqual(['First', 'Second'])
  expect(note().textContent).toBe(en.items.editor.note.saved)
})

test('[web-item-sort/R2-S11] "Load saved version" shows the saved columns', async () => {
  await openSaved(payloadOf(c('Mine', 'one')), {
    [patch]: () => problem(409, 'VERSION_CONFLICT'),
    [`GET ${itemsPath}`]: () =>
      json([itemOf(payloadOf(c('Elsewhere', 'two', 'three')), 4)]),
  })
  typeWords(1, 'one\ntoo')
  await press()
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(area(1).value).toBe('two\nthree'))
  expect(titleInput(1).value).toBe('Elsewhere')
})

test('[web-item-sort/R2-S6] A corrupt stored payload opens without a throw and without a change', async () => {
  for (const payload of [
    { columns: 'x' },
    {},
    {
      columns: [
        null,
        { title: 5, words: 'no' },
        { title: 'T', words: [1, 'a'] },
      ],
    },
  ]) {
    await openSaved(payload)
    expect(emitted).toEqual([])
    cleanup()
  }
  await openSaved({
    columns: [null, { title: 5, words: 'no' }, { title: 'T', words: [1, 'a'] }],
  })
  expect(titles()).toEqual(['', '', 'T'])
  expect(area(3).value).toBe('a')
  expect(countOf(3).textContent).toBe(tr('wordCount', { count: 1, max: 25 }))
})
