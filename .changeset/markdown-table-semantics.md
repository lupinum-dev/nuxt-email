---
'@lupinum/nuxt-email': patch
---

Fix Markdown tables in `EMarkdown` for screen readers: they no longer have `role="presentation"`, and header cells have `scope="col"`.

Before, a screen reader read the cells as plain text, without rows and headers.
