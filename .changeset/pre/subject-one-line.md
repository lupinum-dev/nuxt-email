---
'@lupinum/nuxt-email': patch
---

Fix line breaks in `subject`: `renderEmail()` now writes each line break and control character as a space.

Before, a name such as `Ada\r\nBcc: …` reached the mail client as two lines. A client that writes the subject into the message without a check would then send another header.
