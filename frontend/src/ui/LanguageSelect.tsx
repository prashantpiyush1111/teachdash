import { useEffect, useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { useLanguages, type Languages } from '../api/useLanguages'
import { ErrorWithRetry } from './ErrorWithRetry'
import { focusUnmoved } from './focusUnmoved'
import { Select } from './Select'

type LanguageSelectProps = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  required?: boolean
  ariaRequired?: boolean
  disabled?: boolean
  inputRef?: RefObject<HTMLSelectElement | null>
  // The select's hint, and the id of a hint shown by another select that describes this one.
  hint?: string
  hintId?: string
  describedBy?: string
  // A first option with this label that chooses no language (the value is '').
  noneLabel?: string
  // A load shared with other selects (from `useLanguages`); the form shows its error once.
  languages?: Languages
}

// Without `languages` the select loads its own list and shows its error and "Try again".
export function LanguageSelect(props: LanguageSelectProps) {
  return props.languages ? (
    <LanguageSelectView {...props} languages={props.languages} />
  ) : (
    <OwnLanguageSelect {...props} />
  )
}

function OwnLanguageSelect(props: LanguageSelectProps) {
  const languages = useLanguages()
  const ownRef = useRef<HTMLSelectElement>(null)
  return (
    <LanguageSelectView
      {...props}
      inputRef={props.inputRef ?? ownRef}
      languages={languages}
      showError
    />
  )
}

// The retry banner of a shared load, for the form to show once. It stays mounted once the
// list has loaded, to hand the focus of its "Try again" to `selectRef`.
export function LanguagesError({
  languages,
  selectRef,
}: {
  languages: Languages
  selectRef?: RefObject<HTMLSelectElement | null>
}) {
  const { t } = useTranslation()
  const pressed = useRef(false)
  const { failed } = languages

  useEffect(() => {
    if (failed || !pressed.current) return
    pressed.current = false
    const select = selectRef?.current
    // The button has left the page. In a dialog its focus may be left on the dialog frame.
    if (
      focusUnmoved(null) ||
      document.activeElement === select?.closest('dialog')
    ) {
      select?.focus()
    }
  }, [failed, selectRef])

  return failed ? (
    <ErrorWithRetry
      message={t('languages.loadFailed')}
      onRetry={() => {
        pressed.current = true
        languages.retry()
      }}
      busy={languages.retrying}
      retryVariant="secondary"
    />
  ) : null
}

function LanguageSelectView({
  label,
  value,
  onChange,
  error,
  required,
  ariaRequired,
  disabled,
  inputRef,
  hint,
  hintId,
  describedBy,
  noneLabel,
  languages,
  showError,
}: LanguageSelectProps & { languages: Languages; showError?: boolean }) {
  const { t, i18n } = useTranslation()
  const { codes } = languages

  // The stored value is always offered, even when the list lacks it or failed.
  const known =
    value === '' || codes.includes(value) ? codes : [...codes, value]
  const labels: Record<string, string> = {}
  for (const code of known) {
    labels[code] = t(`languages.${code}`, { defaultValue: code })
  }
  // In the order of the shown names; "None" stays first.
  const sorted = [...known].sort((a, b) =>
    labels[a].localeCompare(labels[b], i18n.language),
  )
  const options = noneLabel === undefined ? sorted : ['', ...sorted]
  if (noneLabel !== undefined) {
    labels[''] = noneLabel
  }

  return (
    <>
      <Select
        label={label}
        value={value}
        onChange={onChange}
        options={options}
        labels={labels}
        placeholder={
          value === '' && noneLabel === undefined
            ? t('languages.choose')
            : undefined
        }
        error={error}
        required={required}
        ariaRequired={ariaRequired}
        disabled={disabled}
        inputRef={inputRef}
        hint={hint}
        hintId={hintId}
        describedBy={describedBy}
      />
      {showError ? (
        <LanguagesError languages={languages} selectRef={inputRef} />
      ) : null}
    </>
  )
}
