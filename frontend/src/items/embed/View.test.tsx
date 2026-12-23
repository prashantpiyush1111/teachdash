import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { TEmbedIcon } from '../../ui/icons'
import type { EmbedContent } from './project'
import { EmbedView } from './View'

// The View of an embed item (web-item-embed R3). jsdom loads no iframe: `load` is fired by the
// test. The layout (R3-S8) and the held or aborted request (R3-S4) are browser tests.

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const HEX = '0123456789abcdef0123456789abcdef'
const WORDWALL: EmbedContent = {
  provider: 'wordwall',
  embedId: HEX,
  title: 'Past simple',
}
const APPS: EmbedContent = {
  provider: 'learningapps',
  embedId: 'pn9r7abc5',
  title: 'Падежи',
}
const GAMES = [
  [WORDWALL, `https://wordwall.net/embed/${HEX}`],
  [APPS, 'https://learningapps.org/watch?app=pn9r7abc5'],
] as const
const MIXES = ['en', 'ru'].flatMap((lang) =>
  ['en', 'ru'].map((ui) => ({ lang, ui })),
)
const EVERY = [...MIXES, { lang: '', ui: 'en' }, { lang: '', ui: 'ru' }]

const view = (content: unknown, lang = 'en') => (
  <EmbedView content={content as EmbedContent} lang={lang} />
)
const frames = () => Array.from(document.querySelectorAll('iframe'))
const frame = () => document.querySelector('iframe')!
const link = () => document.querySelector('a')!
const placeholder = () =>
  document.querySelector('[aria-hidden="true"]:has(svg)')

test('[web-item-embed/R3-S1] The iframe has exactly these attributes', () => {
  for (const [content, src] of GAMES) {
    // when the View is shown
    render(view(content))

    // then
    expect(frames()).toHaveLength(1)
    const attributes = Object.fromEntries(
      Array.from(frame().attributes)
        .filter(({ name }) => !['class', 'title', 'lang'].includes(name))
        .map(({ name, value }) => [name, value]),
    )
    expect(attributes).toEqual({
      src,
      loading: 'lazy',
      sandbox: 'allow-scripts allow-same-origin allow-popups allow-forms',
      allowfullscreen: '',
      referrerpolicy: 'strict-origin-when-cross-origin',
    })
    cleanup()
  }
})

test.each(EVERY)(
  '[web-item-embed/R3-S2] The link to a new tab is always there, content "$lang", UI $ui',
  async ({ lang, ui }) => {
    await i18next.changeLanguage(ui)
    const text = ui === 'en' ? 'Open in a new tab' : 'Открыть в новой вкладке'
    for (const [content, src] of GAMES) {
      // when the View is shown
      render(view(content, lang))

      // then, before and after `load`
      for (const loaded of [false, true]) {
        if (loaded) fireEvent.load(frame())
        const anchor = link()
        expect(
          screen.getByRole('link', { name: `${text}: ${content.title}` }),
        ).toBe(anchor)
        expect(anchor.textContent).toBe(`${text}: ${content.title}`)
        expect(anchor.getAttribute('href')).toBe(src)
        expect(anchor.getAttribute('href')).toBe(frame().getAttribute('src'))
        expect(anchor.getAttribute('target')).toBe('_blank')
        expect(anchor.getAttribute('rel')).toBe('noopener noreferrer')
        expect(anchor.getAttribute('lang')).toBe(ui)
        expect(anchor.querySelector('svg, img')).toBeNull()
        const hidden = anchor.querySelector('span')!
        expect(hidden.textContent).toBe(`: ${content.title}`)
        expect(hidden.className).toMatch(/visuallyHidden/)
        const title = hidden.querySelector('span')!
        expect(title.textContent).toBe(content.title)
        expect(title.getAttribute('lang')).toBe(lang || null)
        expect(
          frame().compareDocumentPosition(anchor) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
      }
      cleanup()
    }
  },
)

test('[web-item-embed/R3-S3] The titles of the view and of the frame, in their languages', async () => {
  // given a title, content "ru", UI "en"
  const title = 'Разбор «Ёлки»: падежи'
  const titled = { ...APPS, title }
  const { rerender } = render(view(titled, 'ru'))

  // then a paragraph above the frame, no heading
  const paragraph = document.querySelector('p')!
  expect(paragraph.textContent).toBe(title)
  expect(paragraph.getAttribute('lang')).toBe('ru')
  expect(document.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull()
  expect(
    paragraph.compareDocumentPosition(frame()) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(frame().getAttribute('title')).toBe(title)
  expect(frame().getAttribute('lang')).toBe('ru')

  // and with an empty content language no `lang`
  rerender(view(titled, ''))
  expect(document.querySelector('p')!.hasAttribute('lang')).toBe(false)
  expect(frame().hasAttribute('lang')).toBe(false)

  // and with no title no paragraph, the frame named by the provider
  const untitled = [undefined, '', '   ', 5]
  for (const ui of ['en', 'ru']) {
    await i18next.changeLanguage(ui)
    for (const [content, name] of [
      [WORDWALL, 'Wordwall'],
      [APPS, 'LearningApps'],
    ] as const) {
      for (const value of untitled) {
        cleanup()
        render(view({ ...content, title: value }, 'ru'))
        expect(document.querySelector('p'), String(value)).toBeNull()
        expect(frame().getAttribute('title')).toBe(name)
        expect(frame().getAttribute('lang')).toBe(ui)
        expect(link().textContent).toBe(
          ui === 'en' ? 'Open in a new tab' : 'Открыть в новой вкладке',
        )
      }
    }
  }
})

test('[web-item-embed/R3-S4] The placeholder stands until the frame loads, and only a new address makes a new frame', () => {
  // given a titled game, when the View is shown
  const { rerender } = render(view(WORDWALL))

  // then a decorative placeholder under the iframe, the iframe not hidden
  const first = frame()
  const held = placeholder()!
  expect(held.textContent).toBe('')
  const icon = render(<TEmbedIcon />, {
    container: document.createElement('div'),
  }).container
  expect(held.innerHTML).toBe(icon.innerHTML)
  expect(held.nextElementSibling).toBe(first)
  expect(first.hasAttribute('hidden')).toBe(false)
  expect(link()).not.toBeNull()

  // and after the first `load` it is gone
  fireEvent.load(first)
  expect(placeholder()).toBeNull()

  // and a new title keeps the iframe
  rerender(view({ ...WORDWALL, title: 'Past perfect' }))
  expect(frame()).toBe(first)
  expect(first.getAttribute('title')).toBe('Past perfect')
  expect(placeholder()).toBeNull()

  // and another game is a new iframe with the placeholder again
  rerender(view({ ...WORDWALL, embedId: 'f'.repeat(32) }))
  expect(frame()).not.toBe(first)
  expect(frames()).toHaveLength(1)
  expect(placeholder()).not.toBeNull()
})

const UNUSABLE: unknown[] = [
  {},
  null,
  5,
  { provider: 'wordwall', title: 'T' },
  { embedId: HEX, title: 'T' },
  { provider: 'miro', embedId: HEX, title: 'T' },
  { provider: 'miro', embedId: 'pn9r7abc5', title: 'T' },
  ...[
    '',
    'a'.repeat(31),
    'a'.repeat(33),
    HEX.toUpperCase(),
    'pn9r7abc5',
    5,
  ].map((embedId) => ({ provider: 'wordwall', embedId, title: 'T' })),
  ...['abc', 'a'.repeat(33), 'abcd&x=1', 'abcd/efg', 'abcd?x', 12345].map(
    (embedId) => ({ provider: 'learningapps', embedId, title: 'T' }),
  ),
]

test.each(EVERY)(
  '[web-item-embed/R3-S5] No usable game shows only a muted line, content "$lang", UI $ui',
  async ({ lang, ui }) => {
    await i18next.changeLanguage(ui)
    const line =
      ui === 'en'
        ? 'The game appears here once the address is recognised.'
        : 'Игра появится здесь, когда адрес будет распознан.'
    for (const content of UNUSABLE) {
      // when
      const { container } = render(view(content, lang))

      // then the line only, in the UI language
      const paragraph = container.querySelector('p')!
      expect(container.children, JSON.stringify(content)).toHaveLength(1)
      expect(container.textContent).toBe(line)
      expect(paragraph.getAttribute('lang')).toBe(ui)
      expect(paragraph.className).toMatch(/empty/)
      expect(container.querySelector('iframe, a')).toBeNull()
      cleanup()
    }
  },
)
