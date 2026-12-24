import type { DefineComponent, InjectionKey, TableHTMLAttributes } from 'vue'
import { createCommentVNode, defineComponent, h, inject, provide } from 'vue'
import type { SafeEmailAttributes } from './attributes'
import { layoutTable, useCellClasses } from './layout-table'
import { normalizeEmailStyle } from './style'

export type EContainerProps = Omit<
  SafeEmailAttributes<TableHTMLAttributes>,
  'border' | 'cellpadding' | 'cellspacing' | 'role'
>

const DEFAULT_MAX_WIDTH = '37.5em'
const ROOT_FONT_SIZE = 16
const LIMITED: InjectionKey<boolean> = Symbol('nuxt-email-container-limited')

/** The maximum width in pixels; `undefined` for a value without a fixed width, such as `90%`. */
function fixedWidth(maxWidth: unknown): number | undefined {
  const match = /^(\d+(?:\.\d+)?|\.\d+)(px|r?em)(?:\s*!important)?$/i.exec(String(maxWidth).trim())
  if (match === null) return undefined
  const width = Math.round(Number(match[1]) * (match[2]!.toLowerCase() === 'px' ? 1 : ROOT_FONT_SIZE))
  return width > 0 ? width : undefined
}

export const EContainer = defineComponent({
  name: 'EContainer',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    const cellClasses = useCellClasses()
    const style = normalizeEmailStyle(attrs.style)
    // Outlook reads a width that the author sets, and a percentage of it must keep its parent.
    const hasOwnWidth = [attrs.width, style?.width].some(width => width != null && String(width).trim() !== '100%')
    // Inside a limited container, the space left by padding and columns is unknown: a fixed width
    // could push it open.
    const outlookWidth = hasOwnWidth || inject(LIMITED, false)
      ? undefined
      : fixedWidth(style?.maxWidth ?? DEFAULT_MAX_WIDTH)
    if (hasOwnWidth || outlookWidth !== undefined) provide(LIMITED, true)

    return () => {
      const { attributes, tableStyle, cell: cellAttributes } = layoutTable('EContainer', attrs, cellClasses)

      const table = h('table', {
        align: 'center',
        width: '100%',
        ...attributes,
        border: 0,
        cellpadding: '0',
        cellspacing: '0',
        role: 'presentation',
        style: { maxWidth: DEFAULT_MAX_WIDTH, ...tableStyle },
      }, [
        h('tbody', [
          h('tr', { style: { width: '100%' } }, [
            h('td', cellAttributes, slots.default?.()),
          ]),
        ]),
      ])
      if (outlookWidth === undefined) return table

      // Outlook on Windows ignores `max-width`, so a table that only Outlook reads sets the width.
      // Vue does not escape comment text: only known `align` values may go into it.
      const align = attributes.align === 'left' || attributes.align === 'right' ? attributes.align : 'center'
      return [
        createCommentVNode(`[if mso]><table align="${align}" width="${outlookWidth}" border="0" cellpadding="0" cellspacing="0" role="presentation"><tr><td><![endif]`),
        table,
        createCommentVNode('[if mso]></td></tr></table><![endif]'),
      ]
    }
  },
}) as DefineComponent<EContainerProps>
