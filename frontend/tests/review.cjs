// Optional local browser regression checks. See docs/REVIEW.md for prerequisites.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const base = process.env.STUDIO_URL || 'http://127.0.0.1:5196/';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname))
  throw Error('Use a local preview');

async function verify() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 778, height: 782 } });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.setDefaultTimeout(9000);
    async function open(view) {
      await page.goto(new URL('?view=' + view, base).href);
      await page.locator('main').first().waitFor();
    }
    const button = (name) => page.getByRole('button', { name, exact: true }).first();
    await open('research');
    await page.getByLabel('Search research').fill('data flow');
    await page.getByText('How your data moves').click();
    await page.getByText('Where your data goes').first().waitFor();
    await page.reload();
    await page.getByText('Where your data goes').first().waitFor();
    await button('← Dashboard').click();
    await page.getByText('Your preparation dashboard').waitFor();
    console.log('PASS research deep link, reload and dashboard');

    await open('assessments');
    await page.getByText(/306 matches/).waitFor();
    await page.getByLabel('All types').selectOption('Coding');
    const skills = await page.getByLabel('All skills').locator('option').allTextContents();
    assert(!skills.some((s) => s.startsWith('Ages')));
    assert.equal(
      skills.slice(1).reduce((n, s) => n + Number(s.match(/[(]([0-9]+)[)]/)[1]), 0),
      22,
    );
    await page.getByLabel('All skills').selectOption('Arrays and sorting');
    await button('Preview').click();
    const rect = await page.locator('dialog').boundingBox();
    assert(Math.abs(rect.y * 2 + rect.height - 782) < 2);
    await button('Close').click();
    await button('Add').click();
    await page.getByText('Draft assessment (1/25)', { exact: false }).waitFor();
    console.log('PASS filter counts, preview alignment and draft');

    await open('questions&page=aptitude');
    await page.getByLabel('Filter by topic').selectOption('Ages');
    await button('Configure timed test →').click();
    await page.waitForURL(/view=tests/);
    await page.reload();
    const topic = page.locator('main form select').first();
    assert.equal(await topic.inputValue(), 'Ages');
    const [room] = await Promise.all([
      page.waitForEvent('popup'),
      button('Prepare test →').click(),
    ]);
    await room.getByRole('button', { name: 'Start test' }).click();
    await room.getByText('Flag for review').waitFor();
    await room.close();
    console.log('PASS aptitude topic carried into timed setup and new tab');

    await open('questions&page=companies-resources');
    for (const company of ['TCS', 'Infosys']) {
      await page.getByLabel('Find resources').fill(company);
      const [file] = await Promise.all([
        page.waitForEvent('download'),
        button('Download workbook').click(),
      ]);
      assert.match(file.suggestedFilename(), new RegExp(company + '.*pdf$', 'i'));
      assert.equal(await file.failure(), null);
    }
    console.log('PASS company workbook downloads');

    await open('setup');
    for (const name of ['Next: Format', 'Next: Voice', 'Next: Resume', 'Use Sample Resume'])
      await button(name).click();
    await page.getByText('Aarav Sharma', { exact: true }).first().waitFor();
    await button('Upload file').click();
    await page
      .locator('input[type=file]')
      .setInputFiles({
        name: 'broken.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        buffer: Buffer.from('invalid DOCX test'),
      });
    await page.getByText(/Upload failed/).waitFor();
    assert(!(await button('Device check').isEnabled()));
    await page.reload();
    await page.getByText(/Upload failed/).waitFor();
    assert(!(await button('Device check').isEnabled()));
    await page.getByRole('button', { name: /Keep previous resume/ }).click();
    assert(await button('Device check').isEnabled());
    await button('Device check').click();
    assert.equal(await page.locator('dialog li').count(), 6);
    console.log('PASS invalid replacement blocked, explicit recovery and rules');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
verify().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
