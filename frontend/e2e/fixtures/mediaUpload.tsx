import { createRoot, type Root } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import '../../src/styles/base.css'
import '../../src/styles/tokens.css'
import type { UploadedMedia } from '../../src/api/media'
import { prepareImage } from '../../src/media/prepareImage'
import {
  MediaUpload,
  type MediaEndpoint,
  type MediaKind,
} from '../../src/ui/MediaUpload'
import i18n from './fixtureI18n'
import styles from './mediaUploadFixture.module.css'

export type ControlConfig = {
  kind: MediaKind
  endpoint: MediaEndpoint
  pageWidePaste?: boolean
  label?: string
}

export type FixtureConfig = {
  controls: ControlConfig[]
  // A link, a text field and an editable element beside the controls, for paste and focus.
  extras?: boolean
}

// What the host callbacks were given, in order.
export type FixtureLog = {
  uploaded: Array<{ index: number; media: UploadedMedia }>
  busy: Array<{ index: number; busy: boolean }>
}

declare global {
  interface Window {
    prepareImage: typeof prepareImage
    renderFixture: (config: FixtureConfig) => void
    fixtureLog: FixtureLog
  }
}

let root: Root | undefined

function Fixture({ controls, extras }: FixtureConfig) {
  return (
    <main className={styles.page}>
      {controls.map((control, index) => (
        <MediaUpload
          key={index}
          {...control}
          onUploaded={(media) =>
            window.fixtureLog.uploaded.push({ index, media })
          }
          onBusyChange={(busy) => window.fixtureLog.busy.push({ index, busy })}
        />
      ))}
      {extras && (
        <div className={styles.extras}>
          <p>Text outside the zone</p>
          <a href="#elsewhere">A link</a>
          <input type="text" aria-label="Other field" />
          <div
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-label="Editable"
          >
            Editable text
          </div>
        </div>
      )}
    </main>
  )
}

window.prepareImage = prepareImage
window.fixtureLog = { uploaded: [], busy: [] }
window.renderFixture = (config) => {
  root ??= createRoot(document.getElementById('fixture')!)
  root.render(
    <I18nextProvider i18n={i18n}>
      <Fixture {...config} />
    </I18nextProvider>,
  )
}
