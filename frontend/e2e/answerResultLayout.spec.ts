import {
  expect,
  test,
  type Page,
  type PlaywrightWorkerArgs,
} from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import { loginInUi } from './accounts'
import { settle } from './layout'
import {
  colours,
  lessonUrl,
  seedStudent,
  textSegment,
  type SeedItem,
  type Seeded,
} from './studentSetup'

// Where the result rows, the banner and "Send" of the three answer types stand
// (web-student-content R4, R5).

const verbs: SeedItem = {
  type: 'dropdown',
  title: 'Verbs',
  payload: {
    segments: [
      textSegment('The cat '),
      { type: 'gap', options: ['is', 'was'], correct: 0 },
      textSegment(' here, the '),
      { type: 'gap', options: ['dog', 'cat'], correct: 0 },
      textSegment(' and it '),
      { type: 'gap', options: ['was', 'were'], correct: 0 },
      textSegment(' late.'),
    ],
  },
}
const words: SeedItem = {
  type: 'matching',
  title: 'Words',
  payload: {
    pairs: [
      { left: 'apple', right: 'яблоко' },
      { left: 'dog', right: 'собака' },
      { left: 'house', right: 'дом' },
    ],
  },
}

// One answer per item with a correct and a wrong unit.
const answers = [
  ['kitty', 'nope', 'mat'],
  [0, 1, 0],
  ['яблоко', 'дом', 'собака'],
]

async function seed(
  page: Page,
  playwright: PlaywrightWorkerArgs['playwright'],
  baseURL: string | undefined,
) {
  return seedStudent(page, playwright, baseURL, [
    {
      title: 'Greetings',
      open: true,
      parts: [{ title: 'Warm-up', items: [colours, verbs, words] }],
    },
  ])
}

async function answerAll(page: Page, seeded: Seeded) {
  const lesson = seeded.lessons[0]
  const token = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'XSRF-TOKEN',
  )!.value
  for (const [index, answer] of answers.entries()) {
    const response = await page.request.put(
      `/api/student/courses/${seeded.courseId}/lessons/${lesson.id}/items/${lesson.itemIds[index]}/answer`,
      { headers: { 'X-XSRF-TOKEN': token }, data: { answer } },
    )
    expect(response.status(), 'sending an answer').toBe(200)
  }
}

const sendButtons = (page: Page) =>
  page.getByRole('button', { name: en.studentLesson.send, exact: true })

async function openLesson(page: Page, seeded: Seeded) {
  await page.goto(lessonUrl(seeded))
  await expect(sendButtons(page)).toHaveCount(3)
  await settle(page)
}

async function tokenPx(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement('div')
    probe.style.width = `var(${name})`
    document.body.append(probe)
    const width = probe.getBoundingClientRect().width
    probe.remove()
    return width
  }, token)
}

// The vertical edges of a form: where the View ends (with its unit messages), the banner,
// the "Send" button and the result block.
function edges(page: Page, index: number) {
  return page
    .locator('form')
    .nth(index)
    .evaluate((form) => {
      const button = form.querySelector('button[type="submit"]')!
      const banner = form.querySelector('[role="alert"]')
      const children = [...form.children]
      const sendAt = children.findIndex((child) => child.contains(button))
      const view = children
        .slice(0, sendAt)
        .map((child) => child.getBoundingClientRect())
        .filter((box) => box.height > 1)
      const send = button.getBoundingClientRect()
      // the result block is the child with the rows; "Answer again" follows it (R8-S1)
      const result = children.find((child) => child.querySelector('ol'))
      return {
        viewEnd: Math.max(...view.map((box) => box.bottom)),
        banner: banner?.getBoundingClientRect().toJSON() as DOMRect | undefined,
        sendTop: send.top,
        sendBottom: send.bottom,
        resultTop: result?.getBoundingClientRect().top,
      }
    })
}

function expectGap(actual: number, expected: number, what: string) {
  expect(Math.abs(actual - expected), `${what}: ${actual}px`).toBeLessThan(1)
}

for (const width of [1280, 360]) {
  test(`[web-student-content/R4-S19] The View stands apart from the banner and Send at ${width} px`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    const seeded = await seed(page, playwright, baseURL)
    await openLesson(page, seeded)
    const block = await tokenPx(page, '--space-block')
    const group = await tokenPx(page, '--space-group')

    const expectSendUnderView = async (state: string) => {
      for (const index of [0, 1, 2]) {
        await settle(page)
        const at = await edges(page, index)
        expect(at.banner).toBeUndefined()
        expectGap(at.sendTop - at.viewEnd, block, `${state}, item ${index}`)
      }
    }
    await expectSendUnderView('idle')

    // Unit messages: gap fill from a stubbed 400, the others from their own check.
    await page.route(
      `**/items/${seeded.lessons[0].itemIds[0]}/answer`,
      (route) =>
        route.fulfill({
          status: 400,
          contentType: 'application/problem+json',
          body: JSON.stringify({
            status: 400,
            code: 'VALIDATION_FAILED',
            errors: [{ field: 'answer[0]', code: 'TOO_LONG' }],
          }),
        }),
    )
    for (const index of [0, 1, 2]) {
      await sendButtons(page).nth(index).click()
      await expect(
        page
          .locator('form')
          .nth(index)
          .locator('[aria-invalid="true"]')
          .first(),
      ).toBeVisible()
      await expect(sendButtons(page).nth(index)).toBeEnabled()
    }
    await expectSendUnderView('unit messages')

    // A stored result, then a refused send for the banner.
    await page.unrouteAll()
    await answerAll(page, seeded)
    await openLesson(page, seeded)
    await expect(page.locator('form ol[aria-label]')).not.toHaveCount(0)
    await page.route('**/items/*/answer', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/problem+json',
        body: JSON.stringify({ status: 500, code: 'INTERNAL_ERROR' }),
      }),
    )
    for (const index of [0, 1, 2]) {
      await settle(page)
      const idle = await edges(page, index)
      expectGap(idle.resultTop! - idle.sendBottom, block, `result ${index}`)

      await sendButtons(page).nth(index).click()
      await expect(
        page.locator('form').nth(index).getByRole('alert'),
      ).toHaveText(en.studentLesson.sendFailed)
      await expect(sendButtons(page).nth(index)).toBeEnabled()
      await settle(page)
      const at = await edges(page, index)
      expectGap(at.banner!.top - at.viewEnd, block, `banner, item ${index}`)
      expectGap(at.sendTop - at.banner!.bottom, group, `Send, item ${index}`)
      expectGap(at.resultTop! - at.sendBottom, block, `result ${index}`)
    }
  })
}

// For each list of result rows: where every line of text and every mark stand, against the
// word and the icon of the result line above the list.
function rowEdges(page: Page) {
  return page.locator('main ol[aria-label]').evaluateAll((lists) =>
    lists.map((list) => {
      const line = list.previousElementSibling!
      const textX = (node: Element) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return range.getClientRects()[0].x
      }
      const centre = (node: Element) => {
        const box = node.getBoundingClientRect()
        return box.x + box.width / 2
      }
      const rows = [...list.querySelectorAll(':scope > li')]
      return {
        word: textX(line.querySelector('span')!),
        icon: centre(line.querySelector('svg')!),
        lines: rows.flatMap((row) =>
          [
            ...row.querySelectorAll(
              ':scope > div > :nth-child(2), :scope > div > p, :scope > div > div',
            ),
          ].map(textX),
        ),
        marks: rows.map((row) => {
          const svg = row.querySelector(':scope > span svg')!
          return {
            centre: centre(svg),
            width: svg.getBoundingClientRect().width,
          }
        }),
      }
    }),
  )
}

async function expectRowsOnTheWordEdge(page: Page, where: string) {
  await expect(page.locator('main ol[aria-label]')).toHaveCount(3)
  await settle(page)
  const small = await tokenPx(page, '--icon-size-small')
  const lists = await rowEdges(page)
  // Label lines, matching's "Your match" lines and the right-answer lines of wrong rows.
  expect(lists.map((list) => list.lines.length)).toEqual([4, 4, 8])
  for (const [index, list] of lists.entries()) {
    for (const x of list.lines) {
      expect(
        Math.abs(x - list.word),
        `${where}, item ${index}: line at ${x}, word at ${list.word}`,
      ).toBeLessThanOrEqual(0.5)
    }
    for (const mark of list.marks) {
      expect(mark.width, `${where}, item ${index}: mark width`).toBe(small)
      expect(
        Math.abs(mark.centre - list.icon),
        `${where}, item ${index}: mark centre`,
      ).toBeLessThanOrEqual(0.5)
    }
  }
}

for (const width of [1280, 360]) {
  test(`[web-student-content/R5-S9] The row text starts where the result word starts at ${width} px`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    const seeded = await seed(page, playwright, baseURL)
    await answerAll(page, seeded)
    await openLesson(page, seeded)
    await expectRowsOnTheWordEdge(page, 'lesson page')

    await page.context().clearCookies()
    await loginInUi(page, seeded.teacher, /\/teacher$/)
    await page.goto(
      `/teacher/courses/${seeded.courseId}/students/${seeded.studentId}/lessons/${seeded.lessons[0].id}`,
    )
    await expectRowsOnTheWordEdge(page, 'results page')
  })
}
