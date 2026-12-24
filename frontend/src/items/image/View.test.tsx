import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test } from 'vitest'
import '../../i18n'
import en from '../../i18n/en.json'
import type { ImageContent } from './project'
import { ImageView } from './View'

// The View of an image item (web-item-image R3). jsdom loads no image: `load` and `error` are
// fired by the test. The sizes, the lazy load and the focus ring are browser tests.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const F1 = '2f6c1c1e-6b0e-4a3b-9d8e-0a1b2c3d4e5f'
const URL1 = `/api/media/${F1}`

const view = (content: unknown, lang = 'en') => (
  <ImageView content={content as ImageContent} lang={lang} />
)
const image = () => document.querySelector('img')!
const link = (name: RegExp | string) => screen.getByRole('link', { name })

test.each([
  {
    ui: 'en',
    lang: 'en',
    content: {
      url: URL1,
      caption: 'A red bus',
      alt: 'A red double-decker bus',
    },
    open: 'Open full size',
    suffix: '(opens in a new tab)',
  },
  {
    // the unit tests read the Russian copy with a plain space after a one-letter word
    ui: 'ru',
    lang: 'ru',
    content: { url: URL1, caption: 'Ёлка', alt: 'Ёлка у дома' },
    open: 'Открыть в полном размере',
    suffix: '(откроется в новой вкладке)',
  },
  {
    // a Russian course seen by a teacher whose UI is English: each text in its own language
    ui: 'en',
    lang: 'ru',
    content: { url: URL1, caption: 'Ёлка', alt: 'Ёлка у дома' },
    open: 'Open full size',
    suffix: '(opens in a new tab)',
  },
])(
  '[web-item-image/R3-S1] The View shows the image, the caption and the link, UI $ui, content $lang',
  async ({ ui, lang, content, open, suffix }) => {
    // given the content, when the View is rendered
    await i18next.changeLanguage(ui)
    render(view(content, lang))

    // then one figure holds the image and the figcaption in the content language
    const figures = document.querySelectorAll('figure')
    expect(figures).toHaveLength(1)
    const figure = figures[0]
    const img = image()
    expect(figure.contains(img)).toBe(true)
    expect(img.getAttribute('src')).toBe(URL1)
    expect(img.getAttribute('alt')).toBe(content.alt)
    expect(img.getAttribute('loading')).toBe('lazy')
    expect(img.getAttribute('decoding')).toBe('async')
    const caption = figure.querySelector('figcaption')!
    expect(caption.textContent).toBe(content.caption)
    expect(caption.getAttribute('lang')).toBe(lang)

    // and after the figure the native link in the UI language
    const anchor = link(`${open} ${suffix}`)
    expect(anchor.getAttribute('href')).toBe(URL1)
    expect(anchor.getAttribute('target')).toBe('_blank')
    expect(anchor.getAttribute('rel')).toBe('noopener noreferrer')
    expect(anchor.getAttribute('lang')).toBe(ui)
    expect(figure.contains(anchor)).toBe(false)
    expect(anchor.firstChild?.textContent).toBe(open)
    expect(anchor.textContent).toBe(`${open} ${suffix}`)
    expect(anchor.querySelector('span')?.textContent).toBe(suffix)
    // the visible name is "Open full size" only: the suffix is visually hidden
    expect(anchor.querySelector('span')?.className).toMatch(/visuallyHidden/)

    // and the order is image, caption, link
    const before = Node.DOCUMENT_POSITION_FOLLOWING
    expect(img.compareDocumentPosition(caption)).toBe(before)
    expect(caption.compareDocumentPosition(anchor)).toBe(before)
  },
)

test('[web-item-image/R3-S4] The alt text and the caption are optional', () => {
  // given a content with the url only
  const { rerender } = render(view({ url: URL1 }))
  // then the image has an empty alt, there is no figcaption and the link is there
  expect(image().getAttribute('alt')).toBe('')
  expect(document.querySelector('figcaption')).toBeNull()
  expect(link(/Open full size/)).toBeTruthy()

  // and with a caption only, the alt is empty, not the caption
  rerender(view({ url: URL1, caption: 'Only caption' }))
  expect(image().getAttribute('alt')).toBe('')
  expect(document.querySelector('figcaption')?.textContent).toBe('Only caption')
  expect(link(/Open full size/)).toBeTruthy()

  // and with an alt text only, there is no figcaption
  rerender(view({ url: URL1, alt: 'Only alt' }))
  expect(image().getAttribute('alt')).toBe('Only alt')
  expect(document.querySelector('figcaption')).toBeNull()
  expect(link(/Open full size/)).toBeTruthy()
})

test.each([null, undefined, 'text', 42, [], {}, { url: 5 }, { url: null }])(
  '[web-item-image/R3-S4] The View never throws on %j and shows the muted line',
  (content) => {
    render(view(content))
    expect(screen.getByText(en.items.image.previewEmpty)).toBeTruthy()
    expect(document.querySelector('figure')).toBeNull()
    expect(document.querySelector('img')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  },
)

test('[web-item-image/R3-S5] A failed load shows the alt text, the message and "Try again"', async () => {
  // given a content with an alt text, in a Russian course seen in English
  render(view({ url: URL1, alt: 'Ёлка у дома', caption: 'Ёлка' }, 'ru'))
  expect(screen.queryByRole('alert')).toBeNull()

  // when the load fails
  fireEvent.error(image())

  // then the alt text stays in the frame in the content language, the message is one alert
  // in the UI language, "Try again" is a button, and the caption and the link stay
  const alt = screen.getByText('Ёлка у дома', { selector: 'p' })
  expect(alt.getAttribute('lang')).toBe('ru')
  const alert = screen.getByRole('alert')
  expect(alert.textContent).toContain(en.items.image.loadFailed)
  expect(alert.closest('[lang]')?.getAttribute('lang')).toBe('en')
  expect(screen.getAllByRole('alert')).toHaveLength(1)
  expect(screen.getByRole('button', { name: en.ui.tryAgain })).toBeTruthy()
  expect(document.querySelector('figcaption')?.textContent).toBe('Ёлка')
  expect(link(/Open full size/)).toBeTruthy()
})

test('[web-item-image/R3-S6] "Try again" mounts the image anew and focus goes to the link on success', () => {
  // given a failed image
  render(view({ url: URL1, caption: 'A red bus' }))
  const first = image()
  fireEvent.error(first)
  const retry = screen.getByRole('button', { name: en.ui.tryAgain })
  retry.focus()

  // when "Try again" is pressed
  fireEvent.click(retry)

  // then a new image element is mounted, the button keeps its label and focus and ignores a
  // second press
  const second = image()
  expect(second).not.toBe(first)
  expect(second.getAttribute('src')).toBe(URL1)
  expect(retry.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(retry)
  fireEvent.click(retry)
  expect(image()).toBe(second)

  // and a failure of the retry leaves the message and the button, focus on the button
  fireEvent.error(second)
  const again = screen.getByRole('button', { name: en.ui.tryAgain })
  expect(again.getAttribute('aria-disabled')).not.toBe('true')
  expect(screen.getByRole('alert')).toBeTruthy()
  expect(document.activeElement).toBe(again)

  // and on success the message and the button go, the image shows, focus is on the link
  fireEvent.click(again)
  fireEvent.load(image())
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByRole('button', { name: en.ui.tryAgain })).toBeNull()
  expect(document.activeElement).toBe(link(/Open full size/))
})

test('[web-item-image/R3-S6] A retry that loads after the person moved focus leaves focus where it is', () => {
  // given a failed image and a retry pending
  render(
    <>
      {view({ url: URL1, caption: 'A red bus' })}
      <button type="button">Elsewhere</button>
    </>,
  )
  fireEvent.error(image())
  const retry = screen.getByRole('button', { name: en.ui.tryAgain })
  retry.focus()
  fireEvent.click(retry)

  // when the person moves focus to another control and the retry then loads
  const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
  elsewhere.focus()
  fireEvent.load(image())

  // then the image shows and focus stays on that control, not on the link
  expect(screen.queryByRole('button', { name: en.ui.tryAgain })).toBeNull()
  expect(document.activeElement).toBe(elsewhere)
})
