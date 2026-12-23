import { expect, type Locator, type Page } from '@playwright/test'

type Box = { x: number; y: number; width: number; height: number }

// Waits until fonts are loaded and two frames have been painted, so a layout
// read after a viewport change or a menu open sees the settled layout.
export async function settle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        void document.fonts.ready.then(() => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        })
      }),
  )
}

// The element's box once two consecutive reads are equal. Not for endlessly
// animated elements (skeletons, spinners): they never reach a stable box.
export async function stableBox(locator: Locator): Promise<Box> {
  let previous: Box | null = null
  let stable: Box | null = null
  await expect
    .poll(async () => {
      const box = await locator.boundingBox()
      const same =
        box !== null &&
        previous !== null &&
        box.x === previous.x &&
        box.y === previous.y &&
        box.width === previous.width &&
        box.height === previous.height
      previous = box
      if (same) stable = box
      return same
    })
    .toBe(true)
  return stable!
}

// The page header is the first block of `main`; what follows it starts at its bottom edge.
export function headerBox(page: Page) {
  return stableBox(page.locator('main > div').first())
}

// A button behind an open modal dialog takes no focus from a script, and the dialog covers it.
export async function expectInert(button: Locator) {
  await button.focus()
  await expect(button).not.toBeFocused()
  const atCentre = await button.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const top = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2,
    )
    if (top === null) return 'nothing'
    if (node.contains(top)) return 'the button'
    return top.closest('dialog') ? 'the dialog' : 'something else'
  })
  expect(atCentre).toBe('the dialog')
}

// The message that describes the field. A password hint's text is also in the form's hidden
// announcement region, so a locator by text would find both.
export async function fieldMessage(field: Locator) {
  await expect(field).toHaveAttribute('aria-describedby', /\S/)
  const id = await field.getAttribute('aria-describedby')
  return field.page().locator(`[id="${id}"]`)
}
