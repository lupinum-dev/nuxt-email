---
'@lupinum/nuxt-email': minor
---

Change the `EMarkdown` prop `markdownCustomStyles`: it is now `styles`, and a style changes only the properties you name instead of replacing all defaults of the element. Rename the prop. To remove a default, set it, for example `textDecoration: 'none'`.
