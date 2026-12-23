## Context

The motivation is in `proposal.md`. Research read CI logs and code; **nothing was run**. "Proven" below means seen in logs or code; "inferred" means a cause that the proof still has to confirm; "reproduced" names who ran it and where. "Expected to fail" means nobody has run the test. Paths are under `frontend/` unless they start with `.github/`.

## Goals / Non-Goals

**Goals:** two full CI runs of the final code head, with all 6 e2e shards, are green on Linux (D13), with every failure fixed at its cause.

**Non-Goals:** see "Out of scope" in `proposal.md`.

## Decisions

### 1. web-content-items R6-S2: paragraph height (`e2e/contentRender.spec.ts`)

- **Cause (proven):** the paragraph with inline code wraps to two lines on Linux (27.19 px against 54.38 to 55.02 px).
- **Possible second cause (inferred):** the fallback code font also makes a line with code a little taller (+0.28 to +0.64 px over two lines).
- **Fix:** shorten both texts of the pair so that each is one line. The one with code keeps one code span in the paragraph and one in a link, so the list of code hosts is unchanged. Assert that the plain paragraph is one line, keep the exact `toBe` comparison, and print both heights to the test output.
- **Only if Linux then still shows unequal heights (D10):** add `.content :not(pre) > code { line-height: 0; }` to `ui/Content.module.css`. The inline box then cannot grow the line with any font; the paragraph still sets the height, and fill and border follow the font, not `line-height`. Rejected: `line-height: var(--line-height-tight)`, thin margin in headings.
- **Proof:** the two Linux runs of D13; the two heights are recorded in Proofs.
- **If contradicted:** if heights differ with the rule too, the cause is not the inline box: stop and search again; the comparison stays exact.

### 2. web-media R4-S3: WebP output (`e2e/mediaPrepare.spec.ts`)

- **Cause (proven):** the test picks the expected type by project name (`phone-safari` means PNG), but Linux WebKit encodes WebP. The spec says WebP where the browser can encode it.
- **Fix:** the test probes the engine itself, without `prepareImage` (a small canvas, `toBlob('image/webp')`, read `blob.type`), and expects `prepareImage` to return that type. It also pins the probe result per platform: Chromium `image/webp`; WebKit on macOS (`process.platform === 'darwin'`) `image/png`; WebKit elsewhere `image/webp`. So the test cannot pass by agreeing with a wrong product, or with a wrong probe.
- **Proof:** green on macOS and on Linux, all 3 projects.
- **If contradicted:** if a pinned value is wrong on a platform, record what the engine returned and correct the pin only when the probe, run alone, shows it. The comparison of product and probe stays.

### 3. web-media R1-S1: file chooser after a key press (`e2e/mediaUpload.spec.ts`)

- **Proven:** the test times out waiting for the file chooser after a key press, in both Chromium projects, after the mouse press passed.
- **Cause (inferred):** each `waitForEvent('filechooser')` turns Playwright's chooser interception off and on with a message nobody awaits, so the key press can come first. Why it became constant is not known.
- **Fix:** one permanent `page.on('filechooser')` listener, added at the start of the test, collects the choosers. No assertion is lost: after each mouse, Enter and Space press the count grows by exactly one, that chooser is not multiple, and at the end the total equals the number of presses (6).
- **Proof:** green in both full Linux runs of D13 (final code head, both all green).
- **If contradicted:** if it still fails, the theory is wrong: research the user activation of the key press before any other change. No retry, no longer timeout.

### 4. web-content-items R2-S22: popover placement (`ui/ItemPicker.tsx`)

- **Cause (reproduced on macOS by the comment on #937, not by this change; not checked on Linux or WebKit; a product bug):** crossing `80rem`, React removes the lesson tree after the `resize` event was handled. "Add item" then moves left by 224 px without changing size. The placement effect listens to scroll, resize and `ResizeObserver` only, and none of them reports a pure shift, so the gap is 228 px instead of 4 (from 1100 back to 1280: -220).
- **Second defect, in the present test (same comment):** at 1100x1000 "Add item" is below the viewport, against the GIVEN of R2-S22, and a later scroll may close the picker (R2-S6). So the `ItemPicker` fix alone does not make the present test green.
- **Fix (D9):** `ItemPicker` calls `useMediaQuery(TREE_IN_PLACE_QUERY)` and adds the value to the dependencies of the placement layout effect, which then measures the new layout after the commit. The panel is not closed by this (the call is `update(false)`). Rejected: a second `update` in a `requestAnimationFrame` after resize, which relies on event-loop order.
- **Present test (D12):** resize to 1100x1440 instead of 1100x1000 and assert that "Add item" is in view after the resize; every present assertion stays. Its last gap poll first waits until "Add item" has moved (D16). It passes on the old code too (10 of 10, macOS), so it does not prove the fix.
- **Proof:** a new Playwright test with the same ID, beside the present one: `manyItems(2)` at 1280x1380, assert that nothing can scroll (`scrollY` 0 and `scrollHeight <= innerHeight`), open the picker, gap 4; resize to 1100x1380, wait until "Add item" has moved (D16), assert the same no-scroll state, poll the gap to be 4; resize back to 1280x1380, wait for the move back, assert the same no-scroll state, poll the gap to be 4 (D14). Seen failing on the old code with a gap of 228 (macOS).
- **If contradicted:** if the new test passes on the old code, the cause is wrong: stop and search again (D3). If the present R2-S22 test is still red on Linux after the fix and the edit of D12, there is another cause: search for it.

### 5. web-media R3-S8: focus after a fast failure (`ui/MediaUpload.tsx`)

- **Cause:** the order is possible from the code; that CI hit it is inferred. A product bug. The passive effect on `[view.tag, busy]` ends with an unconditional `focusRef.current = null`. If the request fails before the effect of the "uploading" render has run, `end()` sets `'choose'`, the late effect erases it, and focus stays on `<body>`.
- **Fix (D8):** set `focusRef.current = null` inside each of the two branches that use it, and remove the unconditional line. Every `end()` and `cancel()` renders a view that consumes `'choose'`, and `start()` sets the ref again.
- **Proof:** a new Playwright test with the same ID, beside the present one. Before the file is set, a `MutationObserver` on `document.body` (subtree, child list, character data) waits for a `<p>` whose text is exactly `photo.png`, disconnects, and calls `onerror` and `onloadend` of the fake XHR; the rest of the assertions are those of the present test. Not the progress bar: it appears while the picture is still being prepared. Expected to fail on the old code at the focus of "Choose file".
- **If contradicted:** if the new test passes on the old code, the cause is wrong: stop and search again (D3).

### 6. CI step "Install browser system deps" (`.github/workflows/ci.yml`)

- **Cause (proven):** `apt-get` downloads crawl from `azure.archive.ubuntu.com` (about 100 to 340 kB/s where healthy is 25 to 76 MB/s). Data keeps coming, so no timeout or mirror failover applies. Known upstream (actions/runner-images 14823).
- **Fix (D5):** these lines go into the step, before `npx ... install-deps`; the step runs under `bash -e`. The 8-minute limit stays.

```bash
mirrors=/etc/apt/apt-mirrors.txt
if [ -f "$mirrors" ]; then
  sudo sed -i '/azure\.archive\.ubuntu\.com/d' "$mirrors"
  cat "$mirrors"
else
  echo "$mirrors not found"
fi
```

A missing file takes the `else` branch; `sed` exits 0 when no line matches.
- **Proof:** in both runs of D13 all 6 shards log the list and show no azure download lines; the step time per shard is recorded.
- **If contradicted:** if azure lines remain, apt takes them from another file: find it in the log and fix there. If `archive.ubuntu.com` is slow too, record the times and report it; the limit is not raised.

### 7. `src/items/video/Editor.test.tsx:770`

- **Cause and status (proven):** already fixed by #927 (commits 9bdf6832, 817d5540): the failing run of `31bb8f97` does not contain it, and no failure was found since (D6).
- **Fix:** none. **Proof:** Vitest passes; the reason is recorded in Proofs.

## UI design

UI design: none, no visible change: placement and focus behaviour are restored to what the specs say, and the conditional inline code rule keeps fill, border, size and line height of the text.

### Visual plan

No visible change: placement and focus behaviour are restored to what the specs say, and the inline code rule keeps fill, border, size and line height of the text.

### Live-check items

None: no visible change; the widths and engines at issue are covered by the Playwright tests on Linux.

### Shot list

No visible change: no screenshots (D7 holds).

### Design rules in play

(valid for this change only; on a conflict `design-code.md` wins)

- design-code.md#Components/Builder: "It is a popover to the right of "Add item", top aligned with it and flipped up when there is no room"; "the anchor scrolling out of view closes it, and while the anchor is in view the panel follows it; crossing `64rem` closes it when idle."
- design-code.md#Components/Builder: "At `80rem` and wider the tree sits in place." / "Between `64rem` and `79.999rem` the lesson tree is a modal drawer".
- design-code.md#Accessibility: "nothing is restored when the person moved focus to another control during the request. When the pressed control disappears, focus moves to a named target, never to `<body>`".
- design-code.md#Tokens/Type: `--font-code` "inline code and code blocks in lesson content only; system fonts, nothing loaded"; `--text-code` 0.9em "of the text around them"; `--line-height-reading` 1.6 "reading text".
- project-rules.md#Base rules: "CSS has no raw colours and no raw px or rem lengths (a bare `0` is fine; `@media` conditions are not checked)".
- project-rules.md#Resolved conflicts (C3): "Tokens only. Reuse an existing token first".

## Risks / Trade-offs

- The new R3-S8 test relies on React yielding before passive effects. A React upgrade could change that and the test would pass without proving anything. -> It must be seen failing on the old code.
- The new R2-S22 test proves nothing on a page that can scroll. -> It asserts that nothing can.
- The ItemPicker fix does not cover other pure shifts of the button. -> One is known by reading, not reproduced: "Hide" or "Show lessons" in the lesson tree at 80rem and wider while a create holds the panel open. It is older than this change and goes to #952, with the tooltip pattern (D11).
- `ItemPicker` now knows the builder's breakpoint. -> Its only user is the lesson page.
- R1-S1 has an unexplained part. -> Two full runs of the final code head, both all green, are required (D13).

## Migration Plan

No Flyway migration, no new dependency. A normal frontend deploy; rollback is a revert.
