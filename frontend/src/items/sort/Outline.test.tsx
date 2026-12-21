import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { App } from '../../App'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'
import { sortEntry } from './entry'

// The outline rows of the lesson page over a registry that holds the sort entry (it is
// registered in group 5), with the `GET` stubbed to the states the backend refuses to store
// (web-item-sort R1-S4, the stubbed run): columns whose titles are all blank, a corrupt payload and two
// titles that look like markup. The wrapped rows and the picker against the real backend are in
// `e2e/itemReorder.spec.ts`.

const fetchMock = vi.fn()
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== sortEntry.code),
  sortEntry,
]
const P = 'teacher/courses/c1/lessons/l1/parts'

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  setWide(true)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

const item = (id: string, payload: unknown) => ({
  id,
  type: 'sort',
  title: null,
  payload,
  position: 1,
  version: 1,
  createdAt: '',
  updatedAt: '',
})
const MARKUP = ['<b>x</b>', '**a**']

function backend() {
  const all: Record<string, () => Response> = {
    me: () =>
      Response.json({
        id: '1',
        name: 'Tess Teacher',
        email: 't@example.com',
        role: 'TEACHER',
        timeZone: 'UTC',
        nativeLanguage: 'en',
      }),
    'teacher/courses/c1': () =>
      Response.json({
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'en',
        targetLanguage: null,
      }),
    'teacher/courses/c1/lessons': () =>
      Response.json([{ id: 'l1', title: 'Greetings', position: 1 }]),
    [P]: () =>
      Response.json([
        {
          id: 'p1',
          title: 'Vocabulary',
          position: 1,
          createdAt: '',
          updatedAt: '',
        },
      ]),
    [`${P}/p1/items`]: () =>
      Response.json([
        item('empty', {
          columns: [
            { title: '', words: [] },
            { title: '   ', words: [] },
          ],
        }),
        item('corrupt', { columns: 5 }),
        item('markup', {
          columns: MARKUP.map((title) => ({ title, words: [] })),
        }),
      ]),
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[String(url).replace('/api/', '').split('?')[0]]
    return Promise.resolve(
      handler
        ? handler()
        : new Response(JSON.stringify({ status: 404, code: 'NOT_FOUND' }), {
            status: 404,
            headers: { 'Content-Type': 'application/problem+json' },
          }),
    )
  })
}

test('[web-item-sort/R1-S4] An item with blank titles or a corrupt one shows the short name alone, and markup-like titles are shown literally in the outline row', async () => {
  backend()
  render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={['/teacher/courses/c1/lessons/l1']}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
  const list = await screen.findByRole('list', {
    name: 'Items in “Vocabulary”',
  })
  await within(list).findAllByRole('button')

  // the short name alone for the item with blank titles and for the corrupt one
  expect(within(list).getAllByRole('button', { name: 'Sort' })).toHaveLength(2)

  // the two titles as the characters typed, joined by " / ", no element made from them
  const row = within(list).getByRole('button', {
    name: `Sort, ${MARKUP.join(' / ')}`,
  })
  expect(row.textContent).toContain(MARKUP.join(' / '))
  expect(row.querySelector('b, strong, a, .katex, em, code')).toBeNull()
  expect(list.querySelector('b, strong, a, .katex')).toBeNull()
})
