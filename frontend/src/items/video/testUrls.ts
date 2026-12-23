// The urls of item-video/R2-S4 to R2-S8, for the tests of `project` and of the Editor.

export const ID = 'dQw4w9WgXcQ'
export const WATCH = `https://www.youtube.com/watch?v=${ID}`
export const YOUTUBE = 'https://www.youtube.com'

// item-video/R2-S4: each url with its video id.
export const ACCEPTED: ReadonlyArray<readonly [string, string]> = [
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

// item-video/R2-S6, the urls that differ from a valid one only by outer whitespace.
export const OUTER_SPACE: readonly string[] = [
  ` https://youtu.be/${ID}`,
  `https://youtu.be/${ID} `,
  `https://youtu.be/${ID}\n`,
]

// item-video/R2-S5 to R2-S8 without those.
export const REFUSED: readonly string[] = [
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
]
