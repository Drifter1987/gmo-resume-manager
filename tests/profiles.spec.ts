import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const FIXTURE = fileURLToPath(new URL('./fixtures/full-backup.json', import.meta.url));
const MAIN = 'gmoResumeManager.v2';
const PROFILES = 'gmoResumeManager.profiles.v1';

/* The fixture is seeded once per browser context, so a reload keeps whatever the test
   changed; the save picker is removed so downloads arrive as downloads in every engine. */
async function prepare(page: Page): Promise<void> {
  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8'));
  await page.addInitScript((data) => {
    window.localStorage.setItem(
      'gmoResumeManager.ui.v1',
      JSON.stringify({ section: 'profile', scrolls: {}, tourSeen: true })
    );
    if (!window.localStorage.getItem('gmoResumeManager.v2')) {
      window.localStorage.setItem('gmoResumeManager.v2', JSON.stringify(data));
    }
    try {
      Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true, writable: true });
    } catch {
      /* a download test then fails loudly */
    }
  }, fixture.data);
}

/** Answers the next prompt or confirm with this text (or OK). */
function answerNext(page: Page, text?: string): void {
  page.once('dialog', (dialog) => (text === undefined ? dialog.accept() : dialog.accept(text)));
}

async function openSettings(page: Page): Promise<void> {
  await page.locator('#tabs [data-tab="settings"]').click();
  const sub = page.locator('[data-subtab="settings"][data-value="settings"]');
  if (await sub.count()) await sub.click();
  await expect(page.locator('#profiles-block')).toBeVisible();
}

async function download(page: Page, trigger: () => Promise<void>): Promise<string> {
  const pending = page.waitForEvent('download', { timeout: 10_000 });
  await trigger();
  const file = await pending;
  const path = join(await mkdtemp(join(tmpdir(), 'gmo-profiles-')), file.suggestedFilename());
  await file.saveAs(path);
  return path;
}

/** Two profiles: the fixture renamed "Automotive", and "MEP", a copy with another name. */
async function makeTwoProfiles(page: Page): Promise<{ automotive: string; mep: string }> {
  await page.goto('/');
  await openSettings(page);
  answerNext(page, 'Automotive');
  await page.locator('#profiles-block [data-action="profile-rename"]').first().click();
  answerNext(page, 'MEP');
  await page.locator('[data-action="profile-new-copy"]').click();
  await expect(page.locator('#profile-select')).toBeVisible();

  await page.locator('#tabs [data-tab="profile"]').click();
  await page.locator('[data-path="profile.headline"]').fill('Mechanical Engineer · MEP and HVAC');
  await page.waitForTimeout(400);

  const ids = await page.evaluate((key) => {
    const meta = JSON.parse(window.localStorage.getItem(key) || '{}');
    const byName = (name: string) => meta.list.find((item: { name: string }) => item.name === name).id;
    return { automotive: byName('Automotive'), mep: byName('MEP') };
  }, PROFILES);
  return ids;
}

/** The stored text of a profile: the open one under the main key, the rest in their slots. */
function storedRaw(page: Page, id: string): Promise<string> {
  return page.evaluate(
    ([main, profiles, wanted]) => {
      const meta = JSON.parse(window.localStorage.getItem(profiles) || '{}');
      const key = meta.active === wanted ? main : 'gmoResumeManager.profile.' + wanted + '.v2';
      return window.localStorage.getItem(key) || '';
    },
    [MAIN, PROFILES, id]
  );
}

test.beforeEach(async ({ page }) => {
  await prepare(page);
});

test('profiles keep their own resume through switching and a reload', async ({ page }) => {
  const ids = await makeTwoProfiles(page);

  await page.locator('#profile-select').selectOption(ids.automotive);
  await expect(page.locator('[data-path="profile.headline"]')).not.toHaveValue('Mechanical Engineer · MEP and HVAC');

  await page.reload();
  await expect(page.locator('#profile-select')).toHaveValue(ids.automotive);
  await page.locator('#profile-select').selectOption(ids.mep);
  await expect(page.locator('[data-path="profile.headline"]')).toHaveValue('Mechanical Engineer · MEP and HVAC');
});

test('each profile exports a full backup that imports back byte for byte', async ({ page }) => {
  const ids = await makeTwoProfiles(page);
  await openSettings(page);

  for (const id of [ids.automotive, ids.mep]) {
    const before = await storedRaw(page, id);
    const path = await download(page, () =>
      page.locator(`#profiles-block [data-action="profile-backup"][data-id="${id}"]`).click()
    );
    const file = JSON.parse(await readFile(path, 'utf8'));
    expect(file.kind).toBe('full-backup');
    expect(JSON.stringify(file.data)).toBe(before);

    // Spoil the profile, then restore it from its own file.
    if ((await page.locator('#profile-select').inputValue()) !== id) {
      await page.locator('#profile-select').selectOption(id);
    }
    await page.locator('#tabs [data-tab="profile"]').click();
    await page.locator('[data-path="profile.name"]').fill('Overwritten');
    await page.waitForTimeout(400);
    await page.setInputFiles('#file-input', path);
    await expect(page.locator('[data-path="profile.name"]')).not.toHaveValue('Overwritten');
    await page.waitForTimeout(400);
    expect(await storedRaw(page, id)).toBe(before);
    await openSettings(page);
  }
});

test('one backup of all profiles restores every profile byte for byte', async ({ page }) => {
  const ids = await makeTwoProfiles(page);
  await openSettings(page);
  const before = { automotive: await storedRaw(page, ids.automotive), mep: await storedRaw(page, ids.mep) };

  const path = await download(page, () => page.locator('[data-action="profile-backup-all"]').click());
  const file = JSON.parse(await readFile(path, 'utf8'));
  expect(file.kind).toBe('all-profiles');
  expect(file.profiles.map((item: { name: string }) => item.name)).toEqual(['Automotive', 'MEP']);

  // Lose the MEP profile and spoil Automotive, then restore everything from the one file.
  await page.locator('#profile-select').selectOption(ids.automotive);
  await openSettings(page);
  answerNext(page);
  await page.locator(`#profiles-block [data-action="profile-delete"][data-id="${ids.mep}"]`).click();
  await expect(page.locator('#profile-select')).toBeHidden();
  await page.locator('#tabs [data-tab="profile"]').click();
  await page.locator('[data-path="profile.name"]').fill('Overwritten');
  await page.waitForTimeout(400);

  answerNext(page);
  await page.setInputFiles('#file-input', path);
  await expect(page.locator('#profile-select')).toBeVisible();
  await page.waitForTimeout(400);
  expect(await storedRaw(page, ids.automotive)).toBe(before.automotive);
  expect(await storedRaw(page, ids.mep)).toBe(before.mep);
});

test('a second tab follows a profile switch and never writes one profile into another', async ({ page, context }) => {
  const ids = await makeTwoProfiles(page);
  const headline = page.locator('[data-path="profile.headline"]');
  const MEP_HEADLINE = 'Mechanical Engineer · MEP and HVAC';

  await page.locator('#profile-select').selectOption(ids.automotive);
  await expect(headline).not.toHaveValue(MEP_HEADLINE);
  /* Wait until storage says Automotive is open, rather than for a fixed time: WebKit
     hands localStorage to other pages later than Chromium does. */
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').active, PROFILES)).toBe(ids.automotive);
  const automotive = await storedRaw(page, ids.automotive);

  const other = await context.newPage();
  await other.goto('/');
  await expect(other.locator('#profile-select')).toHaveValue(ids.automotive);
  await expect(other.locator('[data-path="profile.headline"]')).not.toHaveValue(MEP_HEADLINE);

  // The first tab opens MEP; the second follows instead of keeping Automotive on screen.
  await page.locator('#profile-select').selectOption(ids.mep);
  await expect(headline).toHaveValue(MEP_HEADLINE);
  await expect(other.locator('#profile-select')).toHaveValue(ids.mep);
  await expect(other.locator('[data-path="profile.headline"]')).toHaveValue(MEP_HEADLINE);

  // Hiding the second tab flushes it; nothing it holds may land in either profile.
  await other.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => storedRaw(page, ids.automotive)).toBe(automotive);
  await expect.poll(async () => JSON.parse((await storedRaw(page, ids.mep)) || '{}').profile?.headline).toBe(MEP_HEADLINE);
  await expect(headline).toHaveValue(MEP_HEADLINE);
  expect(await storedRaw(page, ids.automotive)).toBe(automotive);
});

test('a single profile hides the picker', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#profile-picker')).toBeHidden();
  await openSettings(page);
  await expect(page.locator('#profiles-block .profile-row')).toHaveCount(1);
  await expect(page.locator('#profiles-block')).toContainText('My resume');
});
