import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import { isBlank } from '../isBlank'
import type { EditorProps } from '../registry'
import {
  linkErrors,
  MAX_LENGTH,
  messageKeys,
  type LinkField,
  type LinkFields,
} from './check'
import styles from './entry.module.css'

export type LinkPayload = { url: string; title: string; note?: string }

const stringOf = (value: unknown) => (typeof value === 'string' ? value : '')

// The three strings of a payload, "" for what is missing or not a string.
export function fieldsOf(payload: unknown): LinkFields {
  const { url, title, note } = (
    typeof payload === 'object' && payload !== null ? payload : {}
  ) as Record<string, unknown>
  return { url: stringOf(url), title: stringOf(title), note: stringOf(note) }
}

// The payload as it is sent: the strings as typed, with no `note` key while the note is blank.
export const payloadOf = ({ url, title, note }: LinkFields): LinkPayload => ({
  url,
  title,
  ...(isBlank(note) ? {} : { note }),
})

// The link Editor (web-item-link R1 and R2): the address, the title and the note, sent exactly
// as typed. It holds the three strings and emits on a change only, never on mount; they are
// derived from the payload again only when it differs from what they would send (Discard, "Load
// saved version"), so the caret and a blank note stay. The messages are built once, when the
// errors arrive, from the address of the Save press.
export function LinkEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<LinkPayload>) {
  const { t, i18n } = useTranslation()
  const [fields, setFields] = useState(() => fieldsOf(payload))
  const derived = fieldsOf(payload)
  if (!jsonEqual(payloadOf(derived), payloadOf(fields))) setFields(derived)

  const latest = useRef(fields)
  // The address as the last Save was pressed with it, which the message of its error names.
  const [pressed, setPressed] = useState(fields.url)
  useEffect(() => {
    latest.current = fields
  })
  useEffect(() => {
    registerCheck(() => {
      setPressed(latest.current.url)
      return linkErrors(latest.current)
    })
    return () => registerCheck(null)
  }, [registerCheck])

  // Built once per set of errors (and UI language); a later edit changes nothing (R2-S7). A
  // code with no message of its own and none of `fieldErrors` marks nothing, so the footer
  // banner says it (R2-S9).
  const shown = useMemo(() => {
    const message = (field: LinkField) => {
      const code = errors[`payload.${field}`]?.[0]
      if (code === undefined) return undefined
      const key = messageKeys(field, code, pressed).find((each) =>
        i18n.exists(each),
      )
      return key === undefined ? undefined : t(key, { max: MAX_LENGTH[field] })
    }
    return {
      url: message('url'),
      title: message('title'),
      note: message('note'),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors, i18n.language])

  function change(field: LinkField, value: string) {
    const next = { ...latest.current, [field]: value }
    latest.current = next
    setFields(next)
    onChange(payloadOf(next))
  }

  return (
    <div className={styles.fields}>
      <TextInput
        flush
        label={t('items.link.urlLabel')}
        hint={t('items.link.urlHint')}
        value={fields.url}
        inputMode="url"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        error={shown.url}
        onChange={(value) => change('url', value)}
      />
      <TextInput
        flush
        label={t('items.link.titleLabel')}
        value={fields.title}
        lang={lang || undefined}
        error={shown.title}
        onChange={(value) => change('title', value)}
      />
      <TextArea
        flush
        rows={3}
        label={t('items.link.noteLabel')}
        value={fields.note}
        lang={lang || undefined}
        error={shown.note}
        onChange={(value) => change('note', value)}
      />
    </div>
  )
}
