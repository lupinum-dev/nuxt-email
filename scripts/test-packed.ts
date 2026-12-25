import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, relative, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { promisify } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'

interface PackageManifest {
  name?: unknown
  version?: unknown
  description?: unknown
  author?: unknown
  license?: unknown
  type?: unknown
  main?: unknown
  private?: unknown
  types?: unknown
  packageManager?: unknown
  publishConfig?: Record<string, unknown>
  files?: unknown
  engines?: Record<string, unknown>
  bugs?: Record<string, unknown>
  homepage?: unknown
  repository?: Record<string, unknown>
  exports?: Record<string, unknown>
  devDependencies?: Record<string, string>
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
}

interface CommandResult {
  durationMilliseconds: number
  stderr: string
  stdout: string
}

interface PnpmModulesState {
  storeDir?: unknown
}

interface PublicModuleProbe {
  checks: Record<string, boolean>
  resolved: Record<string, string>
}

interface RenderedEmail {
  html: string
  text: string
  subject?: string
}

interface FreshConsumerResult {
  freshInstallMilliseconds: number
  h3Resolution: string
  htmlBytes: number
  packageResolution: string
  run: number
  nuxtVersion: string
  typescriptVersion: string
  vueVersion: string
  nuxtVueVersion: string
  textBytes: number
  timingsMilliseconds: Record<string, number>
  vueServerRendererResolution: string
}

const executeFile = promisify(execFile)
const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const fixtureRoot = fileURLToPath(new URL('../test/fixtures/fresh-install', import.meta.url))
const maximumFreshInstallMilliseconds = 10 * 60 * 1_000
const textFilePattern = /\.(?:css|d\.ts|html|js|json|map|mjs|mts|txt)$/
const releaseContract = {
  name: '@lupinum/nuxt-email',
  repository: 'git+https://github.com/lupinum-dev/nuxt-email.git',
} as const

function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message)
  }
}

interface FrameworkVersions {
  nitro?: string
  nuxt: string
  typescript: string
  vue: string
}

export function consumerFrameworkVersions(source: PackageManifest): FrameworkVersions[] {
  const nuxt = source.peerDependencies?.nuxt?.match(/^>=(\d+\.\d+\.\d+) <(\d+)( \|\| \^5\.0\.0-0)?$/)
  const vue = source.peerDependencies?.vue?.match(/^\^(\d+\.\d+\.\d+)$/)
  invariant(nuxt && vue, 'Consumer trials require a bounded Nuxt range and caret Vue range with exact stable floors')
  invariant(Number(nuxt[2]) === Number(nuxt[1]!.split('.')[0]) + 1, 'Consumer trials require a single Nuxt major')
  const typescript = source.peerDependencies?.typescript?.match(/^~(\d+\.\d+\.\d+) \|\| ~(\d+\.\d+\.\d+)$/)
  invariant(typescript, 'Consumer trials require a TypeScript range of two tilde versions, the oldest first')
  const minimum = { nuxt: nuxt[1]!, typescript: typescript[1]!, vue: vue[1]! }
  const currentNuxt = source.devDependencies?.nuxt
  const currentVue = source.devDependencies?.vue
  invariant(typeof currentNuxt === 'string' && /^\d+\.\d+\.\d+$/.test(currentNuxt), 'Pin the development Nuxt version for consumer trials')
  invariant(typeof currentVue === 'string' && /^\d+\.\d+\.\d+$/.test(currentVue), 'Pin the development Vue version for consumer trials')
  const current = { nuxt: currentNuxt, typescript: typescript[2]!, vue: currentVue }
  for (const framework of ['nuxt', 'vue'] as const) {
    const floor = minimum[framework].split('.').map(Number)
    const version = current[framework].split('.').map(Number)
    const atLeastFloor = version[1]! > floor[1]! || (version[1] === floor[1] && version[2]! >= floor[2]!)
    invariant(version[0] === floor[0] && atLeastFloor, `Development ${framework} must satisfy its public peer range`)
  }
  if (!nuxt[3]) return [minimum, current]
  // Nuxt 5 is a preview: one pinned alpha, moved by hand. It leaves the server engine to the app.
  return [minimum, current, { ...current, nitro: '3.0.261221-rc', nuxt: '5.0.0-alpha.0' }]
}

export async function installedFrameworkVersions(directory: string, expected: FrameworkVersions): Promise<FrameworkVersions> {
  const installed = {
    nuxt: await readJson<{ version?: unknown }>(join(directory, 'node_modules/nuxt/package.json')),
    typescript: await readJson<{ version?: unknown }>(join(directory, 'node_modules/typescript/package.json')),
    vue: await readJson<{ version?: unknown }>(join(directory, 'node_modules/vue/package.json')),
  }
  for (const framework of ['nuxt', 'typescript', 'vue'] as const) {
    invariant(installed[framework].version === expected[framework], `Fresh consumer installed ${framework} ${String(installed[framework].version)} instead of ${expected[framework]}`)
  }
  return expected
}

function displayArgument(argument: string): string {
  return /^[\w./:=@+-]+$/.test(argument) ? argument : JSON.stringify(argument)
}

async function run(
  command: string,
  arguments_: string[],
  cwd: string,
  environment: NodeJS.ProcessEnv = {},
  timeoutMilliseconds?: number,
): Promise<CommandResult> {
  const renderedCommand = [command, ...arguments_].map(displayArgument).join(' ')
  process.stdout.write(`\n> ${renderedCommand}\n`)
  const startedAt = performance.now()

  try {
    const result = await executeFile(command, arguments_, {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        CI: 'true',
        ...environment,
      },
      maxBuffer: 50 * 1024 * 1024,
      timeout: timeoutMilliseconds,
    })
    const durationMilliseconds = performance.now() - startedAt
    process.stdout.write(`  passed in ${(durationMilliseconds / 1_000).toFixed(2)}s\n`)

    return {
      durationMilliseconds,
      stderr: result.stderr,
      stdout: result.stdout,
    }
  }
  catch (error) {
    const failure = error as Error & { stderr?: string, stdout?: string }
    const output = [failure.stdout, failure.stderr]
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .join('\n')
    throw new Error(
      `Packed consumer verification command failed: ${renderedCommand}${output ? `\n${output.trim()}` : ''}`,
      { cause: error },
    )
  }
}

async function collectFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? collectFiles(path) : [path]
  }))

  return files.flat().sort()
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T
}

function isInside(parent: string, child: string): boolean {
  const path = relative(parent, child).replaceAll('\\', '/')
  return path === '' || (path !== '..' && !path.startsWith('../'))
}

function assertSafeArchiveEntries(entries: readonly string[]): void {
  invariant(entries.length > 0, 'Packed tarball is empty')

  for (const entry of entries) {
    const normalized = entry.replace(/^\.\//, '').replaceAll('\\', '/')
    invariant(normalized.startsWith('package/'), `Packed tarball contains an unexpected root entry: ${entry}`)
    invariant(!normalized.split('/').includes('..'), `Packed tarball contains a traversal entry: ${entry}`)
  }
}

function assertPackedMetadata(source: PackageManifest, packed: PackageManifest): void {
  invariant(source.name === releaseContract.name, `Source package name must be ${releaseContract.name}`)
  invariant(packed.name === source.name, 'Packed package name differs from package.json')
  invariant(
    packed.version === source.version
    && typeof packed.version === 'string'
    && /^\d+\.\d+\.\d+(?:-[\dA-Z.-]+)?$/i.test(packed.version),
    'Packed package version must be a publishable semantic version matching package.json',
  )
  invariant(packed.private !== true, 'Packed release package cannot be private')
  invariant(typeof packed.description === 'string' && packed.description.trim().length > 0, 'Packed package needs a description')
  invariant(packed.license === 'MIT', 'Packed package license must be MIT')
  invariant(
    packed.author === 'Lupinum OG <info@lupinum.com> (https://lupinum.com)',
    'Packed package author must identify Lupinum OG',
  )
  invariant(packed.type === 'module', 'Packed package must declare ESM with type="module"')
  invariant(packed.main === './dist/module.mjs', 'Packed package main entry must be ./dist/module.mjs')
  invariant(packed.types === './dist/module.d.mts', 'Packed package types entry must be ./dist/module.d.mts')
  invariant(
    Array.isArray(packed.files)
    && packed.files.length === 3
    && packed.files.includes('CHANGELOG.md')
    && packed.files.includes('dist')
    && packed.files.includes('THIRD_PARTY_NOTICES'),
    'Packed files allowlist differs from the release package surface',
  )
  invariant(packed.engines?.node === source.engines?.node, 'Packed Node range differs from package.json')
  invariant(packed.repository?.type === 'git', 'Packed package repository type must be git')
  invariant(packed.repository?.url === releaseContract.repository, 'Packed package repository URL differs from the release repository')
  invariant(packed.publishConfig?.access === 'public', 'Packed scoped package must publish with public access')
  invariant(packed.homepage === 'https://nuxt-email.lupinum.com', 'Packed package homepage differs from the release homepage')
  invariant(packed.bugs?.url === 'https://github.com/lupinum-dev/nuxt-email/issues', 'Packed package issue URL differs from the release issue tracker')

  invariant(
    JSON.stringify(Object.keys(packed.exports ?? {}).sort())
    === JSON.stringify(['.', './agent-docs', './build', './errors', './render', './testing']),
    'Packed package exports differ from the intentional public surface',
  )

  const rootExport = packed.exports?.['.']
  invariant(typeof rootExport === 'object' && rootExport !== null, 'Packed package must export its module root')
  invariant('import' in rootExport && rootExport.import === './dist/module.mjs', 'Packed import export must point to ./dist/module.mjs')
  invariant('types' in rootExport && rootExport.types === './dist/module.d.mts', 'Packed type export must point to ./dist/module.d.mts')

  invariant(packed.exports?.['./agent-docs'] === './dist/agent/AGENTS.md', 'Packed package must export its installed documentation entry')

  for (const [subpath, importPath, typePath] of [
    ['./build', './dist/build.mjs', './dist/build.d.mts'],
    ['./render', './dist/runtime/render/index.js', './dist/runtime/render/index.d.ts'],
    ['./testing', './dist/testing.mjs', './dist/testing.d.mts'],
    ['./errors', './dist/runtime/errors.js', './dist/runtime/errors.d.ts'],
  ] as const) {
    const packageExport = packed.exports?.[subpath]
    invariant(typeof packageExport === 'object' && packageExport !== null, `Packed package must export its ${subpath} subpath`)
    invariant('import' in packageExport && packageExport.import === importPath, `Packed ${subpath} import export must point to ${importPath}`)
    invariant('types' in packageExport && packageExport.types === typePath, `Packed ${subpath} type export must point to ${typePath}`)
  }

  invariant(typeof packed.dependencies?.h3 === 'string', 'Packed preview handlers import h3, so h3 must be a direct runtime dependency')
  invariant(packed.peerDependencies?.nuxt === source.peerDependencies?.nuxt, 'Packed Nuxt peer range differs from package.json')
  invariant(packed.peerDependencies?.vue === source.peerDependencies?.vue, 'Packed Vue peer range differs from package.json')
  for (const name of ['nuxt', 'typescript', 'vue-tsc']) {
    invariant(packed.peerDependenciesMeta?.[name]?.optional === true, `Packed ${name} must be an optional peer dependency`)
    invariant(packed.dependencies?.[name] === undefined, `Packed ${name} must not be a runtime dependency`)
  }

  for (const [name, specifier] of Object.entries({
    ...packed.dependencies,
    ...packed.peerDependencies,
  })) {
    invariant(!/^(?:file|link|workspace):/.test(specifier), `Published dependency ${name} cannot use ${specifier}`)
  }
}

// `scripts/agent-docs.mjs` writes dist/agent/AGENTS.md as an index of the rendered docs pages.
// Agents in consuming projects follow its links, so every link must reach a packed page.
async function verifyAgentDocs(packageDirectory: string, version: unknown): Promise<void> {
  invariant(typeof version === 'string', 'Packed package has no version')
  const agentRoot = join(packageDirectory, 'dist/agent')
  const index = await readFile(join(agentRoot, 'AGENTS.md'), 'utf8')
  invariant(index.startsWith(`# ${releaseContract.name} ${version} documentation\n`), 'Packed agent docs do not name the packed version')
  const links = [...index.matchAll(/\]\((\.\/pages\/[^)\s]+)\)/g)].map(match => match[1]!)
  invariant(links.length > 0, 'Packed agent docs list no pages')
  const pages = new Set((await collectFiles(join(agentRoot, 'pages'))).map(path => relative(agentRoot, path).replaceAll('\\', '/')))
  for (const link of links) {
    invariant(pages.has(link.slice(2)), `Packed agent docs link to a missing page: ${link}`)
  }
}

async function readTextOutput(directory: string): Promise<{ paths: string[], text: string }> {
  const files = await collectFiles(directory)
  const textFiles = files.filter(path => textFilePattern.test(path))
  const contents = await Promise.all(textFiles.map(path => readFile(path, 'utf8')))

  return {
    paths: files.map(path => relative(directory, path).replaceAll('\\', '/')),
    text: contents.join('\n'),
  }
}

/**
 * The Convex guide tells users to render in a mutation, which runs in Convex's default runtime: a V8
 * isolate with web globals and no Node API. Bundle the generated registry with the esbuild settings of the
 * Convex CLI, which fail on a Node import, and render in a context that has only the web globals that the
 * renderer may use. A Node global such as `Buffer` or `process` fails the render.
 * The settings are a copy from convex 1.52.0 (`src/bundler/debugBundle.ts`), except the output format. The check
 * does not see a later change in Convex, so compare them when the guide or Convex changes.
 */
async function verifyConvexDefaultRuntime(consumerDirectory: string, installedPackageRoot: string): Promise<void> {
  const esbuild = pathToFileURL(createRequire(join(installedPackageRoot, 'package.json')).resolve('esbuild')).href
  await run(process.execPath, ['--input-type=module', '--eval', `
    import assert from 'node:assert/strict'
    import vm from 'node:vm'
    import esbuild from ${JSON.stringify(esbuild)}
    import { renderEmail } from './generated-emails/index.mjs'
    const { outputFiles } = await esbuild.build({
      stdin: { contents: "export { renderEmail } from './generated-emails/index.mjs'", resolveDir: '.' },
      bundle: true, write: false, platform: 'browser', target: 'esnext', conditions: ['convex', 'module'],
      define: { 'process.env.NODE_ENV': '"production"' }, minifySyntax: true, minifyIdentifiers: true, keepNames: true,
      format: 'iife', globalName: 'registry',
    })
    const context = vm.createContext({ TextDecoder, TextEncoder, URL, atob, btoa, console })
    vm.runInContext(outputFiles[0].text, context)
    const props = { name: 'Ada & Grace', destination: 'https://example.test/?a=1&b=2', items: ['One', 'Two'], brand: 'blue' }
    for (const [name, input] of [['welcome', props], ['every-component', { url: 'https://example.test/?a=1&b=2' }]]) {
      const isolated = await context.registry.renderEmail(name, input)
      assert.deepEqual({ ...isolated }, await renderEmail(name, input), 'The Convex default runtime bundle diverged from Node')
    }
  `], consumerDirectory)
}

async function verifyStandaloneConsumer(consumerDirectory: string, installedPackageRoot: string): Promise<void> {
  await cp(join(packageRoot, 'test/fixtures/standalone/emails'), join(consumerDirectory, 'standalone-emails'), { recursive: true })
  await run(process.execPath, ['--input-type=module', '--eval', `
    import { buildEmailRegistry } from '@lupinum/nuxt-email/build'
    import { mkdir, rename, writeFile } from 'node:fs/promises'
    import assert from 'node:assert/strict'
    import { createTestRenderer } from '@lupinum/nuxt-email/testing'
    await buildEmailRegistry({ rootDir: '.', templatesDir: 'standalone-emails', outDir: 'generated-emails' })
    const testRenderer = await createTestRenderer({ rootDir: '.', templatesDir: 'standalone-emails' })
    await rename('standalone-emails', 'standalone-emails-hidden')
    const { renderEmail } = await import('./generated-emails/index.mjs')
    const emails = await Promise.all(['Ada', 'Grace'].map(name => renderEmail('welcome', {
      name, destination: 'https://example.test', items: ['One', 'Two'], brand: 'blue',
    })))
    assert.deepEqual(emails.map(email => email.subject), ['Welcome, Ada', 'Welcome, Grace'])
    assert.ok(emails[0].html.includes('font-weight:700'))
    assert.ok(emails[0].text.includes('https://example.test'))
    const tested = await testRenderer.renderEmail('welcome', {
      name: 'Ada', destination: 'https://example.test', items: ['One', 'Two'], brand: 'blue',
    })
    assert.deepEqual(tested, emails[0], 'createTestRenderer diverged from the built registry')
    for (const [variant, owner, rule] of [
      ['*:bg-red-500', '__bg-red-500', '.__bg-red-500>*{background-color:#fb2c36!important}'],
      ['**:text-blue-500', '___text-blue-500', '.___text-blue-500 *{color:#2b7fff!important}'],
      ['sm:bg-red-500', 'sm_bg-red-500', '@media (min-width:640px){.sm_bg-red-500{background-color:#fb2c36!important}}'],
    ]) {
      const { html } = await renderEmail('css-variants', { variant })
      const style = html.match(/<style>(.*?)<\\/style>/s)?.[1] ?? ''
      assert.ok(style.includes(rule), 'Packed ' + variant + ' lost its condition or style')
      assert.match(html, new RegExp('<p[^>]* class="' + owner + '"[^>]*><span>Child content</span>'), 'Packed ' + variant + ' lost the class on its owner')
      assert.doesNotMatch(html.replace(/<style>.*?<\\/style>/s, ''), /style="[^"]*(background-color|color:rgb\\(43)/, 'Packed ' + variant + ' leaked a conditional style inline')
    }
    // Unsupported Tailwind conditions fail the build, not the render.
    await mkdir('unsupported-emails')
    await writeFile('unsupported-emails/container.vue', '<template><EEmail subject="x" lang="en" class="@sm:bg-red-500" /></template>')
    await assert.rejects(
      buildEmailRegistry({ rootDir: '.', templatesDir: 'unsupported-emails', outDir: 'unsupported-output' }),
      /@container rules are not supported/,
    )
    const render = await import('@lupinum/nuxt-email/render')
    const testing = await import('@lupinum/nuxt-email/testing')
    const errors = await import('@lupinum/nuxt-email/errors')
    assert.equal(render.EmailRenderError, errors.EmailRenderError)
    assert.equal(render.UnknownEmailTemplateError, errors.UnknownEmailTemplateError)
    assert.equal(testing.EmailRenderError, errors.EmailRenderError)
    assert.equal(testing.UnknownEmailTemplateError, errors.UnknownEmailTemplateError)
  `], consumerDirectory)
  await verifyConvexDefaultRuntime(consumerDirectory, installedPackageRoot)
  const check = join(consumerDirectory, 'standalone-types.mts')
  await writeFile(check, `import { renderEmail } from './generated-emails/index.mjs'
renderEmail('welcome', { name: 'Ada', destination: 'url', items: [] })
// @ts-expect-error missing required props
renderEmail('welcome', { name: 'Ada' })
// @ts-expect-error imported prop type
renderEmail('welcome', { name: 'Ada', destination: 'url', items: [42] })
// @ts-expect-error closed template registry
renderEmail('missing', {})
`)
  // TypeScript 6 rejects file arguments in a directory that has a tsconfig.json.
  const checkConfig = join(consumerDirectory, 'standalone-types.json')
  await writeFile(checkConfig, JSON.stringify({
    compilerOptions: { noEmit: true, strict: true, skipLibCheck: true, target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext' },
    files: [check],
  }))
  const packageRequire = createRequire(join(installedPackageRoot, 'package.json'))
  await run(process.execPath, [packageRequire.resolve('typescript/bin/tsc'), '-p', checkConfig], consumerDirectory)
  const module = await readFile(join(consumerDirectory, 'generated-emails/index.mjs'), 'utf8')
  invariant(!/NUXT_EMAIL_STANDALONE_FIXTURE_SECRET|vue-tsc|compiler-sfc|\/testing/.test(module), 'Standalone runtime contains build-only or preview code')
}

/** A Convex or Node backend installs the package without Nuxt and builds the same registry. */
async function verifyConsumerWithoutNuxt(
  temporaryRoot: string,
  tarballPath: string,
  workspaceStore: string,
  frameworks: FrameworkVersions,
  packageManager: string,
): Promise<void> {
  const consumerDirectory = join(temporaryRoot, 'consumer-without-nuxt')
  await mkdir(consumerDirectory)
  const fixture = await readJson<PackageManifest & { dependencies: Record<string, string> }>(join(fixtureRoot, 'package.json'))
  await cp(join(fixtureRoot, 'pnpm-workspace.yaml'), join(consumerDirectory, 'pnpm-workspace.yaml'))
  await writeFile(join(consumerDirectory, 'package.json'), `${JSON.stringify({
    name: 'nuxt-email-without-nuxt',
    private: true,
    type: 'module',
    packageManager,
    dependencies: {
      '@lupinum/nuxt-email': `file:${relative(consumerDirectory, tarballPath).replaceAll('\\', '/')}`,
      'typescript': frameworks.typescript,
      'vue': frameworks.vue,
      'vue-tsc': fixture.dependencies['vue-tsc'],
    },
  }, null, 2)}\n`, 'utf8')
  process.stdout.write('\n=== Consumer without Nuxt ===\n')
  await run('pnpm', ['install', '--no-frozen-lockfile', '--package-import-method=copy', '--store-dir', workspaceStore], consumerDirectory)
  const lockfile = await readFile(join(consumerDirectory, 'pnpm-lock.yaml'), 'utf8')
  invariant(!/^ {2}nuxt@/m.test(lockfile), 'The package installs Nuxt in a project without Nuxt')
  await verifyStandaloneConsumer(consumerDirectory, await realpath(join(consumerDirectory, 'node_modules/@lupinum/nuxt-email')))
  process.stdout.write('  Consumer passed: without Nuxt\n')
}

async function verifyFreshConsumer(
  runNumber: number,
  temporaryRoot: string,
  tarballPath: string,
  workspaceStore: string,
  packedManifest: PackageManifest,
  frameworks: FrameworkVersions,
  packageManager: string,
): Promise<FreshConsumerResult> {
  const freshInstallStartedAt = performance.now()
  const consumerDirectory = join(temporaryRoot, `fresh-consumer-${runNumber}`)
  const timingsMilliseconds: Record<string, number> = {}
  const fixtureMaterializationStartedAt = performance.now()
  await cp(fixtureRoot, consumerDirectory, { recursive: true })
  timingsMilliseconds.fixtureMaterialization = performance.now() - fixtureMaterializationStartedAt

  const consumerManifestPath = join(consumerDirectory, 'package.json')
  const consumerManifest = await readJson<PackageManifest & { dependencies: Record<string, string> }>(consumerManifestPath)
  invariant(consumerManifest.dependencies['@lupinum/nuxt-email'] === 'file:__NUXT_EMAIL_TARBALL__', 'Fresh-install fixture lost its tarball placeholder')
  invariant(consumerManifest.dependencies.nuxt === '__NUXT_VERSION__' && consumerManifest.dependencies.typescript === '__TYPESCRIPT_VERSION__' && consumerManifest.dependencies.vue === '__VUE_VERSION__', 'Fresh-install fixture must derive framework versions from package.json')
  Object.assign(consumerManifest.dependencies, frameworks)
  // Consumers live outside the repository, so Corepack would otherwise pick its newest pnpm.
  consumerManifest.packageManager = packageManager
  consumerManifest.dependencies['@lupinum/nuxt-email'] = `file:${relative(consumerDirectory, tarballPath).replaceAll('\\', '/')}`
  await writeFile(consumerManifestPath, `${JSON.stringify(consumerManifest, null, 2)}\n`, 'utf8')

  if (frameworks.nitro) {
    // Nuxt 5 does not auto-import the h3 helpers in server routes.
    const routePath = join(consumerDirectory, 'server/api/email.get.ts')
    await writeFile(routePath, `import { defineEventHandler } from 'nuxt/server'\n${await readFile(routePath, 'utf8')}`, 'utf8')
  }

  process.stdout.write(`\n=== Fresh consumer: Nuxt ${frameworks.nuxt}, Vue ${frameworks.vue}, TypeScript ${frameworks.typescript} ===\n`)
  const installStartedAt = performance.now()
  const installArguments = [
    'install',
    '--no-frozen-lockfile',
    '--package-import-method=copy',
    '--store-dir',
    workspaceStore,
  ]
  // Strict quarantine needs publication timestamps, which offline metadata can omit.
  await run('pnpm', installArguments, consumerDirectory)
  timingsMilliseconds.install = performance.now() - installStartedAt
  const installedFrameworks = await installedFrameworkVersions(consumerDirectory, frameworks)

  const installedPackageRoot = await realpath(join(consumerDirectory, 'node_modules/@lupinum/nuxt-email'))
  invariant(isInside(temporaryRoot, installedPackageRoot), `Fresh install resolved @lupinum/nuxt-email outside its temporary app: ${installedPackageRoot}`)
  invariant(!isInside(packageRoot, installedPackageRoot), 'Fresh install resolved @lupinum/nuxt-email from the source checkout')
  invariant(!(await collectFiles(installedPackageRoot)).some(path => relative(installedPackageRoot, path).startsWith('src/')), 'Installed package contains source files')

  const installedManifest = await readJson<PackageManifest>(join(installedPackageRoot, 'package.json'))
  invariant(installedManifest.name === releaseContract.name, 'Installed package name differs from the release contract')
  invariant(installedManifest.version === packedManifest.version, 'Installed package version differs from the packed tarball')

  const standaloneStartedAt = performance.now()
  await verifyStandaloneConsumer(consumerDirectory, installedPackageRoot)
  timingsMilliseconds.standaloneRegistry = performance.now() - standaloneStartedAt

  const publicProbeMarker = 'NUXT_EMAIL_PUBLIC_MODULE_PROBE:'
  const publicProbe = await run(process.execPath, [
    '--input-type=module',
    '--eval',
    `const specifiers = ${JSON.stringify([
      '@lupinum/nuxt-email/errors',
      '@lupinum/nuxt-email/testing',
    ])};`
    + ` const resolved = Object.fromEntries(specifiers.map(specifier => [specifier, import.meta.resolve(specifier)]));`
    + ` const [errors, testing] = await Promise.all(specifiers.map(specifier => import(specifier)));`
    + ` let defineEmailRemoved = false; try { import.meta.resolve('@lupinum/nuxt-email/define-email') } catch { defineEmailRemoved = true }`
    + ` const renderError = new errors.EmailRenderError('welcome', new Error('cause'));`
    + ` const checks = {`
    + ` defineEmailRemoved,`
    + ` emailRenderError: typeof errors.EmailRenderError === 'function',`
    + ` emailRenderErrorContract: renderError.templateName === 'welcome' && !('componentName' in renderError) && renderError.cause?.message === 'cause',`
    + ` unknownTemplateError: typeof errors.UnknownEmailTemplateError === 'function',`
    + ` errorsSurface: JSON.stringify(Object.keys(errors).sort()) === JSON.stringify(['EmailRenderError', 'UnknownEmailTemplateError']),`
    + ` createTestRenderer: typeof testing.createTestRenderer === 'function',`
    + ` testingSurface: JSON.stringify(Object.keys(testing).sort()) === JSON.stringify(['EmailRenderError', 'UnknownEmailTemplateError', 'createTestRenderer']),`
    + ` testingErrorIdentity: testing.EmailRenderError === errors.EmailRenderError && testing.UnknownEmailTemplateError === errors.UnknownEmailTemplateError } ;`
    + ` process.stdout.write(${JSON.stringify(publicProbeMarker)} + JSON.stringify({ checks, resolved }));`,
  ], consumerDirectory)
  const publicProbeStart = publicProbe.stdout.indexOf(publicProbeMarker)
  invariant(publicProbeStart >= 0, 'Packed public-subpath probe did not emit its result marker')
  const publicModules = JSON.parse(
    publicProbe.stdout.slice(publicProbeStart + publicProbeMarker.length),
  ) as PublicModuleProbe
  for (const [check, passed] of Object.entries(publicModules.checks)) {
    invariant(passed, `Packed public-subpath probe failed: ${check}`)
  }
  for (const [specifier, resolvedUrl] of Object.entries(publicModules.resolved)) {
    invariant(resolvedUrl.startsWith('file:'), `Packed ${specifier} resolved to a non-file URL: ${resolvedUrl}`)
    const resolvedPath = fileURLToPath(resolvedUrl)
    invariant(isInside(installedPackageRoot, resolvedPath), `Packed ${specifier} resolved outside the installed package: ${resolvedPath}`)
  }

  const consumerRequire = createRequire(join(consumerDirectory, 'package.json'))
  const previewHandlerPath = join(installedPackageRoot, 'dist/runtime/dev-preview/page.get.js')
  const renderEmailPath = join(installedPackageRoot, 'dist/runtime/render-email.js')
  const h3Resolution = await realpath(createRequire(pathToFileURL(previewHandlerPath)).resolve('h3'))
  const vueServerRendererResolution = await realpath(createRequire(pathToFileURL(renderEmailPath)).resolve('vue/server-renderer'))
  invariant(isInside(temporaryRoot, h3Resolution), `Packed h3 import escaped the isolated consumer: ${h3Resolution}`)
  invariant(isInside(temporaryRoot, vueServerRendererResolution), `Packed vue/server-renderer import escaped the isolated consumer: ${vueServerRendererResolution}`)
  const h3Module = await import(pathToFileURL(h3Resolution).href)
  const vueServerRendererModule = await import(pathToFileURL(vueServerRendererResolution).href)
  const previewPageModule = await import(pathToFileURL(previewHandlerPath).href)
  invariant(typeof h3Module.defineEventHandler === 'function', 'Installed h3 runtime does not export defineEventHandler')
  invariant(typeof vueServerRendererModule.renderToString === 'function', 'Vue peer does not provide vue/server-renderer')
  invariant(typeof previewPageModule.default === 'function', 'Packed development preview page is not importable')
  invariant(
    typeof previewPageModule.PREVIEW_PAGE_HTML === 'string'
    && previewPageModule.PREVIEW_PAGE_HTML.includes('NUXT_EMAIL_PREVIEW_PAGE_V01'),
    'Packed development preview page omitted its CSS, script, or stable page marker',
  )

  const prepare = await run('pnpm', ['exec', 'nuxt', 'prepare'], consumerDirectory)
  timingsMilliseconds.prepare = prepare.durationMilliseconds
  const tests = await run('pnpm', ['exec', 'vitest', 'run'], consumerDirectory)
  timingsMilliseconds.tests = tests.durationMilliseconds
  // The testing guide tells users to check typed tests with this configuration.
  const testTypes = await run('pnpm', ['exec', 'vue-tsc', '--noEmit', '-p', 'test/tsconfig.json'], consumerDirectory)
  timingsMilliseconds.testTypes = testTypes.durationMilliseconds
  const serverTypes = await run('pnpm', [
    'exec',
    'vue-tsc',
    '--noEmit',
    '-p',
    '.nuxt/tsconfig.server.json',
  ], consumerDirectory)
  timingsMilliseconds.serverTypes = serverTypes.durationMilliseconds
  const configTypes = await run('pnpm', [
    'exec',
    'vue-tsc',
    '--noEmit',
    '-p',
    '.nuxt/tsconfig.node.json',
  ], consumerDirectory)
  timingsMilliseconds.configTypes = configTypes.durationMilliseconds
  const build = await run('pnpm', ['exec', 'nuxt', 'build'], consumerDirectory, { NODE_ENV: 'production' })
  timingsMilliseconds.build = build.durationMilliseconds

  const nuxtRequire = createRequire(consumerRequire.resolve('nuxt/package.json'))
  const nuxtVue = await readJson<{ version: string }>(nuxtRequire.resolve('vue/package.json'))
  const packageVue = await readJson<{ version: string }>(createRequire(join(installedPackageRoot, 'package.json')).resolve('vue/package.json'))
  invariant(packageVue.version === frameworks.vue, 'Packed Email renderer did not resolve the requested Vue peer')

  const outputDirectory = join(consumerDirectory, '.output')
  const publicOutput = await readTextOutput(join(outputDirectory, 'public'))
  const serverOutput = await readTextOutput(join(outputDirectory, 'server'))
  const productionText = `${publicOutput.text}\n${serverOutput.text}`

  const templateSentinel = 'NUXT_EMAIL_FRESH_TEMPLATE_4D91'
  invariant(!publicOutput.text.includes(templateSentinel), 'Email template leaked into the production client bundle')
  invariant(serverOutput.text.includes(templateSentinel), 'Production server bundle omitted the discovered email template')
  invariant(!productionText.includes('NUXT_EMAIL_FRESH_FIXTURE_ONLY_8B27'), 'Development email fixture leaked into the production bundle')
  invariant(!productionText.includes('NUXT_EMAIL_PREVIEW_PAGE_V01'), 'Development preview page leaked into the production bundle')
  invariant(!productionText.includes('route: \'/__email\''), 'Development preview page route leaked into production')
  invariant(!productionText.includes('route: \'/__email/api/templates\''), 'Development template-list route leaked into production')
  invariant(!productionText.includes('route: \'/__email/render\''), 'Development preview-render route leaked into production')
  invariant(!serverOutput.paths.some(path => path.includes('/__email')), 'Production output emitted a preview route file')
  invariant(!serverOutput.paths.some(path => path.includes('.fixtures.')), 'Production output emitted a fixture module')

  const deployedOutputDirectory = join(temporaryRoot, `deployed-output-${runNumber}`)
  await cp(outputDirectory, deployedOutputDirectory, { recursive: true })
  const renderRoutes = (await collectFiles(join(deployedOutputDirectory, 'server')))
    .filter(path => /\/(?:chunks\/routes\/api\/email\.get|_routes\/api\/email)\.mjs$/.test(path.replaceAll('\\', '/')))
  invariant(renderRoutes.length === 1, `Expected one built email route, received ${renderRoutes.length}`)
  const routeUrl = pathToFileURL(renderRoutes[0]!).href
  const productionResultStart = 'NUXT_EMAIL_RELEASE_RENDER_RESULT_START'
  const productionResultEnd = 'NUXT_EMAIL_RELEASE_RENDER_RESULT_END'
  // Nitro emits the route handler as a bare `export default` for a light module
  // graph, but re-exports it through a frozen Module namespace (its lazy loader
  // takes `import(route).then(n => n.e)`) once a shared module — e.g.
  // the renderer module used by the template — is hoisted into
  // this chunk. Resolve the handler for both shapes exactly as Nitro does before
  // rendering, so this probe exercises the real production handler.
  const resolveHandler
    = `(route) => { const ns = typeof route.default === 'function' ? route`
      + ` : Object.values(route).find((value) => value && typeof value === 'object' && typeof value.default === 'function');`
      + ` const handler = ns && ns.default;`
      + ` if (typeof handler !== 'function') { process.stderr.write('Built email route exposed no callable handler; exports: ' + Object.keys(route).join(', ')); process.exit(3); }`
      + ` return handler; }`
  const consumerNodeModules = join(consumerDirectory, 'node_modules')
  const hiddenConsumerNodeModules = join(consumerDirectory, '.node_modules-release-verifier-hidden')
  await rename(consumerNodeModules, hiddenConsumerNodeModules)
  let productionRender: CommandResult
  try {
    productionRender = await run(process.execPath, [
      '--input-type=module',
      '--eval',
      `try { const route = await import(${JSON.stringify(routeUrl)}); const handler = (${resolveHandler})(route); const event = { req: new Request('http://localhost/api/email') }; const first = await handler(event); const second = await handler(event); const payload = ${JSON.stringify(productionResultStart)} + JSON.stringify({ first, second }) + ${JSON.stringify(productionResultEnd)}; process.stdout.write(payload, () => process.exit(0)); } catch (error) { console.error(error); if (error && typeof error === 'object' && 'cause' in error) console.error('Caused by:', error.cause); process.exit(2); }`,
    ], deployedOutputDirectory, { NODE_ENV: 'production' }, 30_000)
  }
  finally {
    await rename(hiddenConsumerNodeModules, consumerNodeModules)
  }
  timingsMilliseconds.productionRender = productionRender.durationMilliseconds
  const resultStart = productionRender.stdout.indexOf(productionResultStart)
  const resultEnd = productionRender.stdout.indexOf(
    productionResultEnd,
    resultStart + productionResultStart.length,
  )
  const probeOutputTail = (label: string, output: string): string => {
    const trimmed = output.trim()
    return trimmed.length === 0 ? `` : `\n  ${label} tail:\n${trimmed.split(/\r?\n/).slice(-20).map(line => `    ${line}`).join('\n')}`
  }
  invariant(
    resultStart >= 0 && resultEnd > resultStart,
    'Production route probe did not emit its result markers.'
    + ' The bundled chunk likely threw before rendering (e.g. a runtime-dynamic'
    + ` require that cannot resolve from the virtual bundle entry).${probeOutputTail('stderr', productionRender.stderr)}${probeOutputTail('stdout', productionRender.stdout)}`,
  )
  const serializedResult = productionRender.stdout.slice(
    resultStart + productionResultStart.length,
    resultEnd,
  )
  const rendered = JSON.parse(serializedResult) as { first: RenderedEmail, second: RenderedEmail }

  invariant(JSON.stringify(rendered.first) === JSON.stringify(rendered.second), 'Two production renders were not byte-identical')
  invariant(rendered.first.html.startsWith('<!DOCTYPE html'), 'Production render did not return a complete HTML document')
  invariant(rendered.first.html.includes(templateSentinel), 'Production render omitted the email template sentinel')
  invariant(rendered.first.html.includes('Order 7319 for Ada &amp; Lin'), 'Production render did not escape and render typed props')
  invariant(rendered.first.text.includes('Order 7319 for Ada & Lin'), 'Production plain text did not preserve the rendered content')
  invariant(rendered.first.text.includes('View order https://example.com/orders/7319'), 'Production plain text did not preserve the email link')
  invariant(rendered.first.subject === 'Order 7319 confirmed', 'Production render did not preserve the computed subject')
  const tested = await readFile(join(consumerDirectory, 'test-render.json'), 'utf8')
  invariant(tested === JSON.stringify(rendered.first), 'createTestRenderer diverged from the production render')
  invariant(/<style>@media[^<]*sm_text-lg/.test(rendered.first.html), 'Production render omitted the Tailwind head rule')

  const freshInstallMilliseconds = performance.now() - freshInstallStartedAt
  invariant(
    freshInstallMilliseconds < maximumFreshInstallMilliseconds,
    `Fresh install ${runNumber} took ${(freshInstallMilliseconds / 1_000).toFixed(2)}s, exceeding the ten-minute release criterion`,
  )

  return {
    freshInstallMilliseconds,
    h3Resolution: relative(consumerDirectory, h3Resolution).replaceAll('\\', '/'),
    htmlBytes: Buffer.byteLength(rendered.first.html),
    packageResolution: relative(consumerDirectory, installedPackageRoot).replaceAll('\\', '/'),
    run: runNumber,
    nuxtVersion: installedFrameworks.nuxt,
    typescriptVersion: installedFrameworks.typescript,
    vueVersion: installedFrameworks.vue,
    nuxtVueVersion: nuxtVue.version,
    textBytes: Buffer.byteLength(rendered.first.text),
    timingsMilliseconds,
    vueServerRendererResolution: relative(consumerDirectory, vueServerRendererResolution).replaceAll('\\', '/'),
  }
}

async function testPackedPackage(): Promise<void> {
  const sourceManifest = await readJson<PackageManifest>(join(packageRoot, 'package.json'))
  const frameworkTargets = consumerFrameworkVersions(sourceManifest)
  invariant(
    typeof sourceManifest.packageManager === 'string' && /^pnpm@\d+\.\d+\.\d+$/.test(sourceManifest.packageManager),
    'package.json must pin pnpm with packageManager before packed consumer verification',
  )
  const expectedPnpmVersion = sourceManifest.packageManager.slice('pnpm@'.length)
  const pnpmVersion = (await run('pnpm', ['--version'], packageRoot)).stdout.trim()
  invariant(pnpmVersion === expectedPnpmVersion, `Expected pnpm ${expectedPnpmVersion}, received ${pnpmVersion}`)

  const temporaryRoot = await realpath(await mkdtemp(join(tmpdir(), 'nuxt-email-packed-')))
  const artifactDirectory = join(temporaryRoot, 'artifacts')
  const tarballPath = join(artifactDirectory, 'lupinum-nuxt-email.tgz')
  const inspectionDirectory = join(temporaryRoot, 'package-inspection')

  try {
    await mkdir(artifactDirectory)
    await mkdir(inspectionDirectory)

    const pack = await run('pnpm', ['pack', '--out', tarballPath], packageRoot)
    invariant((await stat(tarballPath)).isFile(), 'pnpm pack did not create the expected tarball')

    const archiveList = await run('tar', ['-tzf', tarballPath], temporaryRoot)
    const archiveEntries = archiveList.stdout.split(/\r?\n/).filter(Boolean)
    assertSafeArchiveEntries(archiveEntries)
    await run('tar', ['-xzf', tarballPath, '-C', inspectionDirectory], temporaryRoot)

    const inspectedPackageRoot = join(inspectionDirectory, 'package')
    const packedFiles = (await collectFiles(inspectedPackageRoot))
      .map(path => relative(inspectedPackageRoot, path).replaceAll('\\', '/'))
    const packedManifest = await readJson<PackageManifest>(join(inspectedPackageRoot, 'package.json'))
    assertPackedMetadata(sourceManifest, packedManifest)

    for (const requiredFile of [
      'LICENSE',
      'README.md',
      'CHANGELOG.md',
      'THIRD_PARTY_NOTICES',
      'dist/module.mjs',
      'dist/module.d.mts',
      'dist/build.mjs',
      'dist/build.d.mts',
      'dist/runtime/render/index.js',
      'dist/runtime/render/index.d.ts',
      'dist/types.d.mts',
      'dist/runtime/render-email.js',
      'dist/runtime/errors.js',
      'dist/runtime/errors.d.ts',
      'dist/testing.mjs',
      'dist/testing.d.mts',
      'dist/runtime/dev-preview/page-script.js',
      'dist/runtime/dev-preview/page.css.js',
      'dist/runtime/dev-preview/page.get.js',
      'dist/runtime/dev-preview/render.get.js',
      'dist/runtime/dev-preview/templates.get.js',
      'dist/agent/AGENTS.md',
    ]) {
      invariant(packedFiles.includes(requiredFile), `Packed package is missing ${requiredFile}`)
    }
    const allowedTopLevelFiles = new Set([
      'CHANGELOG.md',
      'LICENSE',
      'README.md',
      'THIRD_PARTY_NOTICES',
      'package.json',
    ])
    const allowedPackageFile = (path: string) => (
      allowedTopLevelFiles.has(path)
      || path.startsWith('dist/')
    )
    invariant(
      packedFiles.every(allowedPackageFile),
      `Packed package contains files outside the release allowlist: ${packedFiles.filter(path => !allowedPackageFile(path)).join(', ')}`,
    )
    invariant(
      packedFiles.every(path => !path.startsWith('docs/')),
      'Packed package contains repository-only documentation instead of linking to the canonical documentation site',
    )
    invariant(
      packedFiles.every(path => !/(?:^|\/)(?:node_modules|playground|scripts|src|test)(?:\/|$)/.test(path)),
      'Packed package contains workspace-only source, test, script, playground, or dependency files',
    )
    invariant(packedFiles.every(path => !path.includes('.fixtures.')), 'Packed package contains an email fixture module')
    await verifyAgentDocs(inspectedPackageRoot, packedManifest.version)

    const packedReadme = await readFile(join(inspectedPackageRoot, 'README.md'), 'utf8')
    for (const requiredText of ['wordmark-light.svg', '@lupinum/nuxt-email', 'renderEmail']) {
      invariant(packedReadme.includes(requiredText), `Packed README is missing required text: ${requiredText}`)
    }
    for (const scaffoldText of [
      'Get your module up and running quickly.',
      'My new Nuxt module for doing amazing things.',
      'npx nuxt module add my-module',
      'your-org/my-module',
      'Nuxt module playground',
    ]) {
      invariant(!packedReadme.includes(scaffoldText), `Packed README contains scaffold text: ${scaffoldText}`)
    }
    const localReadmeLinks = [...packedReadme.matchAll(/\]\((?![#a-z]+:)([^)]+)\)/gi)]
      .map(match => match[1]!.split('#', 1)[0]!.replace(/^\.\//, ''))
      .filter(Boolean)
    for (const linkedPath of localReadmeLinks) {
      invariant(packedFiles.includes(linkedPath), `Packed README links to a missing local file: ${linkedPath}`)
    }

    const sourceLicense = await readFile(join(packageRoot, 'LICENSE'), 'utf8')
    const packedLicense = await readFile(join(inspectedPackageRoot, 'LICENSE'), 'utf8')
    invariant(packedLicense === sourceLicense, 'Packed LICENSE must preserve the workspace license byte-for-byte')

    const sourceThirdPartyNotices = await readFile(join(packageRoot, 'THIRD_PARTY_NOTICES'), 'utf8')
    const packedThirdPartyNotices = await readFile(join(inspectedPackageRoot, 'THIRD_PARTY_NOTICES'), 'utf8')
    for (const noticeText of [
      'Copyright 2024 Plus Five Five, Inc',
      'Permission is hereby granted, free of charge',
      'THE SOFTWARE IS PROVIDED "AS IS"',
    ]) {
      invariant(sourceThirdPartyNotices.includes(noticeText), `THIRD_PARTY_NOTICES is missing: ${noticeText}`)
    }
    invariant(
      packedThirdPartyNotices === sourceThirdPartyNotices,
      'Packed THIRD_PARTY_NOTICES must preserve the complete workspace notice byte-for-byte',
    )

    const modulesState = await readJson<PnpmModulesState>(join(packageRoot, 'node_modules/.modules.yaml'))
    invariant(
      typeof modulesState.storeDir === 'string' && modulesState.storeDir.length > 0,
      'The workspace install does not record a pnpm store directory in node_modules/.modules.yaml',
    )
    const workspaceStore = modulesState.storeDir
    const consumers: FreshConsumerResult[] = []
    const consumerFailures: Error[] = []
    let runNumber = 0
    for (const frameworks of frameworkTargets) {
      try {
        consumers.push(await verifyFreshConsumer(
          ++runNumber,
          temporaryRoot,
          tarballPath,
          workspaceStore,
          packedManifest,
          frameworks,
          sourceManifest.packageManager,
        ))
        process.stdout.write(`  Consumer passed: Nuxt ${frameworks.nuxt}, Vue ${frameworks.vue}, TypeScript ${frameworks.typescript}\n`)
      }
      catch (error) {
        const failure = new Error(`Consumer failed: Nuxt ${frameworks.nuxt}, Vue ${frameworks.vue}, TypeScript ${frameworks.typescript}`, { cause: error })
        consumerFailures.push(failure)
        process.stderr.write(`${failure.message}\n${error instanceof Error ? error.message : String(error)}\n`)
      }
    }

    const plain = frameworkTargets[1]!
    try {
      await verifyConsumerWithoutNuxt(temporaryRoot, tarballPath, workspaceStore, plain, sourceManifest.packageManager)
    }
    catch (error) {
      const failure = new Error('Consumer failed: without Nuxt', { cause: error })
      consumerFailures.push(failure)
      process.stderr.write(`${failure.message}\n${error instanceof Error ? error.message : String(error)}\n`)
    }

    if (consumerFailures.length) throw new AggregateError(consumerFailures, 'Release consumer verification failed')

    const tarballBytes = (await stat(tarballPath)).size
    const tarballSha256 = createHash('sha256').update(await readFile(tarballPath)).digest('hex')
    process.stdout.write(`\n${JSON.stringify({
      package: `${packedManifest.name}@${packedManifest.version}`,
      source: {
        node: process.version,
        pnpm: pnpmVersion,
        frameworkTargets,
      },
      tarball: {
        bytes: tarballBytes,
        files: packedFiles.length,
        name: basename(tarballPath),
        sha256: tarballSha256,
      },
      packSeconds: Number((pack.durationMilliseconds / 1_000).toFixed(3)),
      consumers: consumers.map(consumer => ({
        run: consumer.run,
        nuxt: consumer.nuxtVersion,
        typescript: consumer.typescriptVersion,
        vue: consumer.vueVersion,
        nuxtInternalVue: consumer.nuxtVueVersion,
        isolatedResolution: {
          h3: consumer.h3Resolution,
          package: consumer.packageResolution,
          vueServerRenderer: consumer.vueServerRendererResolution,
        },
        production: {
          htmlBytes: consumer.htmlBytes,
          previewAndFixturesExcluded: true,
          publicErrorIdentityPreserved: true,
          textBytes: consumer.textBytes,
          twoRendersByteIdentical: true,
        },
        timingsSeconds: Object.fromEntries(Object.entries({
          ...consumer.timingsMilliseconds,
          freshInstall: consumer.freshInstallMilliseconds,
        }).map(([name, milliseconds]) => [name, Number((milliseconds / 1_000).toFixed(3))])),
      })),
    }, null, 2)}\n`)
  }
  finally {
    await rm(temporaryRoot, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(await realpath(process.argv[1])).href) {
  await testPackedPackage().catch((error) => {
    const message = error instanceof Error ? error.stack ?? error.message : String(error)
    process.stderr.write(`\nPacked consumer verification failed:\n${message}\n`)
    process.exitCode = 1
  })
}
