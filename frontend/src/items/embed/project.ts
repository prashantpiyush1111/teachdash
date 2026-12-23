import { isBlank } from '../isBlank'
import { firstLine } from '../text'
import { parseEmbedUrl, type EmbedMatch, type EmbedProvider } from './parse'

// The payload of an embed item (item-embed R1).
export type EmbedPayload = { url: string; title: string }

// The student's content (item-embed R1-S8): no url, and no key for an absent value.
export type EmbedContent = Partial<EmbedMatch> & { title?: string }

export const PROVIDER_NAMES: Record<EmbedProvider, string> = {
  wordwall: 'Wordwall',
  learningapps: 'LearningApps',
}

const fieldOf = (payload: unknown, name: 'url' | 'title'): unknown =>
  typeof payload === 'object' && payload !== null
    ? (payload as Record<string, unknown>)[name]
    : undefined

const gameOf = (payload: unknown): EmbedMatch | undefined => {
  const url = fieldOf(payload, 'url')
  return typeof url === 'string' ? parseEmbedUrl(url) : undefined
}

// The student's content as the backend computes it, total over any payload; the address is
// read as stored, with no trim (web-item-embed R3-S6, R3-S7).
export function project(payload: unknown): EmbedContent {
  const title = fieldOf(payload, 'title')
  return {
    ...gameOf(payload),
    ...(typeof title === 'string' && !isBlank(title) ? { title } : {}),
  }
}

// The text of the outline row: "<first line of the title> (<provider>)", or the one of the
// two there is (web-item-embed R4-S4).
export function outlineText(payload: unknown): string {
  const title = fieldOf(payload, 'title')
  const line = firstLine(typeof title === 'string' ? title : undefined)
  const game = gameOf(payload)
  if (!game) return line
  const provider = PROVIDER_NAMES[game.provider]
  return line ? `${line} (${provider})` : provider
}
