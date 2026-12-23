## MODIFIED Requirements

### Requirement: R4 Markdown rendering

The shared content renderer SHALL turn a teacher's Markdown text into safe HTML: a fixed CommonMark and table subset, raw HTML as literal text, links only for `http` and `https` that open in a new tab and say so (others, and a link inside a kept link, shown as their label; one with no name dropped), images as alt text, headings from a level the caller gives, the content language on its root, text over a size cap as plain text, nothing for empty text, and no `tabindex` inside a link.

#### Scenario: web-content-items/R4-S1 The Markdown subset is rendered as elements
- **GIVEN** the renderer with the language `en`
- **WHEN** it renders text with a paragraph holding `**bold**`, `*italic*` and `` `code` ``, a bulleted list with a nested list, a numbered list, a block quote, a thematic break, a code block and a table with a header row and two body rows
- **THEN** the root holds `strong`, `em`, inline `code`, two lists with one nested, a `blockquote`, an `hr`, a `pre` with `code`, and a `table` with its `thead` and `tbody` rows and cells
- **AND** a line break inside a paragraph is a space, not a `br`

#### Scenario: web-content-items/R4-S2 Features outside the subset stay as text
- **GIVEN** the renderer
- **WHEN** it renders the text `~~old~~ and see https://example.com/page and "quoted" -- dash (c)`
- **THEN** the text shows exactly as written: no `del` or `s` element, no link for the bare address, and the quotes, dashes and `(c)` are not replaced by typographic characters

#### Scenario: web-content-items/R4-S3 A script tag in the text is shown as text and does not run
- **GIVEN** the renderer, and a `window.__injected` flag that is not set
- **WHEN** it renders the text `<script>window.__injected = true</script>` on its own line and inside a paragraph
- **THEN** the characters `<script>window.__injected = true</script>` are visible as text
- **AND** the root contains no `script` element, and `window.__injected` is still not set

#### Scenario: web-content-items/R4-S4 Raw HTML elements and event handlers are shown as text
- **GIVEN** the renderer
- **WHEN** it renders the text `<img src=x onerror="window.__injected = true">`, `<b>bold</b>`, `<a href="https://example.com" onclick="x()">x</a>`, `<iframe src="https://example.com"></iframe>` and `<style>body{display:none}</style>`
- **THEN** each of them is visible as literal text
- **AND** the root contains no `img`, `b`, `iframe`, `style` or `a` element created from that text, no element has an `onerror` or `onclick` attribute, and `window.__injected` is not set

#### Scenario: web-content-items/R4-S5 An http or https link opens in a new tab and says so
- **GIVEN** the renderer with the UI language `en`, and in a second run `ru`
- **WHEN** it renders `[the page](https://example.com/a?b=1)` and `[plain](http://example.com)`
- **THEN** each is one `a` element whose `href` is the given address, with `target="_blank"` and `rel="noopener noreferrer"`
- **AND** each link's accessible name is its label followed by "(opens in a new tab)" in `en` and "(откроется в новой вкладке)" in `ru`, the added words are not visible, and they sit in a span with `lang` set to the UI language, whatever the content language
- **AND** the link text is accent coloured and underlined at rest, and a visited link has the same colour

#### Scenario: web-content-items/R4-S6 A link with an unsafe scheme is dropped to its label
- **GIVEN** the renderer
- **WHEN** it renders links to `javascript:window.__injected=true`, `JaVaScRiPt:window.__injected=true`, `java&#115;cript:window.__injected=true`, `< javascript:window.__injected=true>` (a leading space inside angle brackets), `<java<TAB>script:window.__injected=true>` (a tab inside angle brackets), `vbscript:msgbox(1)`, `data:text/html,<b>x</b>`, `file:///etc/passwd`, `blob:https://example.com/x` and `//example.com/x`, each with a label, and a reference link `[r]` with the definition `[r]: javascript:window.__injected=true`
- **THEN** each label is shown as plain text with no `a` element and no `href`
- **AND** the address is not shown, the definition line shows nothing, and `window.__injected` is not set after the root is attached and its labels are activated
- **AND** the autolink `<javascript:window.__injected=true>` shows its address as plain text with no `a` element, and a destination with a tab and no angle brackets (`[x](java<TAB>script:window.__injected=true)`) is not a link and shows its source as literal text

#### Scenario: web-content-items/R4-S7 Relative and mail links are dropped to their label
- **GIVEN** the renderer
- **WHEN** it renders `[a](/teacher/courses)`, `[b](page.html)`, `[c](#top)` and `[d](mailto:someone@example.com)`
- **THEN** the labels "a", "b", "c" and "d" are shown as plain text with no `a` element and no address

#### Scenario: web-content-items/R4-S8 An image is shown as its alt text
- **GIVEN** the renderer
- **WHEN** it renders `![a cat on a mat](https://example.com/cat.png)`, `![](https://example.com/empty.png)`, `![x](data:image/png;base64,AAAA)`, `![a *b* [l](javascript:x) c](https://example.com/u.png)`, `![Tom &amp; Jerry](https://example.com/t.png)`, `![costs \$5](https://example.com/c.png)`, `![area $x^2$](i.png)`, `![$x$](i.png)`, `![$$a$$](i.png)` and the three lines `![see`, `$$a$$`, `](i.png)`
- **THEN** the root shows "a cat on a mat", "x", "a b l c", "Tom & Jerry" and "costs $5" as plain text (not `![x](...)` and not the address) and shows nothing for the empty alt text
- **AND** a formula in an image alt on one line is left out of the shown text: `![area $x^2$](i.png)` shows "area ", and `![$x$](i.png)` and `![$$a$$](i.png)` show nothing, with no formula drawn and no dollar sign
- **AND** a `$$` line inside an alt wins as a block, as R4-S16 and R5-S27 say for links and emphasis: the three lines give the text `![see`, a display formula group with the source `a` and the text `](i.png)`
- **AND** the root contains no `img`, `em` or `a` element and makes no request for any of the image addresses

#### Scenario: web-content-items/R4-S9 Heading levels follow the level given by the caller
- **GIVEN** the renderer with a heading level of 3
- **WHEN** it renders the text `# One`, `## Two` and `###### Six`, and in a second run the text `### Three` and `# Four`, and in a third run with a heading level of 5 the text `# One`, `## Two` and `### Three`
- **THEN** in the first run "One" is an `h3`, "Two" is an `h4` and "Six" is an `h5` (level 6 would be `h8`, capped at `h6`, and then limited to one level deeper than "Two")
- **AND** in the second run "Three" is an `h3`, because the first heading is at most the given level, and "Four" is an `h3`
- **AND** in the third run "One" is an `h5`, "Two" is an `h6` and "Three" is an `h6`
- **AND** no heading is more than one level deeper than the heading before it in the same text, none is deeper than `h6`, and no heading has an `id` attribute

#### Scenario: web-content-items/R4-S10 Empty text renders nothing
- **GIVEN** the renderer
- **WHEN** it renders the empty text, a text of spaces and line breaks, and a text that gives no output
- **THEN** the root has no child node and no placeholder text, and in a browser it has a height of zero

#### Scenario: web-content-items/R4-S11 The root carries the content language
- **GIVEN** the UI language `en` and the renderer given the content language `ru`, and in a second run the UI language `ru` and the content language `ru`
- **WHEN** the renderer shows any text
- **THEN** the root has `lang="ru"` in both runs, and the same text rendered with the content language `en` has `lang="en"`
- **AND** the content language is a required input: the renderer has no default and does not read it from the UI language

#### Scenario: web-content-items/R4-S12 Russian text is rendered the same way
- **GIVEN** the renderer with the content language `ru`
- **WHEN** it renders `## Времена глагола`, a paragraph with **жирный** и *курсив*, a list, a table with Cyrillic cells and a link `[справка](https://example.com)`
- **THEN** the root shows the elements of R4-S1 with the Cyrillic text intact
- **AND** the link carries the Russian hint "(откроется в новой вкладке)" in a span with `lang="ru"` when the UI language is `ru`, and the English hint in a span with `lang="en"` when the UI language is `en`

#### Scenario: web-content-items/R4-S13 Deeply nested text does not hang or crash
- **GIVEN** the renderer, whose Markdown parser allows 20 levels of nesting
- **WHEN** it renders the text `first`, a blank line, 500 nested block quote markers (`> > > ...`) followed by `tail text`, a blank line and `last`, and the same with 500 nested list levels in place of the quotes
- **THEN** it returns without throwing and within one second
- **AND** for the quotes the nesting stops at 20 nested block quotes (the innermost empty), the text that followed the markers is dropped, and "first" and "last" render as paragraphs
- **AND** for the lists the nesting stops within the bounds (at most 10 nested lists; a list level counts as two), "first" renders as a paragraph, and everything after the limit is dropped, "last" included

#### Scenario: web-content-items/R4-S14 Table alignment markers become classes, not styles
- **GIVEN** the renderer, under the Content Security Policy of the running stack in a browser
- **WHEN** it renders a table whose delimiter row is `|:--|--:|:-:|--|`
- **THEN** the Markdown HTML holds no `style` attribute, and the cells of the first, second and third column carry an alignment class (start, end and centre) and the fourth none
- **AND** in a browser the cells are aligned to the start, the end and the centre, and the browser reports no Content Security Policy violation and no console error

#### Scenario: web-content-items/R4-S15 Text over the size cap is shown as plain text
- **GIVEN** the renderer
- **WHEN** it renders a text of exactly 100000 characters that begins `**bold** $x$` and a text of 100001 characters that begins the same
- **THEN** the first is rendered as Markdown, with a `strong` element and a formula
- **AND** the second is shown as one `p` whose `textContent` equals the input, carrying the plain-text class (`white-space: pre-wrap`) and no `br`, with no `strong`, no formula and no link, and it returns without throwing and within one second
- **AND** in a browser the lines of that text are kept (computed `white-space` is `pre-wrap`)
- **AND** the Markdown step (the text to the HTML string, without drawing the formulas), run in Node, returns for a text of 100000 characters made of `[$1` repeated within 300 ms (the best of three runs after a warm-up), with no formula placeholder

#### Scenario: web-content-items/R4-S16 A link whose label holds a `$$` formula stays a link with an inline formula
- **GIVEN** the renderer with the UI language `en`
- **WHEN** it renders `Before.`, a blank line, `[$$\frac{a}{b}$$](https://example.com)`, a blank line and `After.`; the text `See [the proof $$a$$ here](https://example.com).`; the text `Read the gypsy jug [proof that $$\frac{a}{b}$$ holds](https://example.com) Ёлка Йод now.`; and the text `[the $a$ link](https://example.com)`; and in a second run the three lines `[see`, `$$a$$` and `here](https://example.com)` (a `$$` line inside a link label that spans lines)
- **THEN** each text of the first run holds exactly one `a` element, its `href` is `https://example.com`, and its label, its formula and the "(opens in a new tab)" hint of R4-S5 are inside it
- **AND** each formula is drawn inline as R5-S26 says (no KaTeX display element, and the inline wrapper carries no `tabindex` attribute inside a link, as R4-S19 says), and no text of the first run holds an element with `role="group"`, so the link is the only tab stop
- **AND** in a browser at 1280 px the link is inline: the paragraph of the third text is a single line, with "Read the gypsy jug proof that", the formula, "holds Ёлка Йод now." on it
- **AND** in a browser the formula inside each link carries a rule under it as wide as the formula's wrapper (not the link or the column), `--border-width` thick and in the link's text colour, and the link's text keeps its underline
- **AND** with the link focused by Tab it shows the global focus ring
- **AND** in the second run the `$$a$$` line is a display formula in its own group that interrupts the paragraph (R5-S14): the block wins, there is no `a` element, and the lines before and after it show as text with their link markers, `[see` and `here](https://example.com)`, the address included

#### Scenario: web-content-items/R4-S17 A link inside a kept link is shown as its label
- **GIVEN** the renderer
- **WHEN** it renders `[see <https://b.com> here](https://a.com)`
- **THEN** there is exactly one `a` element, its `href` is `https://a.com`, and no `a` element sits inside another
- **AND** the whole label "see https://b.com here" and the "(opens in a new tab)" hint are inside that one link (the inner address shows as plain text)

#### Scenario: web-content-items/R4-S18 A link with no name is dropped
- **GIVEN** the renderer with the UI language `en`
- **WHEN** it renders one paragraph that holds `Before`, the links `[](https://a.com)`, `[![](i.png)](https://a.com)` (an image with an empty alt), `[ ](https://a.com)`, `[&nbsp;](https://a.com)`, `[&#8203;](https://a.com)`, `[*![](i.png)*](https://a.com)` (an empty emphasis), `` [` `](https://a.com) `` (a code span of one space), `[![ ](i.png)](https://a.com)` (an alt of one space), a label that is only a line break (`[` ends one line, `](https://a.com)` starts the next) and `[![$x$](i.png)](https://d.com)` (a formula inside an image alt), and `after`; and in a second run `[![a cat](i.png)](https://b.com)`, `[$x$](https://c.com)` and `[a&#8203;](https://e.com)`
- **THEN** the first run holds no `a` element, no "(opens in a new tab)" hint, no `img` element and no element that Tab can reach, the address is not shown, and "Before" and "after" show
- **AND** what a dropped link's label held stays in place as plain content (its white space and invisible characters, an empty `em`, a `code` element of one space), and nothing is added in place of the link
- **AND** a link has a name only when its label, as rendered, shows a drawn formula or text: a character of literal text, escapes and entities, code span content, image alt or line breaks that matches neither `\s` nor `\p{Default_Ignorable_Code_Point}` (ECMAScript regular expression, `u` flag); a formula inside an image alt is not drawn (the alt text drops it), so it is no name
- **AND** in the second run each link stays one `a` element with its hint: an image alt with visible text, a drawn formula and visible text beside an invisible character are names

#### Scenario: web-content-items/R4-S19 No element inside a link has a tabindex
- **GIVEN** the renderer with the UI language `en`
- **WHEN** it renders `[$a$](https://example.com)`, `[$$\frac{a}{b}$$](https://example.com)`, `[the $a$ link](https://example.com)` and the plain text `A $a$ formula.`, and in a second run, in a column narrower than the formula, `[$$x_1 + x_2 + x_3 + x_4 + x_5 + x_6 + x_7 + x_8 + x_9 + x_{10} + x_{11} + x_{12}$$](https://example.com)`
- **THEN** no `a` element of the first run holds a descendant with a `tabindex` attribute, with `role="group"` or with an `aria-label`, whether the formula is wide or not
- **AND** the inline wrapper of the plain text keeps `tabindex="-1"` as R5-S26 says
- **AND** in the second run the link is reached by Tab with the global focus ring, and the formula is not clipped: the part beyond the column can be scrolled to (a browser may add its own tab stop after the link for it; the renderer adds none)

### Requirement: R6 Reading layout and overflow

The shared content renderer SHALL lay out its text for reading from the design tokens, with code in a monospace system font. Every table, code block and display formula SHALL sit in a keyboard-reachable scroll region named in the UI language, with a cue on a side that has more content. At 360 px wide the page SHALL not scroll sideways, whatever is wide; the wide part scrolls in its region, table cells keep their words, and KaTeX fonts load only from the application's own domain.

#### Scenario: web-content-items/R6-S1 Prose uses the reading typography
- **GIVEN** the renderer shown in a page of 1280 px, with a heading `# Title`, a paragraph, a list, a block quote and a link
- **WHEN** the page is measured
- **THEN** paragraph text has the reading text size and reading line height of the design tokens, and the root is at most the reading width wide
- **AND** text is left aligned, not justified, a heading of level 1 or 2 has the large text size and weight 600, a heading of level 3 to 6 has the reading size and weight 600, and the link is underlined
- **AND** the block quote has a rule on its start side in the tree guide colour and no accent bar

#### Scenario: web-content-items/R6-S2 Code uses the body font
- **GIVEN** the renderer in a page of 1280 px with the UI language `en`
- **WHEN** it renders inline code and a code block, inline code inside a paragraph, a heading, a table cell and a link label, and one paragraph with inline code and one of the same text without it
- **THEN** inline code and the code block use the code font, a stack of system monospace fonts of which nothing is loaded from the network, at 0.9 of the size of the text around them, so that code in a heading, a cell and a link is 0.9 of that parent and never below the small text size
- **AND** the text of the code block is the size of the block (the 0.9 is not applied twice), and a paragraph with inline code is as high as one without
- **AND** both keep the sunken surface fill on a surface host (R6-S10 says the rest), a divider edge and the page radius
- **AND** the code block keeps its line breaks and spaces and does not wrap

#### Scenario: web-content-items/R6-S3 Tables, code blocks and display formulas are keyboard-reachable scroll regions
- **GIVEN** the renderer with the UI language `en`, and in a second run `ru`
- **WHEN** it renders a table, a code block and a display formula, and a user presses Tab through the content
- **THEN** each of the three sits in an element with `role="group"`, `tabindex="0"`, `overflow-x: auto` and an accessible name: "Table, scrolls sideways", "Code, scrolls sideways" and "Formula, scrolls sideways" in `en`, and "Таблица, прокручивается по горизонтали", "Код, прокручивается по горизонтали" and "Формула, прокручивается по горизонтали" in `ru`
- **AND** Tab reaches each region once, in the order of the text, and shows the focus ring on the region; the arrow keys scroll it
- **AND** an inline formula that fits its line has no tab stop; one wider than its line is R6-S8

#### Scenario: web-content-items/R6-S4 A wide table, code line and formula do not scroll the page at 360 px
- **GIVEN** a phone-sized screen of 360 px and the renderer showing a table of five columns with long Cyrillic cells (the last cell of the far, fifth column holds a link `[x](https://e.com)` and an inline formula `$y$`), a code line of 200 characters, a display formula wider than the screen and an unbreakable inline formula wider than the screen
- **WHEN** the page is shown
- **THEN** the page has no horizontal scrolling and no element outside a scroll region is wider than the screen
- **AND** the table, the code block, the display formula and the inline formula each scroll sideways inside their own region and show their whole content when scrolled
- **AND** the page is laid out at the phone's own width, not zoomed out

#### Scenario: web-content-items/R6-S5 Table cells keep their words whole
- **GIVEN** a phone-sized screen of 360 px and a table of five columns whose cells hold the words "Infinitive", "Прошедшее", "Причастие" and "Деепричастие"
- **WHEN** the table is shown
- **THEN** no cell breaks a word into parts, the table scrolls inside its region instead, and each cell is at least 8 characters wide
- **AND** the cells use `--text-base`, header cells have weight 600, and rows are separated by divider lines with no vertical lines

#### Scenario: web-content-items/R6-S6 KaTeX fonts come from the application's own domain only
- **GIVEN** the production build of the content renderer and a page that shows an inline and a display formula
- **WHEN** the page loads under the Content Security Policy of the running stack, in each browser project
- **THEN** every font the page requests is requested from the page's own origin, none is a `data:` address, and the browser reports no font violation
- **AND** the built style sheet holds no `data:` address for a KaTeX font, including the smallest font file

#### Scenario: web-content-items/R6-S7 A scroll region with more content shows a cue on that side
- **GIVEN** a page of 1280 px, and in a second run 360 px, with a table, a code block and a display formula each wider than its region, and one of each that fits
- **WHEN** a region is at rest, scrolled to the middle and scrolled to the end
- **THEN** at rest a region shows a cue on its end side only, in the middle on both sides, and at the end on its start side only; a region that fits shows none
- **AND** the cue is a fade from the tree guide colour to transparent, inside the region, behind its content, with no shadow and no transition, and it hides no text
- **AND** the focus ring of a focused region is the global ring, outside the region and unchanged, and the cue does not touch it
- **AND** the same holds at 360 px, where a table of five columns shows the cue on its cut edge

#### Scenario: web-content-items/R6-S8 An inline formula wider than its line is a keyboard-reachable scroll region
- **GIVEN** the renderer with the UI language `en`, and in a second run `ru`, and an inline formula wider than the column outside a link, one that fits, and one wider inside a link
- **WHEN** the content is shown and a user presses Tab
- **THEN** the wide formula outside a link has `role="group"`, `tabindex="0"` and the accessible name "Formula, scrolls sideways" (ru: "Формула, прокручивается по горизонтали"), is reached once by Tab, shows the global focus ring, and the arrow keys scroll it
- **AND** the formula that fits keeps `tabindex="-1"` and is no tab stop, and the wide one inside a link has none of these attributes (R4-S19)
- **AND** when the window is widened until the formula fits, the wide one loses `role`, `aria-label` and goes back to `tabindex="-1"`, without losing focus while it is focused
- **AND** the wide formula shows the cue of R6-S7 on its cut edge

#### Scenario: web-content-items/R6-S9 Table cells size to their content and wrap at a cap
- **GIVEN** a page of 360 px, and the renderer showing a table of five columns with short cells, a table of two columns that fits the region, and a table of two columns with one cell of about 190 characters of prose
- **WHEN** the tables are shown
- **THEN** the table of five columns keeps every cell on one line and scrolls in its region, showing the cue of R6-S7, and each row is one line high
- **AND** the table that fits fills its region
- **AND** the long cell wraps at no more than 30 characters of its font and is not truncated, so the table is not several times the width of the region
- **AND** the words of every cell stay whole (R6-S5)

#### Scenario: web-content-items/R6-S10 Inline code differs from its host
- **GIVEN** the renderer shown in the builder preview host, a sunken box, and in a second run in the student reading area, a white surface
- **WHEN** it renders a paragraph with inline code and a code block
- **THEN** on the sunken host the inline code has the surface fill, so it differs from the host fill, and on the surface host it has the sunken fill, in both cases with the divider edge
- **AND** the code block on the sunken host keeps its fill as before

#### Scenario: web-content-items/R6-S11 The focus ring of an ordered list item is clear of its marker
- **GIVEN** a page of 1280 px, and in a second run 360 px, with a numbered list whose items open with a display formula, a code block, a table and a link, and a list that runs to the item `10.`
- **WHEN** the first element of each of these items is focused
- **THEN** its focus ring is at least 2 px from the marker, at `1.` and at `10.`, and the marker does not move
- **AND** the text of an ordered item starts one adjacent space later than before, and a bulleted list is unchanged
- **AND** nested lists keep their block gap, and at 360 px the item text still fits without sideways scrolling of the page
