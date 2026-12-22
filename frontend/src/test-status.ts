import { screen } from '@testing-library/react'

type Scope = Pick<typeof screen, 'queryAllByRole'>

// Status regions are always rendered, so "no message" is "no status with text".
export function statusTexts(scope: Scope = screen) {
  return scope
    .queryAllByRole('status')
    .map((status) => status.textContent)
    .filter(Boolean)
}

export function emptyStatuses(scope: Scope = screen) {
  return scope
    .queryAllByRole('status')
    .filter((status) => !status.hasChildNodes())
}
