import { cleanup, fireEvent, render } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import type { VideoContent } from './project'
import { VideoView } from './View'

// The View of a video item (web-item-video R3). jsdom loads no iframe: `load` is fired by the
// test. The layout (R3-S8) and the held or aborted request (R3-S4) are browser tests.

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const ID = 'dQw4w9WgXcQ'
const EMBED = `https://www.youtube-nocookie.com/embed/${ID}`
const PLAIN: VideoContent = { provider: 'youtube', videoId: ID }
const STARTED: VideoContent = { ...PLAIN, startSeconds: 90 }
const MIXES = ['en', 'ru'].flatMap((lang) =>
  ['en', 'ru'].map((ui) => ({ lang, ui })),
)
const EVERY = [...MIXES, { lang: '', ui: 'en' }, { lang: '', ui: 'ru' }]

const view = (content: unknown, lang = 'en') => (
  <VideoView content={content as VideoContent} lang={lang} />
)
const frames = () => Array.from(document.querySelectorAll('iframe'))
const frame = () => document.querySelector('iframe')!
const link = () => document.querySelector('a')!
const placeholder = () =>
  document.querySelector('[aria-hidden="true"]:has(svg)')

test('[web-item-video/R3-S1] The iframe has exactly these attributes', () => {
  // given a start time, when the View is shown
  const { rerender } = render(view(STARTED))

  // then
  expect(frames()).toHaveLength(1)
  const attributes = Object.fromEntries(
    Array.from(frame().attributes)
      .filter(({ name }) => !['class', 'title', 'lang'].includes(name))
      .map(({ name, value }) => [name, value]),
  )
  expect(attributes).toEqual({
    src: `${EMBED}?start=90`,
    loading: 'lazy',
    sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups',
    allow: 'encrypted-media; picture-in-picture; fullscreen',
    allowfullscreen: '',
    referrerpolicy: 'strict-origin-when-cross-origin',
  })

  // and with no start, or one that is not a positive integer
  for (const startSeconds of [undefined, '90', 0, -1, 1.5]) {
    rerender(view({ ...PLAIN, startSeconds }))
    expect(frame().getAttribute('src'), String(startSeconds)).toBe(EMBED)
    expect(link().getAttribute('href'), String(startSeconds)).toBe(
      `https://www.youtube.com/watch?v=${ID}`,
    )
  }
})

test.each(EVERY)(
  '[web-item-video/R3-S2] The link to YouTube is always there, content "$lang", UI $ui',
  async ({ lang, ui }) => {
    await i18next.changeLanguage(ui)
    const [text, suffix] =
      ui === 'en'
        ? ['Watch on YouTube', '(opens in a new tab)']
        : ['Смотреть на\u00a0YouTube', i18next.t('content.opensInNewTab')]
    for (const [content, href] of [
      [STARTED, `https://www.youtube.com/watch?v=${ID}&t=90s`],
      [PLAIN, `https://www.youtube.com/watch?v=${ID}`],
    ] as const) {
      // when the View is shown
      render(view(content, lang))

      // then, before and after `load`
      for (const loaded of [false, true]) {
        if (loaded) fireEvent.load(frame())
        const anchor = link()
        expect(anchor.textContent).toBe(`${text} ${suffix}`)
        expect(anchor.getAttribute('href')).toBe(href)
        expect(anchor.getAttribute('target')).toBe('_blank')
        expect(anchor.getAttribute('rel')).toBe('noopener noreferrer')
        expect(anchor.getAttribute('lang')).toBe(ui)
        expect(anchor.querySelector('svg, img')).toBeNull()
        const hidden = anchor.querySelector('span')!
        expect(hidden.textContent!.trim()).toBe(suffix)
        expect(hidden.className).toMatch(/visuallyHidden/)
        expect(
          frame().compareDocumentPosition(anchor) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
      }
      cleanup()
    }
  },
)

test('[web-item-video/R3-S3] The titles of the view and of the frame, in their languages', async () => {
  // given a title, content "ru", UI "en"
  const title = 'Разбор «Ёлки»: падежи'
  const titled = { ...PLAIN, title }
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

  // and with no title no paragraph, the frame named in the UI language
  for (const [ui, name] of [
    ['en', 'YouTube video'],
    ['ru', 'Видео на\u00a0YouTube'],
  ]) {
    cleanup()
    await i18next.changeLanguage(ui)
    render(view(PLAIN, 'ru'))
    expect(document.querySelector('p')).toBeNull()
    expect(frame().getAttribute('title')).toBe(name)
    expect(frame().getAttribute('lang')).toBe(ui)
  }
})

test('[web-item-video/R3-S4] The placeholder stands until the frame loads, and only a new address makes a new frame', () => {
  // given a titled video, when the View is shown
  const content = { ...PLAIN, title: 'Past simple' }
  const { rerender } = render(view(content))

  // then a decorative placeholder under the iframe, the iframe not hidden
  const first = frame()
  const held = placeholder()!
  expect(held.textContent).toBe('')
  expect(held.nextElementSibling).toBe(first)
  expect(first.hasAttribute('hidden')).toBe(false)
  expect(link()).not.toBeNull()

  // and after `load` it is gone
  fireEvent.load(first)
  expect(placeholder()).toBeNull()

  // and a new title keeps the same element
  rerender(view({ ...content, title: 'Past perfect' }))
  expect(frame()).toBe(first)
  expect(first.getAttribute('title')).toBe('Past perfect')
  expect(placeholder()).toBeNull()

  // and a new start, then a new id, gives a new element with the placeholder again
  rerender(view({ ...content, startSeconds: 30 }))
  const second = frame()
  expect(second).not.toBe(first)
  expect(first.isConnected).toBe(false)
  expect(placeholder()).not.toBeNull()
  fireEvent.load(second)
  rerender(view({ ...content, startSeconds: 30, videoId: 'jNQXAC9IVRw' }))
  expect(frame()).not.toBe(second)
  expect(placeholder()).not.toBeNull()
})

test.each(EVERY)(
  '[web-item-video/R3-S5] No valid video shows only a muted line, content "$lang", UI $ui',
  async ({ lang, ui }) => {
    await i18next.changeLanguage(ui)
    const rest = { provider: 'youtube', title: 'Clip', startSeconds: 90 }
    const contents = [
      {},
      null,
      5,
      rest,
      ...[
        '',
        'dQw4w9WgXc',
        'dQw4w9WgXcQQ',
        'dQw4w9WgX/Q',
        'dQw4w9WgX?Q',
        5,
      ].map((videoId) => ({ ...rest, videoId })),
    ]
    for (const content of contents) {
      // when the View is shown
      const { container } = render(view(content, lang))

      // then the line alone, in the UI language
      expect(container.children, JSON.stringify(content)).toHaveLength(1)
      const line = container.querySelector('p')!
      expect(line.textContent).toBe(
        ui === 'en'
          ? 'The video appears here once the address is recognised.'
          : 'Видео появится здесь, когда адрес будет распознан.',
      )
      expect(line.getAttribute('lang')).toBe(ui)
      expect(container.querySelector('iframe, a')).toBeNull()
      expect(container.textContent).not.toContain('Clip')
      cleanup()
    }
  },
)
