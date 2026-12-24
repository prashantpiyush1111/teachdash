import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UploadedMedia } from '../../api/media'
import { jsonEqual } from '../../pages/useItemDraft'
import { Button } from '../../ui/Button'
import buttonStyles from '../../ui/Button.module.css'
import { FieldErrors } from '../../ui/FieldErrors'
import { LiveStatus } from '../../ui/LiveStatus'
import { MediaUpload } from '../../ui/MediaUpload'
import { TextArea } from '../../ui/TextArea'
import { isBlank } from '../isBlank'
import type { EditorProps } from '../registry'
import { nextStatus } from '../reorder/status'
import { ImageFrame } from './ImageFrame'
import { imageErrors, imageMessages, type Message } from './messages'
import { mediaUrl, type ImagePayload } from './project'
import styles from './Editor.module.css'

type Fields = { mediaId: string; caption: string; alt: string }

const stringOf = (value: unknown) => (typeof value === 'string' ? value : '')

// The three strings of a payload, "" for what is missing or not a string.
function fieldsOf(payload: unknown): Fields {
  const { mediaId, caption, alt } = (
    typeof payload === 'object' && payload !== null ? payload : {}
  ) as Record<string, unknown>
  return {
    mediaId: stringOf(mediaId),
    caption: stringOf(caption),
    alt: stringOf(alt),
  }
}

// What the Editor emits (design.md decision 4): `mediaId` once a file exists, the texts as
// typed and never trimmed, and none that is blank.
function payloadOf({ mediaId, caption, alt }: Fields): ImagePayload {
  return {
    ...(mediaId === '' ? {} : { mediaId }),
    ...(isBlank(caption) ? {} : { caption }),
    ...(isBlank(alt) ? {} : { alt }),
  }
}

// Where focus goes once the next render has put the control there.
type Pending = 'choose' | 'replace' | null

// The Image Editor (web-item-image R1): the upload area first (the control, or "Replace image"
// with the image under it), then Caption and Alt text. It holds the three strings and emits on a
// change only, never on mount; `onBusy` is called from the upload control's handlers and from
// "Keep the current image" only, never from an effect. The strings are derived from the payload
// again only when it differs from what they would send (Discard, "Load saved version"); the
// pane mounts the Editor anew for each of those, which aborts a running upload.
export function ImageEditor({
  payload,
  onChange,
  lang,
  onBusy,
  errors,
  registerCheck,
}: EditorProps<ImagePayload>) {
  const { t, i18n } = useTranslation()
  const fileErrorId = useId()
  const [fields, setFields] = useState(() => fieldsOf(payload))
  const derived = fieldsOf(payload)
  if (!jsonEqual(payloadOf(derived), payloadOf(fields))) setFields(derived)
  // The upload control is open over an image that exists ("Replace image" was pressed).
  const [replacing, setReplacing] = useState(false)
  const [status, setStatus] = useState('')

  const latest = useRef(fields)
  useEffect(() => {
    latest.current = fields
  })
  useEffect(() => {
    registerCheck(() => imageErrors(latest.current.mediaId))
    return () => registerCheck(null)
  }, [registerCheck])
  // The set of errors whose message at the upload area a new file has removed.
  const [removed, setRemoved] = useState<typeof errors | null>(null)
  // Built once per set of errors (and UI language); a later edit changes nothing. A code with
  // no message of its own and none of `fieldErrors` marks nothing, so the footer banner says it.
  const shown = useMemo(() => {
    const text = (message: Message | undefined) =>
      message === undefined || !i18n.exists(message.key)
        ? undefined
        : t(message.key, {
            max: new Intl.NumberFormat(i18n.language).format(
              Number(message.values.max),
            ),
          })
    const placed = imageMessages(errors)
    return {
      mediaId: text(placed.mediaId),
      caption: text(placed.caption),
      alt: text(placed.alt),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors, i18n.language])
  const fileMessage = removed === errors ? undefined : shown.mediaId
  const area = useRef<HTMLDivElement>(null)
  const replaceButton = useRef<HTMLButtonElement>(null)
  const pending = useRef<Pending>(null)
  useEffect(() => {
    if (pending.current === 'choose') {
      const choose = area.current?.querySelector('button')
      if (choose === null || choose === undefined) return
      pending.current = null
      choose.focus()
    } else if (pending.current === 'replace') {
      if (replaceButton.current === null) return
      pending.current = null
      replaceButton.current.focus()
    }
  })

  function change(next: Fields) {
    latest.current = next
    setFields(next)
    onChange(payloadOf(next))
  }

  function uploaded(media: UploadedMedia) {
    // read before the control goes: the focus moves only when it would be lost
    const active = document.activeElement
    if (
      active === null ||
      active === document.body ||
      area.current?.contains(active)
    ) {
      pending.current = 'replace'
    }
    setRemoved(errors)
    setReplacing(false)
    setStatus((before) => nextStatus(before, t('items.image.uploaded')))
    change({ ...latest.current, mediaId: media.id })
  }

  const { mediaId, caption, alt } = fields
  const hasFile = mediaId !== ''
  const open = !hasFile || replacing
  const contentLang = lang || undefined

  return (
    <div className={styles.fields}>
      <div className={styles.file}>
        <div
          role="group"
          tabIndex={-1}
          aria-label={t('items.image.file')}
          aria-invalid={fileMessage === undefined ? undefined : true}
          aria-describedby={fileMessage === undefined ? undefined : fileErrorId}
          className={styles.upload}
          ref={area}
        >
          {open ? (
            <div className={styles.control}>
              <MediaUpload
                kind="image"
                endpoint="teacher"
                pageWidePaste
                label={t('items.image.file')}
                onBusyChange={onBusy}
                onUploaded={uploaded}
              />
            </div>
          ) : (
            <div className={buttonStyles.startEdge}>
              <Button
                variant="quiet"
                ref={replaceButton}
                onClick={() => {
                  pending.current = 'choose'
                  setReplacing(true)
                }}
              >
                {t('items.image.replace')}
              </Button>
            </div>
          )}
          {open && hasFile ? (
            <div className={buttonStyles.startEdge}>
              <Button
                variant="quiet"
                onClick={() => {
                  // the control's running upload ends with it, unreported
                  onBusy(false)
                  pending.current = 'replace'
                  setReplacing(false)
                }}
              >
                {t('items.image.keep')}
              </Button>
            </div>
          ) : null}
          <FieldErrors
            id={fileErrorId}
            messages={fileMessage === undefined ? [] : [fileMessage]}
          />
        </div>
        {hasFile ? (
          <ImageFrame
            capped
            url={mediaUrl(mediaId)}
            alt={isBlank(alt) ? undefined : alt}
            defaultAlt={t('items.image.editorAlt')}
            contentLang={contentLang}
            onRetried={() =>
              // "Try again" goes with the failure: focus moves to a named control
              (
                replaceButton.current ?? area.current?.querySelector('button')
              )?.focus()
            }
          />
        ) : null}
      </div>
      <TextArea
        flush
        rows={3}
        label={t('items.image.caption')}
        value={caption}
        error={shown.caption}
        lang={contentLang}
        onChange={(value) => change({ ...latest.current, caption: value })}
      />
      <TextArea
        flush
        rows={2}
        label={t('items.image.alt')}
        hint={t('items.image.altHint')}
        value={alt}
        error={shown.alt}
        lang={contentLang}
        onChange={(value) => change({ ...latest.current, alt: value })}
      />
      <LiveStatus message={status} />
    </div>
  )
}
