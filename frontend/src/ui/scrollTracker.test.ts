import { afterEach, describe, expect, it, vi } from 'vitest'
import { moreOf, trackScrollRegions } from './scrollTracker'

// A stub observer: it keeps its callback and its targets so a test can fire it.
class StubObserver {
  static instances: StubObserver[] = []
  targets = new Set<Element>()
  disconnected = false
  constructor(private callback: (entries: { target: Element }[]) => void) {
    StubObserver.instances.push(this)
  }
  observe(target: Element) {
    this.targets.add(target)
  }
  disconnect() {
    this.disconnected = true
  }
  fire(...targets: Element[]) {
    this.callback(targets.map((target) => ({ target })))
  }
}

function region(measures: { left: number; client: number; scroll: number }) {
  const element = document.createElement('div')
  element.append(document.createElement('table'))
  const state = { ...measures }
  Object.defineProperty(element, 'scrollLeft', {
    get: () => state.left,
    set: (value: number) => (state.left = value),
  })
  Object.defineProperty(element, 'clientWidth', { get: () => state.client })
  Object.defineProperty(element, 'scrollWidth', { get: () => state.scroll })
  return { element, state }
}

afterEach(() => {
  StubObserver.instances = []
  vi.unstubAllGlobals()
})

describe('moreOf', () => {
  it('names the sides that have more content', () => {
    expect(moreOf(0, 300, 300)).toBe('none')
    expect(moreOf(0, 300, 600)).toBe('end')
    expect(moreOf(150, 300, 600)).toBe('both')
    expect(moreOf(300, 300, 600)).toBe('start')
  })

  it('ignores a sub-pixel remainder', () => {
    expect(moreOf(0, 300, 300.6)).toBe('none')
    expect(moreOf(299.4, 300, 600)).toBe('start')
  })
})

describe('trackScrollRegions', () => {
  function mount(measures: { left: number; client: number; scroll: number }) {
    vi.stubGlobal('ResizeObserver', StubObserver)
    const host = document.createElement('div')
    const one = region(measures)
    one.element.className = 'r'
    host.append(one.element)
    const stop = trackScrollRegions(host, '.r')
    return { one, stop, observer: StubObserver.instances[0] }
  }

  it('writes the state when the observer reports, and again when it scrolls', () => {
    const { one, observer } = mount({ left: 0, client: 300, scroll: 600 })
    expect(one.element.dataset.more).toBeUndefined()
    // the region and its child are both watched
    expect(observer.targets.size).toBe(2)
    observer.fire(one.element.firstElementChild!)
    expect(one.element.dataset.more).toBe('end')
    one.state.left = 150
    one.element.dispatchEvent(new Event('scroll'))
    expect(one.element.dataset.more).toBe('both')
    one.state.left = 300
    one.element.dispatchEvent(new Event('scroll'))
    expect(one.element.dataset.more).toBe('start')
    one.state.scroll = 300
    one.state.left = 0
    observer.fire(one.element)
    expect(one.element.dataset.more).toBe('none')
  })

  it('writes the attribute only when its value changes', () => {
    const { one, observer } = mount({ left: 0, client: 300, scroll: 600 })
    const writes = new MutationObserver(() => {})
    writes.observe(one.element, { attributes: true })
    observer.fire(one.element)
    observer.fire(one.element)
    one.element.dispatchEvent(new Event('scroll'))
    expect(one.element.dataset.more).toBe('end')
    expect(writes.takeRecords()).toHaveLength(1)
  })

  it('lets go of the observer and the scroll listener when it stops', () => {
    const { one, stop, observer } = mount({ left: 0, client: 300, scroll: 600 })
    stop()
    expect(observer.disconnected).toBe(true)
    one.element.dispatchEvent(new Event('scroll'))
    expect(one.element.dataset.more).toBeUndefined()
  })

  it('tracks nothing without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    const host = document.createElement('div')
    const one = region({ left: 0, client: 300, scroll: 600 })
    one.element.className = 'r'
    host.append(one.element)
    expect(() => trackScrollRegions(host, '.r')()).not.toThrow()
    one.element.dispatchEvent(new Event('scroll'))
    expect(one.element.dataset.more).toBeUndefined()
  })
})

describe('the inline formula reach', () => {
  const LABEL = 'Formula, scrolls sideways'

  function mountFormulas() {
    vi.stubGlobal('ResizeObserver', StubObserver)
    const host = document.createElement('div')
    const free = region({ left: 0, client: 300, scroll: 600 })
    const fits = region({ left: 0, client: 300, scroll: 300 })
    const inLink = region({ left: 0, client: 300, scroll: 600 })
    for (const one of [free, fits, inLink]) {
      one.element.className = 'f'
    }
    free.element.setAttribute('tabindex', '-1')
    fits.element.setAttribute('tabindex', '-1')
    const link = document.createElement('a')
    link.append(inLink.element)
    host.append(free.element, fits.element, link)
    document.body.append(host)
    const stop = trackScrollRegions(host, '.f', {
      selector: '.f',
      label: LABEL,
    })
    const observer = StubObserver.instances[0]
    observer.fire(free.element, fits.element, inLink.element)
    return { free, fits, inLink, observer, stop, host }
  }

  afterEach(() => document.body.replaceChildren())

  it('[web-content-items/R6-S8] an overflowing wrapper becomes a named group and a tab stop, one that fits and one in a link do not', () => {
    const { free, fits, inLink } = mountFormulas()
    expect(free.element.getAttribute('tabindex')).toBe('0')
    expect(free.element.getAttribute('role')).toBe('group')
    expect(free.element.getAttribute('aria-label')).toBe(LABEL)
    expect(fits.element.getAttribute('tabindex')).toBe('-1')
    expect(fits.element.hasAttribute('role')).toBe(false)
    expect(fits.element.hasAttribute('aria-label')).toBe(false)
    expect(inLink.element.hasAttribute('tabindex')).toBe(false)
    expect(inLink.element.hasAttribute('role')).toBe(false)
    expect(inLink.element.hasAttribute('aria-label')).toBe(false)
    // the cue state is written for all three
    expect(inLink.element.dataset.more).toBe('end')
  })

  it('[web-content-items/R6-S8] a wrapper that fits again goes back to -1 without role and name', () => {
    const { free, observer } = mountFormulas()
    free.state.scroll = 300
    observer.fire(free.element)
    expect(free.element.getAttribute('tabindex')).toBe('-1')
    expect(free.element.hasAttribute('role')).toBe(false)
    expect(free.element.hasAttribute('aria-label')).toBe(false)
    free.state.scroll = 600
    observer.fire(free.element)
    expect(free.element.getAttribute('tabindex')).toBe('0')
  })

  it('[web-content-items/R6-S8] a focused wrapper keeps its attributes until it loses focus', () => {
    const { free, observer } = mountFormulas()
    free.element.focus()
    expect(document.activeElement).toBe(free.element)
    free.state.scroll = 300
    observer.fire(free.element)
    expect(free.element.getAttribute('tabindex')).toBe('0')
    expect(free.element.getAttribute('role')).toBe('group')
    expect(free.element.getAttribute('aria-label')).toBe(LABEL)
    free.element.blur()
    expect(free.element.getAttribute('tabindex')).toBe('-1')
    expect(free.element.hasAttribute('role')).toBe(false)
    expect(free.element.hasAttribute('aria-label')).toBe(false)
  })

  it('[web-content-items/R6-S8] stopping removes the blur listener', () => {
    const { free, stop } = mountFormulas()
    free.element.focus()
    free.state.scroll = 300
    stop()
    free.element.blur()
    expect(free.element.getAttribute('tabindex')).toBe('0')
  })
})
