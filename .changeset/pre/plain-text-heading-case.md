---
'@lupinum/nuxt-email': patch
---

Fix headings in the plain text: they keep the upper and lower case of the HTML. The same applies to header cells of a table with `data-text-format="dataTable"`.

Before, the plain text wrote them in capitals, so a code such as `aB3x` in an `EHeading` was wrong. Tests that compare the plain text need an update.
