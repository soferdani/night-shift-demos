# doc-chase — the monthly document chase, for an accounting office

Every month an accounting office asks hundreds of clients for the same things:
purchase invoices, bank pages, the till report. The clients send late, by
WhatsApp, in pieces. The office chases them by hand, every month, forever.

This is that chase, running on a phone.

**Open it:** https://soferdani.github.io/night-shift-demos/doc-chase/
Nothing to install. One file, no network request of any kind, no server, no
database, no account. The data is invented — there are no real clients in it.

**Run the checks:** `node tests.mjs` from this folder — 1,596 browser checks at
phone and desktop width, light and dark, on four different dates, zero console
errors, zero network requests. Needs Playwright and Chromium already on the
machine; this file installs nothing.

## What it does

| Screen | What it is for |
|---|---|
| הלוח | Who owes what, today. Sorted by who blocks the filing, not alphabetically. The clock counts days to the real deadline. |
| המרדף | The message that goes out this morning, per client, written for exactly what that client is missing, in the channel he answers in. Copy and send. |
| הצוות | Who carries what. One row per bookkeeper: files, how many of them block the filing, how many documents are owed. Mark someone away and the board says which files are left with nobody chasing them. |
| המספר | What the chase costs the office. The office types its own numbers; nothing is assumed for it. |
| הרשימה שלכם | The office's own client list, pasted or read from a local file. The board, the chase and the cost screen then run on real client files instead of invented ones. |
| לפני שמראים | The questions to ask before believing any of this, and a list of what the page does not prove. |

## The one thing worth knowing

The chase has four steps, and the third one is the only one that works, because
it is the only one that names a number the client loses:

> **Since 1 June 2026**, a tax invoice above 5,000 ₪ before VAT without a valid
> allocation number (מספר הקצאה) does not allow the buyer to deduct input VAT.
> The threshold was 25,000 ₪ in May 2024, 20,000 ₪ in January 2025, 10,000 ₪ in
> January 2026, and 5,000 ₪ since June 2026.

A bookkeeper writing "please send the invoices" is nagging. A bookkeeper writing
"six invoices came in without an allocation number, so you cannot deduct the VAT
on them" is doing the client a favour. Same chase, different letter. That
sentence is not a sales line — it is the law, and it is the reason the office
owner feels this as money and not as admin.

## The office's own list (night 2)

The board the page opens with is invented, and that was the biggest thing
wrong with it. Now the office can replace it in about a minute, with no
account, no install and no upload:

- **Paste** a column out of Excel or out of the accounting software's client
  report. Tab, comma, semicolon and pipe are all understood, quotes included,
  so a client called `כלים, ברגים ועוד` stays one client.
- **Or pick a local file** (`.csv` / `.txt`). The browser reads it itself.
  A UTF-8 BOM is stripped, and a file in the old Hebrew code page
  (Windows-1255) is decoded instead of arriving as nonsense — Hebrew exports
  still come out that way often enough to matter.
- **A Hebrew header row is detected** and each column is guessed: שם לקוח ·
  איש קשר · טלפון · מייל · סוג · מה חסר · מספר הקצאה. A column that is real
  in an export but useless here — מפתח חשבון, יתרה, כתובת — is left out on
  purpose rather than guessed into the wrong role. Every guess is a dropdown
  you can change before anything loads.
- **Nothing leaves the browser.** The page still makes zero network requests;
  the import is a local read. The list is kept in this browser so it survives
  a reload, and one button erases it. For an accounting office that is not a
  detail — client confidentiality is the first question the owner will ask.

**What a client list cannot tell you**, said on screen rather than papered
over: it does not say what each client is missing this month. So a list that
carries no "מה חסר" column loads every file as **לא נבדק** — not as a tidy
green board of clients who owe nothing. Whoever looks at a file ticks what is
missing, and the draft, the sort and the counters follow immediately.

**The uniform format is recognised, not parsed.** Paste a `BKMVDATA.TXT`
(מבנה אחיד / OPENFORMAT — the file every package registered with the Tax
Authority can produce, where record `B110` is an account) and the page says
what it is holding and stops. Its fields sit at fixed positions that have to
be read from the Tax Authority's own specification. Those were not verified
first-hand here, and guessing them would put one client's name next to
another client's number. That is the next night's work, spec first.

## The office has people in it (night 3)

Nights 1 and 2 were one flat board. That is a small-office answer, and the
office this was built against is not small.

So the handler comes off the office's own list — one more column, marked
`מנהל/ת החשבון בתיק` in the import screen. Then:

- **A view per person.** The board, the morning drafts and the counters at the
  top narrow to one bookkeeper's files. In her own view her name leaves every
  row; in front of a client that is one name less on screen.
- **Who carries what.** One table, whole office: files, blocked files, document
  debt. It prints two percentages next to each other — a person's share of the
  blocked files and their share of all files — because one alone reads like a
  finding when it is usually just arithmetic. When they are close the page says
  so, instead of implying a problem.
- **Someone is away.** Mark it, and the board says how many files are left with
  nobody chasing them this morning, and how many of those block the filing.
  This is the case a single flat board cannot even state.
- **Handing a file over.** One dropdown in the file's drawer. A file can also be
  left with nobody — that state has a name, `ללא מטפל/ת`, and is never filled in
  by guess.

Four refusals, each printed on the screen itself:

1. **A view filter is not a permission.** Whoever holds the phone taps back to
   "the whole office" and sees every client. Real separation between bookkeepers
   means a server, accounts and a login — a different product, which starts with
   the question of who permits the data to leave the office at all.
2. **A list with no handler column gets no invented one.** The board stays one
   board and the team screen says why it is empty.
3. **"Away today" is a mark someone makes.** There is no calendar, no HR system,
   no leave days.
4. **Handing a file over tells nobody**, and does not record who moved it or
   when. A real handover in a large firm needs both.

## מבנה אחיד: night 2 was wrong about it

Night 2 called `BKMVDATA.TXT` "the best way to bring a real list in" and put
reading it on the roadmap. Night 3 checked that claim, and it does not hold.

The uniform format is scoped to **one business**. The `INI.TXT` header record
`A000` carries a single `מספר עוסק מורשה`; the opening record `A100` repeats it;
and every data record — `B100`, `B110`, `C100`, `D110`, `D120`, `M100` — carries
that same dealer number again in third position. `B110` is an accounts record,
so the customers in it are that one business's customers, with their own VAT
IDs. They are not an accounting office's client files.

An office keeping 250 sets of books produces 250 separate exports, one per
client. So this file could never have been the source of the office's client
list, whatever we read it with. The page now says that, in place of the old
reason.

**How well this is known.** Three independent third-party transcriptions of
instructions 1.31 agree on those header fields, two independent implementations
are single-business by construction, and a bookkeeping tool built for accounting
offices states that the export runs separately per customer. The Tax Authority's
own document was *not* read: `gov.il` does not resolve from the container that
builds this page, on the twelfth night running. That is good second-hand
evidence, not the specification, and the page says so on screen.

One open question, deliberately not answered: what the format could give for a
*single* client is a different question, and the allocation number is much newer
than version 1.31 of the format, so there is no reason to assume it appears in
there at all.

## The clock the office runs on

Verified 2026-12-08 against the Tax Authority's published 2026 dates:

| Day of month | What is due |
|---|---|
| 15 | Periodic VAT report and income-tax advances (מקדמות) |
| 16 | Withholding report (ניכויים) |
| 19 | The periodic report when it is filed online |
| 23 | The detailed VAT report (דיווח מפורט) |

The page also shows a cutoff on the 10th. **That one is not law.** It is the
15th minus the days an office needs to process what arrives, and the page says
so on screen, every time it prints it.

## What this does not prove

Written down because it is easy to forget once something looks finished:

1. **Nobody has been asked yet.** The whole direction rests on one sentence from
   one conversation: an accounting firm asked for help "working with their
   systems". That is a direction, not a finding.
2. **The board is invented.** Twenty-four files, their names, what they owe —
   all made up to show how the tool behaves. Only what gets typed into המספר is
   real.
3. **It may be a feature, not a business.** The accounting software vendors can
   add this. Abroad, dozens of companies do document collection and few reached
   real money.
4. **The automation share is an assumption.** Whoever ignores three messages
   becomes a phone call by a human. No measurement says how often that happens.
5. **The split between people is a view, not a permission.** The team screen
   shows who carries what and the board can be narrowed to one person, but
   anyone holding the device taps back to the whole office. In a large firm that
   is not a footnote — it is the product.

The last screen in the page says all of this to whoever is holding the phone,
not only to whoever reads this file.

## Sources

- Allocation number, threshold and date —
  chamber.org.il/serviceslobby/finance/1429/162557 ·
  gov.il/he/service/request-assignment-number-for-tax-invoice ·
  gov.il/he/service/verify-vendor-invoice-information
- 2026 reporting and payment dates — efraty.com (Tax Authority publication,
  2026 tax year) · kolzchut.org.il, periodic VAT reports and the online
  extension to the 19th

Each number above was checked on 2026-12-08. Anything in the page that is not in
this list is either invented sample data or marked on screen as an estimate.

Uniform-format record layout (night 3, **second-hand — the Tax Authority
document itself could not be reached**): third-party transcriptions of
instructions 1.31 in `Urigo/accounter-fullstack`
(`packages/shaam-uniform-format-generator/documentation/`) and
`Itay-guttman/ERP4` (`docs/regulation/il/unified-file-131.md`), the
single-business export loop in `asafo/Linet` (`openfrmt.php`), and vendor
statements that the export runs per customer (Finbot, Hashavshevet/H-ERP),
reached through search extracts rather than fetched. Checked 2026-12-10.

## Status

Status: night 3/5 — the office has people in it. The handler comes off the
office's own list, the board narrows to one bookkeeper, one table shows who
carries what, someone can be marked away and the files left behind are counted,
and a file can be handed over or left with nobody. Nights 1–2 still stand: a
real office list goes in by paste or local file, every file can be ticked for
what it is missing, and nothing is sent anywhere. Built 2026-12-08/09/10.

Next nights, in the order they matter:

1. **One real month from a real office.** The import exists; no real list has
   gone through it. Until one does, this is still a tool nobody has used. This
   is the only item on the list that cannot be built — it needs a person.
2. The one thing nobody has measured: how many chases a client needs before the
   documents arrive. Count it per client and the escalation ladder stops being a
   guess.
3. **Which of the four refusals a large firm will accept.** The biggest is that
   the per-person view is not a permission. If a real owner says that is a
   blocker, the honest next product is a different one, with a server and a
   login, and that decision belongs to a conversation, not to a night shift.

Removed from this list on night 3: reading the uniform format. It is one
business's books, not an office's client list — see the section above.
