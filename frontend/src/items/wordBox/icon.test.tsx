import { render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { CATALOGUE } from '../catalogue'
import { icons, TWordBoxIcon } from '../../ui/icons'
import { wordBoxEntry } from './entry'

// web-item-word-box R1-S7: the entry uses the existing `tWordBox` icon, unchanged. The shapes
// are compared with the `t-word-box` row of `ui/icons.test.tsx`, which holds the shapes of
// `main`; neither file is edited by this change (proposal D14, D21).
test('[web-item-word-box/R1-S7] The entry uses the existing tWordBox icon, unchanged', () => {
  // given the entry, the catalogue row of its code, the shared icon set and the copy table
  const row = CATALOGUE.find((each) => each.code === 'gap-fill-word-box')!
  const table = readFileSync(
    `${import.meta.dirname}/../../ui/icons.test.tsx`,
    'utf8',
  )

  // when the entry's icon and the `t-word-box` row of the copy are read
  const copied =
    /name: 't-word-box',\s*component: 'TWordBoxIcon',\s*shapes: \[\s*p\(\s*'([^']+)',?\s*\),?\s*\]/.exec(
      table,
    )
  const Icon = icons[wordBoxEntry.icon]
  const { container } = render(<Icon />)
  const root = container.querySelector('svg')!

  // then the entry's icon is tWordBox of the catalogue row, the component of the shared set
  expect(wordBoxEntry.icon).toBe('tWordBox')
  expect(row.icon).toBe('tWordBox')
  expect(Icon).toBe(TWordBoxIcon)

  // and it has the shared attributes and is decorative
  expect(root.getAttribute('viewBox')).toBe('0 0 20 20')
  expect(root.getAttribute('fill')).toBe('none')
  expect(root.getAttribute('stroke')).toBe('currentColor')
  expect(root.getAttribute('stroke-width')).toBe('1.75')
  expect(root.getAttribute('stroke-linecap')).toBe('round')
  expect(root.getAttribute('stroke-linejoin')).toBe('round')
  expect(root.getAttribute('aria-hidden')).toBe('true')
  expect(root.getAttribute('focusable')).toBe('false')
  expect(root.querySelector('title')).toBeNull()
  expect(root.hasAttribute('aria-label')).toBe(false)
  expect(root.hasAttribute('aria-labelledby')).toBe(false)

  // and its shape is the one row of the copy (one path, the main one), not redrawn here
  expect(copied, 'the t-word-box row of icons.test.tsx is found').not.toBeNull()
  const shapes = Array.from(root.children)
  expect(shapes).toHaveLength(1)
  expect(shapes[0].tagName.toLowerCase()).toBe('path')
  expect(shapes[0].getAttribute('d')).toBe(copied![1])
  expect(copied![1]).toBe(
    'M3.5 5.5h4M12.5 5.5h4M9 7.25h2M3.5 10.5v5.5h13v-5.5M6.5 13.5h2.5M11 13.5h2.5',
  )
})
