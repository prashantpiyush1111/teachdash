// The limits of a `gap-fill-word-box` payload as the backend states them (item-gap-fill-word-box
// R2). They serve the text of a message, the counts and the chip mark of the Editor: the client
// compares no gap count or length against them to stop a Save, since a limit is checked by the
// backend alone (web-content-items R10-S8). A length is counted in UTF-16 code units
// (`String.length`), as the backend counts it.
export const MAX_GAPS = 25
export const MAX_TEXT_LENGTH = 500
export const MAX_ANSWER_LENGTH = 100
export const MAX_EXTRA_LENGTH = 100
export const MAX_EXTRA_WORDS = 10
