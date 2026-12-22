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
import fieldStyles from '../../ui/Field.module.css'
import { catalogueRowOf } from '../catalogue'
import { parseGapMarkup } from '../gapFill/markup'
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
  type EditorProps,
} from '../registry'
import { WordBoxEditor, type WordBoxPayload } from './Editor'
import styles from './Editor.module.css'

// The word-box Editor over a test registry (web-item-word-box R2, part one: the fields, the
// counts, the chips and the emitted form): the lesson page with the backend answered by
// `fetch` stubs. The tests swap the application's entry for a spied one through
// `ItemTypesContext`.

const fetchMock = vi.fn()

const emitted: WordBoxPayload[] = []

// The Editor with a spy on `onChange`.
function SpiedEditor(props: EditorProps<WordBoxPayload>) {
  return (
    <WordBoxEditor
      {...props}
      onChange={(payload) => {
        emitted.push(payload)
        props.onChange(payload)
      }}
    />
  )
}

const row = catalogueRowOf('gap-fill-word-box')
const testEntry: AnyItemTypeEntry = {
  code: row.code,
  names: row.names,
  icon: row.icon,
  initialPayload: () => null,
  draftPayload: () => ({ segments: [], extraWords: [] }),
  outlineText: () => '',
  Editor: SpiedEditor,
  project: (payload: unknown) => payload,
  View: () => null,
}
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== row.code),
  testEntry,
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
type Seg = Record<string, unknown>
const text = (value: string): Seg => ({ type: 'text', text: value })
const gap = (answer: string): Seg => ({ type: 'gap', answer })

function itemOf(
  segments: unknown[],
  extraWords: unknown,
  version = 1,
): Record<string, unknown> {
  const payload: Record<string, unknown> = { segments }
  if (extraWords !== undefined) payload.extraWords = extraWords
  return {
    id: 'w1',
    type: 'gap-fill-word-box',
    title: null,
    payload,
    position: 1,
    version,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

type Route = (init?: RequestInit) => Response | Promise<Response>
const bodies: { payload: WordBoxPayload }[] = []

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
    if (init?.method && init.method !== 'GET' && init.body) {
      bodies.push(JSON.parse(String(init.body)))
    }
    const handler = all[key]
    return Promise.resolve(handler ? handler(init) : problem(404, 'NOT_FOUND'))
  })
  bodies.length = 0
}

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
const textArea = () =>
  within(pane()).getByRole('textbox', {
    name: bundle().items.wordBox.label,
  }) as HTMLTextAreaElement
const extraArea = () =>
  within(pane()).getByRole('textbox', {
    name: bundle().items.wordBox.extraLabel,
  }) as HTMLTextAreaElement
const saveButton = () =>
  within(pane()).getByRole('button', {
    name: bundle().items.editor.save,
  }) as HTMLButtonElement
const discardButton = () =>
  within(pane()).getByRole('button', {
    name: bundle().items.editor.discard,
  }) as HTMLButtonElement
const note = () =>
  saveButton().closest('footer')!.lastElementChild as HTMLElement
const type = (value: string) =>
  fireEvent.change(textArea(), { target: { value } })
const typeExtras = (value: string) =>
  fireEvent.change(extraArea(), { target: { value } })
const described = (area: HTMLElement) =>
  area
    .getAttribute('aria-describedby')!
    .split(' ')
    .map((id) => document.getElementById(id)!)
const limitsLine = () => described(textArea())[1]
const countLine = () => described(extraArea())[1]
const chipList = () =>
  pane().querySelector(`ul.${styles.chips}`) as HTMLUListElement | null
const chipTexts = () =>
  Array.from(chipList()?.querySelectorAll('li') ?? []).map(
    (li) =>
      li.querySelector('span[lang], span:not([class*="hidden"])')!.textContent,
  )
const NBSP = '\u00a0'

async function openSaved(
  segments: unknown[],
  extraWords: unknown,
  routes: Record<string, Route> = {},
  targetLanguage: string | null = null,
) {
  backend([itemOf(segments, extraWords)], routes, targetLanguage)
  open('?item=w1')
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('textbox', { name: bundle().items.wordBox.label })
}

async function openDraft(targetLanguage: string | null = null) {
  backend([], {}, targetLanguage)
  open('')
  fireEvent.click(
    await screen.findByRole('button', { name: bundle().items.add }),
  )
  fireEvent.click(
    within(
      screen.getByRole('list', { name: bundle().items.picker.label }),
    ).getByRole('button', {
      name: new RegExp(bundle().items.types.gapFillWordBox.full),
    }),
  )
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('textbox', { name: bundle().items.wordBox.label })
}

const cat = [
  text('I have a '),
  gap('cat'),
  text(' and a '),
  gap('dog'),
  text('.'),
]
const catRu = [
  text('У меня есть '),
  gap('кот'),
  text(' и '),
  gap('пёс'),
  text('.'),
]

test.each([
  {
    ui: 'en',
    target: null,
    segments: cat,
    extras: ['bird', 'fish'],
    markup: 'I have a [cat] and a [dog].',
    extraText: 'bird\nfish',
    limits: `Gaps: 2 of 25. An answer is up to 100${NBSP}characters. Text between gaps: up to 500${NBSP}characters.`,
    count: `2 of 10${NBSP}extra words`,
  },
  {
    ui: 'ru',
    target: 'ru',
    segments: catRu,
    extras: ['птица'],
    markup: 'У меня есть [кот] и [пёс].',
    extraText: 'птица',
    limits: `Пропусков: 2 из 25. Ответ не длиннее 100${NBSP}символов. Текст между пропусками: не больше 500${NBSP}символов.`,
    count: `1 из 10${NBSP}лишних слов`,
  },
])(
  '[web-item-word-box/R2-S1] The editor is three labelled fields with their hints, counts and chips, UI language $ui',
  async ({
    ui,
    target,
    segments,
    extras,
    markup,
    extraText,
    limits,
    count,
  }) => {
    await i18next.changeLanguage(ui)
    await openSaved(segments, extras, {}, target)
    const area = textArea()
    expect(area.tagName).toBe('TEXTAREA')
    expect(area.rows).toBe(12)
    expect(area.hasAttribute('maxlength')).toBe(false)
    expect(area.value).toBe(markup)
    expect(area.lang).toBe(target ?? 'en')

    const [hint, line] = described(area)
    expect(hint.textContent).toBe(bundle().items.wordBox.hint)
    expect(hint.previousElementSibling).toBe(area)
    expect(line.textContent).toBe(limits)
    expect(hint.nextElementSibling).toBe(line)
    expect(line.className).toContain(fieldStyles.limits)
    expect(line.hasAttribute('role')).toBe(false)
    expect(line.hasAttribute('aria-live')).toBe(false)
    expect(line.textContent).not.toContain('51')
    expect(area.getAttribute('aria-describedby')!.split(' ')).toHaveLength(2)
    expect(area.getAttribute('aria-invalid')).toBeNull()

    const extra = extraArea()
    expect(extra.tagName).toBe('TEXTAREA')
    expect(extra.rows).toBe(3)
    expect(extra.hasAttribute('maxlength')).toBe(false)
    expect(extra.lang).toBe(target ?? 'en')
    expect(extra.value).toBe(extraText)
    const [extraHint, counter] = described(extra)
    expect(extraHint.textContent).toBe(
      i18next.t('items.wordBox.extraHint', { length: 100 }),
    )
    expect(extraHint.previousElementSibling).toBe(extra)
    expect(counter.textContent).toBe(count)
    expect(extraHint.nextElementSibling).toBe(counter)
    expect(counter.className).toContain(styles.count)
    expect(counter.hasAttribute('role')).toBe(false)
    expect(counter.hasAttribute('aria-live')).toBe(false)
    expect(extra.getAttribute('aria-invalid')).toBeNull()

    for (const field of [area, extra]) {
      for (const name of ['autocapitalize', 'autocorrect', 'spellcheck']) {
        expect(field.hasAttribute(name)).toBe(false)
      }
    }

    // the third field: the caption, the note and the chips, in this order after the second field
    const list = chipList()!
    const caption = document.getElementById(
      list.getAttribute('aria-labelledby')!,
    )!
    expect(caption.textContent).toBe(bundle().items.wordBox.boxName)
    expect(caption.nextElementSibling!.textContent).toBe(
      bundle().items.wordBox.boxNote,
    )
    expect(caption.nextElementSibling!.nextElementSibling).toBe(list)
    expect(extra.closest(`.${fieldStyles.field}`)!.nextElementSibling).toBe(
      caption.parentElement,
    )
  },
)

test.each([
  {
    ui: 'en',
    counts: ['0 of 25', '2 of 25', '2 of 25', '25 of 25', '26 of 25'],
    extra: ['0 of 10', '3 of 10', '10 of 10', '11 of 10'],
    lead: 'Gaps: ',
  },
  {
    ui: 'ru',
    counts: ['0 из 25', '2 из 25', '2 из 25', '25 из 25', '26 из 25'],
    extra: ['0 из 10', '3 из 10', '10 из 10', '11 из 10'],
    lead: 'Пропусков: ',
  },
])(
  '[web-item-word-box/R2-S3] The limits line and the count line follow the typed text, UI language $ui',
  async ({ ui, counts, extra, lead }) => {
    await i18next.changeLanguage(ui)
    await openSaved(cat, ['bird', 'fish'], {}, ui === 'ru' ? 'ru' : null)
    const counter = () => limitsLine().textContent!.split('.')[0]
    type('')
    expect(counter()).toBe(`${lead}${counts[0]}`)
    type('a [b] [c]')
    expect(counter()).toBe(`${lead}${counts[1]}`)
    type('a [b] [c] [x')
    expect(counter()).toBe(`${lead}${counts[2]}`)
    const line = limitsLine()
    const class25 = (type('[a]'.repeat(25)), line.className)
    expect(counter()).toBe(`${lead}${counts[3]}`)
    type('[a]'.repeat(26))
    expect(counter()).toBe(`${lead}${counts[4]}`)

    // at 26 the line looks as at 25: no colour, icon or role change, and typing is not blocked
    expect(limitsLine()).toBe(line)
    expect(line.className).toBe(class25)
    expect(line.querySelector('svg')).toBeNull()
    expect(line.hasAttribute('role')).toBe(false)
    expect(line.hasAttribute('aria-live')).toBe(false)
    expect(textArea().value).toBe('[a]'.repeat(26))
    expect(textArea().getAttribute('aria-invalid')).toBeNull()

    const words = (n: number) =>
      Array.from({ length: n }, (_, at) => `w${at}`).join('\n')
    const lineOf = () => countLine()
    typeExtras('')
    expect(lineOf().textContent!.startsWith(extra[0])).toBe(true)
    typeExtras(words(3))
    expect(lineOf().textContent!.startsWith(extra[1])).toBe(true)
    typeExtras(words(10))
    expect(lineOf().textContent!.startsWith(extra[2])).toBe(true)
    const muted = lineOf().className
    expect(lineOf().querySelector('svg')).toBeNull()
    expect(lineOf().className).not.toContain(styles.over)
    typeExtras(words(11))
    expect(lineOf().textContent!.startsWith(extra[3])).toBe(true)
    expect(lineOf().className).toContain(styles.over)
    expect(lineOf().className).not.toBe(muted)
    expect(lineOf().querySelector('svg')).not.toBeNull()
    expect(lineOf().hasAttribute('role')).toBe(false)
    expect(lineOf().hasAttribute('aria-live')).toBe(false)
    expect(extraArea().value).toBe(words(11))
    expect(extraArea().getAttribute('aria-invalid')).toBeNull()
    expect(saveButton().disabled).toBe(false)
  },
)

test('[web-item-word-box/R2-S3] The numbers of both lines go through Intl.NumberFormat in the UI language', async () => {
  for (const ui of ['en', 'ru']) {
    await i18next.changeLanguage(ui)
    await openSaved(cat, [], {}, ui === 'ru' ? 'ru' : null)
    const format = new Intl.NumberFormat(ui)
    // 1,000 gaps would be a long text: 26 is enough to see the format run on the number, and the
    // format of a large number is proven in the copy test through i18next
    type('[a]'.repeat(26))
    expect(limitsLine().textContent).toContain(format.format(26))
    expect(limitsLine().textContent).toContain(format.format(500))
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-item-word-box/R2-S4] Typing emits the parsed segments and the cut extra words, and mounting emits nothing', async () => {
  await openSaved(cat, ['bird', 'fish'])
  // the mount emits nothing and the note reads "Saved" with "Discard" disabled
  expect(emitted).toEqual([])
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  type('I have a [cat] and a [dog]. Go')
  expect(emitted).toHaveLength(1)
  expect(emitted[0]).toEqual({
    segments: parseGapMarkup('I have a [cat] and a [dog]. Go', 'word-box')
      .segments,
    extraWords: ['bird', 'fish'],
  })
  expect(note().textContent).toBe(en.items.editor.note.unsaved)
  type('I have a [cat] and a [dog].')
  expect(emitted).toHaveLength(2)
  expect(emitted[1]).toEqual({ segments: cat, extraWords: ['bird', 'fish'] })
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  type('The [cat] and the \\[dog\\]')
  expect(emitted.at(-1)!.segments).toEqual([
    text('The '),
    gap('cat'),
    text(' and the [dog]'),
  ])
  expect(emitted.at(-1)!.extraWords).toEqual(['bird', 'fish'])

  // typing in one field leaves the other field's emitted value unchanged
  const before = emitted.length
  typeExtras('bird\nfishx')
  expect(emitted).toHaveLength(before + 1)
  expect(emitted.at(-1)).toEqual({
    segments: emitted.at(-2)!.segments,
    extraWords: ['bird', 'fishx'],
  })
  typeExtras('bird\nfish')
  expect(emitted.at(-1)!.extraWords).toEqual(['bird', 'fish'])
  typeExtras('bird\nfish\nfox')
  expect(emitted.at(-1)!.extraWords).toEqual(['bird', 'fish', 'fox'])
  // the text area keeps exactly what was typed
  expect(textArea().value).toBe('The [cat] and the \\[dog\\]')
  expect(extraArea().value).toBe('bird\nfish\nfox')
})

const r2s5 = [
  { label: '(a)', typed: 'cat\ndog\nhorse', words: ['cat', 'dog', 'horse'] },
  { label: '(b)', typed: '  cat  \n\tdog', words: ['cat', 'dog'] },
  { label: '(c)', typed: 'cat\n\n   \ndog\n', words: ['cat', 'dog'] },
  { label: '(d)', typed: 'cat\r\ndog', words: ['cat', 'dog'] },
  {
    label: '(e)',
    typed: 'ice cream\nice  cream',
    words: ['ice cream', 'ice  cream'],
  },
  { label: '(f) empty', typed: '', words: [] },
  { label: '(f) blank', typed: '   \n \n', words: [] },
  {
    label: '(g)',
    typed: `${'a'.repeat(100)}\n${'b'.repeat(101)}`,
    words: ['a'.repeat(100), 'b'.repeat(101)],
  },
  { label: '(h)', typed: '\u00a0', words: ['\u00a0'] },
  { label: '(i)', typed: 'Go\ngo', words: ['Go', 'go'] },
  { label: '(j)', typed: 'cat\u2028dog', words: ['cat\u2028dog'] },
]

test.each(['en', 'ru'].flatMap((ui) => r2s5.map((each) => ({ ui, ...each }))))(
  '[web-item-word-box/R2-S5] The extra words text of the case $label is cut into the expected words, UI language $ui',
  async ({ ui, typed, words }) => {
    await i18next.changeLanguage(ui)
    await openDraft(ui === 'ru' ? 'ru' : null)
    typeExtras('x')
    typeExtras(typed)
    expect(emitted.at(-1)!.extraWords).toEqual(words)
    expect(extraArea().value).toBe(typed.replaceAll('\r\n', '\n'))
    expect(countLine().textContent!.startsWith(`${words.length} `)).toBe(true)
    expect(chipList() === null || words.length > 0).toBe(true)
  },
)

test('[web-item-word-box/R2-S5] The editor emits no blank extra word and shows the count of the cut words', async () => {
  await openDraft()
  typeExtras('cat\n\n   \n\ndog')
  expect(emitted.at(-1)!.extraWords).toEqual(['cat', 'dog'])
  expect(countLine().textContent).toBe(`2 of 10${NBSP}extra words`)
  typeExtras('cat\ndog\nhorse')
  expect(countLine().textContent).toBe(`3 of 10${NBSP}extra words`)
  // a word of 101 letters shows no count mark and no error before a Save
  typeExtras('b'.repeat(101))
  expect(extraArea().getAttribute('aria-invalid')).toBeNull()
  expect(extraArea().value).toBe('b'.repeat(101))
})

test('[web-item-word-box/R2-S6] A saved item is shown as markup and lines (a), and a missing or null extraWords reads as none (c)', async () => {
  await openSaved(
    [text('I '), gap('go'), text(' and '), gap('[x]'), text('.')],
    ['walk'],
  )
  expect(textArea().value).toBe('I [go] and [\\[x\\]].')
  expect(extraArea().value).toBe('walk')
  expect(emitted).toEqual([])
  cleanup()
  for (const extraWords of [undefined, null]) {
    await openSaved([gap('go')], extraWords)
    expect(extraArea().value).toBe('')
    expect(countLine().textContent).toBe(`0 of 10${NBSP}extra words`)
    expect(emitted).toEqual([])
    type('[go] x')
    expect(emitted.at(-1)!.extraWords).toEqual([])
    cleanup()
    emitted.length = 0
  }
})

test('[web-item-word-box/R2-S6] Stored extra words with edge spaces stay emitted until the extra words are edited, and Discard shows the saved values', async () => {
  await openSaved([gap('go')], [' run ', 'walk'])
  expect(extraArea().value).toBe(' run \nwalk')
  expect(countLine().textContent).toBe(`2 of 10${NBSP}extra words`)
  type('[go]s')
  expect(emitted.at(-1)!.extraWords).toEqual([' run ', 'walk'])
  typeExtras(' run \nwalks')
  expect(emitted.at(-1)!.extraWords).toEqual(['run', 'walks'])
  expect(extraArea().value).toBe(' run \nwalks')

  // and a failed Save first leaves a line and a mark on each field
  type('[go')
  typeExtras('go\ngo')
  fireEvent.click(saveButton())
  expect(textArea().getAttribute('aria-invalid')).toBe('true')
  expect(extraArea().getAttribute('aria-invalid')).toBe('true')
  expect(
    pane().querySelectorAll(`.${fieldStyles.error}`).length,
  ).toBeGreaterThan(0)

  fireEvent.click(discardButton())
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(textArea().value).toBe('[go]'))
  expect(extraArea().value).toBe(' run \nwalk')
  expect(countLine().textContent).toBe(`2 of 10${NBSP}extra words`)
  // and no line and no mark of the edit is left
  expect(textArea().getAttribute('aria-invalid')).toBeNull()
  expect(extraArea().getAttribute('aria-invalid')).toBeNull()
  expect(pane().querySelectorAll(`.${fieldStyles.error}`)).toHaveLength(0)
  expect(writes()).toEqual([])
})

test('[web-item-word-box/R2-S6] "Load saved version" shows the saved values of both fields', async () => {
  let patches = 0
  await openSaved([gap('go')], ['walk'], {
    [`PATCH ${itemsPath}/w1`]: () => {
      patches++
      return problem(409, 'VERSION_CONFLICT')
    },
    [`GET ${itemsPath}`]: () =>
      json([itemOf([text('Other '), gap('x')], ['y', 'z'], 4)]),
  })
  // an answer over 100 characters marks its chip; the client does not stop the Save for it
  type(`[${'a'.repeat(101)}] a`)
  typeExtras('walk\nrun')
  expect(chipClasses().some((each) => each.includes(styles.chipOver))).toBe(
    true,
  )
  fireEvent.click(saveButton())
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(textArea().value).toBe('Other [x]'))
  expect(extraArea().value).toBe('y\nz')
  expect(chipClasses().some((each) => each.includes(styles.chipOver))).toBe(
    false,
  )
  expect(chipList()!.querySelectorAll('li')).toHaveLength(3)
  expect(patches).toBe(1)
})

test('[web-item-word-box/R2-S6] A stored answer with edge spaces is shown as it is and trimmed by the first edit of the text', async () => {
  await openSaved([gap(' go ')], ['go'])
  expect(textArea().value).toBe('[ go ]')
  expect(extraArea().value).toBe('go')
  expect(emitted).toEqual([])
  type('[ go ]x')
  expect(emitted.at(-1)).toEqual({
    segments: [gap('go'), text('x')],
    extraWords: ['go'],
  })
  expect(textArea().value).toBe('[ go ]x')
})

test.each([
  { label: 'a line feed', stored: 'a\nb', after: ['a', 'bx'], shown: 'a\nb' },
  {
    label: 'a carriage return',
    stored: 'a\rb',
    after: ['a', 'bx'],
    shown: 'a\nb',
  },
  {
    label: 'a line separator',
    stored: 'a\u2028b',
    after: ['a\u2028bx'],
    shown: 'a\u2028b',
  },
])(
  '[web-item-word-box/R2-S6] A stored extra word with $label inside stays until the extra words are edited',
  async ({ stored, after, shown }) => {
    await openSaved([gap('go')], [stored])
    expect(extraArea().value).toBe(shown)
    expect(emitted).toEqual([])
    type('[go] y')
    expect(emitted.at(-1)!.extraWords).toEqual([stored])
    typeExtras(`${shown}x`)
    expect(emitted.at(-1)!.extraWords).toEqual(after)
  },
)

const chipClasses = () =>
  Array.from(chipList()!.querySelectorAll('li')).map((li) => li.className)

test.each([
  {
    ui: 'en',
    target: null,
    markup: 'I [go] to school and [went] home, [go] again.',
    extras: 'swim\nwalk',
    over: 'x'.repeat(101),
    hidden: ', too long',
    empty: 'Answers and extra words appear here.',
    caption: 'Word box',
    note: 'Students see these words in a different order.',
  },
  {
    ui: 'ru',
    target: 'ru',
    markup: 'Я [иду] в школу и [иду] домой, [шёл] снова.',
    extras: 'плыть\nбежать',
    over: 'ы'.repeat(101),
    hidden: ', слишком длинное',
    empty: 'Здесь появятся ответы и лишние слова.',
    caption: 'Набор слов',
    note: 'Ученики видят эти слова в другом порядке.',
  },
])(
  '[web-item-word-box/R2-S7] The chips show the word box in the written order and mark a word over 100 characters, UI language $ui',
  async ({
    ui,
    target,
    markup,
    extras,
    over,
    hidden,
    empty,
    caption,
    note,
  }) => {
    await i18next.changeLanguage(ui)
    await openDraft(target)
    expect(chipList()).toBeNull()
    expect(pane().textContent).toContain(empty)
    type(markup)
    typeExtras(extras)
    const answers = [...markup.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])
    const words = [...answers, ...extras.split('\n')]
    expect(chipTexts()).toEqual(words)
    expect(pane().textContent).not.toContain(empty)

    const list = chipList()!
    expect(list.tagName).toBe('UL')
    expect(
      document.getElementById(list.getAttribute('aria-labelledby')!)!
        .textContent,
    ).toBe(caption)
    expect(within(pane()).getByText(note)).toBeDefined()
    for (const li of list.querySelectorAll('li')) {
      expect(li.querySelector('button')).toBeNull()
      expect(li.hasAttribute('role')).toBe(false)
      expect(li.hasAttribute('tabindex')).toBe(false)
      expect(li.className).not.toContain(styles.chipOver)
      expect(li.querySelector('svg')).toBeNull()
    }
    expect(list.lang).toBe(target ?? 'en')

    // a word of 101 letters is marked as it is typed, the others are not
    typeExtras(`${over}\n${extras.split('\n')[1]}`)
    const marked = chipList()!.querySelectorAll('li')[answers.length]
    expect(marked.className).toContain(styles.chipOver)
    expect(marked.querySelector('svg')).not.toBeNull()
    expect(marked.textContent).toBe(`${over}${hidden}`)
    expect(
      chipClasses().filter((each) => each.includes(styles.chipOver)),
    ).toHaveLength(1)

    // a repeated extra word is not marked on its chip
    typeExtras('go\ngo')
    expect(
      chipClasses().filter((each) => each.includes(styles.chipOver)),
    ).toHaveLength(0)

    // no text and no extra words: the empty line stands in the place of the list
    type('')
    typeExtras('')
    expect(chipList()).toBeNull()
    expect(pane().textContent).toContain(empty)

    // a blank answer shows no chip
    type('[go] [] [ ]')
    expect(chipTexts()).toEqual(['go'])
  },
)

test('[web-item-word-box/R2-S19] A slash and a star are plain characters of an answer, and an answer is trimmed', async () => {
  await openDraft()
  type('I [kitty/cat] and [a*b]')
  expect(emitted.at(-1)!.segments).toEqual([
    text('I '),
    gap('kitty/cat'),
    text(' and '),
    gap('a*b'),
  ])
  expect(chipTexts()).toEqual(['kitty/cat', 'a*b'])
  type('I [ go ] and [go]')
  expect(emitted.at(-1)!.segments).toEqual([
    text('I '),
    gap('go'),
    text(' and '),
    gap('go'),
  ])
  for (const [markup, answer] of [
    ['[a\\]b]', 'a]b'],
    ['[a\\[b]', 'a[b'],
    ['[a\\\\b]', 'a\\b'],
    ['[a\\/b]', 'a/b'],
  ]) {
    type(markup)
    expect(emitted.at(-1)!.segments).toEqual([gap(answer)])
  }
})

test('[web-item-word-box/R2-S19] A gap may stand anywhere, and no empty text or two texts in a row are emitted', async () => {
  await openDraft()
  const cases: [string, Seg[]][] = [
    ['[a]', [gap('a')]],
    ['[a][b]', [gap('a'), gap('b')]],
    ['[a] [b]', [gap('a'), text(' '), gap('b')]],
    ['x [a]', [text('x '), gap('a')]],
    ['[a] x', [gap('a'), text(' x')]],
    ['[a]  ', [gap('a'), text('  ')]],
  ]
  for (const [markup, segments] of cases) {
    type(markup)
    expect(emitted.at(-1)!.segments).toEqual(segments)
    const types = (emitted.at(-1)!.segments as Seg[]).map((s) => s.type)
    for (let at = 1; at < types.length; at += 1) {
      expect(types[at] === 'text' && types[at - 1] === 'text').toBe(false)
    }
    for (const segment of emitted.at(-1)!.segments as Seg[]) {
      expect(segment.text).not.toBe('')
    }
  }
})

test('[web-item-word-box/R2-S19] Lengths are UTF-16 units: 50 emoji and 100 letters are not marked, 51 emoji and 101 letters are', async () => {
  const sent = vi.fn<Route>((init) =>
    json(
      itemOf(
        JSON.parse(String(init?.body)).payload.segments,
        JSON.parse(String(init?.body)).payload.extraWords,
        2,
      ),
    ),
  )
  await openSaved(cat, [], { [`PATCH ${itemsPath}/w1`]: sent })
  const overCount = () =>
    chipClasses().filter((each) => each.includes(styles.chipOver)).length
  type(`[${'😀'.repeat(50)}]`)
  expect(overCount()).toBe(0)
  type(`[${'a'.repeat(100)}]`)
  expect(overCount()).toBe(0)
  fireEvent.click(saveButton())
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(1))
  expect(
    (bodies.at(-1)!.payload.segments[0] as { answer: string }).answer,
  ).toHaveLength(100)
  type(`[${'😀'.repeat(51)}]`)
  expect(overCount()).toBe(1)
  type(`[${'a'.repeat(101)}]`)
  expect(overCount()).toBe(1)
  // the client does not stop the Save for it: the backend's 400 says the rule
  expect(saveButton().disabled).toBe(false)
})
