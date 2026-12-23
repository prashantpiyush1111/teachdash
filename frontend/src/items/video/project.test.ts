import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { outlineText, project } from './project'
import { ACCEPTED, ID, OUTER_SPACE, REFUSED, WATCH, YOUTUBE } from './testUrls'

// `project` and `outlineText` of the video type (web-item-video R3-S6, R3-S7, R4-S4) against the
// tables of item-video R1-S8, R1-S9 and R2-S4 to R2-S8.

afterEach(async () => {
  await i18next.changeLanguage('en')
})

test('[web-item-video/R3-S6] `project` follows the backend student view for every accepted url and start time', () => {
  // given the payloads of item-video/R1-S8
  const forms: Array<[string, string]> = [
    [`${WATCH}&si=x&list=PL1`, ID],
    [`https://youtube.com/watch?feature=share&v=${ID}`, ID],
    [`https://m.youtube.com/watch?v=${ID}`, ID],
    [`HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`, ID],
    ['https://youtu.be/jNQXAC9IVRw?si=abc', 'jNQXAC9IVRw'],
    [`${YOUTUBE}/shorts/aBc-_123XyZ`, 'aBc-_123XyZ'],
    [`${YOUTUBE}/embed/${ID}`, ID],
    [`https://www.youtube-nocookie.com/embed/${ID}`, ID],
    [`https://youtube-nocookie.com/embed/${ID}`, ID],
    [`${YOUTUBE}/live/${ID}#t=5`, ID],
  ]
  for (const [url, videoId] of forms) {
    // when / then
    expect(project({ url, title: 'Clip' }), url).toStrictEqual({
      provider: 'youtube',
      videoId,
      title: 'Clip',
    })
  }
  expect(project({ url: `https://youtu.be/${ID}` })).toStrictEqual({
    provider: 'youtube',
    videoId: ID,
  })

  // and those of item-video/R1-S9
  const starts: Array<[string, number]> = [
    ['&start=90', 90],
    ['&t=90', 90],
    ['&t=90s', 90],
    ['&t=1m30s', 90],
    ['&t=1h2m3s', 3723],
    ['&t=359999', 359999],
    ['&start=10&t=20', 10],
    ['&t=1h', 3600],
    ['&t=2m', 120],
    ['&t=1h30s', 3630],
    ['&t=1m60s', 120],
    ['&start=0&t=45', 45],
    ['&start=abc&t=1m30s', 90],
    ['&t=10&t=20', 10],
  ]
  for (const [query, startSeconds] of starts) {
    expect(project({ url: WATCH + query }), query).toStrictEqual({
      provider: 'youtube',
      videoId: ID,
      startSeconds,
    })
  }
  expect(project({ url: `https://youtu.be/${ID}?t=45` }).startSeconds).toBe(45)
  const ignored = [
    '&t=0',
    '&start=0',
    '&t=0m0s',
    '&t=0s',
    '&t=360000',
    '&t=',
    '&t=abc',
    '&t=1x',
    '&t=-5',
    '&t=+90',
    '&t=1.5',
    '&t=30s1m',
    '&t=1m1m',
    '&t=١٢',
    '&T=90',
    '&%74=90',
    '&t=1H',
    '&t=abc&t=20',
    '&t=1h2m3s4',
    '&start=0&start=30',
    '&t=99999999999999999999',
    '#t=90',
  ]
  for (const query of ignored) {
    expect(project({ url: WATCH + query }), query).toStrictEqual({
      provider: 'youtube',
      videoId: ID,
    })
  }

  // and the payloads of item-video/R1-S10
  expect(
    project({ url: `${WATCH}&start=90`, title: 'Past simple' }),
  ).toStrictEqual({
    provider: 'youtube',
    videoId: ID,
    startSeconds: 90,
    title: 'Past simple',
  })
  expect(
    project({ url: 'https://youtu.be/jNQXAC9IVRw', title: null }),
  ).toStrictEqual({ provider: 'youtube', videoId: 'jNQXAC9IVRw' })
})

test('[web-item-video/R3-S7] `project` gives no video for what the backend refuses and never throws', () => {
  // given the accepted urls of item-video/R2-S4
  for (const [url, videoId] of ACCEPTED) {
    expect(project({ url }).videoId, url).toBe(videoId)
  }

  // and those of item-video/R2-S5 to R2-S8, and one over 2000 characters
  const refused = [
    ...REFUSED,
    ...OUTER_SPACE,
    // over 2000 characters
    `${WATCH}&si=`.padEnd(2001, 'a'),
    '',
  ]
  const none = { provider: 'youtube' }
  for (const url of refused) {
    expect(project({ url }), JSON.stringify(url)).toStrictEqual(none)
  }
  // at the limit the address is still read
  expect(project({ url: `${WATCH}&si=`.padEnd(2000, 'a') }).videoId).toBe(ID)

  // and unknown shapes
  for (const payload of [{}, null, undefined, [], 5, { url: 5 }]) {
    expect(project(payload), JSON.stringify(payload)).toStrictEqual(none)
  }
  // a blank or non-string title gives no `title` key
  for (const title of ['', '   ', null, 5]) {
    expect(project({ url: WATCH, title }), String(title)).toStrictEqual({
      provider: 'youtube',
      videoId: ID,
    })
  }
})

test.each([
  { ui: 'en', fallback: 'YouTube video' },
  { ui: 'ru', fallback: 'Видео на\u00a0YouTube' },
])(
  '[web-item-video/R4-S4] `outlineText` gives the video title or "YouTube video", UI language $ui',
  async ({ ui, fallback }) => {
    // given
    await i18next.changeLanguage(ui)

    // when / then
    expect(outlineText({ title: 'Past simple' })).toBe('Past simple')
    expect(outlineText({ title: '\n\nsecond line' })).toBe('second line')
    for (const payload of [
      { url: WATCH },
      { title: '  ' },
      { title: 5 },
      {},
      null,
    ]) {
      expect(outlineText(payload), JSON.stringify(payload)).toBe(fallback)
    }
  },
)
