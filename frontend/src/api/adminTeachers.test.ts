import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  createTeacher,
  issueResetLink,
  LinkNotShownError,
  listTeachers,
  listTeacherStudents,
  listTeachersPage,
  reactivateTeacher,
} from './adminTeachers'
import { ApiError } from './client'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const teacher = {
  id: '10',
  name: 'Anna Smith',
  email: 'anna@example.com',
  role: 'TEACHER',
  timeZone: 'UTC',
  active: true,
  hasPassword: true,
}

const newTeacher = {
  name: 'Zoe Young',
  email: 'zoe@example.com',
  timeZone: 'UTC',
  nativeLanguage: 'de',
}

function listPage(body: unknown) {
  fetchMock.mockResolvedValueOnce(reply(body))
  return listTeachersPage({ page: 0, size: 20 })
}

const badItems: [string, unknown][] = [
  ['a null item', null],
  ['an empty id', { ...teacher, id: '' }],
  ['a boolean id', { ...teacher, id: true }],
  ...(
    ['id', 'name', 'email', 'timeZone', 'active', 'hasPassword'] as const
  ).map((field): [string, unknown] => [
    `no ${field}`,
    { ...teacher, [field]: undefined },
  ]),
  ['a number as name', { ...teacher, name: 1 }],
  ['a number as email', { ...teacher, email: 1 }],
  ['a null time zone', { ...teacher, timeZone: null }],
  ['a string as active', { ...teacher, active: 'true' }],
  ['a number as hasPassword', { ...teacher, hasPassword: 1 }],
]

test.each(badItems)(
  '[web-admin-teachers/R1-S13] A teacher item with %s makes the answer malformed',
  async (_name, item) => {
    await expect(
      listPage({ items: [teacher, item], total: 2 }),
    ).rejects.toThrow('Response is not a teacher')
  },
)

test.each([
  ['no total', { items: [teacher] }],
  ['total as a string', { items: [teacher], total: '5' }],
])(
  '[web-admin-teachers/R1-S13] A page with %s is malformed',
  async (_name, body) => {
    await expect(listPage(body)).rejects.toThrow('Response is not a page')
  },
)

test('[web-admin-teachers/R1-S13] A numeric id and a missing role are accepted', async () => {
  const { items } = await listPage({
    items: [{ ...teacher, id: 10, role: undefined }],
    total: 1,
  })

  expect(items).toHaveLength(1)
  expect(items[0].id).toBe('10')
})

test('[web-admin-teachers/R1-S13] listTeachers rejects a malformed item', async () => {
  fetchMock.mockResolvedValueOnce(
    reply({ items: [{ ...teacher, name: undefined }], total: 1 }),
  )

  await expect(listTeachers()).rejects.toThrow('Response is not a teacher')
})

test.each([
  ['no id', { setPasswordLink: 'https://x.test/a' }],
  ['an empty id', { id: '', setPasswordLink: 'https://x.test/a' }],
  ['a boolean id', { id: true, setPasswordLink: 'https://x.test/a' }],
])(
  '[web-admin-teachers/R2-S23] A create answer with a link and %s keeps the link only',
  async (_name, body) => {
    fetchMock.mockResolvedValueOnce(reply(body, 201))

    const created = await createTeacher(newTeacher)

    expect(created).toStrictEqual({ link: 'https://x.test/a' })
  },
)

test('[web-admin-teachers/R2-S23] A numeric id is returned as a string', async () => {
  fetchMock.mockResolvedValueOnce(
    reply({ id: 7, setPasswordLink: 'https://x.test/a' }, 201),
  )

  expect(await createTeacher(newTeacher)).toStrictEqual({
    id: '7',
    link: 'https://x.test/a',
  })
})

test.each([
  ['no link', reply({ id: '9' }, 201), { id: '9' }],
  ['an empty link', reply({ id: '9', setPasswordLink: '' }, 201), { id: '9' }],
  [
    'a number as link',
    reply({ id: '9', setPasswordLink: 1 }, 201),
    { id: '9' },
  ],
  [
    'mail mode',
    reply({ id: '9', mailedTo: 'zoe@example.com' }, 201),
    { id: '9' },
  ],
  ['neither', reply({}, 201), {}],
  ['a null body', reply(null, 201), {}],
  ['a body that is not JSON', new Response('<html>', { status: 201 }), {}],
])(
  '[web-admin-teachers/R2-S24] A success answer with %s does not fail the create',
  async (_name, response, expected) => {
    fetchMock.mockResolvedValueOnce(response)

    expect(await createTeacher(newTeacher)).toStrictEqual(expected)
  },
)

test('[web-admin-teachers/R2-S3] A rejected create still rejects with its ApiError', async () => {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify({ status: 409, code: 'EMAIL_TAKEN' }), {
      status: 409,
      headers: { 'Content-Type': 'application/problem+json' },
    }),
  )

  await expect(createTeacher(newTeacher)).rejects.toMatchObject({
    status: 409,
    code: 'EMAIL_TAKEN',
  })
})

test('[web-admin-teachers/R2-S6] A network failure still rejects', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

  await expect(createTeacher(newTeacher)).rejects.toBeInstanceOf(ApiError)
})

const student = {
  id: 's1',
  name: 'Boris Ivanov',
  email: 'boris@example.com',
  timeZone: 'Europe/Moscow',
  active: true,
  nativeLanguage: 'ru',
}

test.each([
  ['a null item', null],
  ['no id', { ...student, id: undefined }],
  ['an empty id', { ...student, id: '' }],
  ['a number as name', { ...student, name: 5 }],
  ['no email', { ...student, email: undefined }],
  ['no time zone', { ...student, timeZone: undefined }],
])('a student list item with %s is rejected', async (_name, item) => {
  fetchMock.mockResolvedValueOnce(reply([student, item]))

  await expect(listTeacherStudents('10')).rejects.toThrow(
    'Response is not a teacher student',
  )
})

test('a numeric student id without active and native language is accepted', async () => {
  fetchMock.mockResolvedValueOnce(
    reply([
      { ...student, id: 7, active: undefined, nativeLanguage: undefined },
    ]),
  )

  expect(await listTeacherStudents('10')).toEqual([
    {
      id: '7',
      name: student.name,
      email: student.email,
      timeZone: student.timeZone,
      active: false,
    },
  ])
})

const linkRequests = [
  ['a reset link', () => issueResetLink('10')],
  ['a reactivation', () => reactivateTeacher('10')],
] as const

test.each(linkRequests)(
  '[web-admin-teachers/R5-S8] The failure of %s carries nothing of the body',
  async (_name, request) => {
    // given a body that is a bare token, which the parser's own message quotes
    const token = 'tk-s3cr3t-9f'
    expect(() => JSON.parse(token)).toThrow(token)
    fetchMock.mockResolvedValueOnce(new Response(token, { status: 200 }))

    // when
    const failure = await request().catch((error: unknown) => error)

    // then
    expect(failure).toBeInstanceOf(LinkNotShownError)
    const error = failure as Error
    expect(error.message).toBe('')
    expect('cause' in error).toBe(false)
    for (const key of Object.getOwnPropertyNames(error)) {
      expect(String(error[key as keyof Error])).not.toContain(token)
    }
  },
)

test.each(linkRequests)(
  '[web-admin-teachers/R5-S8] A mail answer to %s is an ordinary failure',
  async (_name, request) => {
    fetchMock.mockResolvedValueOnce(reply({ mailedTo: 'a@example.com' }))

    const failure = await request().catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(Error)
    expect(failure).not.toBeInstanceOf(LinkNotShownError)
  },
)
