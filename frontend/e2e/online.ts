import type { Page } from '@playwright/test'

type Tracked = Window & { liveOnlineListeners: Set<unknown> }

// The login page adds its `online` listener in a passive effect, after the form is already
// visible, so an event dispatched at once can be lost. Call before the navigation: it tracks
// the live listeners, removed ones too, because a remount without a reload swaps them.
export async function trackOnlineListeners(page: Page) {
  await page.addInitScript(() => {
    const live = new Set<unknown>()
    ;(window as unknown as Tracked).liveOnlineListeners = live
    const add = window.addEventListener.bind(window)
    const remove = window.removeEventListener.bind(window)
    window.addEventListener = (
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) => {
      if (type === 'online') live.add(listener)
      add(type, listener, options)
    }
    window.removeEventListener = (
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | EventListenerOptions,
    ) => {
      if (type === 'online') live.delete(listener)
      remove(type, listener, options)
    }
  })
}

// Waits for a live `online` listener, then dispatches the event.
export async function goOnline(page: Page) {
  await page.waitForFunction(
    () => (window as unknown as Tracked).liveOnlineListeners.size > 0,
  )
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
}
