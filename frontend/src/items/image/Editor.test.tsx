import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { readFileSync } from 'node:fs'
import i18next from 'i18next'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { App } from '../../App'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'
import { setWide } from '../../test-viewport'
import { ImageEditor } from './Editor'

// The Image Editor on the lesson page with the backend answered by `fetch` stubs and
// the uploads by a fake XHR (web-item-image R1). The images are not resized in jsdom.
vi.mock('../../media/prepareImage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../media/prepareImage')>()),
  prepareImage: async (file: File) => file,
}))

class FakeXhr {
  static instances: FakeXhr[] = []
  aborted = false
  status = 0
  responseText = ''
  upload = { onprogress: null as ((event: unknown) => void) | null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onloadend: (() => void) | null = null
  constructor() {
    FakeXhr.instances.push(this)
  }
  open() {}
  setRequestHeader() {}
  getResponseHeader() {
    return null
  }
  send() {}
  abort() {
    this.aborted = true
  }
  fail() {
    this.onerror?.()
    this.onloadend?.()
  }
  answer(id: string) {
    this.status = 201
    this.responseText = JSON.stringify({
      id,
      kind: 'IMAGE',
      contentType: 'image/png',
      sizeBytes: 3,
    })
    this.onload?.()
    this.onloadend?.()
  }
}

const fetchMock = vi.fn()

beforeEach(async () => {
  FakeXhr.instances = []
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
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

const parts = 'teacher/courses/c1/lessons/l1/parts'
const itemsPath = `${parts}/p1/items`

const F1 = 'f1111111-1111-4111-8111-111111111111'
const F2 = 'f2222222-2222-4222-8222-222222222222'
const F9 = 'f9999999-9999-4999-8999-999999999999'
type Payload = { mediaId?: string; caption?: string; alt?: string }

function itemOf(payload: unknown, version = 1) {
  return {
    id: 'l',
    type: 'image',
    title: null,
    payload,
    position: 1,
    version,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}
const stored = (payload: Payload = {}, version = 1) =>
  itemOf(
    { mediaId: F1, caption: 'Old caption', alt: 'Old alt', ...payload },
    version,
  )

type Route = (init?: RequestInit) => Response | Promise<Response>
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
    [`GET ${parts}`]: () =>
      json([
        { id: 'p1', title: 'Vocabulary', position: 1 },
        { id: 'p2', title: 'Grammar', position: 2 },
      ]),
    [`GET ${itemsPath}`]: () => json(items),
    [`GET ${parts}/p2/items`]: () =>
      json([
        {
          ...itemOf({ text: 'Read me.' }),
          id: 't',
          type: 'theory',
        },
      ]),
    'GET teacher/media/limits': () =>
      json({
        image: { maxBytes: 10485760, types: ['image/png'] },
        audio: { maxBytes: 1, types: ['audio/mpeg'] },
        usedBytes: 0,
        quotaBytes: 1073741824,
      }),
    ...routes,
  }
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`
    const handler = all[key]
    return Promise.resolve(handler ? handler(init) : problem(404, 'NOT_FOUND'))
  })
}

const calls = () =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][]).map(
    ([url, init]) =>
      `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`,
  )
const writes = () => calls().filter((call) => !call.startsWith('GET '))
const bodyOf = (method: string) =>
  JSON.parse(
    String(
      (fetchMock.mock.calls as [string, RequestInit | undefined][]).find(
        ([, init]) => init?.method === method,
      )![1]!.body,
    ),
  )

function open(query: string) {
  return render(
    <MemoryRouter initialEntries={[`/teacher/courses/c1/lessons/l1${query}`]}>
      <App />
    </MemoryRouter>,
  )
}

const bundle = () => (i18next.language === 'ru' ? ru : en)
const copy = () => bundle().items.image
const pane = () => screen.getByRole('region', { name: /^(Item|Элемент)$/ })
const areas = () =>
  within(pane()).getAllByRole('group', { name: copy().file }) as HTMLElement[]
// the wrapper around the control or "Replace image": the outer group of the two
const area = () => areas()[0]
const button = (name: string) =>
  within(pane()).getByRole('button', { name }) as HTMLButtonElement
const queryButton = (name: string) =>
  within(pane()).queryByRole('button', { name })
const choose = () => button(bundle().media.upload.choose)
const replace = () => button(copy().replace)
const keep = () => button(copy().keep)
const saveButton = () => button(bundle().items.editor.save)
const footer = () => saveButton().closest('footer')!.textContent
const statuses = () =>
  screen.getAllByRole('status').map((element) => element.textContent)
const caption = () =>
  within(pane()).getByRole('textbox', {
    name: copy().caption,
  }) as HTMLTextAreaElement
const altText = () =>
  within(pane()).getByRole('textbox', {
    name: copy().alt,
  }) as HTMLTextAreaElement
const picture = () => pane().querySelector('img') as HTMLImageElement | null
const type = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } })

// Picks a file in the upload control.
function pick() {
  const input = pane().querySelector<HTMLInputElement>('input[type=file]')!
  fireEvent.change(input, {
    target: { files: [new File(['abc'], 'a.png', { type: 'image/png' })] },
  })
}
async function succeed(id: string) {
  await waitFor(() => expect(FakeXhr.instances.length).toBeGreaterThan(0))
  await act(async () => FakeXhr.instances.at(-1)!.answer(id))
}
const press = (element: HTMLElement) =>
  act(async () => {
    fireEvent.click(element)
  })
async function discard() {
  await press(button(bundle().items.editor.discard))
  await press(
    await screen.findByRole('button', { name: bundle().items.discard.confirm }),
  )
}

async function openStored(
  item: unknown,
  routes: Record<string, Route> = {},
  uiLanguage = 'en',
) {
  await i18next.changeLanguage(uiLanguage)
  backend([item], routes)
  open('?item=l')
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findAllByRole('group', { name: copy().file })
}

async function openDraft(
  uiLanguage = 'en',
  routes: Record<string, Route> = {},
) {
  await i18next.changeLanguage(uiLanguage)
  backend([], routes)
  open('')
  fireEvent.click(
    (await screen.findAllByRole('button', { name: bundle().items.add }))[0],
  )
  const before = calls().length
  fireEvent.click(
    within(
      screen.getByRole('list', { name: bundle().items.picker.label }),
    ).getByRole('button', {
      name: new RegExp(bundle().items.types.image.full),
    }),
  )
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findAllByRole('group', { name: copy().file })
  return before
}

const follows = (before: Node, after: Node) =>
  Boolean(
    before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING,
  )

test.each(['en', 'ru'])(
  '[web-item-image/R1-S2] A pick opens a draft with the upload control first and focus on "Choose file", UI language %s',
  async (ui) => {
    // given the lesson page with the picker open, when "Image" is activated
    const before = await openDraft(ui)

    // then no create request is sent, only the limits request of the control
    await waitFor(() =>
      expect(calls().slice(before)).toContain('GET teacher/media/limits'),
    )
    expect(
      calls()
        .slice(before)
        .filter((call) => call !== 'GET teacher/media/limits'),
    ).toEqual([])

    // and the pane shows, in order: Title, the control, Caption, Alt text with its hint, the footer
    const title = within(pane()).getByRole('textbox', {
      name: bundle().items.editor.titleLabel,
    })
    expect(areas()).toHaveLength(2)
    expect(follows(title, area())).toBe(true)
    expect(follows(area(), caption())).toBe(true)
    expect(follows(caption(), altText())).toBe(true)
    expect(follows(altText(), saveButton())).toBe(true)
    expect(caption().value).toBe('')
    expect(altText().value).toBe('')
    expect(
      document.getElementById(altText().getAttribute('aria-describedby')!)!
        .textContent,
    ).toBe(copy().altHint)
    expect(button(bundle().items.editor.discard)).toBeTruthy()
    expect(footer()).toContain(bundle().items.draft.notSaved)

    // and no image block and no placeholder frame exists, and the preview shows the draft line
    expect(picture()).toBeNull()
    expect(within(pane()).getByText(bundle().items.draft.preview)).toBeTruthy()

    // and focus is on "Choose file", not on the Title or the tabindex="-1" group
    await waitFor(() => expect(document.activeElement).toBe(choose()))
    expect(document.activeElement).not.toBe(area())
    expect(
      [title, choose(), caption(), altText(), saveButton()].every(
        (element, at, all) => (at === 0 ? true : follows(all[at - 1], element)),
      ),
    ).toBe(true)
  },
)

test.each([
  { ui: 'en', start: 'control' },
  { ui: 'ru', start: 'body' },
])(
  '[web-item-image/R1-S4] A successful upload shows the image and moves the focus to "Replace image" ($ui, focus on $start)',
  async ({ ui, start }) => {
    await openDraft(ui)
    if (start === 'control') choose().focus()
    pick()
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1))
    if (start === 'body') (document.activeElement as HTMLElement).blur()
    await succeed(F1)

    // the control is gone, the image shows with the default alt, "Replace image" has the focus
    expect(pane().querySelector('input[type=file]')).toBeNull()
    expect(picture()!.getAttribute('src')).toBe(`/api/media/${F1}`)
    expect(picture()!.getAttribute('alt')).toBe(copy().editorAlt)
    await waitFor(() => expect(document.activeElement).toBe(replace()))
    // the polite status, Save enabled, the note still "Not saved yet"
    expect(statuses()).toContain(copy().uploaded)
    expect(saveButton().disabled).toBe(false)
    expect(footer()).toContain(bundle().items.draft.notSaved)

    // an alt text typed is the image's alt, in the content language
    type(altText(), 'A red bus')
    expect(picture()!.getAttribute('alt')).toBe('A red bus')
    expect(picture()!.lang).toBe('en')
  },
)

test('[web-item-image/R1-S4] Focus and caret stay in the caption when the upload ends there', async () => {
  await openDraft()
  choose().focus()
  pick()
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(1))
  const field = caption()
  field.focus()
  type(field, 'bus')
  field.setSelectionRange(1, 1)
  await succeed(F1)
  expect(picture()!.getAttribute('src')).toBe(`/api/media/${F1}`)
  expect(document.activeElement).toBe(field)
  expect(field.selectionStart).toBe(1)
  expect(statuses()).toContain(copy().uploaded)
})

test.each([
  { name: 'empty', text: '', blank: true },
  { name: 'spaces', text: '   ', blank: true },
  { name: 'tab and newline', text: '\n\t', blank: true },
  { name: 'no-break space', text: '\u00a0', blank: false },
])(
  '[web-item-image/R1-S6] A blank caption or alt text is left out and the typed text stays ($name)',
  async ({ text, blank }) => {
    await openDraft()
    pick()
    await succeed(F1)
    type(caption(), text)
    type(altText(), text)
    backend([], {
      'POST teacher/courses/c1/lessons/l1/parts/p1/items': savesAs,
    })
    await press(saveButton())
    await waitFor(() => expect(writes()).toHaveLength(1))
    const sent = bodyOf('POST').payload
    if (blank) {
      expect(sent).toEqual({ mediaId: F1 })
      expect(Object.keys(sent)).toEqual(['mediaId'])
    } else {
      expect(sent).toEqual({ mediaId: F1, caption: text, alt: text })
    }
    expect(caption().value).toBe(text)
    expect(altText().value).toBe(text)
    expect(pane().querySelector('[aria-invalid]')).toBeNull()
  },
)

test('[web-item-image/R1-S6] A caption and an alt text with spaces and markup are sent as typed', async () => {
  await openDraft()
  pick()
  await succeed(F1)
  const text = ' Spaced   caption <b>Hi</b> $x^2$ '
  type(caption(), text)
  type(altText(), text)
  backend([], { 'POST teacher/courses/c1/lessons/l1/parts/p1/items': savesAs })
  await press(saveButton())
  await waitFor(() => expect(writes()).toHaveLength(1))
  expect(bodyOf('POST').payload).toEqual({
    mediaId: F1,
    caption: text,
    alt: text,
  })
})

test('[web-item-image/R1-S7] A stored item opens with its image and no upload control', async () => {
  await openStored(stored(), {
    'PATCH teacher/courses/c1/lessons/l1/parts/p1/items/l': savesAs,
  })
  expect(picture()!.getAttribute('src')).toBe(`/api/media/${F1}`)
  expect(picture()!.getAttribute('alt')).toBe('Old alt')
  expect(replace()).toBeTruthy()
  expect(areas()).toHaveLength(1)
  expect(pane().querySelector('input[type=file]')).toBeNull()
  expect(caption().value).toBe('Old caption')
  expect(altText().value).toBe('Old alt')
  expect(calls()).not.toContain('GET teacher/media/limits')
  expect(footer()).toContain(bundle().items.editor.note.saved)

  type(caption(), 'Old captionx')
  await press(saveButton())
  await waitFor(() => expect(writes()).toHaveLength(1))
  expect(bodyOf('PATCH')).toMatchObject({
    version: 1,
    payload: { mediaId: F1, caption: 'Old captionx', alt: 'Old alt' },
  })
})

test.each(['en', 'ru'])(
  '[web-item-image/R1-S8] "Replace image" opens the control and "Keep the current image" closes it, UI language %s',
  async (ui) => {
    await openStored(stored(), {}, ui)
    replace().focus()
    await press(replace())
    expect(queryButton(copy().replace)).toBeNull()
    expect(pane().querySelector('input[type=file]')).not.toBeNull()
    expect(keep()).toBeTruthy()
    expect(picture()!.getAttribute('src')).toBe(`/api/media/${F1}`)
    await waitFor(() => expect(document.activeElement).toBe(choose()))

    await press(keep())
    expect(pane().querySelector('input[type=file]')).toBeNull()
    expect(queryButton(copy().keep)).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(replace()))
    expect(footer()).toContain(bundle().items.editor.note.saved)
  },
)

test('[web-item-image/R1-S8] A pasted image is uploaded after "Replace image"', async () => {
  await openStored(stored())
  await press(replace())
  const file = new File(['abc'], '', { type: 'image/png' })
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: { items: [], files: [file], types: ['Files'] },
  })
  document.body.focus()
  await act(async () => {
    document.body.dispatchEvent(event)
  })
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(1))
  expect(saveButton().disabled).toBe(true)
})

test('[web-item-image/R1-S9] A successful replacement swaps the id and the old file stays', async () => {
  await openStored(stored(), {
    'PATCH teacher/courses/c1/lessons/l1/parts/p1/items/l': savesAs,
  })
  await press(replace())
  pick()
  await succeed(F9)
  expect(pane().querySelector('input[type=file]')).toBeNull()
  expect(picture()!.getAttribute('src')).toBe(`/api/media/${F9}`)
  expect(statuses()).toContain(copy().uploaded)
  expect(caption().value).toBe('Old caption')
  expect(altText().value).toBe('Old alt')
  await press(saveButton())
  await waitFor(() => expect(writes()).toHaveLength(1))
  expect(bodyOf('PATCH').payload).toEqual({
    mediaId: F9,
    caption: 'Old caption',
    alt: 'Old alt',
  })
  expect(calls().filter((call) => call.includes(`media/${F1}`))).toEqual([])
  expect(writes()).toEqual([
    'PATCH teacher/courses/c1/lessons/l1/parts/p1/items/l',
  ])
})

test.each(['held', 'canceled', 'failed'])(
  '[web-item-image/R1-S10] A running upload holds Save, and an open replacement that gives no file changes nothing (%s)',
  async (run) => {
    await openStored(stored(), {
      'PATCH teacher/courses/c1/lessons/l1/parts/p1/items/l': savesAs,
    })
    type(caption(), 'Old captionx')
    await press(replace())
    pick()
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1))
    expect(saveButton().disabled).toBe(true)
    expect(footer()).toContain(bundle().items.editor.note.busy)
    expect(caption().disabled).toBe(false)
    expect(button(bundle().items.editor.discard).disabled).toBe(false)
    await act(async () => {
      fireEvent.submit(caption().closest('form')!)
    })
    expect(writes()).toEqual([])
    if (run === 'held') return

    if (run === 'canceled') {
      await press(button(bundle().media.upload.cancel))
    } else {
      await act(async () => FakeXhr.instances.at(-1)!.fail())
    }
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    expect(pane().querySelector('input[type=file]')).not.toBeNull()
    // the control keeps its own message
    expect(pane().textContent).toContain(
      run === 'canceled'
        ? bundle().media.upload.canceled
        : bundle().media.upload.errorNetwork,
    )
    await press(saveButton())
    await waitFor(() => expect(writes()).toHaveLength(1))
    expect(bodyOf('PATCH').payload.mediaId).toBe(F1)
    await press(keep())
    expect(pane().querySelector('input[type=file]')).toBeNull()
  },
)

test('[web-item-image/R1-S10] "Keep the current image" during an upload aborts it and frees Save', async () => {
  await openStored(stored())
  await press(replace())
  pick()
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(1))
  await press(keep())
  expect(FakeXhr.instances[0].aborted).toBe(true)
  expect(saveButton().disabled).toBe(false)
  await waitFor(() => expect(document.activeElement).toBe(replace()))
})

test.each(['stored', 'draft'])(
  '[web-item-image/R1-S11] The Editor never calls onBusy from a mount effect (%s)',
  async (kind) => {
    // given the Editor on its own in StrictMode, when it mounts, no onBusy call is made
    const onBusy = vi.fn()
    backend([])
    render(
      <StrictMode>
        <ImageEditor
          payload={kind === 'stored' ? { mediaId: F1 } : {}}
          onChange={() => undefined}
          errors={{}}
          lang="en"
          onBusy={onBusy}
          registerCheck={() => undefined}
        />
      </StrictMode>,
    )
    expect(onBusy).not.toHaveBeenCalled()
    cleanup()

    // and in the pane, under StrictMode, Save is enabled after the mount and follows the upload
    await i18next.changeLanguage('en')
    backend(kind === 'stored' ? [stored()] : [])
    render(
      <StrictMode>
        <MemoryRouter
          initialEntries={['/teacher/courses/c1/lessons/l1?item=l']}
        >
          <App />
        </MemoryRouter>
      </StrictMode>,
    )
    if (kind === 'draft') {
      fireEvent.click(
        (await screen.findAllByRole('button', { name: bundle().items.add }))[0],
      )
      fireEvent.click(
        within(
          screen.getByRole('list', { name: bundle().items.picker.label }),
        ).getByRole('button', {
          name: new RegExp(bundle().items.types.image.full),
        }),
      )
    }
    await within(
      await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
    ).findAllByRole('group', { name: copy().file })
    expect(saveButton().disabled).toBe(false)
    expect(footer()).toContain(
      kind === 'stored'
        ? bundle().items.editor.note.saved
        : bundle().items.draft.notSaved,
    )
    if (kind === 'stored') await press(replace())
    pick()
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1))
    expect(saveButton().disabled).toBe(true)
    await succeed(F2)
    expect(saveButton().disabled).toBe(false)
  },
)

test('[web-item-image/R1-S12] "Discard changes" sets the image and the fields back', async () => {
  await openStored(stored())
  type(caption(), 'changed')
  await press(replace())
  pick()
  await succeed(F9)
  await press(replace())
  // an upload still running when the discard is confirmed
  pick()
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(2))
  await discard()
  await waitFor(() =>
    expect(picture()!.getAttribute('src')).toBe(`/api/media/${F1}`),
  )
  expect(FakeXhr.instances[1].aborted).toBe(true)
  await act(async () => FakeXhr.instances[1].answer(F2))
  expect(picture()!.getAttribute('src')).toBe(`/api/media/${F1}`)
  expect(caption().value).toBe('Old caption')
  expect(altText().value).toBe('Old alt')
  expect(pane().querySelector('input[type=file]')).toBeNull()
  expect(pane().querySelector('[aria-invalid]')).toBeNull()
  expect(footer()).toContain(bundle().items.editor.note.saved)
})

test('[web-item-image/R1-S12] "Load saved version" shows the server image and texts', async () => {
  let saved = false
  await openStored(stored(), {
    'PATCH teacher/courses/c1/lessons/l1/parts/p1/items/l': () =>
      problem(409, 'VERSION_CONFLICT'),
    'GET teacher/courses/c1/lessons/l1/parts/p1/items': () => {
      const answer = saved
        ? stored({ mediaId: F2, caption: 'Theirs', alt: 'Their alt' }, 4)
        : stored()
      saved = true
      return json([answer])
    },
  })
  type(caption(), 'changed')
  await press(replace())
  pick()
  await succeed(F9)
  await press(saveButton())
  await press(
    await screen.findByRole('button', {
      name: bundle().items.editor.conflict.load,
    }),
  )
  await press(
    await screen.findByRole('button', { name: bundle().items.discard.confirm }),
  )
  await waitFor(() =>
    expect(picture()!.getAttribute('src')).toBe(`/api/media/${F2}`),
  )
  expect(caption().value).toBe('Theirs')
  expect(altText().value).toBe('Their alt')
  expect(pane().querySelector('input[type=file]')).toBeNull()
  expect(pane().querySelector('[aria-invalid]')).toBeNull()
  expect(footer()).toContain(bundle().items.editor.note.saved)
})

test('[web-item-image/R1-S15] Every string of the type exists in both languages', () => {
  const NB = '\u00a0'
  const texts = {
    en: {
      file: 'Image file',
      replace: 'Replace image',
      keep: 'Keep the current image',
      uploaded: 'Image uploaded.',
      caption: 'Caption (optional)',
      alt: 'Alt text (optional)',
      altHint:
        'Describes the image for people who cannot see it, and shows if it does not load. Leave it empty if the caption says the same.',
      errors: {
        mediaId: {
          REQUIRED: 'Upload an image.',
          INVALID_FORMAT: 'Upload the image again.',
        },
        caption: {
          TOO_LONG:
            'The caption is longer than {{max}} characters. Shorten it.',
        },
        alt: {
          TOO_LONG:
            'The alt text is longer than {{max}} characters. Shorten it.',
        },
      },
      openFull: 'Open full size',
      loadFailed: 'The image could not be loaded.',
      editorAlt: 'Uploaded image',
      previewEmpty: 'The image appears here once you upload it.',
    },
    ru: {
      file: 'Файл изображения',
      replace: 'Заменить изображение',
      keep: 'Оставить текущее изображение',
      uploaded: 'Изображение загружено.',
      caption: 'Подпись (необязательно)',
      alt: 'Альтернативный текст (необязательно)',
      altHint: `Описывает изображение для тех, кто его не видит, и${NB}показывается, если оно не загрузилось. Оставьте пустым, если подпись говорит то же.`,
      errors: {
        mediaId: {
          REQUIRED: 'Загрузите изображение.',
          INVALID_FORMAT: 'Загрузите изображение ещё раз.',
        },
        caption: {
          TOO_LONG: `Подпись длиннее {{max}}${NB}символов. Сократите её.`,
        },
        alt: {
          TOO_LONG: `Альтернативный текст длиннее {{max}}${NB}символов. Сократите его.`,
        },
      },
      openFull: `Открыть в${NB}полном размере`,
      loadFailed: 'Не удалось загрузить изображение.',
      editorAlt: 'Загруженное изображение',
      previewEmpty: 'Изображение появится здесь после загрузки.',
    },
  }
  expect(en.items.image).toEqual(texts.en)
  // the unit tests see a plain space after a one-letter word: the raw file has the U+00A0
  const raw = JSON.parse(
    readFileSync(`${import.meta.dirname}/../../i18n/ru.json`, 'utf8'),
  )
  expect(raw.items.image).toEqual(texts.ru)
})

// ---- R2: missing images and server errors ---------------------------------------------------

const patchPath = `PATCH ${itemsPath}/l`
const invalid = (errors: { field: string; code: string }[]) =>
  new Response(
    JSON.stringify({ status: 400, code: 'VALIDATION_FAILED', errors }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  )
const nb = (text: string) => text.replace(/(\d) (?=\S)/, '$1\u00a0')
// the message list of a control, by its aria-describedby
const messageOf = (control: HTMLElement) =>
  (control.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id))
    .filter((each) => each?.tagName === 'UL' || each?.id.endsWith('-error'))
    .map((each) => each!.textContent)
    .join('|')
const marked = () =>
  [area(), caption(), altText()].map(
    (control) => control.getAttribute('aria-invalid') === 'true',
  )
const bannerText = () => bundle().errors.VALIDATION_FAILED
const THREE = [
  { field: 'payload.mediaId', code: 'INVALID_FORMAT' },
  { field: 'payload.caption', code: 'TOO_LONG' },
  { field: 'payload.alt', code: 'TOO_LONG' },
]

test.each(['en', 'ru'])(
  '[web-item-image/R2-S1] Save with no image sends nothing and focuses the upload area, UI language %s',
  async (ui) => {
    // given the draft with the caption "A bus" typed and no file
    await openDraft(ui)
    type(caption(), 'A bus')
    const before = writes().length

    // when "Save" is pressed
    await press(saveButton())

    // then no request is sent and the message stands under the control in the marked group
    expect(writes()).toHaveLength(before)
    const message = copy().errors.mediaId.REQUIRED
    expect(area().getAttribute('aria-invalid')).toBe('true')
    expect(area().getAttribute('tabindex')).toBe('-1')
    expect(messageOf(area())).toBe(message)
    expect(
      within(area()).getByText(message).closest('li')!.querySelector('svg'),
    ).not.toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(area()))

    // and no banner, the caption stays, the note says "Not saved yet"
    expect(within(pane()).queryByText(bannerText())).toBeNull()
    expect(caption().value).toBe('A bus')
    expect(footer()).toContain(bundle().items.draft.notSaved)

    // and the message has no alert role, and a second press shows it once
    expect(within(pane()).queryByRole('alert')).toBeNull()
    await press(saveButton())
    expect(within(pane()).getAllByText(message)).toHaveLength(1)
    expect(writes()).toHaveLength(before)
  },
)

test.each(['stored', 'draft'])(
  '[web-item-image/R2-S2] The image message goes when a file arrives, the field messages stay until the next Save (%s)',
  async (kind) => {
    const second = vi.fn(savesAs)
    if (kind === 'stored') {
      let sent = 0
      await openStored(stored(), {
        [patchPath]: (init) =>
          ++sent === 1 ? invalid(THREE.map((each) => each)) : second(init),
      })
      type(caption(), 'Edited')
      await press(saveButton())
      await waitFor(() => expect(marked()).toEqual([true, true, true]))
      await press(replace())
    } else {
      await openDraft('en', { [`POST ${itemsPath}`]: () => json({}, 500) })
      await press(saveButton())
      await waitFor(() => expect(marked()[0]).toBe(true))
    }

    // when a file is uploaded, then the caption is typed
    pick()
    await succeed(F2)
    // then the message at the area is gone, the field messages are still shown
    await waitFor(() => expect(marked()[0]).toBe(false))
    expect(messageOf(area())).toBe('')
    type(caption(), 'Edited again')
    if (kind === 'stored') {
      expect(marked()).toEqual([false, true, true])
      expect(messageOf(caption())).toContain('1,000')

      // and a switch of the UI language does not bring the area message back
      await act(async () => {
        await i18next.changeLanguage('ru')
      })
      expect(marked()).toEqual([false, true, true])
      expect(messageOf(caption())).toContain(nb('1 000'))
      await act(async () => {
        await i18next.changeLanguage('en')
      })

      // and the next Save removes the field messages and sends again
      await press(saveButton())
      await waitFor(() => expect(second).toHaveBeenCalledTimes(1))
      expect(JSON.parse(String(second.mock.calls[0][0]?.body)).payload).toEqual(
        { mediaId: F2, caption: 'Edited again', alt: 'Old alt' },
      )
      await waitFor(() => expect(marked()).toEqual([false, false, false]))
    } else {
      await act(async () => {
        await i18next.changeLanguage('ru')
      })
      expect(marked()[0]).toBe(false)
      expect(messageOf(area())).toBe('')
    }
  },
)

test.each([
  { ui: 'en', errors: THREE },
  { ui: 'en', errors: THREE.slice(0, 1) },
  { ui: 'ru', errors: THREE },
])(
  '[web-item-image/R2-S4] payload.mediaId INVALID_FORMAT says to upload the image again, $ui with $errors.length error(s)',
  async ({ ui, errors }) => {
    // given a stored item whose caption was edited and a mocked 400
    await openStored(stored(), { [patchPath]: () => invalid(errors) }, ui)
    type(caption(), 'Edited caption')

    // when "Save" is pressed
    await press(saveButton())

    // then the upload area shows its message and focus, and the limits show at their controls
    await waitFor(() =>
      expect(messageOf(area())).toBe(copy().errors.mediaId.INVALID_FORMAT),
    )
    expect(document.activeElement).toBe(area())
    expect(within(pane()).queryByText(bannerText())).toBeNull()
    if (errors.length === 3) {
      expect(marked()).toEqual([true, true, true])
      expect(messageOf(caption())).toBe(
        copy().errors.caption.TOO_LONG.replace(
          '{{max}}',
          ui === 'ru' ? nb('1 000') : '1,000',
        ),
      )
      expect(messageOf(altText())).toBe(
        copy().errors.alt.TOO_LONG.replace('{{max}}', '300'),
      )
    } else {
      expect(marked()).toEqual([true, false, false])
    }

    // and "Replace image" is reachable in the marked group and opens the control,
    expect(within(area()).getByRole('button', { name: copy().replace })).toBe(
      replace(),
    )
    await press(replace())
    await waitFor(() => expect(document.activeElement).toBe(choose()))

    // and a file uploaded through it removes the message of the area
    pick()
    await succeed(F2)
    await waitFor(() => expect(marked()[0]).toBe(false))

    // and the typed values are kept and the note reads "Unsaved changes"
    expect(caption().value).toBe('Edited caption')
    expect(altText().value).toBe('Old alt')
    expect(footer()).toContain(bundle().items.editor.note.unsaved)
  },
)

test('[web-item-image/R2-S5] Other codes use the shared messages', async () => {
  // given the stored item and a mocked 400 with other codes
  await openStored(stored(), {
    [patchPath]: () =>
      invalid([
        { field: 'payload.caption', code: 'REQUIRED' },
        { field: 'payload.alt', code: 'INVALID_TYPE' },
        { field: 'payload.mediaId', code: 'TOO_SHORT' },
      ]),
  })
  type(caption(), 'Edited')

  // when "Save" is pressed, then each control shows its shared message and no banner shows
  await press(saveButton())
  await waitFor(() => expect(marked()).toEqual([true, true, true]))
  expect(messageOf(caption())).toBe('Fill this in.')
  expect(messageOf(altText())).toBe('This value is not valid. Check it.')
  expect(messageOf(area())).toBe('This value is too short.')
  expect(within(pane()).queryByText(bannerText())).toBeNull()
})

test.each([
  { field: 'payload', code: 'UNKNOWN_FIELD' },
  { field: 'payload.caption', code: 'NO_SUCH_CODE' },
])(
  '[web-item-image/R2-S5] An error no control shows goes to the footer banner, $field $code',
  async (error) => {
    await openStored(stored(), { [patchPath]: () => invalid([error]) })
    type(caption(), 'Edited')
    await press(saveButton())

    expect(await within(pane()).findByText(bannerText())).toBeTruthy()
    expect(marked()).toEqual([false, false, false])
    expect(messageOf(caption())).toBe('')
    expect(caption().value).toBe('Edited')
  },
)
