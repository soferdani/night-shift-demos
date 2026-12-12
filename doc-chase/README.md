# doc-chase — the monthly document chase, for an accounting office

Every month an accounting office asks hundreds of clients for the same things:
purchase invoices, bank pages, the till report. The clients send late, by
WhatsApp, in pieces. The office chases them by hand, every month, forever.

This is that chase, running on a phone.

**Open it:** https://soferdani.github.io/night-shift-demos/doc-chase/
Nothing to install. One file, no network request of any kind, no server, no
database, no account. The data is invented — there are no real clients in it.

**Run the checks:** `node tests.mjs` from this folder — 1,721 browser checks at
phone and desktop width, light and dark, on four different dates, zero console
errors, zero network requests. Needs Playwright and Chromium already on the
machine; this file installs nothing.

## What it does

| Screen | What it is for |
|---|---|
| הלוח | Who owes what, today. Sorted by who blocks the filing, not alphabetically. The clock counts days to the real deadline. |
| המרדף | The message that goes out this morning, per client, written for exactly what that client is missing, in the channel he answers in. Copy and send. |
| המדידה | After how many asks a file really closes, counted here. Empty until someone marks a chase as sent, and it says so. |
| הצוות | Who carries what. One row per bookkeeper: files, how many of them block the filing, how many documents are owed. Mark someone away and the board says which files are left with nobody chasing them. |
| המספר | What the chase costs the office. The office types its own numbers; nothing is assumed for it. |
| הרשימה שלכם | The office's own client list, pasted or read from a local file. The board, the chase and the cost screen then run on real client files instead of invented ones. |
| השבוע הראשון | What the office actually holds after five days, computed from its own numbers, and the three things it still does not have. |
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

## The chase counts itself (night 4)

Everything in this page rested on one number nobody had: how many times an
office asks before the documents arrive. The ladder's four rungs were a
working habit. The cost screen's "asks per late file" opened at 3 because 3
is a reasonable-sounding number. No client list can settle it either — that
history lives in WhatsApp and in a mailbox, and no export carries it.

So the page keeps it itself, from the first tick onwards:

- **Every ask is a dated line.** "סמן כנשלח" records one chase on this
  device, and the button then offers another. A mis-tap is undone with
  "בטלו פנייה".
- **"הגיע הכל" closes the round** and writes down how many asks it took and
  how many days it ran. Un-ticking the last missing document does exactly the
  same thing — it is the same event. A round closed by mistake *today* is
  taken back out of the count when the file is reopened.
- **A new screen, המדידה**, prints what has accumulated: rounds closed, median
  asks, median days, the distribution from "arrived with no chase" to "four
  and more", the share that closed on one ask, and the files that cost the
  most asks. One button pushes the measured number into the cost screen, which
  then says where its number came from.
- **The ladder reads the record.** A file with two closed rounds and a median
  of three asks or more opens at rung 3 — the reminder that names what it
  costs him — even on the 2nd of the month, where the calendar would have said
  "the request". The drawer prints the reason: *הסולם מתחיל כאן לפי מה שנמדד
  בתיק הזה, לא לפי היום בחודש.*

Four refusals, on the screen itself:

1. **Only what was marked here is counted.** A WhatsApp sent straight from the
   phone is invisible to this page. An office that marks half gets a
   measurement of half. That is not an estimate that can be corrected; it is
   simply what the page knows.
2. **One month is not a rate.** Under about twenty closed rounds the number is
   a direction, and the screen says "small sample" in those words.
3. **It counts asks, not reasons.** Why a client is late is something he tells
   you, not something the screen can show.
4. **The count sits on this device**, with the list. Two phones in one office
   are two measurements, and erasing the list erases its history. One count for
   a whole office needs a server — the same other product the team screen
   already points at.

**An invented month, clearly labelled.** On the sample board (never on a real
list) one button fills the screen with a made-up month, so the screen can be
seen with numbers in it. It is derived from the sample's own "asks" column,
every round is flagged, a warning band sits above the numbers, and one button
erases it.

## A sentence that disappeared on the 11th (night 4)

The one checked fact in this page — an invoice above 5,000 ₪ with no allocation
number costs the buyer the input VAT, since 1 June 2026 — was written into rung
3 only. From the 11th of the month the ladder jumps to rung 4, the call, and the
message lost that sentence: exactly in the days before the filing, when it
matters most.

Night 3's checks never saw it. They ran on the 10th, and the check that would
have caught it reads whichever rung the page picks for today. Tonight it failed
on the first run. Rung 4 now carries the sentence too, and the check walks the
rungs explicitly on all four test dates instead of taking the one the clock
hands it.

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

## The first week, from the office's own numbers (night 5)

The job this product was written against ends on one sentence: hand someone a
screen and say *this is what your firm gets in week one*, instead of describing
it. Seven screens showed the tool working. None of them answered that sentence.

The eighth screen, **השבוע הראשון**, does. It runs the same arithmetic as
המספר, stopped at day five, on whatever the office typed there:

| Day | What happens | Where the number comes from |
|---|---|---|
| 1 | The list goes in | the office's file count |
| 2 | The first round goes out | files × the share that arrives late |
| 3–4 | What arrived gets marked | every ask is one dated line |
| 5 | The first rounds close | and the measurement starts |

On the sample's own numbers (220 files, 45% late, 7 minutes an ask, 4
bookkeepers) that is 99 asks, 693 minutes, 11.6 hours, and 55 files each.
Change any field in המספר and this week moves with it, so the two screens can
never give two different answers to one question.

It also prints what week one does **not** give, because that is the half a
demo usually skips:

- **Not a rate.** Five days is the start of a number, not a median. The
  measurement screen says how many rounds it is standing on.
- **Not a connection.** The list is pasted, not wired to the accounting
  software. File status is still marked by hand.
- **Not a permission.** The team screen shows who carries what; anyone holding
  the phone taps back to the whole office. Real separation is a server, logins
  and a different product. **The page does not say at what size one board stops
  being enough** — that number was never checked, so it is asked, not asserted.

The screen copies out as a short message, and the checks forbid an em dash in
it: night 4 shipped em dashes in customer-facing text, which breaks the
project's own writing rule.

## Someone else is already selling next to this (night 5)

Worth knowing before a demo, and **not what we were told**. A vault note of
2026-12-12 said a *funded* platform had launched agents for "scheduling,
follow-up, and document chasing" in *December 2026*. Checked tonight, three
parts of that are wrong:

- **The date is 2026-09-25**, not December — CPA Practice Advisor,
  `cpapracticeadvisor.com/2026/09/25/financial-cents-launches-ai-agents-to-eliminate-accounting-busywork/190584/`
  (vendor announcement 2026-09-24). Three months old, not three days.
- **The agents do not chase anything.** They are AI File Renaming, AI File
  Validator and AI File Routing. All three act on a file the client has
  *already uploaded* — renaming it, checking it matches what was asked, filing
  it in the right folder. None of them asks for a document that has not
  arrived, and none of them schedules.
- **"Funded" could not be stood up.** One aggregator claims a $40M round; two
  others say unfunded or accelerator-backed only. No press release, no Form D.
  Dropped.

The differentiation that note proposed — *"we show you how many asks it takes;
their system can't"* — **should not be said in that form.** It is two claims,
and they do not hold equally:

- **Time-to-close is not ours.** TaxDome's own help centre advertises average
  days from job creation to completion, and average days from document receipt
  to completion. Client Hub shows per-request age. Saying this is new will not
  survive a prospect opening TaxDome's docs.
- **Asks-per-client we could not find anyone advertising** — not TaxDome,
  Karbon, Suralink, Content Snare, Liscio or Client Hub. That is the honest
  claim: *we found no vendor publicly advertising it as of 2026-12-12*, which
  is absence of evidence, not evidence of absence. Reporting features are
  often undocumented and live only in-app.

**Everything in this section is second-hand.** Every one of those hosts was
refused by this container's network tonight, exactly as gov.il was on nights
3 and 4; it came through search extracts, not a page anyone read. Settling it
needs a trial of TaxDome reporting and Karbon Analytics, and one support email
each to Karbon and Suralink.

One more thing found and left alone: the same vendor shipped an MCP server on
2026-10-20, which is a closer neighbour to the Atidilabs platform work than to
this page.

The public "follow-ups per client" statistics are junk — 7.3, 6.3, 2.3 and 3.2
all turned up in one search, from content farms, one of them waving at
"AICPA-linked research" with no citation. None of them is in this page.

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

Status: night 5/5 — **shipped.** Eight screens. A real office list goes in by
paste or local file; every file can be ticked for what it is missing; the
office's own people carry their own files; every ask is a dated line and every
closed round says what it cost in asks and days; the המדידה screen prints the
office's own rate instead of a guess; and the new השבוע הראשון screen answers
the one sentence the job was written against, in the office's own numbers.
Nothing is sent anywhere, by any screen, on any night.
Built 2026-12-08/09/10/11/12. 1,721 browser checks, 0 console errors,
0 network requests.

**What is true, and what is only offered.** True: the filing dates, and the
allocation-number duty above 5,000 ₪ since 1.6.2026. Everything else on the
page is either the office's own typed number or an invented sample, and the
page says which, on screen, every time.

**What would move this next, in the order it matters.** None of these is a
night's work; two of them are a person's.

1. **One real month from a real office.** The import exists, the measurement
   exists, the week-one arithmetic exists. No real list has gone through any of
   them. Until one does, this is a tool nobody has used. It needs a person, not
   a night.
2. **Whether a large firm accepts the four refusals.** The biggest is that the
   per-person view is not a permission. If a real owner calls that a blocker,
   the honest answer is a different product — a server and logins — and that
   decision belongs in a conversation.
3. **Whether the ladder's wording shortens the chase.** The page can count asks
   per file; it cannot say that rung 3's sentence is what closed them. Two
   versions and a month would say.
4. **Whether anyone else already measures asks per client.** Tonight's check
   found no vendor advertising it, but every source was refused by this
   container's network and read second-hand. A TaxDome and Karbon trial settles
   it in an afternoon.

Closed on night 5: the week-one screen, and the competitor claim corrected
(see the two sections above). Closed on night 4: counting the asks. Removed on
night 3: reading the uniform format — it is one business's books, not an
office's client list.
