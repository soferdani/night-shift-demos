# interview-card — the instrument for Ziv's rule 6

Ziv Paz's sixth rule, from the call on 2026-12-02: **interview at every meeting
and write it down.** The vault turned that into six questions in a markdown note
and a metric with a deadline. It never turned it into something that runs on a
phone during a call. This is that.

**Open it:** https://soferdani.github.io/night-shift-demos/interview-card/
Nothing to install. One file, four invented interviews baked in so the board is
alive on first open, no network request of any kind, no server, no database.

**Run the checks:** `node tests.mjs` from this folder — 356 browser checks at
phone and desktop width, light and dark, zero console errors. Needs Playwright
and Chromium already on the machine; this file installs nothing.

## What it does

| Screen | What it is for |
|---|---|
| השיחה | Who is on the other side, the 30-minute budget, then the eight questions one at a time with a clock. |
| המדד | The two measurements set on 2026-12-02, counted across interviews, per vertical. |
| חמש שורות | The five lines the GTM note asks for after each interview, ready to paste into the lead's folder. |
| מה זה לא מוכיח | What the tool proves and what it does not. Read this before trusting a number on the board. |

## The three things it does that a note cannot

**1. It shows that the card does not fit the call.** The call card budgets
2 + 15 + 5 + 5 + 3 = 30 minutes. The three-minute demo (prep note §9) and Ziv's
three questions (§11) were both added later and nobody took time out for them,
so the card now asks for 36 minutes in a 30-minute slot. The budget screen says
so, lets you move minutes around, and will not start until the total is 30.
**The close block is locked at 3 and cannot be cut** — it is the block that gets
dropped when a call runs long, and the vault records that in 11 of 12
conversations the closing line was on the card and never said aloud.

**2. It makes the metric countable.** The measurement is "3 of 5 owners name the
same problem without help". Five prose lines in five folders cannot be counted,
so each problem answer also gets one tap on a category. One detail matters:
**question 4 lists the categories inside the question** (reports, protocols,
specs), so its answer can never count as "without help" — the tool flags it
`prompted` automatically and leaves it out of the count. Only question 5, which
offers no category at all, counts.

**3. It refuses to invent a number.** No answer to question 2 means no
"say the number back" sentence and no price. The arithmetic is the same as the
`first-number` tool's — questions a week × minutes ÷ 60 — so the two screens can
never disagree.

## What it does not prove

- The seven problem categories are **an agent guess built from the vault**, not
  from any owner's mouth. "Other" plus the free text is the honest answer when
  the real problem is not on the list.
- It counts taps, not speech. No recording, no transcript.
- The clock measures the plan, not the call. It does not know whether you
  actually ran over.
- The four interviews on the board are **invented** and labelled as such. Delete
  them before reading a real number.
- It decides no price. The monthly range is the vault's, and the warning on it
  is what `tenant-bot` night 4 found on their own numbers.

## Where the state lives

`localStorage` in that one browser on that one device. Nothing is sent, and
clearing site data clears everything. What has to survive is the five-line block
you copy into the lead's folder at the end of each interview.

## The experiment this feeds

Set 2026-12-02, before any results, recipient Ziv Paz, deadline 2027-01-15:

- **Measurement 1:** in one vertical, 3 of 5 owners name the same problem without help.
- **Measurement 2:** 2 of 5 give the name of another owner.
- **Pass:** that vertical gets the proof page and the first paid step.
  **Fail:** change the vertical, not the service.
- Not a measurement: emails sent, site visits, the size of the CRM.

Interview 1 is the call on Sunday 2026-12-06, 09:30.

Status: night 1/5 — the eight questions run, the clock runs, the close cannot be
skipped, the board counts both measurements, the five lines export.
