import { catalogueRowOf } from '../catalogue'
import type { ItemTypeEntry } from '../registry'
import { VideoEditor } from './Editor'
import {
  outlineText,
  project,
  type VideoContent,
  type VideoPayload,
} from './project'
import { VideoView } from './View'

const VIDEO = catalogueRowOf('video')

export const videoEntry: ItemTypeEntry<VideoPayload, VideoContent> = {
  code: VIDEO.code,
  names: VIDEO.names,
  icon: VIDEO.icon,
  // No valid payload exists before an address is given: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({ url: '' }),
  outlineText,
  Editor: VideoEditor,
  project,
  View: VideoView,
}
