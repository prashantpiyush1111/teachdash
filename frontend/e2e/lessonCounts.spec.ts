import { expect, test, type Locator, type Page } from '@playwright/test'
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi } from './accounts'

// The count line of the lesson tree's rows (web-content-structure R21) against mocked
// answers: where it starts and how it wraps are browser layout.

const longTitle = 'Ы'.repeat(200)
const manyTitle = 'Двадцать частей'

async function mockLesson(page: Page) {
  const parts = ['Словарь', 'Диалоги'].map((title, index) => ({
    id: `p${index + 1}`,
    title,
    position: index + 1,
  }))
  const item = (id: string, position: number) => ({
    id,
    type: 'theory',
    title: null,
    payload: { text: 'Привет' },
    position,
    version: 1,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  })
  await page.route('**/api/teacher/courses/c1', (route) =>
    route.fulfill({
      json: {
        id: 'c1',
        title: 'Русский язык',
        instructionLanguage: 'ru',
        targetLanguage: null,
      },
    }),
  )
  await page.route('**/api/teacher/courses/c1/lessons', (route) =>
    route.fulfill({
      json: [
        {
          id: 'l1',
          title: longTitle,
          position: 1,
          partCount: 2,
          itemCount: 3,
        },
        {
          id: 'l2',
          title: manyTitle,
          position: 2,
          partCount: 20,
          itemCount: 1000,
        },
      ],
    }),
  )
  await page.route('**/api/teacher/courses/c1/lessons/l1/parts', (route) =>
    route.fulfill({ json: parts }),
  )
  await page.route(
    '**/api/teacher/courses/c1/lessons/l1/parts/*/items',
    (route) =>
      route.fulfill({
        json: route.request().url().includes('/p1/')
          ? [item('i1', 1)]
          : [item('i2', 1), item('i3', 2)],
      }),
  )
}

// Where the text of a lesson's name and of its count line sit, and whether either is cut.
async function rowOf(tree: Locator, title: string) {
  return tree
    .getByRole('link', { name: title, exact: true })
    .evaluate((link) => {
      const count = link.closest('li')!.querySelector(':scope > p')!
      const measure = (element: Element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const lines = Array.from(range.getClientRects())
        const style = getComputedStyle(element)
        return {
          left: Math.min(...lines.map((line) => line.left)),
          right: Math.max(...lines.map((line) => line.right)),
          top: Math.min(...lines.map((line) => line.top)),
          bottom: Math.max(...lines.map((line) => line.bottom)),
          boxRight: element.getBoundingClientRect().right,
          cut: element.scrollWidth > element.clientWidth + 1,
          overflow: style.textOverflow,
          height: element.getBoundingClientRect().height,
          lineHeight: parseFloat(style.lineHeight),
        }
      }
      return {
        name: measure(link),
        count: measure(count),
        text: count.textContent,
      }
    })
}

async function expectWrapped(tree: Locator) {
  const long = await rowOf(tree, longTitle)
  const many = await rowOf(tree, manyTitle)
  expect(long.text).toBe('2\u00a0части, 3\u00a0элемента')
  expect(many.text).toMatch(/^20\u00a0частей, 1\s?000\u00a0элементов$/)
  // the 200-letter name takes several lines
  expect(long.name.height).toBeGreaterThan(3 * long.name.lineHeight)
  for (const row of [long, many]) {
    expect(Math.abs(row.count.left - row.name.left)).toBeLessThanOrEqual(1)
    expect(row.count.top).toBeGreaterThanOrEqual(row.name.bottom - 1)
    for (const text of [row.name, row.count]) {
      expect(text.cut).toBe(false)
      expect(text.overflow).not.toBe('ellipsis')
      expect(text.right).toBeLessThanOrEqual(text.boxRight + 1)
    }
  }
  const sideways = await tree.evaluate((element) => {
    const scrollers = [element, ...element.querySelectorAll('*')].filter(
      (node) => ['auto', 'scroll'].includes(getComputedStyle(node).overflowX),
    )
    const page = document.documentElement
    return [element, page, ...scrollers].some(
      (node) => node.scrollWidth > node.clientWidth,
    )
  })
  expect(sideways).toBe(false)
}

test('[web-content-structure/R21-S11] Long names and counts wrap inside the tree', async ({
  page,
  playwright,
  baseURL,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop-chromium',
    'There is no lesson tree on a phone',
  )
  // given the UI in Russian and the lesson with the 200-letter title open
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await chooseLanguage(page, 'ru')
  await mockLesson(page)

  // when the tree is shown in place at 80rem
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/teacher/courses/c1/lessons/l1')
  const tree = page.getByRole('navigation', { name: ru.tree.label })
  await expect(tree.getByRole('link', { name: 'Диалоги' })).toBeVisible()

  // then each count starts under its name and both wrap inside the tree
  await expectWrapped(tree)

  // and the same in the drawer at 1024 px
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.getByRole('button', { name: ru.tree.show }).click()
  const drawer = page.getByRole('dialog', { name: ru.tree.label })
  await expect(drawer.getByRole('link', { name: 'Диалоги' })).toBeVisible()
  await expectWrapped(drawer)
})
