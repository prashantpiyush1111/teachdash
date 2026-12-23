import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'
import { project } from './project'
import { LabelPicturesView } from './View'

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

test.each([
  { ui: 'en', bundle: en },
  { ui: 'ru', bundle: ru },
])(
  '[web-item-label-pictures/R3-S4] No accessible name gives a label away, $ui',
  async ({ ui, bundle }) => {
    await i18next.changeLanguage(ui)
    const labels = ['zebra', 'walrus', 'ferry']
    const name = (number: number) =>
      bundle.items.labelPictures.view.pictureName.replace(
        '{{number}}',
        String(number),
      )
    for (const mode of ['type', 'pick', 'drag']) {
      cleanup()
      render(
        <LabelPicturesView
          content={project({
            mode,
            pictures: [
              { mediaId: 'm1', label: labels[0], alt: 'A striped animal' },
              { mediaId: 'm2', label: labels[1] },
            ],
            extraLabels: [labels[2]],
          })}
          lang="en"
        />,
      )
      expect(screen.getByRole('img', { name: 'A striped animal' })).toBeTruthy()
      expect(screen.getByRole('img', { name: name(2) })).toBeTruthy()
      // every control under the pictures: inputs, selects and empty drop buttons
      const cells = within(
        screen.getByRole('img', { name: name(2) }).closest('ul')!,
      )
      const named = new RegExp(labels.join('|'))
      for (const role of ['img', 'textbox', 'combobox', 'button'] as const) {
        expect(cells.queryAllByRole(role, { name: named })).toEqual([])
      }
    }
  },
)

// The drag mode in a box of a Russian course, as every surface puts it. Three pictures; the
// labels are those of the pictures and the extra ones.
function renderDrag(labels = ['zebra', 'walrus', 'ferry'], extra = ['heron']) {
  const content = project({
    mode: 'drag',
    pictures: labels.map((label, at) => ({ mediaId: `m${at}`, label })),
    extraLabels: extra,
  })
  render(
    <div lang="ru">
      <LabelPicturesView content={content} lang="ru" />
    </div>,
  )
  return content.labels!
}

const view = () => en.items.labelPictures.view
const filled = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce(
    (all, [name, value]) => all.replace(`{{${name}}}`, String(value)),
    text,
  )
const bank = () => within(screen.getByRole('list', { name: view().bankName }))
const bankTexts = () =>
  screen.queryByRole('list', { name: view().bankName })
    ? bank()
        .getAllByRole('button')
        .map((button) => button.textContent)
    : []
const label = (text: string, at = 0) =>
  bank().getAllByRole('button', { name: text })[at]
// The button under the picture of the number, empty or filled.
const drop = (number: number) =>
  screen.getAllByRole('img')[number - 1].closest('li')!.querySelector('button')!
const dropName = (number: number) => drop(number).getAttribute('aria-label')
const said = () => screen.getByRole('status').textContent
const pressed = () =>
  bank()
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
const langOf = (element: Element) =>
  element.closest('[lang]')?.getAttribute('lang')

test.each([
  { ui: 'en', bundle: en },
  { ui: 'ru', bundle: ru },
])(
  '[web-item-label-pictures/R4-S1] The starting view, $ui',
  async ({ ui, bundle }) => {
    await i18next.changeLanguage(ui)
    const labels = renderDrag()
    const copy = bundle.items.labelPictures.view
    const hint = screen.getByText(copy.hint)
    expect(langOf(hint)).toBe(ui)
    const list = screen.getByRole('list', { name: copy.bankName })
    expect(langOf(screen.getByText(copy.bankName))).toBe(ui)
    const words = within(list).getAllByRole('button')
    expect(words.map((word) => word.textContent)).toEqual(labels)
    expect(words).toHaveLength(4)
    for (const word of words) {
      expect(word.tagName).toBe('BUTTON')
      expect(langOf(within(word).getByText(word.textContent!))).toBe('ru')
    }
    for (const number of [1, 2, 3]) {
      const button = screen.getByRole<HTMLButtonElement>('button', {
        name: filled(copy.targetFor, { number }),
      })
      expect(button).toBe(drop(number))
      expect(button.textContent).toBe(copy.target)
      expect(button.disabled).toBe(true)
      expect(langOf(button)).toBe(ui)
      const image = screen.getByRole('img', {
        name: filled(copy.pictureName, { number }),
      })
      expect(langOf(image)).toBe(ui)
    }
    const again = screen.getByRole<HTMLButtonElement>('button', {
      name: copy.startAgain,
    })
    expect(again.disabled).toBe(true)
    expect(again.className).toContain('quiet')
    expect(langOf(again)).toBe(ui)
    expect(langOf(screen.getByRole('status'))).toBe(ui)
  },
)

test('[web-item-label-pictures/R4-S2] Selecting, moving and dropping a selection', () => {
  const [first, second] = renderDrag()
  const enabled = () => [1, 2, 3].map((number) => !drop(number).disabled)
  fireEvent.click(label(first))
  expect(pressed()).toEqual([label(first)])
  expect(said()).toBe(filled(view().live.selected, { label: first }))
  expect(enabled()).toEqual([true, true, true])
  fireEvent.click(label(second))
  expect(pressed()).toEqual([label(second)])
  expect(enabled()).toEqual([true, true, true])
  fireEvent.click(label(second))
  expect(pressed()).toEqual([])
  expect(label(second).getAttribute('aria-pressed')).toBe('false')
  expect(said()).toBe(filled(view().live.unselected, { label: second }))
  expect(enabled()).toEqual([false, false, false])
})

test('[web-item-label-pictures/R4-S3] Putting a label on a picture', () => {
  const [a, b, c, d] = renderDrag()
  fireEvent.click(label(b))
  fireEvent.click(drop(2))
  expect(bankTexts()).toEqual([a, c, d])
  expect(drop(2).textContent).toBe(b)
  expect(dropName(2)).toBe(filled(view().placedFor, { label: b, number: 2 }))
  expect(pressed()).toEqual([])
  expect(said()).toBe(filled(view().live.placed, { label: b, number: 2 }))
  // the label that took its place
  expect(document.activeElement).toBe(label(c))
  // the last of the list: the one before
  fireEvent.click(label(d))
  fireEvent.click(drop(1))
  expect(document.activeElement).toBe(label(c))
  expect(said()).not.toContain(view().live.allPlaced)
  fireEvent.click(label(a))
  fireEvent.click(drop(3))
  expect(said()).toBe(
    `${filled(view().live.placed, { label: a, number: 3 })} ${view().live.allPlaced}`,
  )

  // with the list emptied, focus stays on the filled button
  cleanup()
  const labels = renderDrag(['zebra', 'walrus', 'ferry'], [])
  labels.forEach((text, at) => {
    fireEvent.click(label(text))
    fireEvent.click(drop(at + 1))
  })
  expect(document.activeElement).toBe(drop(3))
})

test('[web-item-label-pictures/R4-S4] Taking a label back', () => {
  const [a, b] = renderDrag()
  fireEvent.click(label(a))
  fireEvent.click(drop(1))
  fireEvent.click(drop(1))
  expect(bankTexts()).toContain(a)
  expect(dropName(1)).toBe(filled(view().targetFor, { number: 1 }))
  expect(said()).toBe(filled(view().live.taken, { label: a, number: 1 }))
  expect(document.activeElement).toBe(label(a))

  // with another label selected
  fireEvent.click(label(a))
  fireEvent.click(drop(1))
  fireEvent.click(label(b))
  drop(1).focus()
  fireEvent.click(drop(1))
  expect(said()).toBe(filled(view().live.taken, { label: a, number: 1 }))
  expect(pressed()).toEqual([label(b)])
  expect(document.activeElement).toBe(drop(1))
  expect(drop(1).textContent).toBe(view().target)
  fireEvent.click(drop(1))
  expect(drop(1).textContent).toBe(b)
  expect(bankTexts()).toContain(a)
})

test.each([
  { ui: 'en', bundle: en },
  { ui: 'ru', bundle: ru },
])(
  '[web-item-label-pictures/R4-S5] All labels placed, and "Start again", $ui',
  async ({ ui, bundle }) => {
    await i18next.changeLanguage(ui)
    const copy = bundle.items.labelPictures.view
    const labels = renderDrag(['zebra', 'walrus', 'ferry'], [])
    const list = () => screen.queryByRole('list', { name: copy.bankName })
    const word = (text: string) =>
      within(list()!).getByRole('button', { name: text })
    const again = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: copy.startAgain })
    labels.forEach((text, at) => {
      fireEvent.click(word(text))
      fireEvent.click(drop(at + 1))
    })
    expect(list()).toBeNull()
    expect(screen.getByText(copy.bankEmpty)).toBeTruthy()
    fireEvent.click(again())
    expect(
      within(list()!)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(labels)
    for (const number of [1, 2, 3]) {
      expect(drop(number).textContent).toBe(copy.target)
      expect(drop(number).disabled).toBe(true)
    }
    expect(document.activeElement).toBe(word(labels[0]))
    expect(said()).toBe(copy.live.reset)
    expect(again().disabled).toBe(true)

    // "Start again" also drops a selection
    fireEvent.click(word(labels[0]))
    fireEvent.click(drop(1))
    fireEvent.click(word(labels[1]))
    fireEvent.click(again())
    expect(word(labels[1]).getAttribute('aria-pressed')).toBe('false')
  },
)

test('[web-item-label-pictures/R4-S6] Equal labels in the preview stay apart', () => {
  renderDrag(['cat', 'cat', 'ferry'], [])
  fireEvent.click(label('cat', 0))
  const first = said()
  expect(pressed()).toEqual([label('cat', 0)])
  // the same words again are announced again
  fireEvent.click(label('cat', 1))
  expect(pressed()).toEqual([label('cat', 1)])
  expect(said()).toBe(`${first}\u00a0`)
  fireEvent.click(drop(1))
  expect(bankTexts().filter((text) => text === 'cat')).toHaveLength(1)
  fireEvent.click(label('cat'))
  fireEvent.click(drop(2))
  expect([drop(1).textContent, drop(2).textContent]).toEqual(['cat', 'cat'])
  expect(bankTexts()).toEqual(['ferry'])
})
