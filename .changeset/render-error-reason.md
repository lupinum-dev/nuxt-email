---
'@lupinum/nuxt-email': patch
---

Change the message of `EmailRenderError`: it now ends with the reason, such as `Failed to render email template welcome: Missing required email component prop: name`. Code that compares the whole message must change; `templateName` and `cause` stay the same.
