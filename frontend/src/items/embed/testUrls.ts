// The urls of item-embed R1-S8 and R2-S4 to R2-S8, for the tests of `project` and of the Editor.

export const HEX = '0123456789abcdef0123456789abcdef'
export const WORDWALL = `https://wordwall.net/embed/${HEX}`
export const APPS = 'https://learningapps.org/watch?app=pn9r7abc5'

type Accepted = readonly [string, 'wordwall' | 'learningapps', string]
const wordwall = (url: string): Accepted => [url, 'wordwall', HEX]
const apps = (url: string, id: string): Accepted => [url, 'learningapps', id]
const A32 = 'a'.repeat(32)
const WATCH = 'https://learningapps.org/watch'

// item-embed/R1-S8: each url with its provider and embed id.
export const STUDENT_VIEW: readonly Accepted[] = [
  wordwall(`${WORDWALL}?themeId=1`),
  wordwall(`https://www.wordwall.net/embed/${HEX}`),
  wordwall(`HTTPS://WORDWALL.NET/embed/${HEX}#x`),
  apps(APPS, 'pn9r7abc5'),
  apps('https://www.learningapps.org/watch?x=1&app=pn9r7abc5#v=2', 'pn9r7abc5'),
  wordwall(`https://wordwall.net/ru/embed/${HEX}?themeId=1`),
]

// item-embed/R2-S4.
export const ACCEPTED: readonly Accepted[] = [
  wordwall(WORDWALL),
  wordwall(`https://www.wordwall.net/embed/${HEX}`),
  wordwall(`${WORDWALL}?themeId=1&templateId=5`),
  wordwall(`https://wordwall.net/ru/embed/${HEX}`),
  wordwall(`https://www.wordwall.net/pt-br/embed/${HEX}`),
  wordwall(`HTTPS://WWW.WORDWALL.NET/embed/${HEX}#top`),
  apps(APPS, 'pn9r7abc5'),
  apps('https://www.learningapps.org/watch?app=12345', '12345'),
  apps(`${WATCH}?app=abcd`, 'abcd'),
  apps(`${WATCH}?app=${A32}`, A32),
  apps('https://LearningApps.org/watch?app=1234#top', '1234'),
  apps(`${WATCH}?app=1234#v=2`, '1234'),
  apps(`${WATCH}?app=1234&&x`, '1234'),
  apps(`${WATCH}?&app=1234`, '1234'),
  apps(`${WATCH}?app=1234&v=2`, '1234'),
  apps(`${WATCH}?x=1&app=1234`, '1234'),
]

// item-embed/R2-S6, the urls that differ from a valid one only by outer whitespace.
export const OUTER_SPACE: readonly string[] = [
  ` ${WATCH}?app=1234`,
  `${WATCH}?app=1234 `,
  `${WATCH}?app=1234\n`,
]

// item-embed/R2-S5 to R2-S8 without those.
export const REFUSED: readonly string[] = [
  // R2-S5
  'https://docs.google.com/file/d/1AbCdEfGhIj/view',
  'https://drive.google.com/file/d/1AbCdEfGhIj/view',
  'https://drive.google.com/file/d/1AbCdEfGhIj/preview',
  'https://drive.google.com.evil.com/file/d/1AbCdEfGhIj/view',
  'https://evildrive.google.com/file/d/1AbCdEfGhIj/view',
  `https://wordwall.net.x.com/embed/${HEX}`,
  `https://notwordwall.net/embed/${HEX}`,
  `https://sub.wordwall.net/embed/${HEX}`,
  'https://learningapps.org.x.com/watch?app=1234',
  'https://xlearningapps.org/watch?app=1234',
  'https://de.learningapps.org/watch?app=1234',
  'https://miro.com/app/embed/uXjVabc=/',
  'https://docs.google.com/presentation/d/1AbCdEfGhIj/embed',
  'https://www.youtube.com/embed/dQw4w9WgXcQ',
  'https://padlet.com/teacher/board',
  'https://www.canva.com/design/DAF1AbCdEfG/view',
  'https://disk.yandex.ru/i/AbCdEfGhIj',
  'https://quizlet.com/123456/cards',
  'https://view.genial.ly/1AbCdEfGhIj',
  `https://wordw\u0430ll.net/embed/${HEX}`,
  `https://wordwall.net./embed/${HEX}`,
  'https://learningapps.org./watch?app=1234',
  `https:///embed/${HEX}`,
  // R2-S6
  'javascript:alert(1)',
  `ftp://wordwall.net/embed/${HEX}`,
  `//wordwall.net/embed/${HEX}`,
  `wordwall.net/embed/${HEX}`,
  `https://user@wordwall.net/embed/${HEX}`,
  `https://wordwall.net:443/embed/${HEX}`,
  `https://wordwall.net:0/embed/${HEX}`,
  `https://wordwall.net\\embed/${HEX}`,
  `${WATCH}?app=1234&x=a\u200b`,
  'htt\u017fs://learningapps.org/watch?app=1234',
  // R2-S7
  'https://wordwall.net/',
  'https://wordwall.net/embed',
  'https://wordwall.net/embed/',
  'https://wordwall.net/resource/12345/my-quiz',
  'https://wordwall.net/resource/12345',
  'https://wordwall.net/play/12345/my-quiz',
  'https://wordwall.net/embed/12345',
  `https://wordwall.net/embed/${HEX.slice(1)}`,
  `${WORDWALL}0`,
  `https://wordwall.net/embed/${HEX.toUpperCase()}`,
  `https://wordwall.net/embed/${HEX.slice(0, 31)}g`,
  `${WORDWALL}/`,
  `${WORDWALL}/extra`,
  `https://wordwall.net/Embed/${HEX}`,
  `https://wordwall.net/EMBED/${HEX}`,
  `https://wordwall.net/RU/embed/${HEX}`,
  `https://wordwall.net/rus/embed/${HEX}`,
  `https://wordwall.net/ru/en/embed/${HEX}`,
  `https://wordwall.net//embed/${HEX}`,
  // R2-S8
  'https://learningapps.org/',
  WATCH,
  `${WATCH}?x=1`,
  `${WATCH}?app=`,
  `${WATCH}?app=abc`,
  `${WATCH}?app=1234&app=5678`,
  `${WATCH}?app=1234&app=1234`,
  `${WATCH}?v=1234`,
  `${WATCH}?v=pn9r7abc5`,
  `${WATCH}?v=`,
  `${WATCH}?app=${A32}a`,
  `${WATCH}?app=ab_c1`,
  `${WATCH}?app=%61bcd`,
  `${WATCH}?app=абвг`,
  `${WATCH}?%61pp=1234`,
  `${WATCH}?APP=1234`,
  `${WATCH}?app=1234&app`,
  `${WATCH}?app=1234&app=`,
  `${WATCH}?app`,
  `${WATCH}?app=1234;x=1`,
  'https://learningapps.org/watch/?app=1234',
  'https://learningapps.org/watch/1234',
  'https://learningapps.org/display?app=1234',
  'https://learningapps.org/Watch?app=1234',
  `${WATCH}#?app=1234`,
  `${WATCH}?app=1234/`,
]
