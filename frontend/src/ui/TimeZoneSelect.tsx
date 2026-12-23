import { useId, useMemo, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { orderedZones, zoneHint, zoneLabel, zoneMatcher } from '../zoneText'
import field from './Field.module.css'
import { SearchIcon } from './icons'
import { LiveStatus } from './LiveStatus'
import searchField from './SearchField.module.css'
import { Select } from './Select'
import styles from './TimeZoneSelect.module.css'

// The time zone field of a form: a search input that filters the native select under it, in
// one group named by the label. The value is the IANA id (web-client R2).
export function TimeZoneSelect({
  label,
  value,
  onChange,
  zones,
  error,
  required,
  disabled,
  inputRef,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  // The ids to offer, in any order.
  zones: string[]
  error?: string
  required?: boolean
  disabled?: boolean
  // Lets a form move the focus to the select.
  inputRef?: Ref<HTMLSelectElement>
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const id = useId()
  const searchId = `${id}-search`
  const selectId = `${id}-select`
  const resultId = `${id}-result`
  const [query, setQuery] = useState('')
  // The status region joins the page when the search is first used, so that a form where
  // nobody searches keeps its single status region.
  const [announces, setAnnounces] = useState(false)

  const ordered = useMemo(() => orderedZones(zones, lang), [zones, lang])
  const labels = useMemo(
    () => Object.fromEntries(ordered.map((zone) => [zone.id, zoneLabel(zone)])),
    [ordered],
  )
  const searching = query.trim() !== ''
  const matches = ordered.filter(zoneMatcher(query, lang))
  const matched = new Set(matches.map((zone) => zone.id))
  // The chosen zone stays an option whatever the search says.
  const options = ordered
    .map((zone) => zone.id)
    .filter((zone) => zone === value || matched.has(zone))
  const chosen = ordered.find((zone) => zone.id === value)

  // What the search found: shown under the input and announced.
  let result = ''
  if (searching) {
    result =
      matches.length === 0
        ? t('timeZone.noMatches')
        : t('timeZone.matches', { count: matches.length })
  }

  return (
    <fieldset className={styles.group}>
      <legend className={`${styles.legend} ${field.label}`}>{label}</legend>
      <div className={styles.parts}>
        <div className={`${field.field} ${field.flush}`}>
          <label htmlFor={searchId}>{t('timeZone.search')}</label>
          <div className={field.selectWrap}>
            <input
              id={searchId}
              name="timeZoneSearch"
              type="search"
              autoComplete="off"
              className={`${field.input} ${field.selectWithIcon} ${searchField.input} ${styles.search}`}
              value={query}
              disabled={disabled}
              aria-controls={selectId}
              aria-describedby={searching ? resultId : undefined}
              onFocus={() => setAnnounces(true)}
              onChange={(event) => setQuery(event.target.value)}
              // Enter in a search field would submit the whole form.
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                }
              }}
            />
            <span
              className={`${field.selectIcon} ${styles.icon}`}
              aria-hidden="true"
            >
              <SearchIcon />
            </span>
          </div>
          {searching ? (
            <p id={resultId} className={field.hint}>
              {result}
            </p>
          ) : null}
        </div>
        <Select
          id={selectId}
          label={label}
          hideLabel
          flush
          value={value}
          onChange={onChange}
          options={options}
          labels={labels}
          hint={chosen ? zoneHint(chosen) : undefined}
          error={error}
          required={required}
          disabled={disabled}
          inputRef={inputRef}
        />
      </div>
      {announces ? <LiveStatus message={result} /> : null}
    </fieldset>
  )
}
