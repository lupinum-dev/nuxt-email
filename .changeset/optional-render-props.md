---
'@lupinum/nuxt-email': patch
---

Fix the generated type of `renderEmail`: a template without required props no longer needs an empty object as the second argument.

`renderEmail('welcome')` now passes the type check when `welcome` has no required props. A template with required props still needs them.
