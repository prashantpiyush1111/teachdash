import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import '../i18n'
import en from '../i18n/en.json'
import { emptyStatuses, statusTexts } from '../test-status'
import buttonStyles from './Button.module.css'
import { IssuedLink, type IssuedLinkFocus } from './IssuedLink'
import statusStyles from './StatusMessage.module.css'

const LINK = 'https://app.example.com/set-password#token=abc123'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function stubClipboard(writeText: (text: string) => Promise<void>) {
  vi.stubGlobal('navigator', { clipboard: { writeText } })
}

test('[web-admin-teachers/R3-S1] link is shown as text with a note', () => {
  render(<IssuedLink name="Anna Smith" link={LINK} onClose={() => undefined} />)
  const field = screen.getByLabelText<HTMLInputElement>(
    en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
  )
  expect(field.value).toBe(LINK)
  expect(field.readOnly).toBe(true)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText(en.issuedLink.note)).toBeTruthy()
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  const close = screen.getByRole('button', { name: en.issuedLink.close })
  expect(copy.classList.contains(buttonStyles.primary)).toBe(true)
  expect(close.classList.contains(buttonStyles.secondary)).toBe(true)
})

test('[web-admin-teachers/R3-S2] Copy puts the link on the clipboard', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  stubClipboard(writeText)
  render(<IssuedLink name="Anna Smith" link={LINK} onClose={() => undefined} />)
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  fireEvent.click(copy)
  const message = await screen.findByText(en.issuedLink.copied)
  const status = message.closest('[role="status"]')
  expect(writeText).toHaveBeenCalledWith(LINK)
  expect(statusTexts()).toEqual([en.issuedLink.copied])
  expect(message.closest('p')?.classList.contains(statusStyles.success)).toBe(
    true,
  )
  expect(copy.parentElement?.nextElementSibling).toBe(status)
})

test('[web-admin-teachers/R3-S3] Copy fails and the link text is selected', async () => {
  stubClipboard(() => Promise.reject(new Error('denied')))
  render(<IssuedLink name="Anna Smith" link={LINK} onClose={() => undefined} />)
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  fireEvent.click(copy)
  const message = await screen.findByText(en.issuedLink.copyByHand)
  const status = message.closest('[role="status"]')
  expect(statusTexts()).toEqual([en.issuedLink.copyByHand])
  expect(message.closest('p')?.classList.contains(statusStyles.neutral)).toBe(
    true,
  )
  expect(copy.parentElement?.nextElementSibling).toBe(status)
  const field = screen.getByLabelText<HTMLInputElement>(
    en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
  )
  expect(document.activeElement).toBe(field)
  expect(field.selectionStart).toBe(0)
  expect(field.selectionEnd).toBe(LINK.length)
})

test('Replacing an issued link does not transfer its focus to a different link', () => {
  const focusMemoryRef = { current: null as IssuedLinkFocus | null }
  const box = (link: string) => (
    <IssuedLink
      key={link}
      name="Anna Smith"
      link={link}
      onClose={() => undefined}
      focusMemoryRef={focusMemoryRef}
    />
  )
  const { rerender } = render(box(LINK))
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  copy.focus()
  expect(document.activeElement).toBe(copy)

  rerender(box(`${LINK}2`))

  expect(screen.getByDisplayValue(`${LINK}2`)).toBeTruthy()
  expect(document.activeElement).toBe(document.body)
})

test('Close calls onClose', () => {
  const onClose = vi.fn()
  render(<IssuedLink name="Anna Smith" link={LINK} onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.close }))
  expect(onClose).toHaveBeenCalledOnce()
})

test('[web-client/R31-S7] The copy status region is there before its message', async () => {
  stubClipboard(() => Promise.resolve())
  render(<IssuedLink name="Anna Smith" link={LINK} />)
  const before = emptyStatuses()
  expect(before).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.copy }))

  const message = await screen.findByText(en.issuedLink.copied)
  expect(message.closest('[role="status"]')).toBe(before[0])
})

const pressCopy = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: en.issuedLink.copy }))
  })

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

test.each([
  ['Copied', () => Promise.resolve(), en.issuedLink.copied],
  [
    'copy by hand',
    () => Promise.reject(new Error('denied')),
    en.issuedLink.copyByHand,
  ],
])(
  '[web-client/R31-S8] A repeated Copy is announced again (%s)',
  async (_run, writeText, text) => {
    vi.useFakeTimers()
    stubClipboard(writeText)
    render(<IssuedLink name="Anna Smith" link={LINK} />)
    await pressCopy()
    const region = screen.getByText(text).closest('[role="status"]')!
    screen.getByRole('button', { name: en.issuedLink.copy }).focus()
    const field = screen.getByDisplayValue<HTMLInputElement>(LINK)
    field.setSelectionRange(0, 0)

    await pressCopy()
    expect(region.textContent).toBe('')
    if (text === en.issuedLink.copyByHand) {
      expect(document.activeElement).toBe(field)
      expect([field.selectionStart, field.selectionEnd]).toEqual([
        0,
        LINK.length,
      ])
    }
    await wait(99)
    expect(region.textContent).toBe('')
    await wait(1)
    expect(region.textContent).toBe(text)
  },
)

test.each([
  ['the box closes', null],
  ['the link changes', { link: `${LINK}2` }],
  ['the owner starts a request', { disabled: true }],
])(
  '[web-client/R31-S8] A repeated Copy is dropped when %s within the wait',
  async (_run, change) => {
    vi.useFakeTimers()
    stubClipboard(() => Promise.resolve())
    const onCopyChange = vi.fn()
    const box = (props: { link?: string; disabled?: boolean }) => (
      <IssuedLink
        name="Anna Smith"
        link={LINK}
        onCopyChange={onCopyChange}
        {...props}
      />
    )
    const { rerender, unmount } = render(box({}))
    await pressCopy()
    await pressCopy()

    if (change) rerender(box(change))
    else unmount()
    await wait(200)

    expect(onCopyChange.mock.calls).toEqual([['copied'], ['idle']])
    expect(statusTexts()).toEqual([])
  },
)

test('[web-client/R31-S8] A press within the wait starts the wait again', async () => {
  vi.useFakeTimers()
  stubClipboard(() => Promise.resolve())
  render(<IssuedLink name="Anna Smith" link={LINK} />)
  await pressCopy()
  const region = screen
    .getByText(en.issuedLink.copied)
    .closest('[role="status"]')!
  await pressCopy()
  await wait(50)
  await pressCopy()

  await wait(99)
  expect(region.textContent).toBe('')
  await wait(1)
  expect(region.textContent).toBe(en.issuedLink.copied)
})

test.each([
  ['the link changes', 'succeeds', { link: `${LINK}2` }],
  ['the link changes', 'fails', { link: `${LINK}2` }],
  ['the owner starts a request', 'succeeds', { disabled: true }],
  ['the owner starts a request', 'fails', { disabled: true }],
])(
  '[web-client/R31-S8] A slow first Copy is dropped when %s, and it %s later',
  async (_run, outcome, change) => {
    let resolve: () => void = () => undefined
    let reject: (reason: Error) => void = () => undefined
    stubClipboard(
      () =>
        new Promise<void>((done, fail) => {
          resolve = done
          reject = fail
        }),
    )
    const onCopyChange = vi.fn()
    const box = (props: { link?: string; disabled?: boolean }) => (
      <>
        <button type="button">elsewhere</button>
        <IssuedLink
          name="Anna Smith"
          link={LINK}
          onCopyChange={onCopyChange}
          {...props}
        />
      </>
    )
    const { rerender } = render(box({}))
    await pressCopy()
    rerender(box(change))
    const elsewhere = screen.getByRole('button', { name: 'elsewhere' })
    elsewhere.focus()

    await act(async () => {
      if (outcome === 'succeeds') resolve()
      else reject(new Error('denied'))
    })

    expect(onCopyChange).not.toHaveBeenCalled()
    expect(statusTexts()).toEqual([])
    expect(document.activeElement).toBe(elsewhere)
  },
)
