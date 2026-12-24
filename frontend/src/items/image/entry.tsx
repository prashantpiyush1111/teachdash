import { catalogueRowOf } from '../catalogue'
import type { EditorProps, ItemTypeEntry, ViewProps } from '../registry'
import {
  outlineText,
  project,
  type ImageContent,
  type ImagePayload,
} from './project'

// The Editor and the View are placeholders until the upload, the fields and the student's view
// are built (web-item-image R1 and R3).
function ImageEditor(props: EditorProps<ImagePayload>) {
  void props
  return null
}

function ImageView({ content, lang }: ViewProps<ImageContent, unknown>) {
  if (content.url === undefined) return null
  return (
    <figure lang={lang || undefined}>
      <img src={content.url} alt={content.alt ?? ''} />
      {content.caption !== undefined && (
        <figcaption>{content.caption}</figcaption>
      )}
    </figure>
  )
}

const IMAGE = catalogueRowOf('image')

export const imageEntry: ItemTypeEntry<ImagePayload, ImageContent> = {
  code: IMAGE.code,
  names: IMAGE.names,
  icon: IMAGE.icon,
  // No valid payload exists before a file is uploaded: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({}),
  // The Editor's first control takes the focus of a draft, so a paste on the page reaches the
  // upload control (web-content-items R15-S9).
  draftFocus: 'editor',
  outlineText,
  Editor: ImageEditor,
  project,
  View: ImageView,
}
