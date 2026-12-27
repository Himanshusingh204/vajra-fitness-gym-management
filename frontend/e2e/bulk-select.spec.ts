import { test, expect } from '@playwright/test';

// Uses the demo seed. Nothing is changed: the deactivate dialog is opened and cancelled.
test('owner can select several members, narrow them with search and message them', async ({ page }) => {
  await page.goto('/partner/login');
  await page.getByLabel('Email', { exact: false }).first().fill('owner@ironvalley.com');
  await page.getByLabel('Password', { exact: true }).first().fill('gym123');
  await page.locator('form button[type=submit]').click();
  await page.waitForURL(/\/owner/);
  await page.goto('/owner/members');

  const rows = page.getByRole('checkbox', { name: /^Select (?!all)/ });
  await expect(rows.first()).toBeVisible();
  const total = await rows.count();
  await page.getByLabel('Select all shown').check();
  await expect(page.getByText(`${total} selected`)).toBeVisible();

  // Rows hidden by the search are left out of bulk actions.
  const name = (await rows.first().getAttribute('aria-label'))!.replace('Select ', '');
  await page.getByRole('searchbox', { name: 'Search members' }).fill(name);
  await expect(page.getByText('1 selected')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search members' }).fill('');

  await page.getByRole('button', { name: 'Deactivate', exact: true }).first().click();
  await expect(page.getByText(/^Deactivate \d+ active member/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await page.locator('a[href*="/owner/reminders?to="][href*=","]').click();
  await expect(page).toHaveURL(/reminders\?to=/);
  await expect.poll(() => page.locator('input[type=checkbox]:checked').count()).toBeGreaterThan(1);
});
