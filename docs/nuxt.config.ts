import ginko from './ginko.config.ts'

export default defineNuxtConfig({
  extends: ['@lupinum/ginko-docs'],
  modules: ['@lupinum/ginko/nuxt'],
  app: {
    head: {
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '96x96', href: '/favicon-96x96.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
  css: ['~/assets/css/main.css'],
  // Previews and local builds are not counted.
  runtimeConfig: { public: { plausibleScriptId: process.env.VERCEL_ENV === 'production' ? 'vkwO2ZsNQtpycIOZdf5cy' : '' } },
  // The addresses of the pages' Markdown before Ginko 0.19. Agents and old links still use them.
  routeRules: { '/raw/**': { redirect: { to: '/**', statusCode: 301 } } },
  compatibilityDate: '2026-12-01',
  ginko,
})
