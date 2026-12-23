import { catalogueRowOf } from '../catalogue'
import type { ItemTypeEntry } from '../registry'
import { EmbedEditor } from './Editor'
import {
  outlineText,
  project,
  type EmbedContent,
  type EmbedPayload,
} from './project'
import { EmbedView } from './View'

const EMBED = catalogueRowOf('embed')

export const embedEntry: ItemTypeEntry<EmbedPayload, EmbedContent> = {
  code: EMBED.code,
  names: EMBED.names,
  icon: EMBED.icon,
  // No valid payload exists before an address is given: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({ url: '', title: '' }),
  outlineText,
  Editor: EmbedEditor,
  project,
  View: EmbedView,
}
