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
import { VideoEditor } from './Editor'
import { videoEntry } from './entry'
import type { VideoPayload } from './project'
import { ACCEPTED, ID, OUTER_SPACE, REFUSED, WATCH } from './testUrls'

// The video Editor (web-item-video R1 and R2): alone over a harness that keeps the payload,
// and in the lesson page's editor pane where the footer, the focus, "Discard changes" and a
// 409 are asserted.

const SHORT = `https://youtu.be/${ID}`
const NBSP = '\u00a0'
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

// Keeps the payload as the pane does; "reset" puts the saved one back, as "Discard changes"
// and "Load saved version" do.
function Harness({ saved }: { saved: VideoPayload }) {
  const [payload, setPayload] = useState(saved)
  return (
    <>
      <VideoEditor
        payload={payload}
        onChange={(next) => {
          onChange(next)
          setPayload(next)
        }}
        errors={NONE}
        lang="en"
        onBusy={() => {}}
        registerCheck={registerCheck}
      />
      <button type="button" onClick={() => setPayload({ ...saved })}>
        reset
      </button>
    </>
  )
}

const t = (key: string, values?: Record<string, unknown>) =>
  i18next.t(`items.video.${key}`, values) as string
const address = () =>
  screen.getByRole('textbox', { name: t('urlLabel') }) as HTMLInputElement
const videoTitle = () =>
  screen.getByRole('textbox', { name: t('titleLabel') }) as HTMLInputElement
const type = (field: HTMLInputElement, value: string) =>
  fireEvent.change(field, { target: { value } })
const describedBy = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)!.textContent)
const invalid = (field: HTMLElement) => field.getAttribute('aria-invalid')

test.each(['en', 'ru'])(
  '[web-item-video/R1-S2] The editor is two labelled text inputs, the first with a hint, UI language %s',
  async (ui) => {
    // given a draft, the content language that of the UI
    await i18next.changeLanguage(ui)

    // when
    render(
      <VideoEditor
        payload={{ url: '' }}
        onChange={onChange}
        errors={NONE}
        lang={ui}
        onBusy={() => {}}
        registerCheck={registerCheck}
      />,
    )

    // then the two inputs, the first with the hint
    const names =
      ui === 'en'
        ? ['YouTube address', 'Video title (optional)']
        : ['Адрес видео на YouTube', 'Название видео (необязательно)']
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    expect(inputs).toEqual(
      names.map((name) =>
        screen.getByLabelText(new RegExp(`^${escape(name)}$`)),
      ),
    )
    expect(inputs.map((input) => input.value)).toEqual(['', ''])
    expect(inputs[1].getAttribute('lang')).toBe(ui)
    expect(describedBy(inputs[0])).toEqual([
      ui === 'en'
        ? 'The address of one video, for example https://youtu.be/dQw4w9WgXcQ'
        : 'Адрес одного видео, например https://youtu.be/dQw4w9WgXcQ',
    ])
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
  },
)

const escape = (text: string) => text.replace(/[()]/g, '\\$&')

test('[web-item-video/R1-S2] A saved item shows the stored values', () => {
  render(<Harness saved={{ url: SHORT, title: 'Past simple' }} />)
  expect(address().value).toBe(SHORT)
  expect(videoTitle().value).toBe('Past simple')
  expect(onChange).not.toHaveBeenCalled()
})

test.each([
  { ui: 'en', line: 'Recognised: video', hint: /^The address of one video/ },
  { ui: 'ru', line: 'Распознано: видео', hint: /^Адрес одного видео/ },
])(
  '[web-item-video/R1-S3] Each accepted address form is recognised before Save, UI language $ui',
  async ({ ui, line, hint }) => {
    await i18next.changeLanguage(ui)
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    render(<Harness saved={{ url: '' }} />)

    // when each url of item-video/R1-S8 is put in turn
    const forms: Array<[string, string]> = [
      [`${WATCH}&si=x&list=PL1`, ID],
      [`https://youtube.com/watch?feature=share&v=${ID}`, ID],
      [`https://m.youtube.com/watch?v=${ID}`, ID],
      [`HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`, ID],
      ['https://youtu.be/jNQXAC9IVRw?si=abc', 'jNQXAC9IVRw'],
      ['https://www.youtube.com/shorts/aBc-_123XyZ', 'aBc-_123XyZ'],
      [`https://www.youtube.com/embed/${ID}`, ID],
      [`https://www.youtube-nocookie.com/embed/${ID}`, ID],
      [`https://youtube-nocookie.com/embed/${ID}`, ID],
      [`https://www.youtube.com/live/${ID}#t=5`, ID],
      [SHORT, ID],
    ]
    for (const [url, id] of forms) {
      type(address(), url)
      // then the line stands in place of the hint and describes the input
      expect(describedBy(address()), url).toEqual([`${line} ${id}`])
      expect(screen.queryByText(hint)).toBeNull()
    }
    expect(
      document
        .getElementById(address().getAttribute('aria-describedby')!)!
        .querySelector('svg'),
    ).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()

    // and for another address the hint is back, with no error while typing
    for (const url of [
      'https://vimeo.com/76979871',
      'https://youtu.be/dQw4w9WgXc',
      '',
    ]) {
      type(address(), SHORT)
      type(address(), url)
      expect(screen.getByText(hint)).toBeTruthy()
      expect(describedBy(address())).toHaveLength(1)
      expect(describedBy(address())[0]).not.toContain(line)
      expect(invalid(address())).toBeNull()
    }
  },
)

test.each(['en', 'ru'])(
  '[web-item-video/R1-S4] The recognised line says where the video starts, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    render(<Harness saved={{ url: '' }} />)
    const plain =
      ui === 'en' ? `Recognised: video ${ID}` : `Распознано: видео ${ID}`
    // the test transform turns the U+00A0 after «с» into a space; the copy test reads it
    const from = ui === 'en' ? ', starts at ' : ', начало с '
    const cases: Array<[string, string | undefined]> = [
      ['&start=90', '1:30'],
      ['&t=1h2m3s', '1:02:03'],
      ['&t=5', '0:05'],
      ['&t=3599', '59:59'],
      ['&t=3600', '1:00:00'],
      ['&t=359999', '99:59:59'],
      ['&t=0', undefined],
      ['&t=abc', undefined],
    ]
    for (const [query, time] of cases) {
      type(address(), WATCH + query)
      expect(describedBy(address()), query).toEqual([
        time === undefined ? plain : plain + from + time,
      ])
    }
  },
)

test('[web-item-video/R1-S7] The recognised line is announced once, after a pause, and never on mount', () => {
  vi.useFakeTimers()
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
  const OTHER = 'jNQXAC9IVRw'
  const other = `https://youtu.be/${OTHER}`
  const said = (id: string, at = '') => `Recognised: video ${id}${at}`

  // given a saved item with a recognised address
  render(<Harness saved={{ url: SHORT }} />)
  const status = screen.getByRole('status')
  expect(status.textContent).toBe('')
  wait(2000)
  expect(status.textContent).toBe('')
  // another address of the same video writes nothing
  type(address(), `${SHORT}?si=x`)
  wait(2000)
  expect(status.textContent).toBe('')
  const writes: string[] = []
  const observer = new MutationObserver(() =>
    writes.push(status.textContent ?? ''),
  )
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

  // when the id changes and the teacher types on within a second
  type(address(), other)
  wait(600)
  type(address(), `${other}?x=1`)
  wait(999)
  expect(status.textContent).toBe('')
  wait(1)
  // then the line is written once
  expect(status.textContent).toBe(said(OTHER))
  expect(written()).toEqual([said(OTHER)])

  // the title and `&si=x` write nothing
  type(videoTitle(), 'Past simple')
  type(address(), `${other}?si=x`)
  wait(2000)
  expect(written()).toEqual([])

  // a start time writes
  type(address(), `${other}?t=30`)
  wait(1000)
  expect(status.textContent).toBe(said(OTHER, ', starts at 0:30'))

  // clearing empties at once and cancels a pending timer
  type(address(), '')
  expect(status.textContent).toBe('')
  type(address(), `${other}?t=30`)
  wait(500)
  type(address(), 'https://vimeo.com/76979871')
  wait(2000)
  expect(status.textContent).toBe('')

  // the same address put back is written again
  type(address(), `${other}?t=30`)
  wait(999)
  expect(status.textContent).toBe('')
  wait(1)
  expect(status.textContent).toBe(said(OTHER, ', starts at 0:30'))

  // a reset after the line was written empties the region, announcing nothing
  fireEvent.click(screen.getByRole('button', { name: 'reset' }))
  expect(status.textContent).toBe('')
  wait(2000)
  expect(status.textContent).toBe('')

  // the baseline is the reset one: the discarded address typed again is written
  type(address(), `${other}?t=30`)
  wait(1000)
  expect(status.textContent).toBe(said(OTHER, ', starts at 0:30'))
  fireEvent.click(screen.getByRole('button', { name: 'reset' }))

  // so another address of the saved video writes nothing after a reset
  type(address(), `${SHORT}?si=x`)
  wait(2000)
  expect(status.textContent).toBe('')

  // to another video and back within a second: nothing is written
  type(address(), other)
  wait(500)
  type(address(), SHORT)
  wait(2000)
  expect(status.textContent).toBe('')

  // and a reset within a second of an edit cancels the timer
  type(address(), other)
  wait(500)
  fireEvent.click(screen.getByRole('button', { name: 'reset' }))
  wait(2000)
  expect(status.textContent).toBe('')

  // the discarded address typed again is written after a second
  type(address(), other)
  wait(1000)
  expect(status.textContent).toBe(said(OTHER))
  // and the saved one, back again, is a change from it
  type(address(), SHORT)
  wait(1000)
  expect(status.textContent).toBe(said(ID))
  observer.disconnect()
})

// ---- the Editor in the lesson page -----------------------------------------------------

const fetchMock = vi.fn()
const bodies: unknown[] = []

const spied: AnyItemTypeEntry = {
  ...videoEntry,
  Editor: (props) => (
    <VideoEditor
      {...props}
      onChange={(payload) => {
        onChange(payload)
        props.onChange(payload)
      }}
    />
  ),
}
const registry = [...ITEM_TYPES.filter((each) => each.code !== 'video'), spied]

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
const refused = (field: string, code: string) =>
  problem(400, 'VALIDATION_FAILED', [{ field, code }])

const itemsPath = 'teacher/courses/c1/lessons/l1/parts/p1/items'
const patch = `PATCH ${itemsPath}/v1`
const post = `POST ${itemsPath}`

const itemOf = (payload: unknown, version = 1) => ({
  id: 'v1',
  type: 'video',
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
const sent = (at = 0) => (bodies[at] as { payload: VideoPayload }).payload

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
  payload: VideoPayload,
  routes: Record<string, Route> = {},
) {
  backend([itemOf(payload)], routes)
  openPage('?item=v1')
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
      name: new RegExp(i18next.t('items.types.video.full')),
    }),
  )
  await opened()
}

test('[web-item-video/R1-S5] Each change emits the trimmed address and a title only when it is not blank', async () => {
  await openSaved({ url: SHORT })
  expect(onChange).not.toHaveBeenCalled()
  expect(note()).toBe('Saved')

  const step = (field: HTMLInputElement, value: string, payload: unknown) => {
    onChange.mockClear()
    type(field, value)
    expect(onChange).toHaveBeenCalledExactlyOnceWith(payload)
    expect(field.value).toBe(value)
  }
  step(address(), `  ${SHORT}`, { url: SHORT })
  step(address(), `  ${SHORT} `, { url: SHORT })
  step(videoTitle(), '   ', { url: SHORT })
  expect(onChange.mock.calls[0][0]).not.toHaveProperty('title')
  expect(note()).toBe('Saved')
  expect(discardButton().disabled).toBe(true)
  expect(address().value).toBe(`  ${SHORT} `)
  expect(videoTitle().value).toBe('   ')
  expect(describedBy(address())).toEqual([`Recognised: video ${ID}`])

  step(videoTitle(), '  Past  simple ', {
    url: SHORT,
    title: '  Past  simple ',
  })
  expect(note()).toBe('Unsaved changes')
  step(videoTitle(), '', { url: SHORT })
  expect(note()).toBe('Saved')
})

test('[web-item-video/R1-S6] A Save keeps the typed spaces, the caret and the focus; "Discard changes" shows the saved values', async () => {
  await openSaved({ url: SHORT }, { [patch]: savesAs })
  type(address(), ` ${WATCH} `)
  type(videoTitle(), 'Past simple')
  address().focus()
  address().setSelectionRange(3, 3)

  // when a Save succeeds with what was sent (Enter in the field)
  fireEvent.submit(address().form!)
  await waitFor(() => expect(note()).toBe('Saved'))

  // then
  expect(writes()).toEqual([patch])
  expect(sent()).toEqual({ url: WATCH, title: 'Past simple' })
  expect(address().value).toBe(` ${WATCH} `)
  expect(document.activeElement).toBe(address())
  expect(address().selectionStart).toBe(3)

  // and after a further change and "Discard changes" the saved values show
  type(videoTitle(), 'Changed')
  fireEvent.click(discardButton())
  await confirm()
  await waitFor(() => expect(videoTitle().value).toBe('Past simple'))
  expect(address().value).toBe(WATCH)
})

test('[web-item-video/R1-S6] "Load saved version" after a 409 shows the saved values', async () => {
  await openSaved(
    { url: SHORT, title: 'Mine' },
    {
      [patch]: () => problem(409, 'VERSION_CONFLICT'),
      [`GET ${itemsPath}`]: () => json([itemOf({ url: WATCH }, 4)]),
    },
  )
  type(videoTitle(), 'Mine too')
  press()
  fireEvent.click(
    await screen.findByRole('button', { name: editor('conflict.load') }),
  )
  await confirm()
  await waitFor(() => expect(address().value).toBe(WATCH))
  expect(videoTitle().value).toBe('')
})

test('[web-item-video/R1-S6] "Discard changes" after a refused Save removes the title message and mark', async () => {
  await openSaved({ url: SHORT })
  type(videoTitle(), 'a'.repeat(201))
  press()
  await waitFor(() => expect(invalid(videoTitle())).toBe('true'))
  fireEvent.click(discardButton())
  await confirm()
  await waitFor(() => expect(videoTitle().value).toBe(''))
  expect(invalid(videoTitle())).toBeNull()
  expect(describedBy(videoTitle())).toEqual([])
})

// ---- R2: errors ------------------------------------------------------------------------

const COPY = {
  en: {
    required: 'Enter the address of the video.',
    format:
      'Enter the address of one YouTube video, starting with https://. For another site, add a Link item.',
    urlLong: 'The address is longer than 2,000 characters. Use a shorter one.',
    titleLong: 'The video title is longer than 200 characters. Shorten it.',
    titleRequired: 'Enter a title or clear the field.',
  },
  ru: {
    required: 'Введите адрес видео.',
    // one-letter words read with a plain space in a test
    format: `Введите адрес одного видео на${NBSP}YouTube, который начинается с https://. Для другого сайта добавьте элемент «Ссылка».`,
    urlLong: `Адрес длиннее 2${NBSP}000${NBSP}символов. Укажите более короткий.`,
    titleLong: `Название видео длиннее 200${NBSP}символов. Сократите его.`,
    titleRequired: 'Введите название или очистите поле.',
  },
} as const
const UI = ['en', 'ru'] as const

const message = (field: HTMLElement) => {
  const found = describedBy(field)
  return invalid(field) === 'true' ? found.at(-1) : undefined
}

test.each(UI)(
  '[web-item-video/R2-S1] A blank address stops the Save, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await openDraft()
    const before = note()

    for (const url of ['', '   ']) {
      type(address(), url)
      press()
      await waitFor(() => expect(invalid(address())).toBe('true'))
      expect(describedBy(address())).toEqual([t('urlHint'), COPY[ui].required])
      expect(document.activeElement).toBe(address())
      expect(within(pane()).queryByRole('alert')).toBeNull()
      expect(note()).toBe(before)
      expect(writes()).toEqual([])
    }
  },
)

test.each(UI)(
  '[web-item-video/R2-S2] An address that is not one YouTube video points to the Link item, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    await openDraft()
    for (const url of REFUSED) {
      type(address(), url)
      itemTitle().focus()
      fireEvent.click(saveButton())
      expect(message(address()), url).toBe(COPY[ui].format)
      expect(document.activeElement).toBe(address())
    }
    expect(banner()).toBeNull()
    expect(writes()).toEqual([])
  },
  20_000,
)

test('[web-item-video/R2-S2] Every accepted url, and one with outer whitespace, is sent trimmed', async () => {
  const urls = [...ACCEPTED.map(([url]) => url), ...OUTER_SPACE]
  await openSaved({ url: SHORT, title: 'Start' }, { [patch]: savesAs })
  for (const [at, url] of urls.entries()) {
    type(address(), url)
    type(videoTitle(), `Run ${at}`)
    press()
    await waitFor(() => expect(writes()).toHaveLength(at + 1))
    await waitFor(() => expect(note()).toBe('Saved'))
    expect(sent(at).url).toBe(url.trim())
    expect(invalid(address())).toBeNull()
  }
}, 20_000)

test.each(UI)(
  '[web-item-video/R2-S3] Values over the limits, and all errors together, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    const long = `${WATCH}&si=`.padEnd(2001, 'a')
    const full = `${WATCH}&si=`.padEnd(2000, 'a')
    await openDraft({ [post]: savesAs })
    const run = async (url: string, title: string) => {
      type(address(), url)
      type(videoTitle(), title)
      itemTitle().focus()
      fireEvent.click(saveButton())
    }

    await run(long, '')
    expect(message(address())).toBe(COPY[ui].urlLong)
    expect(invalid(videoTitle())).toBeNull()

    await run(SHORT, 'a'.repeat(201))
    expect(message(videoTitle())).toBe(COPY[ui].titleLong)
    expect(invalid(address())).toBeNull()
    expect(document.activeElement).toBe(videoTitle())

    await run(long, 'b'.repeat(201))
    expect(message(address())).toBe(COPY[ui].urlLong)
    expect(message(videoTitle())).toBe(COPY[ui].titleLong)
    expect(document.activeElement).toBe(address())
    expect(writes()).toEqual([])

    await run(full, 'c'.repeat(200))
    await waitFor(() => expect(writes()).toEqual([post]))
  },
)

test('[web-item-video/R2-S4] The address message goes when the address is edited, the title message stays', async () => {
  await openDraft()
  type(address(), 'https://vimeo.com/1')
  type(videoTitle(), 'a'.repeat(201))
  press()
  await waitFor(() => expect(invalid(address())).toBe('true'))
  expect(invalid(videoTitle())).toBe('true')

  videoTitle().focus()
  for (const url of ['https://vimeo.com/12', SHORT, 'https://vimeo.com/1']) {
    type(address(), url)
    expect(invalid(address()), url).toBeNull()
    expect(describedBy(address()), url).toHaveLength(1)
    expect(screen.queryByText(COPY.en.format)).toBeNull()
  }
  type(videoTitle(), 'b'.repeat(202))
  expect(message(videoTitle())).toBe(COPY.en.titleLong)
  expect(banner()).toBeNull()
  expect(document.activeElement).toBe(videoTitle())

  press()
  await waitFor(() => expect(message(address())).toBe(COPY.en.format))
  expect(message(videoTitle())).toBe(COPY.en.titleLong)
  expect(writes()).toEqual([])
})

const CASES = [
  ['url', 'REQUIRED', 'required'],
  ['url', 'TOO_LONG', 'urlLong'],
  ['url', 'INVALID_FORMAT', 'format'],
  ['title', 'TOO_LONG', 'titleLong'],
  ['title', 'REQUIRED', 'titleRequired'],
  ['url', 'INVALID_TYPE', undefined],
  ['title', 'INVALID_TYPE', undefined],
] as const

test.each(UI.flatMap((ui) => CASES.map((each) => [ui, ...each] as const)))(
  '[web-item-video/R2-S5] A backend 400 is shown at the field of its path, UI language %s, payload.%s %s',
  async (ui, field, code, key) => {
    await i18next.changeLanguage(ui)
    await openSaved(
      { url: SHORT },
      { [patch]: () => refused(`payload.${field}`, code) },
    )
    type(videoTitle(), 'Past simple')
    press()
    const target = () => (field === 'url' ? address() : videoTitle())
    await waitFor(() => expect(invalid(target())).toBe('true'))
    expect(message(target())).toBe(
      key === undefined ? i18next.t(`fieldErrors.${code}`) : COPY[ui][key],
    )
    await waitFor(() => expect(document.activeElement).toBe(target()))
    expect(banner()).toBeNull()
    expect(address().value).toBe(SHORT)
    expect(videoTitle().value).toBe('Past simple')
    if (field === 'url') {
      type(address(), `${SHORT}?si=x`)
      expect(invalid(address())).toBeNull()
    }
  },
)

test.each(['INVALID_FORMAT', 'UNKNOWN_FIELD'])(
  '[web-item-video/R2-S6] An error that belongs to no field shows the footer banner, payload %s',
  async (code) => {
    await openSaved({ url: SHORT }, { [patch]: () => refused('payload', code) })
    type(videoTitle(), 'Past simple')
    press()
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(banner()!.textContent).toBe(
      'Some of the entered values are not valid.',
    )
    expect(invalid(address())).toBeNull()
    expect(invalid(videoTitle())).toBeNull()
    expect(address().value).toBe(SHORT)
    expect(videoTitle().value).toBe('Past simple')
  },
)
