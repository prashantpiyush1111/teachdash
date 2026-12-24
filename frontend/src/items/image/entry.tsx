import { catalogueRowOf } from '../catalogue'
import type { ItemTypeEntry } from '../registry'
import { ImageEditor } from './Editor'
import {
  outlineText,
  project,
  type ImageContent,
  type ImagePayload,
} from './project'
import { ImageView } from './View'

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
