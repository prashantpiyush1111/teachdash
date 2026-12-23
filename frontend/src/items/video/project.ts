import i18n from '../../i18n'
import { isBlank } from '../isBlank'
import { firstLine } from '../text'
import { parseYoutubeUrl } from './youtube'

// The payload of a video item (item-video R1): the address as typed by the teacher and an
// optional title.
export type VideoPayload = { url: string; title?: string }

// The student's content (item-video R1-S8): no url, and no key for an absent value.
export type VideoContent = {
  provider: 'youtube'
  videoId?: string
  startSeconds?: number
  title?: string
}

const fieldOf = (payload: unknown, name: 'url' | 'title'): unknown =>
  typeof payload === 'object' && payload !== null
    ? (payload as Record<string, unknown>)[name]
    : undefined

// The student's content as the backend computes it, total over any payload; the address is
// read as stored, with no trim (web-item-video R3-S6, R3-S7).
export function project(payload: unknown): VideoContent {
  const url = fieldOf(payload, 'url')
  const title = fieldOf(payload, 'title')
  return {
    provider: 'youtube',
    ...(typeof url === 'string' ? parseYoutubeUrl(url) : undefined),
    ...(typeof title === 'string' && !isBlank(title) ? { title } : {}),
  }
}

// The text of the outline row: the first line of the video's title, else "YouTube video"
// (web-item-video R4-S4).
export function outlineText(payload: unknown): string {
  const title = fieldOf(payload, 'title')
  return (
    firstLine(typeof title === 'string' ? title : undefined) ||
    i18n.t('items.video.outline')
  )
}
