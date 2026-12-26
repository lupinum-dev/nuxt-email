---
'@lupinum/nuxt-email': patch
---

Fix Tailwind's important modifier: `p-4 p-2!` now gives a padding of 8px, as in a browser, also against a `style` attribute. `EButton` with an important padding class no longer fails the render.
