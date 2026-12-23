/**
 * The scroll tracker of the content renderer (design.md decision 2). It tells each scroll
 * region of a rendered text which side still has content and writes that as `data-more`
 * (`start`, `end`, `both` or `none`); the CSS paints the cue from it. It measures only in
 * the observer and scroll callbacks (never during render), reads before writes, and writes
 * an attribute only when its value changes. The same tracker serves the inline formula
 * (decision 4): a region that is a keyboard stop only while it overflows.
 */

export type More = 'none' | 'start' | 'end' | 'both'

/** Less than this many pixels of content left on a side is rounding, not content. */
const TOLERANCE = 1

/** Which sides of a scroll region have more content, from its three measures. */
export function moreOf(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
): More {
  const start = scrollLeft > TOLERANCE
  const end = scrollLeft + clientWidth < scrollWidth - TOLERANCE
  if (start && end) return 'both'
  if (start) return 'start'
  return end ? 'end' : 'none'
}

/** What makes an overflowing region reachable by keyboard: the elements of `root` that match
 * `selector` and are not inside a link get `tabindex="0"`, `role="group"` and `label` while
 * they overflow, and `tabindex="-1"` without `role` and `aria-label` when they do not. A
 * focused one keeps its attributes until it loses focus (D15). */
export type Reach = { selector: string; label: string }

/**
 * Tracks every element of `root` that matches `selector`. Returns the function that stops
 * tracking: it disconnects the observer and removes every listener, so a region that is
 * removed from the page leaves nothing behind. Without `ResizeObserver` nothing is tracked
 * and no cue shows.
 */
export function trackScrollRegions(
  root: HTMLElement,
  selector: string,
  reach?: Reach,
): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const regions = [...root.querySelectorAll<HTMLElement>(selector)]
  if (regions.length === 0) return () => {}

  const reached = (region: HTMLElement) =>
    reach !== undefined &&
    region.matches(reach.selector) &&
    region.closest('a') === null

  /** Reachable while it overflows; written only on a change, never while it has focus. */
  function reachOf(region: HTMLElement, state: More, leaving?: HTMLElement) {
    if (state === 'none') {
      if (region !== leaving && region.ownerDocument.activeElement === region)
        return
      if (region.getAttribute('tabindex') !== '-1')
        region.setAttribute('tabindex', '-1')
      region.removeAttribute('role')
      region.removeAttribute('aria-label')
      return
    }
    if (region.getAttribute('tabindex') !== '0')
      region.setAttribute('tabindex', '0')
    if (region.getAttribute('role') !== 'group')
      region.setAttribute('role', 'group')
    if (region.getAttribute('aria-label') !== reach!.label)
      region.setAttribute('aria-label', reach!.label)
  }

  function measure(targets: HTMLElement[], leaving?: HTMLElement) {
    const states = targets.map(
      (region) =>
        [
          region,
          moreOf(region.scrollLeft, region.clientWidth, region.scrollWidth),
        ] as const,
    )
    for (const [region, state] of states) {
      if (region.dataset.more !== state) region.dataset.more = state
      if (reached(region)) reachOf(region, state, leaving)
    }
  }

  const owner = new Map<Element, HTMLElement>()
  for (const region of regions) {
    owner.set(region, region)
    for (const child of region.children) owner.set(child, region)
  }
  const observer = new ResizeObserver((entries) => {
    const changed = new Set<HTMLElement>()
    for (const entry of entries) {
      const region = owner.get(entry.target)
      if (region) changed.add(region)
    }
    measure([...changed])
  })
  for (const element of owner.keys()) observer.observe(element)

  const scrolled = (event: Event) =>
    measure([event.currentTarget as HTMLElement])
  // A formula that stopped overflowing while it had focus is restored when it loses focus.
  const blurred = (event: Event) => {
    const region = event.currentTarget as HTMLElement
    measure([region], region)
  }
  for (const region of regions) {
    region.addEventListener('scroll', scrolled, { passive: true })
    if (reached(region)) region.addEventListener('focusout', blurred)
  }
  // A web font that arrives later changes how wide the formulas are.
  const fonts: FontFaceSet | undefined = document.fonts
  const loaded = () => measure(regions)
  fonts?.addEventListener?.('loadingdone', loaded)

  return () => {
    observer.disconnect()
    for (const region of regions) {
      region.removeEventListener('scroll', scrolled)
      region.removeEventListener('focusout', blurred)
    }
    fonts?.removeEventListener?.('loadingdone', loaded)
  }
}
