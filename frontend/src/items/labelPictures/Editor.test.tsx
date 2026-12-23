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

// The picture labels Editor on the lesson page with the backend answered by `fetch` stubs and
// the uploads by a fake XHR (web-item-label-pictures R1). The images are not resized in jsdom.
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
const patch = `PATCH ${itemsPath}/l`
type Picture = { mediaId?: string; label: string; alt?: string }

const picture = (name: string): Picture => ({
  mediaId: `m-${name}`,
  label: name,
  alt: `alt ${name}`,
})
const A = picture('A')
const B = picture('B')
const C = picture('C')

function itemOf(payload: unknown, version = 1) {
  return {
    id: 'l',
    type: 'label-pictures',
    title: null,
    payload,
    position: 1,
    version,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}
const stored = (pictures: Picture[], extra: Record<string, unknown> = {}) =>
  itemOf({ mode: 'type', pictures, ...extra })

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
const patchBody = () =>
  JSON.parse(
    String(
      (fetchMock.mock.calls as [string, RequestInit | undefined][]).find(
        ([, init]) => init?.method === 'PATCH',
      )![1]!.body,
    ),
  ).payload

function open(query: string) {
  return render(
    <MemoryRouter initialEntries={[`/teacher/courses/c1/lessons/l1${query}`]}>
      <App />
    </MemoryRouter>,
  )
}

const bundle = () => (i18next.language === 'ru' ? ru : en)
const copy = () => bundle().items.labelPictures
const pane = () => screen.getByRole('region', { name: /^(Item|Элемент)$/ })
const group = () => within(pane()).getByRole('group', { name: copy().label })
const rows = () =>
  Array.from(group().querySelectorAll('ol > li')) as HTMLElement[]
const rowName = (number: number) =>
  i18next.t('items.labelPictures.rowName', { number })
const row = (number: number) => rows()[number - 1]
const labelInput = (number: number) =>
  within(row(number)).getByRole('textbox', {
    name: copy().pictureLabel,
  }) as HTMLInputElement
const altInput = (number: number) =>
  within(row(number)).getByRole('textbox', {
    name: copy().alt,
  }) as HTMLInputElement
const values = () =>
  rows().map((_, at) => [labelInput(at + 1).value, altInput(at + 1).value])
const images = () =>
  rows().map((item) => item.querySelector('img')?.getAttribute('src') ?? null)
const inRow = (number: number, name: string) =>
  within(row(number)).getByRole('button', { name }) as HTMLButtonElement
const queryInRow = (number: number, name: string) =>
  within(row(number)).queryByRole('button', { name })
const choose = (number: number) => inRow(number, bundle().media.upload.choose)
const button = (name: string) =>
  within(pane()).getByRole('button', { name }) as HTMLButtonElement
const saveButton = () => button(bundle().items.editor.save)
const footer = () => saveButton().closest('footer')!.textContent
const statuses = () =>
  screen.getAllByRole('status').map((element) => element.textContent)
const uploadedText = (number: number) =>
  i18next.t('items.labelPictures.uploaded', { number })
const uploadStatus = () =>
  statuses().find((text) => text?.startsWith(uploadedText(2)))

// Picks a file in the upload control of a row.
function pick(number: number) {
  const input = row(number).querySelector<HTMLInputElement>('input[type=file]')!
  fireEvent.change(input, {
    target: { files: [new File(['abc'], 'a.png', { type: 'image/png' })] },
  })
}
// Ends the last started upload with the id.
async function succeed(id: string) {
  await waitFor(() => expect(FakeXhr.instances.length).toBeGreaterThan(0))
  await act(async () => FakeXhr.instances.at(-1)!.answer(id))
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
  ).findByRole('group', { name: copy().label })
}

async function openDraft(uiLanguage = 'en') {
  await i18next.changeLanguage(uiLanguage)
  backend([])
  open('')
  fireEvent.click(
    (await screen.findAllByRole('button', { name: bundle().items.add }))[0],
  )
  const before = calls().length
  fireEvent.click(
    within(
      screen.getByRole('list', { name: bundle().items.picker.label }),
    ).getByRole('button', {
      name: new RegExp(bundle().items.types.labelPictures.full),
    }),
  )
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('group', { name: copy().label })
  return before
}

const otherItem = () =>
  screen.findByRole('button', {
    name: new RegExp(`^${bundle().items.types.theory.short}, Read me`),
  })

const follows = (before: Node, after: Node) =>
  Boolean(
    before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING,
  )

test.each(['en', 'ru'])(
  '[web-item-label-pictures/R1-S2] A pick opens a draft with two empty rows, UI language %s',
  async (ui) => {
    const before = await openDraft(ui)
    await waitFor(() =>
      expect(calls().slice(before)).toContain('GET teacher/media/limits'),
    )
    expect(
      calls()
        .slice(before)
        .filter((call) => call !== 'GET teacher/media/limits'),
    ).toEqual([])

    const title = within(pane()).getByRole('textbox', {
      name: bundle().items.editor.titleLabel,
    })
    const modes = within(pane()).getByRole('group', {
      name: copy().mode.legend,
    })
    expect(
      (
        within(modes).getByRole('radio', {
          name: copy().mode.type,
        }) as HTMLInputElement
      ).checked,
    ).toBe(true)
    expect(follows(title, modes)).toBe(true)
    expect(follows(modes, group())).toBe(true)
    const hint = document.getElementById(
      group().getAttribute('aria-describedby')!,
    )!
    expect(hint.textContent).toBe(copy().hint)
    expect(rows()).toHaveLength(2)
    expect(rows().map((item) => item.querySelector('h3')!.textContent)).toEqual(
      [rowName(1), rowName(2)],
    )
    const counter = i18next.t('items.labelPictures.counter', {
      count: 2,
      max: 12,
    })
    expect(group().textContent).toContain(counter)
    expect(button(copy().add).disabled).toBe(false)

    for (const number of [1, 2]) {
      const heading = rowName(number)
      const up = inRow(number, `${bundle().items.move.up}: ${heading}`)
      const down = inRow(number, `${bundle().items.move.down}: ${heading}`)
      const remove = inRow(
        number,
        i18next.t('items.labelPictures.removeFor', { number }),
      )
      expect(remove.disabled).toBe(true)
      expect(remove.textContent).toBe(copy().remove)
      expect(up.disabled).toBe(number === 1)
      expect(down.disabled).toBe(number === 2)
      expect(row(number).querySelector('img')).toBeNull()
      const icon = row(number).querySelector('svg')!
      expect(labelInput(number).value).toBe('')
      expect(altInput(number).value).toBe('')
      expect(labelInput(number).lang).toBe('en')
      expect(altInput(number).lang).toBe('en')
      expect(
        document.getElementById(
          altInput(number).getAttribute('aria-describedby')!,
        )!.textContent,
      ).toBe(copy().altHint)
      const upload = within(row(number)).getByRole('group', {
        name: copy().file,
      })
      const order = [up, down, remove, icon, labelInput(number)]
      order.push(altInput(number), upload as HTMLInputElement)
      order.slice(1).forEach((element, at) => {
        expect(follows(order[at], element)).toBe(true)
      })
    }
    expect(within(pane()).getByText(bundle().items.draft.preview)).toBeTruthy()

    fireEvent.click(await otherItem())
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() =>
      expect(
        within(pane()).queryByRole('group', { name: copy().label }),
      ).toBeNull(),
    )
    expect(writes()).toEqual([])
  },
)

test.each([
  { ui: 'en', start: 'control' },
  { ui: 'ru', start: 'body' },
])(
  '[web-item-label-pictures/R1-S3] A successful upload shows the thumbnail and moves the focus to "Replace picture" ($ui, focus on $start)',
  async ({ ui, start }) => {
    await openDraft(ui)
    if (start === 'control') choose(1).focus()
    pick(1)
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1))
    if (start === 'body') (document.activeElement as HTMLElement).blur()
    await succeed('F1')
    expect(
      within(row(1)).queryByRole('group', { name: copy().file }),
    ).toBeNull()
    expect(images()).toEqual(['/api/media/F1', null])
    const replace = inRow(1, copy().replace)
    await waitFor(() => expect(document.activeElement).toBe(replace))
    expect(statuses()).toContain(uploadedText(1))
    // unsaved: leaving the draft now asks
    fireEvent.click(await otherItem())
    expect(
      await screen.findByRole('dialog', {
        name: bundle().items.discard.title,
      }),
    ).toBeTruthy()
  },
)

test('[web-item-label-pictures/R1-S4] Focus elsewhere stays where it is after an upload', async () => {
  await openDraft()
  choose(1).focus()
  pick(1)
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(1))
  const input = labelInput(2)
  input.focus()
  fireEvent.change(input, { target: { value: 'dog' } })
  input.setSelectionRange(1, 1)
  await succeed('F1')
  expect(images()[0]).toBe('/api/media/F1')
  expect(document.activeElement).toBe(input)
  expect(input.selectionStart).toBe(1)
  expect(statuses()).toContain(uploadedText(1))
})

test('[web-item-label-pictures/R1-S6] A stored item opens with its pictures and no upload control', async () => {
  await openStored(stored([A, B, C]))
  expect(images()).toEqual([
    '/api/media/m-A',
    '/api/media/m-B',
    '/api/media/m-C',
  ])
  expect(values()).toEqual([
    ['A', 'alt A'],
    ['B', 'alt B'],
    ['C', 'alt C'],
  ])
  for (const number of [1, 2, 3]) {
    expect(inRow(number, copy().replace)).toBeTruthy()
  }
  expect(pane().querySelector('input[type=file]')).toBeNull()
  expect(calls()).not.toContain('GET teacher/media/limits')
  expect(footer()).toContain(bundle().items.editor.note.saved)
  cleanup()

  const variants = [
    { mode: 'type', extraLabels: [] },
    { mode: 'drag', extraLabels: ['x'] },
    { mode: 'type' },
  ]
  for (const variant of variants) {
    await openStored(stored([A, B], variant))
    const input = labelInput(1)
    expect(rows()).toHaveLength(2)
    expect(footer()).toContain(bundle().items.editor.note.saved)
    input.focus()
    fireEvent.change(input, { target: { value: 'Ax' } })
    input.setSelectionRange(1, 1)
    expect(labelInput(1)).toBe(input)
    expect(document.activeElement).toBe(input)
    expect(input.selectionStart).toBe(1)
    expect(footer()).toContain(bundle().items.editor.note.unsaved)
    cleanup()
  }
})

test.each(['en', 'ru'])(
  '[web-item-label-pictures/R1-S7] "Replace picture" opens the control and "Keep the current picture" closes it, UI language %s',
  async (ui) => {
    await openStored(stored([A, B, C]), {}, ui)
    const replace = inRow(2, copy().replace)
    replace.focus()
    fireEvent.click(replace)
    expect(queryInRow(2, copy().replace)).toBeNull()
    expect(inRow(2, copy().keep)).toBeTruthy()
    expect(images()[1]).toBe('/api/media/m-B')
    await waitFor(() => expect(document.activeElement).toBe(choose(2)))
    fireEvent.click(inRow(2, copy().keep))
    expect(
      within(row(2)).queryByRole('group', { name: copy().file }),
    ).toBeNull()
    await waitFor(() =>
      expect(document.activeElement).toBe(inRow(2, copy().replace)),
    )
    expect(footer()).toContain(bundle().items.editor.note.saved)
    expect(writes()).toEqual([])
  },
)

test('[web-item-label-pictures/R1-S8] A successful replacement changes only the picture', async () => {
  await openStored(stored([A, B, C]), { [patch]: savesAs })
  fireEvent.click(inRow(2, copy().replace))
  pick(2)
  await succeed('F9')
  expect(queryInRow(2, copy().keep)).toBeNull()
  expect(images()[1]).toBe('/api/media/F9')
  const first = uploadStatus()
  expect(first).toBe(uploadedText(2))
  expect(values()[1]).toEqual(['B', 'alt B'])
  fireEvent.click(saveButton())
  await waitFor(() =>
    expect(footer()).toContain(bundle().items.editor.note.saved),
  )
  expect(patchBody().pictures).toEqual([A, { ...B, mediaId: 'F9' }, C])

  fireEvent.click(inRow(2, copy().replace))
  pick(2)
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(2))
  await succeed('F10')
  expect(images()[1]).toBe('/api/media/F10')
  expect(uploadStatus()).toBeDefined()
  expect(uploadStatus()).not.toBe(first)
})

test('[web-item-label-pictures/R1-S9] "Add picture" adds a row up to 12', async () => {
  const eleven = Array.from({ length: 11 }, (_, at) => picture(`p${at}`))
  await openStored(stored(eleven))
  const add = button(copy().add)
  add.focus()
  fireEvent.click(add)
  expect(rows()).toHaveLength(12)
  expect(row(12).querySelector('h3')!.textContent).toBe(rowName(12))
  expect(labelInput(12).value).toBe('')
  expect(altInput(12).value).toBe('')
  expect(row(12).querySelector('img')).toBeNull()
  expect(document.activeElement).toBe(choose(12))
  expect(within(group()).getByText('Pictures: 12 of 12')).toBeTruthy()
  expect(button(copy().add).disabled).toBe(true)
})

test('[web-item-label-pictures/R1-S10] "Up" and "Down" move a whole row', async () => {
  await openStored(stored([A, B, C]), { [patch]: savesAs })
  const press = (direction: 'up' | 'down', number: number) => {
    const target = inRow(
      number,
      `${bundle().items.move[direction]}: ${rowName(number)}`,
    )
    target.focus()
    fireEvent.click(target)
  }
  const focused = async (direction: 'up' | 'down', number: number) =>
    waitFor(() =>
      expect(document.activeElement).toBe(
        inRow(number, `${bundle().items.move[direction]}: ${rowName(number)}`),
      ),
    )
  press('down', 1)
  await focused('down', 2)
  expect(values().map(([label]) => label)).toEqual(['B', 'A', 'C'])
  expect(values()[1]).toEqual(['A', 'alt A'])
  expect(images()).toEqual([
    '/api/media/m-B',
    '/api/media/m-A',
    '/api/media/m-C',
  ])
  fireEvent.click(saveButton())
  await waitFor(() => expect(writes()).toEqual([patch]))
  expect(patchBody().pictures).toEqual([B, A, C])

  press('up', 2)
  await focused('down', 1)
  press('down', 2)
  await focused('up', 3)
})

test.each(['en', 'ru'])(
  '[web-item-label-pictures/R1-S11] "Remove picture" asks first, UI language %s',
  async (ui) => {
    await openStored(stored([A, B, C]), {}, ui)
    const removeFor = (number: number) =>
      i18next.t('items.labelPictures.removeFor', { number })
    const dialogName = i18next.t('items.labelPictures.removeDialog.title', {
      number: 2,
    })
    const opener = inRow(2, removeFor(2))
    opener.focus()
    fireEvent.click(opener)
    const dialog = screen.getByRole('dialog', { name: dialogName })
    expect(dialog.textContent).toContain(
      i18next.t('items.labelPictures.removeDialog.body', { number: 2 }),
    )
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: copy().removeDialog.cancel,
      }),
    )
    expect(rows()).toHaveLength(3)
    expect(document.activeElement).toBe(opener)

    fireEvent.click(opener)
    fireEvent.click(
      within(screen.getByRole('dialog', { name: dialogName })).getByRole(
        'button',
        { name: copy().removeDialog.confirm },
      ),
    )
    expect(values().map(([label]) => label)).toEqual(['A', 'C'])
    expect(rows().map((item) => item.querySelector('h3')!.textContent)).toEqual(
      [rowName(1), rowName(2)],
    )
    await waitFor(() => expect(document.activeElement).toBe(labelInput(2)))
    expect(group().textContent).toContain(
      i18next.t('items.labelPictures.counter', { count: 2, max: 12 }),
    )
    expect(inRow(1, removeFor(1)).disabled).toBe(true)
    expect(inRow(2, removeFor(2)).disabled).toBe(true)
  },
)

test('[web-item-label-pictures/R1-S11] Removing the last row focuses the label of the row before', async () => {
  await openStored(stored([A, B, C]))
  fireEvent.click(inRow(3, 'Remove picture 3'))
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: copy().removeDialog.confirm,
    }),
  )
  await waitFor(() => expect(document.activeElement).toBe(labelInput(2)))
  expect(labelInput(2).value).toBe('B')
})

test.each(['en', 'ru'])(
  '[web-item-label-pictures/R1-S13] A thumbnail that cannot be loaded keeps its frame, UI language %s',
  async (ui) => {
    await openStored(stored([A, { mediaId: 'm-B', label: 'B' }, C]), {}, ui)
    const first = row(1).querySelector('img')!
    const second = row(2).querySelector('img')!
    expect(first.getAttribute('alt')).toBe('alt A')
    expect(second.getAttribute('alt')).toBe(
      i18next.t('items.labelPictures.view.pictureName', { number: 2 }),
    )
    const frame = second.parentElement!
    const frameClass = frame.className
    fireEvent.error(second)
    expect(row(2).querySelector('img')).toBeNull()
    expect(frame.className).toBe(frameClass)
    expect(frame.querySelector('svg')).not.toBeNull()
    expect(frame.textContent).toBe(copy().view.loadFailed)
    expect(frame.querySelector('button')).toBeNull()
    fireEvent.click(inRow(2, copy().replace))
    expect(
      within(row(2)).getByRole('group', { name: copy().file }),
    ).toBeTruthy()
  },
)

test('[web-item-label-pictures/R1-S15] "Discard changes" sets the rows back', async () => {
  await openStored(stored([A, B, C]))
  fireEvent.change(labelInput(1), { target: { value: 'changed' } })
  fireEvent.click(inRow(3, 'Remove picture 3'))
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: copy().removeDialog.confirm,
    }),
  )
  fireEvent.click(inRow(2, copy().replace))
  pick(2)
  await succeed('F9')
  fireEvent.click(inRow(1, copy().replace))
  fireEvent.click(button(bundle().items.editor.discard))
  fireEvent.click(
    await screen.findByRole('button', {
      name: bundle().items.discard.confirm,
    }),
  )
  await waitFor(() =>
    expect(values()).toEqual([
      ['A', 'alt A'],
      ['B', 'alt B'],
      ['C', 'alt C'],
    ]),
  )
  expect(images()).toEqual([
    '/api/media/m-A',
    '/api/media/m-B',
    '/api/media/m-C',
  ])
  expect(pane().querySelector('input[type=file]')).toBeNull()
  expect(pane().querySelector('[aria-invalid]')).toBeNull()
  expect(footer()).toContain(bundle().items.editor.note.saved)
})

test('[web-item-label-pictures/R1-S15] "Load saved version" shows the server pictures', async () => {
  const theirs = [picture('X'), picture('Y')]
  let saved = false
  await openStored(stored([A, B]), {
    [patch]: () => problem(409, 'VERSION_CONFLICT'),
    [`GET ${itemsPath}`]: () => {
      const answer = saved
        ? itemOf({ mode: 'type', pictures: theirs }, 4)
        : stored([A, B])
      saved = true
      return json([answer])
    },
  })
  fireEvent.change(labelInput(1), { target: { value: 'changed' } })
  fireEvent.click(inRow(2, copy().replace))
  fireEvent.click(saveButton())
  fireEvent.click(
    await screen.findByRole('button', {
      name: bundle().items.editor.conflict.load,
    }),
  )
  fireEvent.click(
    await screen.findByRole('button', {
      name: bundle().items.discard.confirm,
    }),
  )
  await waitFor(() =>
    expect(values()).toEqual([
      ['X', 'alt X'],
      ['Y', 'alt Y'],
    ]),
  )
  expect(images()).toEqual(['/api/media/m-X', '/api/media/m-Y'])
  expect(pane().querySelector('input[type=file]')).toBeNull()
  expect(pane().querySelector('[aria-invalid]')).toBeNull()
  expect(footer()).toContain(bundle().items.editor.note.saved)
})
