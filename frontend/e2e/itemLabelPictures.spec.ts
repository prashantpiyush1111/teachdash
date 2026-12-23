import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi } from './accounts'
import { csrf, expectTitleFocused, post } from './itemSetup'
import { settle } from './layout'
import { pngFile } from './pictureFiles'

// The "Picture labels" item type (web-item-label-pictures R1, R2) against the real backend: the
// first Save with real uploads, the editor at 360 px, and a pick item with extra labels saved and
// reopened.

type Lang = 'en' | 'ru'
const copy = (lang: Lang) => (lang === 'ru' ? ru : en)

async function setup(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
  lang: Lang = 'en',
  width = 1280,
) {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  if (lang === 'ru') await chooseLanguage(page, 'ru')
  const course = await post(page, 'teacher/courses', {
    title: 'English B1',
    instructionLanguage: lang,
    targetLanguage: null,
  })
  const lessons = `teacher/courses/${course.id}/lessons`
  const lesson = await post(page, lessons, { title: 'Greetings' })
  const part = await post(page, `${lessons}/${lesson.id}/parts`, {
    title: 'Vocabulary',
  })
  const itemsPath = `${lessons}/${lesson.id}/parts/${part.id}/items`
  const url = `/teacher/courses/${course.id}/lessons/${lesson.id}`
  await page.setViewportSize({ width, height: 800 })
  return { itemsPath, url }
}

async function uploadPicture(page: Page, name: string) {
  const response = await page.request.post('/api/teacher/media', {
    headers: await csrf(page),
    multipart: { file: pngFile(`${name}.png`) },
  })
  expect(response.status()).toBe(201)
  return ((await response.json()) as { id: string }).id
}

const pane = (page: Page, lang: Lang = 'en') =>
  page.getByRole('region', { name: copy(lang).items.editor.label })
const rows = (page: Page, lang: Lang = 'en') =>
  pane(page, lang)
    .getByRole('group', { name: copy(lang).items.labelPictures.label })
    .locator('ol > li')
const labelOf = (row: Locator, lang: Lang = 'en') =>
  row.getByRole('textbox', {
    name: copy(lang).items.labelPictures.pictureLabel,
    exact: true,
  })
const altOf = (row: Locator, lang: Lang = 'en') =>
  row.getByRole('textbox', {
    name: copy(lang).items.labelPictures.alt,
    exact: true,
  })
const saveButton = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.editor.save,
    exact: true,
  })

// Uploads a picture in a row's control and returns the id the server gave.
async function uploadIn(page: Page, row: Locator, name: string) {
  const answer = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/teacher/media') &&
      response.request().method() === 'POST',
  )
  await row.locator('input[type=file]').setInputFiles(pngFile(name))
  const response = await answer
  expect(response.status()).toBe(201)
  await expect(row.locator('img')).toBeVisible()
  return ((await response.json()) as { id: string }).id
}

for (const [lang, labels] of [
  ['en', ['a red bus', 'a black cab']],
  ['ru', ['Ёлка', 'Ёж']],
] as const) {
  test(`[web-item-label-pictures/R1-S5] The first Save creates the item, against the real backend, ${lang} course`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { itemsPath, url } = await setup(page, playwright, baseURL, lang)
    await page.goto(url)
    await expect(page.getByText(copy(lang).items.empty)).toBeVisible()
    await page
      .getByRole('button', { name: copy(lang).items.add })
      .first()
      .click()
    await page
      .getByRole('list', { name: copy(lang).items.picker.label })
      .getByRole('button', {
        // a regular expression is not whitespace-normalised: a no-break space is a space
        name: new RegExp(
          copy(lang).items.types.labelPictures.full.replaceAll('\u00a0', ' '),
        ),
      })
      .click()
    await expectTitleFocused(page, lang)
    const first = rows(page, lang).nth(0)
    const second = rows(page, lang).nth(1)
    const alt = 'A red double-decker bus'
    const ids = [
      await uploadIn(page, first, 'one.png'),
      await uploadIn(page, second, 'two.png'),
    ]
    await labelOf(first, lang).fill(labels[0])
    await altOf(first, lang).fill(alt)
    await labelOf(second, lang).fill(labels[1])
    const sent: unknown[] = []
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().includes(itemsPath)) {
        sent.push(request.postDataJSON())
      }
    })
    const created = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes(itemsPath),
    )
    await saveButton(page, lang).click()
    const response = await created
    expect(response.status()).toBe(201)
    expect(sent).toEqual([
      {
        type: 'label-pictures',
        payload: {
          mode: 'type',
          pictures: [
            { mediaId: ids[0], label: labels[0], alt },
            { mediaId: ids[1], label: labels[1] },
          ],
        },
      },
    ])
    const { id } = (await response.json()) as { id: string }
    await expect(
      pane(page, lang).getByText(copy(lang).items.editor.note.saved, {
        exact: true,
      }),
    ).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`item=${id}`))
    const count =
      lang === 'ru' ? '2 картинки' : en.items.labelPictures.outline_other
    const outline = page.getByRole('list', {
      name: copy(lang).items.listLabel.replace('{{title}}', 'Vocabulary'),
    })
    await expect(outline).toContainText(
      copy(lang).items.types.labelPictures.short,
    )
    await expect(outline).toContainText(
      `${count.replace('{{count}}', '2')}: ${labels[0]}`,
    )
    await page.reload()
    await expect(labelOf(first, lang)).toHaveValue(labels[0])
    await expect(labelOf(second, lang)).toHaveValue(labels[1])
  })
}

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-label-pictures/R1-S14] The editor fits 360 px, UI language ${lang}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { itemsPath, url } = await setup(page, playwright, baseURL, lang)
    const media = [
      await uploadPicture(page, 'one'),
      await uploadPicture(page, 'two'),
      await uploadPicture(page, 'three'),
    ]
    const long = 'x'.repeat(100)
    const words = 'word '.repeat(20).trim()
    const { id } = await post(page, itemsPath, {
      type: 'label-pictures',
      payload: {
        mode: 'pick',
        pictures: [
          { mediaId: media[0], label: long },
          { mediaId: media[1], label: words },
          { mediaId: media[2], label: 'cat' },
        ],
        extraLabels: ['y'.repeat(100)],
      },
    })
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto(`${url}?item=${id}`)
    const text = copy(lang).items.labelPictures
    await expect(rows(page, lang)).toHaveCount(3)
    await pane(page, lang).getByRole('button', { name: text.add }).click()
    await rows(page, lang)
      .nth(1)
      .getByRole('button', { name: text.replace })
      .click()
    await expect(rows(page, lang)).toHaveCount(4)
    await settle(page)
    for (let at = 0; at < 4; at += 1) {
      const row = rows(page, lang).nth(at)
      const frame = await row.locator('[class*=frame]').boundingBox()
      const field = await labelOf(row, lang).boundingBox()
      expect(frame!.y + frame!.height).toBeLessThanOrEqual(field!.y)
      for (const button of await row.getByRole('button').all()) {
        const box = (await button.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(360)
      }
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0)
    // nothing in a row is wider than the row (the pane's footer bleeds to the edge by design)
    for (const row of await rows(page, lang).all()) {
      expect(
        await row.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        ),
      ).toBeLessThanOrEqual(0)
    }
  })
}

test('[web-item-label-pictures/R2-S21] A pick item with extra labels is saved and reopened, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  const { itemsPath, url } = await setup(page, playwright, baseURL)
  const pictures = [
    { mediaId: await uploadPicture(page, 'one'), label: 'a red bus' },
    { mediaId: await uploadPicture(page, 'two'), label: 'a black cab' },
  ]
  const { id } = await post(page, itemsPath, {
    type: 'label-pictures',
    payload: { mode: 'type', pictures },
  })
  await page.goto(`${url}?item=${id}`)
  await expect(rows(page)).toHaveCount(2)
  const text = en.items.labelPictures
  // native radios: an arrow key checks the next one
  await pane(page)
    .getByRole('radio', { name: text.mode.type, exact: true })
    .focus()
  await page.keyboard.press('ArrowRight')
  await expect(
    pane(page).getByRole('radio', { name: text.mode.pick, exact: true }),
  ).toBeChecked()
  await pane(page).getByRole('button', { name: text.extra.add }).click()
  const extra = pane(page).getByRole('textbox', {
    name: text.extra.item.replace('{{number}}', '1'),
  })
  await extra.fill('a ferry')
  const sent: Record<string, unknown>[] = []
  page.on('request', (request) => {
    if (request.method() === 'PATCH') sent.push(request.postDataJSON())
  })
  await saveButton(page).click()
  const saved = () =>
    expect(
      pane(page).getByText(en.items.editor.note.saved, { exact: true }),
    ).toBeVisible()
  await saved()
  expect(sent).toHaveLength(1)
  expect(sent[0].version).toEqual(expect.any(Number))
  expect(sent[0].payload).toEqual({
    mode: 'pick',
    pictures,
    extraLabels: ['a ferry'],
  })
  await page.reload()
  await expect(
    pane(page).getByRole('radio', { name: text.mode.pick, exact: true }),
  ).toBeChecked()
  await expect(extra).toHaveValue('a ferry')
  await expect(labelOf(rows(page).nth(0))).toHaveValue('a red bus')
  await expect(labelOf(rows(page).nth(1))).toHaveValue('a black cab')
  await saved()
})
