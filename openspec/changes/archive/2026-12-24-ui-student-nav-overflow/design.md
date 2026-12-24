# Design

## Context

`Rail.tsx` renders one tree, the rail or the tab bar, from `useIsWide`. The bar's `data-columns` is the link count plus one and `Rail.module.css` has rules for 2 and 3. Profile is the one `Menu` there. `Menu` has no current item, always renders a name and a role line, and the touch press selector `.tabBar[data-touch-pressed='profile'] > button.item` matches every button. See proposal.md for the motive and the decisions, and the spec delta for behaviour.

## Goals / Non-Goals

**Goals:** the four-column rule and "More" for any link list, proven with five links while no real list is that long.

**Non-Goals:** new links or routes, a change to the rail, a test hook in the production app, a change to R35.

## Decisions

1. **The list.** `Rail` gets an optional `links` prop of the exported `RoleItem` type, default `roleItems[user.role]`. `TAB_BAR_MAX_COLUMNS = 4`. The bar overflows when `links.length + 1 > TAB_BAR_MAX_COLUMNS`; it then renders `links.slice(0, TAB_BAR_MAX_COLUMNS - 2)`, "More", Profile. `data-columns` is the smaller of `links.length + 1` and 4; CSS gets `[data-columns='4']`. Hidden links are not rendered in the bar (no CSS hiding).
2. **The trigger** is a component at module level, as `ProfileTrigger`: one declared inside `Rail` would remount on each render and Escape would return focus to a detached button. Its current state comes through context (a custom trigger gets only `MenuTriggerProps`) and is computed from the hidden links only, so "More" is never current beside a current visible link.
3. **`Menu`.** A link action takes `current?: boolean` and renders `aria-current="page"`; `roleLabel` becomes optional and the role line is left out without it. "More" passes `name={t('rail.more')}`. Alternative: a second menu component, rejected (it would copy the keyboard behaviour of R35).
4. **Navigation.** A hidden link's `onSelect` does what Profile's does: focus the opener, `guard.guardClick(event, proceed, opener)`, else `preventDefault()` and `navigate(to)`. Both use one helper. Without `preventDefault` the `<a href>` reloads the app. `navigate` pushes, so the h1 is focused also for the current path (D4).
5. **Press fill (D9).** Each bar button carries its own key and the bar's `data-touch-pressed` names it (`profile` or `more`); the CSS matches the button by that key, not by its tag. Links keep their attribute.
6. **Tests (D6).** A Vitest component test renders `Rail` with stand-in links. An `App` test wraps the real `Rail` through `vi.mock('./ui/Rail')` with five links, a real route among the hidden ones, for h1 focus and the 64rem switch. A Playwright fixture `e2e/fixtures/rail.tsx` with `mountRail.ts`, built like `mountMenu.ts`, proves layout, press fill, markers and menu bounds. Stand-in links use existing i18n keys only; no copy of later issues is invented. In the layout run the two bar links carry the longest current rail labels, `rail.teachers` («Учителя») and `rail.students` («Ученики»). `Rail` imports `setUiLanguage` from `../i18n`, whose top-level await an IIFE cannot hold, so `mountRail.ts` aliases that import as `mountMediaUpload.ts` does, to a module that wires `initReactI18next` and exports `setUiLanguage`: `fixtureI18n.ts`, shared with other mounts, gains exports only, or the rail fixture has its own alias file.
7. **No new dependency, token, radius or shadow. No Flyway migration.**
8. **Design code (D12).** Besides the "Rail and phone tab bar" lines, `design-code.md` changes in `#States` (the focus inset of the current menu item) and in `#Components/Menu` (the title-only head of "More" and the current link), because the new `Menu` states would make those sentences untrue.

## Risks / Trade-offs

- [The IIFE fixture cannot bundle `src/i18n` (top-level await), and `fixtureI18n.ts` today has no `setUiLanguage` and no `initReactI18next`] → the alias of decision 6.
- ["More" cannot be live-checked before later issues add links] → the fixture, the fixture crops and a PR note.
- [A later change that lengthens a list makes counts in other specs false (`web-student-content`, `web-student-teachers`, R36-S2)] → that change modifies them; this one keeps today's counts true.
- [A real label of #494 may wrap to two lines] → allowed (D8); #494 picks the label.
- [At 200% text a long label breaks mid-word] → as today with three columns.

## Existing tests this change edits

None expected: the real role lists and their `data-columns` do not change. `frame.test.tsx` and `e2e/rail.spec.ts` get no edited assertion; if a slice finds it must change one, it names the file and the reason first.

## UI design

### Screens touched

Every signed-in page below 64rem, through `Rail`; visible only with a role list of four or more links.

### Layout (desktop and 360 px)

Desktop (64rem and wider): unchanged rail with every link.

```
360 px and 320 px, five links

                      +--------------------+
                      | More               |
                      |--------------------|
                      | [icon] Link 3      |
                      |▌[icon] Link 4      |  current
                      | [icon] Link 5      |
                      +--------------------+
+---------+---------+=========+-----------+
| Link 1  | Link 2  |  More   |  Profile  |   "=" current bar on top
+---------+---------+---------+-----------+
```

### States per screen

- Empty, loading, error, disabled, success: none (a static list).
- "More": rest, hover, pressed, open, current, current and open, keyboard focus.
- Menu: closed, open, with or without a current link.

### Copy

| Key | en | ru |
|---|---|---|
| `rail.more` | More | Ещё |

Used by the button and by the menu title.

### A11y

- Focus order in the bar: link 1, link 2, "More", Profile. Opening focuses the first menu link.
- Keyboard: the shared menu (R35): arrows, Home, End, Escape to "More", Tab closes. Space also chooses a link.
- `aria-haspopup="menu"`, `aria-expanded`, `aria-controls` on "More"; the menu is `aria-labelledby` its title; `aria-current="page"` on "More" and on the current menu link.
- Hidden links exist once, in the menu, out of the accessibility tree while it is closed.
- Crossing 64rem: focus lands on the Profile button (R48-S9), never on `<body>`.
- The current state is not colour alone: a bar and weight 600.

### Components and tokens

Reused: `Menu`, `Rail`, the `more` icon. Changed: `Menu` (current link item, optional role line), `Rail` (`links`, "More" trigger, 4-column rule). Tokens: all existing; none added or changed.

### Visual plan

From the research; its open points are decided as D1, D2 and D3.

Phone tab bar, links + Profile <= 4 (every real role today): no visual change.

Phone tab bar with 'More' (below 64rem; five links)
- Order: link 1, link 2, 'More', Profile; four equal columns (`repeat(4, minmax(0, 1fr))`), one row, 80 px each at 320 px.
- Hierarchy: the current item is primary (surface fill, top accent bar, weight 600, accent icon); the other items are equal secondary (text colour, muted icon); the divider and `--color-rail` pane are tertiary.
- 'More': `--icon-size-rail` `more` icon above the word, `--text-small`, `--line-height-tight`; no chevron (D3); no tooltip.
- States: rest; hover `--color-surface-sunken` (hover devices); press `--color-tabbar-pressed`, only the pressed item; open `--color-surface-sunken`; current as above; current and open: bar stays, sunken fill; focus ring inset as the other items.
- Density: unchanged `--space-adjacent` padding; labels wrap, never clip; the bar grows and `--tabbar-occupied-height` follows.
- Loading, empty, error, disabled, success: none (a static list).

'More' menu (open)
- Above the bar, right edge on the 'More' button's right edge, clamped to the `--space-inline` viewport inset; `--menu-width`; scrolls inside on a short screen.
- Hierarchy: the current link primary; other links secondary; the title "More"/«Ещё» (weight 600, head style) and divider tertiary (D1).
- Items: `--control-height`, icon (`--icon-size`, muted) + word at `--text-base`, `--space-inline` gap, list order, one group, no radios.
- Current link: `--selection-bar-width` `--color-accent` bar on the start edge, weight 600, accent icon, no fill; keyboard ring inset past the bar (D2).
- States: one filled item at a time (R35-S7); press `--color-neutral-background`; focus on the first link on open; Escape returns to 'More'.
- Surface: `--color-surface`, `--color-control-border`, `--radius`, `--shadow-overlay` (as today).

Rail (64rem and wider): unchanged, all links, no 'More'.

Tokens: all existing. New tokens: none. Radius, shadow, dependencies: unchanged.
Components: `Menu` gains a current item and an optional head; `Rail` gains `links`, a 'More' trigger (module level) and a 4-column rule.

### Live-check items

- `/student` and `/student/teachers`, student, en and ru, 360 and 320 px: the bar is as before (Home, Teachers, Profile; no 'More'). Not a shot: phone width.
- `/teacher` and `/teacher/students`, teacher, en and ru, 360 px: unchanged bar, no 'More'. Not a shot: phone width.
- `/admin`, admin, 360 px: two columns unchanged. Not a shot: phone width.
- Any of the above on a real iPhone: holding Profile and each link darkens only that item (press code changes for G5). Not a shot: touch.
- `/student`, student, en and ru, desktop (64rem and wider) and 360 px: open the Profile menu; its head still shows the name and the role, and its items look as before (the shared `Menu` changes). Not a shot: unchanged, and 360 px is phone width.
- 'More' itself cannot be live-checked until #494 and a later issue add links; say so in the PR.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

Direction and tokens
- "\"Current place\" = in the rail, the current page is a white tab plus a 3px accent bar" and "The 3px bar is reserved for these two meanings and is never used as decoration." (`design-code.md#Direction`)
- "Status is never colour alone" (`design-code.md#Direction`)
- `--selection-bar-width` 3px "current place and selected thing only"; `--shadow-overlay` "overlays only: dialog, tooltip, menu, picker"; one `--radius` (`design-code.md#Tokens/Shape and motion`)
- "`--tabbar-height` `4rem` minimum phone tab bar height before the bottom safe-area inset"; "`--menu-width` `15rem`" (`design-code.md#Tokens/Layout`)
- "Changing, renaming or deleting them, or any other existing token, is an engineer decision." (`project-rules.md#Resolved conflicts`, C5); no icon sets or dependencies added (C16)

States
- "`:focus-visible` shows a `--border-width-strong` outline ... rail and tab bar items by `calc(-1 * var(--border-width-strong) - var(--focus-offset))`, with the current item inset a further `--selection-bar-width` ...; menu items ... by `calc(-1 * var(--border-width-strong))` (-2px)." (`design-code.md#States`)
- "Hover is applied only under `@media (hover: hover)`" and "The phone tab bar uses `--color-tabbar-pressed` for a visible press on the tinted pane, keeping the current marker visible." (`design-code.md#States`)

Components
- "Items are `--control-height` high, icon + word. The sunken fill is on keyboard focus (`:focus-visible`) and on hover ..., one item filled at a time" (`design-code.md#Components/Menu`)
- "Opening the menu focuses the first actionable item (not the head); Arrow keys, Home and End move; Tab closes the menu and moves focus on as usual; Escape closes it and returns focus to the trigger; an outside click closes it and leaves focus where the click put it" (`design-code.md#Components/Menu`)
- "A menu link item (Profile) is a real `<a href>`: a plain click navigates client-side, Cmd, Ctrl and middle click pass through to the browser." (`design-code.md#Components/Menu`)
- "Narrow: the rail becomes a fixed bottom tab bar whose columns follow the item count ..., the items sharing the width equally ... It has a divider and the current marker on its top edge." (`design-code.md#Components/Rail and phone tab bar`; this change edits the count: 2 to 4, never more than 4, the rest under 'More')
- "items are ... the icon (`--icon-size-rail`, muted) above a `--text-small` label, centred, hyphens auto and `overflow-wrap: break-word` as the fallback for long Russian words." (`design-code.md#Components/Rail and phone tab bar`)
- "On narrow screens it opens above the tab bar, aligning its right edge to the Profile button within the viewport inset. On a short screen it stays above the bar and scrolls internally when needed." (same; 'More' uses the same placement)
- "A rail item with a visible word has no tooltip." (`design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons`)
- "more (filled) | three circles cy 10 r 1.4 at cx 5, 10, 15" (`design-code.md#Buttons, icons and tooltips/Icons`)

Layout, copy, accessibility
- "At 360 every page fits without horizontal scroll" and "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating." (`design-code.md#Layout and screens`)
- "Russian rail labels are short words chosen for the rail" and "Always write ё" (`design-code.md#Copy and languages`); sentence case, neutral (C1, C10)
- "`aria-expanded` and `aria-controls` on every disclosure"; "When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading unless a rule names another target" (`design-code.md#Accessibility`)
- "Every sticky or fixed bottom bar ... reserves its height on the scrolling container with `scroll-padding-bottom`" (`design-code.md#Accessibility`)
- "Keep secondary navigation reachable on mobile; don't hide the only way to an action." (`refactoring-ui-patterns.md#Responsive layout`)
- "Navigation is consistent across pages: same order, same labels, `aria-current=\"page\"` on the current link" (`accessibility.md#Understandable`)
- Touch floor 24 CSS px; 44x44 does not apply (C9, C18, `project-rules.md#Resolved conflicts`); reduced motion keeps state feedback (C6)

### Shot list

Eight fixture crops (D5, D11, D14), from the temporary zshots spec over `mountRail`, not committed: five links, `ru`, 320 px wide; files under `frontend/screenshots/ui-student-nav-overflow/`.

- `more-bar-rest.png`: a bar link current, "More" at rest, menu closed. Proves four columns, the Russian labels and "More" beside a current link.
- `more-menu-open.png`: the menu open with the current link focused by keyboard. Proves the head, the items, the bounds and the focus ring inset past the accent bar.
- `more-menu-current.png`: "More" current with its menu open, the current link (not the first) not focused. Proves both current markers apart from the focus ring.
- `more-menu-bar-current.png`: the menu open with a bar link current, "More" not current, and focus on the first menu link. Proves "More" open but not current and the menu with no current link.
- `more-current-closed.png`: "More" current, menu closed. Proves the marker a page under "More" shows at rest.
- `more-focus.png`: keyboard focus on "More", not current, menu closed. Proves the focus ring on "More".
- `more-pressed.png`: "More" held by touch, not current, menu closed. Proves the press fill on "More" alone.
- `more-hover.png`: the pointer over "More", menu closed. Proves the hover fill.

No full screen, of the fixture or of the app (1280x800): the rail and every real phone bar look the same before and after, so there is nothing to compare.
