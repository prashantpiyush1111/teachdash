import { createElement, Fragment, type ReactNode } from 'react'

const MARKS = ['correct', 'wrong']

export function isMarkList(
  value: unknown,
  count: number,
): value is ('correct' | 'wrong')[] {
  return (
    Array.isArray(value) &&
    value.length === count &&
    value.every((mark) => typeof mark === 'string' && MARKS.includes(mark))
  )
}

export function isAcceptedList(
  value: unknown,
  count: number,
): value is string[][] {
  return (
    Array.isArray(value) &&
    value.length === count &&
    value.every(
      (list) =>
        Array.isArray(list) && list.every((word) => typeof word === 'string'),
    )
  )
}

// A character no text holds: pass it as the interpolated value, then `withSlot` puts a node
// in its place.
export const SLOT = '\u0000'

export function withSlot(line: string, node: ReactNode): ReactNode[] {
  return line
    .split(SLOT)
    .flatMap((part, index) =>
      index === 0
        ? [part]
        : [createElement(Fragment, { key: 'slot' }, node), part],
    )
}
