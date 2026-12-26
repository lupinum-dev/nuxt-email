---
'@lupinum/nuxt-email': minor
---

Remove `emailTemplates` and the type `EmailTemplateName` from the generated email module. They were internal. Use `renderEmail`, and `keyof EmailTemplateProps` for the names.
