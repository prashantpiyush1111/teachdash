import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { App } from '../../App'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'
import { wordBoxEntry } from './entry'

// The outline rows of the lesson page over a registry that holds the word-box entry (it is
// registered in group 5), with the `GET` stubbed (web-item-word-box R1-S4, the stubbed run): a
// long text in each language, a corrupt payload and a text that looks like markup. The wrapped
// rows at 80rem and at 360 CSS px and the picker's group are against the real backend in
// `e2e/itemWordBox.spec.ts`.

const fetchMock = vi.fn()
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== wordBoxEntry.code),
  wordBoxEntry,
]
const P = 'teacher/courses/c1/lessons/l1/parts'

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  setWide(true)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  await i18next.changeLanguage('en')
})

const item = (id: string, payload: unknown) => ({
  id,
  type: 'gap-fill-word-box',
  title: null,
  payload,
  position: 1,
  version: 1,
  createdAt: '',
  updatedAt: '',
})
const text = (value: string) => ({ type: 'text', text: value })
const gap = (answer: string) => ({ type: 'gap', answer })
const LONG_EN = ' to school every single day of the week, even on holidays.'
const LONG_RU = ' каждый день недели, даже в праздники.'

function backend(items: unknown[]) {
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
    [`${P}/p1/items`]: () => Response.json(items),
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

async function rows(items: unknown[]) {
  backend(items)
  render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={['/teacher/courses/c1/lessons/l1']}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
  const list = await screen.findByRole('list', {
    name: /^(Items in “Vocabulary”|Элементы части «Vocabulary»)$/,
  })
  await within(list).findAllByRole('button')
  return list
}

test('[web-item-word-box/R1-S4] A corrupt item shows the short name alone, and a text that looks like markup is shown literally in the outline row', async () => {
  const list = await rows([
    item('corrupt', { segments: 5 }),
    item('markup', {
      segments: [text('<b>x</b> '), gap('a')],
      extraWords: [],
    }),
    item('long', {
      segments: [text('I have a '), gap('bag'), text(LONG_EN)],
      extraWords: [],
    }),
  ])

  // the short name alone for the corrupt item
  expect(within(list).getAllByRole('button', { name: 'Words' })).toHaveLength(1)

  // the typed characters as they are, no element made from them
  const row = within(list).getByRole('button', { name: 'Words, <b>x</b> ___' })
  expect(row.textContent).toContain('<b>x</b> ___')
  expect(row.querySelector('b, strong, a, .katex, em, code')).toBeNull()
  expect(list.querySelector('b, strong, a, .katex')).toBeNull()

  // the long text is the whole accessible name and is never clamped
  const long = within(list).getByRole('button', {
    name: `Words, I have a ___${LONG_EN}`,
  })
  expect(long.textContent).toContain(`I have a ___${LONG_EN}`)
})

test('[web-item-word-box/R1-S4] The row of a Russian text reads «Слова, …»', async () => {
  await i18next.changeLanguage('ru')
  const list = await rows([
    item('ru', {
      segments: [text('Я иду в '), gap('школу'), text(LONG_RU)],
      extraWords: [],
    }),
  ])
  expect(
    within(list).getByRole('button', {
      name: `Слова, Я иду в ___${LONG_RU}`,
    }),
  ).toBeTruthy()
})
