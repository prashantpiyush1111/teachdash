// The link state as written for this user. `history.state` outlives a logout, so the titles,
// names and part of anyone else, or of a state with no user id, are dropped. Other keys (the
// frame's and the item entry's markers) stay.
export function ownLinkState(
  state: unknown,
  userId: string | undefined,
): Record<string, unknown> {
  if (typeof state !== 'object' || state === null) return {}
  const raw = state as Record<string, unknown>
  if (userId !== undefined && raw.userId === userId) return raw
  const rest = { ...raw }
  delete rest.title
  delete rest.courseTitle
  delete rest.studentName
  delete rest.lessonTitle
  delete rest.partId
  delete rest.userId
  return rest
}
