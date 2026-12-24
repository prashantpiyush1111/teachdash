import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { listMyCourses, listMyLessons } from './studentCourses'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function answer(...items: unknown[]) {
  fetchMock.mockResolvedValueOnce(Response.json(items))
}

const COURSE = {
  id: '11',
  title: 'Basic English',
  instructionLanguage: 'en',
  targetLanguage: 'ru',
}
const LESSON = { id: '1', title: 'Greetings', open: true }

test.each<[string, unknown]>([
  ['a null entry', null],
  ['no id', { ...COURSE, id: undefined }],
  ['an empty id', { ...COURSE, id: '' }],
  ['no title', { ...COURSE, title: undefined }],
  ['a title that is not a string', { ...COURSE, title: 5 }],
])('listMyCourses rejects a course with %s', async (_name, entry) => {
  answer(entry)

  const failure = await listMyCourses().catch((error: unknown) => error)

  expect(failure).not.toBeInstanceOf(TypeError)
  expect(failure).toEqual(new Error('Response is not a course'))
})

test('listMyCourses rejects the whole list for one bad course', async () => {
  answer(COURSE, { ...COURSE, id: '2', title: undefined })

  await expect(listMyCourses()).rejects.toThrow('Response is not a course')
})

test('listMyCourses accepts a numeric id and no languages', async () => {
  answer({ id: 11, title: 'Basic English' })

  expect(await listMyCourses()).toEqual([
    {
      id: '11',
      title: 'Basic English',
      instructionLanguage: null,
      targetLanguage: null,
    },
  ])
})

test.each<[string, unknown]>([
  ['a null entry', null],
  ['no id', { ...LESSON, id: undefined }],
  ['an empty id', { ...LESSON, id: '' }],
  ['no title', { ...LESSON, title: undefined }],
  ['a title that is not a string', { ...LESSON, title: 5 }],
])('listMyLessons rejects a lesson with %s', async (_name, entry) => {
  answer(entry)

  const failure = await listMyLessons('11').catch((error: unknown) => error)

  expect(failure).not.toBeInstanceOf(TypeError)
  expect(failure).toEqual(new Error('Response is not a lesson'))
})

test('listMyLessons rejects the whole list for one bad lesson', async () => {
  answer(LESSON, { ...LESSON, id: '2', title: undefined })

  await expect(listMyLessons('11')).rejects.toThrow('Response is not a lesson')
})

test('listMyLessons accepts a numeric id and no open flag', async () => {
  answer({ id: 1, title: 'Greetings' })

  expect(await listMyLessons('11')).toEqual([
    { id: '1', title: 'Greetings', open: false },
  ])
})
