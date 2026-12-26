import type { EmailStyle } from './style'

type PaddingValue = unknown

export const IMPORTANT = /\s*!important$/

interface ParsedPadding {
  paddingTop: number | undefined
  paddingRight: number | undefined
  paddingBottom: number | undefined
  paddingLeft: number | undefined
}

interface ExpandedPadding {
  paddingTop: PaddingValue
  paddingRight: PaddingValue
  paddingBottom: PaddingValue
  paddingLeft: PaddingValue
}

export function convertToPixels(value: PaddingValue): number {
  if (typeof value === 'number') {
    // Vue adds no unit to a number, so only 0 means the same on every component.
    if (value !== 0) {
      throw new TypeError(`EButton padding needs a unit, for example '${String(value)}px'; received the number ${String(value)}`)
    }
    return value
  }

  if (typeof value !== 'string') {
    throw new TypeError(`EButton padding must be 0 or a CSS length string; received ${String(value)}`)
  }

  const normalizedValue = value.trim()
  if (normalizedValue === '0') {
    return 0
  }

  const matches = /^(\d+(?:\.\d+)?|\.\d+)(px|em|rem|%)$/.exec(normalizedValue)
  if (!matches) {
    throw new TypeError(
      `EButton padding supports only non-negative px, em, rem, and % values; received ${value}`,
    )
  }

  const amount = Number.parseFloat(matches[1]!)
  // A number with hundreds of digits passes the pattern and parses to Infinity.
  if (!Number.isFinite(amount)) {
    throw new TypeError(`EButton padding must resolve to finite pixels; received ${value}`)
  }
  switch (matches[2]) {
    case 'em':
    case 'rem':
      return amount * 16
    case '%':
      return (amount / 100) * 600
    default:
      return amount
  }
}

function expandPadding(value: PaddingValue): ExpandedPadding {
  if (typeof value === 'number') {
    return {
      paddingTop: value,
      paddingBottom: value,
      paddingLeft: value,
      paddingRight: value,
    }
  }
  if (typeof value === 'string') {
    const values = value.trim().split(/\s+/)
    if (values.length === 1) {
      return {
        paddingTop: values[0],
        paddingBottom: values[0],
        paddingLeft: values[0],
        paddingRight: values[0],
      }
    }
    if (values.length === 2) {
      return {
        paddingTop: values[0],
        paddingRight: values[1],
        paddingBottom: values[0],
        paddingLeft: values[1],
      }
    }
    if (values.length === 3) {
      return {
        paddingTop: values[0],
        paddingRight: values[1],
        paddingBottom: values[2],
        paddingLeft: values[1],
      }
    }
    if (values.length === 4) {
      return {
        paddingTop: values[0],
        paddingRight: values[1],
        paddingBottom: values[2],
        paddingLeft: values[3],
      }
    }
  }

  throw new TypeError(`EButton padding shorthand must contain one to four values; received ${String(value)}`)
}

function convertOptionalPadding(value: PaddingValue): number | undefined {
  return value === undefined ? undefined : convertToPixels(value)
}

export function parseButtonPadding(style: EmailStyle): ParsedPadding {
  let paddingTop: PaddingValue
  let paddingRight: PaddingValue
  let paddingBottom: PaddingValue
  let paddingLeft: PaddingValue

  // An important value wins from any position, as in a browser: read those last, without the suffix.
  const declarations = Object.entries(style)
  const important = declarations.filter(([, value]) => typeof value === 'string' && IMPORTANT.test(value))
  const ordered = [
    ...declarations.filter(declaration => !important.includes(declaration)),
    ...important.map(([property, value]) => [property, String(value).replace(IMPORTANT, '')] as const),
  ]
  for (const [property, value] of ordered) {
    if (property === 'padding') {
      ({ paddingTop, paddingRight, paddingBottom, paddingLeft } = expandPadding(value))
    }
    else if (property === 'paddingTop') {
      paddingTop = value
    }
    else if (property === 'paddingRight') {
      paddingRight = value
    }
    else if (property === 'paddingBottom') {
      paddingBottom = value
    }
    else if (property === 'paddingLeft') {
      paddingLeft = value
    }
  }

  return {
    paddingTop: convertOptionalPadding(paddingTop),
    paddingRight: convertOptionalPadding(paddingRight),
    paddingBottom: convertOptionalPadding(paddingBottom),
    paddingLeft: convertOptionalPadding(paddingLeft),
  }
}

export function pixelsToPoints(pixels: number | undefined): number | undefined {
  return pixels === undefined ? undefined : (pixels * 3) / 4
}

export function pixelStyle(value: number | undefined): string | number | undefined {
  if (value === undefined || value === 0) {
    return value
  }

  return `${value}px`
}
