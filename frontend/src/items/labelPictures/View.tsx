import { useTranslation } from 'react-i18next'
import type { ViewProps } from '../registry'
import { PictureFrame } from './PictureFrame'
import type { LabelPicturesContent } from './project'
import styles from './View.module.css'

// The pictures of a picture labels item as students see them (web-item-label-pictures R3). Each
// is named by its alt text or "Picture n", never by its label. The UI strings carry the UI
// language, since the box around the View has the course's.
export function LabelPicturesView({
  content,
  lang,
}: ViewProps<LabelPicturesContent, unknown>) {
  const { t, i18n } = useTranslation()
  const ui = i18n.resolvedLanguage ?? i18n.language
  const format = new Intl.NumberFormat(i18n.language)
  if (content.pictures.length === 0) {
    return (
      <p className={styles.empty} lang={ui}>
        {t('items.labelPictures.view.empty')}
      </p>
    )
  }
  return (
    <ul className={styles.pictures}>
      {content.pictures.map((picture, index) => (
        <li key={index}>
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
        </li>
      ))}
    </ul>
  )
}
