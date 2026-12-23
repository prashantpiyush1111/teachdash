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
