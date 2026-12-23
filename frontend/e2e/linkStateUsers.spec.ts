import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import {
  createTeacherWithJoinLink,
  fillLoginForm,
  loginInUi,
  logOut,
} from './accounts'
import { greetings, seedStudent } from './studentSetup'

// Link state outlives a logout in the history entry (web-client R49): the next user of the
// same tab, who reaches it with Back, sees none of its names.

const FOREIGN = ['Anna Smith', 'Greetings', 'English B1']

const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const parentLine = (page: Page) =>
  h1(page).locator('xpath=preceding-sibling::p')
const backButton = (page: Page, target: string) =>
  page.getByRole('button', {
    name: `${en.titleBar.back}: ${target}`,
    exact: true,
  })
const anyBack = new RegExp(`^${en.titleBar.back}`)

async function expectNothingForeign(page: Page, where: string) {
  // The markup holds the visible and hidden text, the accessible names and the live regions.
  const markup = await page.evaluate(
    () => `${document.title}\n${document.documentElement.outerHTML}`,
  )
  expect(
    FOREIGN.filter((text) => markup.includes(text)),
    `${where}: the first teacher's names in the page`,
  ).toEqual([])
  await expect(page).toHaveTitle('teachdash')
}

// Holds the teacher's requests from now on; the returned release sends them to the backend.
async function holdTeacherRequests(page: Page) {
  const pattern = '**/api/teacher/**'
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.unroute(pattern)
  await page.route(pattern, async (route) => {
    await gate
    await route.continue()
  })
  return release
}

// From the course page by the real links to the results page, then Courses and Log out.
async function openResultsThenLogOut(
  page: Page,
  seed: Awaited<ReturnType<typeof seedStudent>>,
) {
  await page.goto(`/teacher/courses/${seed.courseId}`)
  await page
    .getByRole('table', { name: en.courseStudents.tableLabel })
    .getByRole('link', { name: 'Anna Smith' })
    .click()
  await page.getByRole('link', { name: 'Results: Greetings' }).click()
  await expect(h1(page)).toHaveText('Results: Greetings')
  await page
    .getByRole('navigation', { name: en.rail.label })
    .getByRole('link', { name: en.rail.courses })
    .click()
  await expect(h1(page)).toHaveText(en.rail.courses)
  await logOut(page)
}

// On the login page a logout left, so the history stays.
async function logInHere(
  page: Page,
  user: { email: string; password: string },
) {
  await expect(h1(page)).toHaveText(en.login.title)
  await fillLoginForm(page, user.email, user.password)
  await page.getByRole('button', { name: en.login.submit }).click()
  await expect(page).toHaveURL(/\/teacher$/)
  await expect(h1(page)).toHaveText(en.rail.courses)
}

for (const wide of [true, false]) {
  const label = wide ? '64rem and wider' : '360 CSS px'
  test(`[web-client/R49-S1] Back after another teacher logs in shows nothing of the first teacher, at ${label}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const seed = await seedStudent(page, playwright, baseURL, [greetings], {
      studentName: 'Anna Smith',
    })
    const other = await createTeacherWithJoinLink(playwright, baseURL, 'Bob')
    await page.setViewportSize(
      wide ? { width: 1280, height: 800 } : { width: 360, height: 800 },
    )
    await page.context().clearCookies()
    await loginInUi(page, seed.teacher, /\/teacher$/)

    await openResultsThenLogOut(page, seed)

    // teacher B logs in on the login page that shows
    await logInHere(page, other)

    const studentPath = `/teacher/courses/${seed.courseId}/students/${seed.studentId}`
    const courseHref = `/teacher/courses/${seed.courseId}`
    const toCourse = page.getByRole('link', { name: en.lessonAccess.toCourse })

    // Back to the results page
    let release = await holdTeacherRequests(page)
    await page.goBack()
    await expect(page).toHaveURL(`${studentPath}/lessons/${seed.lessons[0].id}`)
    const results = async (where: string) => {
      await expect(h1(page)).toHaveText(/^Results/)
      await expectNothingForeign(page, where)
      await expect(h1(page)).toHaveText('Results')
      if (wide) {
        await expect(
          page.getByRole('link', { name: 'Back: Lessons', exact: true }),
        ).toBeVisible()
      } else {
        await expect(parentLine(page)).toHaveText('Lessons')
        await expect(backButton(page, 'Lessons')).toBeVisible()
      }
    }
    await results('the results page, held')
    await expect(page.getByRole('alert')).toHaveCount(0)
    release()
    await expect(page.getByRole('alert')).toHaveText(en.lessonResults.notFound)
    await expect(toCourse).toHaveAttribute('href', courseHref)
    await results('the results page, answered')

    // Back again to the student's lessons page
    release = await holdTeacherRequests(page)
    await page.goBack()
    await expect(page).toHaveURL(studentPath)
    const lessons = async (where: string) => {
      await expect(h1(page)).toHaveText(/^Lessons/)
      await expectNothingForeign(page, where)
      await expect(h1(page)).toHaveText('Lessons')
      if (wide) {
        await expect(page.getByRole('link', { name: anyBack })).toHaveCount(0)
        await expect(page.getByRole('button', { name: anyBack })).toHaveCount(0)
      } else {
        await expect(parentLine(page)).toHaveText('Course')
        await expect(backButton(page, 'Course')).toBeVisible()
      }
    }
    await lessons('the lessons page, held')
    await expect(page.getByRole('alert')).toHaveCount(0)
    release()
    await expect(page.getByRole('alert')).toHaveText(
      en.lessonAccess.notAssigned,
    )
    await expect(toCourse).toHaveAttribute('href', courseHref)
    await lessons('the lessons page, answered')
  })
}

test('[web-client/R49-S4] Back after the same teacher logs in again still names the results page', async ({
  page,
  playwright,
  baseURL,
}) => {
  const seed = await seedStudent(page, playwright, baseURL, [greetings], {
    studentName: 'Anna Smith',
  })
  await page.setViewportSize({ width: 360, height: 800 })
  await page.context().clearCookies()
  await loginInUi(page, seed.teacher, /\/teacher$/)
  await openResultsThenLogOut(page, seed)
  await logInHere(page, seed.teacher)

  // the results page has no name lookup: held, only the link state can name it
  const release = await holdTeacherRequests(page)
  await page.goBack()
  await expect(page).toHaveURL(
    `/teacher/courses/${seed.courseId}/students/${seed.studentId}/lessons/${seed.lessons[0].id}`,
  )
  const expectNamed = async () => {
    await expect(h1(page)).toHaveText('Results: Greetings')
    await expect(parentLine(page)).toHaveText('Anna Smith')
    await expect(backButton(page, 'Anna Smith')).toBeVisible()
  }
  const loading = page.getByText(en.ui.loading)
  await expect(loading).toBeVisible()
  await expectNamed()
  release()
  await expect(loading).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expectNamed()
})
