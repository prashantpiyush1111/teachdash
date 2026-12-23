import { cleanup, render, screen, within } from '@testing-library/react'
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
