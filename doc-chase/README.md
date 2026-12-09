# doc-chase — the monthly document chase, for an accounting office

Every month an accounting office asks hundreds of clients for the same things:
purchase invoices, bank pages, the till report. The clients send late, by
WhatsApp, in pieces. The office chases them by hand, every month, forever.

This is that chase, running on a phone.

**Open it:** https://soferdani.github.io/night-shift-demos/doc-chase/
Nothing to install. One file, no network request of any kind, no server, no
database, no account. The data is invented — there are no real clients in it.

**Run the checks:** `node tests.mjs` from this folder — 1,375 browser checks at
phone and desktop width, light and dark, on four different dates, zero console
errors, zero network requests. Needs Playwright and Chromium already on the
machine; this file installs nothing.

## What it does

| Screen | What it is for |
|---|---|
| הלוח | Who owes what, today. Sorted by who blocks the filing, not alphabetically. The clock counts days to the real deadline. |
| המרדף | The message that goes out this morning, per client, written for exactly what that client is missing, in the channel he answers in. Copy and send. |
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

## Status

Status: night 2/5 — a real office list goes in (paste or local file, Hebrew
headers detected, Windows-1255 decoded, nothing sent anywhere), every file can
be ticked for what it is missing, and the board, the chase and the cost screen
all run on it. The sample board still opens the page. Built 2026-12-08/09.

Next nights, in the order they matter:

1. **One real month from a real office.** The import exists now; no real list
   has gone through it. Until it does, this is still a tool nobody has used.
2. **Read the uniform format properly** — `BKMVDATA.TXT`, record `B110`,
   field positions taken from the Tax Authority specification and checked
   against a real file, not inferred. It is the only import path that works
   whatever software the office runs.
3. The one thing nobody has measured: how many chases a client needs before the
   documents arrive. Count it per client and the escalation ladder stops being a
   guess.
