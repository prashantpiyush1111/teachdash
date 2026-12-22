import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App'
import { onCaughtError } from '../../caughtError'
import { setUiLanguage } from '../../i18n'
import en from '../../i18n/en.json'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'
import { wordBoxEntry } from './entry'

// The lesson preview page over the word-box entry (web-item-word-box R4-S4): the placements are local,
// nothing is sent and no attribute tells which gap a word belongs to. The page gets a registry that holds
// the entry (it is registered in group 5). The widths against the reading column are computed
// layout, which is in `e2e/itemReorder.spec.ts`.

const fetchMock = vi.fn()
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== wordBoxEntry.code),
  wordBoxEntry,
]

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  await setUiLanguage('en')
})

const P = 'teacher/courses/c1/lessons/l1/parts'
const item = (
  id: string,
  type: string,
  title: string | null,
  payload: unknown,
) => ({
  id,
  type,
  title,
  payload,
  position: 1,
  version: 1,
  createdAt: '',
  updatedAt: '',
})
const WORD_BOX = {
  segments: [
    { type: 'text', text: 'I have a ' },
    { type: 'gap', answer: 'cat' },
    { type: 'text', text: ', a ' },
    { type: 'gap', answer: 'dog' },
    { type: 'text', text: ' and a ' },
    { type: 'gap', answer: 'bird' },
    { type: 'text', text: '.' },
  ],
  extraWords: ['fish', 'fox'],
}
const WORDS = ['cat', 'dog', 'bird', 'fish', 'fox']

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
    languages: () => Response.json([{ code: 'en', content: false }]),
    'teacher/courses/c1': () =>
      Response.json({
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'ru',
        targetLanguage: 'en',
      }),
    'teacher/courses/c1/lessons': () =>
      Response.json([{ id: 'l1', title: 'Present Simple', position: 1 }]),
    [P]: () =>
      Response.json([
        {
          id: 'p1',
          title: 'Warm-up',
          position: 1,
          createdAt: '',
          updatedAt: '',
        },
      ]),
    [`${P}/p1/items`]: () =>
      Response.json([
        item('i1', 'theory', 'Hello', { text: 'Say **hello**.' }),
        item('i2', 'gap-fill-word-box', 'Words', WORD_BOX),
      ]),
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[String(url).replace('/api/', '').split('?')[0]]
    return Promise.resolve(
      handler
        ? handler()
        : new Response(
            JSON.stringify({ status: 401, code: 'UNAUTHENTICATED' }),
            {
              status: 401,
              headers: { 'Content-Type': 'application/problem+json' },
            },
          ),
    )
  })
}

async function open(wide: boolean) {
  backend()
  setWide(wide)
  render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={['/teacher/courses/c1/lessons/l1/preview']}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
    { onCaughtError },
  )
  await screen.findByText(en.items.wordBox.view.hint)
}

const box = () => screen.getByRole('list', { name: 'Word box' })
const boxTexts = () =>
  within(box())
    .getAllByRole('button')
    .map((b) => b.textContent)
const gapNames = () =>
  screen
    .getAllByRole('button')
    .map((b) => b.textContent ?? '')
    .filter((name) => /^Gap \d/.test(name))
const press = (name: string) =>
  fireEvent.click(within(box()).getByRole('button', { name }))
// jsdom's name computation trims the hidden prefix "Gap 1: " (a browser keeps the space), so the
// matcher puts it back.
const pressGap = (name: string) =>
  fireEvent.click(
    screen.getByRole('button', {
      name: (accessible) => accessible.replace(/:(?=\S)/, ': ') === name,
    }),
  )
// The item's own box: the nearest ancestor of the View that holds the item's title.
const itemBox = () => {
  let node: HTMLElement | null = box()
  while (node && !node.querySelector('h3')) node = node.parentElement
  return node!
}

test.each([{ wide: true }, { wide: false }])(
  '[web-item-word-box/R4-S4] The lesson preview page shows the text and the box and sends nothing, wide $wide',
  async ({ wide }) => {
    // given a lesson with a word-box item of three gaps and two extra words and a theory item,
    // and the preview page
    await open(wide)
    const requests = fetchMock.mock.calls.length

    // then the item shows its title, the instruction line, the box, the text with its gaps and
    // "Start again", the box in the order `project` gives it; the page mounts the View for the
    // type, where it showed "This item cannot be shown yet."
    expect(itemBox().querySelector('h3')!.textContent).toBe('Words')
    expect(screen.getByText(en.items.wordBox.view.hint)).toBeTruthy()
    expect([...boxTexts()].sort()).toEqual([...WORDS].sort())
    expect(boxTexts()).not.toEqual(WORDS)
    expect(gapNames()).toEqual(['Gap 1, empty', 'Gap 2, empty', 'Gap 3, empty'])
    expect(screen.getByRole('button', { name: 'Start again' })).toBeTruthy()
    expect(screen.queryByText('This item cannot be shown yet.')).toBeNull()

    // when a word is picked and placed, the gap emptied, two gaps filled and "Start again"
    // pressed
    const first = boxTexts()[0]
    press(first)
    pressGap('Gap 1, empty')
    expect(gapNames()).toEqual([
      `Gap 1: ${first}`,
      'Gap 2, empty',
      'Gap 3, empty',
    ])
    pressGap(`Gap 1: ${first}`)
    expect(gapNames()[0]).toBe('Gap 1, empty')
    const [a, b] = boxTexts()
    press(a)
    pressGap('Gap 2, empty')
    press(b)
    pressGap('Gap 3, empty')
    expect(gapNames()).toEqual(['Gap 1, empty', `Gap 2: ${a}`, `Gap 3: ${b}`])
    fireEvent.click(screen.getByRole('button', { name: 'Start again' }))
    expect(gapNames()).toEqual(['Gap 1, empty', 'Gap 2, empty', 'Gap 3, empty'])

    // then no request is sent for the presses
    expect(fetchMock.mock.calls).toHaveLength(requests)

    // and nothing but the hidden status is live, the item has no form and no button besides the
    // box words, the gaps and "Start again", and no data-* attribute tells the gap of a word
    const item = itemBox()
    expect(item.querySelectorAll('[aria-live], [role="status"]')).toHaveLength(
      1,
    )
    expect(item.querySelector('form')).toBeNull()
    for (const button of Array.from(item.querySelectorAll('button'))) {
      const name = button.textContent ?? ''
      expect(
        [...WORDS, 'Start again'].includes(name) || /^Gap \d/.test(name),
      ).toBe(true)
    }
    for (const element of Array.from(item.querySelectorAll('*'))) {
      expect(
        element.getAttributeNames().filter((name) => name.startsWith('data-')),
      ).toEqual([])
    }
  },
)
