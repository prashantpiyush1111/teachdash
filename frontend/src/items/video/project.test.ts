import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { outlineText, project } from './project'

// `project` and `outlineText` of the video type (web-item-video R3-S6, R3-S7, R4-S4) against the
// tables of item-video R1-S8, R1-S9 and R2-S4 to R2-S8.

afterEach(async () => {
  await i18next.changeLanguage('en')
})

const ID = 'dQw4w9WgXcQ'
const WATCH = `https://www.youtube.com/watch?v=${ID}`
const YOUTUBE = 'https://www.youtube.com'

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
  const accepted: Array<[string, string]> = [
    [WATCH, ID],
    [`https://youtube.com/watch?v=${ID}`, ID],
    [`https://m.youtube.com/watch?v=${ID}`, ID],
    [`http://www.youtube.com/watch?v=${ID}`, ID],
    [`HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`, ID],
    [`https://YouTu.be/${ID}`, ID],
    [`https://youtu.be/${ID}?si=abc&t=30`, ID],
    [`${YOUTUBE}/watch?feature=share&v=${ID}&si=x&list=PL1&index=2&pp=y`, ID],
    [`${WATCH}#comments`, ID],
    [`${YOUTUBE}/shorts/aBc-_123XyZ`, 'aBc-_123XyZ'],
    [`${YOUTUBE}/embed/${ID}`, ID],
    [`https://www.youtube-nocookie.com/embed/${ID}`, ID],
    [`https://youtube-nocookie.com/embed/${ID}`, ID],
    [`${YOUTUBE}/live/${ID}`, ID],
  ]
  for (const [url, videoId] of accepted) {
    expect(project({ url }).videoId, url).toBe(videoId)
  }

  // and those of item-video/R2-S5 to R2-S8, and one over 2000 characters
  const refused = [
    // R2-S5
    `https://music.youtube.com/watch?v=${ID}`,
    `https://sub.youtube.com/watch?v=${ID}`,
    `https://youtube.com.evil.com/watch?v=${ID}`,
    `https://notyoutube.com/watch?v=${ID}`,
    `https://xyoutu.be/${ID}`,
    `https://youtu.be.x.com/${ID}`,
    `https://www.youtube-nocook\u0131e.com/embed/${ID}`,
    `https://www.youtube.co/watch?v=${ID}`,
    `https://evil.com/youtube.com/watch?v=${ID}`,
    `https://example.com/watch?v=${ID}?x=youtube.com`,
    'https://vimeo.com/76979871',
    'https://player.vimeo.com/video/76979871',
    'https://rutube.ru/video/0123456789abcdef0123456789abcdef/',
    'https://vk.com/video-1_2',
    'https://vkvideo.ru/video-1_2',
    'https://www.dailymotion.com/video/x7tgad0',
    // R2-S6
    'javascript:alert(1)',
    `ftp://youtu.be/${ID}`,
    `//youtu.be/${ID}`,
    `youtu.be/${ID}`,
    `www.youtube.com/watch?v=${ID}`,
    `https://youtube.com@evil.com/watch?v=${ID}`,
    `https://user@www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com:443/watch?v=${ID}`,
    `https://youtu.be:80/${ID}`,
    `https://www.youtube.com:0/watch?v=${ID}`,
    ` https://youtu.be/${ID}`,
    `https://youtu.be/${ID} `,
    `https://youtu.be/${ID}\n`,
    `https://www.youtube.com\\watch?v=${ID}`,
    `https://youtu.be/${ID}\u200b`,
    `htt\u017fs://youtu.be/${ID}`,
    `\u212aTTPS://youtu.be/${ID}`,
    `${WATCH}&si=a\u200b`,
    // R2-S7
    `${YOUTUBE}/watch?v=`,
    `${YOUTUBE}/watch?v=short`,
    `${YOUTUBE}/watch?v=dQw4w9WgXc`,
    `${YOUTUBE}/watch?v=dQw4w9WgXcQQ`,
    `${YOUTUBE}/watch?v=dQw4w9WgXc!`,
    `${YOUTUBE}/watch?v=dQw4w9WgXc%20`,
    `${YOUTUBE}/watch?v=dQw4w9WgXcЯ`,
    `${YOUTUBE}/watch?v=dQw4w9WgXcé`,
    'https://youtu.be',
    'https://youtu.be/',
    'https://youtu.be/dQw4w9WgXc',
    `${YOUTUBE}/shorts/dQw4w9WgXcQQ`,
    `${YOUTUBE}/embed/dQw4w9WgXc`,
    `${YOUTUBE}/live/dQw4w9WgXc!`,
    // R2-S8
    `${YOUTUBE}/`,
    `${YOUTUBE}/watch`,
    `${YOUTUBE}/watch?feature=share`,
    `${YOUTUBE}/watch/${ID}`,
    `${YOUTUBE}/v/${ID}`,
    `${YOUTUBE}/playlist?list=PL1234567890`,
    `${YOUTUBE}/channel/UC1234567890`,
    `${YOUTUBE}/@teacher`,
    `${YOUTUBE}/user/teacher`,
    `${YOUTUBE}/embed/videoseries?list=PL1234567890`,
    `${YOUTUBE}/embed/live_stream?channel=UC1234567890`,
    `${YOUTUBE}/watch?v=videoseries`,
    `https://www.youtube-nocookie.com/watch?v=${ID}`,
    `https://youtu.be/watch?v=${ID}`,
    `${YOUTUBE}/shorts/${ID}/`,
    `${YOUTUBE}/embed/${ID}/`,
    `${YOUTUBE}/watch/?v=${ID}`,
    `https://www.youtube-nocookie.com/shorts/${ID}`,
    `${YOUTUBE}/watch?v=&v=${ID}`,
    `${YOUTUBE}/watch?x=1;v=${ID}`,
    `${YOUTUBE}/watch?%76=${ID}`,
    `${YOUTUBE}/embed/${ID}/extra`,
    `${YOUTUBE}/shorts/${ID}/extra`,
    `https://youtu.be/${ID}/extra`,
    `${WATCH}&v=jNQXAC9IVRw`,
    `${WATCH}&v=${ID}`,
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
