import { isBlank } from '../isBlank'
import { MAX_URL_LENGTH } from './limits'

// The backend's scan of a YouTube video address (`UrlScan`, `HttpUrlValidator`,
// `YoutubeUrlParser`, item-video R2) ported as a plain string scan. `new URL()` is not used: it
// drops default ports, strips tabs, maps fullwidth hosts and decodes `%76`, so it accepts what
// the backend refuses.

export type YoutubeVideo = { videoId: string; startSeconds?: number }

const WATCH_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com']
const NOCOOKIE_HOSTS = ['youtube-nocookie.com', 'www.youtube-nocookie.com']
const RESERVED_IDS = ['videoseries', 'live_stream']
const MAX_START_SECONDS = 359999

// A backslash, a control or format character, or a space of any kind (every Java
// `Character.isWhitespace` character is one of these).
const FORBIDDEN = /[\\\p{Cc}\p{Cf}\p{Z}]/u

// ASCII letters only, so that no other letter (U+017F, U+212A) ever matches one.
const asciiLower = (text: string): string =>
  text.replace(/[A-Z]/g, (letter) => letter.toLowerCase())

type Parameter = { name: string; value: string }

function parametersOf(query: string): Parameter[] {
  return query
    .split('&')
    .filter((pair) => pair !== '')
    .map((pair) => {
      const at = pair.indexOf('=')
      return at < 0
        ? { name: pair, value: '' }
        : { name: pair.slice(0, at), value: pair.slice(at + 1) }
    })
}

export function scan(url: string) {
  if (FORBIDDEN.test(url)) return undefined
  const scheme = ['https://', 'http://'].find(
    (prefix) => asciiLower(url.slice(0, prefix.length)) === prefix,
  )
  if (scheme === undefined) return undefined
  const [authority] = url.slice(scheme.length).split(/[/?#]/, 1)
  const host = asciiLower(authority)
  if (host.includes('@') || host.includes(':')) return undefined
  const [rest] = url.slice(scheme.length + authority.length).split('#', 1)
  const at = rest.indexOf('?')
  return {
    host,
    path: at < 0 ? rest : rest.slice(0, at),
    parameters: parametersOf(at < 0 ? '' : rest.slice(at + 1)),
  }
}

const after = (path: string, prefix: string): string | undefined =>
  path.startsWith(prefix) ? path.slice(prefix.length) : undefined

function videoIdOf(
  host: string,
  path: string,
  parameters: readonly Parameter[],
): string | undefined {
  if (WATCH_HOSTS.includes(host)) {
    if (path === '/watch') {
      const found = parameters.filter(({ name }) => name === 'v')
      return found.length === 1 ? found[0].value : undefined
    }
    return (
      after(path, '/shorts/') ?? after(path, '/embed/') ?? after(path, '/live/')
    )
  }
  if (NOCOOKIE_HOSTS.includes(host)) return after(path, '/embed/')
  return host === 'youtu.be' ? after(path, '/') : undefined
}

export const isVideoId = (id: unknown): id is string =>
  typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id)

// Digits only, or h, m and s groups in this order; undefined when the value is ignored.
function secondsOf(value: string | undefined): number | undefined {
  if (!value) return undefined
  const plain = /^\d{1,6}$/.test(value)
  const groups = /^(?:(\d{1,6})h)?(?:(\d{1,6})m)?(?:(\d{1,6})s)?$/.exec(value)
  if (!plain && !groups) return undefined
  const [, hours = 0, minutes = 0, seconds = 0] = groups ?? []
  const total = plain
    ? Number(value)
    : Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)
  return total >= 1 && total <= MAX_START_SECONDS ? total : undefined
}

// The video an address names, or undefined when it is not one YouTube video. The address is
// read as given: the caller trims it if it has to.
export function parseYoutubeUrl(url: string): YoutubeVideo | undefined {
  if (isBlank(url) || url.length > MAX_URL_LENGTH) return undefined
  const scanned = scan(url)
  if (!scanned) return undefined
  const { host, path, parameters } = scanned
  const videoId = videoIdOf(host, path, parameters)
  if (!isVideoId(videoId) || RESERVED_IDS.includes(videoId)) return undefined
  // The first `start`; if it is absent or ignored, the first `t`.
  const first = (name: string) =>
    parameters.find((parameter) => parameter.name === name)?.value
  const startSeconds = secondsOf(first('start')) ?? secondsOf(first('t'))
  return startSeconds === undefined ? { videoId } : { videoId, startSeconds }
}
