import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const FIXTURE = fileURLToPath(new URL('./fixtures/full-backup.json', import.meta.url));

// The guided tour shows once on a first visit and would sit over the controls a test clicks.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'gmoResumeManager.ui.v1',
      JSON.stringify({ section: 'profile', scrolls: {}, tourSeen: true })
    );
  });
});

async function seed(page: import('@playwright/test').Page, change: (data: any) => void) {
  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8'));
  const data = fixture.data;
  delete data.regions;
  change(data);
  await page.addInitScript((state) => {
    window.localStorage.setItem('gmoResumeManager.v2', JSON.stringify(state));
  }, data);
  await page.goto('/');
  await page.locator('#tabs [data-tab="screening"]').click();
  return page.locator('#screen-results');
}

test('codes and standards are not counted as quantified results', async ({ page }) => {
  const results = await seed(page, (data) => {
    data.experience[0].highlights = [
      'Validated ACC against ISO 26262 and ISO 21448 on A2 and Q3 prototypes',
      'Released HV2 training in 2024',
      'Raised test automation from about 10% to 75%'
    ].join('\n');
  });
  await expect(results).toContainText('1 of 3 bullets carry a number');
});

test('GCC does not require a photo, and EMEA offers a right-to-work field', async ({ page }) => {
  const results = await seed(page, (data) => {
    data.settings.region = 'gcc';
    data.profile.photo = '';
    data.profile.nationality = 'German';
    data.profile.workAuth = 'Requires sponsorship';
    data.profile.availability = 'Three months after an offer';
  });
  await expect(page.locator('body')).not.toContainText('Profile photo is required');
  await expect(results).toContainText('common on Gulf CVs but optional');

  await page.evaluate(() => {
    const state = JSON.parse(window.localStorage.getItem('gmoResumeManager.v2') || '{}');
    state.settings.region = 'emea';
    window.localStorage.setItem('gmoResumeManager.v2', JSON.stringify(state));
  });
  await page.reload();
  await page.locator('#tabs [data-tab="profile"]').click();
  await expect(page.locator('[data-path="profile.workAuth"]')).toBeVisible();
});

test('ANZ wants referees; an availability date does not stand in for them', async ({ page }) => {
  const results = await seed(page, (data) => {
    data.settings.region = 'anz';
    data.profile.workAuth = 'Requires sponsorship';
    data.profile.availability = 'Three months after an offer';
    data.skills = data.skills.filter((group: { label: string }) => !/refer/i.test(group.label));
  });
  await expect(results).toContainText('No referees stated.');
});

test('a ZIP code in a US location is noted', async ({ page }) => {
  const results = await seed(page, (data) => {
    data.settings.region = 'us';
    data.profile.location = 'Chicago, IL 60601';
  });
  await expect(results).toContainText('ZIP code');
});
