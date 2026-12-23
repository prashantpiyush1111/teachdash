import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Select } from '../../ui/Select'
import { TextInput } from '../../ui/TextInput'
import type { ViewProps } from '../registry'
import { PictureFrame } from './PictureFrame'
import type { LabelPicturesContent } from './project'
import styles from './View.module.css'

// The view of a picture labels item as students see it (web-item-label-pictures R3). Each picture
// is named by its alt text or "Picture n", never by its label. The UI strings carry the UI
// language, since the box around the View has the course's. The answers are local: nothing is
// sent, and they start again when the mode, the pictures or the labels change.
export function LabelPicturesView({
  content,
  lang,
}: ViewProps<LabelPicturesContent, unknown>) {
  const { t, i18n } = useTranslation()
  const ui = i18n.resolvedLanguage ?? i18n.language
  const format = new Intl.NumberFormat(i18n.language)
  const labels = content.labels ?? []
  const key = JSON.stringify([
    content.mode,
    content.pictures.map((picture) => picture.url),
    labels,
  ])
  // The typed text, or the index of the picked label, by the picture's index.
  const [answers, setAnswers] = useState<{
    key: string
    values: Record<number, string>
  }>({ key, values: {} })
  if (answers.key !== key) setAnswers({ key, values: {} })
  const values = answers.key === key ? answers.values : {}
  const answer = (index: number, value: string) =>
    setAnswers({ key, values: { ...values, [index]: value } })

  if (content.pictures.length === 0) {
    return (
      <p className={styles.empty} lang={ui}>
        {t('items.labelPictures.view.empty')}
      </p>
    )
  }

  // The options are indexes, so a label is never looked up as a key of an object.
  const options = labels.map((_, at) => String(at))
  const optionTexts = Object.fromEntries([
    ['', t('items.labelPictures.view.choose')],
    ...labels.map((label, at) => [String(at), label]),
  ])
  const optionLangs = Object.fromEntries(
    lang ? options.map((option) => [option, lang]) : [],
  )

  const control = (index: number): ReactNode => {
    if (content.mode === 'drag') return null
    const label = t('items.labelPictures.view.answer', {
      number: format.format(index + 1),
    })
    return (
      <div lang={ui}>
        {content.mode === 'type' ? (
          <TextInput
            label={label}
            value={values[index] ?? ''}
            onChange={(value) => answer(index, value)}
            autoComplete="off"
            lang={lang || undefined}
            flush
          />
        ) : (
          <Select
            label={label}
            value={values[index] ?? ''}
            onChange={(value) => answer(index, value)}
            options={['', ...options]}
            labels={optionTexts}
            optionLang={optionLangs}
            flush
          />
        )}
      </div>
    )
  }

  return (
    <div className={styles.view}>
      <ul className={styles.pictures}>
        {content.pictures.map((picture, index) => (
          <li key={index} className={styles.cell}>
            <PictureFrame
              url={picture.url}
              alt={
                picture.alt ??
                t('items.labelPictures.view.pictureName', {
                  number: format.format(index + 1),
                })
              }
              altLang={picture.alt === undefined ? ui : lang || undefined}
              failedText={t('items.labelPictures.view.loadFailed')}
              textLang={ui}
              lazy
            />
            {control(index)}
          </li>
        ))}
      </ul>
    </div>
  )
}
