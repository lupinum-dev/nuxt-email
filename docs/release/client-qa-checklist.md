# Email client QA checklist

Manual visual verification of the [proof batch](../../scripts/proofs/README.md) across
real email clients. Automated rendering tests do not prove client display;
only a human looking at real mail does. The three-client smoke test blocks the beta;
the complete [stable release gate](#stable-release-gate) blocks stable `1.0.0`.

This file is the only release gate for stable `1.0.0` and the only record of client results.
It replaces `docs/release/v1.0-readiness.md` and `docs/testing/manual-email-client-qa.md`.

## Stable release gate

Publish stable `1.0.0` only when every item is complete on the final commit:

- [ ] The automated checks pass from a clean checkout: `pnpm install --frozen-lockfile`,
  `pnpm verify`, `pnpm performance:measure` and `pnpm dev:build`. CI is green on its operating
  system and Node matrix.
- [ ] The eight-client table below is signed, in light and dark mode, with client versions,
  screenshots and defects in the [release record](#release-record).
- [ ] The [transactional fixture](#transactional-fixture) is checked in Gmail web, Apple Mail and
  Outlook on Windows.
- [ ] At least one [external transactional beta](../testing/external-beta.md) is recorded with the
  exact candidate tarball.
- [ ] The files in the tarball of the release workflow equal those in the tested tarball. Compare them
  before you approve the npm deployment.
- [ ] The public documentation site matches the package and is deployed.
- [ ] No known P0/P1 defect remains, and the owner approved the remaining documented limitations.

Until then, accept only defects, documentation corrections and required dependency
compatibility work. A necessary breaking API change needs another beta. Ideas for later
versions are in the [roadmap](../roadmap.md).

## Proposed smaller 1.0 gate (not decided)

> **Status: proposed on 2026-12-24. The owner has not decided.** Until the owner accepts it, the
> [stable release gate](#stable-release-gate) above is in force. If it is accepted, it replaces the
> second, third and fourth item of that gate; the other items stay.

Why: the smaller three-client check for beta versions was waived for `1.0.0-beta.6` and again for
`1.0.0-beta.7`, so a gate with eight clients will probably not be done either. This gate covers three
different rendering engines and one real app. The client check is planned as about one hour for one
person who has the three clients; nobody has timed it. The trial in a real app is separate work.

Required:

- [ ] `proof-kit` (variant A) passes in Gmail web, Outlook classic on Windows and Apple Mail on macOS, in light
  and dark mode, with version, date and screenshot in the table below.
- [ ] One real app sends its mail with the release candidate, and the
  [external beta record](../testing/external-beta.md) is complete.

Listed as "not tested" in the public documentation, and not required: Gmail for iOS, Gmail for
Android, new Outlook for Windows, Outlook on the web and Apple Mail for iOS. A defect found there
later gets a patch release.

Risk: a defect in a client that nobody opened reaches users of `1.0.0`.

### What to send

1. Run `pnpm proofs:generate` on the release-candidate commit. It writes both variants to
   `release-artifacts/proofs/`:

   | Variant | File to open or send | Subject | Difference |
   | --- | --- | --- | --- |
   | A | `proof-kit.eml` | `Proof kit — every client-risk area (Ada)` | No `viewport` or `color-scheme` tag. This is what `EEmail` writes today. |
   | B | `proof-kit-head-tags.eml` | `Proof kit — every client-risk area (Ada) with head tags` | The same email with both tags in the `#head` slot. |

2. Drag both `.eml` files into Apple Mail and Outlook classic. For Gmail web, send both to your
   own test mailbox with `pnpm proofs:send`; the [proof kit guide](../../scripts/proofs/README.md)
   lists the variables that it needs.
3. Add one mail of the real app. Send it from the staging environment of that app to the same
   mailboxes.
4. Open each mail in light and dark mode. Check P1 to P13 for A only. Compare B with A by eye. For the
   app mail, check that the text is readable, the button works, and the layout is not broken.

### Table to fill in

For A and the app mail, write Pass or the failed check IDs, for example "P3 fail: padding collapsed". "B against A"
answers one question: does B look better than A, worse, or the same? It does not block the release.

| Client | Mode | Client version | A | App mail | B against A | Date, verifier | Screenshot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Gmail web | Light | | | | | | |
| Gmail web | Dark | | | | | | |
| Outlook classic, Windows | Light | | | | | | |
| Outlook classic, Windows | Dark | | | | | | |
| Apple Mail, macOS | Light | | | | | | |
| Apple Mail, macOS | Dark | | | | | | |

These desktop clients can show what `color-scheme` changes. The `viewport` tag mainly concerns phones, so
"same" here does not prove that the tag has no use. To answer that, open A and B once in Apple Mail on
an iPhone. That check is optional and does not block the release.

After the check: if B is better, decide between the tags in `EEmail` and a line in the documentation. If
B is the same or worse, change nothing.

## How to run it

1. Generate the batch: `pnpm proofs:generate` (writes to
   `release-artifacts/proofs/`).
2. Get the proofs into each client by **one** of:
   - **Drag the `.eml`** — drag `release-artifacts/proofs/<name>.eml` onto Apple Mail
     or Outlook (or double-click). No network, no account. Best for desktop clients.
   - **Send with Resend** — set `RESEND_API_KEY`, `PROOF_RECIPIENTS`, and a verified
     `PROOF_FROM`, then run `pnpm proofs:send`. Needed to reach mobile apps and web
     clients on real inboxes.
3. Open each proof in each client, in **both light and dark mode**, and check every
   row below.
4. Check the [transactional fixture](#transactional-fixture) as well before a stable release.
5. Record pass/fail in the [sign-off table](#sign-off).

Toggle dark mode per client: system appearance for Apple Mail and the mobile apps;
Gmail web via Settings → Theme (and the device/browser scheme); Outlook via its own
appearance setting. Where a client has no dark mode, mark the dark rows **N/A**.

## Proofs under test

| Proof | What it is | Primary risk areas |
| --- | --- | --- |
| `proof-kit` | Every risk area in one email | MSO button, `Row`/`Column` table layout, preheader, Tailwind media query + dark variant, markdown with a heading, webfont, non-ASCII subject, links with `underline` and `no-underline` classes |
| `proof-kit-head-tags` | The same email with the `viewport` and `color-scheme` tags | What the two tags change; needed only for the [proposed gate](#proposed-smaller-10-gate-not-decided) |

## Clients to cover

- Gmail — web (desktop browser)
- Gmail — iOS app
- Gmail — Android app
- Outlook — Windows classic desktop (Word rendering engine; the strictest target)
- Outlook — new Outlook for Windows
- Outlook — web (outlook.com / OWA)
- Apple Mail — macOS
- Apple Mail — iOS

## What to check, per proof

### `proof-kit`

| # | Check | Pass criterion | Watch especially in |
| --- | --- | --- | --- |
| P1 | Subject line | Reads `Proof kit — every client-risk area (Ada)` (variant B adds ` with head tags`) with a real em dash, no encoded-word artifacts | All (esp. Outlook, Apple Mail) |
| P2 | Preheader | Inbox preview shows "Ada, your proof batch is ready to inspect." and no filler characters; not visible as body text | Gmail, Apple Mail |
| P3 | MSO button | "Open your workspace" pill has correct horizontal + vertical padding; not collapsed or oversized | **Outlook classic** |
| P4 | Table layout | `Row`/`Column` renders "Table layout: left column" and "right column" side by side on one row; right column right-aligned | Outlook classic, Gmail |
| P5 | Media query (`sm:`) | Heading scales up at wider widths where supported; **degrades gracefully** (base size, no broken layout) where media queries are ignored (Gmail, Outlook classic) | Gmail (ignored), Apple Mail (honored) |
| P6 | Dark variant (`dark:`) | In dark mode, `dark:` styles apply where supported (Apple Mail); elsewhere the light styling remains readable — no unreadable dark-on-dark | Apple Mail vs Gmail/Outlook |
| P7 | Markdown | Heading, paragraph, and bulleted list have correct vertical spacing; the "Markdown block" heading is clearly larger than the paragraph below it (32px); **bold**, inline `code`, and the link all render; no raw `#`/`*`/backticks visible | All (heading size: **Outlook classic**) |
| P8 | Webfont (`EFont`) | Inter where the client loads webfonts; **clean fallback** to Helvetica/sans-serif where it does not (Gmail, Outlook) — never a serif or broken glyphs | Apple Mail (loads) vs Gmail/Outlook (fallback) |
| P9 | Dark mode overall | Whole email legible in dark mode; card and button remain readable; no invisible text | Gmail apps, Apple Mail, Outlook |
| P10 | Container | White rounded card centered, max ~600px, not full-bleed | Outlook classic |
| P11 | Button link | Click/tap on "Open your workspace" opens the dashboard URL | All |
| P12 | Divider + footer | `EHr` renders as a thin rule; footer text and the mailto link are legible | Outlook classic |
| P13 | Link underline classes | In the "Link styles" line, "underlined link" has an underline and "link without underline" has none | **Outlook classic** (reads only `text-decoration`) |

Graceful-degradation note: media queries and `dark:` variants are expected to be
honored only in some clients (notably Apple Mail) and ignored in others (Gmail,
Outlook classic). "Pass" for P5/P6/P9 means the email is **correct and readable in both
cases** — enhanced where supported, sensible base rendering where not.

Font family note: Tailwind font family utilities such as `font-sans` write
multi-word family names such as `Segoe UI` and `Helvetica Neue` without quotes.
`proof-kit` does not use these utilities. When a release changes font family
output, check one template that uses `font-sans` in Outlook classic, Gmail and
Apple Mail: the text must use a sans-serif family from the stack, never a serif
fallback.

### Transactional fixture

`test/fixtures/basic/app/emails/transactional.vue` covers what `proof-kit` does not. Keep its
structure stable during one release cycle, so screenshots stay comparable.

Render it with the committed fixture props through `renderEmail('transactional', props)`. To
check image loading, replace only `logoUrl` with an HTTPS image that you control. Send the
exact `html`, `text` and `subject` to test mailboxes through a provider SDK of your choice.

| # | Check | Pass criterion |
| --- | --- | --- |
| T1 | Blocked images | The remote logo has useful alternative text |
| T2 | Spacing | Heading, paragraphs, divider and footer links keep readable spacing |
| T3 | Button | Clickable, visually centered, and with comparable horizontal and vertical padding in Outlook |
| T4 | Columns | The two columns stay in one row at desktop widths and stay readable when the client narrows the message |
| T5 | Links | All destinations, including the `mailto:` link, are correct |
| T6 | Plain text | Contains the meaningful content and destinations, without the preview filler and the image |
| T7 | Message source | No script, hydration payload, framework state or event-handler attribute |
| T8 | Inbox preview | Shows "Your account is ready — activate it now." and no filler characters |

## Sign-off

### `1.0.0-beta.1` smoke test

Matthias performed the required owner-run visual check on 2026-08-22. Client version
numbers and screenshots were not recorded. All three clients passed with no observed
P0/P1 defect or accepted rendering limitation beyond the documented compatibility
notes above. The checked renderer was commit
`75b13f6b6c36929a1667a790f248c360438228e7`; its CI tarball SHA-256 was
`df98317fccafebded6c704675b22e0f4ad35478c8ba81b357847bd57a1a014ef`, and the
generated `proof-kit.html` SHA-256 was
`cd8c042724b6c103b275bb4d6adaf3e079378c960adf9027222f1bcb110954a5`.

| Client | Mode | `proof-kit` | Verifier | Date | Result | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Gmail — web | Light + Dark | Pass | Matthias | 2026-08-22 | Pass | Owner-reported smoke test |
| Outlook — Windows classic desktop | Light + Dark | Pass | Matthias | 2026-08-22 | Pass | Owner-reported smoke test |
| Apple Mail — macOS | Light + Dark | Pass | Matthias | 2026-08-22 | Pass | Owner-reported smoke test |

This is sufficient for the `next`-tag beta publication. It does not complete the
stable-release checklist below.

### `1.0.0-beta.6`: released without the smoke test

On 2026-11-22 the maintainer waived the three-client smoke test for `1.0.0-beta.6`, and for this
version only. The gate stays in force for each later release, and the test is still not done for
this version. This version replaces the renderer (see
[ADR 0003](../architecture/0003-build-time-tailwind.md)), and no email client displayed its
output before the release. The evidence for it is indirect:

- owned golden files of the rendered output;
- a Chrome comparison of computed styles with the previous output of the same emails;
- a static check of 68 rendered emails against the [Can I email](https://www.caniemail.com)
  data, which found the two Outlook defects that this version fixes (checks P7 and P13).

To check this version, generate the `proof-kit` from a checkout of the tag `v1.0.0-beta.6`
(`pnpm proofs:generate` renders the checked-out tree), run this checklist, and record the result
here. Do this before the next release that changes the rendered output.

Results for the `proof-kit` generated from the code of `v1.0.0-beta.6`:

| Client | Mode | Verifier | Date | Result | Notes |
| --- | --- | --- | --- | --- | --- |
| Apple Mail — macOS | Light | Matthias | 2026-11-22 | Pass with one defect | Screenshot reviewed: P1, P3, P4, P7, P10, P12 and P13 pass. Defect: a space inside each link whose text is on its own lines in the template (the underline runs past the text, and a space comes before the full stop); fixed after this version. P2, P5, P8 and P11 were not reported. |
| Apple Mail — macOS | Dark | | | Not done | |
| Gmail — web | Light + Dark | | | Not done | |
| Outlook — Windows classic desktop | Light + Dark | | | Not done | |

### `1.0.0-beta.7`: released with a partial check

On 2026-11-22 the maintainer started the release of `1.0.0-beta.7` without the complete
three-client smoke test, which is a second waiver, for this version only. This version has one
change in the rendered output: `ELink` and `ECodeInline` remove the whitespace at the start and
the end of the text that is directly inside them, the defect that the Apple Mail check of
`1.0.0-beta.6` found. Whitespace inside a nested element stays. No email client
displayed the output of this version before the release; the generated HTML was read, and a test
pins it.

The three-client smoke test is still open for the renderer of `1.0.0-beta.6` and later. Run it
with the `proof-kit` of the newest version, and record the result here.

### Stable `1.0.0` sign-off

Fill one row per client. Verify **both** light and dark for every proof before marking
a client passed. Use the notes column for any per-check failures (reference the check
IDs above, e.g. "P3 fail: button padding collapsed").

| Client | Mode | `proof-kit` (L / D) | Verifier | Date | Pass/Fail | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Gmail — web | Light + Dark | ☐ / ☐ | | | | |
| Gmail — iOS app | Light + Dark | ☐ / ☐ | | | | |
| Gmail — Android app | Light + Dark | ☐ / ☐ | | | | |
| Outlook — Windows classic desktop | Light + Dark | ☐ / ☐ | | | | |
| Outlook — new Outlook (Windows) | Light + Dark | ☐ / ☐ | | | | |
| Outlook — web | Light + Dark | ☐ / ☐ | | | | |
| Apple Mail — macOS | Light + Dark | ☐ / ☐ | | | | |
| Apple Mail — iOS | Light + Dark | ☐ / ☐ | | | | |

#### Release record

| Field | Value |
| --- | --- |
| Release-candidate commit | Pending |
| SHA-256 of the tested package tarball (`pnpm test:packed` prints it) | Pending |
| Checksum of `proof-kit.html` and of the rendered transactional fixture | Pending |
| Sending provider and SDK version | Pending |
| Gmail web: browser and version | Pending |
| Apple Mail: platform and version | Pending |
| Outlook on Windows: version | Pending |
| Transactional fixture (T1 to T8), per client | Pending |
| Location of the screenshots | Pending |
| Defects or accepted limitations | Pending |
| Final decision | Pending |

**Stable-release gate:** `1.0.0` is **blocked** until every row above is signed Pass
(or a failure is triaged, fixed, the batch regenerated, and re-verified) and the
[stable release gate](#stable-release-gate) is complete. Record the
signed checklist alongside the release notes.
