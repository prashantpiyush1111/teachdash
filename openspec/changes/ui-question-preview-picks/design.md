# Design: ui-question-preview-picks

## Context

See proposal.md. Relevant code:

- `items/test/entry.tsx`: `project` builds new content objects; `TestView` keeps local picks and keys fieldsets, options and radio names by index.
- `items/test/Editor.tsx`: holds rows with local ids at both levels, reused by position on a resync; `plainOf` emits new objects on every change.
- `ui/EditorPane.tsx`: `ItemPreview` (not the Editor) renders the preview: the payload, a 300 ms debounce, `entry.project`, `View` with no answer props. It is keyed by item id and resets.

## Goals / Non-Goals

**Goals:** picks of the editor preview follow identity, with no change of the payload, the content's shape, the registry contract or `EditorPane`.

**Non-Goals:** see proposal.md, "Out of scope".

## Decisions

### 1. Mechanism: a side map from payload objects to row ids (O4)

| File (under `items/`) | Change |
|---|---|
| `test/identity.ts` (new) | a module-level `WeakMap<object, number>`; `link(payload, rows)` sets, by position, `payload.questions[i]` to `rows[i].id` and each option object to its row option's id (objects only, total over unknown data); a way for `project` to copy an id from a raw object to the content object it builds, and for the View to read it |
| `test/Editor.tsx` | calls `link(payload, rows)` in render, after the resync block |
| `test/entry.tsx` | `project` and `usableOptions` copy the ids; `TestView` keys by them (decision 4); the comment "by option index" is updated |
| `numeric/Editor.tsx` | the dialog body gets `{ number: format.format(index + 1) }` |
| `i18n/en.json`, `ru.json` | `items.numeric.removeDialog.body` |

The content keeps its shape: the ids are not keys of it, so R3-S4 stays as it is. The payload sent is unchanged.

### 2. Who links, when, and why in render

The Editor links, in render, every time it renders with a payload. Not only in `change()` and not in an effect:

- `ItemPreview` computes `project` during its own render. When it mounts over objects not seen before (first Save, Discard, "Load saved version"), an effect of the Editor runs too late: the first content has no ids.
- A Save answer and a list reload replace the payload objects without any emit. A link written only on emit would drop every pick 300 ms after "Save".

Safety in render, StrictMode included: the write is an idempotent cache write on a `WeakMap`, no state is changed and no ref is read. Double rendering writes the same ids again. A pass that the resync discards (`setRows` during render) may write ids of the old rows; the following pass writes over them before any child renders, so the last write wins. ESLint (react-hooks 7.1.1) accepts it (tried on a prototype through `eslint --stdin`).

### 3. Render order (O5)

The Editor must render before the preview: in `ui/EditorPane.tsx` `ItemForm` stands before `ItemPreview` in the JSX. This is React's sibling order, not a stated contract. Component tests over the real `EditorPane` pin it: move, Discard, pick, type (R4-S8); pick, Save 200, picks stay; first Save, pick, type. If the preview is moved before the form, or the Editor is memoised away, the first of these fails.

### 4. Keys in the View

- A question or option key is `k<id>` when the map has the object, else its index as a string. The prefix keeps the two kinds apart.
- Local state is `Record<questionKey, optionKey[]>`, pick order kept (a radio shows the last one). The pruning during render drops keys that are not in the content, so a dropped pick does not return (O1).
- React keys: the fieldset by question key, the option `li` by option key. Radio `name` is `${base}-${questionKey}`: it does not change on a move, so native radio groups never merge and the checked state stays (inferred from the HTML radio group rules; live check). The `name` is the only place an id reaches the DOM.
- `hintId`, `messageId`, `errors[q]` and `firstRadios` stay index-based (controlled mode or ARIA only). The controlled mode and `TestAnswerResult` are unchanged; content with no ids (the student page, the lesson preview page, a `View` alone) has the keys and names of today.

### 5. Paths where the payload objects change

| Path | Today | With the map |
|---|---|---|
| First mount (Editor, then preview) | no picks yet | linked before `project` |
| Save 200 (server objects) | picks kept | relinked, kept |
| First Save | the preview mounts new | linked before it mounts |
| List reload, draft clean | kept | relinked by position, kept |
| List reload, draft unsaved; 409 rebase | same objects | same |
| Discard, "Load saved version" (preview remounts) | cleared (R4-S2) | cleared; ids agree with the rows |
| StrictMode double render | n/a | idempotent writes |
| `null` or non-object question or option | not projected | not keyed |
| Window crosses 64rem (pane and phone view) | both remount, picks lost | same |
| Lesson preview page | by index | no ids (it loads its own payload objects, which no Editor links), unchanged |

If the server returns a normalised payload, the Editor resyncs its rows by position, which is linked in the same render.

- Only questions move; the Editor has no option move.
- Repeated text: `project` keeps the first occurrence. An earlier option retyped to equal a later one keeps its own pick, and the later one's pick is dropped, not passed on.
- A kind switch (single, several, single) keeps the list; single shows the last pick, as today.
- Two edits within one preview delay need no special case: ids do not depend on timing (O9).

### 6. Alternatives rejected

- A registry contract (the Editor reports keys, `EditorPane` debounces them with the payload and passes them to the View): explicit, but a generic contract for one type, keys paired with a debounced payload, an overlap with #902, and it leaves "inside `items/test/`" (M1, O2).
- Matching old and new content inside `TestView`: immune to object identity, but a heuristic; two equal questions cannot be told apart, and two edits within 300 ms can pair wrongly.
- Linking only on emit or in an effect: decision 2.
- The Editor passing `answer` and `onAnswer` (the issue comment): the Editor does not render the preview.

### 7. Existing test edits (O8)

The exact list; no other existing assertion changes, and none gets weaker.

| File (under `items/`) | Edit |
|---|---|
| `test/Preview.test.tsx` | the test `[web-item-test/R4-S1] After "Down: Question 1" the picks follow their question index`: its title and comment state that the picks follow their question; `expect(checked(sets()[0])).toContain('red')` becomes `toEqual(['red', 'blue'])`; `expect(checked(sets()[1])).toEqual(['run'])` is added; the step "Up: Question 2" with its assertions is added |
| `test/Preview.test.tsx` | the title of the test `[web-item-test/R4-S1] The preview follows the typed option and the pick stays on the same index` ends "on the same option"; no assertion changes |
| `numeric/Editor.test.tsx` | the `en` and `ru` `body` strings of the `[web-item-numeric/R1-S9]` table; its `getByText(body)` compares the raw text with `{ normalizer: (s) => s }`, so no other white space is hidden. It cannot prove the U+00A0: `vite.config.ts` turns it into a space in Vitest, so the expected Russian text has a space; `[web-client/R15-S5]` in `i18n/copyRules.test.ts` proves it over the raw file (O13) |

The other tests named after R4-S1 and R3-S8 stay as they are and still pass.

### 8. Scenario titles

`openspec validate --strict` matches a scenario of a MODIFIED requirement by its whole title, so the delta keeps the titles of `main`. Two of them are renamed in `openspec/specs/web-item-test/spec.md` after the sync, in the archive commit (ids and scenario text unchanged; the coverage script matches ids only), as `2026-12-23-ui-item-free-text-answer` did:

| Scenario | New title |
|---|---|
| R3-S8 | Picks are local, kept by index for a View shown alone, and the controlled props are ignored |
| R4-S1 | The preview follows the typed questions and keeps each pick on its question and option |

## Risks / Trade-offs

- [The preview is rendered before the form, or the Editor is memoised] → after a move, Discard and a new pick the pick jumps to another question; pinned by R4-S8 (decision 3).
- [A link written only in `change()`] → all picks lost after Save; pinned by R4-S8.
- [A module-level write in render] → a cache of weakly held objects, nothing to clean up, idempotent (decision 2).
- [Another tab reorders the questions and a list reload follows on a clean draft] → ids are by position, so picks stay on their positions, as today (O9).
- [Safari and native radios after a keyed move] → live check.
- [The Russian dialog body is a draft no Russian speaker has read] → said in the scenario and the PR.

## Migration Plan

Static frontend deploy; no data change, no Flyway migration, no new dependency. Rollback is a revert.

## UI design

### Screens touched

The teacher's lesson page `/teacher/courses/:courseId/lessons/:lessonId` with a multiple-choice item (the preview box) or a numeric item (the remove dialog) selected. The lesson preview page: no visible change.

### Layout (desktop and 360 px)

Unchanged at both widths. In the preview only which row is checked differs. The dialog body is one line longer and wraps; buttons stack when narrow, as today.

### States per screen

Preview box: empty, filled, error, loading, disabled and success are those of today; a pick that leaves the preview is dropped with no message. Dialog: unchanged apart from the body.

### Copy (i18n keys and text)

One key changes, `items.numeric.removeDialog.body`:

| | Text |
|---|---|
| en | Question {{number}} and its answer are removed from the editor. The item changes when you save. |
| ru | Вопрос {{number}} и его ответ удаляются из редактора. Задание изменится, когда вы сохраните. (U+00A0 after «и») |

### A11y (focus order, keyboard, aria-*)

Unchanged: tab order follows the shown order (R3-S7), the checked state stays on the same option after a move, nothing is announced, no new ARIA attribute. The dialog keeps its title, buttons, order and first focus on "Keep question".

### Components and tokens

Existing `ui/` components only; `ui/Dialog` through `RemoveRowDialog`. No new, changed or removed token, radius, shadow, component or i18n key. `entry.module.css` is untouched.

### Visual plan per screen and state

Preview box, editor, desktop and 360 px (all states)
- Hierarchy, layout, tokens, density: unchanged (`entry.module.css` untouched). Only which row is checked differs.
- New tokens: none. New components: none. Empty state line unchanged.
- a11y: tab order per R3-S7 follows the shown order; checked state stays on the same option after a move; no announcement.

Numeric "Remove question n?" dialog (en, ru; desktop and 360 px)
- Hierarchy unchanged: title primary, body secondary, "Keep question" first and focused, danger "Remove question".
- Only the body text changes (two sentences, one line longer); `ui/Dialog` via `RemoveRowDialog`; no new tokens or keys.

### Live-check items

- `/teacher/courses/:courseId/lessons/:lessonId?item=:id`, teacher, en, 1280 and 360 px: pick in the preview, then "Down: Question 1", remove an option above a pick, type into a blank question: picks stay. Not a shot: interaction (360 px and real native radios).
- Same route, Safari/WebKit: radios keep their checked state after a move. Not a shot: browser-specific.
- Same route: pick, Save, wait, picks stay; Discard clears them. Not a shot: timing.
- Same route on a `numeric` item, ru, 360 px: the longer dialog body wraps, buttons stacked, no horizontal scroll. Not a shot: phone and locale.
- `/teacher/courses/:courseId/lessons/:lessonId/preview`, teacher, en: picks work and radio groups never merge. Not a shot: no visual change.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins
- "UI copy is neutral, sentence case, second person, no apologies" (`design-code.md#Copy and languages`).
- "In Russian copy a one-letter word is followed by a non-breaking space (U+00A0)." (`design-code.md#Copy and languages`)
- "Register: formal «вы» in lower case, neutral tone, sentence case [...] Always write ё" (`design-code.md#Copy and languages`)
- "All copy goes through i18n" (`checklist.md#Content & Copy`).
- "A message says what happened and how to fix it." (`project-rules.md#Resolved conflicts`, C10)
- Check for "the same words for the same things throughout" (`critique-rubric.md#4. Consistency and standards`).
- "Head: the title (h2) and a close icon button [...]; foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first" (`design-code.md#Components/Dialog`)
- "Both always open a confirmation dialog [...] the danger button appears only for the destructive confirmation inside that dialog." (`design-code.md#Buttons, icons and tooltips/Button roles`)
- "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`" (`design-code.md#States`)
- "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element" (`design-code.md#Accessibility`)
- "Use native keyboard behavior first (project rules C7)." (`design-code.md#Accessibility`)
- "The student preview is \"How students see it\", a `--color-surface-sunken` box in `--text-reading`." (`design-code.md#Components/Builder`)
- "At 360 every page fits without horizontal scroll" (`design-code.md#Layout and screens`)
- "Similar actions work differently in different places" is a finding (`critique-rubric.md#Common violations`, 6).
- "data lost on refresh or navigation; similar interactions behaving differently" (`critique-rubric.md#4. Deliberate stress tester: "Riley"`)

### Shot list

Desktop 1280x800. Fewer than 3 full screens because no screen's layout changes.

1. Element crop, preview box after picking in two questions and pressing "Down: Question 1", en: shows the picks moved with their questions. No "before" (the look does not change).
2. Element crop, numeric remove dialog, en, before and after: the only visible text change.
