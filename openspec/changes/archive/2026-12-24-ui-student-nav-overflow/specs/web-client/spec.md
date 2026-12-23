# Spec Delta

## ADDED Requirements

### Requirement: R47 The phone tab bar has at most four columns

Below 64rem the bottom bar SHALL have at most four columns. When the role's links plus the Profile button make four or fewer, it SHALL show every link, then Profile. Otherwise it SHALL show the first two links in list order, then "More" (Russian «Ещё»), then Profile, with the other links only in the "More" menu (R48). At 64rem and wider the rail SHALL show every link and no "More". The columns SHALL share the width equally, on one row, with every label visible.

#### Scenario: web-client/R47-S1 A list that fits is shown whole
- **GIVEN** a signed-in page below 64rem whose role list has one, two or three links, in separate runs
- **WHEN** the bar is rendered
- **THEN** it shows every link in list order and then the Profile button, with as many columns as items
- **AND** there is no "More" button and no "More" menu

#### Scenario: web-client/R47-S2 A longer list keeps two links and puts the rest under More
- **GIVEN** a signed-in page below 64rem whose role list has four links, and in a second run five, in `en` and in `ru`
- **WHEN** the bar is rendered
- **THEN** it shows, in this order, the first link, the second link, a "More" button (`ru` «Ещё») with the `more` icon and its visible word, and the Profile button, in four columns
- **AND** the other links are not in the bar, and while the "More" menu is closed they are not in the accessibility tree
- **AND** Tab moves through these four controls in that order

#### Scenario: web-client/R47-S3 The desktop rail shows every link
- **GIVEN** a signed-in page at 64rem and wider whose role list has five links
- **WHEN** the rail is rendered
- **THEN** it shows all five links in list order, then the Profile button, and no "More"

#### Scenario: web-client/R47-S4 The real role lists show no More
- **GIVEN** a logged-in admin, teacher and student in separate runs at 360 CSS px, with their own role lists of one, two and two links (R36-S2)
- **WHEN** each landing page is rendered
- **THEN** the bar shows every one of those links and then Profile, and no "More"

#### Scenario: web-client/R47-S5 Four columns fit a narrow phone in both languages
- **GIVEN** a role list of five links, the first two carrying the longest current rail labels («Учителя» and «Ученики» in Russian, the same keys in English), at 360 and at 320 CSS px, in English and in Russian
- **WHEN** the bar is rendered
- **THEN** its four columns have equal width and the four items are on one row
- **AND** every label is visible in full, wrapping where it must, with nothing truncated or clipped
- **AND** "More" (Russian «Ещё») and the Profile button are fully visible
- **AND** the page has no horizontal scroll

### Requirement: R48 The More menu holds the further links

"More" SHALL be a menu button with a visible icon and word and the look of the other bar items. Its menu SHALL be titled "More" and hold the links not in the bar as links with icon and word, in list order. Choosing one SHALL navigate within the app, close the menu and focus the destination h1. Keyboard and focus SHALL follow R35. On a route of a link in the menu, "More" and that link SHALL be marked as the current page.

#### Scenario: web-client/R48-S1 The More button opens a menu above the bar
- **GIVEN** a bar with "More" below 64rem, also at 320 CSS px
- **WHEN** "More" is activated by click, Enter or Space in separate runs
- **THEN** the button has `aria-haspopup="menu"`, `aria-expanded` changes from false to true and `aria-controls` names the menu
- **AND** the menu opens above the tab bar and stays inside the viewport inset
- **AND** the button has the `more` icon and its word, no chevron and no tooltip, and while open it has the "menu open" fill

#### Scenario: web-client/R48-S2 The menu holds the further links in list order
- **GIVEN** a role list of five links below 64rem, in `en` and in `ru`
- **WHEN** the "More" menu is opened
- **THEN** the menu is named by its noninteractive title "More" (`ru` «Ещё»), with no name and no role line
- **AND** it holds the third, fourth and fifth links in list order, each a link with its `href`, icon and word, and nothing else: no "Log out" and no language group
- **AND** focus is on the first of them

#### Scenario: web-client/R48-S3 Choosing a link navigates within the app
- **GIVEN** the open "More" menu on a page that is not the chosen link's
- **WHEN** a link is chosen by a plain click, Enter or Space in separate runs
- **THEN** its page is shown with no reload, the menu is closed and focus is on that page's h1
- **AND** a click with Cmd, Ctrl or the middle button is not intercepted, so the browser opens the link itself and the current page stays

#### Scenario: web-client/R48-S4 Choosing the link that is already current
- **GIVEN** the "More" menu open on the page of one of its links, and in a second run on a nested route of that link
- **WHEN** that link is chosen
- **THEN** the link's own page is shown with no reload, the menu is closed and focus is on its h1

#### Scenario: web-client/R48-S5 Unsaved changes are asked about before a link in the menu leaves
- **GIVEN** a page with unsaved changes and the "More" menu open
- **WHEN** a link is chosen, then "Keep editing"; in a second run the link is chosen and then "Discard changes"
- **THEN** the choice opens "Discard changes?" and the address does not change
- **AND** "Keep editing" closes it with the draft kept and focus on "More"
- **AND** "Discard changes" opens the link's page with focus on its h1

#### Scenario: web-client/R48-S6 Escape, Tab, outside press and arrows follow the shared menu
- **GIVEN** the open "More" menu with three links
- **WHEN** a person presses ArrowDown, ArrowUp, Home or End, or Escape, Tab or Shift+Tab, or presses outside, in separate runs
- **THEN** the arrows, Home and End move among the links only, wrapping at the ends
- **AND** Escape closes the menu, "More" reports `aria-expanded="false"` and has focus
- **AND** Tab and Shift+Tab close it and continue the page's focus order, and a press outside closes it and leaves focus where the press put it

#### Scenario: web-client/R48-S7 The current page under More is marked in the bar and in the menu
- **GIVEN** a bar with "More", on the route of a link in its menu, and in a second run on a nested route of it
- **WHEN** the bar is shown and the menu is opened
- **THEN** "More" has `aria-current="page"` and the accent bar on its top edge, also while its menu is open
- **AND** that link in the menu has `aria-current="page"`, an accent bar on its start edge, weight 600 and an accent icon
- **AND** the other links in the bar and the menu, and the Profile button, are not current
- **AND** with keyboard focus on "More" or on the current menu link, the focus ring and the accent bar stay apart and both are visible
- **AND** on the route of a link in the bar, and on `/profile`, neither "More" nor any link in its menu is current

#### Scenario: web-client/R48-S8 A held press fills only the pressed button
- **GIVEN** a bar with "More" below 64rem with a touch primary input
- **WHEN** a press is held, then released, in separate runs: on the Profile button and on "More" on a page where "More" is not current, and on "More" on the route of a link in its menu
- **THEN** only the held button has the `--color-tabbar-pressed` fill, not the other button and no link
- **AND** on the route of a link in the menu, the accent bar on "More" stays visible while the press is held
- **AND** after release no hover fill stays

#### Scenario: web-client/R48-S9 Crossing 64rem closes the menu and keeps focus off the body
- **GIVEN** a role list of five links below 64rem, with focus on "More", and in a second run on a link in its open menu
- **WHEN** the viewport reaches 64rem
- **THEN** the menu is closed, the rail shows every link and no "More", and focus is on the rail's Profile button
- **AND** focus does not fall to `<body>` in either run
- **AND** going back below 64rem shows "More" with its menu closed

## MODIFIED Requirements

### Requirement: R36 Desktop rail and Profile menu

A signed-in page SHALL show a sticky rail at 64rem and wider, else a fixed bottom tab
bar and an in-flow title bar, both with the role's links (R47) and one Profile menu, around a
`main` size container. A view change the user makes SHALL focus the destination h1. Log
out SHALL focus the Profile button while pending, then the login h1 once the session
ends; while pending it SHALL NOT be sent again. A failure SHALL show an alert under the
h1 of the open signed-in page, except as web-auth R6 says.

#### Scenario: web-client/R36-S1 The rail shows the wordmark, the role's item and the Profile button
- **GIVEN** a logged-in admin, teacher and student, one at a time, at 64rem and wider
- **WHEN** their first page is rendered
- **THEN** the page has no header and no "Back to cabinet" button
- **AND** the rail holds the plain-text wordmark "teachdash" with `translate="no"` that is not a link, then a `<nav>` named "Main" (Russian «Главное меню»)
- **AND** the nav has one link for the admin, two for the teacher and two for the student: "Teachers" to `/admin` for the admin, "Courses" (Russian «Курсы») to `/teacher` then "Students" (Russian «Ученики») to `/teacher/students` for the teacher, and "Home" (Russian «Главная», the `home` icon) to `/student` then "Teachers" (Russian «Учителя», the `people` icon) to `/student/teachers` for the student, each with its icon and visible word
- **AND** a "Profile" menu button directly below the last nav item is the only other rail control, with a muted small chevron to the right of its icon, in the icon row, that marks it as a menu and leaves its word centred under the icon, and the page has one `<main>`
- **AND** a non-current rail item and the closed Profile button show the pressed fill (`--color-neutral-background`) while pressed

#### Scenario: web-client/R36-S2 Below 64rem the header stays and the rail is absent
- **GIVEN** a logged-in admin, teacher and student in separate runs below 64rem, including at 360 CSS px in English and Russian
- **WHEN** the corresponding landing page or `/profile` is rendered
- **THEN** the fixed bottom bar exposes a named Main navigation with the localized role links of desktop and an adjacent native Profile menu button, both with visible icon and text
- **AND** the bar has at most four columns: role links that would make more are under "More" (R47, R48), and no "More" is shown with the links listed here
- **AND** the rail, wordmark, old header controls and signed-in interface language select are absent
- **AND** there is exactly one role link for the admin, exactly two for the teacher (Courses, Students, then Profile), exactly two for the student (Home, Teachers, then Profile), and one Profile menu button, and the page has one `<main>`
- **AND** the teacher's three items and the student's three items each share the bar's width equally (the bar has three columns) and are on one row at 360 and at 320 CSS px in English and Russian
- **AND** the full labels (including «Ученики», «Учителя» and «Главная» in Russian) are visible, nothing is clipped, and the page has no horizontal scroll

#### Scenario: web-client/R36-S3 The current item is marked, also Profile on its own page
- **GIVEN** a logged-in teacher in a run below 64rem and a run at 64rem and wider
- **WHEN** `/teacher` is shown, then `/teacher/students`, then `/teacher/courses/<id>`, then `/profile`, and in a separate run the person opens `/Profile/` directly
- **THEN** on `/teacher` the role item ("Courses") has `aria-current="page"` and "Students" and the Profile button have none
- **AND** on `/teacher/students` "Students" has `aria-current="page"` and "Courses" and the Profile button have none, and on `/teacher/courses/<id>` "Courses" is current and "Students" is not
- **AND** on both Profile URLs the Profile button has `aria-current="page"` and the role items have none
- **AND** the current item has its 3px accent bar at the top on phones and along the start edge on the desktop rail
- **AND** with the menu open on `/profile` the Profile button keeps that bar and shows the sunken "menu open" fill
- **AND** the current item's icon is in the accent colour and the Profile button's chevron stays muted

#### Scenario: web-client/R36-S4 The open menu has its head, items and a labelled language group
- **GIVEN** a logged-in teacher named "Anna Smith", in separate runs at each layout width and for `en` and `ru`
- **WHEN** the Profile button is activated
- **THEN** the button has `aria-haspopup="menu"`, `aria-expanded="true"` and `aria-controls` naming the menu
- **AND** the menu is labelled by its non-clickable head with the name and the role label ("Teacher", in `ru` «учитель» in lowercase), then in this order a divider, the "Profile" link, a divider, the language group, a divider and "Log out" last
- **AND** the language group is named by its visible label "Interface language" (`ru` «Язык интерфейса») through `aria-labelledby`, and holds two `menuitemradio` items "English" and "Русский", each with its own `lang`
- **AND** on desktop the menu opens to the right, top aligned when it fits
- **AND** below 64rem the menu opens above the tab bar and aligns to the button's right edge within the viewport inset
- **AND** in both layouts the menu stays inside the viewport and focus is on "Profile"

#### Scenario: web-client/R36-S5 Arrow keys and Escape work across the radios
- **GIVEN** a signed-in teacher on `/profile` at each layout width, with the menu open and focus on its "Profile" item
- **WHEN** the person presses ArrowDown repeatedly, then Home, End and ArrowUp, or presses Escape, Tab or Shift+Tab with the menu open in separate runs
- **THEN** focus visits "Profile", "English", "Русский" and "Log out" in that order, wraps at the ends, and never lands on the head, a divider or the group label
- **AND** Escape closes the menu, the button reports `aria-expanded="false"` and focus is on the button
- **AND** Tab and Shift+Tab close the menu and set `aria-expanded="false"`. On desktop Tab moves to the next page control, the Profile name field, and Shift+Tab moves to the preceding role link
- **AND** below 64rem Shift+Tab moves to the preceding role link, and Tab from the last in-page control continues the browser's normal forward traversal at the document boundary without trapping focus or forcing a wrap to a page control

#### Scenario: web-client/R36-S6 Choosing a language closes the menu and keeps the person on the page
- **GIVEN** the UI language is `en` and the Profile menu is open, in separate runs choosing with a click, with Enter and with Space
- **WHEN** the person chooses "Русский"
- **THEN** the menu closes, the page re-renders in Russian at once, focus is on the Profile button, `teachdash.lang` holds `ru` and `document.documentElement.lang` is `ru`
- **AND** the opened menu shows `aria-checked="true"` with a `check` icon and weight 600 on "Русский" only, the check is muted like every menu item icon, and the texts of the two radios align
- **AND** choosing "English" in a Russian page does the reverse

#### Scenario: web-client/R36-S7 The interface language cannot be mistaken for the native language
- **GIVEN** a logged-in teacher on `/profile` in separate runs on phone and desktop, with the native language "English"
- **WHEN** the page is rendered and the Profile menu is opened
- **THEN** the page has no select named "Language" and one select named "Native language"
- **AND** the interface language is offered only in the menu, under the visible label "Interface language"

#### Scenario: web-client/R36-S8 The Profile item is a link that keeps the app running
- **GIVEN** a logged-in teacher on `/teacher` in separate runs on phone and desktop with the Profile menu open
- **WHEN** the person chooses "Profile" with a plain click or with Enter
- **THEN** `/profile` is shown with no page reload and without restarting the startup check (no second `/api/me` request), the menu is closed and focus is on the Profile page's h1
- **AND** the item is a link with `href="/profile"`, and a click with Cmd, Ctrl or the middle button is not intercepted, so the browser opens the link itself and the current page stays unchanged

#### Scenario: web-client/R36-S9 A view change moves focus to the new page's h1
- **GIVEN** a logged-in student on `/profile` in separate runs on phone and desktop
- **WHEN** the student activates the role link "Home", then presses the browser's Back button, then Forward
- **THEN** after each step the new page's h1 is focused (`/student`, then `/profile`, then `/student`)
- **AND** a first load of any logged-in page does not move focus to the h1
- **AND** a change of the query string alone made by a page's own control (a pager press, a search, "Clear search"), and Back or Forward between such states, does not move focus (web-admin-teachers R6)
- **AND** the h1 has `tabindex="-1"` and is not in the tab order
- **AND** the focused h1 hugs its text, so its focus ring wraps the heading only, not the content column

#### Scenario: web-client/R36-S10 Log out from the menu ends the session
- **GIVEN** a logged-in student in separate runs on phone and desktop with the Profile menu open and the logout request held
- **WHEN** the student chooses "Log out"
- **THEN** the menu closes and focus is on the Profile button while the request runs, not on `<body>`
- **AND** when the request succeeds, and also when it returns 401 `UNAUTHENTICATED`, the login page is shown with focus on its h1, and the signed-in navigation and menu are gone
- **AND** a login page opened for any other reason, such as a session that ended elsewhere, does not move focus to the h1
- **AND** after the h1 was focused, returning to `/login` later in the same session does not focus it again

#### Scenario: web-client/R36-S11 A failed Log out shows an error and keeps the person in place
- **GIVEN** a logged-in teacher in separate runs on phone and desktop whose logout request fails with a network error or a 500
- **WHEN** the teacher chooses "Log out" in the Profile menu
- **THEN** the menu is closed, the page stays, and a danger banner with `role="alert"` and the translated text "Could not log out. Please try again." (Russian from `header.logoutError`) is shown inside the page's `<main>`, under the h1
- **AND** focus is on the Profile button
- **AND** the banner is the same on the cabinet, Teachers and Profile pages, on the student's `/student/teachers`, on the admin's `/admin/teachers/<id>`, and on the teacher's lesson preview and student results pages, and a second attempt hides it first and, if it succeeds, shows the login page

#### Scenario: web-client/R36-S12 Rail labels wrap and the rail stays in view
- **GIVEN** a logged-in student with the UI language `ru`, and a logged-in teacher with the UI language `ru`, each on a tall page, at 1024 CSS px, 1280 and 1920 wide
- **WHEN** the page is rendered and scrolled to the bottom
- **THEN** the student's Home rail item reads «Главная» in full, the student's Teachers item reads «Учителя» in full, and the teacher's reads «Курсы» in full on one line, with nothing truncated or clipped and no horizontal page scroll
- **AND** the rail is `--rail-width` wide, keeps its full viewport height and stays at the top of the viewport while the page scrolls
- **AND** no tooltip is shown on a rail item on hover or focus

#### Scenario: web-client/R36-S13 The main area is a size container named main
- **GIVEN** a logged-in user at 1280 CSS px and, in a separate run, at 360 CSS px
- **WHEN** a framed page is rendered
- **THEN** the app main area has `container-name: main` and `container-type: inline-size`
- **AND** the page content keeps its width and left alignment, and the Menu and the tooltips still appear at their viewport coordinates

#### Scenario: web-client/R36-S14 The rail replaces the header exactly at 64rem
- **GIVEN** a logged-in teacher on `/teacher`
- **WHEN** the viewport is 1023 CSS px wide, and then 1024 CSS px wide
- **THEN** at 1023 px the tab bar and the title bar are shown and there is no rail
- **AND** at 1024 px the rail and ordinary page title are shown and neither phone bar is present

#### Scenario: web-client/R36-S15 Space opens the Profile link
- **GIVEN** a logged-in teacher on `/teacher` in separate runs on phone and desktop with the Profile menu open and focus on "Profile"
- **WHEN** the person presses Space
- **THEN** `/profile` is shown with no reload, the menu is closed and focus is on the Profile page's h1

#### Scenario: web-client/R36-S16 A failed Log out banner does not outlive its view
- **GIVEN** a logged-in teacher in separate runs on phone and desktop on `/teacher` after a failed Log out, so the banner is shown
- **WHEN** the teacher opens Profile from the menu, and in a separate run the viewport is resized across 64rem
- **THEN** `/profile` shows no logout banner
- **AND** after the resize the banner is gone as well

#### Scenario: web-client/R36-S17 Redirects and first load do not move focus
- **GIVEN** a logged-in student in separate runs on phone and desktop
- **WHEN** the student opens `/admin` and is redirected to `/student`, opens `/teacher` and is redirected, or loads any framed page for the first time
- **THEN** the page is shown and focus is not moved by the app
- **AND** the page is mounted once and sends each of its requests once, even though signed-in navigation appears after the startup check

#### Scenario: web-client/R36-S20 Signing in does not move focus
- **GIVEN** an anonymous person on the login page, at 64rem and wider and in a separate run below 64rem
- **WHEN** the person signs in and the cabinet is shown
- **THEN** focus is not moved to the cabinet's h1 by the app

#### Scenario: web-client/R36-S21 The header's readings are checked below 64rem
- **GIVEN** the UI language is `ru` and a logged-in teacher named "Анна"
- **WHEN** the Profile menu is opened below 64rem and in a separate run at 64rem and wider
- **THEN** its head shows «Анна» and «учитель» in lowercase on separate lines
- **AND** a signed-in page scenario that refers to the former app header reads the account name from this menu head (web-auth R5-S10, web-profile R2, web-client R17-S7) and the Russian name and role from these lines (R15-S4)
- **AND** the localized Back control of web-profile R1-S4 supplies the Back copy for R15-S3, and signed-in logout feedback follows R36-S11 (R31-S2)

#### Scenario: web-client/R36-S18 Focus never falls to the body when the layout switches
- **GIVEN** a logged-in teacher with focus on a role link, a Profile button or an item in the open Profile menu in either layout, or on the narrow Back control on `/profile`
- **AND** a logged-in admin on `/admin` in separate runs starting in each layout, with focus on the Add teacher button or on a control in its open dialog
- **WHEN** the viewport crosses 64rem in the corresponding direction
- **THEN** the Profile menu closes if open and focus from its items, a replaced navigation control or the disappearing Back control lands on the resulting layout's Profile button
- **AND** a focused Add teacher button retains focus in either direction
- **AND** an open Add teacher dialog stays open with focus on its focused control in either direction, and closing it with Cancel or Escape returns focus to the same button that opened it
- **AND** focus does not fall to `<body>` in any run

#### Scenario: web-client/R36-S19 The Add teacher action stays in the admin page
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the page is rendered at 64rem and wider, and in a separate run below 64rem
- **THEN** at both widths a single "Add teacher" button appears in the Teachers page header inside the page's `<main>` and above the list, with no separate toolbar
- **AND** below 64rem one Teachers heading is in the title bar, with the muted count and the existing Add teacher button immediately below it, when the count is available
- **AND** it opens the same named Add teacher dialog in both layouts

#### Scenario: web-client/R36-S22 The phone title wraps and scrolls with the page
- **GIVEN** a signed-in page with enough content to scroll at 360 CSS px and a localized title long enough to wrap
- **WHEN** the page is rendered and then scrolled
- **THEN** one focusable-by-script h1 in the title bar shows the full title over as many lines as needed
- **AND** the title bar moves with the page and the bottom bar remains at the viewport edge
- **AND** the page has no horizontal scroll

#### Scenario: web-client/R36-S23 A short phone viewport keeps all Profile actions reachable
- **GIVEN** a signed-in teacher with a 200-character name and a short viewport below 64rem
- **WHEN** the Profile menu opens, and the user navigates to its last item with the keyboard or scrolls inside it by touch
- **THEN** the menu's bounds stay inside the viewport inset and above the fixed bar
- **AND** the name, role, language options and Log out remain reachable in the scrollable menu
- **AND** Escape restores focus to the Profile button

#### Scenario: web-client/R36-S24 Fixed navigation leaves the last page control accessible
- **GIVEN** a long Teachers list or Profile form below 64rem whose last control starts below or behind the fixed bar
- **WHEN** the user reaches that control with Tab and, in a separate run, by scrolling to the end
- **THEN** the scroll container reserves at least the occupied bar height through scroll padding, including any exposed bottom safe-area inset
- **AND** the entire control is visible above the bar and can be activated
- **AND** continuing with Tab from the last page control reaches the role links in their order and then Profile, which is the last control in the page's sequential focus order

#### Scenario: web-client/R36-S25 Keyboard focus and the current marker remain distinct
- **GIVEN** the current role link or the current Profile trigger, in separate runs for phone and desktop
- **WHEN** the user reaches it with the keyboard
- **THEN** there is a visible gap between the focus outline and current marker
- **AND** the current marker remains fully visible

#### Scenario: web-client/R36-S26 Phone press gives visible feedback without sticky hover
- **GIVEN** the role links (for the teacher Courses and Students, for the student Home and Teachers) and Profile menu button in the narrow layout with a touch primary input, and the desktop role links and closed Profile button in separate runs
- **WHEN** the user holds a press on one control and then releases, with a run that requests reduced motion
- **THEN** the narrow pressed control's computed fill resolves to `--color-tabbar-pressed` (`#c5d7e0`) while held, with no layout shift, and only the pressed role link takes it: pressing Courses does not fill Students (nor the student's Home link the Teachers link), and the other link keeps its resting or current look
- **AND** the held desktop role link and closed Profile button retain the existing `--color-neutral-background` fill
- **AND** the current marker remains visible where present and the control uses its appropriate resting, current, open or pointer hover appearance on release, with no retained hover fill after touch
- **AND** with reduced motion the feedback is immediate

#### Scenario: web-client/R36-S27 Signed-in navigation appears only on signed-in pages
- **GIVEN** a viewport below 64rem, and for `/join` also one at 64rem and wider
- **WHEN** the login page, set-password page, the not-found page for an anonymous user, startup loading or startup error is shown, or `/join` is opened by an anonymous visitor or a signed-in student, teacher or admin
- **THEN** the phone title and tab bars are absent
- **AND** the public login and set-password pages still have their own titles and interface language selects, in the band (R43)
- **AND** the not-found page for a signed-in user is not in this list: it is a signed-in page with the title and tab bars (R44-S1)
- **AND** the public join page `/join` shows no rail, title bar, tab bar or Profile menu, below 64rem and also at 64rem and wider, for an anonymous visitor and for a signed-in student, teacher and admin, and its band keeps the interface language select (R20)

#### Scenario: web-client/R36-S28 A link to the same path with a different query focuses the h1
- **GIVEN** a logged-in admin on `/admin?page=3` reached by the pager, with focus on the pager's Next button
- **WHEN** the admin activates the rail link "Teachers", which opens `/admin`
- **THEN** the page's h1 is focused, as for any other view change, and the page shows page 1
- **AND** a pager press from that page, which changes only the query string, leaves focus on the pager button

#### Scenario: web-client/R36-S29 The student's two role links are current on their own routes
- **GIVEN** a logged-in student, in a run below 64rem and a run at 64rem and wider, and in separate runs in English and Russian at 1024 CSS px
- **WHEN** `/student` is shown, then `/student/courses/<id>`, then `/student/teachers`, then `/profile`
- **THEN** on `/student` the Home link has `aria-current="page"` and the Teachers link and the Profile button have none
- **AND** on `/student/courses/<id>` the Home link is the one current link and has `aria-current="page"`, and the Teachers link and the Profile button have none
- **AND** on `/student/teachers` the Teachers link has `aria-current="page"` and the Home link and the Profile button have none, so never two role links are current at once
- **AND** on `/profile` the Profile button is current and the two role links are not
- **AND** the current link has its 3px accent bar at the top on phones and along the start edge on the rail, and in Russian at 1024 px the labels «Главная» and «Учителя» are complete, with no clipping and no horizontal page scroll
- **AND** activating the Teachers link from `/student` focuses the new page's h1 (the view-change rule above)

#### Scenario: web-client/R36-S30 A Log out in progress is shown busy and is not sent twice
- **GIVEN** a signed-in user with the logout request held, in separate runs below 64rem and at 64rem and wider, in `en` and in `ru`
- **WHEN** the user chooses "Log out", opens the Profile menu again and presses the item again, also after the viewport crossed 64rem
- **THEN** the item reads "Logging out…" (Russian «Выход…»), is dimmed, has `aria-disabled="true"` and `aria-busy="true"`, is not natively disabled and can still be focused with the arrow keys
- **AND** the press sends no second logout request, keeps the menu open and asks no "Discard changes?" question; two presses in quick succession also send one request
- **AND** Escape, Tab or a press outside close the menu without cancelling the request, and the other menu items work
- **AND** when the request then fails with the menu open, the item reads "Log out" again, the menu and focus stay, and the failure banner is shown
- **AND** when the user goes to `/join` or `/set-password` during the request and comes back without a reload, the item is still busy; if the request failed while that page was open, the item reads "Log out" and no failure banner is shown

#### Scenario: web-client/R36-S31 A failure after the view changed is shown where the user is
- **GIVEN** a teacher's logout request is held, in separate runs below 64rem and at 64rem and wider
- **WHEN** the teacher moves to another signed-in page (including lesson preview and student results), or the viewport crosses 64rem, and then the request fails
- **THEN** the failure banner is shown under the h1 of the page now open, and focus is not moved

#### Scenario: web-client/R36-S32 A change that keeps the path keeps the failure banner
- **GIVEN** the failed Log out banner is shown, and in a second run the logout request is held and fails afterwards
- **WHEN** the page replaces its own history entry (selecting an item or renaming a lesson), changes only its query string (a pager press), or Back or Forward moves between such states
- **THEN** the banner is shown, under the same h1

#### Scenario: web-client/R36-S33 The banner uses the language active when the request failed
- **GIVEN** the logout request is held and the UI language is `en`
- **WHEN** the user chooses "Русский" in the Profile menu and then the request fails
- **THEN** the banner shows the Russian text of `header.logoutError`
- **AND** a language chosen after the banner is shown does not change its text (R20-S7)
