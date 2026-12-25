import type { NuxtConfig } from 'nuxt/schema'
import type NuxtEmail from '@lupinum/nuxt-email'

type NuxtEmailOptions = Parameters<typeof NuxtEmail>[0]

const noModuleOptions: NuxtEmailOptions = {}
void noModuleOptions

// @ts-expect-error unsupported configuration is rejected
const unsupportedModuleOptions: NuxtEmailOptions = { arbitrary: true }
void unsupportedModuleOptions

export default {
  modules: ['@lupinum/nuxt-email'],
  devtools: { enabled: false },
  compatibilityDate: '2025-07-15',
} satisfies NuxtConfig
