import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, startTransition, useLayoutEffect, useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import i18next from 'i18next'
import '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { emptyStatuses, statusTexts } from '../test-status'
import buttonStyles from './Button.module.css'
import { IssuedLink, type CopyStatus, type IssuedLinkFocus } from './IssuedLink'
import statusStyles from './StatusMessage.module.css'

const LINK = 'https://app.example.com/set-password#token=abc123'

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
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

    expect(onCopyChange.mock.calls).toEqual([
      [{ link: LINK, result: 'copied' }],
      ['idle'],
    ])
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

// An owner as the pages are: it keeps the copy status and gives the box another person's
// link. The pages mount a new box per link; `reused` keeps one box element instead.
function Owner({ person, reused }: { person: string; reused: boolean }) {
  const [copy, setCopy] = useState<CopyStatus>('idle')
  const link = `${LINK}-${person}`
  return (
    <IssuedLink
      key={reused ? 'box' : link}
      name={person}
      link={link}
      copy={copy}
      onCopyChange={setCopy}
    />
  )
}

test.each(
  [false, true].flatMap((reused) =>
    ['after the replacement', 'in the same moment'].flatMap((moment) =>
      ['succeeds', 'fails'].map((outcome) => ({
        box: reused ? 'one box element' : 'a new box',
        reused,
        moment,
        outcome,
      })),
    ),
  ),
)(
  "[web-admin-teachers/R3-S11] A pending copy does not mark another person's link ($box, the write $outcome $moment)",
  async ({ reused, moment, outcome }) => {
    // given
    let resolve: () => void = () => undefined
    let reject: (reason: Error) => void = () => undefined
    const writeText = vi.fn(
      () =>
        new Promise<void>((done, fail) => {
          resolve = done
          reject = fail
        }),
    )
    stubClipboard(writeText)
    const view = render(<Owner person="Anna Smith" reused={reused} />)
    await pressCopy()
    expect(writeText).toHaveBeenCalledWith(`${LINK}-Anna Smith`)
    const swap = () =>
      view.rerender(<Owner person="Bob Brown" reused={reused} />)
    const settle = () => {
      if (outcome === 'succeeds') resolve()
      else reject(new Error('denied'))
    }

    // when
    if (moment === 'in the same moment') {
      await act(async () => {
        swap()
        settle()
      })
    } else {
      swap()
      await act(async () => settle())
    }

    // then
    const field = screen.getByDisplayValue<HTMLInputElement>(
      `${LINK}-Bob Brown`,
    )
    expect(statusTexts()).toEqual([])
    expect(field.selectionEnd).toBe(field.selectionStart)
    if (!reused) expect(document.activeElement).not.toBe(field)
  },
)

// A sibling's layout effect settles the pending write when the new link is on screen:
// after the commit's layout effects and before its passive effects.
function OnLink({ link, then }: { link: string; then: () => void }) {
  useLayoutEffect(() => {
    if (link.endsWith('Bob Brown')) then()
  }, [link, then])
  return null
}

test.each(['succeeds', 'fails'])(
  '[web-admin-teachers/R3-S11] A write that settles as soon as the new link is on screen is dropped (one box element, the write %s)',
  async (outcome) => {
    // given
    let resolve: () => void = () => undefined
    let reject: (reason: Error) => void = () => undefined
    stubClipboard(
      () =>
        new Promise<void>((done, fail) => {
          resolve = done
          reject = fail
        }),
    )
    let written: () => void = () => undefined
    const settled = new Promise<void>((done) => {
      written = done
    })
    const settle = () => {
      if (outcome === 'succeeds') resolve()
      else reject(new Error('denied'))
      written()
    }
    const onCopyChange = vi.fn()
    function Page() {
      const [person, setPerson] = useState('Anna Smith')
      const link = `${LINK}-${person}`
      return (
        <>
          <button
            type="button"
            onClick={() => startTransition(() => setPerson('Bob Brown'))}
          >
            show Bob
          </button>
          <IssuedLink name={person} link={link} onCopyChange={onCopyChange} />
          <OnLink link={link} then={settle} />
        </>
      )
    }
    render(<Page />)
    await pressCopy()

    // when: outside `act`, which would run the passive effects with the commit
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
    screen.getByRole('button', { name: 'show Bob' }).click()
    await settled
    await new Promise((done) => setTimeout(done, 0))

    // then
    const field = screen.getByDisplayValue<HTMLInputElement>(
      `${LINK}-Bob Brown`,
    )
    expect(onCopyChange).not.toHaveBeenCalled()
    expect(statusTexts()).toEqual([])
    expect(field.selectionEnd).toBe(field.selectionStart)
  },
)

const longLink = `${LINK}${'0123456789'.repeat(12)}`

test('[web-admin-teachers/R3-S12] A failed copy selects the whole link and shows its start', async () => {
  // given: a browser whose select-all of a read-only field selects nothing
  stubClipboard(() => Promise.reject(new Error('denied')))
  render(<IssuedLink name="Anna Smith" link={longLink} />)
  const field = screen.getByDisplayValue<HTMLInputElement>(longLink)
  field.select = () => undefined
  const scrolled = vi.spyOn(field, 'scrollLeft', 'set')

  // when
  await pressCopy()

  // then
  expect(document.activeElement).toBe(field)
  expect([field.selectionStart, field.selectionEnd]).toEqual([
    0,
    longLink.length,
  ])
  expect(scrolled).toHaveBeenLastCalledWith(0)
})

test('[web-admin-teachers/R3-S13] A moved box keeps the field at the start of the link', () => {
  // given: focus on the link field of the box
  const focusMemoryRef = { current: null as IssuedLinkFocus | null }
  const box = (place: string) => (
    <IssuedLink
      key={place}
      name="Anna Smith"
      link={longLink}
      focusMemoryRef={focusMemoryRef}
    />
  )
  const { rerender } = render(box('above the list'))
  const before = screen.getByDisplayValue<HTMLInputElement>(longLink)
  before.focus()
  before.setSelectionRange(longLink.length, longLink.length)
  // the moved field is a new element, so the spy is on the prototype
  const scrolled = vi.spyOn(Element.prototype, 'scrollLeft', 'set')

  // when
  rerender(box("in the teacher's row"))

  // then
  const field = screen.getByDisplayValue<HTMLInputElement>(longLink)
  expect(field).not.toBe(before)
  expect(document.activeElement).toBe(field)
  expect([field.selectionStart, field.selectionEnd]).toEqual([0, 0])
  expect(scrolled).toHaveBeenLastCalledWith(0)
})

test('[web-admin-teachers/R3-S13] A moved box keeps the link selected after a failed copy', async () => {
  // given: a failed "Copy" in a browser whose select-all of a read-only field selects
  // nothing, and an owner that keeps the copy status while it moves the box
  stubClipboard(() => Promise.reject(new Error('denied')))
  vi.spyOn(HTMLInputElement.prototype, 'select').mockImplementation(
    () => undefined,
  )
  const focusMemoryRef = { current: null as IssuedLinkFocus | null }
  function Page({ place }: { place: string }) {
    const [copy, setCopy] = useState<CopyStatus>('idle')
    return (
      <IssuedLink
        key={place}
        name="Anna Smith"
        link={longLink}
        copy={copy}
        onCopyChange={setCopy}
        focusMemoryRef={focusMemoryRef}
      />
    )
  }
  const { rerender } = render(<Page place="above the list" />)
  const before = screen.getByDisplayValue<HTMLInputElement>(longLink)
  await pressCopy()
  expect(document.activeElement).toBe(before)
  const scrolled = vi.spyOn(Element.prototype, 'scrollLeft', 'set')

  // when
  rerender(<Page place="in the teacher's row" />)

  // then
  const field = screen.getByDisplayValue<HTMLInputElement>(longLink)
  expect(field).not.toBe(before)
  expect(statusTexts()).toEqual([en.issuedLink.copyByHand])
  expect(document.activeElement).toBe(field)
  expect([field.selectionStart, field.selectionEnd]).toEqual([
    0,
    longLink.length,
  ])
  expect(scrolled).toHaveBeenLastCalledWith(0)
})

test('[web-admin-teachers/R3-S13] A moved box keeps "Copied" and the start of the link', async () => {
  // given: a successful "Copy", then focus on the link field
  stubClipboard(() => Promise.resolve())
  const focusMemoryRef = { current: null as IssuedLinkFocus | null }
  const { rerender } = render(<Moving place="above" memory={focusMemoryRef} />)
  await pressCopy()
  const before = screen.getByDisplayValue<HTMLInputElement>(longLink)
  before.focus()
  before.setSelectionRange(longLink.length, longLink.length)
  const scrolled = vi.spyOn(Element.prototype, 'scrollLeft', 'set')

  // when
  rerender(<Moving place="row" memory={focusMemoryRef} />)

  // then
  const field = screen.getByDisplayValue<HTMLInputElement>(longLink)
  expect(field).not.toBe(before)
  expect(statusTexts()).toEqual([en.issuedLink.copied])
  expect(document.activeElement).toBe(field)
  expect([field.selectionStart, field.selectionEnd]).toEqual([0, 0])
  expect(scrolled).toHaveBeenLastCalledWith(0)
})

test('[web-admin-teachers/R3-S11] After another link replaces a waiting repeat, the next Copy shows without a wait', async () => {
  // given: one box element, a repeated press in its wait, then another link
  vi.useFakeTimers()
  stubClipboard(() => Promise.resolve())
  const { rerender } = render(<IssuedLink name="Anna Smith" link={LINK} />)
  await pressCopy()
  await pressCopy()
  rerender(<IssuedLink name="Bob Brown" link={`${LINK}2`} />)

  // when
  await pressCopy()

  // then
  expect(statusTexts()).toEqual([en.issuedLink.copied])
})

// An owner as the pages are: it keeps the copy status and the focus memory while the box moves
// (`place` is the key of the box element). "Close" removes the box.
function Moving({
  place,
  memory,
  link = longLink,
  told,
}: {
  place: string
  memory: { current: IssuedLinkFocus | null }
  link?: string
  told?: (copy: CopyStatus) => void
}) {
  const [copy, setCopy] = useState<CopyStatus>('idle')
  const [closed, setClosed] = useState(false)
  return (
    <>
      <button type="button">elsewhere</button>
      {closed ? null : (
        <IssuedLink
          key={place}
          name="Anna Smith"
          link={link}
          copy={copy}
          onCopyChange={(next) => {
            told?.(next)
            setCopy(next)
          }}
          focusMemoryRef={memory}
          onClose={() => setClosed(true)}
        />
      )}
    </>
  )
}

// Clipboard writes that the test settles one by one.
function heldClipboard() {
  const writes: { succeed: () => void; fail: () => void }[] = []
  stubClipboard(
    () =>
      new Promise<void>((done, fail) => {
        writes.push({ succeed: done, fail: () => fail(new Error('denied')) })
      }),
  )
  return writes
}

const settle = (write: () => void) => act(async () => write())

// A held "Copy" in a box above the list; `move` puts the box elsewhere.
async function pendingCopy(
  options: { link?: string; strict?: boolean; focus?: boolean } = {},
) {
  const writes = heldClipboard()
  const memory = { current: null as IssuedLinkFocus | null }
  const told = vi.fn()
  const view = (place: string, link = options.link) => {
    const page = (
      <Moving place={place} memory={memory} link={link} told={told} />
    )
    return options.strict ? <StrictMode>{page}</StrictMode> : page
  }
  const { rerender } = render(view('above'))
  if (options.focus ?? true) {
    screen.getByRole('button', { name: i18next.t('issuedLink.copy') }).focus()
  }
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: i18next.t('issuedLink.copy') }),
    )
  })
  return {
    writes,
    told,
    memory,
    move: (place: string, link?: string) => rerender(view(place, link)),
  }
}

const field = () => screen.getByRole<HTMLInputElement>('textbox')
const selection = () => [field().selectionStart, field().selectionEnd]
const selectedLength = () => field().selectionEnd! - field().selectionStart!
const button = (name: string) => screen.getByRole('button', { name })
const bundles = { en, ru }

test.each(['en', 'ru'] as const)(
  '[web-admin-teachers/R3-S14] A pending copy that succeeds shows "Copied" in the moved box (%s)',
  async (language) => {
    // given
    await i18next.changeLanguage(language)
    const { writes, told, move } = await pendingCopy()

    // when
    move('row')
    await settle(writes[0].succeed)

    // then
    expect(statusTexts()).toEqual([bundles[language].issuedLink.copied])
    expect(told.mock.calls).toEqual([[{ link: longLink, result: 'copied' }]])
    expect(document.activeElement).toBe(
      button(bundles[language].issuedLink.copy),
    )
    expect(selectedLength()).toBe(0)
  },
)

test.each([
  ['en', 'The link could not be copied. Copy it by hand.'],
  ['ru', 'Не удалось скопировать ссылку. Скопируйте её вручную.'],
] as const)(
  '[web-admin-teachers/R3-S14] A pending copy that fails selects the link when focus is in the moved box (%s)',
  async (language, text) => {
    // given
    await i18next.changeLanguage(language)
    const { writes, move } = await pendingCopy()
    vi.spyOn(HTMLInputElement.prototype, 'select').mockImplementation(
      () => undefined,
    )

    // when
    move('row')
    const scrolled = vi.spyOn(field(), 'scrollLeft', 'set')
    await settle(writes[0].fail)

    // then
    expect(statusTexts()).toEqual([text])
    expect(document.activeElement).toBe(field())
    expect(selection()).toEqual([0, longLink.length])
    expect(scrolled).toHaveBeenLastCalledWith(0)
  },
)

test('[web-admin-teachers/R3-S14] A pending copy that fails leaves focus outside the box', async () => {
  // given: focus moved away while the write is pending
  const { writes, move } = await pendingCopy()
  const elsewhere = button('elsewhere')
  elsewhere.focus()

  // when
  move('row')
  await settle(writes[0].fail)

  // then
  expect(statusTexts()).toEqual([en.issuedLink.copyByHand])
  expect(document.activeElement).toBe(elsewhere)
  expect(selectedLength()).toBe(0)
})

test('[web-admin-teachers/R3-S14] A box that moves with focus on the page body focuses nothing', async () => {
  // given: focus was in no control of the box
  const { writes, move } = await pendingCopy({ focus: false })
  expect(document.activeElement).toBe(document.body)

  // when
  move('row')
  await settle(writes[0].succeed)

  // then
  expect(statusTexts()).toEqual([en.issuedLink.copied])
  expect(document.activeElement).toBe(document.body)
})

test.each(['succeeds', 'fails'])(
  '[web-admin-teachers/R3-S14] A repeated press in its wait moves with the box (the write %s)',
  async (outcome) => {
    // given: "Copied" shown, a second press, and its write answered within the wait
    vi.useFakeTimers()
    const { writes, told, move } = await pendingCopy()
    await settle(writes[0].succeed)
    await pressCopy()
    await settle(writes[1][outcome === 'succeeds' ? 'succeed' : 'fail'])

    // when
    move('row')
    await wait(99)
    expect(statusTexts()).toEqual([])
    await wait(1)

    // then
    expect(statusTexts()).toEqual([
      outcome === 'succeeds' ? en.issuedLink.copied : en.issuedLink.copyByHand,
    ])
    expect(told.mock.calls.at(-1)).toEqual([
      { link: longLink, result: outcome === 'succeeds' ? 'copied' : 'manual' },
    ])
    expect(selectedLength()).toBe(outcome === 'succeeds' ? 0 : longLink.length)
  },
)

test('[web-admin-teachers/R3-S14] A repeated press that does not move is answered by its own box', async () => {
  // given: "Copied" shown, then a second press with focus outside the box
  const { writes, told } = await pendingCopy()
  await settle(writes[0].succeed)
  vi.useFakeTimers()
  button('elsewhere').focus()
  await pressCopy()

  // when its write fails
  await settle(writes[1].fail)
  await wait(100)

  // then it selects the link, as any press of this box does, and reports once
  expect(document.activeElement).toBe(field())
  expect(selection()).toEqual([0, longLink.length])
  expect(told.mock.calls).toEqual([
    [{ link: longLink, result: 'copied' }],
    ['idle'],
    [{ link: longLink, result: 'manual' }],
  ])
})

test.each(['succeeds', 'fails'])(
  '[web-admin-teachers/R3-S14] A box moved twice before the write settles shows the result (the write %s)',
  async (outcome) => {
    // given
    const { writes, told, move } = await pendingCopy()

    // when
    move('row')
    move('above again')
    await settle(writes[0][outcome === 'succeeds' ? 'succeed' : 'fail'])

    // then
    expect(statusTexts()).toEqual([
      outcome === 'succeeds' ? en.issuedLink.copied : en.issuedLink.copyByHand,
    ])
    expect(told).toHaveBeenCalledOnce()
  },
)

test('[web-admin-teachers/R3-S14] An answered copy is not followed again when the box moves', async () => {
  // given
  const { writes, told, move } = await pendingCopy()
  await settle(writes[0].fail)
  button('elsewhere').focus()

  // when
  await act(async () => move('row'))

  // then
  expect(told).toHaveBeenCalledOnce()
  expect(statusTexts()).toEqual([en.issuedLink.copyByHand])
})

test('[web-admin-teachers/R3-S14] "Close" in the moved box drops the pending copy', async () => {
  // given
  const { writes, told, move } = await pendingCopy()
  move('row')
  const elsewhere = button('elsewhere')

  // when "Close", which puts focus elsewhere, then the write fails
  fireEvent.click(button(en.issuedLink.close))
  elsewhere.focus()
  await settle(writes[0].fail)

  // then
  expect(told).not.toHaveBeenCalled()
  expect(statusTexts()).toEqual([])
  expect(document.activeElement).toBe(elsewhere)
})

test.each([
  ['a new box', 'bob'],
  ['the same box element', 'row'],
])(
  '[web-admin-teachers/R3-S14] Another link in %s drops the pending copy',
  async (_run, place) => {
    // given: a moved box with a pending copy
    const { writes, told, move } = await pendingCopy()
    move('row')

    // when another link replaces it, and the write fails
    move(place, `${LINK}-Bob`)
    await settle(writes[0].fail)

    // then
    expect(statusTexts()).toEqual([])
    expect(selectedLength()).toBe(0)
    expect(told).not.toHaveBeenCalled()

    // and when that box moves, it follows nothing
    await act(async () => move('row again', `${LINK}-Bob`))
    expect(statusTexts()).toEqual([])
    expect(told).not.toHaveBeenCalled()
  },
)

test('[web-admin-teachers/R3-S14] A pending copy of a second link in the same box element moves with the box', async () => {
  // given: the box element gets a second link, and "Copy" is pressed for it
  const second = `${LINK}-Bob`
  const { writes, move } = await pendingCopy()
  move('above', second)
  button(en.issuedLink.copy).focus()
  await pressCopy()

  // when the box moves before the write settles
  move('row', second)
  await settle(writes[1].succeed)

  // then
  expect(statusTexts()).toEqual([en.issuedLink.copied])
  expect(document.activeElement).toBe(button(en.issuedLink.copy))
})

test('[web-admin-teachers/R3-S14] A newer press in the moved box wins', async () => {
  // given
  const { writes, told, move } = await pendingCopy()
  move('row')
  await pressCopy()

  // when the first write fails and the newer one succeeds
  await settle(writes[0].fail)
  expect(statusTexts()).toEqual([])
  await settle(writes[1].succeed)

  // then
  expect(statusTexts()).toEqual([en.issuedLink.copied])
  expect(selectedLength()).toBe(0)
  expect(told.mock.calls).toEqual([[{ link: longLink, result: 'copied' }]])
})

test.each(['succeeds', 'fails'])(
  '[web-admin-teachers/R3-S14] A pending copy shows its result under StrictMode (the write %s)',
  async (outcome) => {
    // given
    const { writes, move } = await pendingCopy({ strict: true })

    // when
    move('row')
    await settle(writes[0][outcome === 'succeeds' ? 'succeed' : 'fail'])

    // then
    expect(statusTexts()).toEqual([
      outcome === 'succeeds' ? en.issuedLink.copied : en.issuedLink.copyByHand,
    ])
    expect(selectedLength()).toBe(outcome === 'succeeds' ? 0 : longLink.length)
  },
)

test.each(['succeeds', 'fails'])(
  '[web-client/R31-S8] A repeated Copy is dropped when the owner starts a request as the status clears, in a box with a focus memory (the write %s)',
  async (outcome) => {
    // given: "Copied" shown in a box with a focus memory, and focus on "Copy"
    vi.useFakeTimers()
    const writes = heldClipboard()
    const memory = { current: null as IssuedLinkFocus | null }
    const told = vi.fn()
    function Page() {
      const [copy, setCopy] = useState<CopyStatus>('idle')
      const [busy, setBusy] = useState(false)
      return (
        <IssuedLink
          name="Anna Smith"
          link={LINK}
          copy={copy}
          disabled={busy}
          onCopyChange={(next) => {
            told(next)
            setCopy(next)
            if (next === 'idle') setBusy(true)
          }}
          focusMemoryRef={memory}
        />
      )
    }
    render(<Page />)
    button(en.issuedLink.copy).focus()
    await pressCopy()
    await settle(writes[0].succeed)

    // when the next press clears the status and disables the box in one commit
    await pressCopy()
    await settle(writes[1][outcome === 'succeeds' ? 'succeed' : 'fail'])
    await wait(200)

    // then
    expect(statusTexts()).toEqual([])
    expect(selectedLength()).toBe(0)
    expect(told.mock.calls).toEqual([
      [{ link: LINK, result: 'copied' }],
      ['idle'],
    ])
  },
)

test('[web-client/R31-S8] After an answered repeat, a status the owner cleared is filled again without a wait', async () => {
  // given: a repeated press answered, then the owner clears the status for the same link
  vi.useFakeTimers()
  stubClipboard(() => Promise.resolve())
  function Page() {
    const [copy, setCopy] = useState<CopyStatus>('idle')
    return (
      <>
        <button type="button" onClick={() => setCopy('idle')}>
          clear
        </button>
        <IssuedLink
          name="Anna Smith"
          link={LINK}
          copy={copy}
          onCopyChange={setCopy}
        />
      </>
    )
  }
  render(<Page />)
  await pressCopy()
  await pressCopy()
  await wait(100)
  fireEvent.click(screen.getByRole('button', { name: 'clear' }))
  expect(statusTexts()).toEqual([])

  // when
  await pressCopy()

  // then
  expect(statusTexts()).toEqual([en.issuedLink.copied])
})

test('A box that leaves with nothing to carry keeps no link in the focus memory', async () => {
  // given: an answered "Copy" and focus outside the box
  const { writes, memory } = await pendingCopy({ focus: false })
  await settle(writes[0].succeed)

  // when
  fireEvent.click(button(en.issuedLink.close))

  // then
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(memory.current).toBeNull()
})
