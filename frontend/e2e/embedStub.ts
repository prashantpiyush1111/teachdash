import type { Page, Route } from '@playwright/test'

// No test may reach a provider. The game of an embed item is an iframe of wordwall.net or
// learningapps.org; this answers every request to those hosts with a local page. Call it
// before the first navigation of any test that shows an embed.

export const WORDWALL = 'https://wordwall.net/embed/'
export const LEARNING_APPS = 'https://learningapps.org/watch?app='
export const STUB_BUTTON = 'Stub game'

const body = `<!doctype html><title>stub</title><button type="button">${STUB_BUTTON}</button>`

export async function stubEmbeds(page: Page) {
  // The URLs the stub was asked for, in order: the proof that a request was routed here.
  const requests: string[] = []
  let gate: Promise<void> = Promise.resolve()
  let open: () => void = () => undefined
  let aborting = false
  const answer = async (route: Route) => {
    requests.push(route.request().url())
    if (aborting) return route.abort()
    await gate
    await route.fulfill({ contentType: 'text/html', body })
  }
  for (const host of ['wordwall.net', 'learningapps.org']) {
    await page.context().route(`https://${host}/**`, answer)
  }
  return {
    requests,
    // Holds the answers to the requests from now on, until `release()`.
    hold() {
      gate = new Promise<void>((resolve) => (open = resolve))
    },
    release: () => open(),
    abort() {
      aborting = true
    },
  }
}
