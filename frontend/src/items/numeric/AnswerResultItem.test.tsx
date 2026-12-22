import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import i18n from '../../i18n'
import { AnswerResultItem } from '../../ui/AnswerResultItem'
import { ITEM_TYPES, ItemTypesContext } from '../registry'

// The numeric rows on the teacher's results page (web-item-numeric R6-S9, the component part):
// `AnswerResultItem` over the application registry, with the course language and with `lang`
// `''` when the course read failed.

afterEach(async () => {
  cleanup()
  await i18n.changeLanguage('en')
})

const payload = {
  questions: [
    { text: 'Speed?', answer: '60', tolerance: '0.5', unit: 'km/h' },
    { text: '  ', answer: '1', tolerance: '0' },
    { text: 'Wheels?', answer: '4', tolerance: '0' },
  ],
}

function show(lang: string) {
  return render(
    <ItemTypesContext value={ITEM_TYPES}>
      <AnswerResultItem
        type="numeric"
        title={null}
        payload={payload}
        result="wrong"
        answer={['58', null, '5']}
        marks={['wrong', 'wrong', 'wrong']}
        acceptedAnswers={[['60 ± 0.5'], ['1'], ['4']]}
        lang={lang}
      />
    </ItemTypesContext>,
  )
}

test.each([
  { lang: 'en', attribute: 'en' },
  { lang: '', attribute: null },
])(
  '[web-item-numeric/R6-S9] The teacher sees the same rows by stored index, with lang "$lang"',
  ({ lang, attribute }) => {
    show(lang)
    const rows = screen.getAllByRole('listitem')
    // the blank question is left out, the others keep their stored index
    expect(rows.map((row) => row.textContent)).toEqual([
      'Not correctSpeed?Your answer: 58\u00a0km/hRight answer: 60 ± 0.5\u00a0km/h',
      'Not correctWheels?Your answer: 5Right answer: 4',
    ])
    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
    // every text of a row is a span with the content language, none when it is ''
    const own = rows.flatMap((row) =>
      Array.from(row.querySelectorAll('p span')),
    )
    expect(own.length).toBeGreaterThanOrEqual(6)
    for (const span of own) {
      expect(span.getAttribute('lang')).toBe(attribute)
    }
  },
)
