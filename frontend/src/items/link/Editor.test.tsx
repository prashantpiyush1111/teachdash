import {
  act,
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
import { icons } from '../../ui/icons'
import { ITEM_TYPES, ItemTypesContext } from '../registry'
import { linkEntry } from './entry'

// The link Editor, its check and messages, the preview box and the outline row
// (web-item-link R1 to R3): the lesson page with the backend answered by `fetch` stubs and the
// link entry given through `ItemTypesContext`.

const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== linkEntry.code),
  linkEntry,
]

const fetchMock = vi.fn()
const bodies: unknown[] = []

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
  bodies.length = 0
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
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ status, ...body }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
const invalid = (errors: { field: string; code: string }[]) =>
  problem(400, { code: 'VALIDATION_FAILED', errors })

const itemsPath = 'teacher/courses/c1/lessons/l1/parts/p1/items'
const patch = `PATCH ${itemsPath}/i1`
const post = `POST ${itemsPath}`

function itemOf(payload: unknown, version = 1, id = 'i1') {
  return {
    id,
    type: 'link',
    title: null,
    payload,
    position: 1,
    version,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

type Route = (init?: RequestInit) => Response

function backend(items: unknown[], routes: Record<string, Route> = {}) {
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
        targetLanguage: null,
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
    return Promise.resolve(
      handler ? handler(init) : problem(404, { code: 'NOT_FOUND' }),
    )
  })
}

// A Save that succeeds with the payload it was sent.
const savesAs: Route = (init) =>
  json(itemOf(JSON.parse(String(init?.body)).payload, 2))

const writes = () =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][]).filter(
    ([, init]) => init?.method && init.method !== 'GET',
  ).length
const sent = (at = 0) =>
  (bodies[at] as { payload: Record<string, unknown> }).payload

const bundle = () => (i18next.language === 'ru' ? ru : en)
const copy = () => bundle().items.link

// The texts of the scenarios' THENs, written out: read from the bundle under test they would
// follow a swapped or reworded string. A one-letter Russian word is followed by a plain space
// here: the unit build does that to `ru.json` (vite.config.ts).
const TEXTS = {
  en: {
    hint: 'Starts with http:// or https://',
    url: {
      REQUIRED: 'Enter the web address.',
      TOO_LONG:
        'The address is longer than 2,000 characters. Use a shorter one.',
      noScheme: 'Start the address with http:// or https://.',
      space:
        'The address has a space or a hidden character. Delete it, and check the start and the end.',
      INVALID_FORMAT:
        'Check the address. It needs a site name, no \\ anywhere, no @ before the first /, and a port, if any, from 1 to 65535.',
    },
    title: {
      REQUIRED: 'Enter the link title.',
      TOO_LONG: 'The link title is longer than 200 characters. Shorten it.',
    },
    note: {
      TOO_LONG: 'The note is longer than 1,000 characters. Shorten it.',
    },
  },
  ru: {
    hint: 'Начинается с http:// или https://',
    url: {
      REQUIRED: 'Введите адрес страницы.',
      TOO_LONG:
        'Адрес длиннее 2\u00a0000\u00a0символов. Используйте более короткий.',
      noScheme: 'Начните адрес с http:// или https://.',
      space:
        'В адресе есть пробел или скрытый символ. Удалите его, проверьте начало и конец.',
      INVALID_FORMAT:
        'Проверьте адрес. Нужно имя сайта, без \\ в любом месте и без @ до первой /, а порт, если есть, от 1 до 65535.',
    },
    title: {
      REQUIRED: 'Введите название ссылки.',
      TOO_LONG: 'Название ссылки длиннее 200\u00a0символов. Сократите его.',
    },
    note: {
      TOO_LONG: 'Примечание длиннее 1\u00a0000\u00a0символов. Сократите его.',
    },
  },
}
const texts = () => TEXTS[i18next.language === 'ru' ? 'ru' : 'en']

function open(query: string) {
  render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={[`/teacher/courses/c1/lessons/l1${query}`]}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
}

const pane = () => screen.getByRole('region', { name: /^(Item|Элемент)$/ })
const field = (name: string) =>
  within(pane()).getByRole('textbox', { name }) as HTMLInputElement
const address = () => field(copy().urlLabel)
const title = () => field(copy().titleLabel)
const note = () => field(copy().noteLabel)
const itemTitle = () => field(bundle().items.editor.titleLabel)
const button = (name: string) =>
  within(pane()).getByRole('button', { name }) as HTMLButtonElement
const saveButton = () => button(bundle().items.editor.save)
const type = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } })
const values = () => [address().value, title().value, note().value]
const marked = () =>
  [address(), title(), note()].map(
    (element) => element.getAttribute('aria-invalid') === 'true',
  )
// The text of a field's message (the element with the alert icon), null without one.
const messageOf = (element: HTMLElement) =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id))
    .find((each) => each?.querySelector('svg'))?.textContent ?? null

function save() {
  saveButton().focus()
  fireEvent.click(saveButton())
}

async function openSaved(payload: unknown, routes: Record<string, Route> = {}) {
  backend([itemOf(payload)], { [patch]: savesAs, ...routes })
  open('?item=i1')
  await screen.findByRole('textbox', { name: copy().urlLabel })
}

async function openDraft(routes: Record<string, Route> = {}) {
  backend([], routes)
  open('')
  fireEvent.click(
    await screen.findByRole('button', { name: bundle().items.add }),
  )
  fireEvent.click(
    within(
      screen.getByRole('list', { name: bundle().items.picker.label }),
    ).getByRole('button', {
      name: new RegExp(`^${bundle().items.types.link.full}`),
    }),
  )
  await screen.findByRole('textbox', { name: copy().urlLabel })
}

const stored = {
  url: 'https://example.com/a',
  title: 'Old',
  note: 'Old note',
}

// ---- R1: the editor ---------------------------------------------------------------------

test.each(['en', 'ru'])(
  '[web-item-link/R1-S2] A pick opens a draft with the three fields, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await openDraft()

    expect(writes()).toBe(0)
    const controls = [
      ...pane().querySelectorAll('input, textarea, form button[type]'),
    ]
    expect(controls.slice(0, 4)).toEqual([
      itemTitle(),
      address(),
      title(),
      note(),
    ])
    expect(note().tagName).toBe('TEXTAREA')
    expect(values()).toEqual(['', '', ''])
    const footer = saveButton().closest('footer')!
    expect(
      within(footer)
        .getAllByRole('button')
        .map((each) => each.textContent),
    ).toEqual([bundle().items.editor.save, bundle().items.editor.discard])
    const hint = address().getAttribute('aria-describedby')!
    expect(document.getElementById(hint)!.textContent).toBe(texts().hint)
    expect(within(pane()).getByText(bundle().items.draft.preview)).toBeTruthy()
    for (const [name, value] of [
      ['type', 'text'],
      ['inputmode', 'url'],
      ['autocomplete', 'off'],
      ['autocapitalize', 'off'],
      ['autocorrect', 'off'],
      ['spellcheck', 'false'],
    ]) {
      expect(address().getAttribute(name), name).toBe(value)
    }
    expect(address().hasAttribute('lang')).toBe(false)
    expect(title().getAttribute('lang')).toBe('en')
    expect(note().getAttribute('lang')).toBe('en')
  },
)

test.each(['', '   ', '\n\t', '\u00a0'])(
  '[web-item-link/R1-S5] A blank note is left out and the typed text stays, note %j',
  async (typed) => {
    await openDraft({ [post]: savesAs })
    type(address(), 'https://example.com')
    type(title(), 'Ok')
    type(note(), typed)
    save()

    await waitFor(() => expect(writes()).toBe(1))
    expect(sent()).toStrictEqual({
      url: 'https://example.com',
      title: 'Ok',
      ...(typed === '\u00a0' ? { note: '\u00a0' } : {}),
    })
    await waitFor(() =>
      expect(
        within(saveButton().closest('footer')!).getByText(
          en.items.editor.note.saved,
        ),
      ).toBeTruthy(),
    )
    expect(note().value).toBe(typed)
    expect(marked()).toEqual([false, false, false])
  },
)

test('[web-item-link/R1-S6] Nothing is trimmed or normalised', async () => {
  await openDraft({ [post]: savesAs })
  const typed = [
    'HTTPS://Example.COM:8080/A%20b?x=1&y=<b>#Top',
    '  Spaced   title  ',
    '<b>Hi</b> $x^2$\n',
  ]
  for (const [at, element] of [address, title, note].entries()) {
    element().focus()
    type(element(), typed[at])
    element().blur()
  }
  expect(values()).toEqual(typed)
  save()

  await waitFor(() => expect(writes()).toBe(1))
  expect(sent()).toStrictEqual({
    url: typed[0],
    title: typed[1],
    note: typed[2],
  })
})

test('[web-item-link/R1-S7] An emptied note is removed from the stored item', async () => {
  await openSaved(stored)
  type(note(), '')
  save()

  await waitFor(() => expect(writes()).toBe(1))
  expect(sent()).toStrictEqual({ url: stored.url, title: 'Old' })
})

test.each([
  { run: 'with a note', payload: stored },
  { run: 'without a note', payload: { url: stored.url, title: 'Old' } },
])(
  '[web-item-link/R1-S8] "Discard" sets the three fields back, $run',
  async ({ payload }) => {
    await openSaved(payload)
    type(address(), 'https://other.example')
    type(note(), '   ')
    type(title(), '')
    save()
    await waitFor(() => expect(marked()).toEqual([false, true, false]))

    fireEvent.click(button(en.items.editor.discard))
    fireEvent.click(
      await screen.findByRole('button', { name: en.items.discard.confirm }),
    )

    const noted = 'note' in payload ? stored.note : ''
    await waitFor(() => expect(values()).toEqual([stored.url, 'Old', noted]))
    expect(marked()).toEqual([false, false, false])
    expect(
      within(saveButton().closest('footer')!).getByText(
        en.items.editor.note.saved,
      ),
    ).toBeTruthy()
    type(title(), 'Olds')
    save()
    await waitFor(() => expect(writes()).toBe(1))
    expect(sent()).toStrictEqual({ ...payload, title: 'Olds' })
  },
)

test('[web-item-link/R1-S8] "Load saved version" shows the server\'s three fields', async () => {
  const server = {
    url: 'https://server.example',
    title: 'Server',
    note: 'Server note',
  }
  let conflicted = false
  await openSaved(stored, {
    [`GET ${itemsPath}`]: () =>
      json([conflicted ? itemOf(server, 4) : itemOf(stored)]),
    [patch]: (init) => {
      if (conflicted) return savesAs(init)
      conflicted = true
      return problem(409, { code: 'VERSION_CONFLICT' })
    },
  })
  type(address(), 'https://other.example')
  type(title(), 'Mine')
  type(note(), '   ')
  save()
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )

  await waitFor(() =>
    expect(values()).toEqual([server.url, server.title, server.note]),
  )
  expect(marked()).toEqual([false, false, false])
  expect(
    within(saveButton().closest('footer')!).getByText(
      en.items.editor.note.saved,
    ),
  ).toBeTruthy()
  type(title(), 'Servers')
  save()
  await waitFor(() => expect(writes()).toBe(2))
  expect(sent(1)).toStrictEqual({ ...server, title: 'Servers' })
})

// ---- R2: the check and the messages -------------------------------------------------------

test.each(['en', 'ru'])(
  '[web-item-link/R2-S1] Save of the empty draft shows two messages and sends nothing, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await openDraft()
    save()

    await waitFor(() => expect(marked()).toEqual([true, true, false]))
    expect(messageOf(address())).toBe(texts().url.REQUIRED)
    expect(messageOf(title())).toBe(texts().title.REQUIRED)
    expect(messageOf(note())).toBeNull()
    expect(within(pane()).queryByRole('alert')).toBeNull()
    expect(document.activeElement).toBe(address())
    expect(writes()).toBe(0)
  },
)

test('[web-item-link/R2-S2] An accepted address is sent exactly as typed', async () => {
  const url = 'HtTpS://пример.рф:65535/@user?email=a@b.com#x@y'
  await openDraft({ [post]: savesAs })
  type(address(), url)
  type(title(), 'Ok')
  save()

  await waitFor(() => expect(writes()).toBe(1))
  expect(sent().url).toBe(url)
  expect(messageOf(address())).toBeNull()
})

// Presses "Save" with each address and expects its message, no request and the text kept.
async function rejects(
  addresses: string[],
  key: 'space' | 'noScheme' | 'INVALID_FORMAT',
) {
  await openDraft()
  type(title(), 'Ok')
  // two messages in turn, so that each press is seen to build its own
  for (const url of addresses) {
    type(address(), '')
    save()
    await waitFor(() => expect(messageOf(address())).toBe(texts().url.REQUIRED))
    type(address(), url)
    save()
    await waitFor(() =>
      expect(messageOf(address()), url).toBe(texts().url[key]),
    )
    expect(address().value).toBe(url)
  }
  expect(writes()).toBe(0)
}

test.each(['en', 'ru'])(
  '[web-item-link/R2-S3] A space or a hidden character is named first, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await rejects(
      [
        ' https://example.com',
        'https://example.com ',
        'https://exa mple.com',
        'https://example.com/\t',
        'https://exam\u200bple.com',
        'https://example.com/\u00a0',
        '\u00a0',
        'https://example.com/\udb40\udc01',
        'ftp://a b',
        'https://a.com\\ b',
      ],
      'space',
    )
  },
)

test.each(['en', 'ru'])(
  '[web-item-link/R2-S4] A missing scheme is named next, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await rejects(
      [
        'javascript:alert(1)',
        'data:text/html,hi',
        'ftp://example.com',
        'mailto:a@b.com',
        '//example.com',
        'www.example.com/a',
        'https:/example.com',
        'https:example.com',
        'httpſ://example.com',
        'example.com\\a',
      ],
      'noScheme',
    )
  },
)

test.each(['en', 'ru'])(
  '[web-item-link/R2-S5] Every other fault takes the general message, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await rejects(
      [
        'https://',
        'https:///p',
        'https://:80',
        'https://?q=1',
        'https://a.com:0',
        'https://a.com:65536',
        'https://a.com:70000',
        'https://a.com:',
        'https://a.com:80a',
        'https://a.com:00080',
        'https://a.com:٨٠',
        'https://a.com:80:90',
        'https://[::1]/',
        'https://user@example.com',
        'https://a.com:80@b.com',
        'https://evil.com\\.example.com',
        'https://a.com/x\\y',
      ],
      'INVALID_FORMAT',
    )
  },
)

test.each(['en', 'ru'])(
  '[web-item-link/R2-S6] Blank is checked before length, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await openDraft({ [post]: () => invalid([]) })
    const valid = () => {
      type(address(), 'https://example.com')
      type(title(), 'Ok')
      type(note(), '')
    }
    const gives = async (element: () => HTMLInputElement, message: string) => {
      save()
      await waitFor(() => expect(messageOf(element())).toBe(message))
      expect(writes()).toBe(0)
    }
    const base = 'https://example.com/'

    for (const url of ['   ', ' '.repeat(2001)]) {
      valid()
      type(address(), url)
      await gives(address, texts().url.REQUIRED)
      valid()
      type(title(), '')
      await gives(title, texts().title.REQUIRED)
    }
    for (const url of [
      base + 'a'.repeat(1981),
      base + '😀'.repeat(991),
      base + 'a'.repeat(1980) + ' ',
    ]) {
      valid()
      type(address(), url)
      await gives(address, texts().url.TOO_LONG)
    }
    for (const text of ['  ', ' '.repeat(201)]) {
      valid()
      type(address(), '')
      await gives(address, texts().url.REQUIRED)
      valid()
      type(title(), text)
      await gives(title, texts().title.REQUIRED)
    }
    for (const text of ['Я'.repeat(201), '😀'.repeat(101)]) {
      valid()
      type(title(), text)
      await gives(title, texts().title.TOO_LONG)
    }
    for (const text of ['я'.repeat(1001), '😀'.repeat(501)]) {
      valid()
      type(note(), text)
      await gives(note, texts().note.TOO_LONG)
    }
    // 1001 spaces are a blank note: sent, with no `note` key and no message
    valid()
    type(note(), ' '.repeat(1001))
    save()
    await waitFor(() => expect(writes()).toBe(1))
    expect('note' in sent()).toBe(false)
    expect(messageOf(note())).toBeNull()
    // the longest title and note are sent
    for (const [element, text] of [
      [title, 'Я'.repeat(200)],
      [note, 'я'.repeat(1000)],
    ] as const) {
      const before = writes()
      await waitFor(() =>
        expect(saveButton().getAttribute('aria-disabled')).not.toBe('true'),
      )
      valid()
      type(element(), text)
      save()
      await waitFor(() => expect(writes()).toBe(before + 1))
    }
  },
)

test('[web-item-link/R2-S7] Messages stay until the next Save and focus goes to the first invalid field', async () => {
  await openDraft({ [post]: savesAs })
  type(address(), 'https://example.com')
  type(note(), 'a'.repeat(1001))
  save()

  await waitFor(() => expect(marked()).toEqual([false, true, true]))
  expect(document.activeElement).toBe(title())
  expect(writes()).toBe(0)
  type(title(), 'Ok')
  type(note(), 'a')
  expect(marked()).toEqual([false, true, true])
  expect(messageOf(title())).toBe(en.items.link.errors.title.REQUIRED)
  save()
  await waitFor(() => expect(writes()).toBe(1))
  await waitFor(() => expect(marked()).toEqual([false, false, false]))
})

test('[web-item-link/R2-S7] The message stays the one of the Save press after an edit and a language change', async () => {
  await openDraft()
  type(address(), ' https://example.com')
  type(title(), 'Ok')
  save()
  await waitFor(() => expect(messageOf(address())).toBe(texts().url.space))

  type(address(), 'ftp://x')
  await act(() => i18next.changeLanguage('ru'))

  expect(messageOf(address())).toBe(TEXTS.ru.url.space)
  expect(writes()).toBe(0)
})

test.each([
  {
    run: 'three fields',
    errors: [
      { field: 'payload.url', code: 'INVALID_FORMAT' },
      { field: 'payload.title', code: 'TOO_LONG' },
      { field: 'payload.note', code: 'REQUIRED' },
    ],
    messages: [
      en.items.link.errors.url.INVALID_FORMAT,
      'The link title is longer than 200 characters. Shorten it.',
      en.fieldErrors.REQUIRED,
    ],
  },
  {
    run: 'a long address',
    errors: [{ field: 'payload.url', code: 'TOO_LONG' }],
    messages: [
      'The address is longer than 2,000 characters. Use a shorter one.',
      null,
      null,
    ],
  },
])(
  '[web-item-link/R2-S8] A 400 is shown at its fields, $run',
  async ({ errors, messages }) => {
    await openSaved(stored, { [patch]: () => invalid(errors) })
    type(title(), 'New')
    save()

    await waitFor(() => expect(messageOf(address())).toBe(messages[0]))
    expect([address(), title(), note()].map(messageOf)).toEqual(messages)
    await waitFor(() => expect(document.activeElement).toBe(address()))
    expect(within(pane()).queryByRole('alert')).toBeNull()
    expect(values()).toEqual([stored.url, 'New', stored.note])
  },
)

test.each([
  { field: 'payload', code: 'INVALID_FORMAT' },
  { field: 'payload.url', code: 'NO_SUCH_CODE' },
])(
  '[web-item-link/R2-S9] An error no field can show goes to the footer banner, $field $code',
  async (error) => {
    await openSaved(stored, { [patch]: () => invalid([error]) })
    type(title(), 'New')
    save()

    expect(
      await within(pane()).findByText(
        'Some of the entered values are not valid.',
      ),
    ).toBeTruthy()
    expect(marked()).toEqual([false, false, false])
    expect(values()).toEqual([stored.url, 'New', stored.note])
  },
)

// ---- R3: the preview box and the outline row ----------------------------------------------

test('[web-item-link/R3-S6] The preview box shows the View and no link for an unusable address', async () => {
  await openSaved(stored)
  const link = () =>
    within(pane()).queryByRole('link', {
      name: 'Old (opens in a new tab)',
    })
  expect(link()?.getAttribute('href')).toBe(stored.url)

  type(address(), 'javascript:alert(1)')
  await waitFor(() => expect(link()).toBeNull())
  expect(within(pane()).queryByRole('link')).toBeNull()
  expect(within(pane()).getByText('Old', { selector: 'span' })).toBeTruthy()

  type(address(), stored.url)
  await waitFor(() => expect(link()?.getAttribute('href')).toBe(stored.url))
  expect(writes()).toBe(0)
})

test.each(['en', 'ru'])(
  '[web-item-link/R3-S7] The outline row shows the icon, "Link" and the title with its host, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    backend([
      itemOf({ url: 'https://example.com/a', title: 'Dictionary' }),
      {
        ...itemOf({ url: 'https://пример.рф', title: 'Словарь' }, 1, 'i2'),
        position: 2,
      },
    ])
    open('')
    const Icon = icons.tLink
    const icon = render(<Icon />).container.innerHTML
    const name = bundle().items.types.link.short

    for (const text of ['Dictionary (example.com)', 'Словарь (пример.рф)']) {
      const row = await screen.findByRole('button', {
        name: `${name}, ${text}`,
      })
      expect(row.textContent).toBe(name + text)
      expect(row.querySelector('[aria-hidden="true"]')!.innerHTML).toBe(icon)
    }
  },
)
