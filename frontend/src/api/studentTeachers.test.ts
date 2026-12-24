import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { listMyTeachers } from './studentTeachers'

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

const TEACHER = { id: '5', name: 'Anna Smith' }

test.each<[string, unknown]>([
  ['a null entry', null],
  ['no id', { ...TEACHER, id: undefined }],
  ['an empty id', { ...TEACHER, id: '' }],
  ['no name', { ...TEACHER, name: undefined }],
  ['a name that is not a string', { ...TEACHER, name: 5 }],
])('listMyTeachers rejects a teacher with %s', async (_name, entry) => {
  answer(entry)

  const failure = await listMyTeachers().catch((error: unknown) => error)

  expect(failure).not.toBeInstanceOf(TypeError)
  expect(failure).toEqual(new Error('Response is not a teacher'))
})

test('listMyTeachers rejects the whole list for one bad teacher', async () => {
  answer(TEACHER, { ...TEACHER, id: '2', name: undefined })

  await expect(listMyTeachers()).rejects.toThrow('Response is not a teacher')
})

test('listMyTeachers accepts a numeric id', async () => {
  answer({ ...TEACHER, id: 5 })

  expect(await listMyTeachers()).toEqual([TEACHER])
})
