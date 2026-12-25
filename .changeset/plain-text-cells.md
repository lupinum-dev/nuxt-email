---
'@lupinum/nuxt-email': minor
---

Change the plain text of tables: each row has its own line, with one space between its cells.

Before, all cells of a table were joined, so a quantity `1` beside a price `20,00 €` read `120,00 €`. Tests that compare the plain text need an update.
