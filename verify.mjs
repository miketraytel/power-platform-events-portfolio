#!/usr/bin/env node
// Playwright verification of dist/index.html (mandatory before presenting).
// Clicks through every screen, exercises both ribbon dialogs (validation +
// docgen) on a failing AND a passing record, checks the PDF/DOCX downloads,
// captures screenshots, and fails on any console error or page error.

import { chromium } from 'playwright';
import { mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist', 'index.html');
// Screenshots land in an untracked output dir so a verify run never dirties
// the git tree; the tracked screenshots/ gallery is refreshed from here
// deliberately (copy the shots you want to publish).
const SHOTS = join(ROOT, 'verify-output');
const DL = join(ROOT, 'verify-output', 'downloads');
mkdirSync(SHOTS, { recursive: true });
mkdirSync(DL, { recursive: true });

const errors = [];
const checks = [];
function check(name, ok, extra) {
  checks.push({ name, ok, extra });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  (' + extra + ')' : ''}`);
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));

async function shot(name) {
  await page.screenshot({ path: join(SHOTS, name + '.png'), fullPage: false });
}

try {
  /* 1 - grid */
  await page.goto(pathToFileURL(DIST).href);
  await page.waitForSelector('.app-root');
  await page.waitForSelector('.data-grid tbody tr');
  const rowCount = await page.locator('.data-grid tbody tr').count();
  check('events grid renders 5 rows', rowCount === 5, String(rowCount));
  const topIconCount = await page.locator('.top-icon, .copilot-pill').count();
  check('decorative top-bar buttons removed (+/gear/?/Copilot)', topIconCount === 0, String(topIconCount));
  const showAsCount = await page.locator('.gcmd:has-text("Show As"), .gcmd:has-text("Show Chart")').count();
  check('Show As / Show Chart buttons removed from grid command row', showAsCount === 0, String(showAsCount));
  await shot('01-events-grid');

  /* 2 - failing record: form + tabs */
  await page.click('text=FinTech Leaders Roundtable');
  await page.waitForSelector('[data-el="headname"]:has-text("FinTech")');
  await shot('02-form-event-basics');

  await page.click('.tab-btn[data-tab="tab_EventInvestment"]');
  await page.waitForSelector('.panel-budget tbody tr');
  const budgetRows = await page.locator('.panel-budget tbody tr').count();
  check('budget panel renders 3 fixed buckets', budgetRows === 3, String(budgetRows));
  await shot('03-form-investment-budget');

  await page.click('.tab-btn[data-tab="tab_EventTeam"]');
  await page.waitForSelector('.contact-card');
  const counterCount = await page.locator('.counter-card').count();
  check('team widget shows 2 counters (Total + Attending)', counterCount === 2, String(counterCount));
  const notSelected = await page.locator('.contact-name.not-selected').count();
  check('leadership shows unfilled roles on gap record', notSelected >= 1, String(notSelected));
  // cross-web-resource toggle
  await page.click('.panel-leader .info-icon');
  const helpVisible = await page.locator('[data-control="WebResource_tab_EventTeam_LeadershipHelpNote"]:not([hidden])').count();
  check('info icon toggles sibling help web resource', helpVisible === 1);
  await shot('04-form-team-leadership');

  await page.click('.tab-btn[data-tab="tab_Goals"]');
  await page.click('[data-act="toggle-rl"]');
  await page.waitForSelector('.rl-table');
  check('resource-level help matrix toggles open', true);
  await shot('05-form-goals-resource-levels');

  await page.click('.tab-btn[data-tab="tab_QuickOverview"]');
  await shot('06-form-quick-overview');

  /* 3 - validation dialog on the failing record */
  await page.click('.tab-btn[data-tab="tab_EventBasics"]');
  await page.click('[data-cmd="flyout"]');
  await page.click('[data-cmd="precheck"]');
  await page.waitForSelector('.evtval .v-summary');
  const summaryBad = await page.locator('.v-summary-bad').count();
  check('validation shows missing requirements on gap record', summaryBad === 1);
  const fixCount = await page.locator('.vi-fix').count();
  check('fix buttons present on failed items', fixCount > 3, String(fixCount));
  await shot('07-validation-gaps');

  // PDF download
  const [pdf] = await Promise.all([
    page.waitForEvent('download'),
    page.click('[data-act="pdf"]')
  ]);
  const pdfPath = join(DL, 'gap-analysis.pdf');
  await pdf.saveAs(pdfPath);
  check('gap-analysis PDF downloads', existsSync(pdfPath) && statSync(pdfPath).size > 3000, statSync(pdfPath).size + ' bytes');

  // Fix round trip
  await page.click('.vi-fix >> nth=0');
  await page.waitForSelector('.field-row.flash', { timeout: 4000 });
  check('Fix button navigates back to the offending control', true);
  await shot('08-fix-navigation-landed');

  /* 3b - Quick Create: budget line on the gap record */
  await page.click('.tab-btn[data-tab="tab_EventInvestment"]');
  const emptyBefore = await page.locator('[data-control="subgrid_budgets"] .subgrid-empty').count();
  check('budgets subgrid empty before quick create', emptyBefore === 1);
  await page.click('[data-control="subgrid_budgets"] [data-qc]');
  await page.waitForSelector('.qc-panel .qc-title:has-text("Budget Line")');
  const dollarCount = await page.locator('.qc-panel .qc-money').count();
  check('$ prefix removed from Quick Create money fields', dollarCount === 0, String(dollarCount));
  const qcWidths = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('.qc-panel .qc-input')).map((el) => Math.round(el.getBoundingClientRect().width));
  });
  const widthsEqual = qcWidths.length > 1 && qcWidths.every((w) => w === qcWidths[0]);
  check('all Quick Create fields render the same width', widthsEqual, qcWidths.join(', '));
  await shot('08b-quick-create-budget');
  await page.selectOption('.qc-panel select[data-field="_evt_budgetcategoryid_value"]', { index: 1 });
  await page.selectOption('.qc-panel select[data-field="_evt_budgettypeid_value"]', { index: 1 });
  await page.fill('.qc-panel input[data-field="evt_totalestimatedamount"]', '5000');
  await page.fill('.qc-panel input[data-field="evt_totalactualamountpostevent"]', '4500');
  await page.click('.qc-panel [data-act="save"]');
  await page.waitForSelector('[data-control="subgrid_budgets"] tbody tr', { timeout: 8000 });
  const qcRows = await page.locator('[data-control="subgrid_budgets"] tbody tr').count();
  check('quick create adds budget line to subgrid', qcRows === 1, String(qcRows));
  await page.waitForSelector('.panel-budget tfoot');
  const totalCell = await page.locator('.panel-budget tfoot .value-container').nth(1).textContent();
  check('budget rollup re-tallies after quick create', totalCell.includes('5,000.00'), totalCell.trim());
  await shot('08c-budget-after-quick-create');

  /* 3c - Quick Create: team member with demand-owner flag (flow simulation) */
  await page.click('.tab-btn[data-tab="tab_EventTeam"]');
  await page.click('[data-control="subgrid_team"] [data-qc]');
  await page.waitForSelector('.qc-panel .qc-title:has-text("Event Team Member")');
  await page.selectOption('.qc-panel select[data-field="_evt_directoryuserid_value"]', { index: 2 });
  await page.check('.qc-panel input[data-field="evt_demandowner"]');
  await page.check('.qc-panel input[data-field="evt_attendingevent"]');
  await page.click('.qc-panel [data-act="save"]');
  await page.waitForTimeout(1500);
  const notSelectedAfter = await page.locator('.contact-name.not-selected').count();
  check('leadership strip fills after team-member quick create (flow simulated)', notSelectedAfter === 1, String(notSelectedAfter));
  await shot('08d-leadership-after-quick-create');

  /* 3d - validation reacts: missing count drops from 10 to 8 */
  await page.click('[data-cmd="flyout"]');
  await page.click('[data-cmd="precheck"]');
  await page.waitForSelector('.evtval .v-summary');
  const summaryText = await page.locator('.evtval .v-summary').textContent();
  check('validation reacts to quick-created records (10 -> 8 missing)', summaryText.includes('8 of'), summaryText.trim());
  await shot('08e-validation-after-quick-create');
  await page.click('[data-act="close"]');

  /* 4 - passing record: validation all green, then submit (inside flyout) */
  await page.goto(pathToFileURL(DIST).href + '#/events');
  await page.click('text=Contoso Innovation Summit 2026');
  await page.waitForSelector('[data-el="headname"]:has-text("Summit")');
  await page.click('[data-cmd="flyout"]');
  await page.click('[data-cmd="precheck"]');
  await page.waitForSelector('.evtval .v-summary');
  const summaryOk = await page.locator('.v-summary-ok').count();
  check('validation all-green on complete record', summaryOk === 1);
  await shot('09-validation-all-green');
  await page.click('[data-act="close"]');

  await page.click('[data-cmd="flyout"]');
  await page.click('[data-cmd="submit"]');
  await page.waitForSelector('.evtval .v-summary-ok');
  const confirmEnabled = await page.locator('[data-act="confirm"]:not([disabled])').count();
  check('submit mode: Confirm enabled when all pass', confirmEnabled === 1);
  await shot('10-submit-mode');
  await page.click('[data-act="confirm"]');
  await page.waitForSelector('[data-el="headstatus"]:has-text("Pending Marketing Manager Approval")', { timeout: 5000 });
  check('confirm submission flips status to Pending Marketing Manager Approval', true);
  await page.click('[data-cmd="flyout"]');
  const submitDisabled = await page.locator('[data-cmd="submit"][disabled]').count();
  check('Submit command disables after submission (enable rule)', submitDisabled === 1);
  await page.keyboard.press('Escape');
  await page.click('body');
  await shot('11-submitted-pending-approval');

  /* 5 - docgen */
  const [docx] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.click('[data-cmd="summary"]')
  ]);
  const docxPath = join(DL, docx.suggestedFilename());
  await docx.saveAs(docxPath);
  check('event summary DOCX downloads', existsSync(docxPath) && statSync(docxPath).size > 5000, docx.suggestedFilename() + ', ' + statSync(docxPath).size + ' bytes');
  await page.waitForSelector('.evtsum .sum-success:not(.sum-hidden)', { timeout: 10000 });
  check('docgen success card shown', true);
  await shot('12-docgen-success');
  await page.waitForTimeout(2300); // dialog auto-closes

  /* 6 - roles screen: now a plain nav item at the bottom of the Events area
     (no area switch needed - Roles & Permissions and About live alongside
     Marketing Events / Budgets / Notifications / Feedback Board). */
  await page.click('.nav-item[data-nav="roles"]');
  const rolesLabel = (await page.locator('.nav-item[data-nav="roles"] span').textContent()).trim();
  check('roles nav item renamed to "Roles & Permissions" and moved into Events area', rolesLabel === 'Roles & Permissions', rolesLabel);
  const frame = page.frameLocator('.roles-frame');
  await frame.locator('text=My Permissions').first().waitFor({ timeout: 8000 });
  const badgeCount = await frame.locator('.tier-badge').count();
  check('roles viz interactive inside iframe', badgeCount > 10, badgeCount + ' badges');
  await shot('13-security-roles');

  /* 7 - remaining screens, all within the Events area except Dictionaries */
  await page.click('.nav-item[data-nav="about"]');
  await page.waitForSelector('text=Integrity note');
  await shot('14-about');
  await page.click('.nav-item[data-nav="budgets"]');
  await page.waitForSelector('.data-grid tbody tr');
  await shot('15-budgets-grid');
  await page.click('.nav-item[data-nav="feedback"]');
  await page.waitForSelector('.fb-board');
  const fbOk = await page.evaluate(() => {
    const cols = document.querySelectorAll('.fb-board .fb-col');
    const cards = document.querySelectorAll('.fb-board .fb-card');
    return cols.length === 6 && cards.length >= 8;
  });
  check('feedback board renders 6 kanban lanes with cards', fbOk === true);
  await shot('16-feedback-board');
  await page.click('.area-switcher .as-btn');
  await page.click('.am-item[data-area="dictionaries"]');
  await page.waitForSelector('.nav-item[data-nav="dict-evt_budgettype"]');
  await page.click('.nav-item[data-nav="dict-evt_budgettype"]');
  await page.waitForSelector('.data-grid tbody tr');
  await shot('17-dictionary');

  /* view selector dropdown (live parity) */
  await page.click('.area-switcher .as-btn');
  await page.click('.am-item[data-area="events"]');
  await page.click('.nav-item[data-nav="events"]');
  await page.waitForSelector('[data-el="viewbtn"]');
  await page.click('[data-el="viewbtn"]');
  await page.waitForSelector('.vm-item[data-view="pending"]');
  await shot('18-view-selector');
  await page.click('.vm-item[data-view="pending"]');
  await page.waitForSelector('.grid-count');
  const pendingRows = await page.locator('.data-grid tbody tr').count();
  check('pending-approval view filters (summit submitted + forum)', pendingRows === 2, String(pendingRows));
  await shot('19-pending-view');

  /* calendar view ("8. All Events Calendar"): real event bars, real paging */
  await page.click('[data-el="viewbtn"]');
  await page.click('.vm-item[data-view="calendar"]');
  await page.waitForSelector('.cal-card');
  await page.waitForSelector('.cal-title:has-text("September 2026")');
  const septBars = await page.locator('.cal-bar').count();
  check('calendar renders September 2026 with real event bars (Summit/DevDays/Forum)', septBars >= 3, septBars + ' bars');
  await shot('20-calendar-september');
  await page.click('[data-cal="next"]');
  await page.waitForSelector('.cal-title:has-text("October 2026")');
  const octBars = await page.locator('.cal-bar').count();
  check('calendar Next pages a real month forward (October: Roundtable)', octBars >= 1, octBars + ' bars');
  await shot('21-calendar-october');
  await page.click('[data-cal="today"]');
  await page.waitForSelector('.cal-title:has-text("September 2026")');
  check('calendar Today returns to the reference month', true);

} catch (e) {
  errors.push('script: ' + e.message);
  await shot('99-failure-state');
} finally {
  await browser.close();
}

const failed = checks.filter((c) => !c.ok);
console.log('\n=== VERIFY SUMMARY ===');
console.log(`checks: ${checks.length - failed.length}/${checks.length} passed`);
if (errors.length) {
  console.log(`errors (${errors.length}):`);
  errors.slice(0, 15).forEach((e) => console.log('  ' + e));
}
if (failed.length || errors.length) process.exit(1);
console.log('ALL GREEN');
