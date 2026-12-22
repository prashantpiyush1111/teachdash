import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App'
import { setUiLanguage } from '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  await setUiLanguage('en')
})

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  })
}

type ListName = 'teachers' | 'students' | 'teacherStudents'
const LISTS: ListName[] = ['teachers', 'students', 'teacherStudents']

const PATHS: Record<ListName, string> = {
  teachers: '/admin',
  students: '/teacher/students',
  teacherStudents: '/admin/teachers/t1',
}

// Renders a list with one person per zone and returns the time zone cell of each.
async function zoneCells(list: ListName, zones: string[], text: typeof en) {
  const person = (id: string, timeZone: string) => ({
    id,
    name: `Person ${id}`,
    email: `${id}@example.com`,
    timeZone,
    active: true,
    hasPassword: true,
    nativeLanguage: 'en',
  })
  const people = zones.map((zone, index) => person(`p${index}`, zone))
  const role = list === 'students' ? 'TEACHER' : 'ADMIN'
  fetchMock.mockImplementation(async (url: string) => {
    const path = String(url).replace('/api/', '').split('?')[0]
    if (path === 'me') {
      return json({
        id: '1',
        name: 'Anna',
        email: 'anna@example.com',
        role,
        timeZone: 'UTC',
        nativeLanguage: role === 'ADMIN' ? undefined : 'en',
      })
    }
    if (path === 'languages') {
      return json([{ code: 'en', content: false }])
    }
    if (path === 'admin/teachers/t1/students') {
      return json(people)
    }
    if (path === 'admin/teachers' && list === 'teacherStudents') {
      return json({ items: [person('t1', 'UTC')], total: 1 })
    }
    return json({ items: people, total: people.length })
  })
  window.history.replaceState(null, '', PATHS[list])
  render(
    <MemoryRouter initialEntries={[PATHS[list]]}>
      <App />
    </MemoryRouter>,
  )
  const columns =
    list === 'teachers' ? text.adminTeachers.columns : text.students.columns
  const table = await screen.findByRole('table')
  const column = within(table)
    .getAllByRole('columnheader')
    .findIndex((header) => header.textContent === columns.timeZone)
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[column])
}

const lines = (cell: Element) =>
  Array.from(cell.children).map((line) => line.textContent)

// The first line of a zone with a name, built from `Intl` itself.
function named(zone: string, lang: string) {
  const part = (locale: string, style: 'longGeneric' | 'longOffset') =>
    new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: style })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')!.value
  return `${part(lang, 'longGeneric')} (${part('en-US', 'longOffset').replace('GMT', 'UTC')})`
}

const RUNS = LISTS.flatMap((list) =>
  (['en', 'ru'] as const).map((lang) => [list, lang] as const),
)

test.each(RUNS)(
  '[web-client/R2-S7] The rows of %s show the name and the id in %s',
  async (list, lang) => {
    // given
    const text = lang === 'en' ? en : ru
    await setUiLanguage(lang)
    const long = 'America/Argentina/ComodRivadavia'

    // when
    const [moscow, argentina] = await zoneCells(
      list,
      ['Europe/Moscow', long],
      text,
    )

    // then
    expect(lines(moscow)).toEqual([
      lang === 'en'
        ? 'Moscow Standard Time (UTC+03:00)'
        : 'Москва, стандартное время (UTC+03:00)',
      'Europe/Moscow',
    ])
    expect(lines(argentina)).toEqual([named(long, lang), long])
    expect(moscow.textContent).toBe(lines(moscow).join(''))
  },
)

test.each(RUNS)(
  '[web-client/R2-S13] A row of %s with a zone without a name shows the offset once in %s',
  async (list, lang) => {
    // given
    await setUiLanguage(lang)

    // when
    const [cell] = await zoneCells(list, ['Etc/GMT+3'], lang === 'en' ? en : ru)

    // then
    expect(lines(cell)).toEqual(['UTC-03:00', 'Etc/GMT+3'])
    expect(cell.textContent).toBe('UTC-03:00Etc/GMT+3')
  },
)

test.each(RUNS)(
  '[web-client/R2-S14] A row of %s with an unknown zone shows its id alone in %s',
  async (list, lang) => {
    // given
    await setUiLanguage(lang)

    // when
    const [cell] = await zoneCells(
      list,
      ['Mars/Olympus'],
      lang === 'en' ? en : ru,
    )

    // then
    expect(lines(cell)).toEqual(['Mars/Olympus'])
    expect(cell.textContent).toBe('Mars/Olympus')
  },
)
