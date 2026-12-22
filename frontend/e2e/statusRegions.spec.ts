import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import { createStudent, createTeacherAndLoginInUi, pageOf } from './accounts'
import { csrf, post } from './itemSetup'
import { settle } from './layout'

// Removes the empty status elements and compares every visible element's box.
async function expectEmptyRegionsTakeNoSpace(page: Page, scope: Locator) {
  await settle(page)
  expect(await scope.locator('[role="status"]:empty').count()).toBeGreaterThan(
    0,
  )
  const { styles, before, after } = await page.evaluate(() => {
    const empty = [...document.querySelectorAll('[role="status"]:empty')]
    const styles = empty.map((element) => {
      const { display, visibility } = getComputedStyle(element)
      return { display, visibility }
    })
    const visible = [...document.body.querySelectorAll('*')].filter(
      (element) => {
        const { width, height } = element.getBoundingClientRect()
        return !empty.includes(element) && width > 0 && height > 0
      },
    )
    const boxes = () =>
      visible.map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect()
        const name = `${element.tagName} ${element.getAttribute('class')}`
        return `${name}: ${x} ${y} ${width} ${height}`
      })
    const before = boxes()
    empty.forEach((element) => element.remove())
    return { styles, before, after: boxes() }
  })
  for (const style of styles) {
    expect(style.display).not.toBe('none')
    expect(style.visibility).toBe('visible')
  }
  expect(after).toEqual(before)
}

test('[web-client/R31-S9] An empty region takes no space', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a course with lessons, parts and an assigned student, and a join link
  const teacher = await createTeacherAndLoginInUi(
    page,
    playwright,
    baseURL,
    'Anna',
  )
  const course = await post(page, 'teacher/courses', {
    title: 'English B1',
    instructionLanguage: 'en',
    targetLanguage: null,
  })
  const lessons = `teacher/courses/${course.id}/lessons`
  const lesson = await post(page, lessons, { title: 'Present Simple' })
  await post(page, lessons, { title: 'Past Simple' })
  await post(page, `${lessons}/${lesson.id}/parts`, { title: 'Warm-up' })
  const student = await createStudent(playwright, baseURL, teacher, {
    name: 'Student Sam',
  })
  const headers = await csrf(page)
  const students = await page.request.get('/api/teacher/students', { headers })
  const { items } = (await students.json()) as ReturnType<typeof pageOf>
  const { id } = (items as { id: string; email: string }[]).find(
    (item) => item.email === student.email,
  )!
  const assigned = await page.request.put(
    `/api/teacher/courses/${course.id}/students/${id}`,
    { headers },
  )
  expect(assigned.ok(), 'assigning the student').toBe(true)
  const main = page.getByRole('main')

  // then on each screen the empty status regions are there and take no space
  await test.step('Courses', async () => {
    await page.goto('/teacher')
    await expect(main.getByText('English B1')).toBeVisible()
    await expectEmptyRegionsTakeNoSpace(page, main)
  })

  await test.step('Course', async () => {
    await page.goto(`/teacher/courses/${course.id}`)
    await expect(main.getByText('Past Simple')).toBeVisible()
    await expect(main.getByText('Student Sam')).toBeVisible()
    await expectEmptyRegionsTakeNoSpace(page, main)
  })

  await test.step('Lesson parts', async () => {
    await page.goto(`/teacher/courses/${course.id}/lessons/${lesson.id}`)
    await expect(main.getByText('Warm-up').first()).toBeVisible()
    await expect(page.getByRole('button', { name: en.parts.add })).toBeVisible()
    await expectEmptyRegionsTakeNoSpace(page, main)
  })

  await test.step('Lesson access', async () => {
    await page.goto(`/teacher/courses/${course.id}/students/${id}`)
    await expect(main.getByText('Past Simple')).toBeVisible()
    await expectEmptyRegionsTakeNoSpace(page, main)
  })

  await test.step('Profile', async () => {
    await page.goto('/profile')
    await expect(page.getByLabel(en.profile.name)).toHaveValue('Anna')
    await expectEmptyRegionsTakeNoSpace(page, main)
  })

  await test.step('Issued-link box', async () => {
    await page.goto('/teacher/students')
    const toggle = page.getByRole('button', { name: en.students.joinLink.open })
    const field = page.getByLabel(en.students.joinLink.label)
    await toggle.click()
    await page
      .getByRole('button', { name: en.students.joinLink.create })
      .click()
    await expect(field).toBeVisible()
    // opened again, the box has no "created" message
    await page.reload()
    await toggle.click()
    await expect(field).toBeVisible()
    await expect(main.getByText('Student Sam')).toBeVisible()
    await expectEmptyRegionsTakeNoSpace(
      page,
      page.locator('section', { has: field }),
    )
  })
})
