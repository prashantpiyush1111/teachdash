import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TextArea } from '../../ui/TextArea'
import { AlertIcon } from '../../ui/icons'
import { jsonEqual } from '../../pages/useItemDraft'
import { parseGapMarkup, toMarkup } from '../gapFill/markup'
import { isBlank } from '../isBlank'
import { PlainText } from '../PlainText'
import type { EditorProps } from '../registry'
import { segmentsOf, typeOf } from '../segments'
import {
  MAX_ANSWER_LENGTH,
  MAX_EXTRA_LENGTH,
  MAX_EXTRA_WORDS,
  MAX_GAPS,
  MAX_TEXT_LENGTH,
} from './limits'
import { joinWords, splitWords } from './split'
import styles from './Editor.module.css'

export type WordBoxPayload = { segments: unknown[]; extraWords: string[] }

const FORM = 'word-box'

// The stored extra words as the Editor reads them: a missing, null or non-array `extraWords`
// reads as none and a non-string word is left out (web-item-word-box R2-S6).
function storedExtras(payload: unknown): string[] {
  const words =
    typeof payload === 'object' && payload !== null
      ? (payload as { extraWords?: unknown }).extraWords
      : undefined
  return Array.isArray(words)
    ? words.filter((word): word is string => typeof word === 'string')
    : []
}

// One word of the box as a chip: the text and whether it is over the limit of its kind.
type Chip = { text: string; over: boolean }

// The word box as the teacher sees it while typing: the answers of the gaps in gap order, then
// the extra words in line order; no sort, no shuffle (D2). A blank word shows no chip.
function chipsOf(segments: unknown[], extraWords: string[]): Chip[] {
  const chips: Chip[] = []
  for (const segment of segments) {
    if (typeOf(segment) !== 'gap') continue
    const answer = (segment as { answer?: unknown }).answer
    if (typeof answer === 'string' && !isBlank(answer)) {
      chips.push({ text: answer, over: answer.length > MAX_ANSWER_LENGTH })
    }
  }
  for (const word of extraWords) {
    if (!isBlank(word)) {
      chips.push({ text: word, over: word.length > MAX_EXTRA_LENGTH })
    }
  }
  return chips
}

// The word-box Editor (web-item-word-box R2): the markup text area with its hint and limits
// line, the extra words text area with its hint and count line, and the word box as read-only
// chips. It holds both typed texts itself and emits `{segments, extraWords}` on each change,
// never on mount. The stored extra words stay the emitted ones until the first edit of that
// field, so a word the cut cannot reproduce is not changed by a mount. The texts are re-derived
// from the payload only when the payload no longer matches what they emit (Discard, "Load saved
// version", another item), so the caret and the spacing stay while typing (R2-S4, R2-S6).
export function WordBoxEditor({
  payload,
  onChange,
  lang,
}: EditorProps<WordBoxPayload>) {
  const { t } = useTranslation()
  const countId = useId()
  const captionId = useId()
  const [text, setText] = useState(() => toMarkup(payload, FORM))
  const [extras, setExtras] = useState(() => joinWords(storedExtras(payload)))
  const [extraWords, setExtraWords] = useState(() => storedExtras(payload))
  const parsed = parseGapMarkup(text, FORM).segments

  // Resync during the render, as React advises for state derived from a prop.
  const stored = storedExtras(payload)
  if (
    !jsonEqual(
      { segments: segmentsOf(payload), extraWords: stored },
      { segments: parsed, extraWords },
    )
  ) {
    const derivedText = toMarkup(payload, FORM)
    if (derivedText !== text) setText(derivedText)
    const derivedExtras = joinWords(stored)
    if (derivedExtras !== extras) setExtras(derivedExtras)
    if (!jsonEqual(extraWords, stored)) setExtraWords(stored)
  }

  const gaps = parsed.filter((segment) => typeOf(segment) === 'gap').length
  const tooMany = extraWords.length > MAX_EXTRA_WORDS
  const chips = chipsOf(parsed, extraWords)

  return (
    <>
      <TextArea
        label={t('items.wordBox.label')}
        hint={t('items.wordBox.hint')}
        limits={t('items.wordBox.limits', {
          count: gaps,
          max: MAX_GAPS,
          answer: MAX_ANSWER_LENGTH,
          text: MAX_TEXT_LENGTH,
        })}
        value={text}
        lang={lang}
        onChange={(next) => {
          setText(next)
          onChange({
            segments: parseGapMarkup(next, FORM).segments,
            extraWords,
          })
        }}
      />
      <TextArea
        label={t('items.wordBox.extraLabel')}
        hint={t('items.wordBox.extraHint', { length: MAX_EXTRA_LENGTH })}
        rows={3}
        value={extras}
        lang={lang}
        describedBy={countId}
        onChange={(next) => {
          const words = splitWords(next)
          setExtras(next)
          setExtraWords(words)
          onChange({ segments: parsed, extraWords: words })
        }}
      >
        <p
          id={countId}
          className={`${styles.count} ${tooMany ? styles.over : ''}`}
        >
          {tooMany ? <AlertIcon size="small" /> : null}
          {t('items.wordBox.extraCount', {
            count: extraWords.length,
            max: MAX_EXTRA_WORDS,
          })}
        </p>
      </TextArea>
      <div className={styles.box}>
        <p id={captionId} className={styles.caption}>
          {t('items.wordBox.boxName')}
        </p>
        <p className={styles.note}>{t('items.wordBox.boxNote')}</p>
        {chips.length > 0 ? (
          <ul className={styles.chips} aria-labelledby={captionId} lang={lang}>
            {chips.map((chip, at) => (
              <li
                key={at}
                className={`${styles.chip} ${chip.over ? styles.chipOver : ''}`}
              >
                {chip.over ? <AlertIcon size="small" /> : null}
                <PlainText text={chip.text} />
                {chip.over ? (
                  <span className={styles.hidden}>
                    {t('items.wordBox.chipTooLong')}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.note}>{t('items.wordBox.boxEmpty')}</p>
        )}
      </div>
    </>
  )
}
