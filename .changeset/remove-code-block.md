---
'@lupinum/nuxt-email': major
---

Remove `ECodeBlock`, the `codeBlock` option of the module and of `createTestRenderer()`, the `CodeBlockOptions` type, and the four optional Shiki peer dependencies.

The module now has no options. `ECodeInline` and code in `EMarkdown` work as before.

Migration: delete `nuxtEmail.codeBlock` from `nuxt.config.ts` and `codeBlock` from `createTestRenderer()` calls. Replace each `ECodeBlock` with a fenced code block in `EMarkdown`, which renders the code without syntax colors. Then remove the `@shikijs/*` packages if nothing else uses them.
