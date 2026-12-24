import { catalogueRowOf } from '../catalogue'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { ImageEditor } from './Editor'
import { ImageFrame } from './ImageFrame'
import {
  outlineText,
  project,
  type ImageContent,
  type ImagePayload,
} from './project'

// The View is a placeholder until the student's view is built (web-item-image R3).
function ImageView({ content, lang }: ViewProps<ImageContent, unknown>) {
  if (content.url === undefined) return null
  return (
    <figure lang={lang || undefined}>
      <ImageFrame url={content.url} alt={content.alt} lazy />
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
