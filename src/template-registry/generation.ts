import type { DiscoveredEmailTemplate } from './discovery'

interface RegistryTypePaths {
  renderedEmail: string
}

function importPath(path: string): string {
  return JSON.stringify(path.replaceAll('\\', '/'))
}

interface RendererRegistryPaths {
  createEmailRenderer: string
  styleTable: string
  /**
   * Development and tests only: also export `inspectEmail`, imported as `createEmailInspector`
   * from the `createEmailRenderer` module, and `emailTemplates` for the preview. The production
   * registry exports only `renderEmail`.
   */
  inspect?: boolean
}

function templateEntries(templates: readonly DiscoveredEmailTemplate[]): string {
  return templates.map((template) => {
    const fixture = template.fixturePath
      ? `\n    fixture: () => import(${importPath(template.fixturePath)}),`
      : ''

    return `  [${JSON.stringify(template.name)}]: {
    component: () => import(${importPath(template.sourcePath)}),${fixture}
  },`
  }).join('\n')
}

/** Registry for the build-time Tailwind renderer (`#nuxt-email/registry`). */
export function generateEmailRendererRegistry(
  templates: readonly DiscoveredEmailTemplate[],
  paths: RendererRegistryPaths,
): string {
  const imports = paths.inspect ? 'createEmailInspector, createEmailRenderer' : 'createEmailRenderer'
  const inspect = paths.inspect ? '\nexport const inspectEmail = createEmailInspector(options)\nexport { emailTemplates }\n' : ''
  return `import { ${imports} } from ${importPath(paths.createEmailRenderer)}
import styleTable from ${importPath(paths.styleTable)}

const emailTemplates = Object.freeze({
${templateEntries(templates)}
})

const options = {
  templates: emailTemplates,
  styleTable,
}

export const renderEmail = createEmailRenderer(options)
${inspect}`
}

export function generateEmailTypes(
  templates: readonly DiscoveredEmailTemplate[],
  typePaths: RegistryTypePaths,
): string {
  const entries = templates.map((template) => {
    const fixture = template.fixturePath
      ? `\n    fixture: () => Promise<typeof import(${importPath(template.fixturePath)})>`
      : ''

    return `  ${JSON.stringify(template.name)}: {
    component: () => Promise<typeof import(${importPath(template.sourcePath)})>${fixture}
  }`
  })

  return `// Without this line, every declaration in the file is an export.
export {}

declare const emailTemplates: Readonly<{
${entries.join('\n')}
}>

type _EmailProps<Component> = keyof import(${importPath(typePaths.renderedEmail)}).EmailComponentProps<Component> extends never
  ? Record<string, never>
  : import(${importPath(typePaths.renderedEmail)}).EmailComponentProps<Component>

export type EmailTemplateProps = {
  [Name in keyof typeof emailTemplates]: _EmailProps<Awaited<ReturnType<(typeof emailTemplates)[Name]['component']>>['default']>
}

export function renderEmail<Name extends keyof EmailTemplateProps>(
  name: Name,
  ...args: import(${importPath(typePaths.renderedEmail)}).EmailRenderArgs<EmailTemplateProps[Name]>
): Promise<import(${importPath(typePaths.renderedEmail)}).RenderedEmail>
`
}
