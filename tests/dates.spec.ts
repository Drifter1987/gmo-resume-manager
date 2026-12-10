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

test('German and ISO dates are read as written, and EMEA notes a three-month gap', async ({ page }) => {
  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8')) as { data: Record<string, unknown> };
  const seeded = JSON.parse(JSON.stringify(fixture.data)) as {
    experience: Record<string, unknown>[];
    settings: Record<string, unknown>;
  };
  const role = seeded.experience[0];
  seeded.experience = [
    { ...role, id: 'e1', start: 'Feb 2024', end: '', current: true },
    { ...role, id: 'e2', company: 'Older GmbH', start: 'Mär 2021', end: 'Okt 2023', current: false },
    { ...role, id: 'e3', company: 'First AG', start: '2019-04', end: '2021-02', current: false }
  ];
  seeded.settings.region = 'emea';

  await page.addInitScript((state) => {
    window.localStorage.setItem('gmoResumeManager.v2', JSON.stringify(state));
  }, seeded);
  await page.goto('/');
  await page.locator('#tabs [data-tab="screening"]').click();
  const results = page.locator('#screen-results');
  // Oct 2023 to Feb 2024 leaves Nov, Dec and Jan: three months, noted but not flagged.
  await expect(results).toContainText('A gap of 3 months between roles');
  await expect(results).not.toContainText('Cannot read dates');
  await expect(results).not.toContainText(/A gap of \d+ months between roles\./);
});
