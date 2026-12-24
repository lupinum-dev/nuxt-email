---
title: Transactional email, native to Nuxt.
description: Author typed Vue single-file components with Tailwind utilities, then render deterministic HTML, plain text, and subject lines from the same Nitro-native path.
install: pnpm add @lupinum/nuxt-email@next
links:
  - label: Get started
    href: $docs.getting-started
  - label: View on GitHub
    href: https://github.com/lupinum-dev/nuxt-email
features:
  - icon: lucide:shield-check
    title: Typed, name-checked rendering
    description: "renderEmail('welcome', props) is generated from app/emails/. Unknown names, missing props, and wrong types fail at compile time."
    href: $docs.render-email
  - icon: lucide:paintbrush
    title: Tailwind v4, inlined
    description: The build converts Tailwind classes into inline styles and keeps the head rules email clients need, including classes in your own Vue components. A production render loads neither Tailwind nor a CSS parser.
    href: $docs.tailwind
  - icon: lucide:copy-check
    title: Deterministic HTML and plain text
    description: Two renders of the same template and props return byte-identical HTML and a matching plain-text fallback. No IDs, timestamps, or hydration payload.
    href: $docs.plain-text
  - icon: lucide:mail-check
    title: Outlook-safe primitives
    description: The built-in E* components handle email structure and styling. Configured applications can add the syntax-highlighted ECodeBlock.
    href: $docs.components
  - icon: lucide:eye
    title: Development preview
    description: Open /__email in dev to inspect preview, exact HTML, and plain text with sibling fixtures. Preview routes and fixtures never reach production.
    href: $docs.preview-workflow
  - icon: lucide:git-compare
    title: Conformance with evidence
    description: Covered behaviors are compared with a fixed React Email 6.9.0 version. A generated report records intentional differences.
    href: $docs.client-compatibility
---

```vue [app/emails/welcome.vue]
<script setup lang="ts">
defineProps<{ name: string, actionUrl: string }>()
</script>

<template>
  <EEmail :subject="`Welcome, ${name}`" lang="en" preview="Your account is ready." class="bg-slate-100 p-6">
    <EContainer class="rounded-lg bg-white p-8">
      <EHeading class="text-2xl font-semibold text-slate-900">Welcome, {{ name }}</EHeading>
      <EText class="text-slate-600">Your account is ready.</EText>
      <EButton :href="actionUrl" class="rounded-md bg-emerald-600 px-5 py-3 text-white">Open dashboard</EButton>
    </EContainer>
  </EEmail>
</template>
```
