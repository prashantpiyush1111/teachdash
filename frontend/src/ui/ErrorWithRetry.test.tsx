import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import '../i18n'
import en from '../i18n/en.json'
import { ErrorWithRetry } from './ErrorWithRetry'

afterEach(cleanup)

test('[web-student-teachers/R1-S4] A mouse press is cancelled only while the retry is pending', () => {
  const onRetry = vi.fn()
  const view = render(
    <ErrorWithRetry message="x" retryVariant="secondary" onRetry={onRetry} />,
  )
  const button = screen.getByRole('button', { name: en.ui.tryAgain })
  // not cancelled while idle: Chromium focuses the pressed button itself
  expect(fireEvent.mouseDown(button)).toBe(true)

  view.rerender(
    <ErrorWithRetry
      message="x"
      retryVariant="secondary"
      busy
      onRetry={onRetry}
    />,
  )
  // cancelled while pending, so WebKit does not take focus off the button
  expect(fireEvent.mouseDown(button)).toBe(false)
  fireEvent.click(button)
  expect(onRetry).not.toHaveBeenCalled()
})
