import { expect, test } from 'vitest'
import { hostOf, linkErrors, messageKeys, urlCode, urlProblem } from './check'

// The address cases of web-item-link/R2-S2 to R2-S6 and the host of R3-S2.

const at = 'https://example.com/'

test.each([
  'http://example.com',
  'HTTP://EXAMPLE.COM',
  'HtTpS://example.com/a',
  'https://пример.рф/статьи/ёлка',
  'https://example.com/?email=a@b.com',
  'https://a.com#x@y',
  'https://example.com/@user',
  'https://a.com:1',
  'https://a.com:65535/',
  'https://localhost',
  'https://192.168.0.1:8080/x',
  'https://example.com/😀',
  at + 'a'.repeat(1980),
  at + '😀'.repeat(990),
])('[web-item-link/R2-S2] The check accepts %j', (url) => {
  expect(linkErrors({ url, title: 'Ok', note: '' })).toBeNull()
})

test.each([
  ' https://example.com',
  'https://example.com ',
  'https://exa mple.com',
  'https://example.com/\t',
  'https://exam\u200bple.com',
  'https://example.com/\u00a0',
  '\u00a0',
  'https://example.com/\udb40\udc01',
  'ftp://a b',
  'https://a.com\\ b',
])('[web-item-link/R2-S3] A space or hidden character in %j', (url) => {
  expect(urlCode(url)).toBe('INVALID_FORMAT')
  expect(urlProblem(url)).toBe('space')
})

test.each([
  'javascript:alert(1)',
  'data:text/html,hi',
  'ftp://example.com',
  'mailto:a@b.com',
  '//example.com',
  'www.example.com/a',
  'https:/example.com',
  'https:example.com',
  'httpſ://example.com',
  'example.com\\a',
])('[web-item-link/R2-S4] A missing scheme in %j', (url) => {
  expect(urlCode(url)).toBe('INVALID_FORMAT')
  expect(urlProblem(url)).toBe('noScheme')
})

test.each([
  'https://',
  'https:///p',
  'https://:80',
  'https://?q=1',
  'https://a.com:0',
  'https://a.com:65536',
  'https://a.com:70000',
  'https://a.com:',
  'https://a.com:80a',
  'https://a.com:00080',
  'https://a.com:٨٠',
  'https://a.com:80:90',
  'https://[::1]/',
  'https://user@example.com',
  'https://a.com:80@b.com',
  'https://evil.com\\.example.com',
  'https://a.com/x\\y',
])('[web-item-link/R2-S5] Another fault in %j', (url) => {
  expect(urlCode(url)).toBe('INVALID_FORMAT')
  expect(urlProblem(url)).toBe('INVALID_FORMAT')
  expect(messageKeys('url', 'INVALID_FORMAT', url)[0]).toBe(
    'items.link.errors.url.INVALID_FORMAT',
  )
})

test('[web-item-link/R2-S6] Blank is checked before length, in UTF-16 units', () => {
  expect(urlCode('   ')).toBe('REQUIRED')
  expect(urlCode(' '.repeat(2001))).toBe('REQUIRED')
  for (const url of [
    at + 'a'.repeat(1981),
    at + '😀'.repeat(991),
    at + 'a'.repeat(1980) + ' ',
  ]) {
    expect(urlCode(url)).toBe('TOO_LONG')
  }
  const title = (text: string) =>
    linkErrors({ url: at, title: text, note: '' })?.['payload.title']
  expect(title('  ')).toEqual(['REQUIRED'])
  expect(title(' '.repeat(201))).toEqual(['REQUIRED'])
  expect(title('Я'.repeat(201))).toEqual(['TOO_LONG'])
  expect(title('😀'.repeat(101))).toEqual(['TOO_LONG'])
  expect(title('Я'.repeat(200))).toBeUndefined()
  const note = (text: string) =>
    linkErrors({ url: at, title: 'Ok', note: text })?.['payload.note']
  expect(note(' '.repeat(1001))).toBeUndefined()
  expect(note('я'.repeat(1001))).toEqual(['TOO_LONG'])
  expect(note('😀'.repeat(501))).toEqual(['TOO_LONG'])
  expect(note('я'.repeat(1000))).toBeUndefined()
})

test.each([
  ['HTTPS://Example.COM:8080/x', 'Example.COM'],
  ['https://пример.рф/ёлка', 'пример.рф'],
  ['https://a.com?q=1', 'a.com'],
  ['https://a.com#top', 'a.com'],
  ['https://example.com/?email=a@b.com', 'example.com'],
  ['javascript:alert(1)', undefined],
])('[web-item-link/R3-S2] The host of %s is %s', (url, host) => {
  expect(hostOf(url)).toBe(host)
})
