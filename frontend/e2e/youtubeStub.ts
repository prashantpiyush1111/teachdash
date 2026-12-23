import type { Page, Route } from '@playwright/test'

// No test may reach YouTube. The player of a video item is an iframe of
// youtube-nocookie.com; this answers every request to that host with a local page. Call it
// before the first navigation of any test that shows a video.

export const EMBED = 'https://www.youtube-nocookie.com/embed/'
export const STUB_BUTTON = 'Stub player'

const body = `<!doctype html><title>stub</title><button type="button">${STUB_BUTTON}</button>`

export async function stubYouTube(page: Page) {
  // The URLs the stub was asked for, in order: the proof that a request was routed here.
  const requests: string[] = []
  let gate: Promise<void> = Promise.resolve()
  let open: () => void = () => undefined
  let aborting = false
  await page
    .context()
    .route('https://www.youtube-nocookie.com/**', async (route: Route) => {
      requests.push(route.request().url())
      if (aborting) return route.abort()
      await gate
      await route.fulfill({ contentType: 'text/html', body })
    })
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
