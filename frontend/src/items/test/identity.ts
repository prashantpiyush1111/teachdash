// The link between the payload objects of a test item and the ids of the Editor's rows
// (web-item-test R4): the preview keys its picks by them, so a pick follows its question and
// option. The ids are no keys of the objects, so they reach no payload, request or content.
const ids = new WeakMap<object, number>()

type Row = { id: number }

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

// Gives the question and option objects of `payload` the ids of the rows at their positions.
// The Editor calls it in render; writing the same ids again changes nothing.
export function link(
  payload: unknown,
  rows: readonly (Row & { options: readonly Row[] })[],
) {
  if (!isObject(payload) || !Array.isArray(payload.questions)) return
  const questions: unknown[] = payload.questions
  rows.forEach((row, at) => {
    const question = questions[at]
    if (!isObject(question)) return
    ids.set(question, row.id)
    const { options } = question
    if (!Array.isArray(options)) return
    row.options.forEach((option, index) => {
      const object: unknown = options[index]
      if (isObject(object)) ids.set(object, option.id)
    })
  })
}

// The content object built from a payload object, with that object's id when it has one.
export function carry<T extends object>(from: unknown, to: T): T {
  const id = ids.get(from as object)
  if (id !== undefined) ids.set(to, id)
  return to
}

// The key of a question or an option: by its id when it has one, else by its index. The prefix
// keeps the two kinds apart.
export function keyOf(value: unknown, index: number): string {
  const id = ids.get(value as object)
  return id === undefined ? String(index) : `k${id}`
}
