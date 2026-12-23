import { isBlank } from '../isBlank'
import { scan } from '../video/youtube'
import { MAX_URL_LENGTH } from './limits'

// The backend's `EmbedUrlParser` (item-embed R2) over the scan of the video type.

export type EmbedProvider = 'wordwall' | 'learningapps'
export type EmbedMatch = { provider: EmbedProvider; embedId: string }

const WORDWALL_HOSTS = ['wordwall.net', 'www.wordwall.net']
const LEARNINGAPPS_HOSTS = ['learningapps.org', 'www.learningapps.org']
// At most one language segment, such as "/ru" or "/pt-br", before "/embed/".
const WORDWALL_PATH = /^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/embed\/(.*)$/
const ID_PATTERNS: Record<EmbedProvider, RegExp> = {
  wordwall: /^[0-9a-f]{32}$/,
  learningapps: /^[A-Za-z0-9]{4,32}$/,
}

// Whether a provider and an embed id, of any type, are a game that can be framed.
export function isEmbedMatch(game: {
  provider?: unknown
  embedId?: unknown
}): game is EmbedMatch {
  const { provider, embedId } = game
  return (
    (provider === 'wordwall' || provider === 'learningapps') &&
    typeof embedId === 'string' &&
    ID_PATTERNS[provider].test(embedId)
  )
}

// The game an address names, or undefined when it is not one allowed embed. The address is
// read as given: the caller trims it if it has to.
export function parseEmbedUrl(url: string): EmbedMatch | undefined {
  if (isBlank(url) || url.length > MAX_URL_LENGTH) return undefined
  const scanned = scan(url)
  if (!scanned) return undefined
  const { host, path, parameters } = scanned
  let game: { provider?: EmbedProvider; embedId?: string } = {}
  if (WORDWALL_HOSTS.includes(host)) {
    game = { provider: 'wordwall', embedId: WORDWALL_PATH.exec(path)?.[1] }
  } else if (LEARNINGAPPS_HOSTS.includes(host) && path === '/watch') {
    const apps = parameters.filter(({ name }) => name === 'app')
    if (apps.length === 1) {
      game = { provider: 'learningapps', embedId: apps[0].value }
    }
  }
  return isEmbedMatch(game) ? game : undefined
}
