// The limits of a sort payload as the backend states them (item-sort R2). They serve the text
// of a message, the counters, the check and the mapper of the Editor. A length is counted in
// UTF-16 code units (`String.length`), as the backend counts it.
export const MIN_COLUMNS = 2
export const MAX_COLUMNS = 10
export const MAX_WORDS_PER_COLUMN = 25
export const MAX_TOTAL_WORDS = 50
export const MAX_TITLE_LENGTH = 100
export const MAX_WORD_LENGTH = 100
