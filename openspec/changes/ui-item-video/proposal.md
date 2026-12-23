# Video item: editor and student view (YouTube)

## Clarifications

Unattended run (orchestrator mode). Issue #475; no PR yet.

### The engineer's written decisions (issue #475, "Scope" and "Decisions")

The issue's text wins over any D-item below.

- The teacher adds a "Video" item and edits the YouTube address (required, up to 2000 characters) and an optional title (up to 200). The editor recognises `watch?v=`, `shorts/`, `live/`, `embed/` and `youtu.be/`, shows "Recognised: video <id>, starts at <m:ss>" (`start` or `t`) before Save, and refuses another site's address at the field with a message that points to the Link item.
- The student view and the preview: a 16:9 frame with a muted placeholder until loaded; an iframe of `https://www.youtube-nocookie.com/embed/<videoId>` (`?start=<startSeconds>` when present) with a descriptive `title`, `loading="lazy"`, `sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"`, `allow="encrypted-media; picture-in-picture; fullscreen"`, `allowfullscreen` and `referrerpolicy="strict-origin-when-cross-origin"`; the optional title above; below it a link "Watch on YouTube" (new tab), always visible since a blocked player cannot be detected; full width at 360 px.
- "How students see it" shows that view; the outline row shows the title or "YouTube video".
- UI strings in `en` and `ru`; one registry entry (`Editor`, `project`, `View`); name, short name, description and icon from #545; local state only in the preview; every control works by keyboard; no horizontal scroll at 360 CSS px.
- No answer: one issue covers editor and student view.
- `project(payload)` follows item-video R1-S8 and R1-S9 exactly.
- Tests never load YouTube: Playwright routes `https://www.youtube-nocookie.com/**` to a local stub page and asserts the iframe `src` and attributes; the PR's Proofs record the real player playing in Chrome and Safari behind the CSP.
- `initialPayload(lang)` returns `null` and `draftPayload(lang)` is `{url: ""}`; #578 builds the draft and this issue adds no list or create code.

### The engineer's answers (relayed by the main agent)

1. No design token, radius or shadow is changed or added; an item that would need one is left out and logged here and in "Decisions to check"; the issue is not parked.
2. No new dependency; a part that would need one is left out and logged the same way; not parked.

Every other stop-list item still returns a question. Agents may run `docker compose up --build --wait` on this clone's own stack (web 28081, backend 28080).

### Decisions D1-D18, each decided by the main agent on the engineer's delegation (unattended run)

- **D1** The payload title is labelled "Video title (optional)" («Название видео (необязательно)»), so it differs from the item's own "Title (optional)".
- **D2** The "Recognised" line takes the address field's hint slot (replaces the static hint while the text is recognised); the error stands below it. Format m:ss, h:mm:ss from 3600 s; no start clause without a start.
- **D3** The line is announced through a hidden LiveStatus 1 s after the last edit, only when the id or start changed, never on mount.
- **D4** The check runs on Save only (web-content-items R7-S15) for url `REQUIRED`, `TOO_LONG`, `INVALID_FORMAT` and title `TOO_LONG`, no request sent. Deviation from the other editors: the address message and mark go away as soon as the address is edited, so it never stands next to "Recognised"; dropping it brings no footer banner. The title message stays until the next Save.
- **D5** The `INVALID_FORMAT` message names the Link item (issue) also while #474 is unmerged. ENGINEER MUST LOOK: merge order with #474.
- **D6** iframe title: the video title (content language), else "YouTube video" (UI language).
- **D7** Link: plain `<a>`, `target="_blank"`, `rel="noopener noreferrer"`, visible "Watch on YouTube", visually hidden "(opens in a new tab)" with the existing `content.opensInNewTab` key; `href` `https://www.youtube.com/watch?v=<id>` plus `&t=<n>s` with a start. No icon.
- **D8** Placeholder: sunken fill, divider edge, `tVideo` icon, `aria-hidden`, no spinner or text; under the iframe and removed on its first `load`; iframe keyed by `src`, so a new id or start brings it back and typing in the title does not reload. The iframe is never hidden while waiting (lazy). `load` fires on failure too, so no failure state is claimed.
- **D9** No valid video in the content (empty, unrecognised, or a `videoId` that is not 11 of `[A-Za-z0-9_-]`): only a muted line, no frame, link or title. `project` never throws.
- **D10** The video title in the view is a paragraph, not a heading.
- **D11** Whitespace around the typed address is trimmed for the check, the recognition and the payload; the field keeps the typed text (the backend refuses it).
- **D12** A blank video title is omitted from the payload, not an error; a backend `payload.title` `REQUIRED` still has its message.
- **D13** 16:9 at 360 px gives a frame of about 336x189 (preview 312x176), under YouTube's stated 200x200 minimum: accepted, 16:9 and full width are the engineer's. ENGINEER MUST LOOK; live check.
- **D14** `TextInput.inputMode` gains `'url'` (type stays `text`); autocomplete, capitalise and correct off, `spellCheck` false, only through props that change no other field.
- **D15** Both `allowfullscreen` and `allow="...fullscreen"` as the issue says; Chrome logs one warning, accepted.
- **D16** Parser: a port of the backend's string scan, no `new URL()`.
- **D17** web-content-items R2, R7, R12 and R13 list the registered types and get MODIFIED deltas (precedent of each earlier type). No open PR modifies them on 2026-12-23. #474, #473, #476 and #477 of the other orchestrators will modify the same blocks: whoever merges later rewrites them. ENGINEER MUST LOOK: merge order.
- **D18** No new token, radius, shadow or dependency; nothing had to be left out for it.

### Readings where the issue and the log are silent (not decisions; each is one line to change)

1. "Changed" in D3 means differing from the id and start last written to the status, or from those at mount; an address that stops being recognised writes nothing.
2. In D4 "edited" means an edit made after the message appeared; a 400 that arrives after the teacher edited the address during the request is still shown, and the next edit removes it.

### Differs from the issue

The issue's Contract says the CSP blocks the iframe until #546. `infra/Caddyfile` on main already has `frame-src https://www.youtube-nocookie.com` (#546), so nothing is blocked and this change touches no CSP.

## Research

Two angles, agreed by the main agent for the engineer:

- UI design and integration with the current item types (`frontend-researcher-1`): `video` fits the registry with no new token or dependency; a draft entry, an editor in the numeric and free-text shape, a View of title, 16:9 frame and link; the copy table, visual plan, shot list, live checks and rules are in design.md "UI design".
- Technical (`researcher`): the backend URL and start-time parser to mirror, the tests that registering `video` breaks, and the iframe facts (design.md).

## Why

The backend type `video` (#228) is done and the catalogue (#545) names it, but no teacher can add one and no student can watch one.

## What Changes

- The registry entry `video`, appended last (the twelfth): draft with `{url: ""}`, `outlineText`, `project`, `Editor`, `View`; the picker shows it after Theory in "Material".
- The Editor: the address and the video title, the "Recognised" line with its announcement, the check before Save and the mapping of a 400.
- The `View`: video title, 16:9 youtube-nocookie iframe over a placeholder, "Watch on YouTube"; used by the preview box, the lesson preview and the student page.
- `TextInput.inputMode` gains `'url'`. New strings in `en` and `ru`.

## Capabilities

### New Capabilities

- `web-item-video`: R1 the type, its draft and the editor; R2 the errors; R3 the student view and `project`; R4 the preview, the lesson preview, the student page and the outline row.

### Modified Capabilities

- `web-content-items`: MODIFIED R2 (the picker's twelve entries), R7 (R7-S1), R12 (R12-S6, R12-S9) and R13 (R13-S4). No scenario ID changes. `web-item-*` capabilities of the other types stay true under an append and are not modified.

## Impact

Frontend only: new `frontend/src/items/video/`, `items/registry.ts`, `ui/TextInput.tsx` (one union member), the `en` and `ru` bundles, existing tests that list the registered types (design.md "Existing tests this change edits"), Vitest and Playwright tests, `scripts/check-scenario-coverage.sh`. No backend, API, migration, dependency, token or CSP change.

## Out of scope

- The Link item type (#474), which the `INVALID_FORMAT` message names (D5).
- Any list or create code (#578), any answer or result (the type has none).
- Detecting a blocked or failed player; other video hosts; playlists.
- Edits to `.agents/design/` and `tokens.css`.
