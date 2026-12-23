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
import ru from '../../i18n/ru.json'
import { setWide } from '../../test-viewport'
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
} from '../registry'

// The student's lesson page with the free-text entry (web-item-free-text R4-S6, D4), over the
// application's registry through `ItemTypesContext`.

const fetchMock = vi.fn()
const registry: readonly AnyItemTypeEntry[] = ITEM_TYPES

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  await setUiLanguage('en')
})

const LESSON = 'student/courses/11/lessons/5'

function backend(target: string, first: unknown, second: unknown) {
  const all: Record<string, () => Response> = {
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
          targetLanguage: target,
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
                id: 'i1',
                type: 'theory',
                title: 'Hello',
                content: { text: 'Say hello.' },
              },
              { id: 'i2', type: 'free-text', title: null, content: first },
              { id: 'i3', type: 'free-text', title: null, content: second },
              {
                id: 'i4',
                type: 'unregistered-type',
                title: 'Odd',
                content: {},
              },
            ],
          },
        ],
      }),
    [`${LESSON}/answers`]: () => Response.json([]),
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[url.replace('/api/', '').split('?')[0]]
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

test.each([
  {
    ui: 'en',
    target: 'en',
    bundle: en,
    name: 'Your answer',
    first: { prompt: 'Describe your room.', minLength: 50, maxLength: 500 },
    second: { prompt: 'Say something.' },
    counters: ['5 of 500, at least 50', '0 characters'],
  },
  {
    ui: 'ru',
    target: 'ru',
    bundle: ru,
    name: 'Ваш ответ',
    first: { prompt: 'Опишите свою комнату.', minLength: 50, maxLength: 500 },
    second: { prompt: 'Скажите что-нибудь.' },
    counters: ['5 из 500, не меньше 50', '0 символов'],
  },
])(
  '[web-item-free-text/R4-S6] A student sees the live prompt in a form with one Send button, UI language $ui',
  async ({ ui, target, bundle, name, first, second, counters }) => {
    // given a student's lesson page with two free-text items, a theory and an unregistered one
    await setUiLanguage(ui)
    backend(target, first, second)
    setWide(true)

    // when the page is shown and the student types a text
    render(
      <ItemTypesContext value={registry}>
        <MemoryRouter initialEntries={['/student/courses/11/lessons/5']}>
          <App />
        </MemoryRouter>
      </ItemTypesContext>,
      { onCaughtError },
    )
    await screen.findByText(first.prompt)
    const fields = screen.getAllByRole('textbox', {
      name,
    }) as HTMLTextAreaElement[]
    const requests = fetchMock.mock.calls.length
    fireEvent.change(fields[0], { target: { value: 'Hello' } })

    // then each item is one form that holds its prompt, a text area and the counter, in the
    // order received, and exactly one Send button
    expect(fields).toHaveLength(2)
    expect(screen.getByText(second.prompt)).toBeTruthy()
    const forms = fields.map((field) => field.closest('form')!)
    expect(forms.every((form) => form !== null)).toBe(true)
    expect(forms[0]).not.toBe(forms[1])
    forms.forEach((form, at) => {
      const prompt = at === 0 ? first.prompt : second.prompt
      const nodes = [
        screen.getByText(prompt),
        fields[at],
        document.getElementById(fields[at].getAttribute('aria-describedby')!)!,
      ]
      expect(nodes.every((node) => form.contains(node))).toBe(true)
      expect(
        nodes[0].compareDocumentPosition(nodes[1]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(
        nodes[1].compareDocumentPosition(nodes[2]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(
        within(form).getAllByRole('button', {
          name: bundle.studentLesson.send,
        }),
      ).toHaveLength(1)
    })
    const text = (field: HTMLTextAreaElement) =>
      document.getElementById(field.getAttribute('aria-describedby')!)!
        .textContent
    expect([text(fields[0]), text(fields[1])]).toEqual(counters)

    // and the typed text is shown and no request is sent for it before Send
    expect(fields[0].value).toBe('Hello')
    expect(fetchMock.mock.calls).toHaveLength(requests)
    expect(
      fetchMock.mock.calls.filter(
        (call) => (call[1] as RequestInit | undefined)?.method === 'PUT',
      ),
    ).toEqual([])

    // and the unregistered item keeps its muted line and the theory item is shown as usual
    expect(screen.getByText(bundle.studentLesson.unsupported)).toBeTruthy()
    expect(screen.getByText('Say hello.')).toBeTruthy()
  },
)
