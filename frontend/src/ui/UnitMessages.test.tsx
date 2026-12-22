import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { UnitMessages } from './UnitMessages'
import styles from './UnitMessages.module.css'

afterEach(cleanup)

const messages = [
  { id: 'a', text: 'Choose a word.' },
  { id: 'b', text: 'Too long.' },
]

test('No message renders nothing', () => {
  const { container } = render(<UnitMessages messages={[]} />)
  expect(container.innerHTML).toBe('')
})

test.each([
  [false, 'block'],
  [true, 'inset'],
])('The messages stand in one box (inset %s)', (inset, name) => {
  const { container } = render(
    <UnitMessages messages={messages} inset={inset} />,
  )

  expect(container.children).toHaveLength(1)
  expect(container.firstElementChild?.className).toBe(styles[name])
  expect(screen.getByText('Choose a word.').id).toBe('a')
  expect(screen.getByText('Too long.').id).toBe('b')
})
