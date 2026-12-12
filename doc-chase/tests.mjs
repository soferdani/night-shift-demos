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
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';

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

/* A list the way an office hands one over: a Hebrew header row, tab
   separated the way a paste out of Excel arrives, one file that owes
   nothing, and one row with no name at all. */
const OWN_PASTE = [
  'שם לקוח\tאיש קשר\tטלפון\tמייל\tסוג\tחסרים',
  'אולמי הדקל\tרוני\t050-1111111\t\tחברה\tחשבוניות קנייה, דפי בנק',
  'מרפאה כלשהי\tדורון\t\tdoron@example.com\tעוסק מורשה\t',
  'חנות הכלים\t\t052-2222222\t\tעוסק זעיר\tדוח קופה',
  'מוסך כלשהו\tשירי\t053-3333333\t\tחברה\tטופס 101',
  '\t\t058-4444444\t\t\tחשבוניות קנייה'
].join('\n');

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
/* Night 2: the office's own list. The page must still never reach the
   network, and it must decode the Hebrew code page rather than show
   nonsense. */
ok('the hebrew code page is handled', src.includes("windows-1255"));
ok('utf-8 is tried strictly first', /TextDecoder\('utf-8', \{ fatal: true \}\)/.test(src));
ok('a BOM is stripped', src.includes('\\uFEFF'));
ok('the uniform format is recognised, not guessed at', src.includes('looksUniform'));
ok('the row cap exists', /ROW_CAP = \d+/.test(src));
ok('no file is read over the network', !/fetch\(|XMLHttpRequest|new Image\(/.test(src));

/* Night 3: the office has people in it. The handler is read off the
   office's own list and never invented, and the page must say in plain
   words that a view filter is not an access permission. */
ok('the handler layer exists', /function hasHandlers\(\)/.test(src));
ok('a file with no handler has a name of its own', /var NO_HAND = /.test(src));
ok('the team screen exists', src.includes("id=\"s-team\""));
ok('the board can be narrowed to one person', /function view\(\)/.test(src));
ok('handing a file over is possible', src.includes('handpick'));
ok('a view filter is not called a permission',
   src.includes('זה מסך, לא הרשאה'));
ok('the page says real separation needs a server and a login',
   src.includes('שרת') && src.includes('סיסמה'));
ok('nothing about away days is connected to a calendar',
   src.includes('אין כאן יומן'));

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

      /* --- night 3: the office has people in it --- */
      ok(tag + ' the view picker is offered', await page.isVisible('#viewpick'));
      eq(tag + ' one option for the office plus one per person',
         (await page.$$('#viewbar option')).length, 5);
      const rowMeta = await page.textContent('#rows li:first-child .meta');
      ok(tag + " the office view shows whose file it is", /אורית|חן|פנינה|יובל/.test(rowMeta));
      await page.click('#tab-team');
      ok(tag + ' the team tab opens', await page.isVisible('#s-team'));
      eq(tag + ' one table row per person', (await page.$$('#teamout tbody tr')).length, 4);
      const teamTxt = await page.textContent('#teamout');
      ok(tag + ' the heaviest carrier sorts first',
         (await page.textContent('#teamout tbody tr:first-child')).includes('אורית'));
      ok(tag + ' the office total is printed', teamTxt.includes('24') && teamTxt.includes('21'));
      ok(tag + ' both percentages are shown, not one',
         (teamTxt.match(/%/g) || []).length >= 2);
      ok(tag + ' an even spread is named as even', teamTxt.includes('קרובים'));
      const teamLim = await page.textContent('#teamlimits');
      ok(tag + ' the filter is not sold as security', teamLim.includes('לא הרשאה'));
      ok(tag + ' handing a file over notifies nobody', teamLim.includes('לא מודיעה'));
      await page.click('#tab-board');

      /* --- night 2: the office's own list, in every width/theme/date --- */
      await page.click('#tab-mine');
      ok(tag + ' the own-list tab opens', await page.isVisible('#s-mine'));
      const priv = await page.textContent('#privnote');
      ok(tag + ' it says where the list is kept', priv.includes('במכשיר הזה'));
      ok(tag + ' it says nothing is sent', priv.includes('לא שולח'));
      ok(tag + ' it says one button erases it', priv.includes('מוחק'));
      const lim = await page.textContent('#minelimits');
      ok(tag + ' it admits a client list does not say what is missing',
         lim.includes('לא אומרת מה חסר'));
      ok(tag + ' it admits there is no connection to the software',
         lim.includes('לא קורא את התוכנה'));

      await page.fill('#paste', OWN_PASTE);
      await page.click('#readbtn');
      await page.waitForSelector('#usebtn');
      const mapTxt = await page.textContent('#mapwrap');
      ok(tag + ' the header row is found', mapTxt.includes('שורת הכותרות זוהתה'));
      const roles = await page.$$eval('#mapwrap select', s => s.map(x => x.value));
      eq(tag + ' the columns are mapped', roles.join(','), 'name,contact,phone,email,kind,miss');
      await page.click('#usebtn');
      await page.waitForSelector('#rows li');
      eq(tag + ' the board is now the office list', (await page.$$('#rows li')).length, 4);
      const lead2 = await page.textContent('#lead');
      ok(tag + ' the top line says whose list this is', lead2.includes('הרשימה שלכם'));
      ok(tag + ' the source bar turns green', await page.isVisible('.srcbar.own'));
      /* the file the list says is blocking must sort first and draft for real */
      const top = await page.textContent('#rows li:first-child');
      ok(tag + ' the blocking file from the list sorts first', top.includes('חוסם דיווח'));
      await page.click('#rows li:first-child');
      const ownMsg = await page.textContent('#msgbox');
      ok(tag + ' the draft greets the contact from the list',
         /^(היי )?רוני/.test(ownMsg.trim()), ownMsg.slice(0, 40));
      ok(tag + ' the draft lists what the list said was missing',
         ownMsg.includes('חשבוניות קנייה') && ownMsg.includes('דפי בנק'));
      await page.click('#closebtn');
      /* the cost screen stops guessing 220 */
      await page.click('#tab-cost');
      eq(tag + ' the real file count reaches the cost screen',
         await page.inputValue('#in-files'), '4');
      /* and it all goes away again */
      await page.click('#tab-mine');
      await page.click('#erasebtn');
      await page.click('#tab-board');
      await page.waitForSelector('#rows li');
      eq(tag + ' erasing brings the sample back', (await page.$$('#rows li')).length, 24);
      ok(tag + ' erasing clears the own-list bar', !(await page.isVisible('.srcbar.own')));
      await page.click('#tab-board');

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

/* ---------- 4. the importer, one case at a time ----------
   These run once, not across the whole matrix: they are about the parser,
   not about how the page looks. */
{
  const tmp = await mkdtemp(join(tmpdir(), 'doc-chase-'));
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith('file://')) requests.push(r.url()); });
  await page.goto(URL);
  await page.waitForSelector('#rows li');

  /* a fresh page each case: wipe whatever the last one imported */
  const reset = async () => {
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await page.reload();
    await page.waitForSelector('#rows li');
    await page.click('#tab-mine');
  };
  const readPaste = async (text) => {
    await reset();
    await page.fill('#paste', text);
    await page.click('#readbtn');
  };
  const rolesNow = () => page.$$eval('#mapwrap select', s => s.map(x => x.value));
  const useNow = async () => {
    await page.click('#usebtn');
    await page.waitForSelector('#rows li');
  };
  const names = () => page.$$eval('#rows li .who', n => n.map(x => x.textContent));

  /* --- delimiters --- */
  await readPaste('שם לקוח;טלפון\nעסק אחד;050-1111111\nעסק שני;050-2222222');
  ok('semicolon is detected', (await page.textContent('#mapwrap')).includes('מפריד: ;'));
  eq('semicolon columns map', (await rolesNow()).join(','), 'name,phone');
  await useNow();
  eq('semicolon rows load', (await page.$$('#rows li')).length, 2);

  await readPaste('"שם לקוח","טלפון"\n"כלים, ברגים ועוד","050-1111111"\n"עסק שני","050-2222222"');
  await useNow();
  const quoted = await names();
  ok('a quoted name keeps its comma', quoted.indexOf('כלים, ברגים ועוד') !== -1,
     JSON.stringify(quoted));

  await readPaste('עסק אחד\nעסק שני\nעסק שלישי');
  ok('one column is understood', (await page.textContent('#mapwrap')).includes('עמודה אחת'));
  eq('one column is the name', (await rolesNow()).join(','), 'name');
  ok('no header row claimed where there is none',
     (await page.textContent('#mapwrap')).includes('לא נמצאה שורת כותרות'));
  await useNow();
  eq('names-only list loads every row', (await page.$$('#rows li')).length, 3);
  eq('a list that says nothing about documents leaves every file unchecked',
     (await page.$$eval('#rows li .pill', n => n.filter(x => x.textContent === 'לא נבדק').length)), 3);
  ok('the clock counts the unchecked files',
     (await page.textContent('#clock')).includes('עוד לא נבדקו'));
  /* ticking a document on an unchecked file writes a real draft */
  await page.click('#rows li:first-child');
  ok('an unchecked file says so instead of pretending to be closed',
     (await page.textContent('#panel')).includes('עוד לא בדקנו'));
  await page.click('#docs button[data-doc="alloc"]');
  const tickMsg = await page.textContent('#msgbox');
  ok('ticking a document produces the allocation sentence', tickMsg.includes('מספר הקצאה'));
  ok('the allocation sentence carries its date', tickMsg.includes('1.6.2026'));
  ok('no invented count when the list never said one', !/\d+ חשבוניות/.test(tickMsg));
  ok('a file with no contact name opens politely', tickMsg.indexOf('שלום') === 0);
  await page.click('#closebtn');
  eq('the ticked file now blocks the filing',
     (await page.$$('#rows li .pill.block')).length, 1);

  /* --- export-shaped headers: the card key must not become the name --- */
  await readPaste('מפתח חשבון\tשם חשבון\tטלפון\tיתרה\n1001\tעסק ראשון\t050-1111111\t-240\n1002\tעסק שני\t050-2222222\t0');
  eq('an accounts export maps the account name, not the key',
     (await rolesNow()).join(','), 'skip,name,phone,skip');
  await useNow();
  const exp = await names();
  ok('the client name comes from the name column', exp[0] === 'עסק ראשון' || exp[1] === 'עסק ראשון',
     JSON.stringify(exp));

  /* --- what "missing" text means --- */
  await readPaste('שם\tחסרים\nא כלשהו\tחשבוניות מעל 5,000 בלי מספר הקצאה\nב כלשהו\tדפי בנק · דוח קופה');
  await useNow();
  await page.click('#rows li:first-child');
  const m1 = await page.textContent('#panel');
  ok('"invoices with no allocation number" is the allocation line only',
     m1.includes('בלי מספר הקצאה'));
  ok('it is not also counted as plain invoices',
     !/חסר: חשבוניות קנייה/.test(m1), m1.slice(0, 120));
  await page.click('#closebtn');

  /* --- a numeric allocation column is quoted back as a count --- */
  await readPaste('שם\tמספר הקצאה\nעסק כלשהו\t6');
  await useNow();
  await page.click('#rows li:first-child');
  await page.click('#panel .step button[data-step="3"]');
  const m2 = await page.textContent('#msgbox');
  ok('a counted allocation column reaches the message', m2.includes('6 חשבוניות'));
  await page.click('#closebtn');

  /* --- rows with no name are skipped and counted, never invented --- */
  await readPaste('שם\tטלפון\nעסק כלשהו\t050-1111111\n\t050-2222222\n\t050-3333333');
  ok('nameless rows are reported', (await page.textContent('#mapwrap')).includes('שורות בלי שם'));
  await useNow();
  eq('nameless rows do not become clients', (await page.$$('#rows li')).length, 1);

  /* --- changing a mapping by hand --- */
  await readPaste('שם לקוח\tעמודה ללא שם מוכר\nעסק כלשהו\tמשהו אחר');
  eq('an unknown column is left out rather than guessed',
     (await rolesNow()).join(','), 'name,skip');
  await page.selectOption('#mapwrap select[data-col="1"]', 'contact');
  eq('a hand-picked role sticks', (await rolesNow()).join(','), 'name,contact');
  await useNow();
  await page.click('#rows li:first-child');
  await page.click('#docs button[data-doc="invoices"]');
  ok('the hand-picked contact is used in the draft',
     (await page.textContent('#msgbox')).includes('משהו אחר'));
  await page.click('#closebtn');

  /* --- a second import must not inherit the first one's marks --- */
  await readPaste('שם\nעסק ראשון');
  await useNow();
  await page.click('#rows li:first-child');
  await page.click('#docs button[data-doc="bank"]');
  await page.click('#closebtn');
  eq('the first import has one marked file', (await page.$$('#rows li .pill.block')).length, 1);
  await page.click('#tab-mine');
  await page.fill('#paste', 'שם\nעסק אחר לגמרי');
  await page.click('#readbtn');
  await page.click('#usebtn');
  await page.waitForSelector('#rows li');
  eq('a new import starts clean', (await page.$$('#rows li .pill.block')).length, 0);
  eq('and it is the new list', (await names())[0], 'עסק אחר לגמרי');

  /* --- the list survives a reload, and erasing really erases --- */
  await page.reload();
  await page.waitForSelector('#rows li');
  eq('an imported list survives a reload', (await names())[0], 'עסק אחר לגמרי');
  await page.click('#tab-mine');
  await page.click('#erasebtn');
  await page.click('#tab-board');
  await page.waitForSelector('#rows li');
  eq('erasing restores the sample', (await page.$$('#rows li')).length, 24);
  const left = await page.evaluate(() => {
    try { return localStorage.getItem('doc-chase.v1') || ''; } catch (e) { return ''; }
  });
  ok('the erased list is gone from storage too', left.indexOf('עסק אחר לגמרי') === -1);

  /* --- the uniform format is named, not mis-read --- */
  await readPaste(['A100000000001', 'B110000000001', 'B110000000002', 'C100000000003'].join('\n'));
  const uni = await page.textContent('#mapwrap');
  ok('the uniform format file is recognised', uni.includes('מבנה אחיד'));
  /* Night 3: the reason changed. Not "we have not read the spec" but
     "this file is one business's books, so it is not your client list". */
  ok('it says the file belongs to one business', uni.includes('עסק אחד'));
  ok('it says an office produces one per client', uni.includes('לכל'));
  ok('it owns up to night 2 having said the opposite',
     uni.includes('לא נכון') && uni.includes('תוקן'));
  ok('it marks its evidence as second-hand, not the spec',
     uni.includes('ממקור שני') && uni.includes('לא המפרט'));
  ok('it says what to do instead', uni.includes('דוח לקוחות'));
  eq('no mapping is offered for it', (await page.$$('#usebtn')).length, 0);

  /* --- a real file: the Hebrew code page, and a UTF-8 BOM --- */
  const cp1255 = (text) => {
    const out = [];
    for (const ch of text) {
      const c = ch.codePointAt(0);
      if (c <= 0x7f) out.push(c);
      else if (c >= 0x05d0 && c <= 0x05ea) out.push(c - 0x05d0 + 0xe0);  /* א–ת */
      else if (c === 0x20aa) out.push(0xa4);                              /* ₪ */
      else out.push(0x3f);
    }
    return Buffer.from(out);
  };
  const ansi = join(tmp, 'clients-1255.csv');
  await writeFile(ansi, cp1255('שם לקוח,טלפון\nעסק בעברית,050-1111111\nעוד עסק,050-2222222\n'));
  await reset();
  await page.setInputFiles('#pickfile', ansi);
  await page.waitForSelector('#usebtn');
  ok('a Windows-1255 file is decoded, not mangled',
     (await page.textContent('#mapwrap')).includes('עסק בעברית'));
  await useNow();
  eq('the hebrew code page file loads its rows', (await page.$$('#rows li')).length, 2);
  eq('and the hebrew name is intact', (await names())[0], 'עסק בעברית');

  const bom = join(tmp, 'clients-bom.csv');
  await writeFile(bom, '﻿' + 'שם לקוח,טלפון\nעסק עם BOM,050-1111111\n', 'utf8');
  await reset();
  await page.setInputFiles('#pickfile', bom);
  await page.waitForSelector('#usebtn');
  await useNow();
  eq('a UTF-8 BOM does not end up inside the first value', (await names())[0], 'עסק עם BOM');

  /* --- the cap --- */
  const many = ['שם'].concat(Array.from({ length: 2100 }, (_, i) => 'עסק מספר ' + (i + 1))).join('\n');
  await readPaste(many);
  ok('a list over the cap says what it cut', (await page.textContent('#mapwrap')).includes('לא נכנסו'));
  await useNow();
  eq('the cap holds', (await page.$$('#rows li')).length, 2000);

  /* --- through all of that, not one network request --- */
  eq('the importer never touches the network', requests.length, 0, requests.join(' | '));
  eq('the importer raises no error', errors.length, 0, errors.join(' | '));
  await ctx.close();
  await rm(tmp, { recursive: true, force: true });
}

/* ---------- 5. night 3: who handles which file ----------
   One case at a time: the handler column coming off a real list, the view
   that narrows the board, the person who is away, and handing a file over. */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith('file://')) requests.push(r.url()); });
  await page.goto(URL);
  await page.waitForSelector('#rows li');
  const fresh = async () => {
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await page.reload();
    await page.waitForSelector('#rows li');
  };
  const rowCount = () => page.$$eval('#rows li', n => n.length);

  /* --- the sample board, narrowed to one person --- */
  await page.selectOption('#viewpick', 'יובל');
  eq('choosing a person narrows the board', await rowCount(), 4);
  ok('the view says whose files these are',
     (await page.textContent('#viewbar')).includes('יובל'));
  ok("a person's own view drops the name from every row",
     !(await page.textContent('#rows li:first-child .meta')).includes('יובל'));
  await page.click('#tab-chase');
  const chaseN = await page.$$eval('#chaselist .q, #chaselist li, #chaselist > div', n => n.length);
  ok('the morning drafts follow the same view', chaseN > 0 && chaseN <= 4);
  await page.click('#tab-team');
  eq('the team screen still counts the whole office',
     (await page.$$('#teamout tbody tr')).length, 4);
  ok('and the office total is unchanged by the view',
     (await page.textContent('#teamout tfoot')).includes('24'));
  await page.click('#tab-board');
  await page.selectOption('#viewpick', '');
  eq('going back to the office restores every file', await rowCount(), 24);

  /* --- the view survives a reload, because it is where he left off --- */
  await page.selectOption('#viewpick', 'חן');
  await page.reload();
  await page.waitForSelector('#rows li');
  eq('the chosen view survives a reload', await rowCount(), 6);
  await page.selectOption('#viewpick', '');

  /* --- someone is away --- */
  await page.click('#tab-team');
  await page.click('[data-away="אורית"]');
  eq('the away mark sticks on the button',
     await page.getAttribute('[data-away="אורית"]', 'aria-pressed'), 'true');
  await page.click('#tab-board');
  const away = await page.textContent('#awaynote');
  ok('the board says files are left with nobody chasing them',
     away.includes('לא כאן היום'));
  ok('and says how many of them block the filing', away.includes('7'));
  await page.selectOption('#viewpick', 'חן');
  eq('a different person sees no away banner of her own',
     (await page.textContent('#awaynote')).trim(), '');
  await page.selectOption('#viewpick', 'אורית');
  ok('the away person sees it on her own board',
     (await page.textContent('#awaynote')).includes('אורית'));
  await page.selectOption('#viewpick', '');

  /* --- handing a file over --- */
  await page.click('#rows li:first-child');
  const whoMoved = await page.textContent('#panel h2');
  ok('the drawer says who handles the file', await page.isVisible('#handpick'));
  await page.selectOption('#handpick', 'פנינה');
  await page.click('#closebtn');
  await page.click('#tab-team');
  const after = await page.$$eval('#teamout tbody tr', rs =>
    rs.map(r => Array.from(r.children).map(c => c.textContent.trim())));
  const orit = after.filter(r => r[0] === 'אורית')[0];
  const pnina = after.filter(r => r[0] === 'פנינה')[0];
  eq('the file left the first person', orit[1], '6');
  eq('and arrived at the second', pnina[1], '8');
  await page.reload();
  await page.waitForSelector('#rows li');
  await page.click('#tab-team');
  const afterReload = await page.$$eval('#teamout tbody tr td:nth-child(2)', n =>
    n.map(x => x.textContent.trim()));
  ok('the handover survives a reload', afterReload.indexOf('8') !== -1);

  /* --- a file can be left with nobody --- */
  await page.click('#tab-board');
  await page.click('#rows li:first-child');
  await page.selectOption('#handpick', 'ללא מטפל/ת');
  await page.click('#closebtn');
  await page.click('#tab-team');
  ok('a file with no handler gets its own line, not a guessed owner',
     (await page.textContent('#teamout')).includes('ללא מטפל/ת'));
  ok('and that line is offered no away button',
     (await page.$$('[data-away="ללא מטפל/ת"]')).length === 0);

  /* --- an office list with a handler column --- */
  await fresh();
  await page.click('#tab-mine');
  await page.fill('#paste', [
    'שם לקוח\tטלפון\tמנהלת חשבונות\tחסרים',
    'עסק ראשון\t050-1111111\tרונית\tדפי בנק',
    'עסק שני\t050-2222222\tרונית\t',
    'עסק שלישי\t050-3333333\tדליה\tדוח קופה',
    'עסק רביעי\t050-4444444\t\t'
  ].join('\n'));
  await page.click('#readbtn');
  await page.waitForSelector('#usebtn');
  const mapTxt = await page.textContent('#mapwrap');
  ok('a handler column is detected by its Hebrew header', mapTxt.includes('מנהל'));
  ok('and the count of files that carry one is quoted back', mapTxt.includes('3'));
  await page.click('#usebtn');
  await page.waitForSelector('#rows li');
  eq('the imported list loads', await rowCount(), 4);
  await page.click('#tab-team');
  const impTeam = await page.textContent('#teamout');
  ok('the two real handlers appear', impTeam.includes('רונית') && impTeam.includes('דליה'));
  ok('the row with an empty handler cell is not given to anyone',
     impTeam.includes('ללא מטפל/ת'));
  await page.click('#tab-board');
  await page.selectOption('#viewpick', 'רונית');
  eq('the imported board narrows too', await rowCount(), 2);

  /* --- a list with no handler column invents nobody --- */
  await fresh();
  await page.click('#tab-mine');
  await page.fill('#paste', 'שם לקוח\tטלפון\nעסק אחד\t050-1111111\nעסק שני\t050-2222222');
  await page.click('#readbtn');
  await page.waitForSelector('#usebtn');
  ok('a list with no handler column says the board stays one board',
     (await page.textContent('#mapwrap')).includes('לוח אחד'));
  await page.click('#usebtn');
  await page.waitForSelector('#rows li');
  ok('no view picker appears without handlers', !(await page.isVisible('#viewpick')));
  await page.click('#tab-team');
  const noTeam = await page.textContent('#teamout');
  ok('the team screen says the list is silent about people',
     noTeam.includes('לא אומרת מי מטפל'));
  ok('and says plainly that it invents nobody', noTeam.includes('לא ממציא'));
  eq('no table is drawn out of nothing', (await page.$$('#teamout tbody tr')).length, 0);

  /* --- a second import does not inherit the first one's handovers --- */
  await page.click('#tab-mine');
  await page.fill('#paste', [
    'שם לקוח\tמנהלת חשבונות',
    'עסק חדש\tשרה',
    'עוד עסק חדש\tשרה'
  ].join('\n'));
  await page.click('#readbtn');
  await page.waitForSelector('#usebtn');
  await page.click('#usebtn');
  await page.waitForSelector('#rows li');
  await page.click('#tab-team');
  const second = await page.textContent('#teamout');
  ok('the new list brings its own people only',
     second.includes('שרה') && !second.includes('רונית') && !second.includes('דליה'));

  eq('none of this touches the network', requests.length, 0, requests.join(' | '));
  eq('and none of it raises an error', errors.length, 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- 6. night 4: the chase counts itself ----------
   The ladder used to move on the day of the month and on a number the
   sample list carried. These checks are about the only number that was
   ever missing: how many asks a file really takes. */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith('file://')) requests.push(r.url()); });
  /* Early in the month, so every rung the page picks has to come from the
     file's own record and not from the calendar. */
  await page.addInitScript(() => { window.__DOC_CHASE_TODAY__ = '2026-12-02T09:00:00+02:00'; });
  await page.goto(URL);
  await page.waitForSelector('#rows li');
  const fresh = async () => {
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await page.reload();
    await page.waitForSelector('#rows li');
  };
  const openByName = async name => {
    await page.click('#tab-board');
    await page.click(`#rows li:has-text("${name}")`);
    await page.waitForSelector('#panel h2');
  };

  /* --- an empty measurement says it is empty --- */
  await fresh();
  await page.click('#tab-count');
  const empty = await page.textContent('#countout');
  ok('a page nobody has used measures nothing', empty.includes('עוד לא נמדד כלום'));
  ok('and says how it fills itself', empty.includes('סמן כנשלח'));
  const lim = await page.textContent('#countlimits');
  ok('the first limit is that only marked asks are counted', lim.includes('נספר רק מה שסומן'));
  ok('it says a single month is not a rate', lim.includes('חודש אחד הוא לא קצב'));
  ok('it says the count sits on this device', lim.includes('במכשיר הזה'));
  eq('nothing is counted yet', (await page.$$('#countout table tbody tr')).length, 0);

  /* --- an ask is one dated line --- */
  await openByName('קפה נעמי');
  ok('a file with no record says so', (await page.textContent('#panel')).includes('עוד לא נמדד כאן כלום'));
  await page.click('#sentbtn');
  let panel = await page.textContent('#panel');
  ok('marking sent records the ask', panel.includes('בסבב הזה סומנו'));
  ok('and carries its date', panel.includes('02.12'));
  ok('the button now offers another ask', (await page.textContent('#sentbtn')).includes('עוד פנייה'));
  await page.click('#sentbtn');
  ok('a second ask is counted, not overwritten',
     (await page.textContent('#panel')).includes('2'));
  await page.click('#undobtn');
  panel = await page.textContent('#panel');
  ok('a mis-tap is undone', panel.includes('בסבב הזה סומנו') && panel.includes('02.12'));
  await page.click('#closebtn');
  ok('the board counts the marked asks with the list\'s own',
     (await page.textContent('#rows li:has-text("קפה נעמי") .meta')).includes('3'));
  await page.click('#tab-count');
  ok('an open round is named but not measured',
     (await page.textContent('#countout')).includes('כבר נרשמו'));

  /* --- a round closes and becomes the measurement --- */
  await openByName('קפה נעמי');
  await page.click('#inbtn');
  await page.click('#closebtn');
  await page.click('#tab-count');
  const one = await page.textContent('#countout');
  ok('a closed round is measured', one.includes('סבבים שנסגרו ונמדדו'));
  ok('one ask, one round', one.includes('פנייה אחת'));
  ok('a small sample says it is small', one.includes('מדגם קטן'));

  /* --- closing a file by mistake is reversible, so is its number --- */
  await openByName('קפה נעמי');
  await page.click('#reopenbtn');
  await page.click('#closebtn');
  await page.click('#tab-count');
  ok('reopening the same day takes the round back out of the count',
     (await page.textContent('#countout')).includes('עוד לא נמדד כלום'));

  /* --- un-ticking the last missing document closes the round too --- */
  await fresh();
  await openByName('מרכז הצמיגים רמלה');
  await page.click('#sentbtn');
  await page.click('#docs button[data-doc="cash"]');
  await page.click('#closebtn');
  await page.click('#tab-count');
  ok('the last document arriving is the same event as the button',
     (await page.textContent('#countout')).includes('סבבים שנסגרו ונמדדו'));

  /* --- a client's own record moves his rung ----------------------------
     Two closed rounds, each taking three asks, a month apart. The file's
     own record then starts him at the rung that names what it costs him,
     although the calendar is on the 2nd and would have said "the ask". */
  await fresh();
  const threeAsks = async () => {
    await openByName('דנה שיווק דיגיטלי');
    await page.click('#sentbtn');
    await page.click('#sentbtn');
    await page.click('#sentbtn');
    await page.click('#inbtn');
    await page.click('#closebtn');
  };
  const setClock = iso => page.evaluate(d => { window.__DOC_CHASE_TODAY__ = d; }, iso);
  await threeAsks();
  await setClock('2027-01-05T09:00:00+02:00');
  await openByName('דנה שיווק דיגיטלי');
  await page.click('#reopenbtn');        /* a month later: a new round, not an undo */
  await page.click('#closebtn');
  await threeAsks();
  await setClock('2027-02-02T09:00:00+02:00');
  await openByName('דנה שיווק דיגיטלי');
  await page.click('#reopenbtn');
  eq('a client whose record says three asks starts at step 3',
     await page.getAttribute('#panel .step button[data-step="3"]', 'aria-pressed'), 'true');
  const whyMoved = await page.textContent('#panel');
  ok('and the drawer says why the ladder moved', whyMoved.includes('לפי מה שנמדד'));
  ok('the record itself is on screen, rounds and median',
     whyMoved.includes('נמדד כאן') && whyMoved.includes('3'));
  ok('the message at that rung names a cost to the client',
     (await page.textContent('#msgbox')).includes('עולה לך כסף'));
  await page.click('#closebtn');
  await page.click('#tab-count');
  const two = await page.textContent('#countout');
  ok('two rounds of three asks read as three', two.includes('שלוש פניות'));
  await setClock('2026-12-02T09:00:00+02:00');

  /* --- the measurement survives a reload, like everything else here --- */
  await fresh();
  await openByName('מרכז הצמיגים רמלה');
  await page.click('#sentbtn');
  await page.click('#inbtn');
  await page.click('#closebtn');
  await page.reload();
  await page.waitForSelector('#rows li');
  await page.click('#tab-count');
  ok('a measurement survives a reload',
     (await page.textContent('#countout')).includes('סבבים שנסגרו ונמדדו'));

  eq('counting touches no network', requests.length, 0, requests.join(' | '));
  eq('and raises no error', errors.length, 0, errors.join(' | '));
  await ctx.close();
}

/* --- the invented month, and what it is allowed to claim --- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith('file://')) requests.push(r.url()); });
  await page.addInitScript(() => { window.__DOC_CHASE_TODAY__ = '2026-12-02T09:00:00+02:00'; });
  await page.goto(URL);
  await page.waitForSelector('#rows li');
  await page.click('#tab-count');
  await page.click('#demobtn');
  await page.waitForSelector('#userounds');
  const demo = await page.textContent('#countout');
  ok('the demo month says out loud that it is invented', demo.includes('חודש מומצא'));
  ok('it measures two rounds for every sample file', demo.includes('48'));
  eq('the distribution has a row per bucket', (await page.$$('#countout table tbody tr')).length > 5, true);
  ok('it names the share that closed on one ask or none', demo.includes('%'));
  ok('and the files that cost the most asks', demo.includes('מי דורש הכי הרבה פניות'));

  /* the row shows the file's own measured number */
  await page.click('#tab-board');
  ok('a measured file carries its number on the board',
     (await page.textContent('#rows li:first-child .meta')).includes('נמדד'));

  /* the file with the worst record is the one at the top of that table */
  ok('the heaviest file is named with its own numbers',
     demo.includes('מוסך אחים דרעי'));
  await page.click('#rows li:has-text("דנה שיווק דיגיטלי")');
  await page.waitForSelector('#panel h2');
  ok('a client who answers early is not escalated by his own record',
     !(await page.textContent('#panel')).includes('לפי מה שנמדד'));
  await page.click('#closebtn');

  /* the measured number replaces the guess in the cost screen */
  await page.click('#tab-count');
  const offer = (await page.textContent('#userounds')).match(/\d+/)[0];
  await page.click('#userounds');
  await page.click('#tab-cost');
  const rounds = await page.inputValue('#in-rounds');
  eq('the cost screen takes exactly the number the measurement offered', rounds, offer);
  ok('and says where it came from', (await page.textContent('#costout')).includes('המדידה'));
  await page.fill('#in-rounds', '5');
  await page.dispatchEvent('#in-rounds', 'blur');
  ok('typing a number of your own takes the label off',
     !(await page.textContent('#costout')).includes('נמדד במסך'));

  /* and the demo goes away in one tap */
  await page.click('#tab-count');
  await page.click('#cleardemo');
  ok('one button erases the invented month',
     (await page.textContent('#countout')).includes('עוד לא נמדד כלום'));

  eq('none of this touches the network', requests.length, 0, requests.join(' | '));
  eq('and none of it raises an error', errors.length, 0, errors.join(' | '));
  await ctx.close();
}

/* --- the one verified fact must survive every rung, on every date --- */
for (const clock of CLOCKS) {
  const { ctx, page, errors, requests } = await newPage(browser, VIEWPORTS[0], 'light', clock.iso);
  const tag = 'day ' + clock.day + ':';
  await page.click('#rows li:has-text("מסגריית אלון ובניו")');
  await page.waitForSelector('#panel h2');
  for (const step of [3, 4]) {
    await page.click(`#panel .step button[data-step="${step}"]`);
    const msg = await page.textContent('#msgbox');
    ok(tag + ' step ' + step + ' names the allocation number', msg.includes('מספר הקצאה'));
    ok(tag + ' step ' + step + ' carries the date of the rule', msg.includes('1.6.2026'));
    ok(tag + ' step ' + step + ' names the count the list brought', msg.includes('4'));
  }
  const call = await page.textContent('#msgbox');
  ok(tag + ' step 4 is still the call', call.includes('תתקשר אליי'));
  eq(tag + ' no network', requests.length, 0, requests.join(' | '));
  eq(tag + ' no error', errors.length, 0, errors.join(' | '));
  await ctx.close();
}

/* --- the office's own list: the measurement belongs to that list --- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith('file://')) requests.push(r.url()); });
  await page.goto(URL);
  await page.waitForSelector('#rows li');
  await page.click('#tab-mine');
  await page.fill('#paste', ['שם לקוח\tחסרים', 'עסק ראשון\tדפי בנק', 'עסק שני\tדוח קופה'].join('\n'));
  await page.click('#readbtn');
  await page.waitForSelector('#usebtn');
  await page.click('#usebtn');
  await page.waitForSelector('#rows li');
  await page.click('#tab-count');
  ok('a real list is never offered an invented month', !(await page.isVisible('#demobtn')));
  await page.click('#tab-board');
  await page.click('#rows li:first-child');
  await page.waitForSelector('#panel h2');
  await page.click('#sentbtn');
  await page.click('#inbtn');
  await page.click('#closebtn');
  await page.click('#tab-count');
  ok('the office measures its own files',
     (await page.textContent('#countout')).includes('סבבים שנסגרו ונמדדו'));

  /* a second list must not inherit the first list's numbers */
  await page.click('#tab-mine');
  await page.fill('#paste', ['שם לקוח\tחסרים', 'עסק חדש\tדפי בנק'].join('\n'));
  await page.click('#readbtn');
  await page.waitForSelector('#usebtn');
  await page.click('#usebtn');
  await page.waitForSelector('#rows li');
  await page.click('#tab-count');
  ok('a new list starts its measurement from zero',
     (await page.textContent('#countout')).includes('עוד לא נמדד כלום'));

  eq('the import path still touches no network', requests.length, 0, requests.join(' | '));
  eq('and raises no error', errors.length, 0, errors.join(' | '));
  await ctx.close();
}

/* --- night 5: the first week, computed from the office's own numbers --- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith('file://')) requests.push(r.url()); });
  await page.addInitScript(() => { window.__DOC_CHASE_TODAY__ = '2026-12-12T21:00:00+02:00'; });
  await page.goto(URL);
  await page.waitForSelector('#rows li');

  /* the screen exists and opens */
  await page.click('#tab-week');
  ok('the first week has a screen', await page.isVisible('#s-week'));
  eq('exactly one tab selected on the week screen',
     (await page.$$('nav.tabs button[aria-selected="true"]')).length, 1);

  /* round numbers so the arithmetic is checkable by hand:
     200 files, half of them late, 6 minutes an ask, 4 bookkeepers
     => 100 asks, 600 minutes, 10 hours, 50 files each, 25 late each */
  const setN = async (id, val) => {
    await page.fill(id, String(val));
    await page.dispatchEvent(id, 'input');
  };
  await page.click('#tab-cost');
  await setN('#in-files', 200);
  await setN('#in-late', 50);
  await setN('#in-min', 6);
  await page.click('#tab-week');
  await setN('#in-people', 4);
  const w = await page.textContent('#weekout');
  /* the exact arithmetic, not a substring that 100 would also satisfy */
  const nums = await page.evaluate(() => weekNums());
  eq('day one carries the file count', nums.files, 200);
  eq('the first round is the late files', nums.lateFiles, 100);
  eq('the minutes are files x minutes', nums.minutes, 600);
  eq('the hours are the minutes over sixty', nums.hours, 10);
  eq('files per bookkeeper', nums.perPerson, 50);
  eq('late files per bookkeeper', nums.latePerPerson, 25);
  ok('day one prints the file count', w.includes('200'));
  ok('the arithmetic is shown, not just the answer', w.includes('תיקים ×'));
  ok('nothing in the week screen is NaN', !w.includes('NaN') && !w.includes('Infinity'));

  const have = await page.textContent('#weekhave');
  ok('the week says what the office ends up holding', have.includes('ארבעה דברים'));
  ok('and how many files each bookkeeper carries', have.includes('50'));
  ok('and how many of those are late', have.includes('25'));

  const not = await page.textContent('#weeknot');
  ok('the week says a measurement is not yet a rate', not.includes('לא קצב'));
  ok('the week says the list is pasted, not connected', not.includes('מודבקת, לא מחוברת'));
  ok('the week says a view is not a permission', not.includes('הפרדה אמיתית'));
  ok('the week refuses to invent the size where one board stops working',
     not.includes('לא נבדק'));

  /* the two screens can never give two different figures for one sentence */
  await page.click('#tab-cost');
  await setN('#in-files', 300);
  await page.click('#tab-week');
  const nums2 = await page.evaluate(() => weekNums());
  eq('changing the cost screen moves the week with it', nums2.files, 300);
  eq('and the first round follows it', nums2.lateFiles, 150);

  /* the message that leaves the page: night 4 shipped em dashes in
     customer-facing text, which his own rule forbids. Never again. */
  const copy = await page.evaluate(() => weekCopyText());
  ok('the copied week names the file count', copy.includes('300'));
  ok('the copied week names the first round', copy.includes('150'));
  ok('the copied week says what is still missing', copy.includes('עוד אין') || copy.includes('עוד סבבים'));
  ok('no em dash in the text that goes to a person', !copy.includes('—'));
  ok('no en dash either', !copy.includes('–'));
  ok('no price in the copied week', !copy.includes('₪'));
  ok('the copied week is short enough to read on a phone', copy.length < 700);

  /* an imported list is the file count the week runs on */
  await page.click('#tab-mine');
  await page.fill('#paste', ['שם לקוח\tחסרים', 'עסק א\tדפי בנק', 'עסק ב\tדוח קופה', 'עסק ג\t'].join('\n'));
  await page.click('#readbtn');
  await page.waitForSelector('#usebtn');
  await page.click('#usebtn');
  await page.waitForSelector('#rows li');
  await page.click('#tab-week');
  eq('a real list sets the week\'s file count',
     (await page.evaluate(() => weekNums())).files, 3);

  /* a missing or zero number must not take the screen down */
  await setN('#in-people', '');
  const w3 = await page.textContent('#weekout');
  ok('an empty bookkeeper count does not break the week',
     !w3.includes('NaN') && !w3.includes('Infinity'));
  eq('an empty bookkeeper count falls back to one, never zero',
     (await page.evaluate(() => weekNums())).people, 1);
  const have3 = await page.textContent('#weekhave');
  ok('and does not divide by zero', !have3.includes('NaN') && !have3.includes('Infinity'));

  /* the week survives a reload like everything else */
  await setN('#in-people', 5);
  await page.reload();
  await page.waitForSelector('#rows li');
  await page.click('#tab-week');
  eq('the bookkeeper count survives a reload', await page.inputValue('#in-people'), '5');

  /* the honesty screen names who else is selling, with the real date */
  await page.click('#tab-ask');
  const np = await page.textContent('#notproven');
  ok('the page names the competitor it found', np.includes('Financial Cents'));
  ok('with the date of the announcement', np.includes('25.9.2026'));
  ok('and says those agents act after a file arrives', np.includes('שכבר הגיע'));
  ok('and refuses to call time-to-close a differentiator', np.includes('TaxDome'));
  ok('and labels the check as second-hand', np.includes('מקור') && np.includes('שני'));

  eq('the first week touches no network', requests.length, 0, requests.join(' | '));
  eq('and raises no error', errors.length, 0, errors.join(' | '));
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
