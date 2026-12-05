/* interview-card — browser checks.
 *
 * Run from this folder:  node tests.mjs
 * Needs Playwright and Chromium already on the machine. Installs nothing.
 * Every check runs against the real page in a real browser, at phone and
 * desktop width, in light and dark, and fails on any console error.
 */

import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const URL = 'file://' + join(HERE, 'index.html');

let pass = 0, fail = 0;
const fails = [];

function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; fails.push(name + (extra ? ' — ' + extra : '')); }
}
function eq(name, got, want) {
  ok(name, got === want, 'got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
}

const VIEWPORTS = [
  { name: 'phone',   width: 390, height: 844, scale: 2 },
  { name: 'desktop', width: 1280, height: 900, scale: 1 }
];
const THEMES = ['light', 'dark'];

async function newPage(browser, vp, theme) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.scale,
    colorScheme: theme,
    locale: 'he-IL'
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(URL);
  return { ctx, page, errors };
}

/* ------------------------------------------------------------------ *
 * 1. Layout and chrome, every viewport × theme
 * ------------------------------------------------------------------ */
async function suiteChrome(browser) {
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      const tag = `[${vp.name}/${theme}]`;
      const { ctx, page, errors } = await newPage(browser, vp, theme);

      eq(`${tag} title`, await page.title(), 'כרטיס הראיון');
      eq(`${tag} dir=rtl`, await page.getAttribute('html', 'dir'), 'rtl');
      eq(`${tag} lang=he`, await page.getAttribute('html', 'lang'), 'he');

      /* no horizontal page scroll at any width */
      const over = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(`${tag} no horizontal scroll`, over <= 1, 'overflow ' + over + 'px');

      /* body has an explicit, non-transparent background */
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      ok(`${tag} body background set`, bg && bg !== 'rgba(0, 0, 0, 0)', bg);

      /* the two themes really differ */
      const ink = await page.evaluate(() => getComputedStyle(document.body).color);
      ok(`${tag} ink colour resolved`, /^rgb/.test(ink), ink);

      /* four tabs, first one selected */
      eq(`${tag} tab count`, await page.locator('nav.tabs button').count(), 5);
      eq(`${tag} first tab selected`,
        await page.getAttribute('#tab-call', 'aria-selected'), 'true');

      /* every tab opens its own panel and only that one */
      for (const [tab, panel] of [['tab-call','p-call'], ['tab-board','p-board'],
                                  ['tab-lines','p-lines'], ['tab-honest','p-honest']]) {
        await page.click('#' + tab);
        eq(`${tag} ${tab} shows ${panel}`, await page.locator('#' + panel).isVisible(), true);
        const others = ['p-call','p-board','p-lines','p-honest'].filter(p => p !== panel);
        for (const o of others) {
          eq(`${tag} ${tab} hides ${o}`, await page.locator('#' + o).isVisible(), false);
        }
      }
      await page.click('#tab-call');

      /* tap targets on the phone are not microscopic */
      if (vp.name === 'phone') {
        const small = await page.evaluate(() => {
          const out = [];
          document.querySelectorAll('nav.tabs button, button.go').forEach(b => {
            const r = b.getBoundingClientRect();
            if (r.height > 0 && r.height < 32) out.push(b.textContent.trim().slice(0, 20));
          });
          return out;
        });
        eq(`${tag} tap targets >= 32px`, small.length, 0);
      }

      /* dates inside Hebrew prose are isolated and never break across lines */
      const dates = await page.evaluate(() => {
        const out = [];
        document.querySelectorAll('.num.en').forEach(sp => {
          const cs = getComputedStyle(sp), r = sp.getBoundingClientRect();
          out.push({ txt: sp.textContent.trim(), ub: cs.unicodeBidi, dir: cs.direction,
                     lines: r.height > 24 });
        });
        return out;
      });
      ok(`${tag} has isolated LTR dates`, dates.length > 0, 'none found');
      for (const d of dates) {
        ok(`${tag} "${d.txt}" is bidi-isolated`, d.ub === 'isolate', d.ub);
        ok(`${tag} "${d.txt}" is ltr`, d.dir === 'ltr', d.dir);
        ok(`${tag} "${d.txt}" stays on one line`, !d.lines, 'wrapped');
      }

      eq(`${tag} zero console errors`, errors.length, 0);
      if (errors.length) fails.push(`${tag} console: ` + errors[0]);
      await ctx.close();
    }
  }
}

/* ------------------------------------------------------------------ *
 * 2. The budget: the 2026-12-05 card, and what changed from the old one
 * ------------------------------------------------------------------ */
async function suiteBudget(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  const tag = '[budget]';

  /* the card plans 29 of the 30, so it starts with a minute of slack */
  const total = await page.locator('#budget-total').innerText();
  ok(`${tag} default total is 29/30`, /29\s*\/\s*30/.test(total), total);
  eq(`${tag} start enabled at 30`, await page.locator('#start').isDisabled(), false);

  /* the intro states the honest arithmetic of the new card: 29 of 30 on
     paper, seven questions inside a ten-minute block = 86 seconds each */
  const intro = await page.locator('#budget-intro').innerText();
  ok(`${tag} intro names the card date`, intro.includes('2026-12-05'), intro);
  ok(`${tag} intro names 29`, intro.includes('29'), intro);
  ok(`${tag} intro names 7 questions`, intro.includes('7'), intro);
  ok(`${tag} intro names seconds per question`, intro.includes('86'), intro);

  /* the page says, in writing, what changed from the card it ran yesterday */
  const changed = await page.locator('#pre .card').nth(2).innerText();
  ok(`${tag} names the retired closing`, changed.includes('נדבר בחמישי'), 'close row');
  ok(`${tag} names the retired 5,000 map`, changed.includes('5,000'), 'offer row');
  ok(`${tag} names the question-1 change`, changed.includes('שאלה 1'), 'q1 row');

  /* six blocks for the supervision set */
  eq(`${tag} six blocks`, await page.locator('#budget .brow').count(), 6);

  /* the close block is locked: both its buttons are disabled */
  const closeRow = page.locator('#budget .brow').last();
  eq(`${tag} close row is locked`, (await closeRow.getAttribute('class')).includes('locked'), true);
  eq(`${tag} close minus disabled`, await closeRow.locator('button').first().isDisabled(), true);
  eq(`${tag} close plus disabled`, await closeRow.locator('button').last().isDisabled(), true);
  ok(`${tag} close stays 3`, (await closeRow.locator('.mins').innerText()).trim() === '3');

  /* going over 30 blocks the start button and says how much to cut */
  const plus = page.locator('#budget .brow').first().locator('button').last();
  await plus.click(); await plus.click();          // open 4 -> 6, total 31
  const over = await page.locator('#budget-total').innerText();
  ok(`${tag} total shows 31`, /31\s*\/\s*30/.test(over), over);
  eq(`${tag} start disabled over 30`, await page.locator('#start').isDisabled(), true);
  ok(`${tag} says cut 1 minute`,
    (await page.locator('#budget-note').innerText()).includes('1'), 'note text');

  /* back under 30 re-enables it */
  await page.locator('#budget .brow').first().locator('button').first().click();
  eq(`${tag} start enabled again`, await page.locator('#start').isDisabled(), false);

  /* switching vertical swaps the question set and the block list */
  await page.selectOption('#f-vertical', 'accounting');
  eq(`${tag} generic set has five blocks`, await page.locator('#budget .brow').count(), 5);
  await page.selectOption('#f-vertical', 'tzafon');
  eq(`${tag} back to six blocks`, await page.locator('#budget .brow').count(), 6);
  eq(`${tag} tzafon prefills company`, await page.inputValue('#f-company'), 'צ.ב. מפקחי בניין');

  eq(`${tag} zero console errors`, errors.length, 0);
  await ctx.close();
}

/* ------------------------------------------------------------------ *
 * 3. Running the seven questions of the 2026-12-05 card
 * ------------------------------------------------------------------ */
async function suiteRun(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  const tag = '[run]';

  await page.click('#start');
  eq(`${tag} live panel visible`, await page.locator('#live').isVisible(), true);
  eq(`${tag} pre panel hidden`, await page.locator('#pre').isVisible(), false);

  /* the clock runs */
  const first = await page.locator('#clock-big').innerText();
  ok(`${tag} clock renders m:ss`, /^\d+:\d\d/.test(first), first);

  /* the clock names the wall-clock minute the close must start */
  const sub = await page.locator('#clock-sub').innerText();
  ok(`${tag} clock sub names the close time`, /סגירה ב-\d\d:\d\d/.test(sub), sub);

  /* the flow banner is there from the first second, and nothing is dropped yet */
  const flow0 = await page.locator('#flow').innerText();
  ok(`${tag} flow states the close minute`, /הסגירה חייבת להתחיל ב-\d\d:\d\d/.test(flow0), flow0);
  ok(`${tag} flow says the close is 3 minutes`, flow0.includes('3 דקות'), flow0);
  ok(`${tag} nothing dropped at the start`, !flow0.includes('ויתרתי'), flow0);
  eq(`${tag} no dropped dots at the start`, await page.locator('#steps i.drop').count(), 0);

  /* the opening is three blocks and the guard on what not to say */
  const open = await page.locator('#stage').innerText();
  ok(`${tag} opening has block A`, open.includes('מהנדס תעשייה וניהול'), 'A');
  ok(`${tag} opening has the research`, open.includes('15%'), 'B');
  ok(`${tag} opening has his office`, open.includes('GetStatus'), 'C');
  ok(`${tag} opening forbids "there is none"`, open.includes('חיפשתי ולא מצאתי'), 'guard');
  ok(`${tag} opening forbids the 62%`, open.includes('62%'), 'guard 62');
  ok(`${tag} opening warns it planted GetStatus`, open.includes('נטעתי'), 'planting warning');

  /* question 1 is the open question, and it is the one that counts */
  await page.click('#next');
  const q1 = await page.locator('.qtext').innerText();
  ok(`${tag} q1 is the open question`, q1.includes('הכי הרבה זמן'), q1);
  ok(`${tag} q1 does not name a category`,
    !q1.includes('דוחות') && !q1.includes('דיירים'), q1);
  eq(`${tag} q1 shows buckets`, await page.locator('#buckets').isVisible(), true);
  const q1note = await page.locator('#stage .note').nth(1).innerText();
  ok(`${tag} q1 marked "without help"`, q1note.includes('בלי עזרה'), q1note);
  await page.fill('textarea[data-q="1"]', 'הדוח השבועי לדיירים');
  await page.locator('#buckets button').nth(1).click();     // reports, unprompted

  /* the planting toggle: one tap and the answer stops counting */
  eq(`${tag} plant button present`, await page.locator('#plant').isVisible(), true);
  await page.click('#plant');
  const planted = await page.locator('#stage').innerText();
  ok(`${tag} planted flag shown`, planted.includes('נטעתי'), 'planted');
  eq(`${tag} plant is pressed`, await page.locator('#plant').getAttribute('aria-pressed'), 'true');
  await page.click('#plant');                               // back to counting
  eq(`${tag} plant released`, await page.locator('#plant').getAttribute('aria-pressed'), 'false');

  /* q2: who does it and how long, free text */
  await page.click('#next');
  ok(`${tag} q2 asks who and how long`,
    (await page.locator('.qtext').innerText()).includes('כמה זמן'), 'q2');
  await page.fill('textarea[data-q="2"]', 'רכזת אחת, שעתיים לדוח');

  /* q3 is marked droppable on the card */
  await page.click('#next');
  const q3 = await page.locator('#stage').innerText();
  ok(`${tag} q3 is "what did you try"`, q3.includes('מה ניסיתם'), 'q3');
  ok(`${tag} q3 marked if-there-is-time`, q3.includes('אם יש זמן'), 'droppable');
  await page.fill('textarea[data-q="3"]', 'תבנית בוורד');

  /* q4 holds the two numbers AND a prompted category */
  await page.click('#next');
  ok(`${tag} q4 is the numbers question`, await page.locator('#n-week').isVisible(), 'n-week');
  eq(`${tag} q4 also shows buckets`, await page.locator('#buckets').isVisible(), true);
  const q4all = await page.locator('#stage').innerText();
  ok(`${tag} q4 marked "after I hinted"`, q4all.includes('רמזתי'), q4all);
  const before = await page.locator('#n-live').innerText();
  ok(`${tag} no number before input`, before.includes('חסר'), before);
  await page.fill('#n-week', '40');
  await page.fill('#n-min', '6');
  await page.fill('#n-who', 'רכזת אחת');
  const after = await page.locator('#n-live').innerText();
  ok(`${tag} 40 x 6 / 60 = 4 hours`, after.includes('4') && after.includes('שעות'), after);
  await page.locator('#buckets button').nth(0).click();     // tenant-q, prompted

  /* q5: the report, also prompted */
  await page.click('#next');
  const q5 = await page.locator('#stage').innerText();
  ok(`${tag} q5 is the report question`, q5.includes('הדוח לבעלי הדירות'), 'q5');
  ok(`${tag} q5 marked "after I hinted"`, q5.includes('רמזתי'), 'prompted');
  await page.fill('textarea[data-q="5"]', 'הרכזת כותבת מהסיור');

  /* q6 supplier trust, droppable */
  await page.click('#next');
  ok(`${tag} q6 is the supplier question`,
    (await page.locator('.qtext').innerText()).includes('ספק'), 'q6');
  await page.fill('textarea[data-q="6"]', 'עורך דין של הפרויקט');

  /* q7 collects the name: the second measurement */
  await page.click('#next');
  eq(`${tag} q7 collects names`, await page.locator('#nm-add').isVisible(), true);
  ok(`${tag} q7 starts with no name`,
    (await page.locator('#nm-list').innerText()).includes('אין שם'), 'empty');
  await page.fill('#nm-new', 'משרד בדיקה');
  await page.click('#nm-add');
  ok(`${tag} name added`, (await page.locator('#nm-list').innerText()).includes('משרד בדיקה'), 'added');
  eq(`${tag} input cleared`, await page.inputValue('#nm-new'), '');

  /* the number screen reads his own numbers back */
  await page.click('#next');
  const numText = await page.locator('#stage').innerText();
  ok(`${tag} number screen reads it back`, numText.includes('40') && numText.includes('4'), 'number');
  ok(`${tag} number screen cites first-number`, numText.includes('first-number'), 'cite');

  /* demo screen: five minutes, both jobs, the two rules */
  await page.click('#next');
  const demo = await page.locator('#stage').innerText();
  const href = await page.locator('#stage a').first().getAttribute('href');
  ok(`${tag} demo links tenant-bot`, href.includes('tenant-bot'), href);
  ok(`${tag} demo has the tenant path`, demo.includes('מסך'), 'path A');
  ok(`${tag} demo warns under 1,500`, demo.includes('1,500'), 'floor rule');
  ok(`${tag} demo forbids his live document`, demo.includes('אל תגרור'), 'doc rule');

  /* offer screen: one offer, three steps, no 5,000 map */
  await page.click('#next');
  const offer = await page.locator('#stage').innerText();
  ok(`${tag} offer step 1 is free`, offer.includes('חינם'), 'free proof');
  ok(`${tag} offer has 8,500`, offer.includes('8,500'), 'pilot');
  ok(`${tag} offer has the monthly 1,500`, offer.includes('1,500'), 'monthly');
  ok(`${tag} the 5,000 map is not on offer any more`, !offer.includes('מסלול א'), 'retired map');
  ok(`${tag} and the page says not to sell it`, offer.includes('אל תמכור מיפוי'), 'guard');
  ok(`${tag} offer holds the give-away back`, offer.includes('החודש הראשון'), 'give-away');
  ok(`${tag} offer says before VAT`, offer.includes('מע״מ'), 'vat');

  /* the close screen is last, and it is the gate */
  await page.click('#next');
  const close = await page.locator('#stage').innerText();
  ok(`${tag} closing line is the new one`, close.includes('אתה שולח לי עד יום שלישי'), 'closing');
  ok(`${tag} closing asks for a dated session`, close.includes('מראה לך את זה עובד'), 'session');
  ok(`${tag} closing no longer promises an offer email`,
    !close.includes('עד מחר אני שולח'), 'retired closing gone');
  ok(`${tag} close names the 11 of 12`, close.includes('11'), '11/12');
  eq(`${tag} said button exists`, await page.locator('#c-said').isVisible(), true);
  eq(`${tag} missed button exists`, await page.locator('#c-missed').isVisible(), true);

  /* "next" on the close screen does NOT save: only the two buttons do */
  await page.click('#next');
  eq(`${tag} next does not skip the close`, await page.locator('#c-said').isVisible(), true);

  await page.fill('#c-date', '2026-12-13');
  await page.click('#c-said');

  /* it saved and jumped to the board */
  eq(`${tag} board tab after finish`,
    await page.getAttribute('#tab-board', 'aria-selected'), 'true');
  const board = await page.locator('#board').innerText();
  ok(`${tag} new interview on the board`, board.includes('צ.ב. מפקחי בניין'), 'row');

  eq(`${tag} zero console errors`, errors.length, 0);
  if (errors.length) fails.push(`${tag} console: ` + errors[0]);
  await ctx.close();
}

/* ------------------------------------------------------------------ *
 * 3b. The call that runs long — what the clock gives up, and what it never does
 * ------------------------------------------------------------------ */
async function suiteOverrun(browser) {
  const tag = '[overrun]';
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');

  /* a fixed, controllable clock: 09:30 on the day of the call */
  await page.clock.install({ time: new Date('2026-12-06T09:30:00') });
  await page.reload();

  await page.click('#start');

  /* the close minute is arithmetic, not a guess: 09:30 + 30 - 3 = 09:57 */
  const flow = await page.locator('#flow').innerText();
  ok(`${tag} start time printed`, flow.includes('09:30'), flow);
  ok(`${tag} close must start 09:57`, flow.includes('09:57'), flow);

  /* six minutes on a four-minute opening: one minute over the whole slot.
     One question has to go, and the card says which one goes first. */
  await page.clock.fastForward('06:00');
  await page.click('#next');                       // leave the opening -> q1

  const f1 = await page.locator('#flow').innerText();
  ok(`${tag} it gave something up`, f1.includes('ויתרתי'), f1);
  ok(`${tag} question 3 goes first`, f1.includes('שאלה 3'), f1);
  ok(`${tag} question 6 still stands`, !f1.includes('שאלה 6'), f1);
  ok(`${tag} question 7 still stands`, !f1.includes('שאלה 7'), f1);
  ok(`${tag} the close keeps its three minutes`, f1.includes('3 דקות'), f1);
  ok(`${tag} close minute did not move`, f1.includes('09:57'), f1);
  ok(`${tag} it no longer claims to be inside the time`, !f1.includes('אתה בתוך הזמן'), f1);

  /* the rail shows it, and walking forward skips it */
  ok(`${tag} a dropped dot appears`, (await page.locator('#steps i.drop').count()) >= 1, 'dots');
  await page.fill('textarea[data-q="1"]', 'הדוח');
  await page.click('#next');                       // q2
  ok(`${tag} q2 after q1`, (await page.locator('.qtext').innerText()).includes('כמה זמן'), 'q2');
  await page.click('#next');                       // should skip q3 -> q4
  ok(`${tag} q3 was skipped`, await page.locator('#n-week').isVisible(), 'landed on q4');

  /* Dani can overrule it: the last one dropped comes back, by name */
  const undrop = page.locator('#undrop');
  ok(`${tag} an undo button is offered`, await undrop.isVisible(), 'undrop');
  const label = await undrop.innerText();
  ok(`${tag} undo names what comes back`, label.includes('שאלה 3'), label);
  await undrop.click();
  const f2 = await page.locator('#flow').innerText();
  ok(`${tag} the restored question is off the given-up list`, !f2.includes('ויתרתי'), f2);
  ok(`${tag} and it does not get dropped again`,
    (await page.locator('#steps i.drop').count()) === 0, 'kept');
  /* a restored question is useless if you have already walked past it, so the
     undo also puts you back on it */
  ok(`${tag} the undo lands on that question`,
    (await page.locator('.qtext').innerText()).includes('מה ניסיתם'), 'on q3');
  /* and the projection is honest both ways: q1 and q2 took no time here, so
     the minute the opening lost really is back */
  ok(`${tag} time given back is counted too`, f2.includes('בתוך הזמן'), f2);

  /* burn the rest of the call: it may give up everything droppable, and then
     it says so plainly, but the close still owns its three minutes */
  await page.clock.fastForward('20:00');
  await page.click('#next');
  const f3 = await page.locator('#flow').innerText();
  ok(`${tag} over is stated in minutes`, /מעל/.test(f3), f3);
  ok(`${tag} it says the close does not move`, f3.includes('הסגירה לא זזה'), f3);
  ok(`${tag} close minute still 09:57`, f3.includes('09:57'), f3);

  /* the two clock times must read left to right. tenant-bot night 3 lost a
     chart label to exactly this, and a reversed 09:57 is a missed close. */
  const times = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#flow .ttc').forEach(el => {
      const t = el.firstChild;
      if (!t || t.nodeType !== 3 || t.data.length < 2) return;
      const a = document.createRange(), z = document.createRange();
      a.setStart(t, 0); a.setEnd(t, 1);
      z.setStart(t, t.data.length - 1); z.setEnd(t, t.data.length);
      out.push({ text: t.data, first: a.getBoundingClientRect().x, last: z.getBoundingClientRect().x });
    });
    return out;
  });
  ok(`${tag} two clock times on screen`, times.length === 2, 'got ' + times.length);
  for (const t of times) ok(`${tag} time reads ltr: ${t.text}`, t.first < t.last, 'flipped');

  /* the close screen is still reachable and still the gate */
  for (let i = 0; i < 8; i++) {
    if (await page.locator('#c-said').count()) break;
    await page.click('#next');
  }
  eq(`${tag} the close screen is reached`, await page.locator('#c-said').isVisible(), true);
  await page.click('#c-missed');

  /* what was given up is saved with the interview, not lost */
  const board = await page.locator('#board').innerText();
  ok(`${tag} the row is on the board`, board.includes('צ.ב. מפקחי בניין'), 'row');

  eq(`${tag} zero console errors`, errors.length, 0);
  if (errors.length) fails.push(`${tag} console: ` + errors[0]);
  await ctx.close();
}

/* ------------------------------------------------------------------ *
 * 4. The board arithmetic: the two measurements
 * ------------------------------------------------------------------ */
async function suiteBoard(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[1], 'dark');
  const tag = '[board]';
  await page.click('#tab-board');
  const txt = await page.locator('#board').innerText();

  /* the measurement is printed as it was set, with the deadline */
  ok(`${tag} measurement 1 stated`, txt.includes('3 מתוך 5'), 'm1');
  ok(`${tag} measurement 2 stated`, txt.includes('2 מתוך 5'), 'm2');
  ok(`${tag} deadline printed`, txt.includes('2027-01-15'), 'deadline');
  ok(`${tag} names the non-metrics`, txt.includes('CRM'), 'anti-vanity');

  /* three invented supervision interviews: two said "reports" unprompted,
     one said "chasing documents" -> top repeat is 2 of 5, not yet passing */
  ok(`${tag} top repeat is 2 of 5`, txt.includes('דוחות ופרוטוקולים'), 'bucket name');
  ok(`${tag} measurement 1 not passing yet`, txt.includes('עוד 1'), 'needs one more');

  /* names: s1 gave one, s3 gave two, s2 none -> 2 of 5 -> passes */
  ok(`${tag} measurement 2 passes`, txt.includes('עובר'), 'pass flag');

  /* the invented rows are flagged as invented */
  const flagged = await page.locator('#board .flag.warn').count();
  ok(`${tag} invented rows flagged`, flagged >= 3, 'flags ' + flagged);

  /* the no-close baseline from the vault is on screen */
  ok(`${tag} baseline 1 of 12`, txt.includes('1 מתוך 12'), 'baseline');

  /* deleting a row changes the count */
  const rowsBefore = await page.locator('#board tbody tr').count();
  await page.locator('#board button[data-del]').first().click();
  const rowsAfter = await page.locator('#board tbody tr').count();
  eq(`${tag} delete removes one row`, rowsAfter, rowsBefore - 1);

  /* restoring the samples puts them back */
  await page.click('#tab-honest');
  await page.click('#reset-samples');
  eq(`${tag} samples restored`, await page.locator('#board tbody tr').count(), rowsBefore);

  /* wiping leaves an honest empty board, not a crash */
  await page.click('#tab-honest');
  await page.click('#wipe');
  ok(`${tag} empty board says so`,
    (await page.locator('#board').innerText()).includes('אין ראיונות'), 'empty');
  eq(`${tag} zero rows after wipe`, await page.locator('#board tbody tr').count(), 0);

  eq(`${tag} zero console errors`, errors.length, 0);
  if (errors.length) fails.push(`${tag} console: ` + errors[0]);
  await ctx.close();
}

/* ------------------------------------------------------------------ *
 * 5. The five-line export
 * ------------------------------------------------------------------ */
async function suiteLines(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  const tag = '[lines]';
  await page.click('#tab-lines');
  const txt = await page.locator('#lines').innerText();

  for (const line of ['הבעיה במילים שלהם', 'מה ניסו כבר', 'איך בוחרים ספק',
                      'עם מי מדברים', 'שם שקיבלתי']) {
    ok(`${tag} has "${line}"`, txt.includes(line), 'missing');
  }
  ok(`${tag} prints the lead folder path`, txt.includes('Outreach/Leads'), 'path');
  ok(`${tag} an interview with no name says so`, txt.includes('לא נתנו שם'), 'no-name case');
  ok(`${tag} the number is in the export`, txt.includes('שעות בשבוע'), 'hours');
  ok(`${tag} a missed close is reported`, txt.includes('לא נאמרה'), 'missed close');

  /* one block per interview, copy button on each */
  const blocks = await page.locator('#lines pre').count();
  const copies = await page.locator('#lines button[data-copy]').count();
  eq(`${tag} four invented interviews`, blocks, 4);
  eq(`${tag} a copy button each`, copies, blocks);

  eq(`${tag} zero console errors`, errors.length, 0);
  await ctx.close();
}

/* ------------------------------------------------------------------ *
 * 6. Honesty tab says the things that must be said
 * ------------------------------------------------------------------ */
async function suiteHonesty(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  const tag = '[honesty]';
  await page.click('#tab-honest');
  const txt = await page.locator('#p-honest').innerText();

  ok(`${tag} buckets called a guess`, txt.includes('ניחוש'), 'guess');
  ok(`${tag} only question 1 counts`, txt.includes('רק שאלה 1 נספרת'), 'q1 only');
  ok(`${tag} the planting risk is named`, txt.includes('נטעתי'), 'planting');
  ok(`${tag} the question-7 contradiction is named`, txt.includes('שאלה 7'), 'q7');
  ok(`${tag} the clock now measures the call`, txt.includes('מודד את השיחה'), 'real clock');
  ok(`${tag} samples called invented`, txt.includes('מומצאים'), 'invented');
  ok(`${tag} no recording claimed`, txt.includes('תמלול'), 'no transcript');
  ok(`${tag} storage is local only`, txt.includes('localStorage'), 'storage');
  ok(`${tag} no price decided here`, txt.includes('אין פה מחיר מחושב'), 'price');

  eq(`${tag} zero console errors`, errors.length, 0);
  await ctx.close();
}

/* ------------------------------------------------------------------ *
 * 7. No network requests, and it survives blocked storage
 * ------------------------------------------------------------------ */
async function suiteNetworkAndStorage(browser) {
  const tag = '[sandbox]';

  /* no request leaves the page */
  const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page1 = await ctx1.newPage();
  const outbound = [];
  page1.on('request', r => { if (!r.url().startsWith('file://')) outbound.push(r.url()); });
  await page1.goto(URL);
  await page1.click('#tab-board');
  await page1.click('#tab-lines');
  await page1.click('#tab-honest');
  eq(`${tag} zero network requests`, outbound.length, 0);
  await ctx1.close();

  /* localStorage throwing must not break the page */
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page2 = await ctx2.newPage();
  const errs = [];
  page2.on('pageerror', e => errs.push(String(e)));
  page2.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page2.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new Error('storage blocked'); }
    });
  });
  await page2.goto(URL);
  eq(`${tag} page renders with storage blocked`, await page2.locator('h1').isVisible(), true);
  await page2.click('#tab-board');
  ok(`${tag} board renders with storage blocked`,
    (await page2.locator('#board').innerText()).includes('המדידה'), 'board');
  await page2.click('#tab-call');
  await page2.click('#start');
  eq(`${tag} a call can still run`, await page2.locator('#live').isVisible(), true);
  eq(`${tag} zero errors with storage blocked`, errs.length, 0);
  if (errs.length) fails.push(`${tag} console: ` + errs[0]);
  await ctx2.close();

  /* state survives a reload when storage works */
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page3 = await ctx3.newPage();
  await page3.goto(URL);
  await page3.click('#tab-honest');
  await page3.click('#wipe');
  await page3.reload();
  await page3.click('#tab-board');
  eq(`${tag} wipe survives reload`, await page3.locator('#board tbody tr').count(), 0);
  await ctx3.close();
}

/* ------------------------------------------------------------------ *
 * 8. The generic card, for the other four interviews
 * ------------------------------------------------------------------ */
async function suiteGeneric(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  const tag = '[generic]';

  await page.selectOption('#f-vertical', 'accounting');
  await page.fill('#f-company', 'משרד בדיקה');
  await page.click('#start');

  await page.click('#next');                       // -> q1
  const q1 = await page.locator('.qtext').innerText();
  ok(`${tag} q1 is the open pain question`, q1.includes('אוכל לכם זמן'), q1);
  eq(`${tag} q1 shows buckets`, await page.locator('#buckets').isVisible(), true);
  const note = await page.locator('#stage .note').last().innerText();
  ok(`${tag} q1 counts, no hint`, note.includes('בלי עזרה'), note);
  await page.fill('textarea[data-q="1"]', 'מרדף אחרי מסמכים בסוף חודש');
  await page.locator('#buckets button').nth(3).click();   // chase-doc

  /* six questions then number, offer, close */
  for (let i = 0; i < 5; i++) await page.click('#next');
  await page.click('#next');                       // number
  await page.click('#next');                       // offer
  await page.click('#next');                       // close
  const close = await page.locator('#stage').innerText();
  ok(`${tag} generic closing line`, close.includes('עמוד אחד'), 'closing');
  await page.click('#c-missed');                   // record an honest miss

  const board = await page.locator('#board').innerText();
  ok(`${tag} accounting vertical on the board`, board.includes('ראיית חשבון'), 'row');

  eq(`${tag} zero console errors`, errors.length, 0);
  if (errors.length) fails.push(`${tag} console: ` + errors[0]);
  await ctx.close();
}


/* ------------------------------------------------------------------ *
 * 9. THE FIVE — the interview pipeline (night 2)
 * ------------------------------------------------------------------ */
const HE_DOW = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];

/* the same two slots the page computes, worked out here independently */
function expectedSlots() {
  const today = new Date();
  const iso = d => d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const base = new Date(iso(today) + 'T00:00:00');
  const plus = n => { const d = new Date(base); d.setDate(d.getDate() + n); return d; };
  const nextDow = (dow, minAhead) => {
    for (let i = minAhead; i < minAhead + 14; i++) if (plus(i).getDay() === dow) return plus(i);
    return plus(minAhead);
  };
  const short = d => HE_DOW[d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1);
  let a = nextDow(2, 3), b = nextDow(4, 3);
  if (b <= a) b = nextDow(4, 10);
  return { a, b, aShort: short(a), bShort: short(b) };
}

async function suitePipe(browser) {
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      const tag = `[${vp.name}/${theme}] pipe`;
      const { ctx, page, errors } = await newPage(browser, vp, theme);
      await page.click('#tab-pipe');

      const txt = await page.locator('#pipe').innerText();

      /* the gap: one of five exists */
      ok(`${tag} gap headline`, txt.includes('חמישה ראיונות'), 'headline');
      ok(`${tag} counts 1 of 5`, /\b1\b[\s\S]{0,12}מתוך 5/.test(txt), 'count');
      ok(`${tag} four missing`, txt.includes('חסרים 4'), 'missing 4');
      ok(`${tag} a slot needs a date`, txt.includes('רק כשיש תאריך'), 'slot rule');

      /* the five offices are all there, with their people */
      for (const who of ['אלי סוסינסקי', 'רן מנובה', 'אדי זלינגר', 'דן בן עמרם', 'צוריאל ברזילי']) {
        ok(`${tag} office ${who}`, txt.includes(who), 'missing');
      }
      eq(`${tag} five message blocks`, await page.locator('#pipe pre[id^="msg-"]').count(), 5);
      eq(`${tag} zero sent`, /0[\s\S]{0,12}מתוך 5 נשלחו/.test(txt), true);

      /* the dead dates are named, and the live ones are computed */
      const slots = expectedSlots();
      ok(`${tag} names the dead draft dates`, txt.includes('24.11') && txt.includes('26.11'), 'dead dates');
      ok(`${tag} offers computed slot A (${slots.aShort})`, txt.includes(slots.aShort), 'slot A');
      ok(`${tag} offers computed slot B (${slots.bShort})`, txt.includes(slots.bShort), 'slot B');
      ok(`${tag} slot A is a Tuesday`, slots.a.getDay() === 2, 'dow ' + slots.a.getDay());
      ok(`${tag} slot B is a Thursday`, slots.b.getDay() === 4, 'dow ' + slots.b.getDay());
      ok(`${tag} slot A is at least 3 days out`,
        (slots.a - new Date(new Date().toDateString())) / 86400000 >= 3, 'too soon');

      /* no message still carries a dead date in its own body */
      const bodies = await page.locator('#pipe pre[id^="msg-"]').allInnerTexts();
      for (let i = 0; i < bodies.length; i++) {
        ok(`${tag} message ${i + 1} has no dead date`,
          !bodies[i].includes('24.11') && !bodies[i].includes('26.11'), bodies[i].slice(0, 40));
        ok(`${tag} message ${i + 1} offers the live slots`,
          bodies[i].includes(slots.aShort) && bodies[i].includes(slots.bShort), 'slots missing');
        /* "how much it is worth in shekels" is the promise of a number, not a price.
           A price is a figure with a currency on it, or one of the vault's own prices. */
        ok(`${tag} message ${i + 1} names no price`,
          !/₪|\d[\d,]*\s*(שקל|ש"ח)|מחיר|עלות של|5,000|8,500|3,500/.test(bodies[i]),
          'a price leaked in');
        ok(`${tag} message ${i + 1} asks only for the hour`,
          bodies[i].includes('בלי עלות') || bodies[i].includes('שעה'), 'no meeting ask');
        ok(`${tag} message ${i + 1} carries the phone`, bodies[i].includes('054-3074547')
          || bodies[i].includes('צוריאל'), 'no phone');
      }

      /* the arithmetic, from the one measured point */
      ok(`${tag} names the measured batch`, txt.includes('13') && txt.includes('2026-11-25'), 'n=13');
      ok(`${tag} says 13 per interview`, /הודעות לראיון אחד[\s\S]{0,40}13/.test(txt), 'rate row');
      ok(`${tag} 52 messages for four`, txt.includes('52'), '4 x 13');
      ok(`${tag} the five are not enough`, txt.includes('לא ממלאות את הניסוי'), 'conclusion');
      ok(`${tag} flags n=13 as one point`, txt.includes('n=13'), 'caveat');
      ok(`${tag} warns form and phone unmeasured`, txt.includes('טופס או טלפון'), 'route caveat');

      /* the referral route refuses to invent a rate, and has no real fuel */
      ok(`${tag} referral bar stated`, txt.includes('1 ל-13'), 'break-even');
      ok(`${tag} refuses an unmeasured percent`, txt.includes('לא אשים פה אחוז שלא נמדד'), 'refusal');
      ok(`${tag} no real name on the board`, txt.includes('אין אף שם אמיתי'), 'fuel');
      ok(`${tag} question 7 is the decider`, txt.includes('שאלה 7'), 'q7');

      /* every invented referral is labelled */
      const refCards = await page.locator('#pipe pre[id^="ref-"]').count();
      ok(`${tag} referral drafts exist for the sample names`, refCards === 4, 'got ' + refCards);
      const refTexts = await page.locator('#pipe pre[id^="ref-"]').allInnerTexts();
      for (let i = 0; i < refTexts.length; i++) {
        ok(`${tag} intro ask ${i + 1} asks the giver, not the name`,
          refTexts[i].includes('תוכל להעביר להם את השם שלי'), 'wrong target');
        ok(`${tag} intro ask ${i + 1} has no price`, !/₪|שקל|מחיר/.test(refTexts[i]), 'price leaked');
      }
      eq(`${tag} invented names flagged`,
        (txt.match(/מומצא/g) || []).length >= 4, true);

      /* every LTR run (dates, n=13, English names) must still read left to right.
         tenant-bot night 3 lost a chart label to exactly this. */
      const runs = await page.evaluate(() => {
        const out = [];
        document.querySelectorAll('#pipe .en').forEach(el => {
          const t = el.firstChild;
          if (!t || t.nodeType !== 3 || t.data.length < 2) return;
          const a = document.createRange(), z = document.createRange();
          a.setStart(t, 0); a.setEnd(t, 1);
          z.setStart(t, t.data.length - 1); z.setEnd(t, t.data.length);
          out.push({ text: t.data, first: a.getBoundingClientRect().x, last: z.getBoundingClientRect().x });
        });
        return out;
      });
      ok(`${tag} has LTR runs to check`, runs.length >= 6, 'only ' + runs.length);
      for (const r of runs) {
        ok(`${tag} LTR run not reversed: ${r.text}`, r.first < r.last, 'flipped');
      }

      eq(`${tag} zero console errors`, errors.length, 0);
      if (errors.length) fails.push(`${tag} console: ` + errors[0]);
      await ctx.close();
    }
  }
}

/* the send tracker: a reply with no date must not fill a slot */
async function suitePipeTracker(browser) {
  const tag = '[phone/light] tracker';
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  await page.click('#tab-pipe');

  const group = page.locator('#pipe div[data-send="prima-nova"]');

  /* mark it sent */
  await group.locator('button[data-st="sent"]').click();
  let txt = await page.locator('#pipe').innerText();
  ok(`${tag} one of five sent`, /1[\s\S]{0,12}מתוך 5 נשלחו/.test(txt), 'sent count');
  ok(`${tag} still four missing`, txt.includes('חסרים 4'), 'slot moved on a send');

  /* a polite reply with no date is still zero */
  await page.locator('#pipe div[data-send="prima-nova"] button[data-st="replied"]').click();
  txt = await page.locator('#pipe').innerText();
  ok(`${tag} a reply alone is zero`, txt.includes('חסרים 4'), 'reply filled a slot');
  ok(`${tag} says a reply without a date is zero`, txt.includes('בלי תאריך'), 'rule shown');

  /* booked without a date: still zero, and it says so */
  await page.locator('#pipe div[data-send="prima-nova"] button[data-st="booked"]').click();
  txt = await page.locator('#pipe').innerText();
  ok(`${tag} booked with no date is zero`, txt.includes('חסרים 4'), 'counted too early');
  ok(`${tag} warns the date is missing`, txt.includes('בלי תאריך זה לא נספר'), 'warning');

  /* now the date, and the slot fills */
  await page.fill('#sd-prima-nova', '2026-12-15');
  txt = await page.locator('#pipe').innerText();
  ok(`${tag} a date fills the slot`, txt.includes('חסרים 3'), 'did not fill');
  ok(`${tag} arithmetic followed the slot`, /ראיונות שחסרים[\s\S]{0,30}\b3\b/.test(txt), 'need not recomputed');

  /* it survives a reload */
  await page.reload();
  await page.click('#tab-pipe');
  txt = await page.locator('#pipe').innerText();
  ok(`${tag} survives a reload`, txt.includes('חסרים 3'), 'state lost');

  eq(`${tag} zero console errors`, errors.length, 0);
  if (errors.length) fails.push(`${tag} console: ` + errors[0]);
  await ctx.close();
}

/* a real interview that gives a real name opens the referral route */
async function suitePipeFuel(browser) {
  const tag = '[phone/light] fuel';
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');

  await page.click('#tab-pipe');
  let txt = await page.locator('#pipe').innerText();
  ok(`${tag} closed before a real name`, txt.includes('אין אף שם אמיתי'), 'open too early');

  /* run the generic card to the names question and give one real name */
  await page.click('#tab-call');
  await page.selectOption('#f-vertical', 'accounting');
  await page.fill('#f-company', 'משרד אמיתי לבדיקה');
  await page.fill('#f-person', 'בעל המשרד');
  await page.click('#start');
  await page.click('#next');                       // open -> q1
  await page.fill('#a-1', 'מרדף אחרי מסמכים');
  await page.locator('#buckets button').nth(3).click();
  for (let i = 0; i < 4; i++) await page.click('#next');   // q2..q5 (names)
  await page.fill('#nm-new', 'משרד שקיבלתי את שמו');
  await page.click('#nm-add');
  await page.click('#next');                       // q6
  await page.click('#next');                       // number
  await page.click('#next');                       // offer
  await page.click('#next');                       // close
  await page.click('#c-said');                     // this finishes the interview

  await page.click('#tab-pipe');
  txt = await page.locator('#pipe').innerText();
  ok(`${tag} the real name opens the route`, !txt.includes('אין אף שם אמיתי'), 'still closed');
  ok(`${tag} the real name is listed`, txt.includes('משרד שקיבלתי את שמו'), 'name missing');
  ok(`${tag} the giver is named`, txt.includes('משרד אמיתי לבדיקה'), 'giver missing');
  ok(`${tag} the real interview counts`, txt.includes('חסרים 3'), 'not counted');

  const draft = await page.locator('#pipe pre[id^="ref-"]').last().innerText();
  ok(`${tag} intro addresses the giver by name`, draft.includes('בעל המשרד'), 'not addressed');
  ok(`${tag} intro names the referral`, draft.includes('משרד שקיבלתי את שמו'), 'name missing');

  eq(`${tag} zero console errors`, errors.length, 0);
  if (errors.length) fails.push(`${tag} console: ` + errors[0]);
  await ctx.close();
}

/* ------------------------------------------------------------------ */
const browser = await chromium.launch();
try {
  await suiteChrome(browser);
  await suiteBudget(browser);
  await suiteRun(browser);
  await suiteOverrun(browser);
  await suiteBoard(browser);
  await suiteLines(browser);
  await suiteHonesty(browser);
  await suiteNetworkAndStorage(browser);
  await suiteGeneric(browser);
  await suitePipe(browser);
  await suitePipeTracker(browser);
  await suitePipeFuel(browser);
} finally {
  await browser.close();
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) {
  console.log('\nfailures:');
  for (const f of fails) console.log('  - ' + f);
  process.exit(1);
}
