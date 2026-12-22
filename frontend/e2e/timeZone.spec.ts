import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import {
  createTeacherAndLoginInUi,
  createTeacherWithJoinLink,
  goToProfile,
  loginAsAdminInUi,
} from './accounts'

const email = () =>
  `zone-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

// Types "tokyo" in the search of a filled form and presses Enter there. The browser
// submits a form on Enter in an input by itself, so this is checked in a real one.
async function enterInSearchSendsNothing(
  page: Page,
  form: Page | Locator,
  filled: Locator,
) {
  const sent: string[] = []
  page.on('request', (request) => {
    if (['POST', 'PATCH'].includes(request.method())) {
      sent.push(`${request.method()} ${request.url()}`)
    }
  })
  await page.evaluate(() => {
    document.addEventListener(
      'submit',
      () => {
        ;(window as unknown as { submitted: boolean }).submitted = true
      },
      true,
    )
  })
  const search = form.getByLabel(en.timeZone.search)
  const select = form.getByLabel(en.profile.timeZone)
  const chosen = await select.inputValue()
  const value = await filled.inputValue()
  await search.fill('tokyo')

  await search.press('Enter')

  expect(
    await page.evaluate(
      () => (window as unknown as { submitted?: boolean }).submitted ?? false,
    ),
  ).toBe(false)
  await expect(search).toHaveValue('tokyo')
  await expect(select).toHaveValue(chosen)
  await expect(filled).toHaveValue(value)
  expect(sent).toEqual([])
}

test('[web-client/R2-S11] Enter in the search of the Add teacher dialog does not submit', async ({
  page,
}) => {
  await loginAsAdminInUi(page)
  await page.getByRole('button', { name: en.adminTeachers.add }).click()
  const dialog = page.getByRole('dialog')
  const fields = en.adminTeachers.create
  await dialog.getByLabel(fields.name).fill('Zoe Young')
  await dialog.getByLabel(fields.email).fill(email())
  await dialog.getByLabel(fields.nativeLanguage).selectOption('en')

  await enterInSearchSendsNothing(page, dialog, dialog.getByLabel(fields.name))
  await expect(dialog).toBeVisible()
})

test('[web-client/R2-S11] Enter in the search of the Add student dialog does not submit', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await page.goto('/teacher/students')
  await page.getByRole('button', { name: en.students.add }).click()
  const dialog = page.getByRole('dialog')
  const fields = en.students.create
  await dialog.getByLabel(fields.name).fill('Zoe Young')
  await dialog.getByLabel(fields.email).fill(email())
  await dialog.getByLabel(fields.nativeLanguage).selectOption('en')

  await enterInSearchSendsNothing(page, dialog, dialog.getByLabel(fields.name))
  await expect(dialog).toBeVisible()
})

test('[web-client/R2-S11] Enter in the search of the join page does not submit', async ({
  page,
  playwright,
  baseURL,
}) => {
  const teacher = await createTeacherWithJoinLink(playwright, baseURL)
  await page.goto(teacher.joinLinkPath)
  await page.getByLabel(en.join.name).fill('Anna Student')
  await page.getByLabel(en.join.email).fill(email())
  await page.getByLabel(en.join.nativeLanguage).selectOption('en')
  await page
    .getByLabel(en.join.password, { exact: true })
    .fill('student-pass-1')
  await page.getByLabel(en.join.confirm, { exact: true }).fill('student-pass-1')

  await enterInSearchSendsNothing(page, page, page.getByLabel(en.join.name))
  await expect(page).toHaveURL(/\/join#token=/)
})

test('[web-client/R2-S11] Enter in the search of the profile does not submit', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await goToProfile(page)
  await page.getByLabel(en.profile.name).fill('Anna S.')

  await enterInSearchSendsNothing(page, page, page.getByLabel(en.profile.name))
  await expect(page.getByText(en.profile.saved)).toHaveCount(0)
})

test('[web-client/R2-S12] The zone found by search is stored by its IANA id', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await goToProfile(page)
  await page.getByLabel(en.timeZone.search).fill('tokyo')
  await page.getByLabel(en.profile.timeZone).selectOption('Asia/Tokyo')
  const saved = page.waitForRequest(
    (request) =>
      request.method() === 'PATCH' && request.url().endsWith('/api/me'),
  )
  await page.getByRole('button', { name: en.profile.save }).click()
  expect((await saved).postDataJSON().timeZone).toBe('Asia/Tokyo')
  await expect(page.getByText(en.profile.saved)).toBeVisible()

  await page.reload()

  await expect(page.getByLabel(en.profile.timeZone)).toHaveValue('Asia/Tokyo')
})
