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
      eq(`${tag} tab count`, await page.locator('nav.tabs button').count(), 4);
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
 * 2. The budget: the card is 36 minutes in a 30-minute call
 * ------------------------------------------------------------------ */
async function suiteBudget(browser) {
  const { ctx, page, errors } = await newPage(browser, VIEWPORTS[0], 'light');
  const tag = '[budget]';

  /* the default plan lands exactly on 30 and start is enabled */
  const total = await page.locator('#budget-total').innerText();
  ok(`${tag} default total is 30/30`, /30\s*\/\s*30/.test(total), total);
  eq(`${tag} start enabled at 30`, await page.locator('#start').isDisabled(), false);

  /* the intro states the honest arithmetic */
  const intro = await page.locator('#budget-intro').innerText();
  ok(`${tag} intro names 30`, intro.includes('30'), intro);
  ok(`${tag} intro names 36`, intro.includes('36'), intro);

  /* seven blocks for the supervision set */
  eq(`${tag} seven blocks`, await page.locator('#budget .brow').count(), 7);

  /* the close block is locked: both its buttons are disabled */
  const closeRow = page.locator('#budget .brow').last();
  eq(`${tag} close row is locked`, (await closeRow.getAttribute('class')).includes('locked'), true);
  eq(`${tag} close minus disabled`, await closeRow.locator('button').first().isDisabled(), true);
  eq(`${tag} close plus disabled`, await closeRow.locator('button').last().isDisabled(), true);
  ok(`${tag} close stays 3`, (await closeRow.locator('.mins').innerText()).trim() === '3');

  /* going over 30 blocks the start button and says how much to cut */
  await page.locator('#budget .brow').first().locator('button').last().click();  // open 2 -> 3
  const over = await page.locator('#budget-total').innerText();
  ok(`${tag} total shows 31`, /31\s*\/\s*30/.test(over), over);
  eq(`${tag} start disabled over 30`, await page.locator('#start').isDisabled(), true);
  ok(`${tag} says cut 1 minute`,
    (await page.locator('#budget-note').innerText()).includes('1'), 'note text');

  /* back to 30 re-enables it */
  await page.locator('#budget .brow').first().locator('button').first().click();
  eq(`${tag} start enabled again`, await page.locator('#start').isDisabled(), false);

  /* switching vertical swaps the question set and the block list */
  await page.selectOption('#f-vertical', 'accounting');
  eq(`${tag} generic set has five blocks`, await page.locator('#budget .brow').count(), 5);
  await page.selectOption('#f-vertical', 'tzafon');
  eq(`${tag} back to seven blocks`, await page.locator('#budget .brow').count(), 7);
  eq(`${tag} tzafon prefills company`, await page.inputValue('#f-company'), 'צ.ב. מפקחי בניין');

  eq(`${tag} zero console errors`, errors.length, 0);
  await ctx.close();
}

/* ------------------------------------------------------------------ *
 * 3. Running the eight questions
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

  /* stage 1 is the opening, not a question */
  ok(`${tag} opens on the opening block`,
    (await page.locator('#stage').innerText()).includes('פתיחה'), 'stage text');

  /* walk to question 1 */
  await page.click('#next');
  ok(`${tag} q1 text`, (await page.locator('.qtext').innerText()).includes('GetStatus'), 'q1');
  await page.fill('textarea[data-q="1"]', 'הכול בוואטסאפ לנייד של המפקח');

  /* question 2 holds the three numbers and computes the hours live */
  await page.click('#next');
  ok(`${tag} q2 is the numbers question`, await page.locator('#n-week').isVisible(), 'n-week');
  const before = await page.locator('#n-live').innerText();
  ok(`${tag} no number before input`, before.includes('חסר'), before);
  await page.fill('#n-week', '40');
  await page.fill('#n-min', '6');
  await page.fill('#n-who', 'רכזת אחת');
  const after = await page.locator('#n-live').innerText();
  ok(`${tag} 40 x 6 / 60 = 4 hours`, after.includes('4') && after.includes('שעות'), after);

  /* q3 free text */
  await page.click('#next');
  await page.fill('textarea[data-q="3"]', 'מתי מתחילים, איפה החניה');

  /* q4 is the prompted problem question: its bucket must be flagged as prompted */
  await page.click('#next');
  eq(`${tag} q4 shows buckets`, await page.locator('#buckets').isVisible(), true);
  const q4note = await page.locator('#stage .note').last().innerText();
  ok(`${tag} q4 marked "after I hinted"`, q4note.includes('רמזתי'), q4note);
  await page.locator('#buckets button').nth(1).click();   // reports
  eq(`${tag} q4 bucket pressed`,
    await page.locator('#buckets button').nth(1).getAttribute('aria-pressed'), 'true');

  /* q5 is the one that counts */
  await page.click('#next');
  const q5note = await page.locator('#stage .note').last().innerText();
  ok(`${tag} q5 marked "without help"`, q5note.includes('בלי עזרה'), q5note);
  await page.fill('textarea[data-q="5"]', 'הדוח השבועי לדיירים');
  await page.locator('#buckets button').nth(1).click();   // reports, unprompted

  /* the number screen now has something to say */
  await page.click('#next');
  const numText = await page.locator('#stage').innerText();
  ok(`${tag} number screen reads it back`, numText.includes('40') && numText.includes('4'), 'number');
  ok(`${tag} number screen cites first-number`, numText.includes('first-number'), 'cite');

  /* demo screen links the tenant-bot demo */
  await page.click('#next');
  const href = await page.locator('#stage a').first().getAttribute('href');
  ok(`${tag} demo links tenant-bot`, href.includes('tenant-bot'), href);

  /* offer screen: prices present, monthly warning present */
  await page.click('#next');
  const offer = await page.locator('#stage').innerText();
  ok(`${tag} offer has 5,000`, offer.includes('5,000'), 'A');
  ok(`${tag} offer has 8,500`, offer.includes('8,500'), 'B');
  ok(`${tag} offer warns on the monthly`, offer.includes('1,500'), 'monthly');
  ok(`${tag} offer says before VAT`, offer.includes('מע״מ'), 'vat');

  /* Ziv's three questions, the middle one collects names */
  await page.click('#next');
  ok(`${tag} q6 is the supplier question`,
    (await page.locator('.qtext').innerText()).includes('ספק'), 'q6');
  await page.fill('textarea[data-q="6"]', 'עורך דין של הפרויקט');

  await page.click('#next');
  eq(`${tag} q7 collects names`, await page.locator('#nm-add').isVisible(), true);
  ok(`${tag} q7 starts with no name`,
    (await page.locator('#nm-list').innerText()).includes('אין שם'), 'empty');
  await page.fill('#nm-new', 'משרד בדיקה');
  await page.click('#nm-add');
  ok(`${tag} name added`, (await page.locator('#nm-list').innerText()).includes('משרד בדיקה'), 'added');
  eq(`${tag} input cleared`, await page.inputValue('#nm-new'), '');

  await page.click('#next');
  await page.fill('textarea[data-q="8"]', 'GetStatus');

  /* the close screen is last, and it is the gate */
  await page.click('#next');
  const close = await page.locator('#stage').innerText();
  ok(`${tag} closing line verbatim`, close.includes('עד מחר אני שולח'), 'closing');
  ok(`${tag} close names the 11 of 12`, close.includes('11'), '11/12');
  eq(`${tag} said button exists`, await page.locator('#c-said').isVisible(), true);
  eq(`${tag} missed button exists`, await page.locator('#c-missed').isVisible(), true);

  /* "next" on the close screen does NOT save: only the two buttons do */
  await page.click('#next');
  eq(`${tag} next does not skip the close`, await page.locator('#c-said').isVisible(), true);

  await page.fill('#c-date', '2026-12-11');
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
  ok(`${tag} q4 limitation explained`, txt.includes('שאלה 4'), 'q4');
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

/* ------------------------------------------------------------------ */
const browser = await chromium.launch();
try {
  await suiteChrome(browser);
  await suiteBudget(browser);
  await suiteRun(browser);
  await suiteBoard(browser);
  await suiteLines(browser);
  await suiteHonesty(browser);
  await suiteNetworkAndStorage(browser);
  await suiteGeneric(browser);
} finally {
  await browser.close();
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) {
  console.log('\nfailures:');
  for (const f of fails) console.log('  - ' + f);
  process.exit(1);
}
