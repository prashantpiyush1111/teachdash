import MarkdownIt from 'markdown-it'
import type {
  MarkdownIt as Markdown,
  StateBlock,
  StateCore,
  StateInline,
  Token,
} from 'markdown-it'
import styles from './Content.module.css'

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

/** UI strings of the rendered markup; they come from `t()` of the UI language. */
export type ContentLabels = {
  /** The UI language, set as `lang` on the new-tab hint. */
  uiLang: string
  opensInNewTab: string
  scrollTable: string
  scrollCode: string
  scrollFormula: string
}

/** A text longer than this (`string.length`) is shown as plain text, not parsed. */
export const MAX_TEXT_LENGTH = 100000

/** A formula whose TeX source is longer than this stays text. */
export const MAX_FORMULA_LENGTH = 2000

/** The attribute that marks a formula placeholder; its value is `inline` or `display`. */
export const FORMULA_ATTRIBUTE = 'data-formula'

type Env = { headingLevel: HeadingLevel; linkDepth?: number }

const cache = new Map<string, Markdown>()

/** One markdown-it instance per set of labels. */
export function markdownFor(labels: ContentLabels): Markdown {
  const key = JSON.stringify(labels)
  let md = cache.get(key)
  if (!md) {
    md = createMarkdown(labels)
    cache.set(key, md)
  }
  return md
}

/** Turns teacher text into the HTML string of the renderer; the only input is `text`. */
export function renderContentHtml(
  labels: ContentLabels,
  text: string,
  headingLevel: HeadingLevel,
): string {
  if (text.trim() === '') return ''
  const md = markdownFor(labels)
  if (text.length > MAX_TEXT_LENGTH) {
    return `<p class="${styles.plain}">${md.utils.escapeHtml(text)}</p>`
  }
  const env: Env = { headingLevel }
  return md.render(text, env).trim()
}

function createMarkdown(labels: ContentLabels): Markdown {
  const md = new MarkdownIt({
    html: false,
    linkify: false,
    typographer: false,
    breaks: false,
    maxNesting: 20,
  })
  md.disable('strikethrough')
  md.inline.ruler.before('escape', 'math', mathRule)
  // A display formula is a block of its own; it may interrupt a paragraph, a reference,
  // a block quote and a list, so its lines are never read as those blocks.
  md.block.ruler.before('fence', 'math_block', mathBlockRule, {
    alt: ['paragraph', 'reference', 'blockquote', 'list'],
  })
  // Accept every address here: the core rule below turns the unsafe ones into their
  // label, which markdown-it's own check would show as source text, address included.
  md.validateLink = () => true
  md.core.ruler.after('block', 'content_headings', mapHeadings)
  md.core.ruler.after('inline', 'content_links', dropUnsafeLinksAndImages)

  const esc = md.utils.escapeHtml
  const defaultRender = md.renderer.renderToken.bind(md.renderer)
  const rules = md.renderer.rules

  rules.link_open = (tokens, idx, options, env, self) => {
    const state = env as Env
    state.linkDepth = (state.linkDepth ?? 0) + 1
    const token = tokens[idx]
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener noreferrer')
    return self.renderToken(tokens, idx, options)
  }
  rules.link_close = (_tokens, _idx, _options, env) => {
    const state = env as Env
    state.linkDepth = (state.linkDepth ?? 1) - 1
    return `<span class="${styles.visuallyHidden}" lang="${esc(labels.uiLang)}"> ${esc(labels.opensInNewTab)}</span></a>`
  }

  // A formula is a placeholder that carries the TeX source as escaped text; the component
  // draws it with `katex.render`, so this string never holds KaTeX markup.
  // `tabindex="-1"`: Chrome makes a scroll container without a focusable child a tab stop
  // when it overflows; an inline formula must have none (R6-S3). Inside a link the wrapper
  // has no `tabindex` at all (an element of the link's content model, R4-S19); the tracker
  // gives the other wrappers `tabindex="0"` and a name while they overflow (R6-S8).
  rules.math_inline = (tokens, idx, _options, env) =>
    `<span class="${styles.formula}"${(env as Env).linkDepth ? '' : ' tabindex="-1"'} ${FORMULA_ATTRIBUTE}="inline">${esc(tokens[idx].content)}</span>`
  // A display formula is its own keyboard-reachable scroll group, a block like a paragraph.
  rules.math_block = (tokens, idx) =>
    `<div class="${styles.formulaScroll}" role="group" tabindex="0" aria-label="${esc(labels.scrollFormula)}">` +
    `<span class="${styles.formulaDisplay}" ${FORMULA_ATTRIBUTE}="display">${esc(tokens[idx].content)}</span></div>\n`

  const region = (name: string) =>
    `<div class="${styles.scroll}" role="group" tabindex="0" aria-label="${esc(name)}">`
  rules.table_open = (tokens, idx, options) =>
    region(labels.scrollTable) + defaultRender(tokens, idx, options)
  rules.table_close = (tokens, idx, options) =>
    defaultRender(tokens, idx, options) + '</div>\n'
  for (const name of ['fence', 'code_block'] as const) {
    const original = rules[name]!
    rules[name] = (tokens, idx, options, env, self) =>
      region(labels.scrollCode) +
      original(tokens, idx, options, env, self) +
      '</div>\n'
  }

  const alignClass: Record<string, string> = {
    'text-align:left': styles.alignStart,
    'text-align:right': styles.alignEnd,
    'text-align:center': styles.alignCenter,
  }
  const cellOpen = `<div class="${styles.cell}">`
  for (const name of ['th_open', 'td_open'] as const) {
    rules[name] = (tokens, idx, options, _env, self) => {
      const token = tokens[idx]
      const style = token.attrGet('style')
      if (style !== null) {
        token.attrs = (token.attrs ?? []).filter(([key]) => key !== 'style')
        const cls = alignClass[style]
        if (cls) token.attrSet('class', cls)
      }
      return self.renderToken(tokens, idx, options) + cellOpen
    }
  }
  // The cap is on a block inside the cell, which may not be narrower than its longest word.
  for (const name of ['th_close', 'td_close'] as const) {
    rules[name] = (tokens, idx, options, _env, self) =>
      '</div>' + self.renderToken(tokens, idx, options)
  }
  return md
}

/** Heading `# ` n becomes level min(6, headingLevel + n - 1), at most one deeper than the
 * heading before it; the first heading is at most `headingLevel`. No `id` is ever set. */
function mapHeadings(state: StateCore) {
  const { headingLevel } = state.env as Env
  let previous = 0
  const tokens = state.tokens
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== 'heading_open') continue
    const n = Number(tokens[i].tag.slice(1))
    let level = Math.min(6, headingLevel + n - 1)
    level = Math.min(level, previous === 0 ? headingLevel : previous + 1)
    previous = level
    tokens[i].tag = `h${level}`
    // The element level depends on the host, so the size class follows the Markdown level.
    if (n <= 2) tokens[i].attrSet('class', styles.headingLarge)
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j].type === 'heading_close') {
        tokens[j].tag = `h${level}`
        break
      }
    }
  }
}

/** Whether an even number of backslashes stands before `at`, so they escape nothing there:
 * a `$$` at `at` is then a delimiter. */
function isDelimiter(src: string, at: number): boolean {
  let backslashes = 0
  while (src[at - 1 - backslashes] === '\\') backslashes++
  return backslashes % 2 === 0
}

/** A display formula block (R5): its opening line, indented under four columns, starts with
 * `$$`. A `$$` after an odd number of backslashes closes nothing. When the rest of that line
 * holds a closing `$$`, the first one closes the formula and only spaces may follow it.
 * Otherwise the text after the opening `$$` is the first line of the source, and the search
 * looks at each later line once: a line that starts with `$$` (the next possible opening
 * line) closes the block when it is bare and otherwise ends the search with no block; any
 * other line closes it when it ends with `$$` (the text before is the last line of the
 * source). A blank line or the end of the container ends the search too, so the parse stays
 * linear (R5-S32). The lines in between are formula text whatever they start with. An empty
 * source or one over MAX_FORMULA_LENGTH is no block either: the lines fall to the paragraph
 * rule, which draws a `$$` pair inline. */
function mathBlockRule(
  state: StateBlock,
  startLine: number,
  endLine: number,
  silent: boolean,
): boolean {
  if (state.sCount[startLine] - state.blkIndent >= 4) return false
  // Outdented from a list item and four or more columns beyond the list's container: ending
  // the item here would leave an indented code block, so the line stays the item's text.
  if (
    state.sCount[startLine] < state.blkIndent &&
    state.sCount[startLine] - Math.max(state.listIndent, 0) >= 4
  )
    return false
  const { src } = state
  const lineStart = (line: number) => state.bMarks[line] + state.tShift[line]
  // the end of a line without its trailing spaces
  const lineEnd = (line: number) => {
    let end = state.eMarks[line]
    while (
      end > lineStart(line) &&
      (src[end - 1] === ' ' || src[end - 1] === '\t')
    )
      end--
    return end
  }
  const open = lineStart(startLine)
  if (!src.startsWith('$$', open)) return false

  let closeLine = startLine
  // the first closing `$$` of the opening line, escaped characters skipped
  let close = -1
  for (let i = open + 2; i < state.eMarks[startLine] - 1; i++) {
    if (src[i] === '\\') i++
    else if (src[i] === '$' && src[i + 1] === '$') {
      close = i
      break
    }
  }
  if (close >= 0) {
    if (close + 2 !== lineEnd(startLine)) return false
  } else {
    // Tried as a paragraph terminator, the opening line may itself be outdented from the
    // container (it would end a list item); the block then lives where that line does, so
    // its later lines are measured against the opening line's indent, not the item's. No
    // list item's content starts before column 2, so a line at column 0 or 1 ended them all.
    const column = state.sCount[startLine]
    const indent =
      column < state.blkIndent && column < 2
        ? 0
        : Math.min(state.blkIndent, column)
    for (closeLine = startLine + 1; ; closeLine++) {
      if (closeLine >= endLine || state.isEmpty(closeLine)) return false
      // a line outdented from the container (a lazy line) ends it
      if (state.sCount[closeLine] < indent) return false
      const start = lineStart(closeLine)
      const end = lineEnd(closeLine)
      if (src.startsWith('$$', start)) {
        if (end - start === 2) break
        return false
      }
      if (
        end - start >= 2 &&
        src.startsWith('$$', end - 2) &&
        isDelimiter(src, end - 2)
      )
        break
    }
  }
  const lines = state.getLines(startLine, closeLine + 1, state.blkIndent, false)
  const content = lines.trim().slice(2, -2).trim()
  if (content === '' || content.length > MAX_FORMULA_LENGTH) return false
  if (silent) return true
  state.line = closeLine + 1
  const token = state.push('math_block', 'div', 0)
  token.block = true
  token.content = content
  token.markup = '$$'
  token.map = [startLine, state.line]
  return true
}

const isSpace = (c: string) => c === ' ' || c === '\t' || c === '\n'

/** The positions `[from, to)` of one inline source already searched with no closer. */
type Searched = { from: number; to: number }

/** For the single `$` only (a `$$` opener inside a searched range would itself have closed
 * that search). Keyed by the inline state: `state.env` is shared by all sources of a render,
 * so their positions would collide. Only positions are kept, never a result: that depends on
 * `posMax` (smaller inside a link label) and on the cap. */
const searchedSingle = new WeakMap<StateInline, Searched>()

/** `$$...$$` (may span soft line breaks) and `$...$` (one line), both drawn inline, with the
 * pandoc rules: the opening `$` is not followed by a space or `$`, the closing `$` is not
 * preceded by a space or a backslash and not followed by a digit; `\$` is a literal `$`
 * (the escape rule takes it first); a source over MAX_FORMULA_LENGTH stays text. A `$$`
 * formula that stands as a block of its own is taken by `mathBlockRule` first.
 * The `$` search skips what an earlier opener searched in vain, so it stays linear: whether
 * a position closes a formula does not depend on the opener. */
function mathRule(state: StateInline, silent: boolean): boolean {
  const { src, posMax: max, pos: start } = state
  if (src[start] !== '$') return false
  const double = src[start + 1] === '$'
  // The second `$` of a `$$` that was not a formula never opens an inline formula.
  if (!double && src[start - 1] === '$') return false
  const open = start + (double ? 2 : 1)
  if (open >= max) return false
  if (!double && (isSpace(src[open]) || src[open] === '$')) return false

  const known = double ? undefined : searchedSingle.get(state)
  const resumed = known && open >= known.from && open < known.to ? known : null
  let end = -1
  let i = resumed ? resumed.to : open
  // A `$$` source may be padded with white space, so only the single `$` search is bounded;
  // a `$$` search that fails means no later `$$` exists, so it stays linear.
  for (; i < max && (double || i - open <= MAX_FORMULA_LENGTH); i++) {
    const c = src[i]
    if (c === '\\') {
      if (!double && src[i + 1] === '\n') break
      i++
    } else if (c === '\n' && !double) {
      break
    } else if (c === '$') {
      if (double) {
        if (src[i + 1] === '$') {
          end = i
          break
        }
      } else if (
        i > open &&
        !isSpace(src[i - 1]) &&
        src[i - 1] !== '\\' &&
        !/[0-9]/.test(src[i + 1] ?? '')
      ) {
        end = i
        break
      }
    }
  }
  if (end < 0) {
    if (!double) {
      searchedSingle.set(state, {
        from: resumed ? resumed.from : open,
        to: resumed ? Math.max(resumed.to, i) : i,
      })
    }
    return false
  }
  const content = src.slice(open, end)
  const source = content.trim()
  if (source === '' || source.length > MAX_FORMULA_LENGTH) return false
  if (!silent) {
    const token = state.push('math_inline', '', 0)
    // KaTeX gets the string that was counted: it draws white space `trim()` removes, such
    // as a no-break space. A last odd backslash keeps one space (the control space `\ `).
    token.content = isDelimiter(source, source.length) ? source : `${source} `
  }
  state.pos = end + (double ? 2 : 1)
  return true
}

function isWebLink(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false
  try {
    const { protocol } = new URL(href)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/** The text of an image's alt: text, escapes and entities (`text_special`) and code span
 * content only, so emphasis and links in it are never kept. */
function altText(children: Token[]): string {
  let out = ''
  for (const child of children) {
    if (
      child.type === 'text' ||
      child.type === 'text_special' ||
      child.type === 'code_inline'
    ) {
      out += child.content
    } else if (child.type === 'softbreak' || child.type === 'hardbreak') {
      out += ' '
    } else if (child.type === 'image') {
      out += altText(child.children ?? [])
    }
  }
  return out
}

/** A character a reader sees: neither white space nor default-ignorable. */
const VISIBLE = /[^\s\p{Default_Ignorable_Code_Point}]/u

/** Whether this token of a rendered link label gives the link a name. */
const namesLink = (token: Token) =>
  token.type === 'math_inline' || VISIBLE.test(token.content)

/** Images become their alt text; a link with an unsafe address, inside a kept link or with
 * no name (no drawn formula and no visible text in its label) is dropped, its label stays. */
function dropUnsafeLinksAndImages(state: StateCore) {
  for (const block of state.tokens) {
    if (block.type !== 'inline' || !block.children) continue
    const kept: Token[] = []
    // for each open link, its `link_open` token when it is kept
    const keep: (Token | null)[] = []
    for (const child of block.children) {
      if (child.type === 'image') {
        const alt = altText(child.children ?? [])
        if (alt !== '') {
          const text = new state.Token('text', '', 0)
          text.content = alt
          kept.push(text)
        }
      } else if (child.type === 'link_open') {
        // A link inside a kept link is dropped (its label stays): the author's outer link
        // wins, and no `a` ends up inside an `a` (R4-S17).
        const open =
          isWebLink(String(child.attrGet('href') ?? '')) &&
          !keep.some((token) => token !== null)
        keep.push(open ? child : null)
        if (open) kept.push(child)
      } else if (child.type === 'link_close') {
        const open = keep.pop()
        if (!open) continue
        // The label as rendered: images are already their alt text.
        const at = kept.lastIndexOf(open)
        if (kept.slice(at + 1).some(namesLink)) kept.push(child)
        else kept.splice(at, 1)
      } else {
        kept.push(child)
      }
    }
    block.children = kept
  }
}
