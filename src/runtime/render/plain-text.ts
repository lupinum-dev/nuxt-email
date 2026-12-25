import { convert } from 'html-to-text'

export function renderPlainText(html: string): string {
  return convert(html, {
    wordwrap: false,
    selectors: [
      { selector: 'img', format: 'skip' },
      { selector: '[data-skip-in-text=true]', format: 'skip' },
      {
        selector: 'a',
        options: { linkBrackets: false, hideLinkHrefIfSameAsText: true },
      },
      // The default writes headings in capitals, which destroys a code, a name or a URL in a heading.
      ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(selector => ({ selector, options: { uppercase: false } })),
      { selector: '[data-text-format="dataTable"]', format: 'dataTable', options: { uppercaseHeaderCells: false } },
    ],
  })
}
