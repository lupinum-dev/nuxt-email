import { convert, type FormatCallback } from 'html-to-text'

/** Puts a space after a table cell: without it, a quantity "1" beside "20,00 €" reads "120,00 €". */
const cell: FormatCallback = (element, walk, builder) => {
  walk(element.children, builder)
  builder.addInline(' ')
}

export function renderPlainText(html: string): string {
  return convert(html, {
    wordwrap: false,
    formatters: { cell },
    selectors: [
      { selector: 'img', format: 'skip' },
      { selector: '[data-skip-in-text=true]', format: 'skip' },
      {
        selector: 'a',
        options: { linkBrackets: false, hideLinkHrefIfSameAsText: true },
      },
      // The default writes headings in capitals, which destroys a code, a name or a URL in a heading.
      ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(selector => ({ selector, options: { uppercase: false } })),
      { selector: 'tr', format: 'block', options: { leadingLineBreaks: 1, trailingLineBreaks: 1 } },
      { selector: 'td', format: 'cell' },
      { selector: 'th', format: 'cell' },
      { selector: '[data-text-format="dataTable"]', format: 'dataTable', options: { uppercaseHeaderCells: false } },
    ],
  })
}
