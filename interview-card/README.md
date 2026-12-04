# interview-card — the instrument for Ziv's rule 6

Ziv Paz's sixth rule, from the call on 2026-12-02: **interview at every meeting
and write it down.** The vault turned that into six questions in a markdown note
and a metric with a deadline. It never turned it into something that runs on a
phone during a call. This is that.

**Open it:** https://soferdani.github.io/night-shift-demos/interview-card/
Nothing to install. One file, four invented interviews baked in so the board is
alive on first open, no network request of any kind, no server, no database.

**Run the checks:** `node tests.mjs` from this folder — 794 browser checks at
phone and desktop width, light and dark, zero console errors. Needs Playwright
and Chromium already on the machine; this file installs nothing.

## What it does

| Screen | What it is for |
|---|---|
| השיחה | Who is on the other side, the 30-minute budget, then the eight questions one at a time with a clock. |
| המדד | The two measurements set on 2026-12-02, counted across interviews, per vertical. |
| החמישה | The other four interviews the test needs. Who to send to, what to send, and what the arithmetic says it costs. |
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

## What night 2 added, and what it found

The board counts interviews. It could not say whether the other four would ever
happen. That screen now exists, and the answer it gives is uncomfortable.

**The test needs five interviews by 2027-01-15. One exists.** It is Sunday's
call. For the other four the vault holds five drafted first messages to five
named supervision offices, written 2026-11-21 and unsent since.

**Those messages cannot be sent as written.** They offer Tuesday 24.11 or
Thursday 26.11. Both dates are gone. The daily briefing has been telling Dani
"send today, last chance" and pointing him at a file that is out of date. The
screen computes the two live slots from the clock on every open — the next
Tuesday and Thursday at least three days out, never a Friday or Saturday — and
renders all five messages re-dated and ready to copy. It cannot go stale the way
the note did, because it stores no date.

**And five messages are not enough.** The one measured data point is the
צ.ב. batch: 13 cold emails on 2026-11-25, one reply, one booked call. At that
rate one interview costs about 13 sends, four cost 52, and the five drafted
messages are worth about 0.4 of an interview. Reaching five by cold email means
about 8 sends a week until January. The screen states this with the caveat
attached: n=13, one batch, one day, and three of the five routes are a web form
or a phone call, which were never measured at all.

**The warm route is a closed door today.** A referred intro only has to beat
1 in 13 to be the cheaper way, but no referral rate has been measured and the
page refuses to invent one. Worse: every name on the board right now comes from
an invented interview. The referral engine has no real fuel. That is what makes
**question 7 on Sunday the question that decides whether the test can finish at
all** — not question 2, and not the demo.

Each name a real interview produces lands here with the owner who gave it, and
the page drafts the ask **to that owner**, not to the name. No price, sells only
the meeting.

A slot counts as filled only when a date exists. A polite reply is zero — the
same rule as the experiment's own metric, so the two cannot disagree.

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
- The cold rate is one batch of 13 on one day in one vertical. It is a
  measurement, not a forecast, and a single reply could sit anywhere between
  2% and 25%.
- Nothing measures a web form or a phone call. Three of the five routes are one
  of those.
- The five offices and the five people came from web research. The vault itself
  marks two of them unverified.
- The page cannot see your outbox. What it counts as sent is what you tapped.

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

Status: night 2/5 — the eight questions run, the clock runs, the close cannot be
skipped, the board counts both measurements, the five lines export, and the
pipeline screen says where the other four interviews come from, re-dates the five
unsent messages from the clock, and prices both routes against the one rate that
was actually measured.
