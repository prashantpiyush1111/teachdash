import { expect, test } from 'vitest'
import { project, type LabelPicturesPayload } from './project'

const pictures = [
  { mediaId: 'm1', label: 'cat', alt: 'A grey cat' },
  { mediaId: 'm2', label: 'dog', alt: '  ' },
  { label: 'bird', alt: 'no file' },
  { mediaId: 'm3', label: ' ' },
  { mediaId: 'm4', label: 'fish' },
]
const stored = ['cat', 'dog', 'bird', 'fish', 'horse', 'cat']
const payload = (mode: string) => ({
  mode,
  pictures,
  extraLabels: ['horse', '', 'cat'],
})

test('[web-item-label-pictures/R3-S1] The projection gives no label next to a picture', () => {
  const shown = [
    { url: '/api/media/m1', alt: 'A grey cat' },
    { url: '/api/media/m2' },
    { url: '/api/media/m3' },
    { url: '/api/media/m4' },
  ]
  expect(project(payload('type'))).toStrictEqual({
    mode: 'type',
    pictures: shown,
  })
  for (const mode of ['pick', 'drag']) {
    const content = project(payload(mode))
    expect(content.mode).toBe(mode)
    expect(content.pictures).toStrictEqual(shown)
    expect([...content.labels!].sort()).toEqual([...stored].sort())
    expect(content.labels).not.toEqual(stored)
  }

  // the order depends on the texts alone, whatever their places
  const order = (labels: string[]) =>
    project({
      mode: 'pick',
      pictures: labels.map((label, at) => ({ mediaId: `m${at}`, label })),
    }).labels
  const texts = ['one', 'two', 'three', 'four', 'five']
  const first = order(texts)!
  expect(order([...texts].reverse())).toEqual(first)
  // the stored order equal to the shuffle is rotated by one place
  expect(order(first)).toEqual([...first.slice(1), first[0]])

  for (const value of [
    null,
    {},
    7,
    'text',
    { mode: 'x', pictures: 'no' },
    { mode: 'pick', pictures: [null, 1], extraLabels: 'no' },
  ]) {
    expect(() => project(value as LabelPicturesPayload | null)).not.toThrow()
  }
  expect(project(null)).toStrictEqual({ mode: 'type', pictures: [] })
})
