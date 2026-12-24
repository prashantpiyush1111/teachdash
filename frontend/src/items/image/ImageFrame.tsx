import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorWithRetry } from '../../ui/ErrorWithRetry'
import { focusUnmoved } from '../../ui/focusUnmoved'
import { icons } from '../../ui/icons'
import styles from './ImageFrame.module.css'

const PlaceholderIcon = icons.tImage

type Settled = 'loading' | 'loaded' | 'failed'

// The state of one URL: it starts again when the URL changes, and `attempt` remounts the `<img>`
// for a retry.
type State = {
  url: string | undefined
  attempt: number
  status: Settled
  retrying: boolean
}

// An image of the Image type (web-item-image R1, R3): the 4:3 frame with the muted picture icon
// until the file has loaded, then the image alone at its own ratio, never upscaled or cropped;
// when it cannot be loaded the frame stays, with the alt text inside when there is one, and
// under it the message and "Try again". The `<img>` is in the page from the start, laid over the
// frame and transparent (never `display: none`, which stops a lazy load). With no `url` nothing
// is drawn.
export function ImageFrame({
  url,
  alt,
  defaultAlt = '',
  contentLang,
  uiLang,
  capped,
  lazy,
  onRetried,
}: {
  url?: string
  // The alt text the teacher wrote: the `alt` of the image, and shown in the frame if the image
  // fails. Without it the image has `defaultAlt` and the frame shows the icon only.
  alt?: string
  defaultAlt?: string
  // The course's language (the alt text) and the UI language (the failure message), each only
  // when it is not that of the surroundings.
  contentLang?: string
  uiLang?: string
  // The Editor's thumbnail: at most `--thumbnail-width` wide.
  capped?: boolean
  lazy?: boolean
  // The retry loaded the file: the owner moves focus off "Try again", which then goes. Only
  // while focus has not been moved elsewhere by the person.
  onRetried?: () => void
}) {
  const { t } = useTranslation()
  const retryButton = useRef<HTMLButtonElement>(null)
  const [state, setState] = useState<State>({
    url,
    attempt: 0,
    status: 'loading',
    retrying: false,
  })
  let current = state
  if (state.url !== url) {
    current = { url, attempt: 0, status: 'loading', retrying: false }
    setState(current)
  }
  if (url === undefined) return null
  const { attempt, status, retrying } = current
  const loaded = status === 'loaded'
  const failed = status === 'failed'
  const hasAlt = alt !== undefined

  function settle(next: 'loaded' | 'failed') {
    setState((before) =>
      before.url === url && before.attempt === attempt
        ? { ...before, status: next, retrying: false }
        : before,
    )
    if (next === 'loaded' && retrying && focusUnmoved(retryButton.current)) {
      onRetried?.()
    }
  }

  return (
    <div className={capped ? `${styles.root} ${styles.capped}` : styles.root}>
      <div className={styles.media}>
        <div className={loaded ? styles.plain : styles.frame}>
          {loaded ? null : (
            <div className={styles.placeholder}>
              <PlaceholderIcon />
              {failed && hasAlt ? (
                <p className={styles.alt} lang={contentLang}>
                  {alt}
                </p>
              ) : null}
            </div>
          )}
          {failed && !retrying ? null : (
            <img
              key={attempt}
              className={loaded ? styles.loaded : styles.loading}
              src={url}
              alt={hasAlt ? alt : defaultAlt}
              lang={hasAlt ? contentLang : undefined}
              loading={lazy ? 'lazy' : undefined}
              decoding="async"
              onLoad={() => settle('loaded')}
              onError={() => settle('failed')}
            />
          )}
        </div>
      </div>
      {failed ? (
        <div lang={uiLang} data-image-failed>
          <ErrorWithRetry
            message={t('items.image.loadFailed')}
            retryVariant="secondary"
            busy={retrying}
            retryRef={retryButton}
            onRetry={() =>
              setState((before) => ({
                ...before,
                attempt: before.attempt + 1,
                retrying: true,
              }))
            }
          />
        </div>
      ) : null}
    </div>
  )
}
