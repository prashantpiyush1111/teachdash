# Embed item: editor and student view (Wordwall, LearningApps)

## Clarifications

Unattended run (orchestrator mode). Issue #547; PR #925.

### The engineer's written decisions (issue #547, "Scope", "Contract" and "Decisions")

The issue's text wins over any D-item below.

- The teacher adds an "Embed" item and pastes the address of a Wordwall game or a LearningApps app (up to 2000 characters) and a title (required, up to 200). The editor shows "Recognised: Wordwall" or "Recognised: LearningApps" before Save; any other address is refused at the field with a message naming the two supported sites (backend `INVALID_FORMAT` at `payload.url`); a 400 puts each message at `payload.url|title`.
- The student view (also the preview): a frame with a descriptive `title`, `loading="lazy"`, `sandbox="allow-scripts allow-same-origin allow-popups allow-forms"`, `allowfullscreen` and `referrerpolicy="strict-origin-when-cross-origin"`, built from `provider` and `embedId` (`https://wordwall.net/embed/<embedId>`, `https://learningapps.org/watch?app=<embedId>`), a visible link "Open in a new tab" beside it (to the frame's address, `rel="noopener noreferrer"`), a fixed aspect ratio, full width at 360 px; no answer or progress exists.
- A short note beside the address says that students see the game with its default theme and language, because the student projection carries neither.
- "How students see it" shows the same frame; the outline row shows the title and the provider.
- The contract is item-embed R1 and R2; the student projection is `{provider, embedId, title}`, never the url.
- UI strings in `en` and `ru`; one registry entry (`Editor`, `project`, `View`); name, short name, description and icon from #545; local state only in the preview; every control works by keyboard; no horizontal scroll at 360 CSS px.
- Tests never load the providers: Playwright routes `https://wordwall.net/**` and `https://learningapps.org/**` to a local stub page and asserts the frame `src` and attributes; the PR's Proofs record one real game of each provider loading behind the CSP of #546.
- `initialPayload(lang)` returns `null` and `draftPayload(lang)` is `{url: "", title: ""}`; #578 builds the draft and this issue adds no list or create code.

### The engineer's answers (relayed by the main agent)

1. No design token, radius or shadow is changed or added; an item that would need one is left out and logged; the issue is not parked.
2. No new dependency; a part that would need one is left out and logged the same way; not parked.

### Decisions D1-D19, each decided by the main agent on the engineer's delegation (unattended run)

- **D1** Frame ratio 4:3 (Wordwall's own code is 500x380; LearningApps has a fixed height and no ratio). About 336x252 on the page and 312x234 in the preview at 360 px, computed. Undo: one CSS value. Live check.
- **D2** The hint of the address field is one paragraph: "where to copy it from" or, once recognised, "Recognised: X.", always followed by the note about default theme and language. No change to `TextInput`. Undo: copy.
- **D3** Only "Recognised: X" is announced through a hidden LiveStatus, 1 s after the last edit, never on mount. The baseline is the provider: another game of the same provider announces nothing (the text is the same); an address that stops being recognised empties the status, cancels the timer and forgets the baseline, so the next recognised one is announced; Discard and Load saved version empty it and set the baseline to the reset payload's provider (video D3, D22, D24).
- **D4** One `INVALID_FORMAT` message naming both sites and saying to use the address from the embed code, not the page address or the whole code. No per-case variants, no extraction of `src` from a pasted iframe (the issue: any other address is refused), no "add a Link item" sentence (differs from video D5/D19). `http://` stays accepted. Undo: copy.
- **D5** The check runs on Save only: url `REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`; title `REQUIRED`, `TOO_LONG`; no request sent. The address message leaves on the next edit, the title message stays until the next Save (video D4, D21).
- **D6** Whitespace around the address is trimmed for the check, the recognition and the payload; the field keeps the typed text (video D11). The title is sent as typed.
- **D7** The activity title stands above the frame as a paragraph, not a heading, and is the frame's `title` attribute (content language); a blank title gives the provider name (video D6, D10; the issue is silent on showing it).
- **D8** "Beside" the frame: the link stands directly below it, start-aligned, as wide as its text, at every width, since the frame takes the full width.
- **D9** Link: visible "Open in a new tab" and a visually hidden ": <title>"; no second "(opens in a new tab)"; the link carries the UI language, the title span the content language. `href` = the frame's `src`, `target="_blank"`, `rel="noopener noreferrer"`. Differs from video D7. Height about 23 px, as video.
- **D10** Placeholder, keyed by `src`, iframe never hidden, no failure state claimed: as video D8, with `tEmbed`. No `allow` attribute (the issue lists none).
- **D11** No usable game (unrecognised address; student content with an unknown provider or an `embedId` outside the provider's pattern): only one muted line, no frame, link or title. `project` never throws.
- **D12** Outline row "Title (Wordwall)"; blank title: provider alone; unrecognised address: title alone; neither: "" (the row shows the type name). Provider names are constants, not translated. No registry contract change.
- **D13** The `View` and the parser import from `items/video` (CSS classes; only `scan` exported from `video/youtube.ts`); own Frame component and own ratio. No behaviour change of video, no new shared module. Precedent: `items/matching/shuffle.ts`. Undo: copy the lines.
- **D14** `embed` is appended last in `ITEM_TYPES`, after `link`: the fourteenth entry (index 13); the picker shows it in "Material" after "Link".
- **D15** Resolved. #902 (ui-item-link) is merged first and `link` is the thirteenth entry on `main`, so this change rewrites web-content-items R2, R7, R12, R13 from current `main` for one more type. web-item-video R1 needs no delta: `main` already words R1-S1 without "the last entry".
- **D16** Resolved: #902 corrected the stale viewport clauses of web-item-word-box R1/R4 and web-item-sort R1 on `main`; this change does not touch them.
- **D17** A draft keeps the shared line "Appears here after you save the item." until the first Save (web-content-items R15-S2; video D20).
- **D18** Existing tests that count or index the registered types are updated; no assertion is dropped, no THEN weakened; a fresh reviewer checks that diff at the code phase (video D25).
- **D19** No new token, radius, shadow or dependency; nothing had to be left out for it.

### Merge of main

- 2026-12-23: the engineer asked to merge `origin/main` into the branch. #902 is merged first, so this change rewrites the four requirements (web-content-items R2, R7, R12, R13) for one more type, decided by the main agent on the engineer's delegation as mechanical. The spec text changes after the spec approval only by this.

### ENGINEER MUST LOOK

- A bare Wordwall `/embed/<id>` (`themeId` and `templateId` are dropped by the contract) was not seen rendering: Cloudflare answered 403 to the checks. A redirect off `wordwall.net` would be blocked by the CSP. The Proofs need one real game of each provider in a real browser at the bare address.
- Constitution §10: neither provider has a recorded access check from Russia and from the EU (item-embed tasks 4.1 is unticked in its archive and no result was found on PR #258), and this change is the first to show their frames to students. The live check of design.md covers both providers from both places.

### Spec critic's round 1

7 findings (1 medium, 6 low), all accepted. F1: the live check from Russia and the EU and its ENGINEER MUST LOOK line. F2, F3: R2-S1 and R3-S7 gained cases that can fail (R3-S5 had the same weakness and is tightened). F4: a live check of the view with a blank title. F5: the tests of the `embed` entry moved to task 2.2. F6: D13 narrowed to the export of `scan`. F7: no spec change (D16).

Decided by the main agent on the engineer's delegation: with a blank title (D7) the link has no hidden ": <title>" suffix (D9), so its name is "Open in a new tab".

### Code phase

Routine, decided on the engineer's delegation: the picker viewport heights of seven existing Playwright scenarios are raised by 70 px for the new 66.8 px row (measured on macOS), with no assertion changed (sized for thirteen entries; measured again for fourteen after the merge of `main`, tasks group 5). The two real games and the access check from Russia and the EU were not run by anyone; the PR's Proofs and Live check leave them to a person.

### Readings where the issue and the log are silent (not decisions; each is one line to change)

1. In D5 "edited" means an edit made after the message appeared; a 400 that arrives after the teacher edited the address during the request is still shown, and the next edit removes it (as video).

### Differs from the issue

The issue's Contract says the CSP on main has no `frame-src` until #546. `infra/Caddyfile` on main already has `frame-src` with `https://wordwall.net` and `https://learningapps.org`, so nothing is blocked and this change touches no CSP.

## Research

Two angles, agreed by the main agent for the engineer:

- UI design and integration (`frontend-researcher`): `embed` fits the registry as a copy of the video type with no new token or dependency; a 4:3 frame, one hint paragraph, one refusal message, the outline row "Title (Wordwall)". The copy table, visual plan, shot list, live checks and rules are in design.md "UI design".
- Technical (`researcher`): the backend parser to mirror matches item-embed R1 and R2; the tests and spec lines one more type breaks; LearningApps renders under the exact sandbox in a headless check; Wordwall's rendering, redirects and framing headers are unverified (design.md "Risks").

## Why

The backend type `embed` (#227) is done and the catalogue (#545) names it, but no teacher can add one and no student can play one.

## What Changes

- The registry entry `embed`, appended last, after `link` (the fourteenth): draft with `{url: "", title: ""}`, `outlineText`, `project`, `Editor`, `View`; the picker shows it after Link in "Material".
- The Editor: the address and the activity title, the "Recognised" hint with its announcement, the check before Save and the mapping of a 400.
- The `View`: title, 4:3 provider iframe over a placeholder, "Open in a new tab"; used by the preview box, the lesson preview and the student page.
- `scan` is exported from `items/video/youtube.ts`. New strings in `en` and `ru`.

## Capabilities

### New Capabilities

- `web-item-embed`: R1 the type, its draft and the editor; R2 the errors; R3 the student view and `project`; R4 the preview, the lesson preview, the student page and the outline row.

### Modified Capabilities

- `web-content-items`: MODIFIED R2 (the picker's fourteen entries), R7 (R7-S1), R12 (R12-S6, R12-S9) and R13 (R13-S4). No scenario ID changes.

## Impact

Frontend only: new `frontend/src/items/embed/`, `items/registry.ts`, one export in `items/video/youtube.ts`, the `en` and `ru` bundles, existing tests that count or index the registered types (design.md "Existing tests this change edits"), Vitest and Playwright tests, `scripts/check-scenario-coverage.sh`. No backend, API, migration, dependency, token or CSP change.

## Out of scope

- Other providers; extracting the address from a pasted iframe; converting a share link (D4).
- Delivering the theme or the language of a game to students (the backend projection drops them).
- Any list or create code (#578), any answer, progress or result (the type has none).
- Detecting a blocked or failed game.
- The viewport clauses of web-item-word-box and web-item-sort (D16, already corrected on `main`).
- Edits to `.agents/design/` and `tokens.css`.
