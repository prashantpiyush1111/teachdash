import { useState } from 'react'
import { icons } from '../../ui/icons'
import styles from './PictureFrame.module.css'

const PlaceholderIcon = icons.tImage

// A picture in a 4:3 frame, uncropped: the muted picture icon until it has loaded, and with it
// `failedText` when it cannot be loaded. With no `url` the frame stays empty. The frame has the
// same size in every state, and the state belongs to one URL.
export function PictureFrame({
  url,
  alt,
  altLang,
  failedText,
  textLang,
  lazy,
}: {
  url?: string
  alt: string
  // the language of `alt`, when it is not that of the surroundings
  altLang?: string
  failedText: string
  textLang?: string
  lazy?: boolean
}) {
  const [settled, setSettled] = useState<{ url: string; failed: boolean }>()
  const own = settled !== undefined && settled.url === url ? settled : undefined
  const loaded = own !== undefined && !own.failed
  return (
    <div className={styles.frame}>
      {loaded ? null : (
        <div className={styles.placeholder}>
          {own?.failed ? (
            // the picture is gone, its name stays; the text below is read on its own
            <span
              className={styles.named}
              role="img"
              aria-label={alt}
              lang={altLang}
            >
              <PlaceholderIcon />
            </span>
          ) : (
            <PlaceholderIcon />
          )}
          {own?.failed ? <p lang={textLang}>{failedText}</p> : null}
        </div>
      )}
      {url === undefined || own?.failed ? null : (
        <img
          key={url}
          className={loaded ? styles.picture : styles.loading}
          src={url}
          alt={alt}
          lang={altLang}
          loading={lazy ? 'lazy' : undefined}
          onLoad={() => setSettled({ url, failed: false })}
          onError={() => setSettled({ url, failed: true })}
        />
      )}
    </div>
  )
}
