import { test, expect } from '@playwright/test';

test('the festival intro ends on one stationary header', async ({ page }) => {
  await page.goto('/');
  const video = page.locator('#intro');
  await expect.poll(() => video.evaluate(el => el.ended)).toBe(true);
  expect(await video.evaluate(el => el.videoWidth)).toBeGreaterThan(0);
  const header = page.locator('.festival-header');
  const settled = await header.screenshot();
  await page.waitForTimeout(1200); // The former countdown loop flashed once a second.
  expect(await header.screenshot()).toEqual(settled);
  await expect(header.locator('button, video[loop]')).toHaveCount(0);
});

test('the school sign swings only while the mouse is over it', async ({ page }) => {
  await page.goto('/school.html');
  const sign = page.getByRole('link', { name: '文化祭特設ページ こちらから' });
  const video = page.locator('.school-sign-video');
  await expect(video).toBeHidden();
  expect(await video.evaluate(el => el.paused)).toBe(true);

  for (let visit = 0; visit < 2; visit++) {
    await sign.hover();
    await expect(sign).toHaveCSS('cursor', 'pointer');
    await expect(video).toBeVisible();
    await expect.poll(() => video.evaluate(el => el.currentTime)).toBeGreaterThan(0);
    await page.mouse.move(10, 10);
    await expect(video).toBeHidden();
    expect(await video.evaluate(el => el.paused && el.currentTime === 0)).toBe(true);
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sign.hover();
  await expect(video).toBeHidden();
  expect(await video.evaluate(el => el.paused)).toBe(true);
});

test('the school sign leads to the festival homepage', async ({ page }) => {
  await page.goto('/school.html');
  await page.getByRole('link', { name: '文化祭特設ページ こちらから' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('navigation')).toContainText('通信販売');
  await expect(page.getByRole('heading', { name: '更新履歴' })).toBeVisible();
  await expect(page.locator('footer, form')).toHaveCount(0);
  await page.getByRole('link', { name: '神高ホームページへ' }).click();
  await expect(page).toHaveURL(/\/school\.html$/);
});

test('phone layout and reduced motion display the still artwork', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#bbs');
  await expect(page.locator('#intro')).toBeHidden();
  expect(await page.locator('#intro').evaluate(el => el.paused)).toBe(true);
  await expect(page.locator('.header-poster')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('form')).toHaveCount(0);
});

test('video range requests and missing files', async ({ request }) => {
  const range = await request.get('/assets/festival-intro.mp4', { headers: { Range: 'bytes=0-99' } });
  expect(range.status()).toBe(206);
  expect(await range.body()).toHaveLength(100);
  expect((await request.get('/missing')).status()).toBe(404);
});
