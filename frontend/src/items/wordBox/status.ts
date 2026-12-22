// The text a View's polite status takes next. A text equal to the current one would change
// nothing in the region and stay silent: the repeat takes one trailing no-break space, which the
// region reads as a change, so a screen reader says the text again (web-item-word-box R3-S9).
// The text with the space is not the text: the next equal text drops it again. A copy of the
// writer of the sort and reorder Views, so no type folder imports another (D13).
export function nextStatus(before: string, message: string): string {
  return before === message ? `${message}\u00a0` : message
}
