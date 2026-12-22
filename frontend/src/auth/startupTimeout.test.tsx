import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { App } from '../App'
import en from '../i18n/en.json'

const fetchMock = vi.fn()
const user = {
  id: '1',
  name: 'Tina Teacher',
  email: 't@example.com',
  role: 'TEACHER',
  timeZone: 'UTC',
}
const headers = { 'Content-Type': 'application/json' }

// `never`: no answer at all. `no body`: headers, then a body that never completes.
// Both react to the request's abort, as `fetch` does.
function hung(kind: string, signal: AbortSignal) {
  let release: () => void = () => undefined
  const response = new Promise<Response>((resolve, reject) => {
    if (kind === 'no body') {
      const body = new ReadableStream({
        start(stream) {
          signal.addEventListener('abort', () => stream.error(signal.reason))
          release = () => {
            if (!signal.aborted) {
              stream.enqueue(new TextEncoder().encode(JSON.stringify(user)))
              stream.close()
            }
          }
        },
      })
      resolve(new Response(body, { status: 200, headers }))
      return
    }
    signal.addEventListener('abort', () => reject(signal.reason as Error))
    release = () =>
      resolve(new Response(JSON.stringify(user), { status: 200, headers }))
  })
  return { response, release: () => release() }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

const pause = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

test.each(
  ['never', 'no body'].flatMap((kind) =>
    ['/teacher', '/', '/login', '/join#token=abc'].map(
      (path) => [kind, path] as const,
    ),
  ),
)(
  '[web-auth/R2-S8] A current-user request that hangs (%s) ends in the error on %s',
  async (kind, path) => {
    // given
    const releases: Array<() => void> = []
    fetchMock.mockImplementation((url: string, init: RequestInit) => {
      if (!url.endsWith('/me')) {
        return new Promise(() => undefined)
      }
      const request = hung(kind, init.signal!)
      releases.push(request.release)
      return request.response
    })
    window.history.replaceState(null, '', path)

    // when
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    )
    await pause(9_999)

    // then still loading just before the limit
    expect(screen.getByText(en.ui.loading)).toBeTruthy()
    expect(screen.queryByText(en.startup.error)).toBeNull()

    // and at the limit the loading state gives way to the startup error
    await pause(1)
    expect(screen.getByRole('alert').textContent).toBe(en.startup.error)
    expect(screen.getByRole('button', { name: en.ui.tryAgain })).toBeTruthy()
    expect(screen.queryByText(en.ui.loading)).toBeNull()
    expect(screen.queryByLabelText(en.login.email)).toBeNull()
    expect(screen.queryByRole('heading', { name: en.login.title })).toBeNull()

    // and a late answer changes nothing
    releases.forEach((release) => release())
    await pause(0)
    expect(screen.getByRole('alert').textContent).toBe(en.startup.error)

    // and after the backend recovers, "Try again" loads the user
    fetchMock.mockImplementation((url: string) =>
      url.endsWith('/me')
        ? Promise.resolve(
            new Response(JSON.stringify(user), { status: 200, headers }),
          )
        : new Promise(() => undefined),
    )
    fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
    await pause(0)
    expect(screen.queryByText(en.startup.error)).toBeNull()
    expect(
      path.startsWith('/join')
        ? screen.getByText(en.join.staff)
        : screen.getByRole('heading', { name: en.rail.courses }),
    ).toBeTruthy()
  },
)
