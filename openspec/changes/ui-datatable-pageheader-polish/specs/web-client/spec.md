## MODIFIED Requirements

### Requirement: R42 Page header

The page header SHALL show title and muted count left, action right, capped to the list width. The title SHALL be the page's `h1` with `tabindex="-1"`, the count a separate element. Below 64rem the `h1` SHALL be on its own line, then the count and action (wrapping under the count), with `--space-group` inline padding. From 64rem it is one row if all fit, else count and action SHALL move together below the title, the action not narrowed. Bottom padding SHALL be the block token, with no margins.

#### Scenario: web-client/R42-S1 The header renders the h1, the count beside it and the action
- **GIVEN** a page header with a title, a count text and an action button, in a unit test
- **WHEN** it is rendered
- **THEN** there is one `h1` with `tabindex="-1"` and the title as its accessible name, which does not contain the count text
- **AND** the count text is in a separate element after the `h1`, and the action is a button that is the last item in the header

#### Scenario: web-client/R42-S2 On wide screens the header lines up with the table and is capped
- **GIVEN** the page header above the table in a browser fixture whose main column is offset by the rail width, in separate runs at 1280 px and at 1920 px, and in a further run at 1024 px with a title that leaves less than the action's own width beside it and still fits on one line
- **WHEN** it is rendered
- **THEN** in the 1280 and 1920 runs the title and the count are on one line at the left, and the action is at the right end of the capped header, vertically centred with the title
- **AND** the title's left edge equals the table's first content edge
- **AND** the header's right edge is at most 72rem from its left edge, and at 1920 px it is left-aligned beside the rail
- **AND** in the 1280 and 1920 runs the count is muted, in base-size type, and aligned to the title's baseline
- **AND** in the 1024 px run the count and the action are below the title with a gap, the action is at the right end of the header, and its label is on one line

#### Scenario: web-client/R42-S3 Below 64rem the header keeps the h1 and the action wraps
- **GIVEN** the page header above the table in a browser fixture at 360 CSS px with a long action label, in English and in Russian, and with a short action, and a run at 600 CSS px
- **WHEN** it is rendered
- **THEN** the `h1` is rendered and visible and its box bottom is above the count's box top (the `h1` is on its own line)
- **AND** with a short action the action's box top is above the count's box bottom (the action is on the count's line, after it), and with the long action the action's box top is at or below the count's box bottom (it wrapped under the count)
- **AND** the header's left content edge equals the table rows' text left edge at 360 and at 600 px, both being `--space-group` from the main column's edge
- **AND** the document has no horizontal scroll

#### Scenario: web-client/R42-S4 A title without the new option keeps its bottom margin
- **GIVEN** a title rendered without the option that drops its margin, and the title inside the page header, in a browser fixture
- **WHEN** their computed styles are read
- **THEN** the plain title's bottom margin equals the block space token
- **AND** the title inside the page header has no bottom margin
- **AND** the page header itself has a computed bottom margin of 0 and a bottom padding equal to the block space token
