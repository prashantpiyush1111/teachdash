import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import {
  createTeacher,
  createTeacherAndLoginInUi,
  csrfHeaders,
  fillChecked,
  linkPath,
  loginAsAdminInUi,
} from './accounts'
import { holdRequest } from './hold'

// One submit of a form whose request is held and then fails with a 500: checks that `focused`
// has the focus afterwards. `held` runs while the request is in flight.
async function failedSubmit(
  page: Page,
  {
    pattern,
    method,
    submit,
    busy,
    focused,
    held,
  }: {
    pattern: string
    method: string
    submit: () => Promise<void>
    busy: string
    focused: Locator
    held?: () => Promise<void>
  },
) {
  const hold = await holdRequest(page, pattern, method)
  await submit()
  await expect(page.getByRole('button', { name: busy })).toBeDisabled()
  await held?.()
  hold.release()
  await hold.stop()
  await expect(page.getByRole('alert')).toHaveText(en.errors.INTERNAL_ERROR)
  await expect(focused).toBeFocused()
}

// A click on the dialog's padding, which focuses the dialog itself.
async function clickBlankSpace(dialog: Locator) {
  await dialog.click({ position: { x: 5, y: 5 } })
  await expect(dialog).toBeFocused()
}

async function expectDisabled(controls: Locator[]) {
  for (const control of controls) await expect(control).toBeDisabled()
}

test('[web-client/R29-S9] Login keeps focus in the form after a failed request', async ({
  page,
}) => {
  await page.goto('/login')
  const email = page.getByLabel(en.login.email)
  const password = page.getByLabel(en.login.password, { exact: true })
  const submit = page.getByRole('button', { name: en.login.submit })
  const show = page.getByRole('button', { name: /^Show / })
  const language = page.getByRole('combobox', {
    name: en.uiLanguage.label,
    exact: true,
  })
  const request = {
    pattern: '**/api/auth/login',
    method: 'POST',
    busy: en.login.submitting,
  }
  // the password is cleared by a failure
  const fill = async () => {
    await fillChecked(email, 'anna@example.com')
    await fillChecked(password, 'password-1234')
  }

  await fill()
  await failedSubmit(page, {
    ...request,
    submit: () => submit.click(),
    held: () => expectDisabled([email, password, show]),
    focused: submit,
  })
  await fill()
  await failedSubmit(page, {
    ...request,
    submit: () => password.press('Enter'),
    focused: password,
  })
  // a control the person moved to meanwhile keeps the focus
  await fill()
  await failedSubmit(page, {
    ...request,
    submit: () => password.press('Enter'),
    held: () => language.focus(),
    focused: language,
  })
})

test('[web-client/R29-S9] Set password keeps focus in the form after a failed request', async ({
  page,
  request,
}) => {
  const teacher = await createTeacher(request)
  await page.goto(linkPath(teacher.setPasswordLink))
  const password = page.getByLabel(en.setPassword.password, { exact: true })
  const confirm = page.getByLabel(en.setPassword.confirm, { exact: true })
  const submit = page.getByRole('button', { name: en.setPassword.submit })
  const show = page.getByRole('button', { name: /^Show / })
  await fillChecked(password, 'teacher-pass-1')
  await fillChecked(confirm, 'teacher-pass-1')
  const held = {
    pattern: '**/api/password-links',
    method: 'POST',
    busy: en.setPassword.submitting,
  }

  await failedSubmit(page, {
    ...held,
    submit: () => submit.click(),
    held: () => expectDisabled([password, confirm, show.first(), show.nth(1)]),
    focused: submit,
  })
  await failedSubmit(page, {
    ...held,
    submit: () => confirm.press('Enter'),
    focused: confirm,
  })
})

test('[web-client/R29-S9] Add teacher keeps focus in the dialog after a failed request', async ({
  page,
}) => {
  await loginAsAdminInUi(page)
  await page.getByRole('button', { name: en.adminTeachers.add }).click()
  const dialog = page.getByRole('dialog')
  const copy = en.adminTeachers.create
  const name = dialog.getByLabel(copy.name)
  const email = dialog.getByLabel(copy.email)
  const language = dialog.getByLabel(copy.nativeLanguage)
  const submit = dialog.getByRole('button', { name: copy.submit })
  await fillChecked(name, 'Anna Petrova')
  await fillChecked(email, 'anna.petrova@example.com')
  await language.selectOption('en')
  const request = {
    pattern: '**/api/admin/teachers',
    method: 'POST',
    busy: copy.submitting,
  }

  await failedSubmit(page, {
    ...request,
    submit: () => submit.click(),
    held: () =>
      expectDisabled([
        name,
        email,
        dialog.getByLabel(en.timeZone.search),
        dialog.getByRole('combobox', { name: copy.timeZone }),
        language,
      ]),
    focused: submit,
  })
  await failedSubmit(page, {
    ...request,
    submit: () => email.press('Enter'),
    held: () => clickBlankSpace(dialog),
    focused: email,
  })
})

test('[web-client/R29-S9] Create course keeps focus in the dialog after a failed request', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await page.getByRole('button', { name: en.courses.add }).click()
  const dialog = page.getByRole('dialog')
  const copy = en.courses.create
  const title = dialog.getByLabel(copy.titleLabel)
  const submit = dialog.getByRole('button', { name: copy.submit })
  await fillChecked(title, 'English B1')
  await dialog.getByLabel(copy.language).selectOption('en')
  const request = {
    pattern: '**/api/teacher/courses',
    method: 'POST',
    busy: copy.submitting,
  }

  await failedSubmit(page, {
    ...request,
    submit: () => submit.click(),
    focused: submit,
  })
  await failedSubmit(page, {
    ...request,
    submit: () => title.press('Enter'),
    held: () => clickBlankSpace(dialog),
    focused: title,
  })
})

async function createCourseByApi(page: Page) {
  const created = await page.request.post('/api/teacher/courses', {
    headers: await csrfHeaders(page.request),
    data: {
      title: 'English B1',
      instructionLanguage: 'en',
      targetLanguage: null,
    },
  })
  expect(created.status(), 'creating a course').toBe(201)
  const { id } = (await created.json()) as { id: string | number }
  return String(id)
}

test('[web-client/R29-S9] Rename course keeps focus in the dialog after a failed request', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await createCourseByApi(page)
  await page.reload()
  await page
    .getByRole('button', {
      name: `${en.courses.rename.action}: English B1`,
    })
    .click()
  const dialog = page.getByRole('dialog')
  const title = dialog.getByLabel(en.courses.create.titleLabel)
  const submit = dialog.getByRole('button', {
    name: en.courses.rename.submit,
    exact: true,
  })
  const request = {
    pattern: '**/api/teacher/courses/*',
    method: 'PATCH',
    busy: en.courses.rename.submitting,
  }

  await failedSubmit(page, {
    ...request,
    submit: () => submit.click(),
    focused: submit,
  })
  await failedSubmit(page, {
    ...request,
    submit: () => title.press('Enter'),
    held: () => clickBlankSpace(dialog),
    focused: title,
  })
})

test('[web-client/R29-S9] The lesson title dialog keeps focus in the dialog after a failed request', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const id = await createCourseByApi(page)
  await page.goto(`/teacher/courses/${id}`)
  await page.getByRole('button', { name: en.lessons.add }).click()
  const dialog = page.getByRole('dialog')
  const copy = en.lessons.create
  const title = dialog.getByLabel(copy.titleLabel)
  const submit = dialog.getByRole('button', { name: copy.submit })
  await fillChecked(title, 'Present Simple')
  const request = {
    pattern: '**/api/teacher/courses/*/lessons',
    method: 'POST',
    busy: copy.submitting,
  }

  await failedSubmit(page, {
    ...request,
    submit: () => submit.click(),
    focused: submit,
  })
  await failedSubmit(page, {
    ...request,
    submit: () => title.press('Enter'),
    held: () => clickBlankSpace(dialog),
    focused: title,
  })
})
