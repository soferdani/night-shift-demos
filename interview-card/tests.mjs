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
      eq(`${tag} tab count`, await page.locator('nav.tabs button').count(), 6);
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

  /* the page says, in writing, what the first real interview changed */
  const changed = await page.locator('#pre .card').nth(2).innerText();
  ok(`${tag} names the real interview`, changed.includes('24 דקות'), 'length row');
  ok(`${tag} names the gate question`, changed.includes('מה אתם עושים עם AI'), 'gate row');
  ok(`${tag} names the training need`, changed.includes('15'), 'training row');
  ok(`${tag} names the chamber door`, changed.includes('140'), 'chamber row');
  ok(`${tag} says the thresholds did not move`,
    changed.includes('3 מתוך 5') && changed.includes('2 מתוך 5'), 'thresholds');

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

  /* night 4: the board opens on interview 1 of 5, the real one of 2026-12-06.
     It named no job without help and gave no owner name, so both measurements
     read zero and the board must say so without dressing it up. */
  ok(`${tag} no unprompted category yet`,
    txt.includes('אף ראיון לא סומן בקטגוריה בלי עזרה'), 'm1 empty');
  ok(`${tag} measurement 1 needs three`, txt.includes('עוד 3'), 'm1 gap');
  ok(`${tag} measurement 2 needs two`, txt.includes('עוד 2'), 'm2 gap');
  ok(`${tag} nothing is marked passing`, !txt.includes('עובר</span>') && !/\bעובר\b/.test(
    txt.split('הסגירה')[0].split('מדידה 2')[1] || ''), 'false pass');

  /* the real row is flagged real, and the gate's answer is on it */
  ok(`${tag} the real row is flagged`, txt.includes('אמיתי'), 'real flag');
  ok(`${tag} the gate answer is on the row`, txt.includes('בונים בעצמם'), 'readiness col');

  /* the channel is counted, and counted apart from the metric */
  ok(`${tag} the channel is on the board`, txt.includes('לשכת מפקחי הדיירים'), 'channel');
  ok(`${tag} the channel has no invented reach`, txt.includes('טווח לא נמסר'), 'reach');
  ok(`${tag} the channel is kept out of the metric`,
    txt.includes('לא נספר במדידה 2 בכוונה'), 'metric purity');

  /* the no-close baseline from the vault, as the vault now records it */
  ok(`${tag} baseline 1 of 14`, txt.includes('אחת מתוך 14'), 'baseline');
  ok(`${tag} the real interview had no close`, txt.includes('לא'), 'close col');

  /* deleting a row changes the count */
  const rowsBefore = await page.locator('#board tbody tr').count();
  await page.locator('#board button[data-del]').first().click();
  const rowsAfter = await page.locator('#board tbody tr').count();
  eq(`${tag} delete removes one row`, rowsAfter, rowsBefore - 1);

  /* the real row comes back on its own button, with its own data */
  await page.click('#tab-honest');
  await page.click('#restore-real');
  eq(`${tag} real row restored`, await page.locator('#board tbody tr').count(), rowsBefore);
  ok(`${tag} restored row still reads zero`,
    (await page.locator('#board').innerText()).includes('עוד 3'), 'm1 gap lost');

  /* and the invented four are a separate button, added to it, still flagged */
  await page.click('#tab-honest');
  await page.click('#reset-samples');
  eq(`${tag} samples added beside the real row`,
    await page.locator('#board tbody tr').count(), rowsBefore + 4);
  ok(`${tag} invented rows flagged`,
    (await page.locator('#board .flag.warn').count()) >= 4, 'flags');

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
  /* the real interview gave a head-count and no minutes, so there is no hour
     figure and the export says so rather than guessing one */
  ok(`${tag} a half number is not turned into hours`, txt.includes('לא נמסר'), 'invented hours');
  ok(`${tag} a missed close is reported`, txt.includes('לא נאמרה'), 'missed close');

  /* night 4: three lines the first real interview forced into the export */
  ok(`${tag} where they are with AI`, txt.includes('איפה הם ב-AI היום'), 'readiness line');
  ok(`${tag} the need named after a hint`,
    txt.includes('הצורך שנקב אחרי שרמזתי'), 'prompted line');
  ok(`${tag} the channel line`, txt.includes('ערוץ:'), 'channel line');
  ok(`${tag} the prompted need is marked unCOUNTED`, txt.includes('לא נספר'), 'count warning');

  /* one block per interview, copy button on each */
  const blocks = await page.locator('#lines pre').count();
  const copies = await page.locator('#lines button[data-copy]').count();
  eq(`${tag} one real interview`, blocks, 1);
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

      /* the arithmetic, now pooled (night 5) with the winning batch beside it */
      ok(`${tag} names the measured batch`, txt.includes('13') && txt.includes('2026-11-25'), 'n=13');
      ok(`${tag} names the pooled CRM read`, txt.includes('101') && txt.includes('2026-12-07'), 'n=101');
      ok(`${tag} says 101 per interview`, /הודעות לראיון אחד[\s\S]{0,40}101/.test(txt), 'rate row');
      ok(`${tag} the batch is flagged as chosen after it won`,
        txt.includes('נבחרה אחרי שהיא ניצחה'), 'selection not flagged');
      ok(`${tag} 404 messages for four`, txt.includes('404'), '4 x 101');
      ok(`${tag} the batch column is still there`, txt.includes('52'), '4 x 13');
      ok(`${tag} cold does not finish the test`,
        txt.includes('הדואר הקר לא מסיים את הניסוי הזה'), 'conclusion');
      ok(`${tag} quotes the experiment on emails sent`,
        txt.includes('לא מדד'), 'the experiment own line');
      ok(`${tag} flags n=13 as one point`, txt.includes('n=13'), 'caveat');
      ok(`${tag} warns form and phone unmeasured`, txt.includes('טופס או טלפון'), 'route caveat');

      /* the referral route refuses to invent a rate, and has no real fuel */
      ok(`${tag} referral bar stated against the pooled rate`, txt.includes('1 ל-101'), 'break-even');
      ok(`${tag} refuses an unmeasured percent`, txt.includes('לא אשים פה אחוז שלא נמדד'), 'refusal');
      ok(`${tag} no real name on the board`, txt.includes('אין אף שם אמיתי'), 'fuel');
      ok(`${tag} question 7 is the decider`, txt.includes('שאלה 7'), 'q7');

      /* night 4: the board no longer opens on invented names, so there is no
         referral draft at all, and the page says the route is a closed door */
      const refCards = await page.locator('#pipe pre[id^="ref-"]').count();
      eq(`${tag} no referral draft without a real name`, refCards, 0);
      ok(`${tag} says the warm route is shut`, txt.includes('דלת סגורה'), 'no refusal');
      ok(`${tag} says the name question was never asked`,
        txt.includes('שאלת השם לא נשאלה בכלל'), 'interview 1 record');

      /* restore the invented four: the drafts appear, each flagged and priceless */
      await page.click('#tab-honest');
      await page.click('#reset-samples');
      await page.click('#tab-pipe');
      const refCards2 = await page.locator('#pipe pre[id^="ref-"]').count();
      ok(`${tag} drafts come back with the invented names`, refCards2 === 4, 'got ' + refCards2);
      const refTexts = await page.locator('#pipe pre[id^="ref-"]').allInnerTexts();
      for (let i = 0; i < refTexts.length; i++) {
        ok(`${tag} intro ask ${i + 1} asks the giver, not the name`,
          refTexts[i].includes('תוכל להעביר להם את השם שלי'), 'wrong target');
        ok(`${tag} intro ask ${i + 1} has no price`, !/₪|שקל|מחיר/.test(refTexts[i]), 'price leaked');
      }
      const txt2 = await page.locator('#pipe').innerText();
      eq(`${tag} invented names flagged`,
        (txt2.match(/מומצא/g) || []).length >= 4, true);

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


/* ------------------------------------------------------------------ *
 * 13. Night 4 — the gate, the real slot, and the card for an office
 *     that is already ahead of us. All three came out of interview 1 of 5
 *     (2026-12-06, צ.ב.), which the page could not have run honestly.
 * ------------------------------------------------------------------ */
async function advanceTo(page, marker, limit) {
  for (let i = 0; i < (limit || 8); i++) {
    const txt = await page.locator('#stage').innerText();
    if (txt.includes(marker)) return true;
    await page.click('#next');
  }
  return (await page.locator('#stage').innerText()).includes(marker);
}

async function suiteGate(browser) {
  for (const vp of VIEWPORTS) {
    const { ctx, page, errors } = await newPage(browser, vp, 'light');
    const tag = `[gate/${vp.name}]`;

    /* the gate is on the pre-call screen, three answers, one chosen */
    eq(`${tag} three readiness chips`, await page.locator('#ready-pick button').count(), 3);
    const pressed = await page.locator('#ready-pick button[aria-pressed="true"]').count();
    eq(`${tag} exactly one chosen`, pressed, 1);

    /* the supervision card is the default, six blocks, demo included */
    eq(`${tag} six blocks by default`, await page.locator('#budget .brow').count(), 6);

    /* "they build it themselves" swaps the card and takes the demo out */
    await page.locator('#ready-pick button[data-ready="ahead"]').click();
    const note = await page.locator('#ready-note').innerText();
    ok(`${tag} names the ahead card`, note.includes('משרד שכבר בונה בעצמו'), note);
    ok(`${tag} says the demo is gone`, note.includes('בלי דמו'), note);
    eq(`${tag} five blocks on the ahead card`, await page.locator('#budget .brow').count(), 5);
    const rows = await page.locator('#budget .brow .nm').allInnerTexts();
    ok(`${tag} no demo block`, !rows.join('|').includes('דמו'), rows.join('|'));
    ok(`${tag} the offer block is training`, rows.join('|').includes('הדרכה'), rows.join('|'));

    /* the close is still locked on the new card */
    const closeRow = page.locator('#budget .brow').last();
    eq(`${tag} close still locked`, (await closeRow.getAttribute('class')).includes('locked'), true);

    /* the slot is no longer wired to 30: ten minutes lost to a late start */
    await page.fill('#f-late', '10');
    const tot = await page.locator('#budget-total').innerText();
    ok(`${tag} total is measured against 20`, /\/\s*20/.test(tot), tot);
    eq(`${tag} start blocked over the real slot`, await page.locator('#start').isDisabled(), true);
    ok(`${tag} says how much to cut`,
      (await page.locator('#budget-note').innerText()).includes('5'), 'cut note');
    const intro = await page.locator('#budget-intro').innerText();
    ok(`${tag} the intro states the loss`, intro.includes('10'), intro);

    /* cut the five minutes the late start took, and it starts */
    const ask = page.locator('#budget .brow').nth(1);
    for (let i = 0; i < 5; i++) await ask.locator('button').first().click();
    eq(`${tag} start enabled after the cut`, await page.locator('#start').isDisabled(), false);

    await page.fill('#f-company', 'משרד שבונה לבד');
    await page.click('#start');

    /* minute one: the gate is asked again, on the opening screen */
    let stage = await page.locator('#stage').innerText();
    ok(`${tag} the gate is asked in the call`, stage.includes('מה אתם עושים עם AI היום'), 'gate');
    eq(`${tag} three chips in the call`, await page.locator('#gate-live button').count(), 3);
    ok(`${tag} the open card matches`,
      (await page.locator('#gate-live-note').innerText()).includes('זה הכרטיס שפתוח'), 'match');
    eq(`${tag} no swap banner when it matches`,
      (await page.locator('#gate-swap').innerText()).trim(), '');

    /* he answers differently: the page says the card in your hand is wrong */
    await page.locator('#gate-live button[data-gl="none"]').click();
    ok(`${tag} mismatch is named`,
      (await page.locator('#gate-live-note').innerText()).includes('לא זה'), 'no mismatch');
    eq(`${tag} swap button offered`, await page.locator('#gate-do').isVisible(), true);

    /* the clock does not restart on a swap */
    const before = await page.locator('#clock-big').innerText();
    const secBefore = parseInt(before.split(':')[1], 10) + 60 * parseInt(before.split(':')[0], 10);
    await page.click('#gate-do');
    const after = await page.locator('#clock-big').innerText();
    const secAfter = parseInt(after.split(':')[1], 10) + 60 * parseInt(after.split(':')[0], 10);
    ok(`${tag} the clock kept running through the swap`, secAfter >= secBefore,
      before + ' -> ' + after);
    stage = await page.locator('#stage').innerText();
    ok(`${tag} the swap lands on the opening`, stage.includes('שאלת השער'), 'not at the open');
    ok(`${tag} the supervision opening is back`, stage.includes('GetStatus'), 'wrong card');

    /* back to the ahead card and run it to the end */
    await page.locator('#gate-live button[data-gl="ahead"]').click();
    await page.click('#gate-do');
    await page.click('#next');

    /* q1 asks what is still eating time AFTER what they built, and counts */
    let q = await page.locator('.qtext').innerText();
    ok(`${tag} q1 is the open question of the ahead card`, q.includes('גם אחרי כל מה שבניתם'), q);
    await page.fill('textarea[data-q="1"]', 'השוטף לא נותן להתקדם');

    /* q2 asks what he built. The review's rule: ask, do not teach. */
    await page.click('#next');
    q = await page.locator('.qtext').innerText();
    ok(`${tag} q2 asks what they built`, q.includes('בניתם בעצמכם'), q);

    /* q4 counts people, not enquiries, and can never count as unprompted */
    ok(`${tag} reaches q4`, await advanceTo(page, 'לא עובד ככה'), 'q4 not reached');
    q = await page.locator('.qtext').innerText();
    ok(`${tag} q4 asks who is off the pace`, q.includes('לא עובד ככה'), q);
    const labels = await page.locator('#stage label').allInnerTexts();
    ok(`${tag} the number is people`, labels.join('|').includes('כמה אנשים'), labels.join('|'));
    ok(`${tag} per-person minutes`, labels.join('|').includes('דקות בשבוע לאדם'), labels.join('|'));
    ok(`${tag} q4 is marked prompted`,
      (await page.locator('#stage').innerText()).includes('אחרי שרמזתי'), 'not flagged');
    await page.fill('#n-week', '15');
    await page.fill('#n-min', '40');
    await page.locator('#buckets button[data-b="team-gap"]').click();

    /* q5 is the channel: the door that was handed over and never asked about */
    ok(`${tag} reaches q5`, await advanceTo(page, 'ספר לי על הלשכה'), 'q5 not reached');
    q = await page.locator('.qtext').innerText();
    ok(`${tag} q5 asks about the chamber`, q.includes('לשכה'), q);
    eq(`${tag} channel fields present`, await page.locator('#ch-name').isVisible(), true);
    await page.fill('#ch-name', 'לשכת מפקחי הדיירים');
    await page.fill('#ch-reach', '140');
    let chLine = await page.locator('#ch-live').innerText();
    ok(`${tag} the channel line counts the reach`, chLine.includes('140'), chLine);
    ok(`${tag} the channel is marked not a name`, chLine.includes('ערוץ, לא שם'), chLine);
    ok(`${tag} no default reach is invented`,
      (await page.locator('#stage').innerText()).includes('40'), 'transcript caveat');

    /* q6 is the name question, and it is a must on this card */
    ok(`${tag} reaches q6`, await advanceTo(page, 'בעלי משרדים אחרים'), 'q6 not reached');
    q = await page.locator('.qtext').innerText();
    ok(`${tag} q6 asks for a name`, q.includes('בעלי משרדים אחרים'), q);
    ok(`${tag} q6 is not "if there is time"`,
      !(await page.locator('#stage').innerText()).includes('אם יש זמן'), 'droppable');
    await page.fill('#nm-new', 'משרד שנתן שם');
    await page.click('#nm-add');

    /* the number screen speaks about a team, and refuses to price it */
    ok(`${tag} reaches the number screen`,
      await advanceTo(page, 'תגיד להם את המספר שלהם'), 'number screen not reached');
    let num = await page.locator('#stage').innerText();
    ok(`${tag} the team sentence is built`, num.includes('אנשים בצוות לא עובדים ככה'), num);
    ok(`${tag} 15 x 40 is ten hours`, num.includes('10'), num);
    ok(`${tag} it says the vault has no training price`,
      num.includes('אין מחיר להדרכה'), 'price silence');
    ok(`${tag} the one figure is flagged a guess`, num.includes('ניחוש'), 'guess flag');

    /* the offer is training, and names no price out loud */
    ok(`${tag} reaches the offer`, await advanceTo(page, 'הדרכה, לא כלי'), 'offer not reached');
    const offer = await page.locator('#stage').innerText();
    ok(`${tag} the offer is training`, offer.includes('הדרכה, לא כלי'), offer.slice(0, 60));
    ok(`${tag} no price in the offer`, !/8,500|1,500|5,000/.test(offer), 'a price leaked');
    ok(`${tag} it forbids naming a price`, offer.includes('אל תנקוב מחיר'), 'no guard');
    ok(`${tag} it forbids the small-client line`,
      offer.includes('לא עובד עם לקוחות קטנים'), 'missing guard');
    ok(`${tag} it names the client-name consent`, offer.includes('נטלי'), 'consent');

    /* the close of the ahead card: his material by Tuesday, and the chamber */
    ok(`${tag} reaches the close`, await advanceTo(page, 'הסגירה'), 'close not reached');
    const close = await page.locator('#stage').innerText();
    ok(`${tag} close promises the page by Tuesday`, close.includes('עד שלישי'), close.slice(0, 80));
    ok(`${tag} close asks who decides in the chamber`, close.includes('מי מחליט'), 'chamber ask');
    await page.fill('#c-date', '2026-12-10');
    await page.click('#c-said');

    /* the board took it: the gate answer, the channel, the name */
    const board = await page.locator('#board').innerText();
    ok(`${tag} the new row is on the board`, board.includes('משרד שבונה לבד'), 'row missing');
    ok(`${tag} the gate answer is stored`, board.includes('בונים בעצמם'), 'readiness lost');
    ok(`${tag} the channel is stored with its reach`,
      board.includes('לשכת מפקחי הדיירים') && board.includes('140'), 'channel lost');
    ok(`${tag} the prompted need did not count`,
      board.includes('עוד 3'), 'a hinted answer was counted');

    /* and the export carries the three new lines */
    await page.click('#tab-lines');
    const lines = await page.locator('#lines pre').first().innerText();
    ok(`${tag} export names where they are with AI`, lines.includes('איפה הם ב-AI היום'), 'line');
    ok(`${tag} export flags the hinted need`, lines.includes('אחרי שרמזתי'), 'line');
    ok(`${tag} export carries the channel`, lines.includes('לשכת מפקחי הדיירים'), 'line');

    /* every left-to-right run still reads left to right on these screens */
    const runs = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('#lines .en, #board .en, #board .num').forEach(el => {
        const t = el.firstChild;
        if (!t || t.nodeType !== 3 || t.data.trim().length < 2) return;
        const a = document.createRange(), z = document.createRange();
        a.setStart(t, 0); a.setEnd(t, 1);
        z.setStart(t, t.data.length - 1); z.setEnd(t, t.data.length);
        out.push({ text: t.data, first: a.getBoundingClientRect().x, last: z.getBoundingClientRect().x });
      });
      return out;
    });
    for (const r of runs) {
      ok(`${tag} "${r.text.trim().slice(0, 14)}" reads left to right`, r.last >= r.first,
        'reversed');
    }

    eq(`${tag} zero console errors`, errors.length, 0);
    if (errors.length) fails.push(`${tag} console: ` + errors[0]);
    await ctx.close();
  }
}

/* ------------------------------------------------------------------ *
 * 14. THE DOORS (night 5)
 * ------------------------------------------------------------------ */
async function suiteDoors(browser) {
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      const tag = `[${vp.name}/${theme}] doors`;
      const { ctx, page, errors } = await newPage(browser, vp, theme);
      await page.click('#tab-doors');

      const txt = await page.locator('#doors').innerText();

      /* why the screen exists: the pooled cold number, and the close leak */
      ok(`${tag} names the pooled cold number`, txt.includes('101'), 'pooled');
      ok(`${tag} the one call gave a door, not a customer`,
        txt.includes('היא הביאה דלת'), 'framing');
      ok(`${tag} the close leak is named`,
        txt.includes('13') && txt.includes('15') && txt.includes('הנזילה היא בסגירה'), 'leak');
      ok(`${tag} a door with no date is zero`, txt.includes('בלי תאריך זה אפס'), 'rule');

      /* the count opens at zero, because nothing has been asked */
      ok(`${tag} zero of five asked`, /דלתות שנשאלו[\s\S]{0,30}0 מתוך 5/.test(txt), 'asked row');
      ok(`${tag} zero dated`, /דלתות עם תאריך[\s\S]{0,20}0/.test(txt), 'dated row');

      /* the proposed marks are printed as a proposal, never as a gate */
      ok(`${tag} the proposed marks are named as guesses`,
        txt.includes('pass marks are guesses'), 'source');
      ok(`${tag} no pass or fail is printed for them`,
        txt.includes('לא מדפיס פה עובר או נכשל'), 'no gate');
      ok(`${tag} it points at the only thresholds set in advance`,
        txt.includes('2026-12-02'), 'the real metric');
      ok(`${tag} it owns night 3 inventing a gate`,
        txt.includes('המציא סף בעצמו'), 'own the defect');

      /* the breakeven is a requirement, not a forecast */
      ok(`${tag} cold rate printed as measured`, /1%|1\.0%/.test(txt), 'cold rate');
      ok(`${tag} both chamber sizes, no pick`,
        txt.includes('40') && txt.includes('140') && txt.includes('לא בוחר'), 'picked one');
      ok(`${tag} says what must happen, not a prediction`,
        txt.includes('לא תחזית'), 'forecast language');
      ok(`${tag} refuses an unmeasured referral rate`,
        txt.includes('לא שם פה אחוז שלא נמדד'), 'refusal');

      /* five doors, each with one question */
      const cards = await page.locator('#doors div[data-door]').count();
      eq(`${tag} five doors`, cards, 5);
      const asks = await page.locator('#doors pre').count();
      eq(`${tag} one question per door`, asks, 5);
      ok(`${tag} the chamber ask is the vault's sentence`,
        txt.includes('מה התהליך לבחון ספקים'), 'chamber ask');
      ok(`${tag} the chamber counts for the experiment`,
        txt.includes('נספר לניסוי'), 'vertical flag');
      ok(`${tag} the other doors do not count for it`,
        txt.includes('לא נספר לניסוי'), 'vertical flag');

      /* the four unnamed doors stay unnamed on a public page */
      ok(`${tag} names are deliberately off the page`,
        txt.includes('לא על הדף הזה'), 'exposure');
      for (const name of ['PwC', 'CloudZone', 'נטלי', 'נטלי', 'דואר ישראל', '8400']) {
        ok(`${tag} "${name}" is not on the page`, !txt.includes(name), 'name leaked');
      }
      /* and no price, ever, on a public URL */
      ok(`${tag} no workshop price`, !/6,000|6000|3,500|8,500|3,000/.test(txt), 'price leaked');

      eq(`${tag} zero console errors`, errors.length, 0);
      if (errors.length) fails.push(`${tag} console: ` + errors[0]);
      await ctx.close();
    }
  }
}

/* the door tracker: a status, a date, and the counting rule */
async function suiteDoorTracker(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  const tag = '[doors tracker]';
  await page.click('#tab-doors');

  const group = page.locator('#doors div[data-door="chamber"]');

  /* asked, but no date: counted as asked, not as a result */
  await group.locator('button[data-st="asked"]').click();
  let txt = await page.locator('#doors').innerText();
  ok(`${tag} an ask is counted`, /דלתות שנשאלו[\s\S]{0,30}1 מתוך 5/.test(txt), txt.slice(0, 60));
  ok(`${tag} it is not counted as dated`, /דלתות עם תאריך[\s\S]{0,20}0/.test(txt), 'dated');

  /* replied with no date is explicitly zero */
  await page.locator('#doors div[data-door="chamber"] button[data-st="replied"]').click();
  txt = await page.locator('#doors').innerText();
  ok(`${tag} replied with no date is zero`, txt.includes('ענה ולא נתן תאריך = אפס'), 'rule');

  /* dated, but the date field is still empty: still not counted */
  await page.locator('#doors div[data-door="chamber"] button[data-st="dated"]').click();
  txt = await page.locator('#doors').innerText();
  ok(`${tag} dated with an empty date warns`, txt.includes('בלי תאריך זה לא נספר'), 'warn');
  ok(`${tag} and is not counted yet`, /דלתות עם תאריך[\s\S]{0,20}0/.test(txt), 'counted early');

  /* now the date */
  await page.fill('#dd-chamber', '2026-12-10');
  txt = await page.locator('#doors').innerText();
  ok(`${tag} a dated door counts`, /דלתות עם תאריך[\s\S]{0,20}1/.test(txt), 'dated');
  ok(`${tag} and counts in the experiment's vertical`,
    /אותו ורטיקל כמו הניסוי[\s\S]{0,20}1/.test(txt), 'vertical count');

  /* who set it survives a reload, like everything else */
  await page.fill('#dw-chamber', 'עידן');
  await page.reload();
  await page.click('#tab-doors');
  eq(`${tag} the date survives a reload`, await page.inputValue('#dd-chamber'), '2026-12-10');
  eq(`${tag} who set it survives a reload`, await page.inputValue('#dw-chamber'), 'עידן');

  /* a door that closes stays on the screen: "no" is data */
  await page.locator('#doors div[data-door="dinner"] button[data-st="closed"]').click();
  txt = await page.locator('#doors').innerText();
  ok(`${tag} a closed door stays visible`, txt.includes('„לא” היא נתון'), 'kept');
  ok(`${tag} a closed door is counted apart`, /נסגרו בלא[\s\S]{0,20}1/.test(txt), 'closed row');
  ok(`${tag} a closed door is not counted as asked`,
    /דלתות שנשאלו[\s\S]{0,30}1 מתוך 5/.test(txt), 'asked row moved');

  /* the pipe screen hands over to this one */
  await page.click('#tab-pipe');
  await page.click('#go-doors');
  eq(`${tag} the pipe screen links here`,
    await page.getAttribute('#tab-doors', 'aria-selected'), 'true');

  /* every left-to-right run on the new screen reads left to right */
  const runs = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#doors .en, #doors .num').forEach(el => {
      const t = el.firstChild;
      if (!t || t.nodeType !== 3 || t.data.trim().length < 2) return;
      const a = document.createRange(), z = document.createRange();
      a.setStart(t, 0); a.setEnd(t, 1);
      z.setStart(t, t.data.length - 1); z.setEnd(t, t.data.length);
      out.push({ text: t.data, first: a.getBoundingClientRect().x, last: z.getBoundingClientRect().x });
    });
    return out;
  });
  ok(`${tag} there are runs to check`, runs.length > 0, 'none found');
  for (const r of runs) {
    ok(`${tag} "${r.text.trim().slice(0, 14)}" reads left to right`, r.last >= r.first, 'reversed');
  }

  eq(`${tag} zero console errors`, errors.length, 0);
  if (errors.length) fails.push(`${tag} console: ` + errors[0]);
  await ctx.close();
}

/* the page is a public URL: the night-5 honesty card, and nothing on it that
 * should not be on a public URL */
async function suiteNight5(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  const tag = '[night5]';

  await page.click('#tab-honest');
  const txt = await page.locator('#p-honest').innerText();
  ok(`${tag} it owns the batch selection`, txt.includes('נבחרה אחרי שהיא ניצחה'), 'selection');
  ok(`${tag} it names the pooled read`, txt.includes('101'), 'pooled');
  ok(`${tag} it states the factor`, txt.includes('7.8'), 'factor');
  ok(`${tag} the conclusion flipped, and it says so`, txt.includes('המסקנה התהפכה'), 'flip');
  ok(`${tag} it moved no threshold`, txt.includes('לא הזיז שום סף'), 'threshold');
  ok(`${tag} it reports tonight's two defects`, txt.includes('שתי תקלות'), 'defects');

  eq(`${tag} footer says night 5/5`,
    (await page.locator('footer').innerText()).includes('night 5/5'), true);

  /* nothing that needs consent, and no price, anywhere on the whole page */
  const whole = await page.evaluate(() => document.body.innerText);
  for (const name of ['PwC', 'CloudZone', 'נטלי', 'דואר ישראל', '8400', 'אלעד']) {
    ok(`${tag} "${name}" is nowhere on the public page`, !whole.includes(name), 'leaked');
  }
  ok(`${tag} no shekel price anywhere`, !/6,000|3,500|8,500|3,000 ₪/.test(whole), 'price leaked');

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
  await suiteGate(browser);
  await suiteDoors(browser);
  await suiteDoorTracker(browser);
  await suiteNight5(browser);
} finally {
  await browser.close();
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) {
  console.log('\nfailures:');
  for (const f of fails) console.log('  - ' + f);
  process.exit(1);
}
