import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Exercise the standalone viewer without requiring the two source videos.
const template = readFileSync(new URL('../scripts/comparison.html', import.meta.url), 'utf8');
const png = readFileSync(new URL('../public/assets/row-light.png', import.meta.url));
const rows = [
  [12, 189, 'countdown', 2], [12, 190, 'countdown', 4], [12, 191, 'countdown', 3],
  [15, 17, 'non-web'], [15, 18, 'open', 3], [15, 19, 'open', 2],
  [15, 84, 'closeup', 2], [15, 85, 'closeup', 3],
].map(([episode, frame, scene, mae]) => ({
  episode, frame, scene, mae, rmse: 5, over16: .03, identical: frame === 190 ? 259200 : 103680,
}));

test.beforeEach(async ({ page }) => {
  await page.route('**/comparison/**', route => {
    if (route.request().resourceType() === 'image') {
      return route.fulfill({ body: png, contentType: 'image/png' });
    }
    return route.fulfill({ body: template.replace('/*ROWS*/[]', JSON.stringify(rows)), contentType: 'text/html' });
  });
});

async function shown(page, id) {
  const images = page.locator('#images img');
  await expect(images).toHaveCount(2);
  await expect(images.first()).toHaveAttribute('src', id + '-source.png');
  await expect(images.last()).toHaveAttribute('src', id + '-browser.png');
  await expect(page).toHaveURL(new RegExp('#' + id + '$'));
}

test('comparison playback stops at the episode boundary and skips non-page shots when stepping', async ({ page }) => {
  await page.goto('/comparison/index.html');
  await shown(page, '12-189');
  await expect(page.locator('#back')).toBeDisabled();
  await expect(page.locator('#identical')).toHaveText('5.00%');
  await page.keyboard.press('Space');
  await shown(page, '12-191');
  await expect(page.locator('#play')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowRight');
  await shown(page, '15-018');
  await page.locator('#scene').selectOption('countdown');
  await page.locator('#peak').click();
  await shown(page, '12-190');
  await expect(page.locator('#mae')).toHaveText('4.000');
  await expect(page.locator('#identical')).toHaveText('12.50%');
});

test('the error graph maps directly to the same frames as the slider and arrow keys', async ({ page }) => {
  await page.goto('/comparison/index.html');
  await shown(page, '12-189');
  const timeline = page.getByRole('slider', { name: '画面帧' });
  const hint = page.locator('#hint');
  await expect(page.locator('#trend polygon')).toHaveCount(3);
  await expect(timeline).toHaveAttribute('max', '6');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 840 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const box = await timeline.boundingBox();
    const center = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(...center);
    await expect(hint).toContainText('15 集 · 18 帧');
    await page.mouse.click(...center);
    await shown(page, '15-018');
    await expect(timeline).toHaveAttribute('aria-valuetext', '第 15 集第 18 帧，平均误差 3.000');
    await page.mouse.move(0, 0);
    await expect(hint).toBeHidden();
    await timeline.press('ArrowLeft');
    await shown(page, '12-191');
  }
});

test('comparison keeps both images together across mode, speed and position changes', async ({ page }) => {
  await page.goto('/comparison/index.html#15-084');
  await shown(page, '15-084');
  await page.locator('#wipe').fill('27');
  await expect(page.locator('#frame')).toHaveCSS('--split', '27%');
  await page.locator('[data-set=diff]').click();
  await expect(page.locator('#images img').last()).toHaveCSS('mix-blend-mode', 'difference');
  await page.locator('#speed').selectOption('.25');
  await page.locator('#play').click();
  await shown(page, '15-085');
  await expect(page.locator('#next')).toBeDisabled();
  await page.evaluate(() => { location.hash = '12-191'; });
  await shown(page, '12-191');
  await page.locator('#zoom').click();
  await expect(page.locator('#frame')).toHaveCSS('width', '1920px');
  await expect(page.locator('#alert')).toBeEmpty();
});

test('inspect one detail across frames without losing the crop or the split', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 740 });
  await page.goto('/comparison/index.html#15-084');
  await shown(page, '15-084');
  const frame = page.locator('#frame');
  const view = page.locator('#viewport');
  const detail = page.locator('#detail');
  const crop = () => view.evaluate(el => {
    const image = el.querySelector('#frame');
    const split = parseFloat(getComputedStyle(image).getPropertyValue('--split'));
    return {
      x: (el.scrollLeft + el.clientWidth / 2) / image.clientWidth,
      y: (el.scrollTop + el.clientHeight / 2) / image.clientHeight,
      divider: (split - el.scrollLeft) / el.clientWidth,
    };
  });
  const start = await frame.boundingBox();
  await page.mouse.dblclick(start.x + start.width * .7, start.y + start.height * .4);
  await expect(detail).toHaveAttribute('aria-pressed', 'true');
  await expect(frame).toHaveCSS('width', '5760px');
  const first = await crop();
  expect(first.x).toBeCloseTo(.7, 2);
  expect(first.y).toBeCloseTo(.4, 2);
  await page.locator('#wipe').fill('40');
  const box = await view.boundingBox();
  const x = box.x + box.width * .6, y = box.y + box.height * .4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 90, y + 50, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await crop()).divider).toBeCloseTo(.4, 2);
  const moved = await crop();
  expect(moved.x).toBeCloseTo(first.x + 90 / 5760, 3);
  expect(moved.y).toBeCloseTo(first.y - 50 / 3240, 3);
  // Drag the separator itself. Its hit area should follow the viewport
  // after a pan, and the pixel under inspection must stay in place.
  await page.mouse.move(box.x + box.width * .4, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .7, y, { steps: 12 });
  await page.mouse.up();
  const adjusted = await crop();
  expect(adjusted.divider).toBeGreaterThan(.66);
  expect(adjusted.x).toBe(moved.x);
  expect(adjusted.y).toBe(moved.y);
  await page.locator('#next').click();
  await shown(page, '15-085');
  expect(await crop()).toEqual(adjusted);
  await page.locator('[data-set=diff]').click();
  await page.locator('#zoom').click();
  await expect(frame).toHaveCSS('width', '1920px');
  const native = await crop();
  expect(native.x).toBeCloseTo(moved.x, 3);
  expect(native.y).toBeCloseTo(moved.y, 3);
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-zoom');
  await expect(frame).toHaveCSS('--split', (await page.locator('#wipe').inputValue()) + '%');
});
