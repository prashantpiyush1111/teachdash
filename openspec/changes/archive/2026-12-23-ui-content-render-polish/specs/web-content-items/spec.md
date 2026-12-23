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
- **WHEN** it renders `[$a$](https://example.com)`, `[$$\frac{a}{b}$$](https://example.com)`, `[the $a$ link](https://example.com)` and the plain text `A $a$ formula.`, and in a second run, in a column narrower than the formula, `[$$\frac{a_{1} + a_{2} + a_{3} + a_{4} + a_{5} + a_{6} + a_{7} + a_{8} + a_{9} + a_{10} + a_{11} + a_{12} + a_{13} + a_{14} + a_{15} + a_{16} + a_{17} + a_{18}}{b_1 + b_2}$$](https://example.com)` (a fraction has no break point, so it does not wrap)
- **THEN** no `a` element of the first run holds a descendant with a `tabindex` attribute, with `role="group"` or with an `aria-label`, whether the formula is wide or not
- **AND** the inline wrapper of the plain text keeps `tabindex="-1"` as R5-S26 says
- **AND** in the second run the link is reached by Tab with the global focus ring, and the formula is not clipped: the part beyond the column can be scrolled to (a browser may add its own tab stop after the link for it; the renderer adds none)

### Requirement: R5 Formulas

The shared content renderer SHALL render `$...$` inline and `$$...$$` display formulas with bundled KaTeX under fixed delimiter rules and a length cap, `trust` off, expansion and size limits, no console warnings and no HTML string. A `$$...$$` formula SHALL be a display block only in the allowed places, with one block gap, and inline elsewhere. A formula that cannot be rendered SHALL show its TeX source in an error node named in the UI language, and the rest of the text SHALL still render.

#### Scenario: web-content-items/R5-S1 An inline formula is rendered inside a sentence
- **GIVEN** the renderer
- **WHEN** it renders `The root is $x = \frac{-b}{2a}$ here.`
- **THEN** the paragraph holds the text "The root is ", one KaTeX formula element with the fraction drawn, and the text " here."
- **AND** the formula is inline, not a block (in a browser it sits on the same line as the text around it, and the paragraph stays one line where it fits), and the TeX source is not shown as text

#### Scenario: web-content-items/R5-S2 A display formula on its own line between paragraphs is a block with the reference gap
- **GIVEN** the renderer with the UI language `en`, in a browser at 1280 px
- **WHEN** it renders `gypsy jug`, a blank line, `$$\frac{a}{b}$$`, a blank line and `Ёлка Йод`, and the text `$$E = mc^2$$`
- **THEN** each formula is a KaTeX display element in its own scroll group (`role="group"`, `tabindex="0"`, named "Formula, scrolls sideways"), centred (its centre is within 2 px of the centre of the column), and in the first text the paragraphs "gypsy jug" and "Ёлка Йод" are separate blocks above and below the group
- **AND** the gap from the group's box to the box of each neighbouring paragraph equals `--space-block` within 1 px; this is the reference gap, one rule for every allowed place of a display formula (R5-S14, R5-S17 to R5-S25 and R5-S33): the gap from the group's box to a neighbouring box is the larger of `--space-block` and that neighbour's own margin on the side facing the group (its computed style), within 1 px, with no other gap and no exception per place
- **AND** a box is an element's border box; text with no element of its own (an item of a tight list) is measured by the box of its lines
- **AND** the formula's ink is inside the group's box and not clipped, and with the group focused its focus ring is whole and lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from every neighbouring box
- **AND** no dollar sign is shown; a `$$` written anywhere else is drawn inline (R4-S16, R5-S26 to R5-S30)

#### Scenario: web-content-items/R5-S3 Dollar signs that are not formulas stay text
- **GIVEN** the renderer
- **WHEN** it renders `It costs $5 and $10 today.`, `Pay \$5 or \$10.`, `$ x $`, `$a\\$` (the closing dollar sign follows an escaped backslash), a code span `` `$x$` `` and a code block holding `$x$`
- **THEN** the first text shows exactly as written, the second shows "Pay $5 or $10." with no formula, and `$ x $` shows as written, and `$a\\$` shows `$a\$` (markdown-it turns the escaped backslash into one backslash) with no formula
- **AND** the code span and the code block show `$x$` as code and no KaTeX element is created for any of them

#### Scenario: web-content-items/R5-S4 An inline formula does not cross a line break
- **GIVEN** the renderer
- **WHEN** it renders the text of two lines `a $x +` and `y$ b` in one paragraph
- **THEN** the paragraph shows "a $x + y$ b" as text with no formula

#### Scenario: web-content-items/R5-S5 Formulas are drawn without HTML strings
- **GIVEN** the renderer, and a spy on `katex.renderToString`
- **WHEN** it renders text with an inline and a display formula
- **THEN** the formulas are drawn by `katex.render` into placeholder elements that the Markdown output carries with the TeX source as text, and `katex.renderToString` is not called
- **AND** the Markdown HTML string given to the page, with a table that has alignment markers, holds no KaTeX markup and no `style` attribute; this is a statement about that string only

#### Scenario: web-content-items/R5-S6 Untrusted commands create no link, image or attribute
- **GIVEN** the renderer, and a `window.__injected` flag that is not set
- **WHEN** it renders `$\href{javascript:window.__injected=true}{click}$`, `$\url{https://example.com}$`, `$\includegraphics{https://example.com/x.png}$`, `$\htmlClass{x}{a}$`, `$\htmlId{x}{a}$`, `$\htmlStyle{color:red}{a}$` and `$\htmlData{k=v}{a}$`
- **THEN** each formula shows the error node of R5-S9 with its TeX source as text, the argument is not dropped silently, and the root contains no `a` element, no `img` element, no `href`, no element with `class="x"`, none with `id="x"`, none with a `data-k` attribute and none whose `style` holds `color:red`
- **AND** `window.__injected` is not set after each formula is activated

#### Scenario: web-content-items/R5-S7 A self-recursive macro stops at the expansion limit
- **GIVEN** the renderer
- **WHEN** it renders `$\def\a{\a\a}\a$` and `$\def\a{\a}\a$`
- **THEN** each formula returns within one second with the error node of R5-S9 holding the TeX source, and the text after it renders normally
- **AND** the page does not hang, and no expansion beyond 100 is made

#### Scenario: web-content-items/R5-S8 A huge size is limited
- **GIVEN** the renderer
- **WHEN** it renders `$\rule{1000em}{1em}$` and `$\hspace{1000em}x$`
- **THEN** the drawn width of the rule and the drawn width of the space, each measured in a browser, is at most 10em of the formula's font size
- **AND** the formula does not widen the page

#### Scenario: web-content-items/R5-S9 A broken formula shows its source in an error node
- **GIVEN** the renderer with the UI language `en`, and in a second run `ru`
- **WHEN** it renders `Before $\frac{1}{$ and $\fraq{1}{2}$ after.`
- **THEN** each broken formula is an error node holding the TeX source as text (`\frac{1}{` and `\fraq{1}{2}`), with a visually hidden prefix "Formula error:" in `en` and "Ошибка в формуле:" in `ru`
- **AND** the error node has no `title` attribute, is shown with a wavy underline and the danger text colour, and the text "Before", "and" and "after." around it renders normally
- **AND** the renderer throws nothing, whatever error the formula raises, the error node is built with text nodes and not with HTML, and a source such as `$<img src=x onerror=1>$` is a formula that shows as text with no `img` element

#### Scenario: web-content-items/R5-S10 KaTeX logs no console warnings
- **GIVEN** the renderer and a spy on `console.warn` and `console.error`
- **WHEN** it renders `$\text{скорость}$`, `$é$`, `$\htmlClass{x}{a}$` and `$x_a_b$`
- **THEN** no call is made to `console.warn` and none to `console.error`, and the refused `\htmlClass` formula shows its error node without a console message

#### Scenario: web-content-items/R5-S11 Cyrillic text inside a formula is rendered
- **GIVEN** the renderer with the content language `ru`
- **WHEN** it renders `$v = \frac{\text{путь}}{\text{время}}$`
- **THEN** the formula shows the words "путь" and "время" as text inside the fraction, and no error node
- **AND** the words inside `\text{}` use the body font of the page, not a serif fallback

#### Scenario: web-content-items/R5-S12 KaTeX comes from the application's own files
- **GIVEN** the application build output and a page that shows a formula
- **WHEN** the build is inspected and the page loads
- **THEN** the build holds the KaTeX code, style sheet and fonts, and every request the page makes for them goes to the application's own domain
- **AND** no request goes to another host

#### Scenario: web-content-items/R5-S13 An error that is not a parse error is caught per formula
- **GIVEN** the renderer, with `katex.render` made to throw a `RangeError` ("Maximum call stack size exceeded") for the formula `$x^{x^{x}}$` only
- **WHEN** it renders `Before $x^{x^{x}}$ and $y$ after`
- **THEN** the first formula is the error node of R5-S9 holding its TeX source, the formula `$y$` is drawn, and "Before", "and" and "after" render normally
- **AND** the renderer throws nothing, and a formula of 990 nested brace pairs (a source under the cap of R5-S15) renders without throwing and within one second, as a drawn formula or as the error node

#### Scenario: web-content-items/R5-S14 A display formula may span lines, interrupt a paragraph and hold lines that look like block syntax
- **GIVEN** the renderer, in a browser at 1280 px for the gaps
- **WHEN** it renders the five lines `before`, `$$`, `E = mc^2`, `$$` and `after` with no blank line between them; in a second run the six lines `$$`, `- a`, `+ b`, `> c`, `x`, `$$`; in a third run the four lines `$$`, `# d`, `x`, `$$`; in a fourth run the lines `$$`, a blank line, `E = mc^2`, a blank line and `$$`; in a fifth run the six lines `before`, `$$\begin{aligned}`, `a &= b \\`, `- c &= d`, `\end{aligned}$$` and `after` with no blank line between them; and in a sixth run the three lines `$$a +`, `+ b`, `$$`, and as another text the three lines `$$`, `> a +`, `b$$`; and in a seventh run the three lines `$$`, `a` and `b $$c$$`
- **THEN** the first run gives the paragraph "before", one display formula drawn from `E = mc^2` in its own group, and the paragraph "after", with the reference gap of R5-S2 between the group and each paragraph, and no dollar sign is shown
- **AND** the second run gives one display formula in its own group whose TeX source is the four lines `- a`, `+ b`, `> c` and `x`, and the root holds no list and no block quote
- **AND** the third run gives one display formula group whose TeX source is `# d` and `x` (KaTeX refuses a bare `#`, so the group holds the error node of R5-S9 with that source), and the root holds no heading
- **AND** in the fourth run no formula is drawn and the dollar signs show as text, and an inline `$...$` formula still does not cross a line break (R5-S4)
- **AND** the fifth run gives the paragraph "before", one display formula in its own group whose TeX source is the four lines `\begin{aligned}`, `a &= b \\`, `- c &= d` and `\end{aligned}`, and the paragraph "after", with the reference gap of R5-S2 between the group and each paragraph; the root holds no list and no dollar sign is shown (a `$$` line may hold source: the opening `$$` starts its line and the closing `$$` ends its line. A `$$` counts as a delimiter only with an even number of backslashes, none included, right before it. A later line that starts with `$$` closes the block only when it holds nothing but `$$` and trailing spaces or tabs, and any other such line stops the search with no block (R5-S31); a later line that does not start with `$$` closes the block when it ends with a counting `$$`, and is formula text otherwise)
- **AND** each text of the sixth run gives one display formula in its own group, whose TeX source is the lines `a +` and `+ b`, and the lines `> a +` and `b`, and the root holds no list and no block quote
- **AND** the seventh run gives one display formula group whose TeX source is `a` and `b $$c` (the last line does not start with `$$`, so it closes the block; KaTeX refuses the `$$` inside, so the group holds the error node of R5-S9)

#### Scenario: web-content-items/R5-S15 A formula over the length cap stays text
- **GIVEN** the renderer
- **WHEN** it renders an inline formula `$...$` whose TeX source is exactly 2000 characters and one of 2001 characters, each in a sentence; a display formula `$$...$$` of each length on a line of its own between blank lines; a `$$...$$` formula of each length in a sentence; and, padded with white space, `$$ <source> $$` on a line of its own, `a $$ <source> $$ b`, the three lines `$$`, `<source>`, `$$`, and `a $$`, `<source>`, `$$ b` on three lines, each with a source of 2000 and of 2001 characters
- **THEN** the length is that of the TeX source with the white space around it removed, the same on a line of its own and in a sentence
- **AND** the formulas of 2000 characters are drawn: those on lines of their own as display formulas in their groups, those in sentences inline
- **AND** the 2001-character sources show as text with their dollar signs, with no formula and no group
- **AND** the text around them renders normally, and each text returns without throwing and within one second
- **AND** the Markdown step (the text to the HTML string, without drawing the formulas), run in Node, returns for a text of 100000 characters made of `$1` repeated within 300 ms (the best of three runs after a warm-up), with no formula placeholder

#### Scenario: web-content-items/R5-S16 A macro defined in one formula does not reach another
- **GIVEN** the renderer
- **WHEN** it renders `$\gdef\q{1}$` and then `$\q$` in the same text, and `$\q$` alone in a second render
- **THEN** the first formula is drawn, and each `$\q$` shows the error node of R5-S9 with its TeX source (the control sequence is undefined)

#### Scenario: web-content-items/R5-S17 A display formula at the start or the end of the content
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders the text `$$\frac{a}{b}$$` alone; `$$\frac{a}{b}$$`, a blank line and `gypsy jug`; `gypsy jug`, a blank line and `$$\frac{a}{b}$$`; and, each as the whole text, `- $$\frac{a}{b}$$` and `> $$\frac{a}{b}$$`
- **THEN** each formula is a display formula in its own group, and the gap between a group and a neighbouring paragraph is the reference gap of R5-S2
- **AND** a group that is the first top-level block starts at the root's top edge, and one that is the last top-level block ends at the root's bottom edge
- **AND** for the list and the block quote no margin escapes the root: the root's box starts and ends at the host's content edges, and the space around the group stays inside the root

#### Scenario: web-content-items/R5-S18 A display formula next to a heading
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `## Ёлка Йод`, a blank line, `$$\frac{a}{b}$$`, a blank line, `## Gypsy jug`, a blank line and `gypsy jug`
- **THEN** the formula is a display formula in its own group between the two headings
- **AND** the gap from the box of "Ёлка Йод" to the group and the gap from the group to the box of "Gypsy jug" are each the reference gap of R5-S2 within 1 px: `--space-block` above the group (the heading's own bottom margin, `--space-group`, is smaller) and `--space-section` below it (the heading's own top margin is larger)

#### Scenario: web-content-items/R5-S19 A display formula next to a code block, a table or a thematic break
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders, separated by blank lines, `gypsy jug`, `$$\frac{a}{b}$$`, a fenced code block holding `gypsy jug`, `$$\frac{a}{b}$$`, the table `| Ёлка | Йод |`, `|---|---|`, `| a | b |`, `$$\frac{a}{b}$$`, the thematic break `---` and `$$\frac{a}{b}$$`; and in a second run the tight list whose first item is `- $$\frac{a}{b}$$` followed, indented by two spaces, by a fenced code block (a line of three backticks, `gypsy jug`, a line of three backticks), and whose second item is `- Ёлка Йод`
- **THEN** the gap between a group and a code region or a table region, in either order, is the reference gap of R5-S2 within 1 px, box to box, and so is the gap between a group and the thematic break, which there is the rule's own margin `--space-section` (larger than `--space-block`)
- **AND** in the second run the code region starts the reference gap below the group's box, so the two do not overlap, and the focused group's ring touches no part of the code region

#### Scenario: web-content-items/R5-S20 Two display formulas in a row
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `gypsy jug`, a blank line, `$$a$$` and `$$b$$` on two lines with no blank line between them, a blank line, `$$c$$`, a blank line and `Ёлка Йод`
- **THEN** there are three display formulas, each in its own group, in the order of the text
- **AND** the gap between two consecutive groups is the reference gap of R5-S2 within 1 px, with or without a blank line between them, and a focused group's ring lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from the other group's box

#### Scenario: web-content-items/R5-S21 A display formula as a block of a list item
- **GIVEN** the renderer with the content language `ru`, in a browser at 1280 px
- **WHEN** it renders the tight list `1. gypsy jug`, `2. $$\frac{a}{b}$$`, `3. Ёлка Йод`; the loose list `- gypsy jug`, a blank line, `- $$\frac{a}{b}$$`, a blank line, `- Ёлка Йод`; the tight list `- $$\frac{a}{b}$$`, `  gypsy jug`, `- Ёлка Йод` (the formula first in its item, then text); the tight list `- gypsy jug`, `  $$\frac{a}{b}$$`, `  Ёлка Йод` (the formula between the item's text lines); and the tight list `- gypsy jug`, `  $$\frac{a}{b}$$`, `- Ёлка Йод` (the formula last in its item)
- **THEN** each formula is a display formula in its own group inside its `li`, and the `li` keeps its marker (`display: list-item`)
- **AND** the gap from the group's box to each neighbouring box (the previous item, the item's own text and the next item, whichever are there) is the reference gap of R5-S2 within 1 px, in the tight and the loose list alike, while two neighbouring items with no formula between them stay `--space-adjacent` apart
- **AND** with the group focused its ring lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from those boxes, so it touches no descender of "gypsy jug" and no mark over Ё or Й

#### Scenario: web-content-items/R5-S22 A display formula followed by a nested list in the same item
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `- gypsy jug`, `- $$\frac{a}{b}$$`, `  - Ёлка Йод`, `- three`; the text `- $$a$$`, `  - gypsy jug`; the text `- $$a$$`, a blank line, `  - Ёлка`; and the text `- $$a$$`, `  1. gypsy jug`
- **THEN** each formula is a display formula in its own group, and the nested list is in the same `li` below it
- **AND** the gap from the group's box to the nested list's first item is the reference gap of R5-S2 within 1 px (the nested list's own top gap does not add to it), and in the first text the gap from "gypsy jug" above to the group is the reference gap too
- **AND** with the group focused its ring touches no glyph of the nested item (it lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from that item's box)

#### Scenario: web-content-items/R5-S23 A display formula as the first block of a nested item
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `- gypsy jug`, a blank line, `  - $$a$$`, `- Ёлка Йод` (a loose parent item), and `- gypsy jug`, `  - $$a$$`, `- Ёлка Йод` (a tight parent item)
- **THEN** each formula is a display formula in its own group, first in the nested item
- **AND** under both parents the gap from the box of the parent's text "gypsy jug" to the group is the reference gap of R5-S2 within 1 px, never the parent's paragraph gap plus the nested list's gap, and the gap from the group to the item "Ёлка Йод" is the reference gap too

#### Scenario: web-content-items/R5-S24 A display formula that ends a list, followed by a paragraph
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `- gypsy jug`, `- $$\frac{a}{b}$$`, a blank line and `Ёлка Йод`
- **THEN** the formula is a display formula in its own group in the last item, and "Ёлка Йод" is a paragraph after the list
- **AND** the gap from the group's box to the paragraph's box is the reference gap of R5-S2 within 1 px (the list's own bottom gap does not add to it)

#### Scenario: web-content-items/R5-S25 A display formula in a block quote
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `gypsy jug`, a blank line, `> $$\frac{a}{b}$$`, `> Ёлка Йод` (the formula first in the quote), and `> gypsy jug`, `> $$\frac{a}{b}$$`, `> Ёлка Йод` (the formula between two paragraphs of the quote)
- **THEN** each formula is a display formula in its own group inside the `blockquote`
- **AND** the gap from the group's box to each neighbouring paragraph, inside or outside the quote, is the reference gap of R5-S2 within 1 px, and the quote's start-side rule runs alongside the group

#### Scenario: web-content-items/R5-S26 A `$$` formula inside paragraph text is drawn inline
- **GIVEN** the renderer
- **WHEN** it renders `Before $$a^2 + b^2 = c^2$$ after`, `gypsy $$\frac{a}{b}$$ jug`, and the two lines `a $$x +` and `y$$ b` in one paragraph
- **THEN** each text is one paragraph that holds its text before and after and one formula drawn as an inline formula exactly as a `$...$` formula is (R5-S1): KaTeX in text style with no display element, in the inline wrapper, which while the formula fits its line has `tabindex="-1"`, no `role` and no tab stop (a formula wider than its line is R6-S8)
- **AND** no dollar sign is shown, and in a browser at 1280 px each formula sits on the same line as the text around it and the paragraph is a single line

#### Scenario: web-content-items/R5-S27 A `$$` formula inside emphasis is drawn inline
- **GIVEN** the renderer
- **WHEN** it renders `**gypsy $$\frac{a}{b}$$ jug**`, `*$$\frac{a}{b}$$*` and `x **$$a$$** y`; and in a second run the three lines `**gypsy`, `$$a$$` and `jug**` (a `$$` line inside emphasis that spans lines)
- **THEN** each formula of the first run is drawn inline as R5-S26 says, inside its `strong` or `em` element, with no element with `role="group"` (these formulas fit their line; a wider one is R6-S8)
- **AND** in the second run the `$$a$$` line is a display formula in its own group that interrupts the paragraph (R5-S14): the block wins, there is no `strong` element, and the lines before and after it show as text with their asterisks, `**gypsy` and `jug**`

#### Scenario: web-content-items/R5-S28 A `$$` formula inside a heading is drawn inline
- **GIVEN** the renderer
- **WHEN** it renders `## Area $$\frac{a}{b}$$ of Ёлка` and `## $$a$$`
- **THEN** each text is one heading that holds its formula drawn inline as R5-S26 says, with no element with `role="group"` (the formula fits its line; a wider one is R6-S8)

#### Scenario: web-content-items/R5-S29 A `$$` formula inside a table cell is drawn inline
- **GIVEN** the renderer
- **WHEN** it renders the table `| Ёлка | $$\frac{a}{b}$$ |`, `|---|---|`, `| gypsy | jug |`
- **THEN** the second header cell holds the formula drawn inline as R5-S26 says, and, while the formula fits its line, the table's scroll region is the only element with `role="group"` (a wider one is R6-S8)

#### Scenario: web-content-items/R5-S30 A line that starts with `$$` and has text after the closing `$$` is a paragraph
- **GIVEN** the renderer
- **WHEN** it renders `$$\frac{a}{b}$$ gypsy jug` and `$$a$$ $$b$$`; the three lines `$$\begin{aligned}`, `a &= b`, `\end{aligned}$$ (1)`; and the three lines `$$`, `a`, `$$ (1)`
- **THEN** each text is one paragraph whose formulas are drawn inline as R5-S26 says, with the text after the first formula kept (" gypsy jug" in the first text, " (1)" in the third and the fourth), and, while the formulas fit their line, no element with `role="group"` (a wider one is R6-S8): the closing `$$` of a block must end its line

#### Scenario: web-content-items/R5-S31 A `$$` that does not make a formula stays text
- **GIVEN** the renderer
- **WHEN** it renders `$$\frac{a}{b}`, `gypsy jug`, a blank line, `Ёлка Йод`, a blank line and `$$c$$` (an unclosed `$$`, then a formula); the text `$$ $$`; the two lines `$$` and `$$`; the line `    $$a$$` (indented four spaces); and the lines `$$\begin{aligned}`, `a &= b`, a blank line and `\end{aligned}$$` (source on both `$$` lines, a blank line inside); and, each as a whole text, the lines `$$`, `a`, `$$b$$`; the lines `$$a`, `b`, `$$c$$`; the lines `$$`, `a`, `$$$`; the lines `$$`, `a`, `$$$$`; the lines `$$`, `a`, `$$ $$`; and the lines `- $$x`, `- y$$`, `- z`
- **THEN** in the first text one paragraph shows `$$\frac{a}{b}` and `gypsy jug` as text, the dollar signs included, "Ёлка Йод" is a paragraph of its own, and `$$c$$` is a display formula in its own group: the unclosed `$$` takes no following text
- **AND** in the text with the blank line inside, the blank line ends the search: two paragraphs show `$$\begin{aligned}` with `a &= b`, and `\end{aligned}$$`, as text with their dollar signs, with no formula and no element with `role="group"`
- **AND** `$$ $$` and the two `$$` lines show their dollar signs as text, with no formula and no element with `role="group"` (no empty tab stop)
- **AND** the indented line is a code block that shows `$$a$$` as code, with no formula
- **AND** the lines `$$`, `a`, `$$b$$` show `$$` and `a` as text in a paragraph, followed by one display formula group with the source `b`; the lines `$$a`, `b`, `$$c$$` show `$$a` and `b` as text, followed by one display formula group with the source `c`
- **AND** a later line that starts with `$$` and holds more than `$$` opens no block from the first line: the texts ending in `$$$`, `$$$$` and `$$ $$` are each one paragraph with `a` drawn as an inline formula and then `$`, `$$` and `$$` as text, with no element with `role="group"`
- **AND** `- $$x`, `- y$$`, `- z` is a list of three items that show `$$x`, `y$$` and `z` as text, with no formula

#### Scenario: web-content-items/R5-S32 Parsing `$$` stays linear in the length of the text
- **GIVEN** the renderer's Markdown step (the text to the HTML string, without drawing the formulas), run in Node
- **WHEN** it parses a text of 100000 characters made of `$$a$$ ` repeated on one line, and a text of 100000 characters made of lines `$$x`
- **THEN** each parse returns within 100 ms
- **AND** in the first text every `$$a$$` is an inline formula placeholder and none is a display formula group, as R5-S30 says

#### Scenario: web-content-items/R5-S33 A display formula after a nested list in the same item
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders the tight list `- gypsy jug`, `  - Ёлка Йод`, `  $$\frac{a}{b}$$`, `- three` (the formula indented to the first item's content, after its nested list)
- **THEN** the formula is a display formula in its own group in the first `li`, after the nested list and not inside the nested item, and "three" is the second item
- **AND** the gap from the box of the nested item "Ёлка Йод" to the group's box is the reference gap of R5-S2 within 1 px (the nested list's own zero bottom margin does not lower it), and the gap from the group to the item "three" is the reference gap too
- **AND** with the group focused its ring lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from those boxes, so it touches no descender and no mark over Ё or Й

#### Scenario: web-content-items/R5-S34 A backslash before `$$`
- **GIVEN** the renderer
- **WHEN** it renders, each as a whole text, the one-line texts `$$x = 5\$$$`, `$$\$$$`, `$$a\\$$` and `$$a\$$`; the sentences `x $$x = 5\$$$ y`, `x $$a\\$$ y` and `x $$a\$$ y`; `$a\$$` and `$x = 5\$$`; the two lines `$$`, `a\$$`; the lines `$$`, `a\\$$`; the lines `$$`, `a\$$$`; the lines `$$`, `x = \$$`, `$$`; the lines `$$`, `a`, `$$b\$$`; and the lines `$$a\$$`, `b$$`
- **THEN** a `$$` with an odd number of backslashes before it closes nothing: `$$x = 5\$$$`, `$$\$$$` and `$$a\\$$` are each one display formula group with the sources `x = 5\$`, `\$` and `a\\`, while `$$a\$$` is a paragraph that shows `$$a$$` as text with no formula
- **AND** in the sentences, `x $$x = 5\$$$ y` and `x $$a\\$$ y` hold one inline formula with the sources `x = 5\$` and `a\\`, `x $$a\$$ y` shows `x $$a$$ y` as text, and `$a\$$` and `$x = 5\$$` are inline formulas with the sources `a\$` and `x = 5\$`
- **AND** the lines `$$`, `a\$$` make no formula and show their dollar signs as text; the lines `$$`, `a\\$$` give a display group with the source `a\\`, and `$$`, `a\$$$` one with the source `a\$`
- **AND** `$$`, `x = \$$`, `$$` is one display group with the source `x = \$$` (it holds the error node of R5-S9) and no paragraph after it; `$$a\$$`, `b$$` is one display group with the source `a\$$`, `b` on two lines (also the error node); `$$`, `a`, `$$b\$$` is one paragraph with `a` drawn inline followed by the text `b$$`, with no group

#### Scenario: web-content-items/R5-S35 A display-only source drawn inline shows the error node
- **GIVEN** the renderer with the UI language `en`
- **WHEN** it renders the sources `\tag{1}x`, `\begin{align}a\end{align}`, `\begin{gather}a\end{gather}` and `\begin{equation}a\end{equation}`, each once inside a sentence as `a $$<source>$$ b` and once as `$$<source>$$` on a line of its own
- **THEN** in the sentence each formula is the error node of R5-S9 holding its TeX source, inline, with "a" and "b" shown around it and no element with `role="group"`
- **AND** on a line of its own each is drawn as a display formula in its group, with no error node

#### Scenario: web-content-items/R5-S36 An outdented `$$` line after a list item
- **GIVEN** the renderer
- **WHEN** it renders, with no blank line, `10.  Solve:` followed by `    $$x^2 = 4$$` (indented four spaces); the same with `100. Solve:`; `-    c` followed by `    $$x^2 = 4$$`; the block quote `> 10.  Solve:`, `>     $$x^2 = 4$$`; the five lines `- a`, `   - b`, ` $$`, `x`, `$$` (the opening line indented one space); the three lines `- a`, `   - b`, ` $$x$$`; the four lines `- a`, ` $$`, `x`, `$$`; and the five lines `- a`, `   - b`, `  $$`, `x`, `$$` (the opening line indented two spaces)
- **THEN** in the first four texts the list item holds its own text and then the formula `x^2 = 4` drawn inline, the list inside the `blockquote` in the fourth, with no `pre` or `code` element, no dollar sign and no element with `role="group"`
- **AND** in each of the fifth, sixth and seventh texts the list is followed by one display formula group, outside the list, with the source `x`: the multi-line form gives the same result as the one-line form
- **AND** in the last text `x` is drawn inline inside the nested item "b" and is not moved out of it (there the one-line `  $$x$$` is a display formula group in item "a", so the two forms agree for the line indented one space only)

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
- **AND** when the window is widened until the formula fits, the wide one goes back to `tabindex="-1"` without `role` and `aria-label`, but not while it has focus: a focused one keeps its attributes and its focus until it loses focus, and the restore happens then
- **AND** the wide formula shows the cue of R6-S7 on its cut edge

#### Scenario: web-content-items/R6-S9 Table cells size to their content and wrap at a cap
- **GIVEN** a page of 360 px, and the renderer showing a table of five columns with short cells, a table of two columns that fits the region, and a table of two columns with one cell of about 190 characters of prose, and a table with one cell that holds a single 60-character URL
- **WHEN** the tables are shown
- **THEN** the table of five columns keeps every cell on one line and scrolls in its region, showing the cue of R6-S7, and each row is one line high
- **AND** the table that fits fills its region
- **AND** the long cell wraps between words at no more than 30 characters of its font and is not truncated, so the table is not several times the width of the region
- **AND** one word longer than the 30-character cap (for example a URL of 60 characters) stays whole and widens its cell past the cap, and the table scrolls in its region (R6-S5)
- **AND** the words of every cell stay whole (R6-S5)

#### Scenario: web-content-items/R6-S10 Inline code differs from its host
- **GIVEN** the renderer shown in the builder preview host, a sunken box, and in a second run in the student reading area, a white surface
- **WHEN** it renders a paragraph with inline code and a code block
- **THEN** on the sunken host the inline code has the surface fill, so it differs from the host fill, and on the surface host it has the sunken fill, in both cases with the divider edge
- **AND** the code block on the sunken host keeps its fill as before
- **AND** the real preview box of the item editor in the builder (`EditorPane.tsx`) carries the sunken host marker `data-surface="sunken"`, so the rule applies there and not only in the fixture

#### Scenario: web-content-items/R6-S11 The focus ring of an ordered list item is clear of its marker
- **GIVEN** a page of 1280 px, and in a second run 360 px, with a numbered list whose items open with a display formula, a code block, a table and a link, and a list that runs to the item `10.`
- **WHEN** the first element of each of these items is focused
- **THEN** its focus ring is at least 2 px from the marker, at `1.` and at `10.`, and the marker does not move
- **AND** the text of an ordered item starts one adjacent space later than before, and a bulleted list is unchanged
- **AND** nested lists keep their block gap, and at 360 px the item text still fits without sideways scrolling of the page

#### Scenario: web-content-items/R6-S12 A text edit leaves no stale cue or attribute
- **GIVEN** the renderer, as the builder preview uses it (the text changes on every edit and the content is drawn again), showing a table, a code block, a display formula and an inline formula outside a link
- **WHEN** the text is edited so that a region that overflowed now fits, a region that fitted now overflows, and an over-wide inline formula is edited short and a short one is edited wide
- **THEN** each region shows the cue of R6-S7 for its new content only: none when it fits, the end side at rest when it overflows, and no cue of the old content is left
- **AND** the inline formula that is now short has `tabindex="-1"` and no `role` and no `aria-label`, and the one that is now wide has `tabindex="0"`, `role="group"` and the name of R6-S8
