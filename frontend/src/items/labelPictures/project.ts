import { isBlank } from '../isBlank'

export type LabelPicturesMode = 'type' | 'pick' | 'drag'

export type LabelPicturesPayload = {
  mode?: unknown
  pictures?: unknown
  extraLabels?: unknown
}

// The content of a picture labels item for a student: the pictures that have a file, in the
// stored order, with no label next to any of them (web-item-label-pictures R3).
export type LabelPicturesContent = {
  mode: LabelPicturesMode
  pictures: { url: string; alt?: string }[]
}

export const mediaUrl = (mediaId: string) => `/api/media/${mediaId}`

export const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

export const textOf = (value: unknown) =>
  typeof value === 'string' ? value : ''

export const modeOf = (value: unknown): LabelPicturesMode =>
  value === 'pick' || value === 'drag' ? value : 'type'

// Total over `null` and unknown data.
export function project(
  payload: LabelPicturesPayload | null,
): LabelPicturesContent {
  const { mode, pictures } = objectOf(payload)
  const list = Array.isArray(pictures) ? pictures : []
  return {
    mode: modeOf(mode),
    pictures: list.flatMap((picture) => {
      const { mediaId, alt } = objectOf(picture)
      if (textOf(mediaId) === '') return []
      const url = mediaUrl(textOf(mediaId))
      return isBlank(textOf(alt)) ? [{ url }] : [{ url, alt: textOf(alt) }]
    }),
  }
}
