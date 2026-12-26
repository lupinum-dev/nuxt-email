export type MarkdownStyle = Record<string, string | number | undefined>

function camelToKebabCase(str: string): string {
  return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

function escapeQuotes(value: string | number | undefined): string {
  if (typeof value === 'string' && value.includes('"')) {
    return value.replace(/"/g, '&quot;')
  }
  return String(value)
}

// camelCase keys become kebab-case, and double quotes are escaped to &quot;. A number gets no
// unit, as in every `style` value that Vue writes.
export function parseCssInJsToInlineCss(
  cssProperties: MarkdownStyle | undefined,
): string {
  if (!cssProperties) return ''

  return Object.entries(cssProperties)
    .filter(([, value]) => value !== undefined)
    .map(([property, value]) => `${camelToKebabCase(property)}:${escapeQuotes(value)}`)
    .join(';')
}
