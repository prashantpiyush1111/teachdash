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
import rowStyles from '../../ui/ItemRows.module.css'
import { TImageIcon } from '../../ui/icons'

// The preview box and the outline rows of the image item on the lesson page (web-item-image
// R4-S3, R4-S4). The box shows the View over `project(payload)`; a payload with no usable
// image is the one muted line.

beforeEach(async () => {
  await i18next.changeLanguage('en')
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
})

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  await i18next.changeLanguage('en')
})

const F1 = '2f6c1c1e-6b0e-4a3b-9d8e-0a1b2c3d4e5f'
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  })
const itemsPath = 'teacher/courses/c1/lessons/l1/parts/p1/items'
const itemOf = (id: string, payload: unknown, position = 1) => ({
  id,
  type: 'image',
  title: null,
  payload,
  position,
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})

function openPage(items: unknown[], query = '', course = 'en') {
  const routes: Record<string, unknown> = {
    me: {
      id: '1',
      name: 'Anna Smith',
      email: 'anna@example.com',
      role: 'TEACHER',
      timeZone: 'UTC',
    },
    'teacher/courses/c1': {
      id: 'c1',
      title: 'English B1',
      instructionLanguage: course,
      targetLanguage: null,
    },
    'teacher/courses/c1/lessons': [
      { id: 'l1', title: 'Greetings', position: 1 },
    ],
    'teacher/courses/c1/lessons/l1/parts': [
      { id: 'p1', title: 'Vocabulary', position: 1 },
    ],
    [itemsPath]: items,
  }
  vi.stubGlobal('fetch', (url: string) => {
    const path = String(url).replace('/api/', '')
    return Promise.resolve(
      path in routes ? json(routes[path]) : new Response('{}', { status: 404 }),
    )
  })
  render(
    <MemoryRouter initialEntries={[`/teacher/courses/c1/lessons/l1${query}`]}>
      <App />
    </MemoryRouter>,
  )
}

const pane = () => screen.getByRole('region', { name: 'Item' })
const preview = () =>
  within(pane()).getByRole('heading', { name: en.items.editor.preview.heading })
    .parentElement!.parentElement!

test.each([
  { name: '{}', payload: {} },
  {
    name: 'a malformed id',
    payload: { mediaId: 'not-an-id', caption: 'A bus' },
  },
  {
    name: 'an upper-case id',
    payload: { mediaId: F1.toUpperCase(), alt: 'A bus' },
  },
])(
  '[web-item-image/R4-S3] A payload with no usable image shows one muted line in the box, $name',
  async ({ payload }) => {
    for (const ui of ['en', 'ru'] as const) {
      // given a saved item with no usable image
      await i18next.changeLanguage(ui)
      openPage([itemOf('i1', payload)], '?item=i1')
      const heading = await screen.findByRole('heading', {
        name: (ui === 'en' ? en : ru).items.editor.preview.heading,
      })

      // then the box has the muted line in the UI language and no frame, figure or link
      const box = within(heading.parentElement!.parentElement!)
      const line = box.getByText(
        (ui === 'en' ? en : ru).items.image.previewEmpty,
      )
      expect(line.tagName).toBe('P')
      expect(line.getAttribute('lang')).toBe(ui)
      expect(
        line.parentElement!.querySelector('figure, img, a, svg'),
      ).toBeNull()
      cleanup()
    }
  },
)

test('[web-item-image/R4-S3] The box of an item with an image shows the figure, the caption and the link', async () => {
  // given a saved item with an image
  openPage([itemOf('i1', { mediaId: F1, caption: 'A bus' })], '?item=i1')
  await screen.findByRole('region', { name: 'Item' })
  await waitFor(() => expect(preview().querySelector('figure')).not.toBeNull())

  // then the box has the figure with the image of the file, the caption and the link
  const view = within(preview())
  expect(preview().querySelector('img')?.getAttribute('src')).toBe(
    `/api/media/${F1}`,
  )
  expect(view.getByText('A bus').tagName).toBe('SPAN')
  expect(
    view.getByRole('link', { name: /Open full size/ }).getAttribute('href'),
  ).toBe(`/api/media/${F1}`)
  expect(view.queryByText(en.items.image.previewEmpty)).toBeNull()
})

const LONG = `${'long caption '.repeat(25)}end`

test.each([
  { ui: 'en', type: 'Image' },
  { ui: 'ru', type: 'Картинка' },
])(
  '[web-item-image/R4-S4] The outline row shows the caption, else the alt text, else the type name alone, UI $ui',
  async ({ ui, type }) => {
    // given stored items with a two-line caption, an alt text with a leading blank line, a
    // blank caption and alt text, no text, and a long caption
    await i18next.changeLanguage(ui)
    openPage([
      itemOf('i1', { mediaId: F1, caption: 'A red bus\nSecond line' }, 1),
      itemOf('i2', { mediaId: F1, alt: '\nA black cab' }, 2),
      itemOf('i3', { mediaId: F1, caption: '  ', alt: '\n' }, 3),
      itemOf('i4', { mediaId: F1 }, 4),
      itemOf('i5', { mediaId: F1, caption: LONG }, 5),
    ])

    // then each row's name is the type, a comma and the text, or the type alone
    const names = [
      `${type}, A red bus`,
      `${type}, A black cab`,
      type,
      type,
      `${type}, ${LONG}`,
    ]
    await screen.findByRole('button', { name: names[0] })
    const rows = [0, 1, 2, 3, 4].map((at) =>
      document.querySelector<HTMLElement>(`[data-item-id="i${at + 1}"]`)!,
    )
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(names)

    // and each row has the icon, and its text is the normal text colour, not the draft style
    const icon = render(<TImageIcon />).container.innerHTML
    for (const row of rows) {
      expect(row.querySelector('svg')!.outerHTML).toBe(icon)
      expect(within(row).getByText(type)).toBeTruthy()
    }
    expect(rowStyles.draftText).toBeTruthy()
    for (const [at, text] of [
      [0, 'A red bus'],
      [1, 'A black cab'],
      [4, LONG],
    ] as const) {
      const shown = within(rows[at]).getByText(text)
      expect(shown.closest(`.${rowStyles.draftText}`)).toBeNull()
    }
    // the rows with no text show no text element besides the type name
    expect(rows[2].textContent).toBe(type)
    expect(rows[3].textContent).toBe(type)
  },
)

test('[web-item-image/R4-S4] The draft row reads the type and "Not saved yet"', async () => {
  openPage([])
  fireEvent.click(await screen.findByRole('button', { name: en.items.add }))
  fireEvent.click(
    within(screen.getByRole('list', { name: en.items.picker.label })).getByRole(
      'button',
      { name: /^Image/ },
    ),
  )
  const row = await screen.findByRole('button', {
    name: `Image, ${en.items.draft.notSaved}`,
  })
  expect(within(row).getByText('Image')).toBeTruthy()
  expect(row.textContent).toBe(`Image${en.items.draft.notSaved}`)
})
