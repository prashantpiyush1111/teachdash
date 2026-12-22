# Design

## Context

See proposal.md, "Why". The dialog is `frontend/src/pages/UnassignStudentDialog.tsx`: a `Dialog` with the title `courseStudents.unassign.title`, one muted `Text` paragraph from `courseStudents.unassign.body` and the buttons "Keep student" and "Unassign student".

## Goals / Non-Goals

**Goals:**
- The dialog names what unassigning deletes, in `en` and `ru`.

**Non-Goals:**
- Any change to the dialog component, its structure or behaviour, or the backend deletion.

## Decisions

1. **Change one key in place** in `en.json` and `ru.json`. A second key or a list would need new markup for one dialog (proposal decision 5).
2. **No `aria-describedby`, no alert role.** The warning is static text, as in the other destructive dialogs (ui-removal-warnings decision), and `Dialog` has no such prop.
3. **Literal text in two existing tests** (proposal decision 4). No new test, dependency or Flyway migration.

## Risks / Trade-offs

- [The longer text makes the dialog taller; at 360 px or 200% zoom, first focus on "Keep student" may scroll the title and the start of the warning out of view] → `Dialog` scrolls inside, and `design-code.md#Components/Dialog` fixes the first focus: live-check items 1 to 3, no change.
- [Homework is deleted but not named] → Accepted (proposal decision 2).

## Migration Plan

None: a copy change, deployed with the frontend. Rollback is reverting the two strings.

## UI design

### Screens touched

- `/teacher/courses/:id`: the unassign-student dialog. Only its body text changes.

### Layout (desktop and 360 px)

No layout change. The dialog is `--dialog-width` (28rem) on desktop and `min(.., 100% - 2 * --space-group)` at 360, scrolls inside when taller, and its footer is stacked below 64rem.

### States per screen (empty, error, loading, disabled, success)

- Idle: the new body text, focus on "Keep student".
- Loading and disabled: "Unassigning…" («Открепление…») on the danger button, other controls disabled, body unchanged.
- Error: danger `StatusMessage` between the body and the footer, unchanged.
- 404 and success: the dialog closes, statuses unchanged.
- Empty: not applicable.

### Copy (i18n keys and text)

Changed key `courseStudents.unassign.body`:

- `en`: "The student no longer sees the course. Their lesson access and answers in this course, with their answer files, are deleted. If the course is assigned again, none of the deleted data comes back, and all lessons start closed."
- `ru`: «Ученик больше не будет видеть курс. Его доступ к урокам и ответы в этом курсе вместе с файлами ответов будут удалены. Если снова прикрепить ученика к курсу, ничего из удалённого не вернётся, и все уроки будут закрыты.»

Title, buttons and busy label unchanged.

### A11y (focus order, keyboard, aria-*)

No change to names, focus order (Close, "Keep student", "Unassign student"; first focus "Keep student"), Escape or focus return.

### Components and tokens (reused or new)

Reused: `Dialog`, `Text`, `DialogActions`, `Button`. Existing tokens only (`--color-text-muted`, `--text-base`, `--space-block`). No new token or component.

### Visual plan per screen and state

**Course page, unassign dialog, idle (only the body text changes)**
- Hierarchy: title "Unassign {name}?" primary; the muted body secondary; Close tertiary. Footer: "Keep student" (secondary, first focus), "Unassign student" (danger).
- Layout: unchanged. `--dialog-width` (28rem) on desktop, `min(.., 100% - 2 * --space-group)` at 360, scrolls inside when taller, footer stacked below 64rem.
- Density: en about 4-5 lines on desktop and 6-7 at 360; ru about the same (about 220 characters each; estimates).
- Tokens: existing only (`--color-text-muted`, `--text-base`, `--space-block`). No new token.

**Busy**: "Unassigning…" («Открепление…») on the danger button, other controls disabled, body unchanged. **Error**: danger `StatusMessage` between the body and the footer, unchanged. **404 and success**: the dialog closes, statuses unchanged. **Empty**: not applicable.

### Live-check items

1. `/teacher/courses/:id`, teacher, ru, 360x800, unassign dialog of a student with a long name: fits, no horizontal scroll, buttons stacked. Not a shot: phone and Russian.
2. Same, en, 360x800. Not a shot: phone width.
3. Same, ru, 1280x800 at 200% zoom (640x400): the whole warning is reachable by scrolling inside the dialog, focus on "Keep student". Not a shot: zoom and Russian.
4. Same, ru, 1280x800: the paragraph reads well. Not a shot: locale.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Components/Dialog`: "Native `<dialog>`: width `min(var(--dialog-width), 100% - 2 * var(--space-group))` [...] foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first [...]. First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields. Padding is `--space-block`."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Danger: `--color-danger-action` fill and on-accent text, only for the destructive confirmation inside a dialog."
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies (project rules C1, C10)."
- `design-code.md#Copy and languages`: "Register: formal «вы» in lower case, neutral tone, sentence case [...]; text wraps and is never truncated." / "Always write ё." / "Avoid demonstratives and possessives next to a name."
- `design-code.md#Type`: "Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`."
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll" / "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping [...], not by truncating."
- `design-code.md#Accessibility`: "A pending request keeps the dialog open." / "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element; then the delete rule applies."
- `frontend-design-copy.md#Writing in the interface`: "Use active voice by default." (The body uses "are deleted" / «будут удалены» as #121 and #868 do: a deliberate departure for consistency.)
- `refactoring-ui.md#1. Visual hierarchy`: "don't use hierarchy tricks to hide important information such as terms, deletions or cancellation options." The warning stays in the body paragraph at `--text-base`, not in small text.
- `visual-passes.md#Distill`: "Shorter copy: cut filler, not meaning."
- `project-rules.md` C0, C3: precedence spec, design code, project rules; tokens only.

### Shot list

Desktop 1280x800, en. Folder `frontend/screenshots/ui-unassign-warning/`. No full screens (departs from the 3-5 rule: the page does not change, only one paragraph in one dialog).

1. Crop, before: the unassign dialog, idle. Reason: the dialog grows.
2. Crop, after: the same dialog, idle. Reason: the changed component.
3. Crop, after: the same dialog, busy. Reason: the state renders under the longer body.
4. Crop, after: the same dialog, error. Reason: the banner sits between the longer body and the footer.
