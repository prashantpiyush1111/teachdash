import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect } from 'vitest'
import en from './i18n/en.json'
import { waitForFocus } from './test-focus'

// A language list whose first request fails and whose retries are held until `fail` or
// `succeed` answers them.
export function languageRequests(
  success: () => Response | Promise<Response>,
  failure: () => Response,
) {
  const held: Array<(response: Response | Promise<Response>) => void> = []
  let count = 0
  const release = (response: Response | Promise<Response>) =>
    act(async () => {
      held.shift()!(response)
    })
  return {
    handler: () => {
      count += 1
      if (count === 1) return failure()
      return new Promise<Response>((resolve) => held.push(resolve))
    },
    count: () => count,
    fail: () => release(failure()),
    succeed: () => release(success()),
  }
}

// The "Try again" of a failed language list: the alert and the same button stay while the
// retry runs and when it fails too; a success focuses `select`, unless focus was moved to
// `other` meanwhile.
export async function expectLanguageRetry(
  requests: ReturnType<typeof languageRequests>,
  {
    scope = () => document.body,
    select,
    other,
  }: {
    scope?: () => HTMLElement
    select: () => HTMLElement
    other?: () => HTMLElement
  },
) {
  const alert = await within(scope()).findByText(en.languages.loadFailed)
  const retry = within(scope()).getByRole<HTMLButtonElement>('button', {
    name: en.ui.tryAgain,
  })
  const expectPending = () => {
    expect(alert.isConnected).toBe(true)
    expect(within(scope()).getByRole('button', { name: en.ui.tryAgain })).toBe(
      retry,
    )
    expect(retry.getAttribute('aria-disabled')).toBe('true')
    expect(retry.disabled).toBe(false)
    expect(document.activeElement).toBe(retry)
  }

  retry.focus()
  fireEvent.click(retry)
  expectPending()
  fireEvent.click(retry)
  expect(requests.count()).toBe(2)

  await requests.fail()
  await waitFor(() => expect(retry.getAttribute('aria-disabled')).toBeNull())
  expect(screen.getByText(en.languages.loadFailed)).toBeTruthy()
  expect(within(scope()).getByRole('button', { name: en.ui.tryAgain })).toBe(
    retry,
  )
  expect(document.activeElement).toBe(retry)

  fireEvent.click(retry)
  expectPending()
  other?.().focus()
  await requests.succeed()
  await waitFor(() =>
    expect(screen.queryByText(en.languages.loadFailed)).toBeNull(),
  )
  if (other) {
    expect(document.activeElement).toBe(other())
  } else {
    await waitForFocus(select)
  }
}
