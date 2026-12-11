import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const FIXTURE = fileURLToPath(new URL('./fixtures/full-backup.json', import.meta.url));
const MAIN = 'gmoResumeManager.v2';

const content = (d: any) => ({
  profile: d.profile, experience: d.experience, education: d.education,
  certifications: d.certifications, projects: d.projects, skills: d.skills
});

/* EMEA on screen, sync off, US and GCC with their own text; GCC has another phone. */
async function prepare(page: Page, seed = true): Promise<any> {
  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8')).data;
  fixture.settings.region = 'emea';
  fixture.settings.syncRegions = false;
  const base = JSON.parse(JSON.stringify(content(fixture)));
  const gcc = JSON.parse(JSON.stringify(base));
  gcc.profile.phone = '+971 50 000 0000';
  gcc.profile.nationality = 'German';
  gcc.profile.workAuth = 'Requires employer-sponsored visa';
  gcc.profile.availability = '3 months';
  fixture.regions = { emea: base, us: JSON.parse(JSON.stringify(base)), gcc };
  await page.addInitScript(
    ([data, doSeed]) => {
      window.localStorage.setItem('gmoResumeManager.ui.v1', JSON.stringify({ section: 'profile', scrolls: {}, tourSeen: true }));
      if (doSeed && !window.localStorage.getItem('gmoResumeManager.v2')) {
        window.localStorage.setItem('gmoResumeManager.v2', JSON.stringify(data));
      }
      Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true, writable: true });
    },
    [fixture, seed] as const
  );
  return fixture;
}

async function stored(page: Page): Promise<any> {
  return page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) || 'null'), MAIN);
}

async function download(page: Page, trigger: () => Promise<void>) {
  const pending = page.waitForEvent('download', { timeout: 10_000 });
  await trigger();
  const file = await pending;
  const path = join(await mkdtemp(join(tmpdir(), 'gmo-220-')), file.suggestedFilename());
  await file.saveAs(path);
  return { name: file.suggestedFilename(), path };
}

async function openExport(page: Page) {
  await page.locator('#tabs [data-tab="settings"]').click();
  const sub = page.locator('[data-subtab="settings"][data-value="export"]');
  if (await sub.count()) await sub.click();
  else await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.locator('[data-action="export-download"]')).toBeVisible();
}

test('export name, .json copy offer and byte-identical region round trip', async ({ page }) => {
  await prepare(page);
  await page.goto('/');
  await openExport(page);

  const pdf = await download(page, () => page.locator('[data-action="export-download"]').click());
  expect(pdf.name).toMatch(/^resume_My-resume_EMEA_\d{2}\.[A-Z][a-z]{2}_\d{2}\.\d{2}\.\d{2}\.pdf$/);

  await expect(page.locator('#choice-dialog')).toBeVisible();
  const json = await download(page, () => page.locator('#choice-dialog [data-choice="0"]').click());
  expect(json.name).toBe(pdf.name.replace(/\.pdf$/, '.json'));
  const record = JSON.parse(await readFile(json.path, 'utf8'));
  expect(record.kind).toBe('region');
  expect(record.region).toBe('emea');
  expect(Object.keys(record.data.regions)).toEqual(['emea']);
  const before = content(await stored(page));
  expect(content(record.data)).toEqual(before);

  /* Change two fields, then load the file back: option 1 restores EMEA exactly. */
  await page.locator('#tabs [data-tab="profile"]').click();
  await page.locator('[data-path="profile.phone"]').fill('+1 000');
  await page.locator('[data-path="profile.headline"]').fill('changed');
  await page.locator('#file-input').setInputFiles(json.path);
  await expect(page.locator('#choice-dialog')).toBeVisible();
  await page.locator('#choice-dialog [data-choice="0"]').click();
  await expect(page.locator('[data-path="profile.phone"]')).toHaveValue(before.profile.phone);
  const after = await stored(page);
  expect(JSON.stringify(content(after))).toBe(JSON.stringify(before));
  expect(after.regions.gcc.profile.phone).toBe('+971 50 000 0000');
});

test('a region .json on an empty device becomes the only profile', async ({ page, browser }) => {
  await prepare(page);
  await page.goto('/');
  await openExport(page);
  await download(page, () => page.locator('[data-action="export-download"]').click());
  const json = await download(page, () => page.locator('#choice-dialog [data-choice="0"]').click());
  const record = JSON.parse(await readFile(json.path, 'utf8'));

  const fresh = await browser.newPage();
  await prepare(fresh, false);
  await fresh.goto('/');
  await fresh.locator('#file-input').setInputFiles(json.path);
  await expect(fresh.locator('#choice-dialog')).toHaveCount(0);
  await expect(fresh.locator('[data-path="profile.phone"]')).toHaveValue(record.data.profile.phone);
  expect(JSON.stringify(content(await stored(fresh)))).toBe(JSON.stringify(content(record.data)));
  await fresh.close();
});

test('ignore hides a region note until a value changes; score notes say what they cost', async ({ page }) => {
  await prepare(page);
  await page.goto('/');
  const phoneBox = page.locator('.field', { has: page.locator('[data-path="profile.phone"]') });
  const note = phoneBox.locator('.field-region');
  await expect(note).toContainText('GCC has');
  await expect(note).toContainText('Does not affect the EMEA screening score');
  await note.locator('[data-action="ignore-note"]').click();
  await expect(note).toHaveCount(0);
  await page.reload();
  await expect(phoneBox.locator('.field-region')).toHaveCount(0);
  await page.locator('[data-path="profile.phone"]').fill('+44 1');
  await expect(phoneBox.locator('.field-region')).toContainText('GCC');

  /* GCC: a required field left empty costs points, and says so even when ignored. */
  await page.locator('#region-btn').click();
  await page.locator('[data-region="gcc"]').click();
  await page.locator('[data-path="profile.nationality"]').fill('');
  const natBox = page.locator('.field', { has: page.locator('[data-path="profile.nationality"]') });
  await expect(natBox.locator('.field-region')).toContainText('Regional fit −25');
  await natBox.locator('[data-action="ignore-note"]').click();
  await expect(natBox.locator('.field-region')).toContainText('Ignored. Affects the GCC screening score');
});

test('sync a field to chosen regions and a whole entry by its id', async ({ page }) => {
  await prepare(page);
  await page.goto('/');
  await page.locator('[data-path="profile.phone"]').fill('+49 152 1');
  const phoneBox = page.locator('.field', { has: page.locator('[data-path="profile.phone"]') });
  await phoneBox.locator('.sync-btn').click();
  const menu = page.locator('#sync-menu');
  await expect(menu).toBeVisible();
  await menu.locator('[data-sync-all]').uncheck();
  await menu.locator('[data-sync-region="gcc"]').check();
  await menu.locator('[data-sync-apply]').click();
  await expect.poll(async () => (await stored(page)).regions.gcc.profile.phone).toBe('+49 152 1');
  let s = await stored(page);
  expect(s.regions.us.profile.phone).not.toBe('+49 152 1');

  await page.locator('#tabs [data-tab="experience"]').click();
  const firstTitle = page.locator('[data-path="experience.0.role"]');
  await firstTitle.fill('Synced title');
  await page.locator('.card').first().locator('.sync-entry').click();
  await menu.locator('[data-sync-all]').uncheck();
  await menu.locator('[data-sync-region="us"]').check();
  await menu.locator('[data-sync-apply]').click();
  await expect.poll(async () => (await stored(page)).regions.us.experience[0].role).toBe('Synced title');
  s = await stored(page);
  const id = s.experience[0].id;
  expect(s.regions.us.experience.find((e: any) => e.id === id)).toEqual(s.experience[0]);
  expect(s.regions.gcc.experience.find((e: any) => e.id === id).role).not.toBe('Synced title');
});
