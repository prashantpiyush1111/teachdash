import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi } from './accounts'
import { csrf, post } from './itemSetup'
import { settle } from './layout'
import { pngFile } from './pictureFiles'

// The "Image" item type (web-item-image R1) in the Editor: the first Save against the real
// backend, a pasted or dropped file with a held fake upload, the editor's image in its
// states with routed file requests, and the editor at 360 px.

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

// A file in the library through the real backend; returns its id.
async function uploadPicture(
  page: Page,
  name: string,
  width = 320,
  height = 240,
) {
  const response = await page.request.post('/api/teacher/media', {
    headers: await csrf(page),
    multipart: { file: pngFile(name, [70, 130, 180], width, height) },
  })
  expect(response.status()).toBe(201)
  return ((await response.json()) as { id: string }).id
}

const pane = (page: Page, lang: Lang = 'en') =>
  page.getByRole('region', { name: copy(lang).items.editor.label })
// The control's own group is the second of the two groups named "Image file" (the first is the
// upload area around it).
const control = (page: Page, lang: Lang = 'en') =>
  pane(page, lang)
    .getByRole('group', { name: copy(lang).items.image.file })
    .last()
const choose = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).media.upload.choose,
    exact: true,
  })
const replace = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.image.replace,
    exact: true,
  })
const saveButton = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.editor.save,
    exact: true,
  })
const caption = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.image.caption,
    exact: true,
  })
const altText = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.image.alt,
    exact: true,
  })
// The Editor's image, not the one of "How students see it" beside the form.
const editorImage = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).locator('form').locator('img')
const outline = (page: Page, lang: Lang = 'en') =>
  page.getByRole('list', {
    name: copy(lang).items.listLabel.replace('{{title}}', 'Vocabulary'),
  })

// The draft of an Image item: the picker's "Image", with focus on "Choose file".
async function openDraft(page: Page, url: string, lang: Lang = 'en') {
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
        copy(lang).items.types.image.full.replaceAll('\u00a0', ' '),
      ),
    })
    .click()
  await expect(choose(page, lang)).toBeFocused()
}

// A small JPEG drawn in the page, as bytes.
function jpegBytes(page: Page) {
  return page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 48
    const context = canvas.getContext('2d')!
    context.fillStyle = '#4682b4'
    context.fillRect(0, 0, 64, 48)
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((made) => resolve(made!), 'image/jpeg'),
    )
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  })
}

// A fake upload endpoint that holds every `POST` until `release()`, then answers 201.
async function holdUploads(page: Page) {
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let count = 0
  await page.route('**/api/teacher/media', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback()
      return
    }
    count += 1
    await gate
    await route.fulfill({
      status: 201,
      json: {
        id: '11111111-1111-4111-8111-111111111111',
        kind: 'IMAGE',
        contentType: 'image/png',
        sizeBytes: 3,
      },
    })
  })
  return { release, count: () => count }
}

for (const run of [
  {
    lang: 'en' as const,
    file: 'png',
    caption: 'A red bus in London',
    alt: 'A red double-decker bus',
  },
  { lang: 'ru' as const, file: 'jpeg', caption: 'Ворона на ёлке', alt: '' },
  { lang: 'en' as const, file: 'png', caption: '', alt: '' },
]) {
  test(`[web-item-image/R1-S5] The first Save creates the item, against the real backend (${run.lang}, ${run.file}, caption ${JSON.stringify(run.caption)})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { itemsPath, url } = await setup(page, playwright, baseURL, run.lang)
    await openDraft(page, url, run.lang)
    const answer = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/teacher/media') &&
        response.request().method() === 'POST',
    )
    if (run.file === 'png') {
      await pane(page, run.lang)
        .locator('input[type=file]')
        .setInputFiles(pngFile('bus.png'))
    } else {
      const bytes = await jpegBytes(page)
      await pane(page, run.lang)
        .locator('input[type=file]')
        .setInputFiles({
          name: 'crow.jpg',
          mimeType: 'image/jpeg',
          buffer: Buffer.from(bytes),
        })
    }
    const uploaded = await answer
    expect(uploaded.status()).toBe(201)
    const mediaId = ((await uploaded.json()) as { id: string }).id
    await expect(replace(page, run.lang)).toBeVisible()
    if (run.caption !== '') await caption(page, run.lang).fill(run.caption)
    if (run.alt !== '') await altText(page, run.lang).fill(run.alt)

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
    await saveButton(page, run.lang).click()
    const response = await created
    expect(response.status()).toBe(201)
    expect(sent).toEqual([
      {
        type: 'image',
        payload: {
          mediaId,
          ...(run.caption === '' ? {} : { caption: run.caption }),
          ...(run.alt === '' ? {} : { alt: run.alt }),
        },
      },
    ])
    const { id } = (await response.json()) as { id: string }
    await expect(
      pane(page, run.lang).getByText(copy(run.lang).items.editor.note.saved, {
        exact: true,
      }),
    ).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`item=${id}`))
    await expect(editorImage(page, run.lang)).toHaveAttribute(
      'src',
      `/api/media/${mediaId}`,
    )
    const row = outline(page, run.lang).getByRole('listitem').first()
    await expect(row).toContainText(copy(run.lang).items.types.image.short)
    if (run.caption !== '') await expect(row).toContainText(run.caption)
    else {
      // the type name alone, with the row's hidden name of the action after it
      await expect(row).toHaveText(
        new RegExp(
          `^${copy(run.lang).items.types.image.short}\\s*${copy(run.lang).items.editor.skip}$`,
        ),
      )
    }
  })
}

// A paste or a drop built in the page: the browser cannot be given a real clipboard, so the
// handler is what these runs prove (the real path is a live check).
async function paste(page: Page, kind: 'image' | 'text') {
  const bytes = Array.from(pngFile('x.png').buffer)
  return page.evaluate(
    ({ kind, bytes }) => {
      const data = new DataTransfer()
      if (kind === 'image') {
        data.items.add(
          new File([new Uint8Array(bytes)], '', { type: 'image/png' }),
        )
      } else {
        data.setData('text/plain', 'some text')
      }
      const event = new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      })
      ;(document.activeElement ?? document.body).dispatchEvent(event)
      return event.defaultPrevented
    },
    { kind, bytes },
  )
}

async function expectUploading(page: Page) {
  await expect(control(page).getByRole('progressbar')).toBeVisible()
  await expect(saveButton(page)).toBeDisabled()
  await expect(
    pane(page).getByText(copy('en').items.editor.note.busy, { exact: true }),
  ).toBeVisible()
}

for (const start of ['the focus where it landed', 'the page body']) {
  test(`[web-item-image/R1-S3] A pasted screenshot is uploaded at once (${start})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { url } = await setup(page, playwright, baseURL)
    const held = await holdUploads(page)
    await openDraft(page, url)
    if (start === 'the page body') {
      await page.evaluate(() => (document.activeElement as HTMLElement).blur())
      await expect(choose(page)).not.toBeFocused()
    }
    expect(await paste(page, 'image')).toBe(true)
    await expectUploading(page)
    await expect(control(page)).toContainText('screenshot.png')
    await expect.poll(() => held.count()).toBe(1)
    held.release()
    await expect(replace(page)).toBeVisible()
  })
}

test('[web-item-image/R1-S3] A dropped file is uploaded at once', async ({
  page,
  playwright,
  baseURL,
}) => {
  const { url } = await setup(page, playwright, baseURL)
  const held = await holdUploads(page)
  await openDraft(page, url)
  const bytes = await jpegBytes(page)
  // the drop zone is the control's own area with `tabindex="-1"`
  await control(page)
    .locator('div[tabindex="-1"]')
    .evaluate((zone, bytes) => {
      const data = new DataTransfer()
      data.items.add(
        new File([new Uint8Array(bytes)], 'dropped.jpg', {
          type: 'image/jpeg',
        }),
      )
      for (const type of ['dragenter', 'dragover', 'drop']) {
        zone.dispatchEvent(
          new DragEvent(type, {
            dataTransfer: data,
            bubbles: true,
            cancelable: true,
          }),
        )
      }
    }, bytes)
  await expectUploading(page)
  await expect(control(page)).toContainText('dropped.jpg')
  held.release()
  await expect(replace(page)).toBeVisible()
})

test('[web-item-image/R1-S3] A paste of text starts nothing, and an image pasted in a field is not taken', async ({
  page,
  playwright,
  baseURL,
}) => {
  const { url } = await setup(page, playwright, baseURL)
  const held = await holdUploads(page)
  await openDraft(page, url)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  expect(await paste(page, 'text')).toBe(false)
  for (const field of [
    pane(page).getByRole('textbox', {
      name: en.items.editor.titleLabel,
      exact: true,
    }),
    caption(page),
    altText(page),
  ]) {
    await field.focus()
    expect(await paste(page, 'image')).toBe(false)
  }
  // nothing was sent: give a started upload the time it would need to show
  await page.waitForTimeout(500)
  expect(held.count()).toBe(0)
  await expect(control(page).getByRole('progressbar')).toHaveCount(0)
  await expect(saveButton(page)).toBeEnabled()
})

// The size of `--thumbnail-width` in CSS pixels.
const thumbnailWidth = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.inlineSize = 'var(--thumbnail-width)'
    document.body.append(probe)
    const width = probe.getBoundingClientRect().width
    probe.remove()
    return width
  })

// Opens a stored Image item whose file request is routed: held until `answer(...)`.
async function openRouted(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
  payload: { caption?: string; alt?: string } = {},
) {
  const { itemsPath, url } = await setup(page, playwright, baseURL)
  const mediaId = await uploadPicture(page, 'real.png')
  const { id } = await post(page, itemsPath, {
    type: 'image',
    payload: { mediaId, ...payload },
  })
  let release: (answer: 'fail' | { width: number; height: number }) => void
  const gate = new Promise<'fail' | { width: number; height: number }>(
    (resolve) => {
      release = resolve
    },
  )
  let requests = 0
  let answer: () => Promise<'fail' | { width: number; height: number }> = () =>
    gate
  await page.route(`**/api/media/${mediaId}`, async (route) => {
    requests += 1
    const result = await answer()
    if (result === 'fail') {
      await route.abort('connectionfailed')
      return
    }
    const file = pngFile(
      'shown.png',
      [70, 130, 180],
      result.width,
      result.height,
    )
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: file.buffer,
    })
  })
  await page.goto(`${url}?item=${id}`)
  return {
    release: (result: 'fail' | { width: number; height: number }) =>
      release(result),
    // later requests are answered at once with this
    thenAnswer: (result: 'fail' | { width: number; height: number }) => {
      answer = () => Promise.resolve(result)
    },
    requests: () => requests,
  }
}

for (const size of [
  { name: 'portrait', width: 600, height: 900 },
  { name: 'landscape', width: 900, height: 300 },
  { name: 'small', width: 40, height: 30 },
]) {
  test(`[web-item-image/R1-S13] The editor's image shows a placeholder, then the image at its own ratio (${size.name})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const file = await openRouted(page, playwright, baseURL)
    const picture = editorImage(page)
    const cap = await thumbnailWidth(page)

    // while held: the 4:3 frame with the icon, the image there but invisible
    await expect(picture).toBeAttached()
    await expect(picture).toHaveCSS('opacity', '0')
    const frame = (await picture.locator('xpath=..').boundingBox())!
    expect(frame.width).toBeLessThanOrEqual(cap + 0.5)
    expect(frame.width / frame.height).toBeCloseTo(4 / 3, 1)
    await expect(picture.locator('xpath=..').locator('svg')).toBeVisible()

    // once loaded: its own ratio, at most the cap wide, never upscaled
    file.release({ width: size.width, height: size.height })
    await expect(picture).toHaveCSS('opacity', '1')
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(size.width)
    const box = (await picture.boundingBox())!
    expect(box.width).toBeLessThanOrEqual(cap + 0.5)
    // the box counts the edge, the client size does not
    const inner = await picture.evaluate((img: HTMLImageElement) => [
      img.clientWidth,
      img.clientHeight,
    ])
    expect(inner[0] / inner[1]).toBeCloseTo(size.width / size.height, 1)
    if (size.name === 'small') {
      expect(
        await picture.evaluate((img: HTMLImageElement) => img.clientWidth),
      ).toBe(40)
    }
    await expect(picture).toHaveCSS('border-top-style', 'solid')
    await expect(picture.locator('xpath=..').locator('svg')).toHaveCount(0)
  })
}

test('[web-item-image/R1-S13] A failed file shows the message and "Try again" loads it again', async ({
  page,
  playwright,
  baseURL,
}) => {
  const file = await openRouted(page, playwright, baseURL, { alt: 'A red bus' })
  const form = pane(page).locator('form')
  file.release('fail')
  const message = form.getByText(en.items.image.loadFailed, {
    exact: true,
  })
  await expect(message).toBeVisible()
  await expect(form.getByRole('alert')).toContainText(en.items.image.loadFailed)
  // the frame keeps the icon and the alt text
  await expect(form.getByText('A red bus').first()).toBeVisible()
  const retry = form.getByRole('button', {
    name: en.ui.tryAgain,
    exact: true,
  })
  await expect(retry).toBeVisible()
  await expect(replace(page)).toBeEnabled()

  const before = file.requests()
  file.thenAnswer({ width: 300, height: 200 })
  await retry.click()
  await expect(message).toHaveCount(0)
  expect(file.requests()).toBeGreaterThan(before)
  await expect(editorImage(page)).toHaveCSS('opacity', '1')
  // focus left the button that went: it is on "Replace image", never <body>
  await expect(replace(page)).toBeFocused()
})

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-image/R1-S14] The editor fits 360 px, UI language ${lang}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { itemsPath, url } = await setup(page, playwright, baseURL, lang, 360)
    const mediaId = await uploadPicture(page, 'tall.png', 300, 450)
    const stored = await post(page, itemsPath, {
      type: 'image',
      payload: {
        mediaId,
        caption: 'c'.repeat(300),
        alt: `${'x'.repeat(100)} ${'word '.repeat(10).trim()}`,
      },
    })
    const sideScroll = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )

    await page.goto(`${url}?item=${stored.id}`)
    await expect(replace(page, lang)).toBeVisible()
    await expect(editorImage(page, lang)).toHaveCSS('opacity', '1')
    await settle(page)
    // one column: the area, the image, then the two fields, each inside the pane
    const boxes = [
      await replace(page, lang).boundingBox(),
      await editorImage(page, lang).boundingBox(),
      await caption(page, lang).boundingBox(),
      await altText(page, lang).boundingBox(),
    ].map((box) => box!)
    boxes.forEach((box, at) => {
      expect(box.x, `box ${at}`).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, `box ${at}`).toBeLessThanOrEqual(360)
      if (at > 0) {
        expect(box.y, `box ${at}`).toBeGreaterThanOrEqual(
          boxes[at - 1].y + boxes[at - 1].height,
        )
      }
    })
    expect(await sideScroll()).toBeLessThanOrEqual(0)

    // the draft with the control open: the hint wraps under "Choose file"
    await pane(page, lang)
      .getByRole('button', { name: copy(lang).items.image.replace })
      .click()
    await expect(choose(page, lang)).toBeVisible()
    await settle(page)
    const chooseBox = (await choose(page, lang).boundingBox())!
    const hint = control(page, lang).getByText(
      copy(lang).media.upload.hintImage,
      {
        exact: false,
      },
    )
    const hintBox = (await hint.boundingBox())!
    expect(hintBox.y).toBeGreaterThanOrEqual(chooseBox.y + chooseBox.height - 1)
    expect(hintBox.x + hintBox.width).toBeLessThanOrEqual(360)
    expect(await sideScroll()).toBeLessThanOrEqual(0)
  })
}

// ---- R2: missing images and server errors ---------------------------------------------------

// The messages of the three controls under it, by their `aria-describedby`.
async function messagesOf(control: Locator) {
  return control.evaluate((element) =>
    (element.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id))
      .filter(
        (each) =>
          each !== null &&
          (each.tagName === 'UL' || each.id.endsWith('-error')),
      )
      .map((each) => each!.textContent ?? ''),
  )
}
const group = (page: Page, lang: Lang = 'en') =>
  pane(page, lang)
    .getByRole('group', { name: copy(lang).items.image.file })
    .first()
// "1,000" in English, "1 000" with U+00A0 in Russian
const limit = (lang: Lang, text: string, max: number) =>
  text.replace(
    '{{max}}',
    new Intl.NumberFormat(lang).format(max).replace('\u202f', '\u00a0'),
  )

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-image/R2-S3] A 400 puts each message at its field, against the real backend (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { itemsPath, url } = await setup(page, playwright, baseURL, lang)
    await openDraft(page, url, lang)
    await pane(page, lang)
      .locator('input[type=file]')
      .setInputFiles(pngFile('bus.png'))
    await expect(replace(page, lang)).toBeVisible()
    await caption(page, lang).fill('a'.repeat(1001))
    await altText(page, lang).fill('a'.repeat(301))

    const answer = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes(itemsPath),
    )
    await saveButton(page, lang).click()
    const response = await answer
    expect(response.status()).toBe(400)
    const body = (await response.json()) as {
      code: string
      errors: { field: string; code: string }[]
    }
    expect(body.code).toBe('VALIDATION_FAILED')
    expect(body.errors).toEqual(
      expect.arrayContaining([
        { field: 'payload.caption', code: 'TOO_LONG' },
        { field: 'payload.alt', code: 'TOO_LONG' },
      ]),
    )

    const errors = copy(lang).items.image.errors
    await expect(caption(page, lang)).toBeFocused()
    await expect(caption(page, lang)).toHaveAttribute('aria-invalid', 'true')
    await expect(altText(page, lang)).toHaveAttribute('aria-invalid', 'true')
    expect(await messagesOf(caption(page, lang))).toEqual([
      limit(lang, errors.caption.TOO_LONG, 1000),
    ])
    expect((await messagesOf(altText(page, lang))).at(-1)).toBe(
      limit(lang, errors.alt.TOO_LONG, 300),
    )
    await expect(group(page, lang)).not.toHaveAttribute('aria-invalid')
    await expect(caption(page, lang)).toHaveValue('a'.repeat(1001))
    await expect(altText(page, lang)).toHaveValue('a'.repeat(301))
    await expect(
      page.getByText(copy(lang).errors.VALIDATION_FAILED),
    ).toHaveCount(0)
  })
}

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-image/R2-S6] The messages fit 360 px, UI language ${lang}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { itemsPath, url } = await setup(page, playwright, baseURL, lang, 360)
    const mediaId = await uploadPicture(page, 'tall.png', 300, 450)
    const stored = await post(page, itemsPath, {
      type: 'image',
      payload: { mediaId, caption: 'A bus', alt: 'A red bus' },
    })
    await page.route(`**/api/${itemsPath}/${stored.id}`, (route) =>
      route.request().method() === 'PATCH'
        ? route.fulfill({
            status: 400,
            contentType: 'application/problem+json',
            body: JSON.stringify({
              status: 400,
              code: 'VALIDATION_FAILED',
              errors: [
                { field: 'payload.mediaId', code: 'INVALID_FORMAT' },
                { field: 'payload.caption', code: 'TOO_LONG' },
                { field: 'payload.alt', code: 'TOO_LONG' },
              ],
            }),
          })
        : route.continue(),
    )
    await page.goto(`${url}?item=${stored.id}`)
    await expect(replace(page, lang)).toBeVisible()
    await caption(page, lang).fill('A bus with a longer caption')
    await saveButton(page, lang).click()
    await expect(group(page, lang)).toHaveAttribute('aria-invalid', 'true')
    await expect(caption(page, lang)).toHaveAttribute('aria-invalid', 'true')
    await expect(altText(page, lang)).toHaveAttribute('aria-invalid', 'true')
    await settle(page)

    // every message sits inside the viewport, wraps whole and is not clipped
    const items = pane(page, lang).locator('ul > li, [id$="-error"]')
    const count = await items.count()
    expect(count).toBeGreaterThanOrEqual(3)
    for (let at = 0; at < count; at++) {
      const item = items.nth(at)
      const box = (await item.boundingBox())!
      expect(box.x, `message ${at}`).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, `message ${at}`).toBeLessThanOrEqual(360)
      expect(
        await item.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        ),
        `message ${at}`,
      ).toBeLessThanOrEqual(0)
    }
    const errors = copy(lang).items.image.errors
    await expect(
      pane(page, lang).getByText(errors.mediaId.INVALID_FORMAT),
    ).toBeVisible()
    await expect(
      pane(page, lang).getByText(limit(lang, errors.caption.TOO_LONG, 1000)),
    ).toBeVisible()
    await expect(
      pane(page, lang).getByText(limit(lang, errors.alt.TOO_LONG, 300)),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0)
  })
}
