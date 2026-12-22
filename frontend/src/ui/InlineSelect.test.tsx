import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { InlineSelect } from './InlineSelect'

afterEach(() => {
  cleanup()
})

function renderSelect(onChange = vi.fn(), value = '') {
  render(
    <p>
      <InlineSelect
        label="Gap 1"
        value={value}
        onChange={onChange}
        options={['is', 'was', 'are']}
        placeholder="Choose"
        lang="en"
        placeholderLang="ru"
      />
    </p>,
  )
  return screen.getByRole('combobox', { name: 'Gap 1' }) as HTMLSelectElement
}

test('A native select named by its label, the empty option first and selected, the options in the given order with their index as value', () => {
  const select = renderSelect()
  expect(select.tagName).toBe('SELECT')
  const options = Array.from(select.options)
  expect(options.map((option) => option.textContent)).toEqual([
    'Choose',
    'is',
    'was',
    'are',
  ])
  expect(options.map((option) => option.value)).toEqual(['', '0', '1', '2'])
  expect(select.value).toBe('')
})

test('The empty option is selectable again after a pick, and a pick reports the index', () => {
  const onChange = vi.fn()
  const select = renderSelect(onChange, '1')
  expect(select.value).toBe('1')
  fireEvent.change(select, { target: { value: '2' } })
  expect(onChange).toHaveBeenLastCalledWith('2')
  fireEvent.change(select, { target: { value: '' } })
  expect(onChange).toHaveBeenLastCalledWith('')
})

test('The select is in the content language and the empty option in the UI language', () => {
  const select = renderSelect()
  expect(select.getAttribute('lang')).toBe('en')
  expect(select.options[0].getAttribute('lang')).toBe('ru')
  expect(select.options[1].hasAttribute('lang')).toBe(false)
})

test('The wrapper is a span, so the select stands valid inside a paragraph', () => {
  const select = renderSelect()
  expect(select.parentElement?.tagName).toBe('SPAN')
  expect(select.closest('p')).not.toBeNull()
})

function renderWith(props: {
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
}) {
  render(
    <p>
      <InlineSelect
        label="Gap 1"
        value=""
        onChange={() => {}}
        options={['is']}
        placeholder="Choose"
        {...props}
      />
    </p>,
  )
  return screen.getByRole('combobox', { name: 'Gap 1' }) as HTMLSelectElement
}

test('[web-item-dropdown/R5-S5] disabled makes the select natively disabled, and an enabled one is not', () => {
  expect(renderWith({ disabled: true }).disabled).toBe(true)
  cleanup()
  expect(renderWith({}).disabled).toBe(false)
})

test('[web-item-dropdown/R5-S3] invalid sets aria-invalid and describedBy names the message, neither is set otherwise', () => {
  const marked = renderWith({ invalid: true, describedBy: 'msg-1' })
  expect(marked.getAttribute('aria-invalid')).toBe('true')
  expect(marked.getAttribute('aria-describedby')).toBe('msg-1')
  cleanup()
  const plain = renderWith({})
  expect(plain.hasAttribute('aria-invalid')).toBe(false)
  expect(plain.hasAttribute('aria-describedby')).toBe(false)
})

test('[web-item-dropdown/R5-S2] Enter in a select does not submit the form it stands in', () => {
  const submit = vi.fn((event: { preventDefault: () => void }) =>
    event.preventDefault(),
  )
  render(
    <form onSubmit={submit}>
      <InlineSelect
        label="Gap 1"
        value=""
        onChange={() => undefined}
        options={['a', 'b']}
        placeholder="Choose"
      />
    </form>,
  )
  const field = screen.getByRole('combobox', { name: 'Gap 1' })
  // the keypress's default is what Chromium turns into a submit; the keydown is left alone
  expect(fireEvent.keyDown(field, { key: 'Enter' })).toBe(true)
  expect(fireEvent.keyPress(field, { key: 'Enter', charCode: 13 })).toBe(false)
  expect(fireEvent.keyPress(field, { key: 'a', charCode: 97 })).toBe(true)
  expect(submit).not.toHaveBeenCalled()
})
