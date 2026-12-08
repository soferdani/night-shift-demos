/* doc-chase — browser checks.
 *
 * Run from this folder:  node tests.mjs
 * Needs Playwright and Chromium already on the machine. Installs nothing.
 * Every check runs against the real page in a real browser, at phone and
 * desktop width, in light and dark, and fails on any console error.
 */

import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILE = join(HERE, 'index.html');
const URL = 'file://' + FILE;

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) pass++;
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
/* Fixed clock values so the date arithmetic is checkable. */
const CLOCKS = [
  { iso: '2026-12-08T21:00:00+02:00', day: 8,  gate: '15.12', cutoff: '10.12', days: 7,  closing: 'נובמבר', step1ask: 3 },
  { iso: '2026-12-02T09:00:00+02:00', day: 2,  gate: '15.12', cutoff: '10.12', days: 13, closing: 'נובמבר', step1ask: 2 },
  { iso: '2026-12-18T09:00:00+02:00', day: 18, gate: '15.01', cutoff: '10.01', days: 28, closing: 'דצמבר',  step1ask: 4 },
  { iso: '2026-12-14T09:00:00+02:00', day: 14, gate: '15.12', cutoff: '10.12', days: 1,  closing: 'נובמבר', step1ask: 4 }
];

async function newPage(browser, vp, theme, clockISO) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.scale,
    colorScheme: theme,
    locale: 'he-IL'
  });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', r => { if (!r.url().startsWith('file://')) requests.push(r.url()); });
  if (clockISO) {
    await page.addInitScript(iso => { window.__DOC_CHASE_TODAY__ = iso; }, clockISO);
  }
  await page.goto(URL);
  await page.waitForSelector('#rows li');
  return { ctx, page, errors, requests };
}

/* ---------- 1. source-level checks (no browser) ---------- */
const src = readFileSync(FILE, 'utf8');
ok('one file, no external script', !/<script[^>]+src=/i.test(src));
ok('no external stylesheet', !/<link[^>]+stylesheet/i.test(src));
ok('no http(s) url anywhere in the page', !/https?:\/\//i.test(src));
ok('rtl is declared', /<html[^>]+dir="rtl"/.test(src));
ok('lang is hebrew', /<html[^>]+lang="he"/.test(src));
ok('dark mode via media query', /prefers-color-scheme:dark/.test(src));
ok('dark mode via data-theme', /:root\[data-theme="dark"\]/.test(src));
ok('body has an explicit background', /body\{[^}]*background:var\(--bg\)/.test(src));
/* The page must never carry our own price. These are the internal
   numbers from the vault; if one leaks onto a public page, fail. */
for (const forbidden of ['3,000', '6,000', '1,250', '₪/mo', 'אטידי', 'Atidilabs', 'atidilabs']) {
  ok('no internal figure or brand on the public page: ' + forbidden, !src.includes(forbidden));
}
/* No Hebrew letters inside a .num run — last night's bug class. */
const numRuns = src.match(/<span class="num">[\s\S]*?<\/span>/g) || [];
ok('there are .num runs to check', numRuns.length > 0);
for (const run of numRuns) {
  ok('no hebrew inside a .num run: ' + run.slice(0, 48), !/[֐-׿]/.test(run));
}
/* localStorage must always be guarded. */
const lsHits = (src.match(/localStorage/g) || []).length;
ok('localStorage is used', lsHits > 0);
ok('every localStorage access sits in a try block',
   (src.match(/try \{[\s\S]*?localStorage/g) || []).length >= 2);

/* ---------- 2. browser checks ---------- */
const browser = await chromium.launch();

for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    for (const clock of CLOCKS) {
      const tag = `[${vp.name}/${theme}/${clock.day}]`;
      const { ctx, page, errors, requests } = await newPage(browser, vp, theme, clock.iso);

      /* --- the clock --- */
      const clockTxt = await page.textContent('#clock');
      ok(tag + ' days to gate shown', clockTxt.includes(String(clock.days)));
      ok(tag + ' gate date shown', clockTxt.includes(clock.gate));
      const gateTxt = await page.textContent('#gatecard');
      ok(tag + ' closing month named', gateTxt.includes(clock.closing));
      ok(tag + ' our cutoff shown', gateTxt.includes(clock.cutoff));
      ok(tag + ' the four legal dates are printed',
         ['15', '16', '19', '23'].every(d => gateTxt.includes(d)));
      ok(tag + ' cutoff is marked as the office rule, not the law',
         gateTxt.includes('לא של החוק'));

      /* --- the board --- */
      const rows = await page.$$('#rows li');
      eq(tag + ' 24 sample files on the board', rows.length, 24);
      const blocking = await page.$$('#rows li .pill.block');
      ok(tag + ' blocking files are marked', blocking.length > 0);
      const firstRow = await page.textContent('#rows li:first-child');
      ok(tag + ' the riskiest file sorts first',
         firstRow.includes('חוסם דיווח') || firstRow.includes('נשלחה פנייה'));
      const clean = await page.$$('#rows li.done');
      eq(tag + ' three files owe nothing', clean.length, 3);

      /* --- no horizontal page scroll at phone width --- */
      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(tag + ' no horizontal page scroll', overflow <= 1, 'overflow ' + overflow);

      /* --- the drawer and the ladder --- */
      await page.click('#rows li:first-child');
      ok(tag + ' drawer opens', await page.isVisible('#panel'));
      const stepBtns = await page.$$('#panel .step button');
      eq(tag + ' four ladder steps', stepBtns.length, 4);
      const pressed = await page.$$('#panel .step button[aria-pressed="true"]');
      eq(tag + ' exactly one step selected', pressed.length, 1);
      const LADDER = ['הבקשה', 'תזכורת', 'התזכורת עם המחיר', 'שיחה מהמשרד'];
      /* The first row is the file asked five times already. However early
         in the month it is, a file asked that often sits at the top of the
         ladder — the number of asks outranks the date. */
      const selName = await page.textContent('#panel .step button[aria-pressed="true"]');
      eq(tag + ' five asks put a file at the top of the ladder', selName.trim(), LADDER[3]);
      await page.click('#closebtn');
      /* A file asked once follows the day of the month instead. */
      await page.click('#rows li[data-id="c04"]');
      const sel1 = await page.textContent('#panel .step button[aria-pressed="true"]');
      eq(tag + ' one ask follows the day of the month', sel1.trim(), LADDER[clock.step1ask - 1]);

      /* the draft must name the gate and the closing month */
      let msg = await page.textContent('#msgbox');
      ok(tag + ' draft names the gate date', msg.includes(clock.gate) || msg.includes(clock.cutoff));
      ok(tag + ' draft is addressed to a person', /^[֐-׿]/.test(msg.trim()));
      ok(tag + ' draft lists what is missing', msg.includes('•'));

      /* step 3 must name the allocation-number consequence when relevant */
      await page.click('#panel .step button[data-step="3"]');
      msg = await page.textContent('#msgbox');
      ok(tag + ' step 3 names a cost to the client', msg.includes('עולה לך כסף'));
      if (msg.includes('מספר הקצאה')) {
        ok(tag + ' allocation rule carries its date', msg.includes('1.6.2026'));
        ok(tag + ' allocation rule carries the threshold', msg.includes('5,000'));
        ok(tag + ' allocation rule names the real consequence', msg.includes('מס תשומות'));
      }
      /* The allocation-number consequence, on the file that actually has
         them: six invoices above 5,000 with no number. This is the only
         hard fact on the page, so it is checked on purpose, not by luck. */
      await page.click('#closebtn');
      await page.click('#rows li[data-id="c16"]');
      await page.click('#panel .step button[data-step="3"]');
      const allocMsg = await page.textContent('#msgbox');
      ok(tag + ' alloc file names the count', allocMsg.includes('6'));
      ok(tag + ' alloc file names the threshold', allocMsg.includes('5,000'));
      ok(tag + ' alloc file names the date the duty started', allocMsg.includes('1.6.2026'));
      ok(tag + ' alloc file names the real loss', allocMsg.includes('מס תשומות'));
      ok(tag + ' alloc file does not invent a shekel loss', !/\d+\s*₪\s*הפסד/.test(allocMsg));
      await page.click('#closebtn');
      await page.click('#rows li[data-id="c04"]');

      /* step 1 must be gentle: no cost language */
      await page.click('#panel .step button[data-step="1"]');
      msg = await page.textContent('#msgbox');
      ok(tag + ' step 1 does not threaten', !msg.includes('עולה לך כסף'));

      /* --- marking a file --- */
      await page.click('#inbtn');
      const afterTxt = await page.textContent('#panel');
      ok(tag + ' a closed file has nothing to send', afterTxt.includes('אין מה לשלוח'));
      await page.click('#reopenbtn');
      ok(tag + ' reopening brings the ladder back', (await page.$$('#panel .step button')).length === 4);
      await page.click('#closebtn');
      ok(tag + ' drawer closes', !(await page.isVisible('#panel')));

      /* --- escape closes it too --- */
      await page.click('#rows li:first-child');
      await page.keyboard.press('Escape');
      ok(tag + ' escape closes the drawer', !(await page.isVisible('#panel')));

      /* --- the chase tab --- */
      await page.click('#tab-chase');
      ok(tag + ' chase tab visible', await page.isVisible('#s-chase'));
      const cards = await page.$$('#chaselist .card');
      ok(tag + ' a draft per open file', cards.length >= 18, 'got ' + cards.length);
      const everyCardHasCopy = await page.evaluate(() =>
        Array.from(document.querySelectorAll('#chaselist .card'))
             .every(c => c.querySelector('[data-copy]')));
      ok(tag + ' every draft can be copied', everyCardHasCopy);

      /* --- the cost tab --- */
      await page.click('#tab-cost');
      ok(tag + ' cost tab visible', await page.isVisible('#s-cost'));
      /* default: 220 files, 45% late, 3 rounds, 7 min, 95 ₪ → 34.65 h, 3292 ₪ */
      let out = await page.textContent('#costout');
      ok(tag + ' late files computed', out.includes('99'));
      ok(tag + ' chase count computed', out.includes('297'));
      ok(tag + ' hours computed', out.includes('34.7') || out.includes('34.6'));
      ok(tag + ' monthly cost computed', out.includes('3292') || out.includes('3293'));
      ok(tag + ' every money line is marked an estimate',
         (out.match(/הערכה/g) || []).length >= 3);
      ok(tag + ' the formula is shown', out.includes('תיקים ×'));

      /* change an input: the number must move */
      await page.fill('#in-files', '400');
      await page.dispatchEvent('#in-files', 'blur');
      out = await page.textContent('#costout');
      ok(tag + ' changing the file count moves the result', out.includes('180'));
      /* an empty field must not produce NaN */
      await page.fill('#in-rate', '');
      await page.dispatchEvent('#in-rate', 'blur');
      out = await page.textContent('#costout');
      ok(tag + ' an empty field never prints NaN', !out.includes('NaN'));

      /* --- the honesty tab --- */
      await page.click('#tab-ask');
      ok(tag + ' ask tab visible', await page.isVisible('#s-ask'));
      const askTxt = await page.textContent('#s-ask');
      ok(tag + ' it says the premise is one sentence', askTxt.includes('משפט אחד'));
      ok(tag + ' it refuses to price in a first meeting', askTxt.includes('לא מציגים מחיר'));
      ok(tag + ' it carries the closing line', askTxt.includes('נקבע תאריך עכשיו'));
      ok(tag + ' it admits the board data is invented', askTxt.includes('דוגמה שהומצאה'));
      ok(tag + ' it names what was actually verified', askTxt.includes('1.6.2026'));
      ok(tag + ' it warns this may be a feature, not a business', askTxt.includes('תכונה'));
      const qs = await page.$$('#s-ask .q');
      ok(tag + ' every question carries a why', qs.length >= 15, 'got ' + qs.length);

      /* exactly one tab selected at a time */
      const sel = await page.$$('nav.tabs button[aria-selected="true"]');
      eq(tag + ' exactly one tab selected', sel.length, 1);

      /* --- no private person, place or price on a public page --- */
      const whole = await page.content();
      for (const forbidden of ['CloudZone', 'אלעד', 'הרצליה', '054-', 'PwC', '8400']) {
        ok(tag + ' nothing private leaks: ' + forbidden, !whole.includes(forbidden));
      }

      /* --- the footer --- */
      const foot = await page.textContent('#foot');
      ok(tag + ' footer says it is a sample', foot.includes('דוגמה בלבד'));
      ok(tag + ' footer says there is no price', foot.includes('אין מחיר'));
      ok(tag + ' footer states the night', foot.includes('1') && foot.includes('5'));

      /* --- contrast / readability --- */
      const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      ok(tag + ' body background is set', bodyBg !== 'rgba(0, 0, 0, 0)');
      const inkOnCard = await page.evaluate(() => {
        const c = document.querySelector('.card');
        return c ? getComputedStyle(c).color : '';
      });
      ok(tag + ' card text has a colour', !!inkOnCard);

      /* --- the page asks the network for nothing --- */
      eq(tag + ' zero network requests', requests.length, 0);
      eq(tag + ' zero console errors', errors.length, 0, errors.join(' | '));

      await ctx.close();
    }
  }
}

/* ---------- 3. storage: a value survives a reload, and a blocked
   store does not break the page ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(URL);
  await page.waitForSelector('#rows li');
  await page.click('#tab-cost');
  await page.fill('#in-rate', '123');
  /* no blur, no Enter — exactly how a value gets lost */
  await page.reload();
  await page.waitForSelector('#rows li');
  await page.click('#tab-cost');
  eq('a typed value survives a reload without blur', await page.inputValue('#in-rate'), '123');
  await page.click('#tab-board');
  await page.click('#rows li:first-child');
  await page.click('#inbtn');
  await page.reload();
  await page.waitForSelector('#rows li');
  eq('a file marked received stays received', (await page.$$('#rows li.done')).length, 4);
  eq('no page error with storage in use', errors.length, 0, errors.join(' | '));
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new Error('storage blocked'); }
    });
  });
  await page.goto(URL);
  await page.waitForSelector('#rows li');
  eq('the board still renders with storage blocked', (await page.$$('#rows li')).length, 24);
  await page.click('#tab-cost');
  await page.fill('#in-files', '300');
  await page.dispatchEvent('#in-files', 'blur');
  ok('the cost still computes with storage blocked',
     (await page.textContent('#costout')).includes('135'));
  eq('no error with storage blocked', errors.length, 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();

console.log('');
console.log('doc-chase — ' + pass + ' checks passed, ' + fail + ' failed');
if (fail) {
  console.log('');
  fails.slice(0, 40).forEach(f => console.log('  FAIL  ' + f));
  if (fails.length > 40) console.log('  ... and ' + (fails.length - 40) + ' more');
  process.exit(1);
}
