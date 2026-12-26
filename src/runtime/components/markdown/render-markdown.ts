import { parseDocument } from 'htmlparser2'
import { Marked, Renderer } from 'marked'
import { urlScheme } from '../url'
import type { MarkdownStyle } from './parse-css-in-js-to-inline-css'
import { parseCssInJsToInlineCss } from './parse-css-in-js-to-inline-css'
import type { StylesType } from './styles'
import { styles as defaults } from './styles'

const SAFE_MARKDOWN_URL_SCHEMES = new Set(['cid', 'http', 'https', 'mailto', 'tel'])

// Its own instance, so `marked.use()` or `marked.setOptions()` elsewhere in the
// application does not change the email output.
const markdown = new Marked()

/** marked appends "Please report this to…" to the message of an error a renderer throws. */
class MarkdownError extends TypeError {
  readonly reason: string
  constructor(message: string) {
    super(message)
    this.reason = message
  }
}

function escapeText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function decodeAttributeEntities(value: string): string {
  const serialized = value
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  const document = parseDocument(`<a href="${serialized}"></a>`)
  const anchor = document.children[0]
  return anchor && 'attribs' in anchor
    ? anchor.attribs.href ?? value
    : value
}

function assertSafeUrl(kind: 'image' | 'link', value: string): void {
  // Decode character references exactly as an HTML client will before reading the
  // scheme. This catches forms such as `javascript&#58;` and `java&#10;script:` as well
  // as the obvious spelling.
  const scheme = urlScheme(decodeAttributeEntities(value))
  if (scheme !== undefined && !SAFE_MARKDOWN_URL_SCHEMES.has(scheme)) {
    throw new MarkdownError(`EMarkdown ${kind} URL uses an unsupported scheme: ${scheme}`)
  }
}

// Direct port of react-email's markdown/markdown.tsx renderer. The custom marked Renderer
// emits the same inline-styled HTML string that React feeds into dangerouslySetInnerHTML.
// Keeping this as a plain string builder (rather than VNodes) preserves marked's exact
// whitespace/newline output, which the markdown goldens pin.
export function renderMarkdown(
  source: string,
  styles: StylesType = {},
): string {
  const finalStyles: StylesType = { ...defaults }
  for (const [element, style] of Object.entries(styles) as [keyof StylesType, MarkdownStyle | undefined][]) {
    finalStyles[element] = { ...defaults[element], ...style }
  }

  const styleAttribute = (style: StylesType[keyof StylesType]): string => {
    const inline = parseCssInJsToInlineCss(style)
    return inline !== '' ? ` style="${inline}"` : ''
  }

  const renderer = new Renderer()

  renderer.blockquote = ({ tokens }) => {
    const text = renderer.parser.parse(tokens)
    return `<blockquote${styleAttribute(finalStyles.blockQuote)}>\n${text}</blockquote>\n`
  }

  renderer.br = () => {
    return `<br${styleAttribute(finalStyles.br)} />`
  }

  renderer.code = ({ text }) => {
    text = `${escapeText(text.replace(/\n$/, ''))}\n`
    return `<pre${styleAttribute(finalStyles.codeBlock)}><code>${text}</code></pre>\n`
  }

  renderer.codespan = ({ text }) => {
    return `<code${styleAttribute(finalStyles.codeInline)}>${escapeText(text)}</code>`
  }

  renderer.del = ({ tokens }) => {
    const text = renderer.parser.parseInline(tokens)
    return `<del${styleAttribute(finalStyles.strikethrough)}>${text}</del>`
  }

  renderer.em = ({ tokens }) => {
    const text = renderer.parser.parseInline(tokens)
    return `<em${styleAttribute(finalStyles.italic)}>${text}</em>`
  }

  renderer.heading = ({ tokens, depth }) => {
    const text = renderer.parser.parseInline(tokens)
    return `<h${depth}${styleAttribute(finalStyles[`h${depth}` as keyof StylesType])}>${text}</h${depth}>`
  }

  renderer.hr = () => {
    return `<hr${styleAttribute(finalStyles.hr)} />\n`
  }

  renderer.image = ({ href, text, title }) => {
    assertSafeUrl('image', href)
    return `<img src="${href.replaceAll('"', '&quot;')}" alt="${text.replaceAll('"', '&quot;')}"${
      title ? ` title="${title.replaceAll('"', '&quot;')}"` : ''
    }${styleAttribute(finalStyles.image)}>`
  }

  renderer.link = ({ href, title, tokens }) => {
    assertSafeUrl('link', href)
    const text = renderer.parser.parseInline(tokens)
    return `<a href="${href.replaceAll('"', '&quot;')}" target="_blank"${
      title ? ` title="${title.replaceAll('"', '&quot;')}"` : ''
    }${styleAttribute(finalStyles.link)}>${text}</a>`
  }

  renderer.listitem = ({ checked, loose, task, tokens }) => {
    if (task) {
      // Email clients do not support checkboxes, so a task keeps its Markdown marker as text.
      const marker = `[${checked ? 'x' : ' '}] `
      const first = tokens[0]
      const inline = first && 'tokens' in first && first.tokens ? first.tokens : tokens
      inline.unshift({ type: 'text', raw: marker, text: marker })
    }
    const hasNestedList = tokens.some(token => token.type === 'list')
    const text = loose || hasNestedList
      ? renderer.parser.parse(tokens)
      : renderer.parser.parseInline(tokens)
    return `<li${styleAttribute(finalStyles.li)}>${text}</li>\n`
  }

  renderer.html = () => {
    throw new MarkdownError('EMarkdown does not support raw HTML')
  }

  renderer.list = ({ items, ordered, start }) => {
    const type = ordered ? 'ol' : 'ul'
    const startAt = ordered && start !== 1 ? ` start="${start}"` : ''
    const inline = parseCssInJsToInlineCss(finalStyles[ordered ? 'ol' : 'ul'])
    return `<${type}${startAt}${inline !== '' ? ` style="${inline}"` : ''}>\n${
      items.map(item => renderer.listitem(item)).join('')
    }</${type}>\n`
  }

  renderer.paragraph = ({ tokens }) => {
    const text = renderer.parser.parseInline(tokens)
    return `<p${styleAttribute(finalStyles.p)}>${text}</p>\n`
  }

  renderer.strong = ({ tokens }) => {
    const text = renderer.parser.parseInline(tokens)
    return `<strong${styleAttribute(finalStyles.bold)}>${text}</strong>`
  }

  renderer.table = ({ header, rows }) => {
    const styleTable = parseCssInJsToInlineCss(finalStyles.table)
    const styleThead = parseCssInJsToInlineCss(finalStyles.thead)
    const styleTbody = parseCssInJsToInlineCss(finalStyles.tbody)

    const theadRow = renderer.tablerow({
      text: header.map(cell => renderer.tablecell(cell)).join(''),
    })

    const tbodyRows = rows
      .map(row => renderer.tablerow({
        text: row.map(cell => renderer.tablecell(cell)).join(''),
      }))
      .join('')

    const thead = `<thead${styleThead ? ` style="${styleThead}"` : ''}>\n${theadRow}</thead>`
    const tbody = `<tbody${styleTbody ? ` style="${styleTbody}"` : ''}>${tbodyRows}</tbody>`

    // A data table, not a layout table, so it has no `role="presentation"`.
    return `<table${styleTable ? ` style="${styleTable}"` : ''}>\n${thead}\n${tbody}</table>\n`
  }

  renderer.tablecell = ({ tokens, align, header }) => {
    const text = renderer.parser.parseInline(tokens)
    const type = header ? 'th' : 'td'
    const openTag = header ? 'th scope="col"' : 'td'
    const cellStyle = styleAttribute(header ? finalStyles.th : finalStyles.td)
    const tag = align
      ? `<${openTag} align="${align}"${cellStyle}>`
      : `<${openTag}${cellStyle}>`
    return `${tag}${text}</${type}>\n`
  }

  renderer.tablerow = ({ text }) => {
    return `<tr${styleAttribute(finalStyles.tr)}>\n${text}</tr>\n`
  }

  try {
    return markdown.parse(source, { renderer, async: false })
  }
  catch (error) {
    throw error instanceof MarkdownError ? new TypeError(error.reason) : error
  }
}
