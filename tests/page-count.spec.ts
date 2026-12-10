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

test('the length check counts the pages of the exported PDF', async ({ page }) => {
  /* The page count comes from laying out the real PDF, not from a words-per-page guess. */
  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8')) as { data: Record<string, unknown> };
  const seeded = JSON.parse(JSON.stringify(fixture.data)) as { profile: Record<string, string> };
  const sentence = 'Led validation of driver assistance functions across vehicle platforms and release gates. ';
  seeded.profile.summary = sentence.repeat(160);

  await page.addInitScript((state) => {
    window.localStorage.setItem('gmoResumeManager.v2', JSON.stringify(state));
  }, seeded);
  await page.goto('/');
  await page.locator('#tabs [data-tab="screening"]').click();
  await expect(page.locator('#screen-results')).toContainText(/[3-9] page\(s\) in the exported PDF/);
});
