import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'

export type RowFocus = ReturnType<typeof useRowFocus>

// The focus of an editor's rows: the controls by name, the one that takes the focus after the
// next render, and the fallback of the remove dialog. The editor calls it where its effects have
// to run, since effects run in the order of their calls.
export function useRowFocus({
  fallback,
  scrollAdded = false,
}: {
  // the control of the first row that takes the focus when the dialog's opener is gone
  fallback: 'textarea' | 'input'
  // bring a row that "Add" made into view
  scrollAdded?: boolean
}) {
  const controls = useRef(new Map<string, HTMLElement>())
  const next = useRef<string | null>(null)
  useEffect(() => {
    const target = next.current
    if (target === null) return
    next.current = null
    controls.current.get(target)?.focus()
  })
  // Add focuses its new row in the commit that renders it: a passive effect can run after a
  // later flush has moved the page on (the Remove and Move focus stays passive, a closing
  // dialog hands focus back first).
  const added = useRef<string | null>(null)
  useLayoutEffect(() => {
    const target = added.current
    if (target === null) return
    added.current = null
    const control = controls.current.get(target)
    control?.focus()
    // `focus()` scrolls nothing for a field that is partly in the window, so a new field may
    // stand half under the sticky footer: bring it clear (the pane's scroll padding and the
    // field's scroll margin), as the pane does on a phone.
    if (scrollAdded) control?.scrollIntoView?.({ block: 'nearest' })
  })
  // Where the focus goes when the dialog closes over an opener that is gone or disabled (a
  // resync shrank the list): the first row's field.
  const listRef = useRef<HTMLOListElement>(null)
  const fallbackFocus = useMemo(
    () => ({
      get current() {
        return listRef.current?.querySelector<HTMLElement>(fallback) ?? null
      },
    }),
    [fallback],
  )
  return {
    // a new callback each render
    register: (name: string) => (element: HTMLElement | null) => {
      if (element === null) controls.current.delete(name)
      else controls.current.set(name, element)
    },
    element: (name: string) => controls.current.get(name),
    // called by every change: `null` drops a focus asked for earlier
    focusAfter: (name: string | null) => {
      next.current = name
    },
    // called before the change that adds the row
    focusAdded: (name: string) => {
      added.current = name
    },
    listRef,
    fallbackFocus,
  }
}
