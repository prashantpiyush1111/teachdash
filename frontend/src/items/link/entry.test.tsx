import { cleanup, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test } from 'vitest'
import '../../i18n'
import { linkEntry } from './entry'

// `project`, `outlineText` and the View of a link item (web-item-link R3).

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const View = linkEntry.View

function show(content: unknown, lang = 'en') {
  return render(<View content={content as never} lang={lang} />)
}

const stored = {
  url: 'https://example.com/a',
  title: 'Dictionary',
  note: 'Use it daily.\nEvery day.',
}

test.each([
  { ui: 'en', hint: '(opens in a new tab)' },
  { ui: 'ru', hint: '(откроется в новой вкладке)' },
])(
  '[web-item-link/R3-S1] The View shows the link, the hint, the host and the note, UI language $ui',
  async ({ ui, hint }) => {
    await i18next.changeLanguage(ui)
    show(stored)

    const link = screen.getByRole('link', { name: `Dictionary ${hint}` })
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(link.getAttribute('href')).toBe(stored.url)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    const hintElement = screen.getByText(hint)
    expect(link.contains(hintElement)).toBe(true)
    expect(hintElement.getAttribute('lang')).toBe(ui)
    expect(hintElement.className).toBe('')
    expect(screen.getByText('Dictionary').getAttribute('lang')).toBe('en')
    const host = screen.getByText('example.com')
    expect(host.getAttribute('dir')).toBe('ltr')
    expect(host.getAttribute('translate')).toBe('no')
    expect(link.contains(host)).toBe(false)
    const note = screen.getByText(stored.note, { normalizer: (text) => text })
    expect(note.getAttribute('lang')).toBe('en')
    cleanup()

    show(stored, '')
    expect(screen.getByText('Dictionary').hasAttribute('lang')).toBe(false)
    expect(
      screen
        .getByText(stored.note, { normalizer: (text) => text })
        .hasAttribute('lang'),
    ).toBe(false)
  },
)

test.each([
  ['HTTPS://Example.COM:8080/x', 'Example.COM'],
  ['https://пример.рф/ёлка', 'пример.рф'],
  ['https://a.com?q=1', 'a.com'],
  ['https://a.com#top', 'a.com'],
  ['https://example.com/?email=a@b.com', 'example.com'],
])(
  '[web-item-link/R3-S2] The View of %s shows the host %s and links the stored string',
  (url, host) => {
    show({ url, title: 'T' })
    expect(screen.getByText(host)).toBeTruthy()
    expect(screen.getByRole('link').getAttribute('href')).toBe(url)
  },
)

const unusable = [
  { url: 'javascript:alert(1)', title: 'T' },
  { url: 'https://a b', title: 'T', note: 'N' },
  { url: 'https://example.com', title: '  ' },
  { url: 'nope', title: '' },
  {},
  null,
  'x',
  { url: 5, title: ['a'] },
]

test('[web-item-link/R3-S3] An unusable address makes no anchor and nothing throws', () => {
  const empty = { url: '', title: '' }
  expect(
    unusable.map((each) => linkEntry.project(each as never)),
  ).toStrictEqual([...unusable.slice(0, 4), empty, empty, empty, empty])
  expect(unusable.map((each) => linkEntry.outlineText(each as never))).toEqual([
    'T',
    'T',
    'example.com',
    '',
    '',
    '',
    '',
    '',
  ])

  const texts = unusable.map((each) => {
    const { container, unmount } = show(each)
    expect(container.querySelector('a')).toBeNull()
    const text = [...container.querySelectorAll('p')].map(
      (line) => line.textContent,
    )
    unmount()
    return text
  })
  const muted = ['The text appears here as students will see it.']
  expect(texts).toEqual([
    ['T'],
    ['T', 'N'],
    ['example.com'],
    muted,
    muted,
    muted,
    muted,
    muted,
  ])
})

test('[web-item-link/R3-S3] With nothing to show the muted line is in the UI language, ru', async () => {
  await i18next.changeLanguage('ru')
  show(null)
  expect(
    screen.getByText('Здесь появится текст так, как его увидят ученики.'),
  ).toBeTruthy()
})

test('[web-item-link/R3-S4] The title and the note are plain text', () => {
  const title = '<b>Hi</b> $x^2$'
  const note = '<img src=x onerror=alert(1)> **bold** https://other.example'
  const { container } = show({ url: 'https://example.com', title, note })
  expect(screen.getByText(title)).toBeTruthy()
  expect(screen.getByText(note)).toBeTruthy()
  expect(container.querySelector('b, strong, img, .katex, math')).toBeNull()
  expect(container.querySelectorAll('a')).toHaveLength(1)
})

test('[web-item-link/R3-S7] The outline text is the title and the host, or the title alone', () => {
  const text = (url: string, title: string) =>
    linkEntry.outlineText({ url, title })
  expect(text('https://example.com/a', 'Dictionary')).toBe(
    'Dictionary (example.com)',
  )
  expect(text('https://пример.рф', 'Словарь')).toBe('Словарь (пример.рф)')
  expect(text('nope', 'Dictionary')).toBe('Dictionary')
})
