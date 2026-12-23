import { readFileSync } from 'node:fs'
import { useCallback } from 'react'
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
import rowStyles from '../rowList/RowList.module.css'
import styles from './Editor.module.css'

// The sort Editor over a test registry (web-item-sort R2): the lesson page with the backend
// answered by `fetch` stubs. The entry is not registered yet (group 4 of the change), so the
// tests give the page the application's registry plus a sort entry whose Editor is wrapped in a
// spy (so the emitted payloads can be read), through `ItemTypesContext`, as the reorder tests do.

const fetchMock = vi.fn()
// the editor's rules and the row list shell's, so a negative assertion covers both files
const css = ['Editor.module.css', '../rowList/RowList.module.css']
  .map((file) => readFileSync(`${import.meta.dirname}/${file}`, 'utf8'))
  .join('\n')

type Emitted = { columns: { title: string; words: string[] }[] }
const emitted: Emitted[] = []

// What the registered check returned at each Save press (`null` for no error), and a switch that
// lets a Save through whatever the check found (a stubbed 400 for a state the check never lets
// through, R2-S19 to R2-S22).
const checks: unknown[] = []
let passCheck = false

function SpiedEditor(props: EditorProps<SortPayload>) {
  const { registerCheck } = props
  const spied = useCallback(
    (check: Parameters<typeof registerCheck>[0]) =>
      registerCheck(
        check === null
          ? null
          : () => {
              const found = check()
              checks.push(found ?? null)
              return passCheck ? null : found
            },
      ),
    [registerCheck],
  )
  return (
    <SortEditor
      {...props}
      registerCheck={spied}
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
  checks.length = 0
  passCheck = false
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
  Array.from(
    groupEl().querySelectorAll(`.${rowStyles.counter}`),
  ) as HTMLElement[]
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
    expect(hint.className).toContain(rowStyles.hint)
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
  expect(block.className).toContain(rowStyles.block)
  // the head, the title field and the words field are `--space-group` apart in one column
  expect(css).toMatch(/\.block\s*{[^}]*flex-direction: column/)
  expect(css).toMatch(/\.block\s*{[^}]*gap: var\(--space-group\)/)
  const head = block.querySelector(`.${rowStyles.head}`)!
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
    /\.row \+ \.row\s*{[^}]*padding-block-start: var\(--space-section\)/,
  )
  expect(css).toMatch(/\.row \+ \.row\s*{[^}]*var\(--color-divider\)/)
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
    expect(counters()[1].className).not.toContain(rowStyles.over)
    expect(counters()[1].querySelector('svg')).toBeNull()

    // state D: a sixth word in the first column
    typeWords(1, 'a\nb\nc\nd\ne\nf')
    expect(read()[1]).toBe(expected.d)
    expect(counters()[1].className).toContain(rowStyles.over)
    expect(counters()[1].querySelector('svg')).not.toBeNull()
    expect(addColumn().disabled).toBe(true)
    expect(writes()).toEqual([])

    // state E: the tenth column removed through its dialog
    fireEvent.click(removeColumn(10))
    confirmRemove()
    expect(blocks()).toHaveLength(9)
    expect(read()).toEqual(expected.e)
    expect(addColumn().disabled).toBe(false)
    expect(counters()[1].className).not.toContain(rowStyles.over)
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

  // a Save stops at the stored blank word of column 3: its line and mark are there to be cleared
  await press()
  expect(linesOf(area(3))).toEqual([tr('errors.words.blank')])
  expect(area(3).getAttribute('aria-invalid')).toBe('true')

  fireEvent.click(discardButton())
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(area(1).value).toBe(' cat \ndog'))
  expect(area(2).value).toBe('a\nb\nice cream')
  expect(area(3).value).toBe('x\n\ny')
  expect(titles()).toEqual(['A', 'B', 'C'])
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(marked()).toEqual([])
  expect(linesOf(area(3))).toEqual([])
})

test('[web-item-sort/R2-S6] A stored word with a lone carriage return shows as two lines and is cut in two at the first edit of its column', async () => {
  await openSaved(payloadOf(c('A', 'a\rb', 'c'), c('B', 'x\ry')))
  // the text area turns the lone carriage return into a line feed; nothing is emitted yet
  expect(area(1).value).toBe('a\nb\nc')
  expect(emitted).toEqual([])
  typeWords(1, 'a\nb\nc\nd')
  expect(lastEmitted()).toEqual({
    columns: [
      { title: 'A', words: ['a', 'b', 'c', 'd'] },
      { title: 'B', words: ['x\ry'] },
    ],
  })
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
  await openSaved(payloadOf(c('First', 'one', 'two'), c('Second', 'three', '')))
  typeWords(1, 'changed')
  // a Save stops at the stored blank word of column 2: its line and mark are there to be cleared
  await press()
  expect(linesOf(area(2))).toEqual([tr('errors.words.blank')])
  expect(area(2).getAttribute('aria-invalid')).toBe('true')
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
  expect(marked()).toEqual([])
  expect(linesOf(area(2))).toEqual([])
})

test('[web-item-sort/R2-S11] "Load saved version" shows the saved columns', async () => {
  await openSaved(payloadOf(c('Mine', 'one'), c('Other', 'x', '')), {
    [patch]: () => problem(409, 'VERSION_CONFLICT'),
    [`GET ${itemsPath}`]: () =>
      json([
        itemOf(
          payloadOf(c('Elsewhere', 'two', 'three'), c('Else', 'four', '')),
          4,
        ),
      ]),
  })
  // a Save stops at the stored blank word of column 2: its line and mark are there to be cleared
  await press()
  expect(linesOf(area(2))).toEqual([tr('errors.words.blank')])
  typeWords(1, 'one\ntoo')
  passCheck = true
  await press()
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(area(1).value).toBe('two\nthree'))
  expect(titleInput(1).value).toBe('Elsewhere')
  expect(area(2).value).toBe('four\n')
  expect(marked()).toEqual([])
  expect(linesOf(area(2))).toEqual([])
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

// R2-S12 to R2-S22: the check, the lines, the marks, the live follow and the focus.

type Ui = 'en' | 'ru'
const UIS: { ui: Ui }[] = [{ ui: 'en' }, { ui: 'ru' }]
const marked = () =>
  Array.from(groupEl().querySelectorAll('[aria-invalid="true"]'))
const banner = () => within(pane()).queryByRole('alert')
// The lines a control is described by, in the order of its `aria-describedby`.
const linesOf = (element: Element) =>
  (element.getAttribute('aria-describedby') ?? '').split(' ').flatMap((id) => {
    const node = document.getElementById(id)
    if (node === null) return []
    return node.tagName === 'UL'
      ? Array.from(node.children).map((item) => item.textContent)
      : [node.textContent]
  })
const listLines = () =>
  Array.from(groupEl().querySelectorAll(`.${rowStyles.listEnd} ul li`)).map(
    (item) => item.textContent,
  )
const long = (n = 101) => 'x'.repeat(n)
const words = (n: number, prefix = 'w') =>
  Array.from({ length: n }, (_, at) => `${prefix}${at + 1}`)
const joined = (list: string[]) => list.join('\n')
const invalid = (errors: { field: string; code: string }[]) =>
  new Response(
    JSON.stringify({ status: 400, code: 'VALIDATION_FAILED', errors }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  )
const err = (field: string, code: string) => ({ field, code })
const focused = () => document.activeElement

type Spec = { title?: string; words?: string[] | string }

// The texts of the lines by the language (the plural and the numbers by the bundle's rules).
const T = {
  en: {
    required: 'Enter a title for this column.',
    titleLong: `The title is longer than 100${NBSP}characters. Shorten it.`,
    titleRepeat: 'Another column has this title. Use a different title.',
    noWord: 'Add at least one word.',
    blank: 'A word is empty. Remove the empty line.',
    tooMany: `A column has at most 25${NBSP}words. Remove the extra words.`,
    over: (n: number) =>
      n === 1
        ? `1${NBSP}word is longer than 100${NBSP}characters. Shorten it.`
        : `${n}${NBSP}words are longer than 100${NBSP}characters. Shorten it.`,
    once: (word: string, where: string) =>
      `“${word}” is already in ${where}. A word can be in one column only.`,
    many: (count: number, word: string, where: string) =>
      `${count}\u00a0words are repeated, for example “${word}” in ${where}. A word can be in one column only.`,
    col: (n: number) => `column ${n}`,
    here: 'this column',
    few: `Add at least 2${NBSP}columns.`,
    tooManyColumns: 'Use at most 10\u00a0columns.',
    total: 'Use at most 50\u00a0words in all columns.',
  },
  ru: {
    required: 'Введите название столбца.',
    titleLong: `Название длиннее 100${NBSP}символов. Сократите его.`,
    titleRepeat: 'У другого столбца такое же название. Дайте этому другое.',
    noWord: 'Добавьте хотя бы одно слово.',
    blank: 'Одно из слов пустое. Удалите пустую строку.',
    tooMany: `В столбце не больше 25${NBSP}слов. Уберите лишние слова.`,
    over: (n: number) =>
      `${n}${NBSP}${n === 1 ? 'слово' : n < 5 ? 'слова' : 'слов'} длиннее 100${NBSP}символов. Сократите его.`,
    once: (word: string, where: string) =>
      `Слово «${word}» уже есть в ${where}. Слово может быть только в одном столбце.`,
    many: (count: number, word: string, where: string) =>
      `Повторяются слова (${count}), например «${word}» в ${where}. Слово может быть только в одном столбце.`,
    col: (n: number) => `столбце ${n}`,
    here: 'этом столбце',
    few: `Добавьте не меньше 2${NBSP}столбцов.`,
    tooManyColumns: 'Допускается не больше 10\u00a0столбцов.',
    total: 'Во всех столбцах допускается не больше 50\u00a0слов.',
  },
}

// A saved item of valid columns (one per spec), then every spec typed over it: the values are the
// ones of the case and the item has unsaved changes.
async function fill(ui: Ui, specs: Spec[], routes: Record<string, Route> = {}) {
  await i18next.changeLanguage(ui)
  await openSaved(
    payloadOf(...specs.map((_, at) => c(`Base ${at + 1}`, `base${at + 1}`))),
    routes,
    ui === 'ru' ? 'ru' : null,
  )
  specs.forEach((spec, at) => {
    if (spec.title !== undefined) typeTitle(at + 1, spec.title)
    if (spec.words !== undefined) {
      typeWords(
        at + 1,
        typeof spec.words === 'string' ? spec.words : joined(spec.words),
      )
    }
  })
}

test.each(UIS)(
  '[web-item-sort/R2-S12] A blank, too long or repeated title stops the Save with its line under the title input, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    const run = async (titles: [string, string], extra?: Spec) => {
      await fill(ui, [
        { title: titles[0], words: ['a', 'b'] },
        { title: titles[1], words: extra?.words ?? ['c', 'd'] },
      ])
      await press()
      return titles
    }
    // (a) an empty title and three spaces
    await run(['', '   '])
    expect(writes()).toEqual([])
    expect(checks).toEqual([
      {
        'payload.columns[0].title': ['REQUIRED'],
        'payload.columns[1].title': ['REQUIRED'],
      },
    ])
    for (const at of [1, 2]) {
      expect(titleInput(at).getAttribute('aria-invalid')).toBe('true')
      expect(linesOf(titleInput(at))).toEqual([l.required])
      expect(titleInput(at).className).toContain('invalid')
    }
    expect(marked()).toEqual([titleInput(1), titleInput(2)])
    expect(banner()).toBeNull()
    expect(screen.queryAllByRole('alert')).toEqual([])
    expect(saveButton().disabled).toBe(false)
    expect(saveButton().textContent).toBe(bundle().items.editor.save)
    await waitFor(() => expect(focused()).toBe(titleInput(1)))
    expect(titleInput(1).value).toBe('')
    expect(titleInput(2).value).toBe('   ')
    cleanup()

    // (b) 100 letters passes, 101 does not: only the later one
    fetchMock.mockReset()
    checks.length = 0
    await run(['a'.repeat(100), 'b'.repeat(101)])
    expect(checks).toEqual([{ 'payload.columns[1].title': ['TOO_LONG'] }])
    expect(linesOf(titleInput(1))).toEqual([])
    expect(linesOf(titleInput(2))).toEqual([l.titleLong])
    expect(marked()).toEqual([titleInput(2)])
    await waitFor(() => expect(focused()).toBe(titleInput(2)))
    cleanup()

    // (c) only the later column of two equal titles
    fetchMock.mockReset()
    checks.length = 0
    await run(['Animals', 'Animals'])
    expect(checks).toEqual([{ 'payload.columns[1].title': ['INVALID_FORMAT'] }])
    expect(linesOf(titleInput(2))).toEqual([l.titleRepeat])
    expect(titleInput(1).getAttribute('aria-invalid')).toBeNull()
    cleanup()

    // (f) both too long: neither gets the repeat line
    fetchMock.mockReset()
    checks.length = 0
    await run(['a'.repeat(101), 'a'.repeat(101)])
    expect(linesOf(titleInput(1))).toEqual([l.titleLong])
    expect(linesOf(titleInput(2))).toEqual([l.titleLong])
  },
)

test.each([
  { id: 'd', titles: ['Animals', 'animals'] },
  { id: 'e', titles: ['Animals', 'Animals '] },
  { id: 'g', titles: ['Animals', 'Fruit'], second: ['c', 'Animals'] },
])(
  '[web-item-sort/R2-S12] Titles that differ only by case or a trailing space, or a title that equals a word, send one request: ($id)',
  async ({ titles, second }) => {
    await fill(
      'en',
      [
        { title: titles[0], words: ['a', 'b'] },
        { title: titles[1], words: second ?? ['c', 'd'] },
      ],
      { [patch]: savesAs },
    )
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    expect(checks).toEqual([null])
    expect(marked()).toEqual([])
  },
)

test.each(UIS)(
  '[web-item-sort/R2-S13] A column with no word, too many words or a word over 100 stops the Save, with one block of lines under its text area, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    const cases: { name: string; words: string | string[]; lines: string[] }[] =
      [
        { name: 'a empty', words: '', lines: [l.noWord] },
        { name: 'a spaces', words: '   \n \n', lines: [l.noWord] },
        { name: 'c 26', words: words(26), lines: [l.tooMany] },
        { name: 'd 101', words: ['a'.repeat(100), long()], lines: [l.over(1)] },
        { name: 'e two', words: [long(), long(102)], lines: [l.over(2)] },
        {
          name: 'f both',
          words: [...words(25), long()],
          lines: [l.tooMany, l.over(1)],
        },
      ]
    for (const each of cases) {
      cleanup()
      fetchMock.mockReset()
      checks.length = 0
      await fill(ui, [
        { title: 'A', words: each.words },
        { title: 'B', words: ['x'] },
      ])
      await press()
      expect(writes(), each.name).toEqual([])
      expect(checks, each.name).toHaveLength(1)
      expect(Object.keys(checks[0] as object), each.name).toEqual([
        'payload.columns[0].words',
      ])
      expect(linesOf(area(1)), each.name).toEqual(each.lines)
      expect(area(1).getAttribute('aria-invalid')).toBe('true')
      expect(marked(), each.name).toEqual([area(1)])
      expect(banner(), each.name).toBeNull()
      expect(screen.queryAllByRole('alert')).toEqual([])
      expect(saveButton().disabled).toBe(false)
      // the lines stand between the text area and its count line
      const list = document.getElementById(
        area(1).getAttribute('aria-describedby')!.split(' ')[0],
      )!
      expect(after(area(1), list)).toBe(true)
      expect(after(list, countOf(1))).toBe(true)
      await waitFor(() => expect(focused()).toBe(area(1)))
    }
  },
)

test.each(UIS)(
  '[web-item-sort/R2-S13] 25 words pass: one request is sent, UI language $ui',
  async ({ ui }) => {
    await fill(
      ui,
      [
        { title: 'A', words: words(25) },
        { title: 'B', words: ['x'] },
      ],
      { [patch]: savesAs },
    )
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    expect(marked()).toEqual([])
  },
)

test.each(UIS)(
  '[web-item-sort/R2-S13] A stored blank word is refused, and the first edit of the column re-cuts it and clears the line, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    await i18next.changeLanguage(ui)
    await openSaved(
      payloadOf(c('A', 'a', '', 'b'), c('B', 'x')),
      { [patch]: savesAs },
      ui === 'ru' ? 'ru' : null,
    )
    typeTitle(2, 'B2')
    await press()
    expect(writes()).toEqual([])
    expect(checks).toEqual([{ 'payload.columns[0].words': ['REQUIRED'] }])
    expect(linesOf(area(1))).toEqual([l.blank])
    await waitFor(() => expect(focused()).toBe(area(1)))
    // an unrelated edit of another column does not clear it, the edit of this one does
    typeTitle(2, 'B3')
    expect(linesOf(area(1))).toEqual([l.blank])
    typeWords(1, 'a\n\nbc')
    expect(linesOf(area(1))).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    expect(lastEmitted().columns[0].words).toEqual(['a', 'bc'])
  },
)

type Fill = [string, ...string[]]
const fillOf = (...cols: Fill[]): Spec[] =>
  cols.map(([title, ...list]) => ({ title, words: list }))

test.each(UIS)(
  '[web-item-sort/R2-S14] A repeated word is flagged at its later occurrence with the word and the column of the first, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    const cases: {
      name: string
      cols: Fill[]
      at: number
      lines: string[]
    }[] = [
      {
        name: 'a',
        cols: [
          ['A', 'cat', 'dog'],
          ['B', 'dog', 'bird'],
        ],
        at: 2,
        lines: [l.once('dog', l.col(1))],
      },
      {
        name: 'b',
        cols: [
          ['A', 'cat', 'dog', 'cat'],
          ['B', 'x'],
        ],
        at: 1,
        lines: [l.once('cat', l.here)],
      },
      {
        name: 'c',
        cols: [
          ['A', 'cat', 'dog'],
          ['B', 'dog', 'cat'],
        ],
        at: 2,
        lines: [l.many(2, 'dog', l.col(1))],
      },
      {
        name: 'h',
        cols: [
          ['A', 'cat'],
          ['B', long(), 'cat'],
        ],
        at: 2,
        lines: [l.over(1), l.once('cat', l.col(1))],
      },
      {
        name: 'i',
        cols: [
          ['A', 'dog '],
          ['B', 'dog'],
        ],
        at: 2,
        lines: [l.once('dog', l.col(1))],
      },
      {
        name: 'j',
        cols: [
          ['A', '<b>x</b>', '**a**'],
          ['B', '<b>x</b>'],
        ],
        at: 2,
        lines: [l.once('<b>x</b>', l.col(1))],
      },
    ]
    for (const each of cases) {
      cleanup()
      fetchMock.mockReset()
      checks.length = 0
      await fill(ui, fillOf(...each.cols))
      await press()
      expect(writes(), each.name).toEqual([])
      const flagged = [area(each.at)]
      expect(linesOf(area(each.at)), each.name).toEqual(each.lines)
      expect(marked(), each.name).toEqual(flagged)
      await waitFor(() => expect(focused()).toBe(area(each.at)))
    }
    // (j): a text node, no element made from the characters
    const list = document.getElementById(
      area(2).getAttribute('aria-describedby')!,
    )!
    expect(list.querySelector('b')).toBeNull()
    expect(area(2).value).toBe('<b>x</b>')
    expect(area(1).value).toBe('<b>x</b>\n**a**')
  },
)

test('[web-item-sort/R2-S14] Three columns with one word: the later two are flagged, each with the single line, the first not', async () => {
  await fill('en', fillOf(['A', 'dog'], ['B', 'dog'], ['C', 'dog']))
  await press()
  expect(marked()).toEqual([area(2), area(3)])
  for (const at of [2, 3]) {
    expect(linesOf(area(at))).toEqual([T.en.once('dog', T.en.col(1))])
  }
  await waitFor(() => expect(focused()).toBe(area(2)))
})

test.each([
  {
    name: 'e case and yo',
    cols: [
      ['A', 'Cat', 'ё'],
      ['B', 'cat', 'е'],
    ] as Fill[],
  },
  {
    name: 'f inner spaces',
    cols: [
      ['A', 'ice cream'],
      ['B', 'ice  cream'],
    ] as Fill[],
  },
  {
    name: 'g a title',
    cols: [
      ['A', 'cat'],
      ['cat', 'x'],
    ] as Fill[],
  },
])(
  '[web-item-sort/R2-S14] Words compared exactly send one request: $name',
  async ({ cols }) => {
    await fill('en', fillOf(...cols), { [patch]: savesAs })
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    expect(marked()).toEqual([])
  },
)

test('[web-item-sort/R2-S14] The Russian repeat line for 21 repeated words is the count line, not the single-word line', async () => {
  const same = words(21, 'a')
  await fill('ru', [
    { title: 'A', words: same },
    { title: 'B', words: [...same, 'z'] },
  ])
  await press()
  expect(linesOf(area(2))).toEqual([T.ru.many(21, 'a1', T.ru.col(1))])
  expect(linesOf(area(2))[0]).not.toContain('Слово «')
})

const tenColumns = (per: number[]): Spec[] =>
  per.map((n, at) => ({
    title: `C${at + 1}`,
    words: words(n, `c${at + 1}-`),
  }))
const FIVES = Array.from({ length: 10 }, () => 5)

test.each(UIS)(
  '[web-item-sort/R2-S15] Ten columns of 5 words are accepted, and 51 words in all stop the Save with a list-level message and the banner, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    await fill(ui, tenColumns(FIVES), { [patch]: savesAs })
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    expect(counters()[1].textContent).toBe(
      ui === 'ru'
        ? 'Слов во всех столбцах: 50 из 50'
        : 'Words in all columns: 50 of 50',
    )
    expect(counters()[1].className).not.toContain(rowStyles.over)
    expect(checks).toEqual([null])

    cleanup()
    fetchMock.mockReset()
    checks.length = 0
    await fill(ui, tenColumns([...FIVES.slice(0, 9), 6]))
    await press()
    expect(writes()).toEqual([])
    expect(checks).toEqual([{ 'payload.columns': ['TOO_LONG'] }])
    expect(listLines()).toEqual([l.total])
    expect(marked()).toEqual([])
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(banner()!.textContent).toBe(bundle().errors.VALIDATION_FAILED)
    await waitFor(() => expect(focused()).toBe(saveButton()))
    expect(counters()[1].className).toContain(rowStyles.over)
    expect(counters()[1].querySelector('svg')).not.toBeNull()
  },
)

test('[web-item-sort/R2-S15] A column with no word among 46 words: only its own key, no list line', async () => {
  await fill('en', tenColumns([0, ...FIVES.slice(1, 9), 6]))
  await press()
  expect(Object.keys(checks[0] as object)).toEqual(['payload.columns[0].words'])
  expect(linesOf(area(1))).toEqual([T.en.noWord])
  expect(listLines()).toEqual([])
  expect(banner()).toBeNull()
})

test.each(UIS)(
  '[web-item-sort/R2-S15] One stored column and eleven stored columns are refused with the list-level message and the banner, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    await i18next.changeLanguage(ui)
    await openSaved(
      payloadOf(c('A', 'a')),
      { [patch]: savesAs },
      ui === 'ru' ? 'ru' : null,
    )
    typeTitle(1, 'A2')
    await press()
    expect(writes()).toEqual([])
    expect(checks).toEqual([{ 'payload.columns': ['TOO_SHORT'] }])
    expect(listLines()).toEqual([l.few])
    expect(marked()).toEqual([])
    await waitFor(() => expect(banner()).not.toBeNull())
    await waitFor(() => expect(focused()).toBe(saveButton()))
    // after "Add column" the list-level message is not asked again
    fireEvent.click(addColumn())
    typeTitle(2, 'B')
    typeWords(2, 'b')
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    expect(checks[1]).toBeNull()

    cleanup()
    fetchMock.mockReset()
    checks.length = 0
    await openSaved(
      payloadOf(
        ...Array.from({ length: 11 }, (_, at) => c(`C${at}`, `w${at}`)),
      ),
      {},
      ui === 'ru' ? 'ru' : null,
    )
    typeTitle(1, 'C0b')
    await press()
    expect(checks).toEqual([{ 'payload.columns': ['TOO_LONG'] }])
    expect(listLines()).toEqual([l.tooManyColumns])
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(addColumn().disabled).toBe(true)
  },
)

test('[web-item-sort/R2-S15] A blank title and a total over 50 show together: two keys, one mark, the banner', async () => {
  const specs = tenColumns([...FIVES.slice(0, 9), 6])
  specs[0] = { ...specs[0], title: '' }
  await fill('en', specs)
  await press()
  expect(Object.keys(checks[0] as object)).toEqual([
    'payload.columns[0].title',
    'payload.columns',
  ])
  expect(marked()).toEqual([titleInput(1)])
  expect(listLines()).toEqual([T.en.total])
  await waitFor(() => expect(banner()).not.toBeNull())
  await waitFor(() => expect(focused()).toBe(titleInput(1)))
})

test.each(UIS)(
  '[web-item-sort/R2-S16] Everything the check finds is shown at once and focus goes once to the first marked control, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    await fill(ui, [
      { title: '', words: ['a'] },
      { title: 'B', words: '' },
      { title: 'B', words: ['a', 'c'] },
      { title: 'D', words: [long()] },
    ])
    await press()
    expect(writes()).toEqual([])
    expect(checks).toEqual([
      {
        'payload.columns[0].title': ['REQUIRED'],
        'payload.columns[1].words': ['REQUIRED'],
        'payload.columns[2].title': ['INVALID_FORMAT'],
        'payload.columns[2].words': ['INVALID_FORMAT'],
        'payload.columns[3].words': ['TOO_LONG'],
      },
    ])
    expect(linesOf(titleInput(1))).toEqual([l.required])
    expect(linesOf(area(2))).toEqual([l.noWord])
    expect(linesOf(titleInput(3))).toEqual([l.titleRepeat])
    expect(linesOf(area(3))).toEqual([l.once('a', l.col(1))])
    expect(linesOf(area(4))).toEqual([l.over(1)])
    expect(marked()).toEqual([
      titleInput(1),
      area(2),
      titleInput(3),
      area(3),
      area(4),
    ])
    expect(banner()).toBeNull()
    await waitFor(() => expect(focused()).toBe(titleInput(1)))
  },
)

test('[web-item-sort/R2-S16] The focus per case: the title of column 3 alone, the words of column 2 alone, the total alone', async () => {
  const run = async (specs: Spec[]) => {
    cleanup()
    fetchMock.mockReset()
    checks.length = 0
    await fill('en', specs)
    await press()
  }
  await run([
    { title: 'A', words: ['a'] },
    { title: 'B', words: ['b'] },
    { title: 'A', words: ['c'] },
  ])
  expect(marked()).toEqual([titleInput(3)])
  await waitFor(() => expect(focused()).toBe(titleInput(3)))
  expect(banner()).toBeNull()

  await run([
    { title: 'A', words: ['a'] },
    { title: 'B', words: '' },
    { title: 'C', words: ['c'] },
  ])
  expect(marked()).toEqual([area(2)])
  await waitFor(() => expect(focused()).toBe(area(2)))
  expect(banner()).toBeNull()

  await run(tenColumns([...FIVES.slice(0, 9), 6]))
  expect(marked()).toEqual([])
  expect(listLines()).toEqual([T.en.total])
  await waitFor(() => expect(banner()).not.toBeNull())
  await waitFor(() => expect(focused()).toBe(saveButton()))
})

test('[web-item-sort/R2-S17] One control carries one mark for one key whatever the number of lines, and two keys at it add the banner', async () => {
  await fill('en', [
    { title: 'A', words: [...words(25), long()] },
    { title: 'B', words: ['x'] },
  ])
  await press()
  expect(checks).toEqual([{ 'payload.columns[0].words': ['TOO_LONG'] }])
  const lines = linesOf(area(1))
  expect(lines).toEqual([T.en.tooMany, T.en.over(1)])
  expect(marked()).toEqual([area(1)])
  expect(area(1).getAttribute('aria-describedby')!.split(' ')).toHaveLength(1)
  expect(
    Array.from(groupEl().querySelectorAll('[aria-invalid]')).filter(
      (each) => each.getAttribute('aria-invalid') === 'true',
    ),
  ).toHaveLength(1)
  expect(titleInput(1).getAttribute('aria-invalid')).toBeNull()
  expect(banner()).toBeNull()
  expect(groupEl().querySelector('[role="alert"], [aria-live]')).toBeNull()
  await waitFor(() => expect(focused()).toBe(area(1)))

  // a 400 with two keys at the column marks the same control and adds the banner
  cleanup()
  fetchMock.mockReset()
  passCheck = true
  await fill(
    'en',
    [
      { title: 'A', words: [...words(25), long()] },
      { title: 'B', words: ['x'] },
    ],
    {
      [patch]: () =>
        invalid([
          err('payload.columns[0].words', 'TOO_LONG'),
          err('payload.columns[0].words[25]', 'TOO_LONG'),
        ]),
    },
  )
  await press()
  await waitFor(() => expect(banner()).not.toBeNull())
  expect(marked()).toEqual([area(1)])
  expect(linesOf(area(1))).toEqual([T.en.tooMany, T.en.over(1)])
})

// R2-S18: the lines follow the typing.

const flaggedSpecs = (): Spec[] => [
  { title: '', words: ['a', 'dog'] },
  { title: 'B', words: '' },
  { title: 'B', words: ['a', 'dog'] },
  { title: 'D', words: ['z'] },
]

test.each(UIS)(
  '[web-item-sort/R2-S18] The lines of a flagged column go when their cause is gone, one fix at a time, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    await fill(ui, flaggedSpecs())
    await press()
    expect(marked()).toEqual([titleInput(1), area(2), titleInput(3), area(3)])
    expect(linesOf(area(3))).toEqual([l.many(2, 'a', l.col(1))])
    expect(linesOf(titleInput(3))).toEqual([l.titleRepeat])

    // a title fixed
    typeTitle(1, 'Animals')
    expect(linesOf(titleInput(1))).toEqual([])
    expect(titleInput(1).getAttribute('aria-invalid')).toBeNull()
    expect(marked()).toEqual([area(2), titleInput(3), area(3)])
    // a words column fixed
    typeWords(2, 'x')
    expect(linesOf(area(2))).toEqual([])
    expect(area(2).getAttribute('aria-invalid')).toBeNull()
    // a repeat re-derived while it holds: the count line becomes the single line
    typeWords(1, 'a\nhound')
    expect(linesOf(area(3))).toEqual([l.once('a', l.col(1))])
    expect(area(3).getAttribute('aria-invalid')).toBe('true')
    // a repeat fixed by editing the other column
    typeWords(1, 'ant\nhound')
    expect(linesOf(area(3))).toEqual([])
    expect(area(3).getAttribute('aria-invalid')).toBeNull()
    // the title of column 3 fixed
    typeTitle(3, 'C')
    expect(linesOf(titleInput(3))).toEqual([])
    expect(marked()).toEqual([])
    // a column never flagged, and a column whose flags are gone, get no line by typing
    typeWords(4, 'z\n' + long())
    expect(marked()).toEqual([])
    expect(linesOf(area(4))).toEqual([])
    typeWords(3, 'a\ndog\n' + long())
    expect(marked()).toEqual([])
    expect(linesOf(area(3))).toEqual([])
    // a cause that went does not come back by typing it again
    typeTitle(1, '')
    typeWords(2, '')
    typeWords(1, 'a\ndog')
    typeWords(3, 'a\ndog')
    expect(marked()).toEqual([])
    expect(linesOf(titleInput(1))).toEqual([])
    expect(linesOf(area(2))).toEqual([])
    expect(linesOf(area(3))).toEqual([])
    // the count lines and the counters are live always
    expect(countOf(3).textContent).toBe(tr('wordCount', { count: 2, max: 25 }))
    expect(banner()).toBeNull()
  },
)

test('[web-item-sort/R2-S18] A flagged column that moves up has no earlier column: its repeat goes, and the column now second is not flagged', async () => {
  await fill('en', fillOf(['A', 'dog', 'x'], ['B', 'dog', 'y']))
  await press()
  expect(marked()).toEqual([area(2)])
  fireEvent.click(up(2))
  // the flagged column is first now: no earlier column, so no repeat line and no mark
  expect(titles()).toEqual(['B', 'A'])
  expect(linesOf(area(1))).toEqual([])
  expect(marked()).toEqual([])
  // the column now second repeats too, and is not flagged by the move
  expect(linesOf(area(2))).toEqual([])
  // a Save flags it
  await press()
  expect(marked()).toEqual([area(2)])
  expect(linesOf(area(2))).toEqual([T.en.once('dog', T.en.col(1))])
})

test('[web-item-sort/R2-S18] A flagged column keeps its line with it when it moves, and the line follows the new order', async () => {
  await fill('en', fillOf(['A', 'dog', 'x'], ['B', 'dog', 'y'], ['C', 'z']))
  await press()
  expect(marked()).toEqual([area(2)])
  fireEvent.click(down(2))
  // the flagged column is third now and still repeats the word of column 1
  expect(titles()).toEqual(['A', 'C', 'B'])
  expect(marked()).toEqual([area(3)])
  expect(linesOf(area(3))).toEqual([T.en.once('dog', T.en.col(1))])
})

test('[web-item-sort/R2-S18] A list-level message, a line with no cause in the snapshot and a title line of a 400 stay until the next Save', async () => {
  passCheck = true
  await fill(
    'en',
    [
      { title: 'A', words: ['a'] },
      { title: 'B', words: ['b'] },
    ],
    {
      [patch]: () =>
        invalid([
          err('payload.columns[0].title', 'REQUIRED'),
          err('payload.columns[1].words', 'REQUIRED'),
          err('payload.columns', 'TOO_LONG'),
        ]),
    },
  )
  await press()
  await waitFor(() => expect(marked()).toEqual([titleInput(1), area(2)]))
  expect(linesOf(titleInput(1))).toEqual([T.en.required])
  expect(linesOf(area(2))).toEqual([i18next.t('fieldErrors.REQUIRED')])
  expect(listLines()).toEqual([T.en.total])
  // typing a fixing text does not remove them
  typeTitle(1, 'Animals')
  typeWords(2, 'b\nc')
  expect(linesOf(titleInput(1))).toEqual([T.en.required])
  expect(linesOf(area(2))).toEqual([i18next.t('fieldErrors.REQUIRED')])
  expect(listLines()).toEqual([T.en.total])
  // the next Save starts from empty errors
  passCheck = false
  fetchMock.mockImplementation((url: string, init?: RequestInit) =>
    Promise.resolve(
      `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}` === patch
        ? savesAs(init)
        : json([]),
    ),
  )
  await press()
  await waitFor(() => expect(marked()).toEqual([]))
  expect(listLines()).toEqual([])
})

// R2-S19 to R2-S22: a backend 400.

async function answered(
  ui: Ui,
  specs: Spec[],
  errors: { field: string; code: string }[],
) {
  passCheck = true
  await fill(ui, specs, { [patch]: () => invalid(errors) })
  await press()
  await waitFor(() => expect(writes()).toEqual([patch]))
}
const S19: Spec[] = [
  { title: 'A', words: ['a', long()] },
  { title: 'B', words: words(26) },
  { title: 'C', words: ['a', 'c'] },
]

test.each(UIS)(
  '[web-item-sort/R2-S19] A 400 is mapped to the control of its path: the title lines by their code alone, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    const generic = (code: string) => i18next.t(`fieldErrors.${code}`)
    for (const [code, line] of [
      ['REQUIRED', l.required],
      ['TOO_LONG', l.titleLong],
      ['INVALID_FORMAT', l.titleRepeat],
    ]) {
      cleanup()
      fetchMock.mockReset()
      await answered(ui, S19, [err('payload.columns[0].title', code)])
      await waitFor(() => expect(marked()).toEqual([titleInput(1)]))
      expect(linesOf(titleInput(1))).toEqual([line])
      await waitFor(() => expect(focused()).toBe(titleInput(1)))
      expect(banner()).toBeNull()
    }
    cleanup()
    fetchMock.mockReset()
    await answered(ui, S19, [err('payload.columns[0]', 'REQUIRED')])
    await waitFor(() => expect(marked()).toEqual([titleInput(1)]))
    expect(linesOf(titleInput(1))).toEqual([generic('REQUIRED')])
    await waitFor(() => expect(focused()).toBe(titleInput(1)))
  },
)

test.each(UIS)(
  '[web-item-sort/R2-S19] A 400 at the words is read against the snapshot, and a cause it does not hold shows the generic line, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    await i18next.changeLanguage(ui)
    const generic = (code: string) => i18next.t(`fieldErrors.${code}`)
    const cases: [string, string, number, string[]][] = [
      ['payload.columns[1].words', 'TOO_LONG', 2, [l.tooMany]],
      ['payload.columns[0].words[1]', 'TOO_LONG', 1, [l.over(1)]],
      [
        'payload.columns[2].words[0]',
        'INVALID_FORMAT',
        3,
        [l.once('a', l.col(1))],
      ],
      ['payload.columns[1].words', 'REQUIRED', 2, [generic('REQUIRED')]],
      ['payload.columns[0].words[0]', 'REQUIRED', 1, [generic('REQUIRED')]],
      [
        'payload.columns[1].words[0]',
        'INVALID_FORMAT',
        2,
        [generic('INVALID_FORMAT')],
      ],
      [
        'payload.columns[1].words',
        'INVALID_TYPE',
        2,
        [generic('INVALID_TYPE')],
      ],
    ]
    for (const [field, code, at, lines] of cases) {
      cleanup()
      fetchMock.mockReset()
      await answered(ui, S19, [err(field, code)])
      await waitFor(() => expect(marked()).toEqual([area(at)]))
      expect(linesOf(area(at))).toEqual(lines)
      await waitFor(() => expect(focused()).toBe(area(at)))
      expect(banner()).toBeNull()
      // the typed texts stay
      expect(area(2).value).toBe(joined(words(26)))
    }
  },
)

test.each(UIS)(
  '[web-item-sort/R2-S19] A 400 at the columns shows its list line and the banner, and INVALID_TYPE shows the generic one, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    for (const [code, line] of [
      ['REQUIRED', l.few],
      ['TOO_SHORT', l.few],
      ['TOO_LONG', l.total],
    ]) {
      cleanup()
      fetchMock.mockReset()
      await answered(ui, S19, [err('payload.columns', code)])
      await waitFor(() => expect(banner()).not.toBeNull())
      expect(listLines()).toEqual([line])
      expect(marked()).toEqual([])
      expect(banner()!.getAttribute('role')).toBe('alert')
    }
    cleanup()
    fetchMock.mockReset()
    await answered(ui, S19, [err('payload.columns', 'INVALID_TYPE')])
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(listLines()).toEqual([i18next.t('fieldErrors.INVALID_TYPE')])
    // the generic message of a title and of a text area
    cleanup()
    fetchMock.mockReset()
    await answered(ui, S19, [
      err('payload.columns[0].title', 'INVALID_TYPE'),
      err('payload.columns[1].words', 'INVALID_TYPE'),
    ])
    await waitFor(() => expect(marked()).toEqual([titleInput(1), area(2)]))
    expect(linesOf(titleInput(1))).toEqual([
      i18next.t('fieldErrors.INVALID_TYPE'),
    ])
    expect(linesOf(area(2))).toEqual([i18next.t('fieldErrors.INVALID_TYPE')])
  },
)

test('[web-item-sort/R2-S19] "Use at most 10 columns." reads for a snapshot of eleven columns', async () => {
  passCheck = true
  const specs = Array.from({ length: 11 }, (_, at) => ({
    title: `T${at}`,
    words: [`w${at}`],
  }))
  await fill('en', specs, {
    [patch]: () => invalid([err('payload.columns', 'TOO_LONG')]),
  })
  await press()
  await waitFor(() => expect(listLines()).toEqual([T.en.tooManyColumns]))
})

test.each(UIS)(
  '[web-item-sort/R2-S20] A 400 with several word keys of one column marks one control with one line and adds the banner, UI language $ui',
  async ({ ui }) => {
    const l = T[ui]
    await answered(
      ui,
      [
        { title: 'A', words: ['a', long(), long(102)] },
        { title: 'B', words: ['x'] },
      ],
      [
        err('payload.columns[0].words[1]', 'TOO_LONG'),
        err('payload.columns[0].words[2]', 'TOO_LONG'),
      ],
    )
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(marked()).toEqual([area(1)])
    expect(linesOf(area(1))).toEqual([l.over(2)])
    await waitFor(() => expect(focused()).toBe(area(1)))
  },
)

test('[web-item-sort/R2-S21] The check and a 400 with the same keys read the same, and a key that cannot be placed falls back to the banner', async () => {
  // the check
  await fill('en', fillOf(['A', 'dog'], ['B', 'dog']))
  await press()
  const first = linesOf(area(2))
  expect(first).toEqual([T.en.once('dog', T.en.col(1))])
  expect(checks).toEqual([{ 'payload.columns[1].words': ['INVALID_FORMAT'] }])
  // the same key as a stubbed 400
  cleanup()
  fetchMock.mockReset()
  await answered('en', fillOf(['A', 'dog'], ['B', 'dog']), [
    err('payload.columns[1].words', 'INVALID_FORMAT'),
  ])
  await waitFor(() => expect(marked()).toEqual([area(2)]))
  expect(linesOf(area(2))).toEqual(first)

  for (const errors of [
    [err('payload.columns[9].words', 'REQUIRED')],
    [err('payload', 'UNKNOWN_FIELD')],
    [err('payload', 'INVALID_FORMAT')],
  ]) {
    cleanup()
    fetchMock.mockReset()
    await answered('en', fillOf(['A', 'a'], ['B', 'b']), errors)
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(marked()).toEqual([])
    expect(listLines()).toEqual([])
    await waitFor(() => expect(focused()).toBe(saveButton()))
  }

  cleanup()
  fetchMock.mockReset()
  await answered('en', fillOf(['A', 'a'], ['B', 'b']), [
    err('payload.columns[0].words', 'REQUIRED'),
    err('payload.columns[0]', 'REQUIRED'),
  ])
  await waitFor(() => expect(marked()).toHaveLength(2))
  expect(marked()).toEqual([titleInput(1), area(1)])
  expect(banner()).toBeNull()
  await waitFor(() => expect(focused()).toBe(titleInput(1)))
})

test('[web-item-sort/R2-S22] A 400 that arrives after a column was moved or removed during the Save is mapped by the ids of the Save press', async () => {
  let release: (response: Response) => void = () => {}
  const held = new Promise<Response>((resolve) => {
    release = resolve
  })
  passCheck = true
  await fill('en', fillOf(['A', 'a'], ['B', 'b'], ['C', 'c']), {
    [patch]: () => held,
  })
  await press()
  await waitFor(() => expect(writes()).toEqual([patch]))
  // while it is in flight: remove B, then move A down (the columns now read C, A)
  fireEvent.click(removeColumn(2))
  confirmRemove()
  fireEvent.click(down(1))
  expect(titles()).toEqual(['C', 'A'])
  expect(addColumn().disabled).toBe(false)
  expect(up(2).disabled).toBe(false)
  release(
    invalid([
      err('payload.columns[0].title', 'INVALID_FORMAT'),
      err('payload.columns[1].words', 'REQUIRED'),
    ]),
  )
  await waitFor(() => expect(marked()).toEqual([titleInput(2)]))
  expect(linesOf(titleInput(2))).toEqual([T.en.titleRepeat])
  expect(linesOf(titleInput(1))).toEqual([])
  await waitFor(() => expect(focused()).toBe(titleInput(2)))
  // the key of the removed column went with it: two keys, one mark, the banner
  await waitFor(() => expect(banner()).not.toBeNull())
  expect(titles()).toEqual(['C', 'A'])
  expect(writes()).toEqual([patch])
})

test('[web-item-sort/R2-S19] A marked control that takes the focus has its message and its column head brought into view, except during a press', async () => {
  await fill('en', fillOf(['', 'a'], ['B', 'b']))
  const scroll = vi.mocked(Element.prototype.scrollIntoView)
  scroll.mockClear()
  await press()
  await waitFor(() => expect(focused()).toBe(titleInput(1)))
  const error = document.getElementById(
    titleInput(1).getAttribute('aria-describedby')!,
  )!
  const scrolled = scroll.mock.contexts as Element[]
  expect(scrolled).toContain(error)
  expect(scrolled).toContain(inner(1).firstElementChild)
  // a press that is under way scrolls nothing
  scroll.mockClear()
  fireEvent.pointerDown(titleInput(2))
  titleInput(2).focus()
  expect(scroll).not.toHaveBeenCalled()
})

test('[web-item-sort/R2-S19] A marked words area that takes the focus has its first line and its column head brought into view', async () => {
  await openSaved(payloadOf(c('A', 'a', '', 'b'), c('B', 'x')), {
    [patch]: savesAs,
  })
  const scroll = vi.mocked(Element.prototype.scrollIntoView)
  scroll.mockClear()
  await press()
  await waitFor(() => expect(focused()).toBe(area(1)))
  const list = (area(1).getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id))
    .find((node) => node?.tagName === 'UL')!
  const scrolled = scroll.mock.contexts as Element[]
  expect(list.children).toHaveLength(1)
  expect(scrolled).toContain(list.firstElementChild)
  expect(scrolled).toContain(inner(1).firstElementChild)
})
