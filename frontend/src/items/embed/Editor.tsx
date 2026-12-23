import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { LiveStatus } from '../../ui/LiveStatus'
import { TextInput } from '../../ui/TextInput'
import { useDebouncedCallback } from '../../ui/useDebouncedCallback'
import type { EditorProps, PayloadErrors } from '../registry'
import { embedErrors, embedMessage, type EmbedField } from './messages'
import { parseEmbedUrl, type EmbedProvider } from './parse'
import { PROVIDER_NAMES, type EmbedPayload } from './project'

// The pause after the last edit of the address before the recognised line is announced.
const ANNOUNCE_DELAY_MS = 1000

const fieldsFrom = (
  payload: EmbedPayload | null | undefined,
): EmbedPayload => ({
  url: typeof payload?.url === 'string' ? payload.url : '',
  title: typeof payload?.title === 'string' ? payload.title : '',
})

// The payload as it is sent (design.md decision 4): the address trimmed, the title as typed.
const sentOf = ({ url, title }: EmbedPayload): EmbedPayload => ({
  url: url.trim(),
  title,
})

const providerOf = (url: string) => parseEmbedUrl(url.trim())?.provider

// The embed Editor: the address of a game and the activity title (web-item-embed R1, R2). It
// holds the two typed texts and emits `{url, title}` on each change, never on mount; the fields
// are re-derived from the payload only when the payload no longer matches them by their sent
// form (Discard, "Load saved version"), so typed spaces and the caret stay.
export function EmbedEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<EmbedPayload>) {
  const { t, i18n } = useTranslation()
  const [typed, setTyped] = useState(() => fieldsFrom(payload))
  // The provider whose line the status region holds, and how often the payload reset the
  // fields.
  const [announced, setAnnounced] = useState<EmbedProvider>()
  const [resets, setResets] = useState(0)
  // The errors for which the address has been edited: its message is shown for newer ones only.
  const [editedFor, setEditedFor] = useState<PayloadErrors>()

  // Resync during the render, as React advises for state derived from a prop.
  const derived = fieldsFrom(payload)
  if (!jsonEqual(sentOf(derived), sentOf(typed))) {
    setTyped(derived)
    setAnnounced(undefined)
    setResets(resets + 1)
  }

  const latest = useRef(typed)
  useLayoutEffect(() => {
    latest.current = typed
  })
  useEffect(() => {
    registerCheck(() => embedErrors(sentOf(latest.current)))
    return () => registerCheck(null)
  }, [registerCheck])

  // The provider the next announcement is compared with: the last one written to the status,
  // or the one at mount or at a reset.
  const [atMount] = useState(() => providerOf(typed.url))
  const baseline = useRef(atMount)
  const { schedule, cancel } = useDebouncedCallback(
    (provider: EmbedProvider) => {
      baseline.current = provider
      setAnnounced(provider)
    },
    ANNOUNCE_DELAY_MS,
  )
  // A reset is not an edit: nothing is announced for it.
  useLayoutEffect(() => {
    if (resets === 0) return
    cancel()
    baseline.current = providerOf(latest.current.url)
  }, [resets, cancel])

  function announce(provider: EmbedProvider | undefined) {
    cancel()
    if (provider === undefined) {
      baseline.current = undefined
      setAnnounced(undefined)
    } else if (provider !== baseline.current) {
      schedule(provider)
    }
  }

  function edit(next: EmbedPayload) {
    latest.current = next
    setTyped(next)
    onChange(sentOf(next))
  }

  const recognised = (provider: EmbedProvider) =>
    t('items.embed.recognised', { provider: PROVIDER_NAMES[provider] })

  const messageOf = (field: EmbedField) => {
    const message = embedMessage(errors, field)
    if (message === undefined || !i18n.exists(message.key)) return undefined
    const format = new Intl.NumberFormat(i18n.language)
    const { max } = message.values
    return t(message.key, max === undefined ? {} : { max: format.format(max) })
  }

  const provider = providerOf(typed.url)
  const note = t('items.embed.note')

  return (
    <>
      <TextInput
        label={t('items.embed.urlLabel')}
        value={typed.url}
        hint={
          provider
            ? `${recognised(provider)}. ${note}`
            : `${t('items.embed.urlHint')} ${note}`
        }
        error={editedFor === errors ? undefined : messageOf('url')}
        inputMode="url"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(url) => {
          setEditedFor(errors)
          announce(providerOf(url))
          edit({ ...latest.current, url })
        }}
      />
      <TextInput
        label={t('items.embed.titleLabel')}
        value={typed.title}
        lang={lang}
        error={messageOf('title')}
        onChange={(title) => edit({ ...latest.current, title })}
      />
      <LiveStatus message={announced ? recognised(announced) : ''} />
    </>
  )
}
