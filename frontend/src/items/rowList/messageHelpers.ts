// What the message mappers of the row editors share. Each keeps its own paths, codes and texts.

// The text of a code an editor has no text of its own for.
export const generic = (code: string) => ({
  key: `fieldErrors.${code}`,
  values: {} as Record<string, never>,
})

export function addOnce<M extends { key: string }>(list: M[], message: M) {
  if (!list.some((other) => other.key === message.key)) list.push(message)
}

// The one code a control shows: the first of `ownCodes` (the ones the editor has a text for, in
// their order), else the first given.
export function firstCode(
  codes: readonly string[],
  ownCodes: readonly string[],
): string | undefined {
  return ownCodes.find((code) => codes.includes(code)) ?? codes[0]
}
