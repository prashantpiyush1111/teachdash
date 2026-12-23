import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { RowList } from './RowList'
import { focusKey, type Removing } from './rows'
import { useRowFocus } from './useRowFocus'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

type Row = { id: number }

const rowsOf = (count: number): Row[] =>
  Array.from({ length: count }, (_, at) => ({ id: at + 1 }))

// An editor of rows of one number input and one text area each, over the shell. "Shrink" stands
// for a resync that drops rows under an open dialog and leaves it open.
function Harness({
  start,
  min = 1,
  max = 3,
  scrollAdded,
  status,
  fallback = 'textarea',
}: {
  start: number
  min?: number
  max?: number
  scrollAdded?: boolean
  status?: string
  fallback?: 'textarea' | 'input'
}) {
  const [rows, setRows] = useState(() => rowsOf(start))
  const [removing, setRemoving] = useState<Removing>(null)
  const focus = useRowFocus({ fallback, scrollAdded })
  function change(next: Row[], focusName: string | null) {
    focus.focusAfter(focusName)
    setRows(next)
  }
  return (
    <>
      <RowList
        rows={rows}
        min={min}
        max={max}
        focus={focus}
        onMove={change}
        onAdd={() => {
          const row = { id: rows.length + 100 }
          focus.focusAdded(focusKey('text', row.id))
          change([...rows, row], null)
        }}
        onRemove={(id) => {
          setRemoving(null)
          const at = rows.findIndex((row) => row.id === id)
          const next = rows.filter((row) => row.id !== id)
          const target = next[at] ?? next[at - 1]
          change(next, target ? focusKey('text', target.id) : null)
        }}
        removing={removing}
        setRemoving={setRemoving}
        copy={{
          label: 'Rows',
          hint: 'Hint',
          add: 'Add row',
          remove: 'Remove',
          removeFor: (index) => `Remove at ${index}`,
          heading: (index) => `Row at ${index}`,
          dialog: (index) => ({
            title: `Remove at ${index}?`,
            body: `Body ${index}`,
            cancel: 'Keep',
            confirm: 'Confirm',
          }),
        }}
        counters={[{ text: `${rows.length} of ${max}` }]}
        messages={[]}
        status={status}
      >
        {(row) => (
          <>
            {/* a number input, so that the "textbox" queries find the text areas only */}
            <input type="number" aria-label={`Number ${row.id}`} />
            <textarea
              aria-label={`Text ${row.id}`}
              ref={focus.register(focusKey('text', row.id))}
            />
          </>
        )}
      </RowList>
      <button onClick={() => setRows(rowsOf(1))}>Shrink</button>
    </>
  )
}

const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name })
const addRow = () => button('Add row')
const remove = (index: number) => button(`Remove at ${index}`)
const up = (index: number) => button(`Up: Row at ${index}`)
const down = (index: number) => button(`Down: Row at ${index}`)
const text = (id: number) => screen.getByRole('textbox', { name: `Text ${id}` })

test('Add is disabled at the maximum and Remove at the minimum', () => {
  render(<Harness start={1} />)
  expect(remove(0).disabled).toBe(true)
  expect(addRow().disabled).toBe(false)
  fireEvent.click(addRow())
  expect(remove(0).disabled).toBe(false)
  fireEvent.click(addRow())
  expect(addRow().disabled).toBe(true)
})

test('A list over the maximum is not truncated', () => {
  render(<Harness start={4} />)
  expect(screen.getAllByRole('textbox')).toHaveLength(4)
  expect(screen.getByText('4 of 3')).toBeTruthy()
  expect(addRow().disabled).toBe(true)
})

test('A moved row keeps the focus on its button, except at the ends', () => {
  render(<Harness start={4} max={5} />)
  // row 2 goes to the middle: the same button
  up(2).focus()
  fireEvent.click(up(2))
  expect(document.activeElement).toBe(up(1))
  // to the first position: "Up" is disabled there
  fireEvent.click(up(1))
  expect(document.activeElement).toBe(down(0))
  fireEvent.click(down(0))
  expect(document.activeElement).toBe(down(1))
  fireEvent.click(down(1))
  expect(document.activeElement).toBe(down(2))
  // to the last position: "Down" is disabled there
  fireEvent.click(down(2))
  expect(document.activeElement).toBe(up(3))
})

test.each([true, false])(
  'Add focuses the new row, and scrolls it into view only if asked (%s)',
  (scrollAdded) => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    render(<Harness start={1} scrollAdded={scrollAdded} />)
    fireEvent.click(addRow())
    expect(document.activeElement).toBe(text(101))
    expect(scroll.mock.calls).toEqual(
      scrollAdded ? [[{ block: 'nearest' }]] : [],
    )
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  },
)

test('A cancelled removal gives the focus back to the opener', () => {
  render(<Harness start={2} />)
  remove(1).focus()
  fireEvent.click(remove(1))
  expect(screen.getByRole('dialog').textContent).toContain('Body 1')
  fireEvent.click(button('Keep'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(remove(1))
})

test('A confirmed removal focuses the row that took its place', () => {
  render(<Harness start={3} />)
  fireEvent.click(remove(1))
  fireEvent.click(button('Confirm'))
  expect(screen.getAllByRole('textbox')).toHaveLength(2)
  expect(document.activeElement).toBe(text(3))
})

test.each([
  ['textarea', 'textbox', 'Text 1'],
  ['input', 'spinbutton', 'Number 1'],
] as const)(
  'A dialog whose opener is gone gives the focus to the first field (%s)',
  (fallback, role, name) => {
    render(<Harness start={3} fallback={fallback} />)
    fireEvent.click(remove(2))
    fireEvent.click(button('Shrink'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole(role, { name }))
  },
)

test.each([undefined, ''])(
  'The status region is there only with a status (%j)',
  (status) => {
    render(<Harness start={1} status={status} />)
    expect(screen.queryAllByRole('status')).toHaveLength(
      status === undefined ? 0 : 1,
    )
  },
)
