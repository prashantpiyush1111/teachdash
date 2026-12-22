import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App'
import { onCaughtError } from '../../caughtError'
import { setUiLanguage } from '../../i18n'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'
import { waitForFocus } from '../../test-focus'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'

// The student's lesson page sending a word-box answer (web-item-word-box R5-S4 to R5-S7), over
// the application registry and a stubbed backend. The frame makes a form only of an entry with
// an `AnswerResult`, so one that draws nothing stands in where the entry has none.

const types = ITEM_TYPES.map((entry) =>
  entry.code === 'gap-fill-word-box'
    ? { ...entry, AnswerResult: entry.AnswerResult ?? (() => null) }
    : entry,
)

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  await setUiLanguage('en')
})

const LESSON = 'student/courses/11/lessons/5'
const PUT = `${LESSON}/items/i2/answer`

const content = {
  segments: [
    { type: 'text', text: 'I ' },
    { type: 'gap' },
    { type: 'text', text: ' to school and ' },
    { type: 'gap' },
    { type: 'text', text: ' home, ' },
    { type: 'gap' },
    { type: 'text', text: '.' },
  ],
  wordBox: ['go', 'go', 'ran', 'swim'],
}

function pending() {
  let finish!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    finish = resolve
  })
  return { promise, finish }
}

function problem(status: number, code: string, errors?: unknown) {
  return new Response(JSON.stringify({ status, code, errors }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

type Handler = () => Response | Promise<Response>

function backend(extra: Record<string, Handler> = {}) {
  const all: Record<string, Handler> = {
    me: () =>
      Response.json({
        id: '1',
        name: 'Sam Student',
        email: 's@example.com',
        role: 'STUDENT',
        timeZone: 'UTC',
        nativeLanguage: 'en',
      }),
    languages: () => Response.json([{ code: 'en', content: false }]),
    'student/courses': () =>
      Response.json([
        {
          id: '11',
          title: 'English B1',
          instructionLanguage: 'ru',
          targetLanguage: 'en',
        },
      ]),
    [LESSON]: () =>
      Response.json({
        id: '5',
        title: 'Greetings',
        parts: [
          {
            id: 'p1',
            title: 'Warm-up',
            items: [
              {
                id: 'i2',
                type: 'gap-fill-word-box',
                title: null,
                content,
              },
            ],
          },
        ],
      }),
    [`${LESSON}/answers`]: () => Response.json([]),
    [PUT]: () => Response.json({ itemId: 'i2', result: 'wrong' }),
    ...extra,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[url.replace('/api/', '').split('?')[0]]
    return Promise.resolve(
      handler ? handler() : problem(401, 'UNAUTHENTICATED'),
    )
  })
}

function open() {
  return render(
    <ItemTypesContext value={types}>
      <MemoryRouter initialEntries={['/student/courses/11/lessons/5']}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
    { onCaughtError },
  )
}

const boxButtons = () =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('form ul button'))
const gaps = () =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('form p > button'))
const startAgain = () =>
  screen.getByRole('button', {
    name: /^(Start again|Начать заново)$/,
  }) as HTMLButtonElement
const send = () =>
  screen.getByRole('button', {
    name: /^(Send|Sending…|Отправить|Отправка…)$/,
  }) as HTMLButtonElement
const calls = (method: string) =>
  fetchMock.mock.calls.filter(
    (call) =>
      ((call[1] as RequestInit | undefined)?.method ?? 'GET') === method,
  )
const reads = () =>
  fetchMock.mock.calls.filter(
    (call) => String(call[0]) === `/api/${LESSON}/answers`,
  )
const body = () =>
  JSON.parse((calls('PUT')[0][1] as RequestInit).body as string)
const press = (button: HTMLButtonElement) => {
  act(() => button.focus())
  fireEvent.click(button)
}
const place = (slot: number, gap: number) => {
  press(boxButtons()[slot])
  press(gaps()[gap])
}
const fill = () => {
  place(0, 0)
  place(2, 1)
  place(1, 2)
}
const invalid = () => gaps().map((gap) => gap.getAttribute('aria-invalid'))
const messageIds = (gap: number) => gaps()[gap].getAttribute('aria-describedby')

async function ready() {
  await waitFor(() => expect(gaps()).toHaveLength(3))
  await act(async () => {})
}

test('[web-item-word-box/R5-S4] Send sends one word per gap, and only "Send" sends', async () => {
  backend()
  open()
  await ready()

  // every control of the View is a `type="button"`, and a press on one sends nothing
  fill()
  press(gaps()[2])
  press(startAgain())
  fill()
  const own = [...boxButtons(), ...gaps(), startAgain()]
  expect(own.map((button) => button.type)).toEqual(own.map(() => 'button'))
  expect(calls('PUT')).toHaveLength(0)

  // Tab visits the DOM order: the words, the gaps, "Start again", "Send"
  const form = document.querySelector('form')!
  expect(Array.from(form.querySelectorAll('button, [tabindex]'))).toEqual([
    ...own,
    send(),
  ])

  press(send())

  await waitFor(() => expect(reads()).toHaveLength(2))
  expect(calls('PUT')).toHaveLength(1)
  expect(String(calls('PUT')[0][0])).toBe(`/api/${PUT}`)
  expect(body()).toEqual({ answer: ['go', 'ran', 'go'] })
})

test.each([
  {
    ui: 'en',
    bundle: en,
    message: (n: number) => `Gap ${n}: select a word.`,
  },
  {
    ui: 'ru',
    bundle: ru,
    message: (n: number) => `Пропуск ${n}: выберите слово.`,
  },
])(
  '[web-item-word-box/R5-S5] Empty gaps stop the send, every one is marked, and a change of a gap clears its mark only, UI language $ui',
  async ({ ui, bundle, message }) => {
    await setUiLanguage(ui)
    backend()
    open()
    await ready()
    place(2, 1)
    const requests = fetchMock.mock.calls.length
    const name = gaps()[0].textContent

    press(send())

    const first = await screen.findByText(message(1))
    const third = screen.getByText(message(3))
    expect(screen.queryByText(message(2))).toBeNull()
    expect(invalid()).toEqual(['true', null, 'true'])
    expect(messageIds(0)).toBe(first.id)
    expect(messageIds(2)).toBe(third.id)
    expect(gaps()[0].textContent).toBe(name)
    expect(first.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    await waitForFocus(gaps()[0])
    expect(fetchMock.mock.calls).toHaveLength(requests)
    expect(send().disabled).toBe(false)
    expect(send().textContent).toBe(bundle.studentLesson.send)

    // a press on a marked empty gap with nothing picked keeps the mark
    press(gaps()[2])
    expect(screen.getByText(message(3))).toBeTruthy()
    expect(document.body.textContent).toContain(
      bundle.items.wordBox.view.live.selectFirst,
    )

    // a pick clears nothing; filling gap 1 clears its mark only, also when emptied again
    press(boxButtons()[0])
    expect(invalid()).toEqual(['true', null, 'true'])
    press(gaps()[0])
    expect(invalid()).toEqual([null, null, 'true'])
    expect(screen.queryByText(message(1))).toBeNull()
    press(gaps()[0])
    expect(invalid()).toEqual([null, null, 'true'])

    // the next send marks both again, with the same codes and no banner
    press(send())
    await screen.findByText(message(1))
    expect(invalid()).toEqual(['true', null, 'true'])
    await waitForFocus(gaps()[0])
    expect(screen.queryByRole('alert')).toBeNull()

    // "Start again" empties gap 2, and the empty marked gaps stay marked
    press(startAgain())
    expect(invalid()).toEqual(['true', null, 'true'])
    expect(calls('PUT')).toHaveLength(0)
  },
)

test('[web-item-word-box/R5-S5] With all three gaps empty all three are marked', async () => {
  backend()
  open()
  await ready()
  press(send())
  await screen.findByText('Gap 3: select a word.')
  expect(invalid()).toEqual(['true', 'true', 'true'])
  expect(calls('PUT')).toHaveLength(0)
})

const everything = () => [...boxButtons(), ...gaps(), startAgain()]

test.each(['en', 'ru'])(
  '[web-item-word-box/R5-S6] While the PUT is held the View is disabled, one request is sent and focus comes back, UI language %s',
  async (ui) => {
    await setUiLanguage(ui)
    const held = pending()
    backend({ [PUT]: () => held.promise })
    const { container } = open()
    await ready()
    fill()
    press(boxButtons()[3])

    press(send())
    fireEvent.submit(container.querySelector('form')!)

    const sending = ui === 'en' ? 'Sending…' : 'Отправка…'
    await waitFor(() => expect(screen.getByText(sending)).toBeTruthy())
    expect(everything().every((button) => button.disabled)).toBe(true)
    expect(send().disabled).toBe(true)
    expect(boxButtons()[3].getAttribute('aria-pressed')).toBe('true')
    expect(gaps().map((gap) => gap.textContent!.split(': ')[1])).toEqual([
      'go',
      'ran',
      'go',
    ])
    expect(calls('PUT')).toHaveLength(1)

    held.finish(Response.json({ itemId: 'i2', result: 'wrong' }))

    await waitFor(() => expect(send().disabled).toBe(false))
    expect(gaps().every((gap) => !gap.disabled)).toBe(true)
    expect(boxButtons()[3].disabled).toBe(false)
    expect(startAgain().disabled).toBe(false)
    await waitForFocus(send())
  },
)

test('[web-item-word-box/R5-S6] While the re-read is held the View stays disabled, and focus returns to the gap that had it', async () => {
  const held = pending()
  let read = 0
  backend({
    [`${LESSON}/answers`]: () =>
      read++ === 0 ? Response.json([]) : held.promise,
  })
  const { container } = open()
  await ready()
  fill()
  act(() => gaps()[0].focus())

  fireEvent.submit(container.querySelector('form')!)

  await waitFor(() => expect(reads()).toHaveLength(2))
  expect(everything().every((button) => button.disabled)).toBe(true)

  held.finish(Response.json([]))

  await waitFor(() => expect(gaps()[0].disabled).toBe(false))
  await waitForFocus(gaps()[0])
})

test('[web-item-word-box/R5-S6] With the stored answers failing the View and "Send" are held', async () => {
  backend({ [`${LESSON}/answers`]: () => problem(500, 'INTERNAL_ERROR') })
  open()
  await ready()
  await waitFor(() => expect(send().disabled).toBe(true))
  expect(everything().every((button) => button.disabled)).toBe(true)
  fireEvent.click(send())
  expect(calls('PUT')).toHaveLength(0)
})

const at = (index: number) => `answer[${index}]`
const invalidText = (n: number) =>
  `Gap ${n}: this word is not valid. Reload the lesson and select again.`

async function sendInto(answer: Handler) {
  backend({ [PUT]: answer })
  open()
  await ready()
  fill()
  press(send())
}

const refused = (errors: unknown) => () =>
  problem(400, 'VALIDATION_FAILED', errors)

test.each([
  { ui: 'en', text: invalidText },
  {
    ui: 'ru',
    text: (n: number) =>
      `Пропуск ${n}: это слово недопустимо. Загрузите урок заново и выберите снова.`,
  },
])(
  '[web-item-word-box/R5-S7] A 400 at a gap is shown at that gap, and "Start again" clears it, UI language $ui',
  async ({ ui, text }) => {
    await setUiLanguage(ui)
    await sendInto(
      refused([
        { field: at(0), code: 'INVALID_FORMAT' },
        { field: at(1), code: 'INVALID_TYPE' },
        { field: at(2), code: 'TOO_LONG' },
      ]),
    )

    await screen.findByText(text(1))
    expect(screen.getByText(text(2))).toBeTruthy()
    expect(screen.getByText(text(3))).toBeTruthy()
    expect(invalid()).toEqual(['true', 'true', 'true'])
    await waitForFocus(gaps()[0])
    expect(gaps()[0].textContent).toContain('go')

    press(startAgain())

    expect(invalid()).toEqual([null, null, null])
    expect(screen.queryByText(text(1))).toBeNull()
  },
)

test.each([
  {
    code: 'TOO_SHORT',
    message: `Gap 2: ${en.fieldErrors.TOO_SHORT}`,
  },
  { code: 'NO_SUCH_CODE', message: invalidText(2) },
])(
  '[web-item-word-box/R5-S7] A 400 with $code at a gap has its text, never the raw key',
  async ({ code, message }) => {
    await sendInto(refused([{ field: at(1), code }]))
    await screen.findByText(message)
    expect(invalid()).toEqual([null, 'true', null])
    expect(document.body.textContent).not.toContain('fieldErrors.')
  },
)

test.each([
  {
    name: '400 at answer',
    answer: refused([{ field: 'answer', code: 'TOO_SHORT' }]),
    banner: en.studentLesson.answerInvalid,
  },
  {
    name: '404',
    answer: () => problem(404, 'NOT_FOUND'),
    banner: en.studentLesson.sendFailed,
  },
  {
    name: '409',
    answer: () => problem(409, 'HOMEWORK_LOCKED'),
    banner: en.studentLesson.locked,
  },
  {
    name: '413',
    answer: () => problem(413, 'FILE_TOO_LARGE'),
    banner: en.studentLesson.tooLarge,
  },
  {
    name: '500',
    answer: () => problem(500, 'INTERNAL_ERROR'),
    banner: en.studentLesson.sendFailed,
  },
  {
    name: 'a network failure',
    answer: () => Promise.reject(new TypeError('Failed to fetch')),
    banner: en.studentLesson.sendFailed,
  },
])(
  '[web-item-word-box/R5-S7] $name shows the banner of the frame and marks no gap',
  async ({ answer, banner }) => {
    await sendInto(answer)

    await screen.findByText(banner)
    expect(invalid()).toEqual([null, null, null])
    expect(gaps().map((gap) => gap.textContent!.split(': ')[1])).toEqual([
      'go',
      'ran',
      'go',
    ])
    if (banner === en.studentLesson.answerInvalid) {
      expect(
        screen.getByRole('button', { name: en.studentLesson.reload }),
      ).toBeTruthy()
    }
    // the banner clears when the next send starts
    const held = pending()
    backend({ [PUT]: () => held.promise })
    press(send())
    await waitFor(() => expect(screen.queryByText(banner)).toBeNull())
  },
)
