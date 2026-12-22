import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
} from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi } from './accounts'
import { post } from './itemSetup'
import { settle } from './layout'

// The "Gap fill with a word box" item type (web-item-word-box R1, R2) against the real backend:
// the row in the outline, the picker's group, the draft flow, Discard, the layout of the three
// fields and the limits with the sticky footer. A run is 1280 CSS px wide on desktop-chromium
// and 360 on the two phone projects; the layout is asserted as a rule read from the DOM and no
// width is fixed; the widths a run measures are attached to the test as annotations. The View
// (R3) and the pages are group 7.

let phone = false
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) => {
  phone = testInfo.project.name !== 'desktop-chromium'
})

type Lang = 'en' | 'ru'

const copy = (lang: Lang) => (lang === 'ru' ? ru : en)

// A teacher and a course through the API; `fresh` makes a lesson "Greetings" with one part
// "Vocabulary" and the width of the run set. The course of a Russian run teaches no language
// (`null`), as the other item specs have it.
async function setup(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
  lang: Lang = 'en',
) {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  if (lang === 'ru') await chooseLanguage(page, 'ru')
  const course = await post(page, 'teacher/courses', {
    title: 'English B1',
    instructionLanguage: lang === 'ru' ? 'ru' : 'en',
    targetLanguage: lang === 'ru' ? null : 'en',
  })
  const lessons = `teacher/courses/${course.id}/lessons`
  const fresh = async (width = phone ? 360 : 1280, height = 860) => {
    const lesson = await post(page, lessons, { title: 'Greetings' })
    const part = await post(page, `${lessons}/${lesson.id}/parts`, {
      title: 'Vocabulary',
    })
    const itemsPath = `${lessons}/${lesson.id}/parts/${part.id}/items`
    const url = `/teacher/courses/${course.id}/lessons/${lesson.id}`
    await page.setViewportSize({ width, height })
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
  return { fresh }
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
const textArea = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.wordBox.label,
    exact: true,
  })
const extraArea = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.wordBox.extraLabel,
    exact: true,
  })
const titleInput = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.editor.titleLabel,
    exact: true,
  })
const fieldOf = (control: Locator) => control.locator('xpath=..')
// The word box group of the editor (not the View's box of the preview, which has no note).
const boxOf = (page: Page, lang: Lang = 'en') =>
  pane(page, lang)
    .getByText(copy(lang).items.wordBox.boxNote, { exact: true })
    .locator('xpath=..')
const chipsOf = (page: Page, lang: Lang = 'en') =>
  boxOf(page, lang).locator('ul > li')

// "Add item", then the entry "Gap fill with a word box" (or «Пропуски со списком слов»).
async function pickWordBox(page: Page, lang: Lang = 'en') {
  // a pick is ignored while the part's items are still loading: wait for the empty part
  await expect(page.getByText(copy(lang).items.empty)).toBeVisible()
  await page
    .getByRole('button', { name: copy(lang).items.add })
    .first()
    .click()
  const entry = page
    .getByRole('list', { name: copy(lang).items.picker.label })
    .getByRole('button', {
      name: new RegExp(copy(lang).items.types.gapFillWordBox.full),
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

const saveResponse = (page: Page) =>
  page.waitForResponse(
    (item) =>
      ['POST', 'PATCH'].includes(item.request().method()) &&
      /\/items(\/[^/?]+)?$/.test(item.url()),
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

// How far the box of `locator` reaches under the footer of the pane and, at 360, the tab bar,
// in CSS px (0 or less: clear of both).
async function overlaps(page: Page, locator: Locator, lang: Lang = 'en') {
  const covers = [(await pane(page, lang).locator('footer').boundingBox())!]
  const bar = page.getByRole('navigation', { name: copy(lang).rail.label })
  if (page.viewportSize()!.width <= 400 && (await bar.isVisible()))
    covers.push((await bar.boundingBox())!)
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
const near = (a: number, b: number, by = 1) =>
  expect(Math.abs(a - b), `${a} is within ${by} of ${b}`).toBeLessThanOrEqual(
    by,
  )
const touches = (a: Rect, b: Rect) =>
  a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y

const t = (text: string) => ({ type: 'text', text })
const g = (answer: string) => ({ type: 'gap', answer })

// ---- The row in the outline and the picker's group (R1-S4) ----

const rowText = (lang: Lang) =>
  lang === 'ru'
    ? 'Я иду в ___ каждый день недели, даже в праздники.'
    : 'I have a ___ to school every single day of the week, even on holidays.'

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-word-box/R1-S4] The row shows the icon, the short name and the text, wrapped (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given a part with a theory item and a word-box item, at 80rem and at 360 CSS px
    const lesson = await (
      await setup(page, playwright, baseURL, lang)
    ).fresh(1280)
    const theory =
      lang === 'ru' ? 'Привет, меня зовут Анна.' : 'Hello, my name is Anna.'
    await post(page, lesson.itemsPath, {
      type: 'theory',
      payload: { text: theory },
    })
    const [before, after] =
      lang === 'ru'
        ? ['Я иду в ', ' каждый день недели, даже в праздники.']
        : [
            'I have a ',
            ' to school every single day of the week, even on holidays.',
          ]
    await post(page, lesson.itemsPath, {
      type: 'gap-fill-word-box',
      payload: {
        segments: [t(before), g(lang === 'ru' ? 'школу' : 'bag'), t(after)],
        extraWords: [],
      },
    })
    const short = copy(lang).items.types.gapFillWordBox.short
    const full = rowText(lang)

    for (const width of phone ? [360] : [1280, 360]) {
      await page.setViewportSize({ width, height: 860 })
      await lesson.open()
      const at = `${lang} at ${width}`

      // the picker's group "Gaps" lists the entry after "List choice", with its icon
      const kinds = copy(lang).items
      await page.getByRole('button', { name: kinds.add }).first().click()
      const group = page
        .getByRole('list', { name: kinds.picker.label })
        .getByRole('list', { name: kinds.groups.gaps })
      const entries = group.getByRole('button')
      await expect(entries, at).toHaveCount(3)
      await expect(entries.nth(1), at).toContainText(kinds.types.dropdown.full)
      await expect(entries.nth(2), at).toContainText(
        kinds.types.gapFillWordBox.full,
      )
      await expect(entries.nth(2), at).toContainText(
        kinds.types.gapFillWordBox.description,
      )
      await expect(entries.nth(2).locator('svg'), at).toHaveCount(1)
      await lesson.open()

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
          name: copy(lang).items.types.gapFillWordBox.full,
        }),
      ).toBeVisible()
      await expect(textArea(page, lang)).toHaveValue(
        full.replace('___', `[${lang === 'ru' ? 'школу' : 'bag'}]`),
      )
      if (width > 360) await expect(row).toHaveAttribute('aria-current', 'true')
      await noSideScroll(page)
    }
  })
}

// ---- The pick and the first Save (R1-S5), Discard (R1-S6) ----

const limitsLine = (gaps: number) =>
  `Gaps: ${gaps} of 25. An answer is up to 100 characters. Text between gaps: up to 500 characters.`

test('[web-item-word-box/R1-S5] A pick of "Gap fill with a word box" opens the draft and the first Save creates the item, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await (await setup(page, playwright, baseURL)).fresh()
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)

  // when the teacher activates the entry
  await pickWordBox(page)

  // then no request was sent, the editor shows the text area and the extra words empty, the
  // limits line, the count line, the box note and the muted lines
  await expect(textArea(page)).toHaveValue('')
  await expect(extraArea(page)).toHaveValue('')
  await expect(
    pane(page).getByText(limitsLine(0), { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByText('0 of 10 extra words', { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByText(en.items.wordBox.boxNote, { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByText(en.items.wordBox.boxEmpty, { exact: true }),
  ).toBeVisible()
  await expect(pane(page).getByText(en.items.draft.preview)).toBeVisible()
  await expect(pane(page).getByText(en.items.draft.notSaved)).toBeVisible()
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])

  // and at 1280 the part holds one row with the note, at 360 no draft row is shown; the
  // address holds `?item=new`
  if (phone) {
    await expect(
      page.getByRole('list', { name: en.parts.listLabel }),
    ).toHaveCount(0)
    await expect(backButton(page)).toBeVisible()
  } else {
    await expect(outline(page).getByRole('button')).toHaveCount(1)
    await expect(
      outline(page).getByRole('button', {
        name: 'Words, Not saved yet',
        exact: true,
      }),
    ).toBeVisible()
  }
  await expect(page).toHaveURL(/\?item=new$/)

  // when the text and an extra word are typed, then the counts and the chips follow
  await textArea(page).fill('I have a [cat].')
  await extraArea(page).fill('dog')
  await expect(
    pane(page).getByText(limitsLine(1), { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByText('1 of 10 extra words', { exact: true }),
  ).toBeVisible()
  await expect(chipsOf(page)).toHaveText(['cat', 'dog'])
  expect(writes(sent)).toEqual([])

  // and "Save" is pressed once
  const [response] = await Promise.all([
    saveResponse(page),
    saveButton(page).click(),
  ])

  // then exactly one POST was sent, with that body and no title
  const posts = writes(sent)
  expect(posts).toHaveLength(1)
  expect(posts[0].method()).toBe('POST')
  expect(posts[0].postDataJSON()).toEqual({
    type: 'gap-fill-word-box',
    payload: {
      segments: [
        { type: 'text', text: 'I have a ' },
        { type: 'gap', answer: 'cat' },
        { type: 'text', text: '.' },
      ],
      extraWords: ['dog'],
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
      name: en.items.types.gapFillWordBox.full,
    }),
  ).toBeFocused()
  await expect(
    pane(page).getByRole('heading', { name: en.items.editor.preview.heading }),
  ).toBeVisible()
  await expect(pane(page).getByText(en.items.wordBox.view.hint)).toBeVisible()

  // and the part holds exactly one row with the new id (at 360 after the back button)
  if (phone) {
    await expect(backButton(page)).toBeVisible()
    await backButton(page).click()
  }
  await expect(outline(page).getByRole('button')).toHaveCount(1)
  await expect(
    outline(page).getByRole('button', {
      name: 'Words, I have a ___.',
      exact: true,
    }),
  ).toBeVisible()
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as { id: string | number }[]
  expect(listed.map((item) => item.id)).toEqual([created.id])
  expect(writes(sent)).toHaveLength(1)
})

test('[web-item-word-box/R1-S6] Discarding an edited word-box draft sends nothing, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and edited with a text and an extra word
  const lesson = await (await setup(page, playwright, baseURL)).fresh()
  await lesson.open()
  await pickWordBox(page)
  const sent = recordRequests(page)
  await textArea(page).fill('I have a [cat].')
  await extraArea(page).fill('dog')
  await expect(
    pane(page).getByText(limitsLine(1), { exact: true }),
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

// ---- The layout of the three fields (R2-S2) ----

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

const hundred = (lang: Lang, letter = 0) =>
  (lang === 'ru' ? ['я', 'ю'] : ['a', 'b'])[letter].repeat(100)

const layoutPayload = (lang: Lang) => {
  const short =
    lang === 'ru'
      ? ['кот', 'пёс', 'дом', 'лес', 'мир', 'сад', 'мяч', 'нос']
      : ['cat', 'dog', 'sun', 'bag', 'pen', 'cup', 'map', 'egg']
  return {
    segments: [
      t(lang === 'ru' ? 'Слово ' : 'The word '),
      g(hundred(lang)),
      ...short.flatMap((word, at) => [t(` ${at} `), g(word)]),
      t('.'),
    ],
    extraWords: [hundred(lang, 1), lang === 'ru' ? 'рыба' : 'fish'],
  }
}

const layoutWidths = () => (phone ? [360] : [1280, 1440, 1600, 1920])

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-word-box/R2-S2] The fields stack at every width, and nothing touches or overflows (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }, info) => {
    test.setTimeout(180_000)
    // given an item with a word of 100 letters as an answer and as an extra word and eight
    // short gaps
    const lesson = await (
      await setup(page, playwright, baseURL, lang)
    ).fresh(layoutWidths()[0], 800)
    const item = await post(page, lesson.itemsPath, {
      type: 'gap-fill-word-box',
      payload: layoutPayload(lang),
    })
    const coarse = await page.evaluate(
      () => window.matchMedia('(pointer: coarse)').matches,
    )
    expect(coarse, 'the phone projects have a touch pointer').toBe(phone)

    for (const width of layoutWidths()) {
      await page.setViewportSize({ width, height: 800 })
      await lesson.open(`?item=${item.id}`)
      await expect(extraArea(page, lang)).toBeVisible()
      await expect(extraArea(page, lang)).toHaveValue(
        layoutPayload(lang).extraWords.join('\n'),
      )
      await settle(page)
      const at = `${lang} at ${width}`

      const space = {
        inline: await px(page, '--space-inline'),
        adjacent: await px(page, '--space-adjacent'),
        block: await px(page, '--space-block'),
        strong: await px(page, '--border-width-strong'),
        focusOffset: await px(page, '--focus-offset'),
      }
      const title = titleInput(page, lang)
      const area = textArea(page, lang)
      const extra = extraArea(page, lang)
      const formColumn = await rectOf(title)
      info.annotations.push({
        type: 'measured',
        description: `${at}: form column ${formColumn.width}`,
      })

      // the three fields are stacked blocks, each as wide as the form column, the left edges
      // equal, and no container query and no width media query reaches them
      const textField = fieldOf(area)
      const extraField = fieldOf(extra)
      const box = boxOf(page, lang)
      const blocks = await Promise.all(
        [textField, extraField, box].map((each) => rectOf(each)),
      )
      for (const each of blocks) {
        near(each.width, formColumn.width, 0.5)
        near(each.x, formColumn.x, 0.5)
      }
      for (const scope of [textField, extraField, box])
        expect(await widthRulesOn(scope), at).toEqual([])

      // the label, the text area, the hint and the limits (or count) line of a field are
      // `--space-adjacent` apart; the fields are `--space-block` apart
      for (const field of [textField, extraField]) {
        const parts = field.locator(':scope > *')
        await expect(parts).toHaveCount(4)
        const boxes = await Promise.all(
          [0, 1, 2, 3].map((each) => rectOf(parts.nth(each))),
        )
        for (const each of [1, 2, 3])
          near(boxes[each].y - bottom(boxes[each - 1]), space.adjacent, 1)
        for (const each of boxes) {
          near(each.x, formColumn.x, 0.5)
          expect(
            right(each),
            `${at}: a line wraps inside its field`,
          ).toBeLessThanOrEqual(right(formColumn) + 0.5)
        }
        // the hint, the limits and the count wrap without clipping
        for (const each of [2, 3]) {
          const over = await parts
            .nth(each)
            .evaluate((el) => el.scrollWidth - el.clientWidth)
          expect(
            over,
            `${at}: line ${each} is not clipped`,
          ).toBeLessThanOrEqual(0)
        }
      }
      near(blocks[1].y - bottom(blocks[0]), space.block, 1.5)
      near(blocks[2].y - bottom(blocks[1]), space.block, 1.5)
      const boxParts = box.locator(':scope > *')
      await expect(boxParts).toHaveCount(3)
      const boxBoxes = await Promise.all(
        [0, 1, 2].map((each) => rectOf(boxParts.nth(each))),
      )
      near(boxBoxes[1].y - bottom(boxBoxes[0]), space.adjacent, 1)
      near(boxBoxes[2].y - bottom(boxBoxes[1]), space.adjacent, 1)
      const noteOver = await boxParts
        .nth(1)
        .evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(noteOver).toBeLessThanOrEqual(0)

      // the chips wrap in a row, `--space-inline` apart on a line and between lines, none
      // touches another, the chip of 100 letters wraps inside itself
      const list = chipsOf(page, lang)
      await expect(list).toHaveCount(11)
      const listBox = await rectOf(boxParts.nth(2))
      const chipBoxes = await Promise.all(
        Array.from({ length: 11 }, (_, each) => rectOf(list.nth(each))),
      )
      for (const [each, chip] of chipBoxes.entries()) {
        expect(right(chip), `${at} chip ${each}`).toBeLessThanOrEqual(
          right(listBox) + 0.5,
        )
        expect(chip.x).toBeGreaterThanOrEqual(listBox.x - 0.5)
        for (const other of chipBoxes.slice(each + 1))
          expect(touches(chip, other), `${at} chips touch`).toBe(false)
        const next = chipBoxes[each + 1]
        if (next === undefined) continue
        if (Math.abs(next.y - chip.y) < 1)
          near(next.x - right(chip), space.inline, 1)
        else
          expect(
            next.y - bottom(chip),
            `${at}: lines of chips`,
          ).toBeGreaterThanOrEqual(space.inline - 1)
      }
      await expect(list.first()).toHaveCSS('overflow-wrap', 'anywhere')
      for (const each of [0, 1, 2]) {
        const over = await list
          .nth(each)
          .evaluate((el) => el.scrollWidth - el.clientWidth)
        expect(over).toBeLessThanOrEqual(0)
      }
      // the longest chip is the 100-letter answer: wider than a short word and still inside
      const widest = Math.max(...chipBoxes.map((chip) => chip.width))
      expect(widest).toBeLessThanOrEqual(listBox.width + 0.5)

      // the focus ring of each text area (2px, offset 2px) is complete and touches nothing
      const live = async () => ({
        title: await rectOf(title),
        area: await rectOf(area),
        extra: await rectOf(extra),
        chips: await Promise.all(
          Array.from({ length: 11 }, (_, each) => rectOf(list.nth(each))),
        ),
      })
      for (const [name, control] of [
        ['text', area],
        ['extra', extra],
      ] as const) {
        const ring = await ringOf(control)
        const around = await live()
        expect(ring.style, `${at} ${name}`).not.toBe('none')
        expect(ring.outline, `${at} ${name}`).toBeCloseTo(space.strong, 1)
        expect(ring.offset, `${at} ${name}`).toBeCloseTo(space.focusOffset, 1)
        expect(ring.x, `${at} ${name}`).toBeGreaterThanOrEqual(0)
        expect(ring.x + ring.width, `${at} ${name}`).toBeLessThanOrEqual(width)
        for (const other of [around.title, around.chips].flat()) {
          expect(touches(ring, other), `${at} ${name} ring`).toBe(false)
        }
        expect(
          touches(ring, name === 'text' ? around.extra : around.area),
        ).toBe(false)
      }

      // the lines of an error stand `--space-adjacent` under the hint or the count line (the
      // check stops Save: a blank answer and a repeated extra word, so no request is sent)
      await area.fill('[ ] [x]')
      await extra.fill('x\nx')
      const sent = recordRequests(page)
      await saveButton(page, lang).click()
      const textLines = textField.locator(':scope > ul')
      const extraLines = extraField.locator(':scope > ul')
      await expect(textLines).toHaveCount(1)
      await expect(extraLines).toHaveCount(1)
      await scrollSettled(page)
      for (const [field, lines] of [
        [textField, textLines],
        [extraField, extraLines],
      ] as const) {
        const last = field.locator(':scope > p').last()
        near(
          (await rectOf(lines)).y - bottom(await rectOf(last)),
          space.adjacent,
          1,
        )
        expect(right(await rectOf(lines))).toBeLessThanOrEqual(
          right(formColumn) + 0.5,
        )
      }
      expect(writes(sent), `${at}: the check sends nothing`).toEqual([])
      await noSideScroll(page)
    }
  })
}

// ---- The limits and the sticky footer (R2-S18) ----

const letters = (count: number, letter = 'a') => letter.repeat(count)
const twentySix = Array.from({ length: 26 }, (_, at) =>
  String.fromCharCode(97 + at),
)
const answers25 = Array.from(
  { length: 25 },
  (_, at) => `${String.fromCharCode(97 + at)}${letters(99, 'z')}`,
)
const extras10 = Array.from(
  { length: 10 },
  (_, at) => `${String.fromCharCode(65 + at)}${letters(99, 'Z')}`,
)

type Filling = {
  id: string
  text: string
  extras: string
  // where the 400 puts its message: the text area or the extra words
  at: 'text' | 'extra' | null
  message?: string | RegExp
}

const fillings: Filling[] = [
  {
    id: '(a) the untouched draft',
    text: '',
    extras: '',
    at: 'text',
    message: en.items.wordBox.errors.noGap,
  },
  {
    id: '(b) 26 gaps',
    text: twentySix.map((each) => `[${each}]`).join(''),
    extras: '',
    at: 'text',
    message: 'Use at most 25 gaps.',
  },
  {
    id: '(c) an answer of 101 letters',
    text: `[${letters(101, 'M')}]`,
    extras: '',
    at: 'text',
    message: /^An answer in gap 1 “.*M.*” is longer than 100 characters\.$/,
  },
  {
    id: '(d) 11 extra words',
    text: '[a]',
    extras: Array.from({ length: 11 }, (_, at) => `w${at + 1}`).join('\n'),
    at: 'extra',
    message: 'Use at most 10 extra words.',
  },
  {
    id: '(e) an extra word of 101 letters',
    text: '[a]',
    extras: letters(101, 'e'),
    at: 'extra',
    message: '1 extra word is longer than 100 characters. Shorten it.',
  },
  {
    id: '(f) a text of 501 letters before a gap',
    text: `${letters(501, 't')}[a]`,
    extras: '',
    at: 'text',
    message:
      'The text before gap 1 is longer than 500 characters. Add a gap or shorten it.',
  },
  {
    id: '(g) 25 gaps of 100 letters and 10 extra words of 100 letters',
    text: answers25.map((each) => `[${each}]`).join(''),
    extras: extras10.join('\n'),
    at: null,
  },
]

for (const filling of fillings) {
  test(`[web-item-word-box/R2-S18] The real backend answers ${filling.id} and the message stands at its control`, async ({
    page,
    playwright,
    baseURL,
  }, info) => {
    test.setTimeout(180_000)
    const account = await setup(page, playwright, baseURL)
    for (const saved of [false, true]) {
      for (const width of phone ? [360] : [1280, 360]) {
        // given a draft (and in a further run a saved item) in the editor at this width
        const lesson = await account.fresh(width, 800)
        const at = `${saved ? 'saved' : 'draft'} at ${width}`
        let id: string | number | undefined
        if (saved) {
          id = (
            await post(page, lesson.itemsPath, {
              type: 'gap-fill-word-box',
              payload: { segments: [t('x '), g('a')], extraWords: [] },
            })
          ).id
          await lesson.open(`?item=${id}`)
          await expect(textArea(page)).toHaveValue('x [a]')
        } else {
          await lesson.open()
          await pickWordBox(page)
        }
        const sent = recordRequests(page)
        if (filling.text !== '' || saved)
          await textArea(page).fill(filling.text)
        if (filling.extras !== '') await extraArea(page).fill(filling.extras)

        // when the teacher presses "Save"
        const [response] = await Promise.all([
          saveResponse(page),
          saveButton(page).click(),
        ])
        await settle(page)

        // then one request is sent: with the body of the typed text for (a)
        const requests = writes(sent)
        expect(requests, at).toHaveLength(1)
        expect(requests[0].method(), at).toBe(saved ? 'PATCH' : 'POST')
        if (filling.id.startsWith('(a)') && !saved) {
          expect(requests[0].postDataJSON(), at).toEqual({
            type: 'gap-fill-word-box',
            payload: { segments: [], extraWords: [] },
          })
        }

        if (filling.at === null) {
          // (g): the limits are inclusive, the saved item shows the limits line, the count
          // line and 35 chips; nothing scrolls sideways and the footer keeps its place
          expect(response.status(), at).toBe(saved ? 200 : 201)
          await expect(
            pane(page).getByText(en.items.editor.note.saved, { exact: true }),
          ).toBeVisible()
          await expect(
            pane(page).getByText(limitsLine(25), { exact: true }),
          ).toBeVisible()
          await expect(
            pane(page).getByText('10 of 10 extra words', { exact: true }),
          ).toBeVisible()
          await expect(chipsOf(page)).toHaveCount(35)
          await noSideScroll(page)
          await expect(saveButton(page)).toBeInViewport({ ratio: 1 })
          expect(await notHidden(saveButton(page))).toBe(true)
          const footer = (await pane(page).locator('footer').boundingBox())!
          const viewport = page.viewportSize()!
          expect(footer.y).toBeGreaterThanOrEqual(0)
          expect(footer.y + footer.height).toBeLessThanOrEqual(viewport.height)
          for (const control of [textArea(page), extraArea(page)]) {
            await control.scrollIntoViewIfNeeded()
            await control.focus()
            await expectClear(page, control)
          }
          continue
        }

        // the answer is the 400 of the backend: VALIDATION_FAILED with errors at the paths
        expect(response.status(), at).toBe(400)
        const problem = (await response.json()) as {
          code: string
          errors: { field: string; code: string }[]
        }
        expect(problem.code, at).toBe('VALIDATION_FAILED')
        expect(problem.errors.length, at).toBeGreaterThan(0)
        if (filling.id.startsWith('(a)')) {
          expect(problem.errors, at).toEqual([
            expect.objectContaining({
              field: 'payload.segments',
              code: 'REQUIRED',
            }),
          ])
        }
        info.annotations.push({
          type: 'measured',
          description: `${filling.id} ${at}: ${problem.errors
            .map((error) => `${error.field} ${error.code}`)
            .join(', ')}`,
        })

        // and the message stands under its control, which is marked and focused, no banner
        const control = filling.at === 'text' ? textArea(page) : extraArea(page)
        const other = filling.at === 'text' ? extraArea(page) : textArea(page)
        const field = fieldOf(control)
        const message = field.getByText(filling.message!, {
          exact: typeof filling.message === 'string',
        })
        await expect(message, at).toBeVisible()
        expect(
          (await rectOf(message)).y,
          `${at}: the message is under the control`,
        ).toBeGreaterThanOrEqual(bottom(await rectOf(control)) - 1)
        await expect(control, at).toHaveAttribute('aria-invalid', 'true')
        await expect(other, at).not.toHaveAttribute('aria-invalid', 'true')
        await expect(control, at).toBeFocused()
        await expect(pane(page).getByRole('alert'), at).toHaveCount(0)
        if (filling.id.startsWith('(a)')) {
          // the danger border and the alert icon; the draft is still not saved
          await expect(control, at).toHaveCSS(
            'border-top-color',
            await resolved(
              page,
              'border-top-color',
              'var(--color-danger-text)',
            ),
          )
          await expect(
            field
              .locator('li', { hasText: filling.message as string })
              .locator('svg'),
          ).toHaveCount(1)
          if (!saved) {
            await expect(
              pane(page).getByText(en.items.draft.notSaved, { exact: true }),
            ).toBeVisible()
            if (width === 360)
              await expect(
                page.getByRole('list', { name: en.parts.listLabel }),
              ).toHaveCount(0)
            else {
              await expect(outline(page).getByRole('button')).toHaveCount(1)
              await expect(
                outline(page).getByRole('button', {
                  name: 'Words, Not saved yet',
                  exact: true,
                }),
              ).toBeVisible()
            }
          }
        }
        if (width === 360) {
          await noSideScroll(page)
          await expectClear(page, control)
        }
      }
    }
  })
}
