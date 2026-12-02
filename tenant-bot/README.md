# tenant-bot — the building's bot

A three-minute demo for one call: a tenant asks about their building, the bot
drafts the answer **only from the firm's own documents**, a person at the office
approves it, and a question with no source is refused with its reason and handed
to a person.

**Open it:** https://soferdani.github.io/night-shift-demos/tenant-bot/
Nothing to install. One file, sample data baked in, no network request of any
kind, no database, no connection to GetStatus (their terms of use forbid it,
clause 6.4).

**Run the checks:** `node tests.mjs` from this folder — 384 browser checks at
phone and desktop width, light and dark, zero console errors. Needs Playwright
and Chromium already on the machine; this file installs nothing.

## The eight screens

| Screen | What it is for |
|---|---|
| דייר | The tenant's side. Six questions, one of them unanswerable on purpose. |
| משרד | The approval desk. Every draft carries a source chip into the line it came from. |
| המסמך שלכם | A document the build has never seen: paste or drag it in and ask. |
| הדוח השבועי | One site visit's facts, recorded once, drafted into the three weekly texts. |
| מה זה חוסך | The arithmetic, from the three numbers the owner gives on the call. |
| הפיילוט | The agreement's six scope lines, the acceptance test list, the fee check. |
| מסמכים | The three sample documents, line by line. |
| איך זה עובד | One source, two outputs. What it does not do. |

## What it proves, and what it does not

- **Proves:** every answer is bound to a line you can open; nothing is written
  when no line is found; the bot does not paraphrase a document it has not
  seen, it quotes and a person fixes the wording.
- **Does not prove:** the quality of the matching. On `המסמך שלכם` the matching
  is by word, in the browser, with a hand-written list of words that mean the
  same thing in this field. The product puts a language model there. The screen
  says this on the screen.
- **Does not prove:** the threshold. A few questions in a room is not a
  measurement, so that tally never enters the arithmetic on `מה זה חוסך`.

## Known limit, pinned by a test

Word overlap cannot rank two lines that each share exactly one word with the
question. On the sample corpus, four of the five answerable questions reach the
line a person had chosen; the fifth, about the permit, reaches a different line
that also carries the word. Test 27.6 fails if that ever changes, so the limit
cannot move silently.

## Sample and real

Sample: the building, the three documents, the dates in them, and every number
in the calculators until they are replaced. Real: the GetStatus terms, the
escalation route for an unanswered tenant, and the arithmetic.
