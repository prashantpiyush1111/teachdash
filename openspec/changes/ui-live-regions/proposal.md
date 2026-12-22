# Proposal

## Why

Screen readers often stay silent after an action (issue #565). `StatusMessage` mounts its `role="status"` element together with its text, a second "Copy" changes nothing in the page, and the password hints are only field descriptions, so nobody hears them while typing.

## Clarifications

All answers below are decided by the main agent on the engineer's delegation (unattended run); each is easy to undo.

- D-A. How does a status region come to exist before its message? `StatusMessage` renders a neutral or success message as an always-rendered `<div role="status">` with a visible `<p>` only while there is text; an error stays a `<p role="alert">` mounted with its text, and nothing when empty. The callers the design marks "convert" always render it. Reason: one mechanism (no third kind of live region); an inserted alert is announced, and a caller that shows only errors must not gain an empty status. Decided by the main agent on the engineer's delegation.
- D-B. What does an empty region look like? `[role='status']:empty { position: absolute }` in `base.css`, plus a rule for `.content`. Reason: an absolute element takes no flex gap and its margin moves nothing, and it stays in the accessibility tree. This also settles the issue comment on `Text live`. Decided by the main agent on the engineer's delegation.
- D-C. How is a repeated "Copy" announced? Clear the region, then set the text about 100 ms later. Only a press while a copy status is shown waits; the first press does not. A closed box, a new link or a newer press cancels the pending text. Focus in the copy-by-hand case is not delayed. Reason: MDN documents clear-then-set; no source proves that swapping the element re-announces identical text. Decided by the main agent on the engineer's delegation.
- D-D. What about the join-link panel? Its message is rendered always and in place, so "replaced" has a persistent region. "Created" and "off" swap the box; their region mounts with the text as today, and focus moves to the link field or "Create link". Reason: moving the banner out of the box would change the look, and the box belongs to #563, where the point is noted. Decided by the main agent on the engineer's delegation.
- D-E. How are the password hints announced? A hook, `ui/useHintAnnouncement`, and one `LiveStatus` per form, 1000 ms after the last edit, the hint text alone, no new i18n key. Reason: GOV.UK's character count and accessible-autocomplete wait 1000 to 1400 ms; the field's description already names the field's error. Decided by the main agent on the engineer's delegation.
- D-F. Does the join form get the same hints? Yes. Reason: it uses the same hints (`JoinPage.tsx`) and has the same defect. Decided by the main agent on the engineer's delegation.
- D-G. Which other neutral notes change? The two notes of the assign student dialog are converted. The "item changed" note of the answer frame and the login, cabinet, preview and join body-swap notes are left. Reason: the left ones come with their page or block, so there is no earlier moment for a region. Decided by the main agent on the engineer's delegation.
- D-H. Which specs change? Only web-client R14 and R31. web-profile needs no change (the issue's R14 is web-client's). Reason: no text of the requirements that open PR #851 modifies becomes false. Decided by the main agent on the engineer's delegation.
- D-I. One PR or two? One. Reason: a prototype fails 46 of 3557 Vitest tests, all from the added status elements, and there is no ADDED requirement. Decided by the main agent on the engineer's delegation.
- D-J. How do existing tests change? They keep equal strength (the non-empty status texts instead of an absent element), and a fresh `reviewer` checks that diff in the code phase. Reason: an always-rendered region must not turn "no message" checks into weaker ones. Decided by the main agent on the engineer's delegation.
- D-K. Which status regions are empty before a message? The region is there before the message and is empty before the first message of an action, except that a progress status ("opening", "closing") is written over the earlier text and replaced by its result in the same element. The Courses rename press clears the status, as the create press does. Reason: Lesson access writes its result over the progress status, and without the clear a second rename with the same title would be silent. Decided by the main agent on the engineer's delegation.
- D-L. When are the hints not announced? A submit that moves focus to a field with a hint, and a UI language switch; that submit also counts the repeat's hint as heard. The submit behaviour is kept. Reason: the focused field reads its description, the next submit reads the repeat's, and cancelling only the focused field's hint would speak over the focus move. Decided by the main agent on the engineer's delegation.

Risk named with the decisions: a create, rename or delete message is set in the same commit that closes a modal dialog, while the page behind it was inert until then. Whether it is spoken needs a VoiceOver live check.

Rejected options:

- Swapping the element (a new key) on a repeated "Copy": re-announcement is not proven.
- An outer `aria-live` element around an inner `role="status"` paragraph: nested live regions, and the role again mounts with its text.
- A hidden mirror region beside the visible banner: two status roles and double speech.
- Hiding the empty region with `display: none`: it leaves the accessibility tree.

## Research

One angle, a `frontend-researcher` on the status callers, the empty region's CSS, the repeated copy, the hints and the tests that break (agreed by the main agent on the engineer's delegation). Conclusion: `StatusMessage` can own the always-rendered region with two CSS rules; the hints need one small hook feeding `LiveStatus`; one PR is enough.

## What Changes

- A success or neutral message after an action is put into a status region that was already in the page. An empty region takes no space. The Courses rename press clears the earlier status, as the create press does.
- A second "Copy" is announced again: the copy status empties and fills again after about 100 ms.
- The hints of the three new-password forms (profile, set password, join) are also announced, 1 second after the last edit, except after a language switch or a submit that moves focus to a field with a hint.
- Existing tests that expect no status element check the non-empty status texts instead.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R14 (the join form; hints announced; new R14-S13 to R14-S17) and R31 (the region exists before its message; repeated copy; empty regions take no space; new R31-S7 to R31-S11; R31-S3 says "no status message"). No added requirement.

## Out of scope

- Banner width and banner heights (#567).
- The admin teachers page (#562).
- The join page's layout and the issued-link box's look and place, including a persistent region for "created" and "off" (#563).
- The "item changed", login, cabinet, preview and join body-swap notes (D-G).
- web-client R12, R29 and R36, web-auth and web-admin-teachers: open PR #851 modifies some of them.

## Impact

`frontend/src/ui` (`StatusMessage`, `IssuedLink`, the new `useHintAnnouncement`, `Page.module.css`), `frontend/src/styles/base.css`, the pages in the design's caller table, Vitest and Playwright tests. No backend, API, migration, i18n key, token or dependency change.
