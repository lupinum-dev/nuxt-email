---
'@lupinum/nuxt-email': patch
---

Fix the width of `EContainer` in Outlook on Windows, which ignores `max-width` and showed the container at full width.

The rendered HTML now has a table with a fixed width around the container, in conditional comments that only Outlook on Windows reads. The output for other clients does not change. Snapshots of emails that use `EContainer` need an update.
