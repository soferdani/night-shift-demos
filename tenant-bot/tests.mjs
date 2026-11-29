/* tenant-bot — browser checks.
 * Run from this folder:  node tests.mjs
 * Needs Playwright + Chromium on the machine; nothing is installed by this file.
 */
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const URL  = 'file://' + join(HERE, 'index.html');

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  — ' + extra : '')); }
};
const eq = (name, got, want) =>
  ok(name, got === want, `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
const near = (name, got, want, tol = 0.051) =>
  ok(name, Math.abs(got - want) <= tol, `got ${got} want ~${want}`);

const int = s => parseInt(String(s).replace(/[^\d]/g, ''), 10);
const flt = s => parseFloat(String(s).replace(/[^\d.]/g, ''));

const browser = await chromium.launch();

async function fresh(opts = {}) {
  const { tab, ...ctxOpts } = opts;
  const ctx  = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto(URL);
  if (tab) await page.locator('#t-' + tab).click();
  return { ctx, page, errs };
}
async function setNums(page, v) {
  for (const [id, val] of Object.entries(v)) {
    const el = page.locator('#' + id);
    await el.fill('');
    if (String(val) !== '') await el.fill(String(val));
  }
}
const SAMPLE = { qpw: 40, qmin: 6, qrate: 170, qbld: 30, qappr: 30 };

/* ───────────── 1. night 1 still holds ───────────── */
{
  const { ctx, page, errs } = await fresh();
  ok('1.1 tenant tab is the one that opens', await page.locator('#p-tenant').isVisible());
  eq('1.2 six questions on the chip row', await page.locator('#chips button').count(), 6);
  ok('1.3 five tabs now', (await page.locator('.tabs button').count()) === 5);

  await page.locator('#chips button').first().click();
  ok('1.4 asking shows the waiting row', await page.locator('#waitrow').isVisible());
  ok('1.5 the desk dot appears', await page.locator('#deskdot').isVisible());

  await page.locator('#t-desk').click();
  ok('1.6 a draft is waiting at the desk', await page.locator('#draftbox').isVisible());
  ok('1.7 the draft carries a source chip', await page.locator('.src').isVisible());
  await page.locator('.src').click();
  ok('1.8 the source chip opens the documents', await page.locator('#p-docs').isVisible());
  eq('1.9 exactly one line is highlighted', await page.locator('#docs li.hit').count(), 1);

  await page.locator('#t-desk').click();
  await page.locator('.acts button.go').click();
  eq('1.10 the tally counts one answered from the documents',
     await page.locator('#n-auto').textContent(), '1');
  await page.locator('#t-tenant').click();
  ok('1.11 the approved answer reached the tenant',
     (await page.locator('.msg.b').last().textContent()).includes('4.11.2026'));
  eq('1.12 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 2. the refusal, unchanged ───────────── */
{
  const { ctx, page, errs } = await fresh();
  await page.locator('#chips button', { hasText: 'דמי השכירות' }).click();
  await page.locator('#t-desk').click();
  ok('2.1 no draft for a question with no source',
     (await page.locator('#draftbox').count()) === 0);
  ok('2.2 the reason is shown instead', await page.locator('.nosrc').isVisible());
  eq('2.3 one button only, hand it to a person', await page.locator('.acts button').count(), 1);
  await page.locator('.acts button').click();
  eq('2.4 it counts as handed to a person', await page.locator('#n-human').textContent(), '1');
  eq('2.5 nothing was counted as answered', await page.locator('#n-auto').textContent(), '0');
  eq('2.6 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 3. the number: the arithmetic ───────────── */
{
  const { ctx, page, errs } = await fresh({ tab: 'num' });
  await setNums(page, SAMPLE);

  /* 40 x 6min = 4.0 h a week; x 52/12 = 17.3 a month; x 170 = 2,947 */
  eq('3.1 hours a week today', await page.locator('#k-week').textContent(), '4');
  near('3.2 hours a month today', flt(await page.locator('#k-month').textContent()), 17.3);
  eq('3.3 cost a month today', int(await page.locator('#k-cost').textContent()), 2941);
  eq('3.4 cost a year is twelve months', int(await page.locator('#k-year').textContent()), 2941 * 12);

  const rows = page.locator('#numrows tr');
  eq('3.5 three states', await rows.count(), 3);

  /* stage 1: 5 of 6 have a source -> 33.33 approvals x 30s + 6.67 x 6min */
  near('3.6 stage 1 hours a week', flt(await rows.nth(1).locator('td').nth(1).textContent()), 0.9);
  /* stage 2 ceiling: only the no-source questions are left */
  near('3.7 stage 2 hours a week', flt(await rows.nth(2).locator('td').nth(1).textContent()), 0.7);

  /* every row must check by hand: hours shown x rate shown = cost shown */
  for (let i = 0; i < 3; i++) {
    const tds = rows.nth(i).locator('td');
    const hrs = flt(await tds.nth(2).textContent());
    const cost = int(await tds.nth(3).textContent());
    eq(`3.8.${i} row ${i} cost equals hours x rate`, cost, Math.round(hrs * 170));
  }
  /* saved column must be the difference of the costs shown */
  const c0 = int(await rows.nth(0).locator('td').nth(3).textContent());
  const c1 = int(await rows.nth(1).locator('td').nth(3).textContent());
  eq('3.9 saved equals today minus stage 1',
     int(await rows.nth(1).locator('td').nth(4).textContent()), c0 - c1);
  eq('3.10 today has no saved figure',
     (await rows.nth(0).locator('td').nth(4).textContent()).trim(), '—');
  eq('3.11 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 4. zero and empty inputs do not break it ───────────── */
{
  const { ctx, page, errs } = await fresh({ tab: 'num' });
  await setNums(page, { qpw: '', qmin: '', qrate: '', qbld: '', qappr: '' });
  eq('4.1 empty form shows zero hours', await page.locator('#k-week').textContent(), '0');
  eq('4.2 empty form shows zero cost', int(await page.locator('#k-cost').textContent()), 0);
  ok('4.3 the sentence still renders',
     (await page.locator('#sayit').textContent()).length > 40);
  ok('4.4 the payback block stays hidden with no price',
     await page.locator('#payline').isHidden());
  await setNums(page, { qbld: 0 });
  ok('4.5 zero buildings does not divide by zero',
     !/(NaN|Infinity)/.test(await page.locator('#scoperows').textContent()));
  eq('4.6 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 5. no price on any screen until he types one ───────────── */
{
  const { ctx, page, errs } = await fresh();
  const bodyBefore = await page.locator('body').textContent();
  ok('5.1 the pilot price appears nowhere on load', !bodyBefore.includes('8,500') && !bodyBefore.includes('8500'));
  await page.locator('#t-num').click();
  await setNums(page, SAMPLE);
  ok('5.2 the price field is empty by default',
     (await page.locator('#qprice').inputValue()) === '');
  await setNums(page, { qprice: 8500 });
  ok('5.3 typing a price opens the payback block', await page.locator('#payline').isVisible());
  const pay = await page.locator('#payline').textContent();
  ok('5.4 it names both scopes', /בניין אחד/.test(pay) && /כל הבניינים/.test(pay));
  ok('5.5 it says not to sell the pilot on its own saving', /אל תמכרו את הפיילוט/.test(pay));
  ok('5.6 no NaN in the payback line', !/(NaN|Infinity)/.test(pay));
  eq('5.7 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 6. the share is the demo's, and it is labelled ───────────── */
{
  const { ctx, page, errs } = await fresh({ tab: 'num' });
  await setNums(page, SAMPLE);
  const l0 = await page.locator('#shareline').textContent();
  ok('6.1 before anything is asked the basis is the catalogue', /קטלוג ההדגמה/.test(l0));
  ok('6.2 it says 5 of 6', /5 מתוך 6/.test(l0));
  ok('6.3 it says the share is not theirs', /זה לא החלק שלכם/.test(l0));

  /* hand one question to a person: the share must drop and the basis must change */
  await page.locator('#t-tenant').click();
  await page.locator('#chips button', { hasText: 'דמי השכירות' }).click();
  await page.locator('#t-desk').click();
  await page.locator('.acts button').click();
  await page.locator('#t-num').click();
  const l1 = await page.locator('#shareline').textContent();
  ok('6.4 the basis switches to the live session', /מה שנשאל כאן עד כה/.test(l1));
  ok('6.5 one refusal out of one makes the share 0%', /כ-0%/.test(l1));
  const rows = page.locator('#numrows tr');
  const w0 = flt(await rows.nth(0).locator('td').nth(1).textContent());
  const w1 = flt(await rows.nth(1).locator('td').nth(1).textContent());
  eq('6.6 with nothing answerable, stage 1 saves nothing', w1, w0);
  eq('6.7 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 7. the desk counts what it saved ───────────── */
{
  const { ctx, page, errs } = await fresh();
  await page.locator('#t-num').click();
  await setNums(page, SAMPLE);           /* 6 min a question, 30s to approve */
  await page.locator('#t-tenant').click();
  await page.locator('#chips button').first().click();
  await page.locator('#t-desk').click();
  eq('7.1 nothing saved before approval', await page.locator('#n-saved').textContent(), '0');
  await page.locator('.acts button.go').click();
  near('7.2 one approval saves 5.5 minutes',
       flt(await page.locator('#n-saved').textContent()), 5.5);
  await page.locator('#t-tenant').click();
  await page.locator('#chips button').nth(1).click();
  await page.locator('#t-desk').click();
  await page.locator('.acts button.go').click();
  near('7.3 two approvals save 11 minutes',
       flt(await page.locator('#n-saved').textContent()), 11);
  await page.locator('#t-tenant').click();
  await page.locator('#reset').click();
  eq('7.4 reset puts the saved counter back to zero',
     await page.locator('#n-saved').textContent(), '0');
  eq('7.5 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 8. the out-loud sentence ───────────── */
{
  const { ctx, page, errs } = await fresh({ tab: 'num' });
  await setNums(page, SAMPLE);
  const say = await page.locator('#sayit').textContent();
  ok('8.1 it opens with their own words', /לפי מה שאמרתם/.test(say));
  ok('8.2 it carries the week figure', say.includes('4 שעות בשבוע'));
  ok('8.3 it carries the month cost', say.includes('2,941'));
  ok('8.4 it ends on what is still unmeasured', /בשבוע הראשון, לא בהדגמה/.test(say));
  ok('8.5 four short lines, not a paragraph', say.trim().split('\n').length === 4);
  ok('8.6 no NaN anywhere on the page',
     !/(NaN|Infinity|undefined)/.test(await page.locator('#p-num').textContent()));
  await page.locator('#saycopy').click();
  await page.locator('#saycopy', { hasText: 'הועתק' }).waitFor({ timeout: 3000 });
  eq('8.7 the copy button confirms', await page.locator('#saycopy').textContent(), 'הועתק');
  eq('8.8 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 9. the sample / theirs chip ───────────── */
{
  const { ctx, page, errs } = await fresh({ tab: 'num' });
  eq('9.1 it opens labelled as sample data',
     (await page.locator('#numchip').textContent()).trim(), 'נתוני דוגמה');
  await setNums(page, { qpw: 55 });
  eq('9.2 typing one of their numbers relabels it',
     (await page.locator('#numchip').textContent()).trim(), 'המספרים שלהם');
  const { ctx: c2, page: p2 } = await fresh({ tab: 'num' });
  await setNums(p2, { qprice: 8500 });
  eq('9.3 a price alone does not make the numbers theirs',
     (await p2.locator('#numchip').textContent()).trim(), 'נתוני דוגמה');
  eq('9.4 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close(); await c2.close();
}

/* ───────────── 10. the bar ───────────── */
{
  const { ctx, page, errs } = await fresh({ tab: 'num' });
  await setNums(page, SAMPLE);
  eq('10.1 three bars', await page.locator('#bar2 rect').count(), 3);
  ok('10.2 the bar has a title for screen readers',
     (await page.locator('#bar2 title').textContent()).length > 10);
  const ws = await page.locator('#bar2 rect').evaluateAll(
    els => els.map(e => parseFloat(e.getAttribute('width'))));
  ok('10.3 today is the longest bar', ws[0] >= ws[1] && ws[0] >= ws[2], JSON.stringify(ws));
  ok('10.4 stage 2 is not longer than stage 1', ws[2] <= ws[1] + 0.01, JSON.stringify(ws));
  await setNums(page, { qpw: '', qmin: '' });
  ok('10.5 an empty form still draws without NaN',
     !(await page.locator('#bar2').innerHTML()).includes('NaN'));
  eq('10.6 no console errors', errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 11. phone width, both themes ───────────── */
for (const scheme of ['light', 'dark']) {
  const { ctx, page, errs } = await fresh({
    viewport: { width: 390, height: 844 }, colorScheme: scheme, tab: 'num' });
  await setNums(page, SAMPLE);
  const over = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(`11.1 ${scheme}: no sideways scroll on a phone`, over <= 1, 'overflow ' + over);
  ok(`11.2 ${scheme}: the headline number is visible`, await page.locator('#k-cost').isVisible());
  ok(`11.3 ${scheme}: the sentence card is visible`, await page.locator('#sayit').isVisible());
  ok(`11.4 ${scheme}: the body has a real background`,
     (await page.evaluate(() => getComputedStyle(document.body).backgroundColor))
       !== 'rgba(0, 0, 0, 0)');
  eq(`11.5 ${scheme}: no console errors`, errs.length, 0, errs.join(' | '));
  await ctx.close();
}

/* ───────────── 12. nothing leaves the page ───────────── */
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const out = [];
  page.on('request', r => { if (!r.url().startsWith('file://')) out.push(r.url()); });
  await page.goto(URL);
  await page.locator('#t-num').click();
  await setNums(page, SAMPLE);
  await page.locator('#t-tenant').click();
  await page.locator('#chips button').first().click();
  eq('12.1 no network request of any kind', out.length, 0, out.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
