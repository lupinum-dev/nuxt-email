import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadNuxt } from '@nuxt/kit'
import { afterEach, describe, expect, it } from 'vitest'
import NuxtEmail from '../src/module'

const temporaryDirectories: string[] = []
const workspaceDirectory = fileURLToPath(new URL('..', import.meta.url))

async function loadFixtureNuxt(options?: Record<string, unknown>) {
  const rootDir = await mkdtemp(join(tmpdir(), 'nuxt-email-options-'))
  temporaryDirectories.push(rootDir)
  await mkdir(join(rootDir, 'app'), { recursive: true })
  await writeFile(join(rootDir, 'app/app.vue'), '<template><div>fixture</div></template>')

  return loadNuxt({
    cwd: workspaceDirectory,
    dev: false,
    overrides: {
      compatibilityDate: '2025-07-15',
      devtools: { enabled: false },
      modules: options ? [[NuxtEmail, options] as never] : [NuxtEmail],
      modulesDir: [join(workspaceDirectory, 'node_modules')],
      rootDir,
    },
    ready: false,
  })
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => {
    return rm(directory, { force: true, recursive: true })
  }))
})

describe('Nuxt email module options', () => {
  it('uses the published package identity and compatibility range', async () => {
    const packageManifest = JSON.parse(
      await readFile(join(workspaceDirectory, 'package.json'), 'utf8'),
    ) as { name: string, peerDependencies: { nuxt: string } }

    const getMeta = NuxtEmail.getMeta
    expect(getMeta).toBeTypeOf('function')
    if (getMeta === undefined) {
      throw new TypeError('Nuxt module metadata is unavailable')
    }

    await expect(getMeta()).resolves.toMatchObject({
      compatibility: {
        nuxt: packageManifest.peerDependencies.nuxt,
      },
      configKey: 'nuxtEmail',
      name: packageManifest.name,
    })
  })

  it('installs without options', async () => {
    const nuxt = await loadFixtureNuxt()

    try {
      await expect(nuxt.ready()).resolves.toBeUndefined()
    }
    finally {
      await nuxt.close()
    }
  })

  it('rejects every option at runtime, also the removed codeBlock', async () => {
    const nuxt = await loadFixtureNuxt({ codeBlock: {}, arbitrary: true })

    try {
      await expect(nuxt.ready()).rejects.toMatchObject({
        message: expect.stringMatching(/unsupported module options: arbitrary, codeBlock\. The module has no options: remove them.*\/docs\/reference\/migration$/),
        name: 'TypeError',
      })
    }
    finally {
      await nuxt.close()
    }
  })
})
