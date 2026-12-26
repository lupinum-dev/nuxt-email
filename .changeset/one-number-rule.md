---
'@lupinum/nuxt-email': minor
---

Change numbers in styles to one rule for all components: write the unit of a length, for example `'24px'`. `EButton` refuses a padding such as `24` and names the fix, and `styles` of `EMarkdown` no longer adds `px` to a number. Values without a unit, such as `lineHeight: 2`, stay numbers.
