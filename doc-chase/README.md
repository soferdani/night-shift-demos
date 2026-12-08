# doc-chase — the monthly document chase, for an accounting office

Every month an accounting office asks hundreds of clients for the same things:
purchase invoices, bank pages, the till report. The clients send late, by
WhatsApp, in pieces. The office chases them by hand, every month, forever.

This is that chase, running on a phone.

**Open it:** https://soferdani.github.io/night-shift-demos/doc-chase/
Nothing to install. One file, no network request of any kind, no server, no
database, no account. The data is invented — there are no real clients in it.

**Run the checks:** `node tests.mjs` from this folder — 1,051 browser checks at
phone and desktop width, light and dark, on four different dates, zero console
errors, zero network requests. Needs Playwright and Chromium already on the
machine; this file installs nothing.

## What it does

| Screen | What it is for |
|---|---|
| הלוח | Who owes what, today. Sorted by who blocks the filing, not alphabetically. The clock counts days to the real deadline. |
| המרדף | The message that goes out this morning, per client, written for exactly what that client is missing, in the channel he answers in. Copy and send. |
| המספר | What the chase costs the office. The office types its own numbers; nothing is assumed for it. |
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

Status: night 1/5 — the board, the four-step chase with drafted messages per
client, the cost screen, and the honesty screen all run. Built 2026-12-08.

Next nights, in the order they matter:

1. Replace the invented board with whatever a real office is willing to show,
   even a screenshot read by hand. The tool is worth nothing until one real
   month passes through it.
2. The questions in לפני שמראים become fields: an answer typed during a meeting
   should change the cost screen, not sit in a notebook.
3. The one thing nobody has measured: how many chases a client needs before the
   documents arrive. Count it per client and the escalation ladder stops being a
   guess.
