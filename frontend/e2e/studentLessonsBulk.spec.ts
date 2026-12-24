import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import {
  chooseLanguage,
  createTeacherAndLoginInUi,
  loginInUi,
} from './accounts'
import { headerBox, settle } from './layout'
import { seedProgress } from './progressSeed'

// "Open all" and "Close all" on the student's lessons page (web-course-students R12). The
// flow of R12-S4 runs against the real backend; the rest mock the page's requests, because
// they need held and failing answers.
test.use({ timezoneId: 'UTC' })

const LONG_NAME = 'Щ'.repeat(60)

type Lesson = { id: string; title: string; position: number; open: boolean }

type Backend = {
  name: string
  lessons: Lesson[]
  lessonsStatus: number
  progressStatus: number
  // PUT and DELETE of all lessons
  allStatus: number
  // each waits for its promise when set
  lessonsGate?: Promise<void>
  allGate?: Promise<void>
  sent: string[]
}

function backend(init: Partial<Backend> = {}): Backend {
  return {
    name: 'Anna',
    lessons: [
      { id: 'l1', title: 'Greetings', position: 1, open: false },
      { id: 'l2', title: 'At the market', position: 2, open: true },
      { id: 'l3', title: 'Past simple', position: 3, open: false },
    ],
    lessonsStatus: 200,
    progressStatus: 200,
    allStatus: 204,
    sent: [],
    ...init,
  }
}

const problem = (status: number) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ status, code: status === 404 ? 'NOT_FOUND' : 'X' }),
})

async function mockBackend(page: Page, state: Backend) {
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
    route.fulfill({ json: [] }),
  )
  await page.route('**/api/teacher/courses/c1/students', (route) =>
    route.fulfill({
      json: [
        { id: 's1', name: state.name, assignedAt: '2026-12-01T10:00:00Z' },
      ],
    }),
  )
  await page.route('**/api/teacher/students?*', (route) =>
    route.fulfill({ json: { items: [], total: 0 } }),
  )
  await page.route(
    '**/api/teacher/courses/c1/students/s1/progress',
    async (route) => {
      if (state.progressStatus !== 200) {
        await route.fulfill(problem(state.progressStatus))
        return
      }
      const counts = {
        answerable: 4,
        correct: 1,
        wrong: 1,
        unchecked: 1,
        unanswered: 1,
      }
      await route.fulfill({
        json: {
          lessons: state.lessons.map((lesson) => ({
            lessonId: lesson.id,
            title: lesson.title,
            position: lesson.position,
            open: lesson.open,
            ...counts,
          })),
          total: counts,
        },
      })
    },
  )
  await page.route(
    '**/api/teacher/courses/c1/students/s1/lessons',
    async (route) => {
      await state.lessonsGate
      await route.fulfill(
        state.lessonsStatus !== 200
          ? problem(state.lessonsStatus)
          : {
              json: state.lessons.map((lesson) => ({
                ...lesson,
                openedAt: lesson.open ? '2026-12-02T10:00:00Z' : null,
              })),
            },
      )
    },
  )
  await page.route(
    '**/api/teacher/courses/c1/students/s1/lessons/access',
    async (route) => {
      const method = route.request().method()
      state.sent.push(method)
      await state.allGate
      if (state.allStatus !== 204) {
        await route.fulfill(problem(state.allStatus))
        return
      }
      for (const lesson of state.lessons) lesson.open = method === 'PUT'
      await route.fulfill({ status: 204 })
    },
  )
}

function gate(state: Backend, key: 'allGate' | 'lessonsGate') {
  let release: () => void = () => undefined
  state[key] = new Promise<void>((resolve) => {
    release = resolve
  })
  return () => {
    state[key] = undefined
    release()
  }
}

async function start(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
  state: Backend,
  lang: 'en' | 'ru',
  size: { width: number; height: number },
) {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockBackend(page, state)
  await page.setViewportSize(size)
  if (lang === 'ru') await chooseLanguage(page, 'ru')
}

// From the course page through the student's name link, so the name comes in the link state.
async function followLink(page: Page, lang: 'en' | 'ru', name: string) {
  await page.goto('/teacher/courses/c1')
  await page
    .getByRole('table', {
      name: (lang === 'ru' ? ru : en).courseStudents.tableLabel,
    })
    .getByRole('link', { name })
    .click()
  await expect(page).toHaveURL(/\/students\/s1$/)
}

const word = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })

async function noScroll(page: Page, where: string) {
  await settle(page)
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
    `${where}: page scroll`,
  ).toBeLessThanOrEqual(0)
}

// Inside the viewport's width and not cut by its own box.
async function expectWhole(page: Page, locator: Locator, where: string) {
  const box = (await locator.boundingBox())!
  expect(box.x, `${where}: left`).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width, `${where}: right`).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  )
  expect(
    await locator.evaluate((node) => node.scrollWidth <= node.clientWidth),
    `${where}: not cut`,
  ).toBe(true)
}

test('[web-course-students/R12-S1] Below 64rem the place of the buttons is kept while the list loads, and only then', async ({
  page,
  playwright,
  baseURL,
}) => {
  const state = backend()
  await start(page, playwright, baseURL, state, 'en', {
    width: 360,
    height: 640,
  })
  const release = gate(state, 'lessonsGate')
  await followLink(page, 'en', 'Anna')
  await expect(page.getByText(en.ui.loading)).toBeVisible()
  await expect(word(page, en.lessonAccess.openAll.action)).toHaveCount(0)
  const loading = await headerBox(page)
  release()
  await expect(word(page, en.lessonAccess.openAll.action)).toBeVisible()
  const ready = await headerBox(page)
  expect(ready.height, 'nothing below the header moves').toBe(loading.height)

  // no empty place on the load error, the empty course and the not-assigned state
  for (const [status, lessons, text] of [
    [500, state.lessons, en.lessonAccess.loadFailed],
    [200, [], en.lessonAccess.empty],
    [404, state.lessons, en.lessonAccess.notAssigned],
  ] as const) {
    state.lessonsStatus = status
    state.lessons = [...lessons]
    await page.reload()
    await expect(page.getByText(text)).toBeVisible()
    expect((await headerBox(page)).height, text).toBeLessThan(loading.height)
  }
})

test('[web-course-students/R12-S4] A confirmed "Close all" closes every lesson (real backend)', async ({
  page,
  playwright,
  baseURL,
}) => {
  const c = en.lessonAccess
  const seeded = await seedProgress(page, playwright, baseURL)
  await page.context().clearCookies()
  await loginInUi(page, seeded.teacher, /\/teacher$/)
  await page.goto(
    `/teacher/courses/${seeded.courseId}/students/${seeded.studentId}`,
  )
  const table = page.getByRole('table', { name: c.tableLabel })
  const closedBadges = table.getByText(c.state.closed, { exact: true })
  await expect(closedBadges).toHaveCount(1)
  const total = page.getByRole('list', {
    name: en.courseProgress.total.teacher,
  })
  const counts = await total.innerText()

  await word(page, c.closeAll.action).click()
  const dialog = page.getByRole('dialog')
  await expect(word(page, c.closeAll.keep)).toBeFocused()
  await dialog.getByRole('button', { name: c.closeAll.confirm }).click()

  await expect(dialog).toHaveCount(0)
  await expect(page.getByText(c.closeAll.done)).toBeVisible()
  await expect(closedBadges).toHaveCount(3)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  expect(await total.innerText()).toBe(counts)
  // the server holds what the page shows
  await page.reload()
  await expect(closedBadges).toHaveCount(3)

  // and "Open all" opens every one of them
  await word(page, c.openAll.action).click()
  await expect(page.getByText(c.openAll.done)).toBeVisible()
  await expect(closedBadges).toHaveCount(0)
  await page.reload()
  await expect(table).toBeVisible()
  await expect(closedBadges).toHaveCount(0)
})

test('[web-course-students/R12-S14] "Open all" and "Close all" read in Russian', async ({
  page,
  playwright,
  baseURL,
}) => {
  const c = ru.lessonAccess
  const state = backend({
    name: 'Анна Иванова',
    lessons: [
      { id: 'l1', title: 'Приветствия', position: 1, open: false },
      { id: 'l2', title: 'На рынке', position: 2, open: true },
    ],
  })
  await start(page, playwright, baseURL, state, 'ru', {
    width: 1280,
    height: 900,
  })
  await followLink(page, 'ru', 'Анна Иванова')
  const openAll = word(page, 'Открыть все')
  const closeAll = word(page, 'Закрыть все')
  // no Latin letter is left in the page body and the dialog
  const noEnglish = async (where: string) => {
    for (const text of await page
      .locator('main, dialog[open]')
      .allInnerTexts()) {
      expect(text.replace('English B1', ''), where).not.toMatch(/[A-Za-z]/)
    }
  }

  let release = gate(state, 'allGate')
  await openAll.click()
  await expect(page.getByText('Открытие всех уроков…')).toBeVisible()
  await noEnglish('pending')
  release()
  await expect(page.getByText('Все уроки открыты.')).toBeVisible()
  await noEnglish('opened')

  await closeAll.click()
  const dialog = page.getByRole('dialog', {
    name: 'Закрыть все уроки для ученика: Анна Иванова?',
  })
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByText(
      'Ученик перестанет видеть эти уроки. Его ответы сохранятся.',
    ),
  ).toBeVisible()
  await expect(
    dialog.getByRole('button', { name: 'Оставить открытыми' }),
  ).toBeVisible()
  await noEnglish('confirmation')
  release = gate(state, 'allGate')
  const confirm = dialog.getByRole('button', { name: 'Закрыть все уроки' })
  const width = (await confirm.boundingBox())!.width
  await confirm.click()
  const busy = dialog.getByRole('button', { name: 'Закрытие…' })
  await expect(busy).toBeDisabled()
  await expect(busy).toHaveAttribute('aria-busy', 'true')
  expect((await busy.boundingBox())!.width, 'keeps its width').toBe(width)
  // Escape does nothing while the request runs
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  release()
  await expect(page.getByText('Все уроки закрыты.')).toBeVisible()
  await noEnglish('closed')

  // a failed call, then a failed re-read
  state.allStatus = 500
  await openAll.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(word(page, 'Повторить попытку')).toBeVisible()
  await noEnglish('failed call')
  state.allStatus = 204
  state.lessonsStatus = 500
  await openAll.click()
  await expect(
    page.getByText('Изменение сохранено, но обновить список не удалось.'),
  ).toBeVisible()
  await expect(word(page, 'Повторить попытку')).toBeVisible()
  await noEnglish('failed re-read')
  expect(ru.lessonAccess.closeAll.confirm).toBe('Закрыть все уроки')
  expect(c.reloadFailed).toContain('обновить список не удалось')
})

for (const lang of ['en', 'ru'] as const) {
  test(`[web-course-students/R12-S15] The buttons and the confirmation fit a phone and 200% zoom in ${lang}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const c = (lang === 'ru' ? ru : en).lessonAccess
    const state = backend({
      name: LONG_NAME,
      progressStatus: 500,
      allStatus: 500,
    })
    await start(page, playwright, baseURL, state, lang, {
      width: 360,
      height: 640,
    })
    await followLink(page, lang, LONG_NAME)
    const openAll = word(page, c.openAll.action)
    const closeAll = word(page, c.closeAll.action)

    // 360 CSS px, then 200% zoom of a 1280 x 800 window
    for (const size of [
      { width: 360, height: 640 },
      { width: 640, height: 400 },
    ]) {
      await page.setViewportSize(size)
      const at = `${size.width}`
      await openAll.click()
      // the progress error and the failed "Open all"
      await expect(page.getByRole('alert')).toHaveCount(2)
      await noScroll(page, at)
      await expectWhole(page, openAll, `${at}: Open all`)
      await expectWhole(page, closeAll, `${at}: Close all`)
      const first = (await openAll.boundingBox())!
      const second = (await closeAll.boundingBox())!
      expect(
        first.x + first.width <= second.x || first.y + first.height <= second.y,
        `${at}: the two do not overlap`,
      ).toBe(true)
      for (const button of await page.locator('main button').all()) {
        await expectWhole(page, button, `${at}: ${await button.innerText()}`)
      }
      for (const alert of await page.getByRole('alert').all()) {
        await expectWhole(page, alert, `${at}: alert`)
      }
      await expectWhole(page, page.getByRole('heading', { level: 1 }), at)

      await closeAll.click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await noScroll(page, `${at}: dialog`)
      const title = dialog.getByRole('heading')
      await expect(title).toContainText(LONG_NAME)
      await expectWhole(page, title, `${at}: title`)
      expect(
        await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
        `${at}: dialog has no horizontal scroll`,
      ).toBe(true)
      // the name wraps and is not truncated
      expect((await title.boundingBox())!.height).toBeGreaterThan(40)
      await expect(title).not.toHaveCSS('text-overflow', 'ellipsis')
      const keep = dialog.getByRole('button', { name: c.closeAll.keep })
      const confirm = dialog.getByRole('button', { name: c.closeAll.confirm })
      for (const button of [keep, confirm]) {
        await button.scrollIntoViewIfNeeded()
        await expect(button).toBeInViewport({ ratio: 1 })
        await expectWhole(page, button, `${at}: dialog button`)
      }
      if (size.width === 360) {
        const keepBox = (await keep.boundingBox())!
        const confirmBox = (await confirm.boundingBox())!
        expect(
          keepBox.y + keepBox.height,
          'stacked, "Keep open" first',
        ).toBeLessThanOrEqual(confirmBox.y)
      }
      await keep.click()
      await expect(dialog).toHaveCount(0)
    }
  })
}

async function focusedName(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return '(none)'
    return el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
  })
}

test('[web-course-students/R12-S16] "Open all" and "Close all" work by keyboard', async ({
  page,
  playwright,
  baseURL,
  browserName,
  isMobile,
}) => {
  test.skip(
    browserName === 'webkit' && isMobile,
    'Mobile WebKit emulation moves no focus with the Tab key',
  )
  const c = en.lessonAccess
  const state = backend()
  await start(page, playwright, baseURL, state, 'en', {
    width: 1280,
    height: 900,
  })
  const firstRow = en.lessonResults.actionFor.replace('{{title}}', 'Greetings')
  for (const width of [1280, 800]) {
    await page.setViewportSize({ width, height: 900 })
    await followLink(page, 'en', 'Anna')
    const openAll = word(page, c.openAll.action)
    const closeAll = word(page, c.closeAll.action)
    await expect(openAll).toBeVisible()
    // a first load moves no focus, so Tab starts at the top of the page
    await page.reload()
    await expect(openAll).toBeVisible()
    await expect(page.getByText(en.courseProgress.total.teacher)).toBeVisible()

    const order: string[] = []
    for (let step = 0; step < 30; step++) {
      await page.keyboard.press('Tab')
      order.push(await focusedName(page))
      if (order.at(-1) === firstRow) break
    }
    const trail = order.join(' | ')
    // the two buttons stand right before the table's controls
    expect(order.slice(-3), trail).toEqual([
      c.openAll.action,
      c.closeAll.action,
      firstRow,
    ])
    // after the app frame's controls (the rail from 64rem), and below it the back button
    if (width < 1024) {
      expect(order.at(-4), trail).toMatch(/^Back/)
    } else {
      expect(order.indexOf(en.rail.courses), trail).toBeGreaterThanOrEqual(0)
    }

    await closeAll.focus()
    await page.keyboard.press('Shift+Tab')
    await expect(openAll).toBeFocused()
    await expect(openAll).toHaveCSS('outline-style', 'solid')
    await expect(openAll).toHaveCSS('outline-width', '2px')
    const sent = state.sent.length
    await page.keyboard.press('Enter')
    await expect(page.getByText(c.openAll.done)).toBeVisible()
    expect(state.sent.slice(sent)).toEqual(['PUT'])
    await expect(openAll).toBeFocused()

    await page.keyboard.press('Tab')
    await expect(closeAll).toBeFocused()
    await expect(closeAll).toHaveCSS('outline-style', 'solid')
    await expect(closeAll).toHaveCSS('outline-width', '2px')
    await page.keyboard.press('Space')
    const dialog = page.getByRole('dialog')
    const keep = dialog.getByRole('button', { name: c.closeAll.keep })
    const close = dialog.getByRole('button', { name: en.ui.closeDialog })
    const confirm = dialog.getByRole('button', { name: c.closeAll.confirm })
    await expect(keep).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(close).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(keep).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(confirm).toBeFocused()
    // focus does not reach the page behind: past the last button it is in the dialog or in
    // the browser's own controls
    for (let step = 0; step < 4; step++) {
      await page.keyboard.press('Tab')
      expect(
        await page.evaluate(
          () =>
            document.activeElement === document.body ||
            !!document.activeElement?.closest('dialog'),
        ),
      ).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(closeAll).toBeFocused()
    expect(state.sent.slice(sent)).toEqual(['PUT'])
  }
})
