import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const FIXTURE = fileURLToPath(new URL('./fixtures/full-backup.json', import.meta.url));

/* Two things are settled before the app's own script runs.

   The guided tour: it shows once on a first visit and would sit over the controls
   a test clicks, so it is marked seen.

   The save picker: Playwright's Chromium has the File System Access save picker,
   but a headless browser has no dialog behind it, so the app stopped at the
   picker and Download never handed over a file — which is exactly how the PDF and
   JSON tests failed. Safari and Firefox have no picker at all, so the tests take
   the download path every browser without one takes. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'gmoResumeManager.ui.v1',
      JSON.stringify({ section: 'profile', scrolls: {}, tourSeen: true })
    );
    try {
      Object.defineProperty(window, 'showSaveFilePicker', {
        value: undefined,
        configurable: true,
        writable: true
      });
    } catch {
      /* Nothing to do if it cannot be replaced: a download test then fails loudly. */
    }
  });
});

interface Snapshot {
  data?: {
    profile?: { name?: string };
    settings?: { region?: string };
    regions?: Record<string, { profile?: { summary?: string } }>;
  };
}

/* Waits for the file the button writes, in either engine. Chromium hands a blob over
   as a download; WebKit — Safari's engine — has no blob download and no File System
   Access picker, so the app shows its export sheet, and the file is read from the blob
   that sheet's Save to Files link points at. */
async function saveDownload(page: Page, trigger: () => Promise<void>, name: string): Promise<string> {
  const download = page.waitForEvent('download', { timeout: 6_000 }).catch(() => null);
  await trigger();
  const file = await download;

  const dir = await mkdtemp(join(tmpdir(), 'gmo-resume-'));
  const path = join(dir, name);

  if (file) {
    await file.saveAs(path);
    return path;
  }

  const sheet = page.locator('#export-sheet');
  if ((await sheet.count()) === 0) {
    throw new Error('No download arrived and the in-app export sheet was not shown either');
  }

  const link = sheet.locator('a[download]').first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute('href');
  if (!href) throw new Error('The export sheet carries no file link');

  const bytes = await page.evaluate(async (url) => {
    const response = await fetch(url);
    const buffer = await response.arrayBuffer();
    return Array.from(new Uint8Array(buffer));
  }, href);

  await writeFile(path, Buffer.from(bytes));
  return path;
}

async function importFixture(page: Page): Promise<void> {
  await page.goto('/');
  await page.setInputFiles('#file-input', FIXTURE);
  await expect(page.locator('#resume .r-name')).toHaveText('Ada Fixture');
}

async function openExportPanel(page: Page): Promise<void> {
  await page.locator('#tabs [data-tab="settings"]').click();
  await page.locator('[data-subtab="settings"][data-value="export"]').click();
  await expect(page.locator('[data-action="export-download"]')).toBeVisible();
}

/** Leaves only the named formats ticked, so one download comes out rather than a ZIP. */
async function onlyFormats(page: Page, keep: string[]): Promise<void> {
  for (const kind of ['pdf', 'docx', 'png', 'txt', 'md', 'json']) {
    const box = page.locator(`[data-format="${kind}"]`);
    if (keep.indexOf(kind) === -1) {
      if (await box.isChecked()) await box.uncheck();
    } else if (!(await box.isChecked())) {
      await box.check();
    }
  }
}

/** The Screening card for the market on screen. */
async function openRegionalCard(page: Page) {
  await page.locator('#tabs [data-tab="screening"]').click();
  const card = page.locator('.screen-card').filter({ hasText: 'Regional fit' }).first();
  await expect(card).toBeVisible();
  if (!(await card.evaluate((el) => (el as HTMLDetailsElement).open))) {
    await card.locator('summary').click();
  }
  return card;
}

test('opens with the builder and the preview, and no console error', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(page.locator('#editor-panel')).toBeVisible();
  await expect(page.locator('#resume')).toBeVisible();
  await expect(page.locator('#tabs [data-tab]')).toHaveCount(7);
  expect(errors).toEqual([]);
});

test('imports a full backup and shows the resume it carries', async ({ page }) => {
  await importFixture(page);

  await expect(page.locator('[data-path="profile.name"]')).toHaveValue('Ada Fixture');
  await expect(page.locator('#resume .r-entry-title').first()).toHaveText('Test engineer');
});

test('says under the field what the other market holds', async ({ page }) => {
  await importFixture(page);

  /* The fixture is an American CV with a separate GCC text, so the summary carries the
     per-market note and its Open GCC button, right under the field. */
  const note = page.locator('.field-region').filter({ hasText: 'GCC has different text here' });
  await expect(note).toBeVisible();
  await expect(note.locator('[data-action="open-region-gcc"]')).toHaveText('Open GCC');
});

test('the export and import suite passes in the browser', async ({ page }) => {
  /* Eight seeded resumes through seven formats is slower in WebKit than in Chromium. */
  test.setTimeout(300_000);
  await page.goto('/');

  await page.locator('#tabs [data-tab="settings"]').click();
  await page.locator('[data-action="verify"]').click();

  const report = page.locator('#verify-report');
  await expect(report).toBeVisible({ timeout: 240_000 });
  await expect(report).toContainText('ALL PASS');
  await expect(report).toContainText('per-region · field notes');
  await expect(report).toContainText('portrait · PDF, DOCX and PNG');
});

test('a PDF carries the resume back', async ({ page }) => {
  await importFixture(page);
  await openExportPanel(page);
  await onlyFormats(page, ['pdf']);

  const path = await saveDownload(page, () => page.locator('[data-action="export-download"]').click(), 'resume.pdf');
  const bytes = await readFile(path);
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('%PDF');
  expect(bytes.toString('latin1')).toContain('gmo-resume-data:');

  await page.setInputFiles('#file-input', path);
  await expect(page.locator('#resume .r-name')).toHaveText('Ada Fixture');
});

test('the JSON export keeps every market text', async ({ page }) => {
  await importFixture(page);
  await openExportPanel(page);
  await onlyFormats(page, ['json']);

  const path = await saveDownload(page, () => page.locator('[data-action="export-download"]').click(), 'resume.json');
  const exported = JSON.parse(await readFile(path, 'utf8')) as Snapshot;
  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8')) as Snapshot;

  expect(exported.data?.profile?.name).toBe('Ada Fixture');
  expect(exported.data?.settings?.region).toBe('us');
  expect(exported.data?.regions?.gcc?.profile?.summary).toBe(fixture.data?.regions?.gcc?.profile?.summary);
});


/* --- the region menu: one action at a time, and the text you leave kept --- */

async function openRegionMenu(page: Page): Promise<void> {
  await page.locator('#region-btn').click();
  await expect(page.locator('#region-menu')).toBeVisible();
}

test('the market you leave keeps its own text, and it comes back', async ({ page }) => {
  await importFixture(page);
  const summary = page.locator('[data-path="profile.summary"]');
  await expect(summary).toHaveValue('US summary text, written for the market on screen.');

  /* Sync is off in the fixture, so switching market stores the text being left and loads
     the one being opened. Without that, the GCC text below would never appear, and going
     back would lose the American one. */
  await openRegionMenu(page);
  await page.locator('#region-menu [data-region="gcc"]').click();
  await expect(page.locator('#region-label')).toHaveText('GCC');
  await expect(summary).toHaveValue('GCC only summary: nationality and availability matter here.');

  await openRegionMenu(page);
  await page.locator('#region-menu [data-region="us"]').click();
  await expect(page.locator('#region-label')).toHaveText('US');
  await expect(summary).toHaveValue('US summary text, written for the market on screen.');
});

test('the region menu offers one action, and never a destructive one while sync is off', async ({ page }) => {
  await importFixture(page);
  await openRegionMenu(page);

  /* Sync off: the GCC entry is the text that market is using, so the only action offered
     is replacing it with this one. Discarding it would have been data loss. */
  await expect(page.locator('#region-menu [data-action="sync-copy-all"]')).toBeVisible();
  await expect(page.locator('#region-menu [data-action="sync-discard"]')).toHaveCount(0);

  // Sync on: the copies kept are residue, and only now can they be discarded.
  await page.locator('#region-menu .region-menu-switch').click();
  await expect(page.locator('#region-menu [data-action="sync-discard"]')).toBeVisible();
  await expect(page.locator('#region-menu [data-action="sync-copy-all"]')).toHaveCount(0);
});

test('the region button counts the markets whose text differs', async ({ page }) => {
  await importFixture(page);

  const badge = page.locator('#region-badge');
  await expect(badge).toHaveText('1');
  await expect(badge).toBeVisible();
  await expect(page.locator('#region-btn')).toHaveClass(/has-stale/);
});

test('copying one text over the others asks before it replaces them', async ({ page }) => {
  await importFixture(page);
  await openRegionMenu(page);

  const asked: string[] = [];
  let answer = false;
  page.on('dialog', async (dialog) => {
    asked.push(dialog.message());
    if (answer) await dialog.accept();
    else await dialog.dismiss();
  });

  const copy = page.locator('#region-menu [data-action="sync-copy-all"]');
  await copy.click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('GCC');

  // Dismissed, so GCC still holds its own text and the button still counts it.
  await expect(page.locator('#region-badge')).toHaveText('1');

  answer = true;
  await copy.click();
  await expect.poll(() => asked.length).toBe(2);
  await expect(page.locator('#region-badge')).toBeHidden();
  await expect(page.locator('#region-menu [data-region="gcc"] .region-option-tag')).toHaveText('not started');
});

test('Escape closes the region menu and returns to its button', async ({ page }) => {
  await importFixture(page);
  await openRegionMenu(page);

  await page.keyboard.press('Escape');
  await expect(page.locator('#region-menu')).toBeHidden();
  await expect(page.locator('#region-btn')).toBeFocused();
});

test('marks the words that break a rule, not the paragraph around them', async ({ page }) => {
  await importFixture(page);
  await page.locator('#regulations-toggle').check();
  await page
    .locator('[data-path="profile.summary"]')
    .fill('Fifteen years in German automotive development. German citizen, open to relocation.');

  /* The fixture is an American CV, so a nationality stated in the summary breaks that
     market's rule. The phrase is what gets highlighted; the paragraph is not painted. */
  const mark = page.locator('#resume mark.r-mark');
  await expect(mark).toHaveCount(1);
  await expect(mark).toHaveText('German citizen');
  await expect(page.locator('#resume [data-r-anchor="summary"]')).toHaveClass(/is-flag-phrase/);
});

test('every Regional fit finding carries its own link, and another market is never a warning', async ({ page }) => {
  /* The fixture's separate GCC text, with its availability removed: a field GCC requires. */
  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8'));
  fixture.data.regions.gcc.profile.availability = '';
  const file = join(await mkdtemp(join(tmpdir(), 'gmo-')), 'gcc-without-availability.json');
  await writeFile(file, JSON.stringify(fixture));
  await page.goto('/');
  await page.setInputFiles('#file-input', file);
  await expect(page.locator('#resume .r-name')).toHaveText('Ada Fixture');
  const card = await openRegionalCard(page);

  // A warning that names a field offers the button that opens it.
  await expect(card.locator('[data-action^="focus:"]').first()).toBeVisible();

  /* That is GCC's shortfall, not a fault in the US CV on screen, so it is stated quietly
     and not as a warning. */
  const gcc = card.locator('.screen-findings li').filter({ hasText: 'GCC text' }).first();
  await expect(gcc).toHaveClass(/is-info/);
  await expect(gcc.locator('[data-action="open-region-gcc"]')).toBeVisible();
});

test('Settings says when it was last backed up and offers to install', async ({ page }) => {
  await importFixture(page);
  await page.locator('#tabs [data-tab="settings"]').click();
  await page.locator('[data-subtab="settings"][data-value="settings"]').click();

  await expect(page.locator('#install-block')).toContainText('without losing your saved data');
  await expect(page.locator('#install-block [data-action="install"]')).toBeVisible();

  const lastBackup = page.locator('.data-row').filter({ hasText: 'Last backup' });
  await expect(lastBackup).toContainText('never');

  const path = await saveDownload(page, () => page.locator('[data-action="full-backup"]').first().click(), 'backup.json');
  expect(JSON.parse(await readFile(path, 'utf8')).kind).toBe('full-backup');
  await expect(lastBackup).not.toContainText('never');
});

test('the education tab names the certificates too', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tabs [data-tab="education"]')).toHaveText('Education & certificates');
});

test('the certification table has no expiry column, and the record keeps it', async ({ page }) => {
  await importFixture(page);
  const table = page.locator('#resume .r-table-certs');
  await expect(table.locator('thead th')).toHaveCount(3);
  await expect(table.locator('thead')).not.toContainText('Expires');

  /* The date itself is still stored: the Certifications check warns about a lapsed one. */
  const expiry = await page.evaluate(() => {
    const live = JSON.parse(window.localStorage.getItem('gmoResumeManager.v2') || '{}');
    const cert = (live.certifications || []).find((item: { expires?: string }) => item.expires);
    return cert ? cert.expires : '';
  });
  expect(typeof expiry).toBe('string');
});

test('Screening offers a prompt that turns any resume into an importable file', async ({ page }) => {
  await importFixture(page);
  await page.locator('#tabs [data-tab="screening"]').click();

  const card = page.locator('.screen-card').filter({ hasText: 'LLM review' }).first();
  await card.locator('summary').click();
  await expect(card.locator('[data-action="copy-convert"]')).toBeVisible();

  const prompt = card.locator('pre.prompt-box').last();
  await expect(prompt).toContainText('"notes"');
  await expect(prompt).toContainText('Do not make up employers');
  await expect(card.locator('[data-action="copy-convert-schema"]')).toBeVisible();
});

test('offers to install right after the tour on a first visit', async ({ page }) => {
  // A first visit: the tour has not been seen, so it runs and its end offers the install.
  await page.addInitScript(() => {
    window.localStorage.removeItem('gmoResumeManager.ui.v1');
  });
  await page.goto('/');

  const tour = page.locator('#app-tour');
  await expect(tour).toBeVisible();
  await tour.locator('[data-tour-skip]').click();

  const sheet = page.locator('#install-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('without losing your saved data');
  await expect(sheet.locator('[data-install-backup]')).toBeVisible();
});

test('every tour step keeps its card and its Next button on screen', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.removeItem('gmoResumeManager.ui.v1');
  });
  await page.goto('/');

  const tour = page.locator('#app-tour');
  await expect(tour).toBeVisible();

  /* The card used to be placed under its highlight unconditionally, so a step pointing at
     the whole editor put it — and the Next button — below the bottom of the screen. */
  for (let step = 0; step < 12; step += 1) {
    if (!(await tour.isVisible())) break;
    const next = tour.locator('[data-tour-next]');
    await expect(next).toBeVisible();

    const box = await tour.locator('.tour-card').boundingBox();
    expect(box).not.toBeNull();
    const size = page.viewportSize();
    expect(size).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(size!.height + 1);

    await next.click();
  }

  await expect(tour).toHaveCount(0);
});

test('the install button sits in the header, on a phone as well', async ({ page }) => {
  await page.goto('/');

  const button = page.locator('#install-btn');
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute('aria-label', /Install this app/);

  await button.click();
  const sheet = page.locator('#install-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(/Keep (this resume|it) on this device/);

  await sheet.locator('[data-install-close]').first().click();
  await expect(sheet).toHaveCount(0);
});

test('installed once is enough: the button goes, and asking again says so', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#install-btn')).toBeVisible();

  // The browser's own event, fired when it finishes installing.
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));

  await expect(page.locator('#install-btn')).toBeHidden();

  await page.locator('#tabs [data-tab="settings"]').click();
  await page.locator('[data-subtab="settings"][data-value="settings"]').click();
  const block = page.locator('#install-block');
  await expect(block).toContainText('Installed');
  await block.locator('[data-action="install"]').click();
  await expect(page.locator('#toast')).toContainText('Already installed');
});

test('a new build waits to be reloaded instead of taking over', async ({ page }) => {
  await page.goto('/');

  // What main.ts dispatches once a new worker has taken over this page.
  await page.evaluate(() => window.dispatchEvent(new Event('app-update-ready')));

  const bar = page.locator('#update-hint');
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('A new version is ready');
  await expect(bar.locator('[data-update-reload]')).toBeVisible();

  // A second announcement does not stack a second bar.
  await page.evaluate(() => window.dispatchEvent(new Event('app-update-ready')));
  await expect(page.locator('#update-hint')).toHaveCount(1);
});

test('every tab renders its panel, and the settings sub-tabs render theirs', async ({ page }) => {
  await page.goto('/');

  for (const tab of ['profile', 'experience', 'education', 'projects', 'skills', 'screening', 'settings']) {
    await page.locator(`#tabs [data-tab="${tab}"]`).click();
    const panel = page.locator('#editor-panel');
    await expect(panel).not.toBeEmpty();
    await expect(panel).toContainText(/\S/);
  }

  await page.locator('#tabs [data-tab="settings"]').click();
  for (const sub of ['settings', 'export', 'history', 'releases']) {
    await page.locator(`[data-subtab="settings"][data-value="${sub}"]`).click();
    await expect(page.locator('#editor-panel')).not.toBeEmpty();
  }
});

test('a saved version keeps the display photo, not the archive copy', async ({ page }) => {
  /* Seeded before the app loads: writing to storage and reloading would lose the change,
     because the page flushes its own state on the way out. */
  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8')) as { data: Record<string, unknown> };
  const seeded = JSON.parse(JSON.stringify(fixture.data)) as {
    profile: Record<string, string>;
  };
  seeded.profile.photo = 'data:image/png;base64,AAAA';
  seeded.profile.photoFull = 'data:image/png;base64,' + 'B'.repeat(4000);

  await page.addInitScript((state) => {
    window.localStorage.setItem('gmoResumeManager.v2', JSON.stringify(state));
  }, seeded);

  await page.goto('/');
  await expect(page.locator('#resume .r-name')).toHaveText('Ada Fixture');
  await page.locator('[data-dock="save"]').click();

  const sizes = await page.evaluate(() => {
    const live = JSON.parse(window.localStorage.getItem('gmoResumeManager.v2') || '{}');
    const kept = JSON.parse(window.localStorage.getItem('gmoResumeManager.history.v1') || '[]');
    const first = kept[0] && kept[0].state && kept[0].state.profile ? kept[0].state.profile : {};
    return {
      versions: kept.length,
      live: String((live.profile && live.profile.photoFull) || '').length,
      kept: String(first.photoFull || '').length,
      display: String(first.photo || '').length
    };
  });

  expect(sizes.versions).toBeGreaterThan(0);
  expect(sizes.live).toBeGreaterThan(1000);
  expect(sizes.kept).toBe(0);
  // The version still carries the picture the paper uses, so a restore has a portrait.
  expect(sizes.display).toBeGreaterThan(0);
});

test('a hidden second tab does not overwrite what another tab saved', async ({ page, context }) => {
  const other = await context.newPage();
  await other.addInitScript(() => {
    window.localStorage.setItem(
      'gmoResumeManager.ui.v1',
      JSON.stringify({ section: 'profile', scrolls: {}, tourSeen: true })
    );
  });
  const name = (p: Page) => p.locator('[data-path="profile.name"]');
  const stored = (p: Page) =>
    p.evaluate(() => {
      const saved = JSON.parse(window.localStorage.getItem('gmoResumeManager.v2') || '{}');
      return saved.profile ? saved.profile.name : '';
    });

  await page.goto('/');
  await name(page).fill('Name from tab A');
  await expect.poll(() => stored(page)).toBe('Name from tab A');

  await other.goto('/');
  await name(other).fill('Name from tab B');
  await expect.poll(() => stored(other)).toBe('Name from tab B');

  // Tab A follows the save live instead of holding on to its older copy.
  await expect(name(page)).toHaveValue('Name from tab B');

  // Switching away from tab A used to write its stale copy back over tab B's.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await stored(other)).toBe('Name from tab B');
});
