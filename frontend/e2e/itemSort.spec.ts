import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
} from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi, tabKey } from './accounts'
import { post } from './itemSetup'
import { settle } from './layout'

// The "Sorting into columns" item type (web-item-sort R1, R2) against the real backend: the row
// in the outline, the picker's group, the draft flow, the layout of a column, the keys of the
// remove dialog, the new column's focus and the limits with the sticky footer. A run is 1280 CSS
// px wide on desktop-chromium and 360 on the two phone projects; a test that is for one kind
// says so in its first line. The layout is asserted as a rule read from the DOM and no width is
// fixed; the widths a run measures are attached to the test as annotations.

let phone = false
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) => {
  phone = testInfo.project.name !== 'desktop-chromium'
})

type Lang = 'en' | 'ru'

const copy = (lang: Lang) => (lang === 'ru' ? ru : en)

// A teacher, a course, a lesson "Greetings" and one part "Vocabulary" through the API, then the
// width of the run set. The course of a Russian run teaches no language (`null`), as the other
// item specs have it.
async function setup(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
  lang: Lang = 'en',
  width = phone ? 360 : 1280,
) {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  if (lang === 'ru') await chooseLanguage(page, 'ru')
  const course = await post(page, 'teacher/courses', {
    title: 'English B1',
    instructionLanguage: lang === 'ru' ? 'ru' : 'en',
    targetLanguage: lang === 'ru' ? null : 'en',
  })
  const lessons = `teacher/courses/${course.id}/lessons`
  const lesson = await post(page, lessons, { title: 'Greetings' })
  const part = await post(page, `${lessons}/${lesson.id}/parts`, {
    title: 'Vocabulary',
  })
  const itemsPath = `${lessons}/${lesson.id}/parts/${part.id}/items`
  const url = `/teacher/courses/${course.id}/lessons/${lesson.id}`
  await page.setViewportSize({ width, height: 800 })
  return {
    itemsPath,
    url,
    open: async (query = '') => {
      await page.goto(`${url}${query}`)
      // an editor view at 360 has no "Add item"; the item's own pane is the sign
      if (query) await expect(pane(page, lang)).toBeVisible()
      else {
        await expect(
          page.getByRole('button', { name: copy(lang).items.add }).first(),
        ).toBeVisible()
      }
    },
  }
}

const pane = (page: Page, lang: Lang = 'en') =>
  page.getByRole('region', { name: copy(lang).items.editor.label })
const outline = (page: Page, lang: Lang = 'en') =>
  page.getByRole('list', {
    name: copy(lang).items.listLabel.replace('{{title}}', 'Vocabulary'),
  })
const saveButton = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.editor.save,
    exact: true,
  })
const backButton = (page: Page) =>
  page.getByRole('button', { name: 'Back: Greetings' })
const name = (template: string, values: Record<string, number | string>) =>
  Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{{${key}}}`, String(value)),
    template,
  )
const columnOf = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('group', {
    name: name(copy(lang).items.sort.columnHeading, { number }),
    exact: true,
  })
const titleOf = (page: Page, number: number, lang: Lang = 'en') =>
  columnOf(page, number, lang).getByRole('textbox', {
    name: copy(lang).items.sort.titleLabel,
    exact: true,
  })
const wordsOf = (page: Page, number: number, lang: Lang = 'en') =>
  columnOf(page, number, lang).getByRole('textbox', {
    name: copy(lang).items.sort.wordsLabel,
    exact: true,
  })
const wordButton = (
  page: Page,
  which: 'up' | 'down',
  number: number,
  lang: Lang = 'en',
) =>
  pane(page, lang).getByRole('button', {
    name: name(copy(lang).items.move[`${which}For`], {
      title: name(copy(lang).items.sort.columnHeading, { number }),
    }),
    exact: true,
  })
const removeButton = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: name(copy(lang).items.sort.removeColumnFor, { number }),
    exact: true,
  })
const addColumn = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.sort.addColumn,
    exact: true,
  })
const headings = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('heading', {
    level: 3,
    name: /^(Column|Столбец) \d+$/,
  })

// "Add item", then the entry "Sorting into columns" (or «Сортировка по столбцам»).
async function pickSort(page: Page, lang: Lang = 'en') {
  // a pick is ignored while the part's items are still loading: wait for the empty part
  await expect(page.getByText(copy(lang).items.empty)).toBeVisible()
  await page
    .getByRole('button', { name: copy(lang).items.add })
    .first()
    .click()
  const entry = page
    .getByRole('list', { name: copy(lang).items.picker.label })
    .getByRole('button', {
      name: new RegExp(copy(lang).items.types.sort.full),
    })
  await entry.click()
  await expect(page).toHaveURL(/\?item=new$/)
}

// Every request of the API sent from now on.
function recordRequests(page: Page) {
  const sent: Request[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/')) sent.push(request)
  })
  return sent
}

const writes = (sent: Request[]) =>
  sent.filter((request) => request.method() !== 'GET')

const postItem = (page: Page) =>
  page.waitForResponse(
    (item) =>
      item.request().method() === 'POST' && item.url().endsWith('/items'),
  )

async function noSideScroll(page: Page) {
  await settle(page)
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0)
}

// Whether some point of `locator` that lies in the window is the topmost element there, so
// the element is not entirely hidden behind the footer, the tab bar or anything else.
function notHidden(locator: Locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = r.x + Math.min(r.width / 2, 8)
    const top = Math.max(r.top, 0)
    const bottom = Math.min(r.bottom, window.innerHeight)
    for (let y = top + 1; y < bottom; y += 4) {
      const hit = document.elementFromPoint(x, y)
      if (hit !== null && (hit === el || el.contains(hit))) return true
    }
    return false
  })
}

// The boxes that can cover a field: the footer of the pane and, where the tab bar is shown (a
// run at 360), the tab bar.
async function coversOf(page: Page, lang: Lang = 'en') {
  const covers = [(await pane(page, lang).locator('footer').boundingBox())!]
  const bar = page.getByRole('navigation', { name: copy(lang).rail.label })
  if (page.viewportSize()!.width <= 400 && (await bar.isVisible()))
    covers.push((await bar.boundingBox())!)
  return covers
}

// How far the box of `locator` reaches under the footer of the pane and, at 360, the tab bar,
// in CSS px (0 or less: clear of both).
async function overlaps(page: Page, locator: Locator, lang: Lang = 'en') {
  const covers = await coversOf(page, lang)
  const box = (await locator.boundingBox())!
  return covers.map(
    (cover) =>
      Math.min(box.y + box.height, cover.y + cover.height) -
      Math.max(box.y, cover.y),
  )
}

// Waits until the page has stopped scrolling (a focus may scroll it smoothly in WebKit).
async function scrollSettled(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const before = window.scrollY
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(window.scrollY - before)),
            )
          }),
      ),
    )
    .toBe(0)
}

async function expectClear(page: Page, locator: Locator, lang: Lang = 'en') {
  await scrollSettled(page)
  expect(await notHidden(locator)).toBe(true)
  for (const overlap of await overlaps(page, locator, lang))
    expect(overlap).toBeLessThanOrEqual(1)
}

// A CSS value of a token as the browser computes it (a colour or a length).
function resolved(page: Page, property: string, value: string) {
  return page.evaluate(
    ([property, token]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(property, token)
      document.body.append(probe)
      const result = getComputedStyle(probe).getPropertyValue(property)
      probe.remove()
      return result
    },
    [property, value],
  )
}

const px = async (page: Page, token: string) =>
  parseFloat(await resolved(page, 'width', `var(${token})`))

type Rect = { x: number; y: number; width: number; height: number }
const rectOf = (locator: Locator): Promise<Rect> =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
const right = (r: Rect) => r.x + r.width
const bottom = (r: Rect) => r.y + r.height
const centreY = (r: Rect) => r.y + r.height / 2
const near = (a: number, b: number, by = 1) =>
  expect(Math.abs(a - b), `${a} is within ${by} of ${b}`).toBeLessThanOrEqual(
    by,
  )
const touches = (a: Rect, b: Rect) =>
  a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y

// ---- The row in the outline (R1-S4) ----

const titlesOf = (lang: Lang) =>
  lang === 'ru'
    ? [
        'Животные, которые живут в лесах и горах на севере',
        'Фрукты, которые растут на деревьях в садах на юге',
      ]
    : [
        'Animals that live in the forests and the mountains of the north',
        'Fruit that grows on trees in the orchards and gardens of the south',
      ]

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-sort/R1-S4] The row shows the icon, the short name and the titles, wrapped (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given a part with a theory item and a sort item with two long titles
    const lesson = await setup(page, playwright, baseURL, lang, 1280)
    const theory =
      lang === 'ru' ? 'Привет, меня зовут Анна.' : 'Hello, my name is Anna.'
    await post(page, lesson.itemsPath, {
      type: 'theory',
      payload: { text: theory },
    })
    const titles = titlesOf(lang)
    await post(page, lesson.itemsPath, {
      type: 'sort',
      payload: {
        columns: [
          { title: titles[0], words: ['cat', 'dog'] },
          { title: titles[1], words: ['apple'] },
        ],
      },
    })
    const full = titles.join(' / ')
    const short = copy(lang).items.types.sort.short

    for (const width of phone ? [360] : [1280, 360]) {
      await page.setViewportSize({ width, height: 800 })
      await lesson.open()
      const at = `${lang} at ${width}`
      const row = outline(page, lang).getByRole('button', {
        name: `${short}, ${full}`,
        exact: true,
      })
      await expect(row).toBeVisible()
      await settle(page)

      // when the teacher opens the lesson page, then the row has the muted icon, the short name
      // in the type column without breaking the word, and the whole text wrapped, never clamped
      const read = await row.evaluate((el) => {
        const [icon, type, text] = [...el.querySelectorAll(':scope > span')]
        const lines = (node: Element) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return new Set(
            [...range.getClientRects()].map((r) => Math.round(r.y)),
          ).size
        }
        const textStyle = getComputedStyle(text)
        return {
          svgs: icon.querySelectorAll('svg').length,
          iconColor: getComputedStyle(icon).color,
          type: type.textContent,
          typeLines: lines(type),
          typeOver: type.scrollWidth - type.clientWidth,
          typeWidth: type.getBoundingClientRect().width,
          text: text.textContent,
          textLines: lines(text),
          textOver: text.scrollHeight - text.clientHeight,
          textHeight: text.getBoundingClientRect().height,
          line: parseFloat(textStyle.lineHeight),
          ellipsis: textStyle.textOverflow,
          clamp: textStyle.getPropertyValue('-webkit-line-clamp'),
        }
      })
      expect(read.svgs, at).toBe(1)
      expect(read.iconColor, at).toBe(
        await resolved(page, 'color', 'var(--color-text-muted)'),
      )
      expect(read.type, at).toBe(short)
      expect(read.typeLines, at).toBe(1)
      expect(read.typeOver, at).toBeLessThanOrEqual(0)
      expect(read.typeWidth, at).toBeLessThanOrEqual(
        (await px(page, '--type-label-width')) + 0.5,
      )
      expect(read.text, at).toBe(full)
      expect(read.ellipsis, at).not.toBe('ellipsis')
      expect(['none', '', 'normal'], at).toContain(read.clamp)
      expect(read.textOver, at).toBeLessThanOrEqual(0)
      expect(read.textHeight, at).toBeGreaterThanOrEqual(
        read.textLines * read.line - 1,
      )
      if (width === 360) expect(read.textLines, at).toBeGreaterThan(1)
      // the theory row beside it is not the selected one, and nothing scrolls sideways
      await expect(
        outline(page, lang).getByRole('button', {
          name: new RegExp(theory.slice(0, 10)),
        }),
      ).not.toHaveAttribute('aria-current', /.*/)
      await noSideScroll(page)

      // when the teacher chooses the row, the editor heading is the full name, and where the
      // outline stays beside it the row is marked as selected
      await row.click()
      await expect(
        pane(page, lang).getByRole('heading', {
          level: 2,
          name: copy(lang).items.types.sort.full,
        }),
      ).toBeVisible()
      await expect(titleOf(page, 1, lang)).toHaveValue(titles[0])
      await expect(wordsOf(page, 1, lang)).toHaveValue('cat\ndog')
      if (width > 360) await expect(row).toHaveAttribute('aria-current', 'true')
      await noSideScroll(page)
    }
  })
}

// ---- The picker's group (R4-S1) ----

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-sort/R4-S1] The picker lists "Sorting into columns" after "Ordering" in the group "Order and match" (${lang}, browser)`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the lesson page, at 1280 and at 360 CSS px
    const lesson = await setup(page, playwright, baseURL, lang, 1280)
    const t = copy(lang).items

    for (const width of phone ? [360] : [1280, 360]) {
      await page.setViewportSize({ width, height: 800 })
      await lesson.open()
      const at = `${lang} at ${width}`
      const sent = recordRequests(page)

      // when the teacher presses "Add item" (a pick is ignored while the items are loading)
      await expect(page.getByText(t.empty)).toBeVisible()
      await page.getByRole('button', { name: t.add }).first().click()
      const picker = page.getByRole('list', { name: t.picker.label })
      await expect(picker).toBeVisible()
      await settle(page)

      // then the group "Order and match" lists "Matching", "Ordering" and "Sorting into
      // columns" in this order, each a native button with its icon, the name in 600 and the
      // muted line, nothing of it clipped, and the other groups hold their entries
      const group = picker.getByRole('list', { name: t.groups.orderMatch })
      const buttons = group.getByRole('button')
      await expect(buttons, at).toHaveCount(3)
      for (const [at2, code] of (
        ['matching', 'reorder', 'sort'] as const
      ).entries()) {
        const entry = buttons.nth(at2)
        await expect(entry, at).toContainText(t.types[code].full)
        await expect(entry, at).toContainText(t.types[code].description)
        await expect(entry.locator('svg'), at).toHaveCount(1)
        await expect(
          entry.getByText(t.types[code].full, { exact: true }),
        ).toHaveCSS('font-weight', '600')
        await expect(
          entry.getByText(t.types[code].description, { exact: true }),
        ).toHaveCSS(
          'color',
          await resolved(page, 'color', 'var(--color-text-muted)'),
        )
        const clipped = await entry.evaluate((el) =>
          [el, ...el.querySelectorAll('*')].map((node) => [
            node.scrollWidth - node.clientWidth,
            node.scrollHeight - node.clientHeight,
          ]),
        )
        for (const [across, down] of clipped) {
          expect(across, at).toBeLessThanOrEqual(0)
          expect(down, at).toBeLessThanOrEqual(0)
        }
      }
      for (const [key, count] of [
        ['material', 1],
        ['gaps', 2],
        ['questions', 4],
      ] as const) {
        await expect(
          picker.getByRole('list', { name: t.groups[key] }).getByRole('button'),
          `${at} ${key}`,
        ).toHaveCount(count)
      }
      const [before, after] = await Promise.all([
        rectOf(picker.getByRole('list', { name: t.groups.questions })),
        rectOf(group),
      ])
      expect(bottom(before), at).toBeLessThanOrEqual(after.y + 1)
      await noSideScroll(page)

      // and a pick of "Sorting into columns" opens the draft and sends nothing
      await buttons.nth(2).click()
      await expect(page).toHaveURL(/\?item=new$/)
      await expect(titleOf(page, 1, lang)).toBeVisible()
      await settle(page)
      expect(sent.map((request) => request.url())).toEqual([])
    }
  })
}

// ---- The pick and the first Save (R1-S5), Discard (R1-S6) ----

test('[web-item-sort/R1-S5] A pick of "Sorting into columns" opens the draft and the first Save creates the item, against the real backend', async ({
  page,
  playwright,
  baseURL,
}, info) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)

  // when the teacher activates "Sorting into columns"
  await pickSort(page)

  // then no request was sent, the editor shows two columns with their titles and words empty,
  // the counts, the counters, the word buttons disabled where R2-S3 says and the muted preview
  // line in place of the box
  await expect(headings(page)).toHaveCount(2)
  for (const number of [1, 2]) {
    await expect(titleOf(page, number)).toHaveValue('')
    await expect(wordsOf(page, number)).toHaveValue('')
    await expect(
      columnOf(page, number).getByText('0 of 25 words', { exact: true }),
    ).toBeVisible()
    await expect(removeButton(page, number)).toBeDisabled()
  }
  await expect(pane(page).getByText('Columns: 2 of 10')).toBeVisible()
  await expect(
    pane(page).getByText('Words in all columns: 0 of 50'),
  ).toBeVisible()
  await expect(wordButton(page, 'up', 1)).toBeDisabled()
  await expect(wordButton(page, 'down', 1)).toBeEnabled()
  await expect(wordButton(page, 'up', 2)).toBeEnabled()
  await expect(wordButton(page, 'down', 2)).toBeDisabled()
  await expect(pane(page).getByText(en.items.draft.preview)).toBeVisible()
  await expect(pane(page).getByText(en.items.draft.notSaved)).toBeVisible()
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])
  const top = await titleOf(page, 1).evaluate(
    (el) => el.getBoundingClientRect().top + window.scrollY,
  )
  info.annotations.push({
    type: 'measured',
    description: `first title input top ${top}`,
  })

  // and at 1280 the part holds one row with the note, at 360 no draft row is shown; the address
  // holds `?item=new`
  if (phone) {
    await expect(
      page.getByRole('list', { name: en.parts.listLabel }),
    ).toHaveCount(0)
    await expect(backButton(page)).toBeVisible()
  } else {
    await expect(outline(page).getByRole('button')).toHaveCount(1)
    await expect(
      outline(page).getByRole('button', {
        name: 'Sort, Not saved yet',
        exact: true,
      }),
    ).toBeVisible()
  }
  await expect(page).toHaveURL(/\?item=new$/)

  // when the titles and the words are typed, then the counts and the total follow
  await titleOf(page, 1).fill('Animals')
  await wordsOf(page, 1).fill('cat\ndog')
  await titleOf(page, 2).fill('Fruit')
  await wordsOf(page, 2).fill('apple')
  await expect(
    columnOf(page, 1).getByText('2 of 25 words', { exact: true }),
  ).toBeVisible()
  await expect(
    columnOf(page, 2).getByText('1 of 25 words', { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByText('Words in all columns: 3 of 50'),
  ).toBeVisible()
  expect(writes(sent)).toEqual([])

  // and "Save" is pressed once
  const [response] = await Promise.all([
    postItem(page),
    saveButton(page).click(),
  ])

  // then exactly one POST was sent, with that body and no title
  const posts = writes(sent)
  expect(posts).toHaveLength(1)
  expect(posts[0].postDataJSON()).toEqual({
    type: 'sort',
    payload: {
      columns: [
        { title: 'Animals', words: ['cat', 'dog'] },
        { title: 'Fruit', words: ['apple'] },
      ],
    },
  })
  expect(Object.keys(posts[0].postDataJSON())).not.toContain('title')

  // and the 201 gives the new id in the address, the note, the box with the View and the focus
  // on the heading
  expect(response.status()).toBe(201)
  const created = (await response.json()) as { id: string | number }
  await expect(page).toHaveURL(new RegExp(`\\?item=${created.id}$`))
  await expect(
    pane(page).getByText(en.items.editor.note.saved, { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByRole('heading', {
      level: 2,
      name: en.items.types.sort.full,
    }),
  ).toBeFocused()
  await expect(
    pane(page).getByRole('heading', { name: en.items.editor.preview.heading }),
  ).toBeVisible()

  // and the part holds exactly one row with the new id (at 360 after the back button)
  if (phone) {
    await expect(backButton(page)).toBeVisible()
    await backButton(page).click()
  }
  await expect(outline(page).getByRole('button')).toHaveCount(1)
  await expect(
    outline(page).getByRole('button', {
      name: 'Sort, Animals / Fruit',
      exact: true,
    }),
  ).toBeVisible()
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as { id: string | number }[]
  expect(listed.map((item) => item.id)).toEqual([created.id])
  expect(writes(sent)).toHaveLength(1)
})

test('[web-item-sort/R1-S6] Discarding an edited sort draft sends nothing, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and edited with a title and words in column 1
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickSort(page)
  const sent = recordRequests(page)
  await titleOf(page, 1).fill('Animals')
  await wordsOf(page, 1).fill('cat\ndog')
  await expect(
    columnOf(page, 1).getByText('2 of 25 words', { exact: true }),
  ).toBeVisible()

  // when the teacher presses "Discard"
  await pane(page)
    .getByRole('button', { name: en.items.editor.discard, exact: true })
    .click()

  // then "Discard changes?" is asked first
  const dialog = page.getByRole('dialog', { name: en.items.discard.title })
  await expect(dialog).toBeVisible()
  expect(sent.map((request) => request.url())).toEqual([])

  // and after "Discard changes" focus is on "Add item" and the part holds no item
  await dialog
    .getByRole('button', { name: en.items.discard.confirm, exact: true })
    .click()
  await expect(dialog).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: en.items.add }).first(),
  ).toBeFocused()
  // (at 360 the outline is shown again, with no draft row)
  await expect(
    page.getByRole('list', { name: en.parts.listLabel }),
  ).toBeVisible()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  await expect(page).not.toHaveURL(/\?item=/)

  // and no POST and no other request of an item was sent during the run
  expect(writes(sent)).toEqual([])
  expect(
    sent.filter((request) => /\/items\/[^/?]+/.test(request.url())),
  ).toEqual([])
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as unknown[]
  expect(listed).toEqual([])
})

// ---- The layout of a column (R2-S2) ----

async function ringOf(control: Locator) {
  await control.page().keyboard.press('Shift')
  await control.focus()
  // a focus may scroll the page smoothly: read the ring and its neighbours once it has stopped
  await scrollSettled(control.page())
  return control.evaluate((el) => {
    const style = getComputedStyle(el)
    const width = parseFloat(style.outlineWidth)
    const offset = parseFloat(style.outlineOffset)
    const r = el.getBoundingClientRect()
    return {
      x: r.x - width - offset,
      y: r.y - width - offset,
      width: r.width + 2 * (width + offset),
      height: r.height + 2 * (width + offset),
      outline: width,
      offset,
      style: style.outlineStyle,
    }
  })
}

// Whether a container query or a width media query of the page's own style sheets mentions a
// class of an element of `scope`.
function widthRulesOn(scope: Locator) {
  return scope.evaluate((root) => {
    const used = new Set<string>()
    for (const el of [root, ...root.querySelectorAll('*')])
      for (const each of el.classList) used.add(each)
    const found: string[] = []
    const mentions = (rule: CSSRule) =>
      [...used].some((each) => rule.cssText.includes(`.${each}`))
    const walk = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule.constructor.name === 'CSSContainerRule' && mentions(rule))
          found.push(rule.cssText.slice(0, 60))
        if (
          rule.constructor.name === 'CSSMediaRule' &&
          /width/.test((rule as CSSMediaRule).conditionText) &&
          mentions(rule)
        )
          found.push(rule.cssText.slice(0, 60))
        if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules)
          walk((rule as CSSGroupingRule).cssRules)
      }
    }
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules)
      } catch {
        continue
      }
    }
    return found
  })
}

const hundred = (lang: Lang) => (lang === 'ru' ? 'я' : 'a').repeat(100)
const layoutPayload = (lang: Lang) => ({
  columns: [
    { title: hundred(lang), words: [hundred(lang)] },
    {
      title: lang === 'ru' ? 'Фрукты' : 'Fruit',
      words:
        lang === 'ru'
          ? [
              'яблоко',
              'груша',
              'слива',
              'вишня',
              'арбуз',
              'персик',
              'дыня',
              'лимон',
            ]
          : [
              'apple',
              'pear',
              'plum',
              'cherry',
              'melon',
              'peach',
              'lime',
              'lemon',
            ],
    },
  ],
})

const layoutWidths = () => (phone ? [360] : [1280, 1440, 1600, 1920])

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-sort/R2-S2] A column is stacked at every width, and nothing touches or overflows (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }, info) => {
    test.setTimeout(180_000)
    // given an item with two columns, one titled with 100 letters and holding a word of 100
    // letters, one holding eight short words
    const lesson = await setup(
      page,
      playwright,
      baseURL,
      lang,
      layoutWidths()[0],
    )
    const item = await post(page, lesson.itemsPath, {
      type: 'sort',
      payload: layoutPayload(lang),
    })
    const coarse = await page.evaluate(
      () => window.matchMedia('(pointer: coarse)').matches,
    )
    expect(coarse, 'the phone projects have a touch pointer').toBe(phone)

    for (const width of layoutWidths()) {
      await page.setViewportSize({ width, height: 800 })
      await lesson.open(`?item=${item.id}`)
      await expect(wordsOf(page, 2, lang)).toBeVisible()
      await expect(wordsOf(page, 2, lang)).toHaveValue(
        layoutPayload(lang).columns[1].words.join('\n'),
      )
      await settle(page)
      const at = `${lang} at ${width}`

      const space = {
        inline: await px(page, '--space-inline'),
        adjacent: await px(page, '--space-adjacent'),
        group: await px(page, '--space-group'),
        button: await px(page, '--space-button-gap'),
        section: await px(page, '--space-section'),
        border: await px(page, '--border-width'),
        strong: await px(page, '--border-width-strong'),
        focusOffset: await px(page, '--focus-offset'),
        action: await px(page, '--row-action-size'),
        control: await px(page, '--control-height'),
      }
      const formColumn = await rectOf(titleOf(page, 1, lang))
      // a third, blank column comes last (a pointer press moves the focus-visible state of
      // WebKit, so the rings of columns 1 and 2 are read before it): its head is measured for
      // the report, and a Save with no request puts the lines under its two controls
      let sent: Request[] = []
      const third = async () => {
        await addColumn(page, lang).click()
        const block = columnOf(page, 3, lang)
        const heading = await rectOf(block.getByRole('heading', { level: 3 }))
        const buttons = block.getByRole('button')
        let sum = 0
        for (let each = 0; each < 3; each++)
          sum += (await rectOf(buttons.nth(each))).width
        const wrapped = (await rectOf(buttons.first())).y >= bottom(heading) - 1
        const needs = heading.width + sum + 2 * space.button
        info.annotations.push({
          type: 'measured',
          description: `${at}: form column ${formColumn.width}, head "Column 3" needs about ${needs.toFixed(1)}, wraps ${wrapped}`,
        })
        sent = recordRequests(page)
        await saveButton(page, lang).click()
        await expect(
          block.getByText(copy(lang).items.sort.errors.words.REQUIRED, {
            exact: true,
          }),
        ).toBeVisible()
      }

      for (const number of [1, 2, 3]) {
        if (number === 3) await third()
        // the Save and a focus may scroll the page smoothly: read the boxes once it has stopped
        await scrollSettled(page)
        const block = columnOf(page, number, lang)
        const title = titleOf(page, number, lang)
        const area = wordsOf(page, number, lang)

        // no container query and no width media query reaches the column
        expect(await widthRulesOn(block), at).toEqual([])

        // one stacked block: head, Title field, Words field with its count, each
        // `--space-group` under the one before, the left edges equal, the input and the text
        // area as wide as the block, the lines and the count at most as wide
        const parts = block.locator(':scope > *')
        await expect(parts).toHaveCount(3)
        const [blockBox, headBox, titleWrap, wordsWrap] = await Promise.all([
          rectOf(block),
          rectOf(parts.nth(0)),
          rectOf(parts.nth(1)),
          rectOf(parts.nth(2)),
        ])
        const titleBox = await rectOf(title)
        const areaBox = await rectOf(area)
        near(titleBox.width, blockBox.width)
        near(areaBox.width, blockBox.width)
        for (const box of [headBox, titleWrap, wordsWrap, titleBox, areaBox])
          near(box.x, blockBox.x, 0.5)
        near(titleWrap.y - bottom(headBox), space.group, 1.5)
        near(wordsWrap.y - bottom(titleWrap), space.group, 1.5)

        // the lines and the count stand `--space-adjacent` under their control: in the words
        // field the lines (column 3 has them) under the text area, the count under the field
        const count = parts.nth(2).locator(':scope > p')
        const countBox = await rectOf(count)
        const field = parts.nth(2).locator(':scope > div')
        const fieldBox = await rectOf(field)
        near(countBox.y - bottom(fieldBox), space.adjacent, 1)
        expect(countBox.width).toBeLessThanOrEqual(blockBox.width + 0.5)
        near(countBox.x, blockBox.x, 0.5)
        if (number === 3) {
          const lines = block
            .getByText(copy(lang).items.sort.errors.words.REQUIRED, {
              exact: true,
            })
            .locator('xpath=..')
          const linesBox = await rectOf(lines)
          near(linesBox.y - bottom(areaBox), space.adjacent, 1)
          expect(linesBox.width).toBeLessThanOrEqual(blockBox.width + 0.5)
          near(linesBox.x, blockBox.x, 0.5)
          const titleLines = block.getByText(
            copy(lang).items.sort.errors.title.REQUIRED,
            { exact: true },
          )
          near(
            (await rectOf(titleLines)).y - bottom(titleBox),
            space.adjacent,
            1,
          )
        }

        // the head: the heading and the three word buttons; it wraps under the heading by the
        // same rule, and the buttons are a control high and apart
        const heading = block.getByRole('heading', { level: 3 })
        const head = parts.nth(0)
        const buttons = head.getByRole('button')
        await expect(buttons).toHaveCount(3)
        const headingBox = await rectOf(heading)
        const actionsBox = await rectOf(buttons.first().locator('xpath=..'))
        const headGap = await head.evaluate((el) => ({
          column: parseFloat(getComputedStyle(el).columnGap),
          row: parseFloat(getComputedStyle(el).rowGap),
        }))
        const headNeeds = headingBox.width + headGap.column + actionsBox.width
        if (Math.abs(headNeeds - headBox.width) > 1) {
          expect(
            actionsBox.y >= bottom(headingBox) - 1,
            `${at} column ${number}: the head wraps by the rule`,
          ).toBe(headNeeds > headBox.width)
        }
        if (actionsBox.y >= bottom(headingBox) - 1)
          expect(actionsBox.y - bottom(headingBox)).toBeGreaterThanOrEqual(
            headGap.row - 1,
          )
        const buttonBoxes = await Promise.all(
          [0, 1, 2].map((each) => rectOf(buttons.nth(each))),
        )
        for (const [each, box] of buttonBoxes.entries()) {
          expect(box.height).toBeGreaterThanOrEqual(
            (coarse ? space.control : space.action) - 0.5,
          )
          expect(bottom(box)).toBeLessThanOrEqual(titleWrap.y - 1)
          expect(touches(box, titleBox)).toBe(false)
          expect(touches(box, areaBox)).toBe(false)
          if (each === 0) continue
          const before = buttonBoxes[each - 1]
          if (Math.abs(centreY(before) - centreY(box)) < 2)
            near(box.x - right(before), space.button)
          else
            expect(box.y - bottom(before)).toBeGreaterThanOrEqual(
              space.inline - 1,
            )
        }

        if (number !== 3) {
          // the focus ring of a button, of the input and of the text area is complete and touches
          // no neighbour; a focus may scroll the page, so the neighbours are read again after each
          const live = async () => ({
            buttons: await Promise.all(
              [0, 1, 2].map((each) => rectOf(buttons.nth(each))),
            ),
            title: await rectOf(title),
            area: await rectOf(area),
          })
          const expectRing = (
            ring: Awaited<ReturnType<typeof ringOf>>,
            label: string,
          ) => {
            expect(ring.style, label).not.toBe('none')
            expect(ring.outline, label).toBeCloseTo(space.strong, 1)
            expect(ring.offset, label).toBeCloseTo(space.focusOffset, 1)
            expect(ring.x, label).toBeGreaterThanOrEqual(0)
            expect(ring.x + ring.width, label).toBeLessThanOrEqual(width)
          }
          for (const each of [0, 1, 2]) {
            // a disabled button takes no focus: "Up" of the first, "Down" of the last column,
            // "Remove column" while two columns stand (not here: three stand)
            if (await buttons.nth(each).isDisabled()) continue
            const ring = await ringOf(buttons.nth(each))
            const around = await live()
            expectRing(ring, `${at} button ${each}`)
            expect(ring.x).toBeLessThanOrEqual(around.buttons[each].x)
            expect(touches(ring, around.title), `${at}: ring and title`).toBe(
              false,
            )
            expect(touches(ring, around.area), `${at}: ring and words`).toBe(
              false,
            )
            for (const [other, otherBox] of around.buttons.entries()) {
              if (other !== each) expect(touches(ring, otherBox)).toBe(false)
            }
          }
          const titleRing = await ringOf(title)
          const afterTitle = await live()
          expectRing(titleRing, `${at} title`)
          for (const box of afterTitle.buttons)
            expect(touches(titleRing, box)).toBe(false)
          expect(touches(titleRing, afterTitle.area)).toBe(false)
          const areaRing = await ringOf(area)
          const afterArea = await live()
          expectRing(areaRing, `${at} words`)
          for (const box of afterArea.buttons)
            expect(touches(areaRing, box)).toBe(false)
          expect(touches(areaRing, afterArea.title)).toBe(false)
        }

        // the 100-letter word wraps inside the text area, the title of 100 letters stays in
        // the input
        if (number === 1) {
          expect(
            await area.evaluate((el) => el.scrollWidth - el.clientWidth),
          ).toBeLessThanOrEqual(0)
          expect(
            await title.evaluate((el) => el.getBoundingClientRect().width),
          ).toBeLessThanOrEqual(blockBox.width + 0.5)
        }
      }

      // columns are told apart by a `--color-divider` top edge and `--space-section` of
      // padding, the first has none
      const first = columnOf(page, 1, lang).locator('xpath=..')
      const second = columnOf(page, 2, lang).locator('xpath=..')
      await expect(first).toHaveCSS('border-top-width', '0px')
      await expect(second).toHaveCSS('border-top-width', `${space.border}px`)
      await expect(second).toHaveCSS(
        'border-top-color',
        await resolved(page, 'border-top-color', 'var(--color-divider)'),
      )
      await expect(second).toHaveCSS('padding-top', `${space.section}px`)

      // the check sent nothing, and the page has no side scroll
      expect(sent.map((request) => request.url())).toEqual([])
      await noSideScroll(page)
    }
  })
}

// ---- "Add column" (R2-S7) ----

async function ninecolumns(page: Page, itemsPath: string) {
  return post(page, itemsPath, {
    type: 'sort',
    payload: {
      columns: Array.from({ length: 9 }, (_, index) => ({
        title: `T${index + 1}`,
        words: [`w${index + 1}`],
      })),
    },
  })
}

test('[web-item-sort/R2-S7] "Add column" appends an empty column and puts focus on its title input (browser)', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a saved item with two columns
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'sort',
    payload: {
      columns: [
        { title: 'Animals', words: ['cat', 'dog'] },
        { title: 'Fruit', words: ['apple'] },
      ],
    },
  })
  const nine = await ninecolumns(page, lesson.itemsPath)

  for (const width of phone ? [360] : [1280, 360]) {
    await page.setViewportSize({ width, height: 800 })
    await lesson.open(`?item=${item.id}`)
    await expect(wordsOf(page, 2)).toHaveValue('apple')
    // the second run at 360: the page scrolled to its end
    if (width === 360) {
      await addColumn(page).scrollIntoViewIfNeeded()
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      )
    }
    await settle(page)
    const sent = recordRequests(page)

    // when the teacher presses "Add column"
    await addColumn(page).click()

    // then a third column is appended with the heading "Column 3", an empty input, an empty text
    // area and the count, the counters read it, and focus is on the new column's title input
    await expect(headings(page)).toHaveCount(3)
    await expect(
      pane(page).getByRole('heading', { level: 3, name: 'Column 3' }),
    ).toBeVisible()
    await expect(titleOf(page, 3)).toHaveValue('')
    await expect(wordsOf(page, 3)).toHaveValue('')
    await expect(
      columnOf(page, 3).getByText('0 of 25 words', { exact: true }),
    ).toBeVisible()
    await expect(pane(page).getByText('Columns: 3 of 10')).toBeVisible()
    await expect(
      pane(page).getByText('Words in all columns: 3 of 50'),
    ).toBeVisible()
    await expect(titleOf(page, 3)).toBeFocused()

    // and no line and no mark is shown, nothing is announced, no request is sent
    await expect(pane(page).locator('[aria-invalid="true"]')).toHaveCount(0)
    await expect(pane(page).getByRole('alert')).toHaveCount(0)
    await settle(page)
    expect(sent.map((request) => request.url())).toEqual([])

    // and the new input is in the window, not hidden by the sticky footer or the tab bar
    await expectClear(page, titleOf(page, 3))
    await expect(titleOf(page, 3)).toBeInViewport({ ratio: 1 })
    const ring =
      (await px(page, '--focus-offset')) +
      (await px(page, '--border-width-strong'))
    const box = (await titleOf(page, 3).boundingBox())!
    for (const cover of await coversOf(page))
      expect(box.y + box.height + ring, 'the ring').toBeLessThanOrEqual(
        cover.y + 0.5,
      )

    // when nine columns stand and "Add column" is pressed, the tenth is added, "Add column" is
    // disabled and focus is on the new input, not on the disabled button
    await lesson.open(`?item=${nine.id}`)
    await expect(wordsOf(page, 9)).toHaveValue('w9')
    await addColumn(page).scrollIntoViewIfNeeded()
    await addColumn(page).click()
    await expect(headings(page)).toHaveCount(10)
    await expect(pane(page).getByText('Columns: 10 of 10')).toBeVisible()
    await expect(addColumn(page)).toBeDisabled()
    await expect(titleOf(page, 10)).toBeFocused()
    await expectClear(page, titleOf(page, 10))
  }
})

// ---- "Remove column" (R2-S8) ----

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-sort/R2-S8] "Remove column" asks first, and each way out of the dialog puts focus on a named control (${lang})`, async ({
    page,
    playwright,
    baseURL,
    browserName,
  }) => {
    test.skip(phone, 'a desktop run: the keys')
    test.skip(browserName === 'webkit', 'the dialog keys differ in WebKit')
    // given a saved item with the columns A, B, C and D
    const lesson = await setup(page, playwright, baseURL, lang)
    const t = copy(lang).items.sort
    const item = await post(page, lesson.itemsPath, {
      type: 'sort',
      payload: {
        columns: ['A', 'B', 'C', 'D'].map((letter) => ({
          title: `Title ${letter}`,
          words: [`${letter}1`, `${letter}2`],
        })),
      },
    })
    await lesson.open(`?item=${item.id}`)
    await expect(wordsOf(page, 4, lang)).toHaveValue('D1\nD2')
    const sent = recordRequests(page)
    const dialog = page.getByRole('dialog', {
      name: name(t.removeDialog.title, { number: 2 }),
    })
    const opener = removeButton(page, 2, lang)
    const same = async () => {
      for (const [at, letter] of ['A', 'B', 'C', 'D'].entries()) {
        await expect(titleOf(page, at + 1, lang)).toHaveValue(`Title ${letter}`)
        await expect(wordsOf(page, at + 1, lang)).toHaveValue(
          `${letter}1\n${letter}2`,
        )
      }
      await expect(headings(page, lang)).toHaveCount(4)
      await expect(
        pane(page, lang).getByText(copy(lang).items.editor.note.unsaved, {
          exact: true,
        }),
      ).toHaveCount(0)
    }

    // when the teacher presses "Remove column 2"
    await opener.click()

    // then the modal dialog opens with the text, "Keep column" first and focused, then the
    // danger "Remove column"; nothing is removed and no request is sent
    await expect(dialog).toBeVisible()
    await expect(
      dialog.getByText(name(t.removeDialog.body, { number: 2 })),
    ).toBeVisible()
    await expect(
      dialog.getByText(
        lang === 'ru' ? 'Это нельзя отменить.' : 'This cannot be undone.',
      ),
    ).toHaveCount(0)
    const keep = dialog.getByRole('button', {
      name: t.removeDialog.cancel,
      exact: true,
    })
    const confirm = dialog.getByRole('button', {
      name: t.removeDialog.confirm,
      exact: true,
    })
    await expect(keep).toBeFocused()
    const order = await dialog
      .getByRole('button')
      .evaluateAll((all) => all.map((el) => el.textContent ?? ''))
    expect(order.indexOf(t.removeDialog.cancel)).toBeLessThan(
      order.indexOf(t.removeDialog.confirm),
    )
    await page.keyboard.press(tabKey(browserName))
    await expect(confirm).toBeFocused()
    // the dialog's confirm is the only danger look; the column's own button stays a muted word
    expect(
      await confirm.evaluate((el) => getComputedStyle(el).backgroundColor),
    ).not.toBe(
      await opener.evaluate((el) => getComputedStyle(el).backgroundColor),
    )
    expect(await opener.evaluate((el) => getComputedStyle(el).color)).toBe(
      await wordButton(page, 'up', 2, lang).evaluate(
        (el) => getComputedStyle(el).color,
      ),
    )
    await same()

    // and "Keep column" closes it with the column unchanged and focus back on "Remove column 2"
    await keep.click()
    await expect(dialog).toHaveCount(0)
    await expect(opener).toBeFocused()
    await same()

    // and Escape closes it the same way
    await opener.click()
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(opener).toBeFocused()
    await same()

    // and the dialog's close button closes it the same way
    await opener.click()
    await expect(dialog).toBeVisible()
    await dialog
      .getByRole('button', { name: copy(lang).ui.closeDialog })
      .click()
    await expect(dialog).toHaveCount(0)
    await expect(opener).toBeFocused()
    await same()
    expect(sent.map((request) => request.url())).toEqual([])
  })
}

// ---- Ten columns: the footer and the real backend (R2-S23) ----

test('[web-item-sort/R2-S23] Ten blank columns keep the footer reachable', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a draft brought to 10 columns by "Add column" with every title and words text blank,
  // at 1280 and at 360 CSS px
  const lesson = await setup(page, playwright, baseURL)
  for (const width of phone ? [360] : [1280, 360]) {
    await page.setViewportSize({ width, height: 800 })
    await lesson.open()
    await pickSort(page)
    for (let count = 2; count < 10; count++) await addColumn(page).click()
    await expect(headings(page)).toHaveCount(10)
    await expect(pane(page).getByText('Columns: 10 of 10')).toBeVisible()
    await expect(addColumn(page)).toBeDisabled()
    const sent = recordRequests(page)

    // when the teacher presses "Save"
    await saveButton(page).click()

    // then 10 lines for the titles and 10 for the words stand under the 20 controls, no banner,
    // focus on the title input of column 1, no request
    await expect(
      pane(page).getByText(en.items.sort.errors.title.REQUIRED, {
        exact: true,
      }),
    ).toHaveCount(10)
    await expect(
      pane(page).getByText(en.items.sort.errors.words.REQUIRED, {
        exact: true,
      }),
    ).toHaveCount(10)
    await expect(pane(page).locator('[aria-invalid="true"]')).toHaveCount(20)
    await expect(pane(page).getByRole('alert')).toHaveCount(0)
    await expect(titleOf(page, 1)).toBeFocused()
    await settle(page)
    expect(sent.map((request) => request.url())).toEqual([])

    // and the page has no side scroll, the footer keeps its place in the window and the
    // focused field is clear of it and of the tab bar (WCAG 2.4.11)
    await noSideScroll(page)
    await expect(saveButton(page)).toBeInViewport({ ratio: 1 })
    expect(await notHidden(saveButton(page))).toBe(true)
    const footer = (await pane(page).locator('footer').boundingBox())!
    const viewport = page.viewportSize()!
    expect(footer.y).toBeGreaterThanOrEqual(0)
    expect(footer.y + footer.height).toBeLessThanOrEqual(viewport.height)
    await expect(titleOf(page, 1)).toBeInViewport({ ratio: 1 })
    await expectClear(page, titleOf(page, 1))
    // the last words text area scrolled to is clear of both too
    const last = wordsOf(page, 10)
    await last.scrollIntoViewIfNeeded()
    await last.focus()
    await expect(last).toBeInViewport({ ratio: 1 })
    await expectClear(page, last)

    // leave the draft for the next run
    await pane(page)
      .getByRole('button', { name: en.items.editor.discard, exact: true })
      .click()
    await page
      .getByRole('dialog', { name: en.items.discard.title })
      .getByRole('button', { name: en.items.discard.confirm, exact: true })
      .click()
  }
})

test('[web-item-sort/R2-S23] Ten columns of 5 words are accepted by the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a draft with ten titles C1 to C10 and 5 distinct words in each (50 words in all)
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickSort(page)
  for (let count = 2; count < 10; count++) await addColumn(page).click()
  await expect(headings(page)).toHaveCount(10)
  for (let number = 1; number <= 10; number++) {
    await titleOf(page, number).fill(`C${number}`)
    await wordsOf(page, number).fill(
      Array.from({ length: 5 }, (_, at) => `c${number}w${at + 1}`).join('\n'),
    )
  }
  await expect(
    pane(page).getByText('Words in all columns: 50 of 50'),
  ).toBeVisible()
  const sent = recordRequests(page)

  // when the teacher presses "Save"
  const [response] = await Promise.all([
    postItem(page),
    saveButton(page).click(),
  ])

  // then one POST is sent and answered 201, the counter reads 50 of 50 and the saved item shows
  // ten columns with the count "5 of 25 words" each and the outline row of the ten titles
  expect(response.status()).toBe(201)
  expect(writes(sent)).toHaveLength(1)
  const created = (await response.json()) as { id: string | number }
  await expect(page).toHaveURL(new RegExp(`\\?item=${created.id}$`))
  await expect(
    pane(page).getByText(en.items.editor.note.saved, { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByText('Words in all columns: 50 of 50'),
  ).toBeVisible()
  for (let number = 1; number <= 10; number++) {
    await expect(titleOf(page, number)).toHaveValue(`C${number}`)
    await expect(
      columnOf(page, number).getByText('5 of 25 words', { exact: true }),
    ).toBeVisible()
  }
  if (phone) {
    await expect(backButton(page)).toBeVisible()
    await backButton(page).click()
  }
  await expect(outline(page).getByRole('button')).toHaveCount(1)
  await expect(
    outline(page).getByRole('button', {
      name: `Sort, ${Array.from({ length: 10 }, (_, at) => `C${at + 1}`).join(' / ')}`,
      exact: true,
    }),
  ).toBeVisible()
})
