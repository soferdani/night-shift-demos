# interview-card — the instrument for Ziv's rule 6

Ziv Paz's sixth rule, from the call on 2026-12-02: **interview at every meeting
and write it down.** The vault turned that into six questions in a markdown note
and a metric with a deadline. It never turned it into something that runs on a
phone during a call. This is that.

**Open it:** https://soferdani.github.io/night-shift-demos/interview-card/
Nothing to install. One file, no network request of any kind, no server, no
database. Since night 4 the board opens on **interview 1 of 5, the real one** —
the 24 minutes with עידן צפון on 2026-12-06. The four invented interviews that
used to fill it are one button away in the honesty tab.

**Run the checks:** `node tests.mjs` from this folder — 1,355 browser checks at
phone and desktop width, light and dark, zero console errors. Needs Playwright
and Chromium already on the machine; this file installs nothing.

## What it does

| Screen | What it is for |
|---|---|
| השיחה | Who is on the other side, the 30-minute budget, then the seven questions one at a time with a clock that measures the call. |
| המדד | The two measurements set on 2026-12-02, counted across interviews, per vertical. |
| החמישה | The other four interviews the test needs. Who to send to, what to send, and what the arithmetic says it costs — on the pooled CRM number, not the batch that won. |
| הדלתות | The five doors a person holds, each with one question and a date. A door with no date is zero. |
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

Interview 1 happened: 2026-12-06, 09:40 to 10:04. It named no job without help,
gave no owner name, and the close was not said. Those three zeros are on the
board, as zeros.

## What night 3 found, and what it changed

The page was running the wrong card.

Its questions, its closing sentence and its offer were built from the call card
of 26.11. On 2026-12-05 a new card was written for this same call, and it
**retires** that one. Three of the differences are things Dani says out loud:

| | The page ran | The 2026-12-05 card |
|---|---|---|
| Closing | "tomorrow I send the offer, let's talk Thursday" | his material by Tuesday, and a session with a date and an hour |
| Offer | a 5,000 ₪ mapping track, two tracks, three price ranges | one offer, three steps. The questions **are** the mapping, and they are free |
| Question 1 | named GetStatus and WhatsApp — a question that hands over the answer | the open question, and the only one that counts |

The third is not wording. The experiment's first measurement is "3 of 5 owners
name the same problem **without help**". The page would have counted a hinted
answer as unhinted on the first real interview, and read out a closing sentence
the new card forbids.

So the supervision card is now sourced from the 2026-12-05 card: seven questions
in its order and its words, `4 + 10 + 3 + 5 + 4 + 3 = 29` minutes, four questions
marked must and three marked "if there is time", and only question 1 counting.

### The clock now measures the call, not the plan

Night 2 admitted this in the honesty tab: the clock knew the plan it had drawn,
not what actually happened. Now every screen is charged the seconds it really
took. When the projection passes 30 minutes the page gives something up, in the
order the card itself set — question 3, then question 6, then question 7 — says
on screen what it gave up and why, and **never takes a second from the close**.
When there is nothing left to drop it shortens the demo, then the offer, and
then says plainly that you are over and have to talk less.

It also prints the one number that decides whether the close happens: the
wall-clock minute the close must start. Start at 09:30, the close starts at
09:57. That minute never moves.

What it gave up is a proposal, not a verdict. One tap puts the last question
back — and because a question you have walked past is no use behind you, the
undo puts you on it.

Two conflicts it surfaces instead of hiding:

- **The opening plants the answer.** Block C names GetStatus and the tenants 40
  seconds before question 1. If his answer echoes that, one tap marks it
  "planted" and it stops counting. The tool cannot detect this by itself.
- **Question 7 is marked "if there is time" on the card, and it is the only
  source of the second measurement.** The tool drops it last and says that
  dropping it freezes the board.

Status after night 3: the card is the one Sunday actually used, the clock
measures the real call and gives up the right questions in the right order, the
close keeps its three minutes and its minute on the wall clock, only the
unhinted question counts, the board counts both measurements, the five lines
export, and the pipeline screen still says where the other four interviews come
from.


## What night 4 found, and what it changed

Interview 1 of 5 ran. 24 minutes with עידן צפון of צ.ב. מפקחי בניין. Three of
the tool's own assumptions met a real owner for the first time, and all three
broke.

**1. The card was written for a slower office.** The whole firm works in Claude
Code, connected to Microsoft 365, their Drive and their systems. They built
their own CRM with it, and they write folder rules telling the agent what needs
approval. The page was holding a card that sells them a tenant bot and a free
mapping session. Ten minutes of a 24-minute call went on explaining tools the
owner already uses, until he stopped it: "we work in Claude Code, connected to
everything. We are inside."

So the page now asks a question before the seven: **what do you do with AI
today?** Three answers. "They build it themselves" swaps in a different card —
seven questions that ask what he built, what is stuck, who on the team is off
the pace and how many, which forum he sits in and who decides there — drops the
demo block, and turns the offer into training rather than a tool. The gate is
chosen before the call from research, and **asked again in the first minute**,
because the research can be wrong: on 6.12 it was. If his answer differs from
the card in your hand the page says so and swaps the card in one tap, while the
clock keeps running. It will only do that on the opening screen; a card swapped
halfway would renumber the questions under answers already typed.

**2. Seven questions did not cover the call.** The biggest thing in it was not
a problem at all. In minute 8 the owner said his office is among the founders of
the tenant supervisors' chamber and leads AI there — roughly 140 offices, and
they need to vet suppliers and bring people to present. He handed over a channel
and not one question was asked about it. The new card has one, and the board
counts channels: name, reach, who decides there.

It counts them **apart from the metric**. Measurement 2 is "2 of 5 give the name
of another owner", set on 2026-12-02 before any result. A chamber of 140 offices
is worth more than one name, and that is exactly why it does not get to move a
threshold set in advance. The board shows both numbers and says which one is the
test.

**3. Thirty minutes was never true.** The call was booked for 09:30, started at
09:40 and ran 24 minutes. The page would have planned 30 and printed a close
time that did not exist. The slot and the minutes lost to a late start are now
two fields; everything downstream — the budget, the drop order, the wall-clock
minute the close must start — follows the number that is left.

### What held

The rule that an answer given after a hint does not count. The need the owner
named — training for 15 staff — came **after** training was offered to him, so
it is recorded `prompted` and interview 1 counts as zero on measurement 1. That
is the reading, not a failure of the tool. The board says "3 more needed" with
one interview done, which is the truth.

### What the tool still cannot fix

The close was not said. Twelfth time out of fourteen conversations in the vault.
The closing line was at the top of the prep note. A page can lock three minutes
for it and print the minute it starts; it cannot say it out loud.

### Also honest

The "office that is ahead" card is built from **one** 24-minute conversation,
not five. The gate's three answers are a judgement you make, not a measurement,
and a wrong tap runs the wrong card with full confidence. Both are in the
honesty tab.

## What night 5 found, and what it changed

Night 5 is the last one. It did not add a question. It checked the tool's own
arithmetic against a number that did not exist until 2026-12-07, and the
arithmetic lost.

### The page had been quoting the batch that won

Four nights the pipeline screen printed the same plan: five drafted messages
return about 0.4 of an interview, so reaching five by cold email costs about
**8 sends a week** until January. That came from one measured point — 13 cold
emails on 2026-11-25, one reply, one booked call.

The CRM read of 2026-12-07, done for the Door Map, has the whole cold channel:
**101 cold emails, one owner call.** The 13-email batch is the batch that
produced that one call, which is why the page knew about it. Picking it as the
rate is choosing the winner after the race. The pooled number is **101 sends per
interview — 7.8× what the page printed**, and it is the number the screen leads
with now. The batch stays beside it, labelled as the optimistic bound.

What that does to the plan:

| | pooled (n=101) | the batch (n=13) |
|---|---|---|
| sends per interview | 101 | 13 |
| sends for the four missing | 404 | 52 |
| what the five drafts return | 0.05 | 0.4 |
| sends a week to the deadline | 67 | 8 |

**The conclusion flipped.** It is no longer "send more". Cold email does not
finish this experiment before 2027-01-15 at any believable volume — and the
experiment wrote that down in advance: *"Not a metric: site visits, emails sent,
the size of the CRM."* The screen had been planning in the one unit its own
experiment ruled out.

### The new screen: הדלתות

The one cold call that did land did not produce a customer. It produced a
**door** — the owner leads AI in his vertical's chamber. Every conversation in
the vault that moved money came through a person. So the last night built the
instrument for that, on the same rule the experiment set for a booking: **a door
with no date is zero.**

Five doors. Each carries who holds it, what it reaches, **one question**, what
it unblocks, a status, and a date field. The leak it is built against is in the
Door Map: of 15 reviewed conversations, 13 ended with no dated next step, and
interview 1 on 6.12 was one of them.

Three things the screen refuses to do:

1. **It will not count a door toward the experiment unless it is the same
   vertical.** Four of the five doors can bring money; only one can finish a
   five-interview test in one vertical. The screen marks each and never adds
   them together.
2. **It will not print a pass or fail for the Door Map's two marks** (3 door
   asks → 2 meetings by 21.12; a priced offer to 2 owners → 1 yes by 31.12).
   That note calls them guesses in its own words, and they were written after
   the first result came in. The only thresholds set in advance are the two from
   2026-12-02. On night 3 this page invented a gate and printed it like a
   measurement; it does not do that any more.
3. **It will not forecast a door's rate**, because no referral or chamber rate
   has ever been measured. It prints the **requirement** instead: the experiment
   needs 4 more interviews, the chamber holds 40 or 140 offices (the transcript
   says both and the page does not pick), so the door must convert at 2.9% to
   10% against cold email's measured 1% — it has to be 2.9× to 10× better. That
   is what must happen, not a prediction.

### Two defects, both mine, both found by the checks before publishing

- A name typed into "who set this with you" and left without blurring the field
  was dropped on reload — the field saved on `change` instead of `input`.
- A count was written as one cell mixing a number and a Hebrew word inside a
  `.num` run, which is the exact shape the left-to-right guard exists to catch.
  The numbers now sit in their own runs.

### What is deliberately not on this page

Four of the five doors are not named. Two of them involve a client whose name
needs consent before it is said in a sales call, so it is not going on a public
URL either; the names live in the Door Map note. No price appears anywhere on
the page, and a check now fails the build if one does.

Status: night 5/5, shipped — seven questions on a clock that measures the call,
a gate that swaps the card in the first minute, a board counting the two
measurements set on 2026-12-02, a pipeline screen that now prices cold email
honestly and says it cannot finish the test, and a doors screen that counts the
route that can, with no invented rate and no invented threshold.
