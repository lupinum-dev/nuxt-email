import type { FunctionalComponent, PublicProps } from 'vue'

type VueListenerProp = `on${Capitalize<string>}`
type EmailAuthoringProps<Props> = string extends keyof Props
  ? Props
  : Omit<Props, keyof PublicProps | VueListenerProp>

export type EmailComponentProps<ComponentType>
  = ComponentType extends abstract new (...args: never[]) => { $props: infer Props }
    ? EmailAuthoringProps<Props>
    : ComponentType extends FunctionalComponent<infer Props>
      ? EmailAuthoringProps<Props>
      : never

// Distributes over a union of templates: one of them with a required prop is enough.
type RequiredKeys<Props> = Props extends unknown
  ? { [Key in keyof Props]-?: Record<never, never> extends Pick<Props, Key> ? never : Key }[keyof Props]
  : never

/** The props argument of `renderEmail`: optional when the template has no required props. */
export type EmailRenderArgs<Props> = [RequiredKeys<Props>] extends [never] ? [props?: Props] : [props: Props]
