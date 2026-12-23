import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { LiveStatus } from '../../ui/LiveStatus'
import { TextInput } from '../../ui/TextInput'
import { useDebouncedCallback } from '../../ui/useDebouncedCallback'
import { isBlank } from '../isBlank'
import type { EditorProps, PayloadErrors } from '../registry'
import { videoErrors, videoMessage, type VideoField } from './messages'
import type { VideoPayload } from './project'
import { parseYoutubeUrl, type YoutubeVideo } from './youtube'

// The pause after the last edit of the address before the recognised line is announced.
const ANNOUNCE_DELAY_MS = 1000

// The two fields as typed.
type Typed = { url: string; title: string }

const fieldsFrom = (payload: VideoPayload | null | undefined): Typed => ({
  url: typeof payload?.url === 'string' ? payload.url : '',
  title: typeof payload?.title === 'string' ? payload.title : '',
})

// The payload as it is sent (design.md decision 2): the address trimmed, `title` only when it
// is not blank, and then as typed.
const sentOf = ({ url, title }: Typed): VideoPayload => ({
  url: url.trim(),
  ...(isBlank(title) ? {} : { title }),
})

const recognise = (url: string) => parseYoutubeUrl(url.trim())

const sameVideo = (a: YoutubeVideo, b: YoutubeVideo | undefined) =>
  a.videoId === b?.videoId && a.startSeconds === b.startSeconds

// m:ss, and h:mm:ss from an hour on.
function formatTime(total: number): string {
  const two = (value: number) => String(value).padStart(2, '0')
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = two(total % 60)
  return hours > 0
    ? `${hours}:${two(minutes)}:${seconds}`
    : `${minutes}:${seconds}`
}

// The video Editor: the YouTube address and the video's optional title (web-item-video R1,
// R2). It holds the two typed texts and emits `{url, title?}` on each change, never on mount;
// the fields are re-derived from the payload only when the payload no longer matches them by
// their sent form (Discard, "Load saved version"), so typed spaces and the caret stay.
export function VideoEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<VideoPayload>) {
  const { t, i18n } = useTranslation()
  const [typed, setTyped] = useState(() => fieldsFrom(payload))
  // The video whose line the status region holds, and how often the payload reset the fields.
  const [announced, setAnnounced] = useState<YoutubeVideo>()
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
    registerCheck(() => videoErrors(sentOf(latest.current)))
    return () => registerCheck(null)
  }, [registerCheck])

  // The video the next announcement is compared with: the last one written to the status, or
  // the one at mount or at a reset.
  const [atMount] = useState(() => recognise(typed.url))
  const baseline = useRef(atMount)
  const { schedule, cancel } = useDebouncedCallback((video: YoutubeVideo) => {
    baseline.current = video
    setAnnounced(video)
  }, ANNOUNCE_DELAY_MS)
  // A reset is not an edit: nothing is announced for it.
  useLayoutEffect(() => {
    if (resets === 0) return
    cancel()
    baseline.current = recognise(latest.current.url)
  }, [resets, cancel])

  function announce(video: YoutubeVideo | undefined) {
    cancel()
    if (video === undefined) {
      baseline.current = undefined
      setAnnounced(undefined)
    } else if (!sameVideo(video, baseline.current)) {
      schedule(video)
    }
  }

  function edit(next: Typed) {
    latest.current = next
    setTyped(next)
    onChange(sentOf(next))
  }

  const line = ({ videoId, startSeconds }: YoutubeVideo) =>
    startSeconds === undefined
      ? t('items.video.recognised', { id: videoId })
      : t('items.video.recognisedAt', {
          id: videoId,
          time: formatTime(startSeconds),
        })

  const messageOf = (field: VideoField) => {
    const message = videoMessage(errors, field)
    if (message === undefined || !i18n.exists(message.key)) return undefined
    const format = new Intl.NumberFormat(i18n.language)
    const { max } = message.values
    return t(message.key, max === undefined ? {} : { max: format.format(max) })
  }

  const video = recognise(typed.url)

  return (
    <>
      <TextInput
        label={t('items.video.urlLabel')}
        value={typed.url}
        hint={video ? line(video) : t('items.video.urlHint')}
        error={editedFor === errors ? undefined : messageOf('url')}
        inputMode="url"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(url) => {
          setEditedFor(errors)
          announce(recognise(url))
          edit({ ...latest.current, url })
        }}
      />
      <TextInput
        label={t('items.video.titleLabel')}
        value={typed.title}
        lang={lang}
        error={messageOf('title')}
        onChange={(title) => edit({ ...latest.current, title })}
      />
      <LiveStatus message={announced ? line(announced) : ''} />
    </>
  )
}
