---
'@lupinum/nuxt-email': patch
---

Fix `buildEmailRegistry()` in a project that does not list `vue`: the build now fails with the install command.

Before, the build passed. The generated `renderEmail` then had no prop types, and a Convex bundle failed with `Could not resolve "vue"`.
