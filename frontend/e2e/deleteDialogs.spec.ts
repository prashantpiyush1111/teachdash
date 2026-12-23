import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi, pageOf } from './accounts'
import { holdAnswers } from './hold'
import { settle, stableBox } from './layout'

async function mockLessonPages(page: Page) {
  const answer = (pattern: string, json: unknown) =>
    page.route(pattern, (route) => route.fulfill({ json }))
  await answer('**/api/teacher/courses/c1/students', [])
  await answer('**/api/teacher/courses/c1', {
    id: 'c1',
    title: 'English B1',
    instructionLanguage: 'en',
    targetLanguage: null,
  })
  await answer('**/api/teacher/courses/c1/lessons', [
    { id: 'l1', title: 'Past simple', position: 1 },
  ])
  await answer('**/api/teacher/courses/c1/lessons/l1/parts', [
    { id: 'p1', title: 'Greetings', position: 1 },
    { id: 'p2', title: 'Quiz', position: 2 },
  ])
  await answer(
    '**/api/teacher/courses/c1/lessons/l1/parts/p1/items',
    [1, 2].map((position) => ({
      id: `i${position}`,
      type: 'theory',
      title: `Theory ${position}`,
      payload: { text: 'Hello' },
      position,
      version: 1,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })),
  )
  await answer('**/api/teacher/courses/c1/lessons/l1/parts/p2/items', [])
}

type Copy = typeof en

const dialogs = [
  {
    kind: 'lesson',
    path: '/teacher/courses/c1',
    opener: (copy: Copy) => `${copy.lessons.delete.action}: Past simple`,
    three: (copy: Copy) => copy.lessons.delete,
  },
  {
    kind: 'part',
    path: '/teacher/courses/c1/lessons/l1',
    opener: (copy: Copy) => `${copy.parts.delete.action}: Quiz`,
    three: (copy: Copy) => copy.parts.delete,
  },
  {
    kind: 'item',
    path: '/teacher/courses/c1/lessons/l1?item=i1',
    opener: (copy: Copy) => `${copy.items.delete.action}: Theory 1`,
    three: (copy: Copy) => copy.items.delete,
  },
]

type Dialog = (typeof dialogs)[number]

const courseDialog: Dialog = {
  kind: 'course',
  path: '/teacher',
  opener: (copy: Copy) => `${copy.courses.delete.action}: English B1`,
  three: (copy: Copy) => copy.courses.delete,
}

async function mockCourseList(page: Page) {
  await page.route('**/api/teacher/courses?*', (route) =>
    route.fulfill({
      json: pageOf([
        {
          id: 'c1',
          title: 'English B1',
          instructionLanguage: 'en',
          targetLanguage: null,
        },
      ]),
    }),
  )
}

// The line's text once the count's answer is in.
function lineText(copy: Copy, dialog: Dialog, count: number | 'failed') {
  if (count === 'failed') return copy.deleteImpact.failed
  if (count === 0) return ''
  const forms = dialog.three(copy) as Record<string, string>
  const form = new Intl.PluralRules(copy === en ? 'en' : 'ru').select(count)
  return forms[`impact_${form}`].replace('{{count, number}}', String(count))
}

// The top edges of the dialog's two buttons, the gap from the bottom of the line's area
// (the block before the buttons' row) to the first of them, and whether the reserved copy
// of the count sentence is visible.
async function measure(page: Page) {
  const dialog = page.getByRole('dialog')
  await settle(page)
  await stableBox(dialog)
  return dialog.evaluate((node) => {
    const actions = node.querySelector('button:last-child')!.parentElement!
    const buttons = [...actions.children].map(
      (button) => button.getBoundingClientRect().top,
    )
    const area = actions.previousElementSibling!.getBoundingClientRect()
    const reserve = node.querySelector('[data-reserve]')!
    return {
      tops: buttons,
      gap: Math.min(...buttons) - area.bottom,
      copy: getComputedStyle(reserve, '::after').visibility,
    }
  })
}

// Opens each delete dialog at 1280 and 360 in both languages, with the count held, then
// answers it: the buttons stay where they were.
async function expectStillButtons(
  page: Page,
  status: number,
  json: unknown,
  count: number | 'failed',
  kinds: Dialog[] = dialogs,
) {
  await mockLessonPages(page)
  const answer = await holdAnswers(page, '**/delete-impact')
  for (const code of ['en', 'ru'] as const) {
    const copy = code === 'en' ? en : ru
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/teacher/courses/c1')
    await chooseLanguage(page, code)
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 800 })
      for (const dialogOf of kinds) {
        const where = `${dialogOf.kind} ${code} ${width}`
        await page.goto(dialogOf.path)
        await page
          .getByRole('button', { name: dialogOf.opener(copy), exact: true })
          .click()
        const line = page.getByRole('dialog').getByRole('status')
        await expect(line, where).toHaveText(copy.deleteImpact.loading)
        const held = await measure(page)
        await answer(status, json)
        // the number and the noun are joined by U+00A0, which the text match folds
        await expect(line, where).toHaveText(lineText(copy, dialogOf, count))
        const answered = await measure(page)
        expect.soft(answered.tops, `${where}: buttons`).toEqual(held.tops)
        expect.soft(held.gap, `${where}: held gap`).toBeCloseTo(20, 1)
        expect.soft(answered.gap, `${where}: answered gap`).toBeCloseTo(20, 1)
        expect.soft(held.copy, `${where}: held copy`).toBe('hidden')
        expect.soft(answered.copy, `${where}: answered copy`).toBe('hidden')
      }
    }
  }
}

test.beforeEach(async ({ page, playwright, baseURL }) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
})

test('[web-content-structure/R13-S2] The buttons of the delete dialogs stay where they were when the count arrives', async ({
  page,
}) => {
  await expectStillButtons(page, 200, { affectedStudents: 3 }, 3)
})

test('[web-content-structure/R13-S5] With no affected student the count sentence height stays blank above the buttons', async ({
  page,
}) => {
  await expectStillButtons(page, 200, { affectedStudents: 0 }, 0)
})

test('[web-content-structure/R13-S6] The buttons of the delete dialogs stay where they were when the count fails', async ({
  page,
}) => {
  await expectStillButtons(page, 500, { code: 'INTERNAL_ERROR' }, 'failed')
})

test('[web-content-structure/R23-S9] The buttons of the course delete dialog stay where they were when the count arrives', async ({
  page,
}) => {
  test.slow()
  await mockCourseList(page)
  const answered = [
    [200, { affectedStudents: 3 }, 3],
    [200, { affectedStudents: 0 }, 0],
    [500, { code: 'INTERNAL_ERROR' }, 'failed'],
  ] as const
  for (const [status, json, count] of answered) {
    await expectStillButtons(page, status, json, count, [courseDialog])
  }
})
