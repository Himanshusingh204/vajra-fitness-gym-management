import { test, expect } from '@playwright/test';

test('home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Kavach/i);
  await expect(page.locator('main')).toBeVisible();
});

test('login form inputs have labels', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByLabel('Email', { exact: false }).first()).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true }).first()).toBeVisible();
});

test('theme toggle switches the theme', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const wasDark = await html.evaluate((el) => el.classList.contains('dark'));
  await page.getByRole('button', { name: /Switch to (light|dark) theme/ }).first().click();
  const isDark = await html.evaluate((el) => el.classList.contains('dark'));
  expect(isDark).toBe(!wasDark);
});

test('home, gym directory, and account pages fit phone, tablet, and desktop widths', async ({ page }) => {
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/gyms', '/login', '/register/member']) {
      await page.goto(path);
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
      }));
      expect(dimensions.content, `${path} overflows at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
  }
});

test('sign-up shows a tick only when what was typed is accepted', async ({ page }) => {
  await page.goto('/partner/register');
  const password = page.locator('#reg-password');
  const rules = page.locator('#reg-password-help');
  await password.fill('abc');
  await expect(rules.getByText('done')).toHaveCount(1);
  await password.fill('Example123');
  await expect(rules.getByText('done')).toHaveCount(3);

  await page.locator('#reg-email').fill('not-an-email');
  await page.locator('#reg-confirm').fill('Example12');
  await expect(page.getByText('Looks good')).toHaveCount(1);
  await page.locator('#reg-email').fill('asha@example.com');
  await page.locator('#reg-confirm').fill('Example123');
  await expect(page.getByText('Looks good')).toHaveCount(3);
});

test('gym cards link to a readable address, and the old one still opens', async ({ page, request }) => {
  await page.goto('/gyms');
  await page.locator('a[href^="/gyms/iron-valley-gym-indore-"]').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/iron valley/i);
  const [gym] = await (await request.get('/api/gym?q=iron')).json();
  await page.goto(`/gyms/${gym.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/iron valley/i);
});

test('guide opens at the chapter in the link and fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/guide#owners', '/download#linux']) {
    await page.goto(path);
    await expect(page.locator(path.slice(path.indexOf('#')))).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
});

test('documentation can be searched and links to its articles', async ({ page }) => {
  await page.goto('/docs');
  await page.getByRole('searchbox', { name: 'Search the documentation' }).fill('waiting list');
  await page.getByRole('navigation', { name: 'Articles' }).getByRole('link', { name: 'Classes and personal training' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Classes and personal training');
  await expect(page).toHaveTitle(/Classes and personal training/);
});
