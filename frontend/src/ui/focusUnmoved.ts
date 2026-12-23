// Whether a pressed "Try again" may hand its focus on: the person has not moved it elsewhere
// (it is nowhere, on <body>, on <main> or still on the button).
export function focusUnmoved(button: HTMLButtonElement | null) {
  const active = document.activeElement
  return (
    !active ||
    active === document.body ||
    active.tagName === 'MAIN' ||
    active === button
  )
}
