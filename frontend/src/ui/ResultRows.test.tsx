import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import '../i18n'
import en from '../i18n/en.json'
import { ResultRow, ResultRows } from './ResultRows'
import styles from './ResultRows.module.css'

afterEach(cleanup)

test('A line row holds the label and the sent value inline', () => {
  render(
    <ResultRows label="Units" layout="line">
      <ResultRow mark="correct" label="Gap 1" sent={<span>was</span>} />
    </ResultRows>,
  )

  const list = screen.getByRole('list', { name: 'Units' })
  expect(list.className).toBe(styles.line)
  expect(list.querySelector('p')).toBeNull()
  expect(screen.getByRole('listitem').textContent).toBe(
    `${en.studentLesson.result.correct}Gap 1 was`,
  )
})

test('A stacked row holds the label and the sent value in paragraphs', () => {
  render(
    <ResultRows label="Units" layout="stacked">
      <ResultRow mark="correct" label="apple" sent="Not paired" />
    </ResultRows>,
  )

  expect(screen.getByRole('list').className).toBe(styles.stacked)
  expect(screen.getByText('apple').tagName).toBe('P')
  expect(screen.getByText('Not paired').tagName).toBe('P')
})

test('A row with no sent value and no right answer is the label alone', () => {
  render(
    <ResultRows label="Units" layout="line">
      <ResultRow mark="correct" label="Gap 1" />
    </ResultRows>,
  )

  expect(screen.getByRole('listitem').textContent).toBe(
    `${en.studentLesson.result.correct}Gap 1`,
  )
  expect(
    screen.getByRole('listitem').querySelector(`.${styles.rightAnswer}`),
  ).toBeNull()
})

test('The right answer is in a div, and the mark is a box with a hidden word', () => {
  render(
    <ResultRows label="Units" layout="line">
      <ResultRow mark="wrong" label="Gap 1" rightAnswer={<p>Right: was</p>} />
    </ResultRows>,
  )

  const row = screen.getByRole('listitem')
  expect(screen.getByText('Right: was').parentElement?.tagName).toBe('DIV')
  expect(screen.getByText(en.studentLesson.result.wrong).className).toBe(
    styles.visuallyHidden,
  )
  const mark = row.firstElementChild!
  expect(mark.className).toBe(`${styles.mark} ${styles.wrongMark}`)
  expect(mark.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
})
