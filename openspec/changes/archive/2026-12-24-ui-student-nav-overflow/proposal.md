# The phone tab bar keeps four columns and puts further links under "More"

## Why

Below 64rem the bottom tab bar has one column per role link plus Profile. #494 (Homework), #498 (Dictionary) and #511 (Schedule) add links to the student's list, and five or six columns do not fit a 320 px phone with full Russian labels. The bar needs its limit before those links arrive. Issue #581.

## Clarifications

Unattended run (orchestrator mode). No C5 or C16 item.

### The engineer's written decisions (issue #581, "Scope" and "Decisions")

The issue's text wins over any D-item below.

- Below 64rem the bottom tab bar has at most 4 columns in total, counting the role's links, the "More" item and the Profile button (constant `TAB_BAR_MAX_COLUMNS = 4` in `frontend/src/ui/Rail.tsx`). When the links plus Profile are 4 or fewer (today: admin 1, teacher 2 and student 2 links; after #494 the student has 3), the bar is as today. When they are more, the bar shows the first two links of the role's list in list order, then "More" (icon `more`; Russian «Ещё»), then Profile; the other links are in the "More" menu. At 64rem and wider the rail shows every link and no "More".
- "More" is a menu button built on the shared `Menu` (placement `above`, as Profile): `aria-haspopup="menu"`, `aria-expanded`, `aria-controls`, a visible icon and word, the look of the other bar items. Its menu holds the hidden links as link actions with icon and word, in list order. Choosing a link navigates in the router, closes the menu and focuses the destination h1 (`web-client` R36); Escape closes it and returns focus to "More"; keyboard and focus follow `web-client` R35.
- When the current route belongs to a hidden link, "More" shows the current look (accent bar on top, `aria-current="page"`) and that link in the open menu has `aria-current="page"`; the visible links keep the rule "at most one role link is current".
- `Rail` takes the role's link list as an optional prop (default: the role's own list), so a component test can render it with five links; the end-to-end tests run with the real lists and show no "More" while the lists are short. `data-columns` is the real column count (2 to 4) and `Rail.module.css` gets the rule for 4 columns. The columns share the width equally and every label is visible, on one row, at 360 and at 320 CSS px in English and Russian; nothing is clipped and the page has no horizontal scroll.
- `.agents/design/design-code.md` is edited in this change: the "Rail and phone tab bar" line about 3 and 2 columns now says 2 to 4, never more than 4, with the "More" rule.
- `web-client` R36 is modified: the sentence about the role links and scenario R36-S2 say that the bar has at most four columns and that further links are under "More". #494, #498 and #511 only add their item to the link list.
- UI strings in `en` and `ru` (constitution §9). The backend checks access; the UI only hides what the user cannot do (§3). Every screen works at 360 CSS px and by keyboard.
- The first two links stay in the bar in list order, so the list order is the priority: Home, Homework, Teachers, Dictionary, Schedule for the student. Teachers, Dictionary and Schedule end up under "More" once the list has four links or more.
- The 4 columns include Profile and "More"; this keeps every column at least 80 CSS px wide at 320 px, enough for the full Russian labels.
- The rule applies to every role, but only the student's list can become longer than three links in this backlog.

### Decisions D1-D14, each decided by the main agent on the engineer's delegation

- **D1** The "More" menu has a head with the title "More" / «Ещё» and no role line. Reason: R35 says a menu is named by its noninteractive header, so R35 stays unchanged. It departs from the design-code Menu head (name and role); the Rail bullet of `design-code.md` says so. **ENGINEER MUST LOOK: small design departure.**
- **D2** The current link in the open menu: 3px accent bar at the start edge, weight 600, accent icon, `aria-current="page"`; the keyboard ring is inset past the bar. Existing tokens only. Reason: routine; it follows "current place = bar".
- **D3** No chevron on "More". Reason: the issue asks for the look of the other bar items.
- **D4** Choosing the hidden link that is already current navigates as Profile does: the menu closes, the h1 is focused, one duplicate history entry is accepted. Reason: the issue's wording.
- **D5** Shots: "More" cannot be reached with the real lists, so fixture crops at 320 px in Russian (the list is D11), from the temporary zshots spec, not committed. It departs from the 1280x800 rule of `.agents/zshots.md`, because the bar exists only below 64rem. **ENGINEER MUST LOOK.**
- **D6** The layout at 360 and 320 px is proven by a Vite-built Playwright fixture that renders the real Rail with five links (as `e2e/fixtures/mountMenu.ts`); this is the issue's "component test". Reason: jsdom has no layout. jsdom tests cover the rest; an `App` test mocks `./ui/Rail` to pass five links for h1 focus and the 64rem switch.
- **D7** When the layout crosses 64rem with "More" focused or its menu open, the menu closes and focus lands on the Profile button. Reason: it follows the existing R36-S18 behaviour. The scenario is R48-S9; R36-S18 is not changed (D10).
- **D8** Hidden links are not rendered in the bar, only in the open menu. No tooltip. A label may wrap; "one row" means the items. String `rail.more` = "More" / «Ещё». Reason: routine; no duplicate controls, and the design sources give a labelled rail item no tooltip and never truncate.
- **D9** The press fill is keyed per button, so pressing Profile does not fill "More" and the other way round. Reason: routine; a second button in the bar would otherwise take Profile's fill.
- **D10** R36-S18 stays as on main; the 64rem switch with "More" is only in the R48 scenario (R48-S9). Reason: the issue modifies only S2 and the role-link sentence. It replaces the S18 part of D7. Decided by the main agent on the engineer's delegation.
- **D11** The fixture crop list is fixed at four (three until F11), all at 320 px in Russian: "More" at rest with the menu closed; the menu open with the current link focused by keyboard (amended after F10); "More" current with the menu open and the current link not focused; and, added after F11 so that "More" open but not current and the menu with no current link are shown, the menu open with a bar link current, "More" not current and focus on the first menu link. No full screen of the fixture. It replaces the count in D5. Decided by the main agent on the engineer's delegation. **ENGINEER MUST LOOK, with D5.**
- **D12** Besides the Rail lines, `design-code.md` is updated where the new `Menu` states make it untrue (the menu item focus inset, the Menu head and the current item); nothing else in `.agents/design/`. Decided by the main agent on the engineer's delegation. **ENGINEER MUST LOOK.**
- **D13** The other lines of `design-code.md` that name the current place, the menu, `aria-current` and the Russian rail labels now also name "More". It extends D12. Reason: visual review F1. Decided by the main agent on the engineer's delegation. **ENGINEER MUST LOOK, with D12.**
- **D14** Four more fixture crops, eight in total: "More" current with its menu closed, and keyboard focus, press and hover on "More". It extends D11. Reason: visual review F2. Decided by the main agent on the engineer's delegation. **ENGINEER MUST LOOK, with D5.**

### Research angles

One angle, `frontend-researcher` (Rail, Menu, focus on navigation, R35/R36, design rules, tests, visual plan and shot list). Conclusion: "More" is a second use of the shared `Menu` in `Rail.tsx`; `Menu` needs a current state on items and a head without a role line; link actions must navigate in the router as Profile does; no new token, radius, shadow or dependency.

Overlap check (2026-12-23): the one other open PR, #932, modifies `web-client` R24 only; this change modifies R36, so there is no overlap.

## What Changes

- Below 64rem the bar has at most four columns; a longer list shows its first two links, "More" and Profile.
- A "More" menu with the further links, a current marker on it and on the current link, and the shared menu's keyboard behaviour.
- The shared `Menu` gains a current link item and a head without a role line.
- One string, `rail.more`.
- The "Rail and phone tab bar" text of `.agents/design/design-code.md` states the rule; its menu item focus inset and Menu head and current item text are updated to match (D12).

Nothing changes in what a user sees today: no real role list is long enough for "More".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: ADDED R47 (at most four columns, the rest under "More") and R48 (the "More" menu); MODIFIED R36 (the role-link sentence and S2).

## Out of scope

- A user-set order of links.
- A "More" item on the desktop rail.
- Any new link (Homework, Dictionary, Schedule: #494, #498, #511) and its label.
- A rail taller than a short wide viewport with many links (noted by the research, not checked).

## Impact

`frontend/src/ui/Rail.tsx`, `Rail.module.css`, `Menu.tsx`, `Menu.module.css`, `frontend/src/i18n/en.json` and `ru.json`, new Vitest and Playwright tests with a fixture, `.agents/design/design-code.md`. No backend, API, migration or dependency change.
