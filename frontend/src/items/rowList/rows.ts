// The ids of the rows of an editor (and of what a row holds): a counter, never sent and never in
// the DOM as data. Module-level, so a resync during the render can make new ones.
let lastId = 0
export const newId = () => (lastId += 1)

// The name of a control for the focus: its part and the id of its row or option.
export const focusKey = (part: string, id: number) => `${part}:${id}`

export type MovePart = 'up' | 'down'

// The button of a moved row that takes the focus: the one that was pressed, except that a row
// that reaches the first position gets it on its "Down" and one that reaches the last on its
// "Up", since the button just pressed is now disabled (web-content-items R3-S8 and R3-S9).
export const moveTarget = (
  at: number,
  length: number,
  part: MovePart,
): MovePart => (at === 0 ? 'down' : at === length - 1 ? 'up' : part)

// The row whose "Remove ...?" dialog is open, and the button that opened it.
export type Removing = { id: number; opener: HTMLElement | null } | null
