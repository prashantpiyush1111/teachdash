// A usable id from the backend, as the string the frontend keys on.
export function toId(value: unknown): string | undefined {
  return (typeof value === 'string' && value !== '') ||
    typeof value === 'number'
    ? String(value)
    : undefined
}
