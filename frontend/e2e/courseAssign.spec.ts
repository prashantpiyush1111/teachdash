import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import { createTeacherAndLoginInUi } from './accounts'
import { holdRequest } from './hold'
import { expectInert } from './layout'

async function mockCoursePage(page: Page) {
  await page.route('**/api/teacher/courses/c1/students', (route) =>
    route.fulfill({
      json: [
        { id: 's1', name: 'Anna Smith', assignedAt: '2026-12-01T10:00:00Z' },
      ],
    }),
  )
  await page.route('**/api/teacher/courses/c1', (route) =>
    route.fulfill({
      json: {
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'en',
        targetLanguage: null,
      },
    }),
  )
  await page.route('**/api/teacher/courses/c1/lessons', (route) =>
    route.fulfill({ json: [{ id: 'l1', title: 'Greetings', position: 1 }] }),
  )
  await page.route('**/api/teacher/students?*', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 's2',
            name: 'Boris Ivanov',
            email: 'boris@example.com',
            timeZone: 'UTC',
          },
        ],
        total: 1,
      },
    }),
  )
}

test('[web-course-students/R1-S12] A second Escape leaves the page usable', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCoursePage(page)
  await page.goto('/teacher/courses/c1')
  const assign = page.getByRole('button', { name: en.courseStudents.assign })
  for (const dialogOf of [
    () => assign.click(),
    () =>
      page
        .getByRole('button', {
          name: `${en.courseStudents.unassign.action}: Anna Smith`,
        })
        .click(),
  ]) {
    await dialogOf()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  }
  await assign.click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('[web-course-students/R1-S18] The page behind the busy assign dialog is inert', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCoursePage(page)
  await page.route('**/api/teacher/courses/c1/students/*', (route) =>
    route.fulfill({ status: 204 }),
  )
  await page.goto('/teacher/courses/c1')
  const assign = page.getByRole('button', { name: en.courseStudents.assign })
  const lesson = page.getByRole('button', {
    name: `${en.lessons.rename.action}: Greetings`,
  })
  const behind = [
    assign,
    page.getByRole('button', {
      name: `${en.courseStudents.unassign.action}: Anna Smith`,
    }),
    lesson,
  ]
  for (const button of behind) {
    await button.focus()
    await expect(button).toBeFocused()
  }

  // the re-read of the assigned list is held after the PUT has answered
  const reread = await holdRequest(
    page,
    '**/api/teacher/courses/c1/students',
    'GET',
  )
  await assign.click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByLabel(en.courseStudents.assignDialog.field)
    .selectOption({ label: 'Boris Ivanov' })
  const requested = page.waitForRequest(
    (request) =>
      request.method() === 'GET' && request.url().endsWith('/c1/students'),
  )
  await dialog
    .getByRole('button', { name: en.courseStudents.assignDialog.submit })
    .click()
  await requested

  await expect(
    dialog.getByRole('button', {
      name: en.courseStudents.assignDialog.submitting,
    }),
  ).toBeVisible()
  await expect(
    dialog.getByRole('button', {
      name: en.courseStudents.assignDialog.cancel,
    }),
  ).toBeDisabled()
  await expect(
    dialog.getByRole('button', { name: en.ui.closeDialog }),
  ).toBeDisabled()
  // the dialog reopens itself after a close, so `open` alone cannot show that Escape did nothing
  await dialog.evaluate((element) => {
    element.dataset.closes = '0'
    element.addEventListener('close', () => {
      element.dataset.closes = String(Number(element.dataset.closes) + 1)
    })
  })
  // one Escape only: Chrome closes on a second one, and the busy dialog then reopens itself
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveJSProperty('open', true)
  await expect(dialog).toHaveAttribute('data-closes', '0')
  for (const button of behind) {
    await expectInert(button)
  }
  await expect(dialog).toHaveAttribute('data-closes', '0')

  reread.release()
  await expect(dialog).toHaveCount(0)
  // the failed re-read puts focus on "Try again" after the dialog leaves the DOM: wait,
  // or it takes back the next focus
  await expect(page.getByRole('button', { name: en.ui.tryAgain })).toBeFocused()
  await lesson.focus()
  await expect(lesson).toBeFocused()
})
