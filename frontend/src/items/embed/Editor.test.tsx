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
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { App } from '../../App'
import { setWide } from '../../test-viewport'
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
  type PayloadErrors,
} from '../registry'
import { EmbedEditor } from './Editor'
import { embedEntry } from './entry'
import type { EmbedPayload } from './project'
import {
  ACCEPTED,
  APPS,
  HEX,
  OUTER_SPACE,
  REFUSED,
  STUDENT_VIEW,
  WORDWALL,
} from './testUrls'

// The embed Editor (web-item-embed R1 and R2): alone over a harness that keeps the payload,
// and in the lesson page's editor pane where the footer, the focus, "Discard changes" and a
// 409 are asserted.

const NBSP = '\u00a0'
const OTHER_WORDWALL = `https://wordwall.net/embed/${HEX.replace('0', '1')}`
const IFRAME = `<iframe src="${WORDWALL}"></iframe>`
const onChange = vi.fn()

beforeEach(async () => {
  await i18next.changeLanguage('en')
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
})

afterEach(async () => {
  cleanup()
  vi.useRealTimers()
  onChange.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  await i18next.changeLanguage('en')
})

// ---- the Editor alone ------------------------------------------------------------------

const registerCheck = () => {}
const NONE: PayloadErrors = {}
const BLANK: EmbedPayload = { url: '', title: '' }
const UI = ['en', 'ru'] as const

// Keeps the payload as the pane does; "reset" puts the saved one back, as "Discard changes"
// and "Load saved version" do.
function Harness({
  saved,
  lang = 'en',
}: {
  saved: EmbedPayload
  lang?: string
}) {
  const [payload, setPayload] = useState(saved)
  return (
    <>
      <EmbedEditor
        payload={payload}
        onChange={(next) => {
          onChange(next)
          setPayload(next)
        }}
        errors={NONE}
        lang={lang}
        onBusy={() => {}}
        registerCheck={registerCheck}
      />
      <button type="button" onClick={() => setPayload({ ...saved })}>
        reset
      </button>
    </>
  )
}

const t = (key: string) => i18next.t(`items.embed.${key}`) as string
const address = () =>
  screen.getByRole('textbox', { name: t('urlLabel') }) as HTMLInputElement
const activityTitle = () =>
  screen.getByRole('textbox', { name: t('titleLabel') }) as HTMLInputElement
const type = (field: HTMLInputElement, value: string) =>
  fireEvent.change(field, { target: { value } })
const describedBy = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)!.textContent)
const invalid = (field: HTMLElement) => field.getAttribute('aria-invalid')

// The copy as the specs write it: the test transform turns the U+00A0 after a one-letter word
// into a space (the copy test reads the raw file) and keeps the one between number and noun.
const NOTE = {
  en: 'Students see the game with its default theme and language.',
  ru: 'Ученики увидят игру с темой и языком по умолчанию.',
}
const HINT = {
  en: `Copy the address after src= from the embed code of a Wordwall game or a LearningApps app. ${NOTE.en}`,
  ru: `Скопируйте адрес после src= из кода для встраивания игры Wordwall или приложения LearningApps. ${NOTE.ru}`,
}
const NAMES = { wordwall: 'Wordwall', learningapps: 'LearningApps' }
const RECOGNISED = { en: 'Recognised: ', ru: 'Распознано: ' }
const recognisedHint = (
  ui: 'en' | 'ru',
  provider: 'wordwall' | 'learningapps',
) => `${RECOGNISED[ui]}${NAMES[provider]}. ${NOTE[ui]}`

test.each(UI)(
  '[web-item-embed/R1-S2] The editor is two labelled text inputs, the first with a hint, UI language %s',
  async (ui) => {
    // given a draft, the content language that of the UI
    await i18next.changeLanguage(ui)

    // when
    render(<Harness saved={BLANK} lang={ui} />)

    // then the two inputs, neither "(optional)", the first with the hint
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    const names =
      ui === 'en'
        ? ['Embed address', 'Activity title']
        : ['Адрес для встраивания', 'Название упражнения']
    expect(inputs).toEqual(
      names.map((name) => screen.getByLabelText(name, { exact: true })),
    )
    expect(inputs.map((input) => input.value)).toEqual(['', ''])
    expect(inputs[1].getAttribute('lang')).toBe(ui)
    expect(describedBy(inputs[0])).toEqual([HINT[ui]])
    expect(inputs[1].getAttribute('aria-describedby')).toBeNull()
    expect(
      Object.fromEntries(
        [
          'type',
          'inputmode',
          'autocomplete',
          'autocorrect',
          'autocapitalize',
          'spellcheck',
        ].map((name) => [name, inputs[0].getAttribute(name)]),
      ),
    ).toEqual({
      type: 'text',
      inputmode: 'url',
      autocomplete: 'off',
      autocorrect: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
    })
    for (const input of inputs) {
      expect(input.hasAttribute('maxlength')).toBe(false)
      expect(input.hasAttribute('placeholder')).toBe(false)
      expect(fireEvent.paste(input)).toBe(true)
    }
    expect(onChange).not.toHaveBeenCalled()
  },
)

test('[web-item-embed/R1-S2] A saved item shows the stored values', () => {
  render(<Harness saved={{ url: APPS, title: 'Match the words' }} />)
  expect(address().value).toBe(APPS)
  expect(activityTitle().value).toBe('Match the words')
  expect(onChange).not.toHaveBeenCalled()
})

test.each(UI)(
  '[web-item-embed/R1-S3] Each accepted address form is recognised before Save, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    render(<Harness saved={BLANK} />)

    for (const [url, provider] of [...STUDENT_VIEW, ...ACCEPTED]) {
      type(address(), url)
      expect(describedBy(address()), url).toEqual([
        recognisedHint(ui, provider),
      ])
      expect(screen.queryByText(HINT[ui])).toBeNull()
    }
    const hint = document.getElementById(
      address().getAttribute('aria-describedby')!,
    )!
    expect(hint.querySelector('svg')).toBeNull()
    expect(invalid(address())).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  },
)

test.each(UI)(
  '[web-item-embed/R1-S4] An address that is not recognised keeps the static hint and no message while typing, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    render(<Harness saved={BLANK} />)

    for (const url of [...REFUSED, IFRAME, '']) {
      type(address(), APPS)
      expect(describedBy(address())).toEqual([
        recognisedHint(ui, 'learningapps'),
      ])
      type(address(), url)
      expect(describedBy(address()), url).toEqual([HINT[ui]])
      expect(invalid(address()), url).toBeNull()
    }
    expect(screen.queryByRole('alert')).toBeNull()
  },
)

test('[web-item-embed/R1-S7] The recognised provider is announced once, after a pause, and never on mount', () => {
  vi.useFakeTimers()
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
  const WW = 'Recognised: Wordwall'
  const LA = 'Recognised: LearningApps'

  // given a saved item with a recognised Wordwall address
  render(<Harness saved={{ url: WORDWALL, title: 'Past' }} />)
  const status = screen.getByRole('status')
  expect(status.textContent).toBe('')
  wait(2000)
  expect(status.textContent).toBe('')
  const writes: string[] = []
  const observer = new MutationObserver(() => {})
  observer.observe(status, {
    childList: true,
    characterData: true,
    subtree: true,
  })
  const written = () => {
    for (const record of observer.takeRecords()) {
      writes.push(record.target.textContent ?? '')
    }
    return writes.splice(0)
  }

  // another game of the same provider and an edit of the title write nothing
  type(address(), OTHER_WORDWALL)
  type(activityTitle(), 'Past simple')
  wait(2000)
  expect(written()).toEqual([])

  // a LearningApps app, typed on within a second
  type(address(), APPS)
  wait(600)
  type(address(), `${APPS}&x=1`)
  wait(999)
  expect(status.textContent).toBe('')
  wait(1)
  expect(status.textContent).toBe(LA)
  expect(written()).toEqual([LA])

  // clearing empties at once, and the same address put back is written again
  type(address(), '')
  expect(status.textContent).toBe('')
  type(address(), APPS)
  wait(999)
  expect(status.textContent).toBe('')
  wait(1)
  expect(status.textContent).toBe(LA)

  // one that is not recognised empties at once and cancels a pending timer
  type(address(), 'https://miro.com/1')
  expect(status.textContent).toBe('')
  type(address(), APPS)
  wait(500)
  type(address(), 'https://wordwall.net/resource/1/x')
  wait(2000)
  expect(status.textContent).toBe('')

  // a reset after the text was written empties the region, announcing nothing
  type(address(), APPS)
  wait(1000)
  expect(status.textContent).toBe(LA)
  fireEvent.click(screen.getByRole('button', { name: 'reset' }))
  expect(status.textContent).toBe('')
  wait(2000)
  expect(status.textContent).toBe('')
  // the baseline is the reset one: the discarded address typed again is written
  type(address(), APPS)
  wait(1000)
  expect(status.textContent).toBe(LA)
  // and the saved provider again is a change from it
  type(address(), WORDWALL)
  wait(1000)
  expect(status.textContent).toBe(WW)

  // a reset within a second of an edit that changed the provider cancels the timer
  type(address(), APPS)
  wait(500)
  fireEvent.click(screen.getByRole('button', { name: 'reset' }))
  wait(2000)
  expect(status.textContent).toBe('')
  // the baseline is the reset one, so another Wordwall game writes nothing
  type(address(), OTHER_WORDWALL)
  wait(2000)
  expect(status.textContent).toBe('')
  type(address(), APPS)
  wait(1000)
  expect(status.textContent).toBe(LA)
  observer.disconnect()
})

// ---- the Editor in the lesson page -----------------------------------------------------

const fetchMock = vi.fn()
const bodies: unknown[] = []

const spied: AnyItemTypeEntry = {
  ...embedEntry,
  Editor: (props) => (
    <EmbedEditor
      {...props}
      onChange={(payload) => {
        onChange(payload)
        props.onChange(payload)
      }}
    />
  ),
}
const registry = [...ITEM_TYPES.filter((each) => each.code !== 'embed'), spied]

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
const problem = (status: number, code: string, errors?: unknown) =>
  new Response(JSON.stringify({ status, code, errors }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
const refused = (...errors: Array<[string, string]>) =>
  problem(
    400,
    'VALIDATION_FAILED',
    errors.map(([field, code]) => ({ field, code })),
  )

const itemsPath = 'teacher/courses/c1/lessons/l1/parts/p1/items'
const patch = `PATCH ${itemsPath}/e1`
const post = `POST ${itemsPath}`

const itemOf = (payload: unknown, version = 1) => ({
  id: 'e1',
  type: 'embed',
  title: null,
  payload,
  position: 1,
  version,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})

type Route = (init?: RequestInit) => Response
const savesAs: Route = (init) =>
  json(itemOf(JSON.parse(String(init?.body)).payload, 2))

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
  bodies.length = 0
  fetchMock.mockReset()
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`
    if (init?.method && init.method !== 'GET' && init.body) {
      bodies.push(JSON.parse(String(init.body)))
    }
    const handler = all[key]
    return Promise.resolve(handler ? handler(init) : problem(404, 'NOT_FOUND'))
  })
  vi.stubGlobal('fetch', fetchMock)
}

const writes = () =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][])
    .map(
      ([url, init]) =>
        `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`,
    )
    .filter((call) => !call.startsWith('GET '))
const sent = (at = 0) => (bodies[at] as { payload: EmbedPayload }).payload

function openPage(query: string) {
  return render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={[`/teacher/courses/c1/lessons/l1${query}`]}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
}

const pane = () => screen.getByRole('region', { name: /^(Item|Элемент)$/ })
const editor = (key: string) => i18next.t(`items.editor.${key}`) as string
const button = (name: string) =>
  within(pane()).getByRole('button', { name }) as HTMLButtonElement
const saveButton = () => button(editor('save'))
const discardButton = () => button(editor('discard'))
const note = () => saveButton().closest('footer')!.lastElementChild!.textContent
const itemTitle = () =>
  within(pane()).getByRole('textbox', {
    name: editor('titleLabel'),
  }) as HTMLInputElement
const banner = () => within(pane()).queryByRole('alert')
const press = () => {
  saveButton().focus()
  fireEvent.click(saveButton())
}
const confirm = async () =>
  fireEvent.click(
    await screen.findByRole('button', {
      name: i18next.t('items.discard.confirm'),
    }),
  )

const opened = () => screen.findByRole('textbox', { name: t('urlLabel') })

async function openSaved(
  payload: EmbedPayload,
  routes: Record<string, Route> = {},
) {
  backend([itemOf(payload)], routes)
  openPage('?item=e1')
  await opened()
}

async function openDraft(routes: Record<string, Route> = {}) {
  backend([], routes)
  openPage('')
  fireEvent.click(
    await screen.findByRole('button', { name: i18next.t('items.add') }),
  )
  fireEvent.click(
    within(
      screen.getByRole('list', { name: i18next.t('items.picker.label') }),
    ).getByRole('button', {
      name: new RegExp(i18next.t('items.types.embed.full')),
    }),
  )
  await opened()
}

const SAVED: EmbedPayload = { url: APPS, title: 'Match' }

test('[web-item-embed/R1-S5] Each change emits the trimmed address and the title as typed', async () => {
  await openSaved(SAVED)
  expect(onChange).not.toHaveBeenCalled()
  expect(note()).toBe('Saved')

  const step = (field: HTMLInputElement, value: string, payload: unknown) => {
    onChange.mockClear()
    type(field, value)
    expect(onChange).toHaveBeenCalledExactlyOnceWith(payload)
    expect(field.value).toBe(value)
  }
  step(address(), `  ${APPS}`, SAVED)
  step(address(), `  ${APPS} `, SAVED)
  expect(note()).toBe('Saved')
  expect(discardButton().disabled).toBe(true)
  expect(describedBy(address())).toEqual([recognisedHint('en', 'learningapps')])

  step(activityTitle(), ' Match ', { url: APPS, title: ' Match ' })
  expect(note()).toBe('Unsaved changes')
  step(activityTitle(), '', { url: APPS, title: '' })
  expect(note()).toBe('Unsaved changes')
  expect(address().value).toBe(`  ${APPS} `)
})

test('[web-item-embed/R1-S6] A Save keeps the typed spaces, the caret and the focus; "Discard changes" shows the saved values', async () => {
  await openSaved(SAVED, { [patch]: savesAs })
  type(address(), ` ${WORDWALL} `)
  type(activityTitle(), 'Past simple')
  address().focus()
  address().setSelectionRange(3, 3)

  // when a Save succeeds with what was sent (Enter in the field)
  fireEvent.submit(address().form!)
  await waitFor(() => expect(note()).toBe('Saved'))

  // then
  expect(writes()).toEqual([patch])
  expect(sent()).toEqual({ url: WORDWALL, title: 'Past simple' })
  expect(address().value).toBe(` ${WORDWALL} `)
  expect(document.activeElement).toBe(address())
  expect(address().selectionStart).toBe(3)

  // and after a further change and "Discard changes" the saved values show
  type(activityTitle(), 'Changed')
  fireEvent.click(discardButton())
  await confirm()
  await waitFor(() => expect(activityTitle().value).toBe('Past simple'))
  expect(address().value).toBe(WORDWALL)
})

test('[web-item-embed/R1-S6] "Load saved version" after a 409 shows the saved values', async () => {
  let loads = 0
  await openSaved(SAVED, {
    [patch]: () => problem(409, 'VERSION_CONFLICT'),
    [`GET ${itemsPath}`]: () =>
      json([
        loads++ === 0
          ? itemOf(SAVED)
          : itemOf({ url: WORDWALL, title: 'Theirs' }, 4),
      ]),
  })
  expect(address().value).toBe(APPS)
  type(activityTitle(), 'Mine')
  press()
  fireEvent.click(
    await screen.findByRole('button', { name: editor('conflict.load') }),
  )
  await confirm()
  await waitFor(() => expect(address().value).toBe(WORDWALL))
  expect(activityTitle().value).toBe('Theirs')
})

test('[web-item-embed/R1-S6] "Discard changes" after a refused Save removes the title message and mark', async () => {
  await openSaved(SAVED)
  type(activityTitle(), 'a'.repeat(201))
  press()
  await waitFor(() => expect(invalid(activityTitle())).toBe('true'))
  fireEvent.click(discardButton())
  await confirm()
  await waitFor(() => expect(activityTitle().value).toBe('Match'))
  expect(invalid(activityTitle())).toBeNull()
  expect(describedBy(activityTitle())).toEqual([])
})

// ---- R2: errors ------------------------------------------------------------------------

const COPY = {
  en: {
    required: 'Enter the address of the game or app.',
    format:
      'Enter the address from the embed code of a Wordwall game or a LearningApps app, starting with https://, not the address of its page or the whole code.',
    urlLong: 'The address is longer than 2,000 characters. Use a shorter one.',
    titleRequired: 'Enter the activity title.',
    titleLong: 'The activity title is longer than 200 characters. Shorten it.',
  },
  ru: {
    required: 'Введите адрес игры или приложения.',
    format:
      'Введите адрес из кода для встраивания игры Wordwall или приложения LearningApps, который начинается с https://, а не адрес страницы и не весь код.',
    urlLong: `Адрес длиннее 2${NBSP}000${NBSP}символов. Укажите более короткий.`,
    titleRequired: 'Введите название упражнения.',
    titleLong: `Название упражнения длиннее 200${NBSP}символов. Сократите его.`,
  },
} as const

const message = (field: HTMLElement) => {
  const found = describedBy(field)
  return invalid(field) === 'true' ? found.at(-1) : undefined
}

test.each(UI)(
  '[web-item-embed/R2-S1] A blank address and a blank title stop the Save, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await openDraft()
    const before = note()

    for (const [url, title] of [
      ['', ''],
      ['   ', '   '],
      [' '.repeat(2001), ' '.repeat(201)],
    ]) {
      type(address(), url)
      type(activityTitle(), title)
      itemTitle().focus()
      fireEvent.click(saveButton())
      await waitFor(() => expect(invalid(address())).toBe('true'))
      expect(describedBy(address())).toEqual([HINT[ui], COPY[ui].required])
      expect(message(activityTitle())).toBe(COPY[ui].titleRequired)
      expect(document.activeElement).toBe(address())
      expect(within(pane()).queryByRole('alert')).toBeNull()
      expect(note()).toBe(before)
      expect(writes()).toEqual([])
    }
  },
)

test.each(UI)(
  '[web-item-embed/R2-S2] An address that is not an allowed embed names both sites, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await openDraft()
    type(activityTitle(), 'Past simple')
    for (const url of [...REFUSED, IFRAME]) {
      type(address(), url)
      itemTitle().focus()
      fireEvent.click(saveButton())
      expect(message(address()), url).toBe(COPY[ui].format)
      expect(document.activeElement, url).toBe(address())
    }
    expect(banner()).toBeNull()
    expect(writes()).toEqual([])
  },
  30_000,
)

test('[web-item-embed/R2-S2] Every accepted url, an http one and one with outer whitespace, is sent trimmed', async () => {
  const urls = [
    ...ACCEPTED.map(([url]) => url),
    `http://wordwall.net/embed/${HEX}`,
    'http://learningapps.org/watch?app=pn9r7abc5',
    ...OUTER_SPACE,
  ]
  await openSaved(SAVED, { [patch]: savesAs })
  for (const [at, url] of urls.entries()) {
    type(address(), url)
    type(activityTitle(), `Run ${at}`)
    press()
    await waitFor(() => expect(writes()).toHaveLength(at + 1))
    await waitFor(() => expect(note()).toBe('Saved'))
    expect(sent(at).url, url).toBe(url.trim())
    expect(invalid(address())).toBeNull()
  }
}, 30_000)

test.each(UI)(
  '[web-item-embed/R2-S3] Values over the limits, and all errors together, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    const long = `${APPS}&x=`.padEnd(2001, 'a')
    const full = `${APPS}&x=`.padEnd(2000, 'a')
    await openDraft({ [post]: savesAs })
    const run = (url: string, title: string) => {
      type(address(), url)
      type(activityTitle(), title)
      itemTitle().focus()
      fireEvent.click(saveButton())
    }

    run(long, 'Title')
    expect(message(address())).toBe(COPY[ui].urlLong)
    expect(invalid(activityTitle())).toBeNull()

    run(APPS, 'a'.repeat(201))
    expect(message(activityTitle())).toBe(COPY[ui].titleLong)
    expect(invalid(address())).toBeNull()
    expect(document.activeElement).toBe(activityTitle())

    run(long, 'b'.repeat(201))
    expect(message(address())).toBe(COPY[ui].urlLong)
    expect(message(activityTitle())).toBe(COPY[ui].titleLong)
    expect(document.activeElement).toBe(address())

    run(APPS, '  ')
    expect(message(activityTitle())).toBe(COPY[ui].titleRequired)
    expect(invalid(address())).toBeNull()
    expect(document.activeElement).toBe(activityTitle())
    expect(writes()).toEqual([])

    run(full, 'c'.repeat(200))
    await waitFor(() => expect(writes()).toEqual([post]))
  },
)

test('[web-item-embed/R2-S4] The address message goes when the address is edited, the title message stays', async () => {
  await openDraft()
  const bad = 'https://miro.com/1'
  type(address(), bad)
  type(activityTitle(), 'a'.repeat(201))
  press()
  await waitFor(() => expect(invalid(address())).toBe('true'))
  expect(invalid(activityTitle())).toBe('true')

  activityTitle().focus()
  for (const url of [`${bad}2`, APPS, bad]) {
    type(address(), url)
    expect(invalid(address()), url).toBeNull()
    expect(describedBy(address()), url).toHaveLength(1)
    expect(screen.queryByText(COPY.en.format)).toBeNull()
  }
  type(activityTitle(), 'b'.repeat(202))
  expect(message(activityTitle())).toBe(COPY.en.titleLong)
  expect(banner()).toBeNull()
  expect(document.activeElement).toBe(activityTitle())

  press()
  await waitFor(() => expect(message(address())).toBe(COPY.en.format))
  expect(message(activityTitle())).toBe(COPY.en.titleLong)
  expect(writes()).toEqual([])
})

const CASES = [
  ['url', 'REQUIRED', 'required'],
  ['url', 'TOO_LONG', 'urlLong'],
  ['url', 'INVALID_FORMAT', 'format'],
  ['title', 'REQUIRED', 'titleRequired'],
  ['title', 'TOO_LONG', 'titleLong'],
  ['url', 'INVALID_TYPE', undefined],
  ['title', 'INVALID_TYPE', undefined],
] as const

test.each(UI.flatMap((ui) => CASES.map((each) => [ui, ...each] as const)))(
  '[web-item-embed/R2-S5] A backend 400 is shown at the field of its path, UI language %s, payload.%s %s',
  async (ui, field, code, key) => {
    await i18next.changeLanguage(ui)
    await openSaved(SAVED, {
      [patch]: () => refused([`payload.${field}`, code]),
    })
    type(activityTitle(), 'Past simple')
    press()
    const target = () => (field === 'url' ? address() : activityTitle())
    await waitFor(() => expect(invalid(target())).toBe('true'))
    expect(message(target())).toBe(
      key === undefined ? i18next.t(`fieldErrors.${code}`) : COPY[ui][key],
    )
    await waitFor(() => expect(document.activeElement).toBe(target()))
    expect(banner()).toBeNull()
    expect(address().value).toBe(APPS)
    expect(activityTitle().value).toBe('Past simple')
    if (field === 'url') {
      type(address(), `${APPS}&x=1`)
      expect(invalid(address())).toBeNull()
    }
  },
)

test.each(UI)(
  '[web-item-embed/R2-S5] Errors at both paths mark both fields and focus the address, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await openSaved(SAVED, {
      [patch]: () =>
        refused(
          ['payload.title', 'TOO_LONG'],
          ['payload.url', 'INVALID_FORMAT'],
        ),
    })
    type(activityTitle(), 'Past simple')
    press()
    await waitFor(() => expect(invalid(address())).toBe('true'))
    expect(message(address())).toBe(COPY[ui].format)
    expect(message(activityTitle())).toBe(COPY[ui].titleLong)
    await waitFor(() => expect(document.activeElement).toBe(address()))
    expect(banner()).toBeNull()
  },
)

test.each(['INVALID_FORMAT', 'UNKNOWN_FIELD'])(
  '[web-item-embed/R2-S6] An error that belongs to no field shows the footer banner, payload %s',
  async (code) => {
    await openSaved(SAVED, { [patch]: () => refused(['payload', code]) })
    type(activityTitle(), 'Past simple')
    press()
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(banner()!.textContent).toBe(
      'Some of the entered values are not valid.',
    )
    expect(invalid(address())).toBeNull()
    expect(invalid(activityTitle())).toBeNull()
    expect(address().value).toBe(APPS)
    expect(activityTitle().value).toBe('Past simple')
  },
)
