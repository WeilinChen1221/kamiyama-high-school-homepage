import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { cursor, scroll12 } from '../scripts/gestures.mjs';

const frame = 1001 / 24;
const boardName = '文化祭特設ページ こちらから';
const menuNames = ['TOP', '日程案内', '参加団体一覧', '交通アクセス', '来場者への お願い', '通信販売', 'リンク'];
const schoolLink = page => page.getByRole('link', { name: '神高ホームページへ' });
const board = page => page.getByRole('link', { name: boardName });

function cursorIcon(page) {
  return page.locator('#screen-pointer').evaluate(el => {
    const style = getComputedStyle(el, '::before');
    const active = style.backgroundSize.split(',').findIndex(size => size.includes('100%'));
    return style.backgroundImage.split(',')[active];
  });
}

function selectedText(locator) {
  return locator.evaluate(el => {
    const selection = window.getSelection();
    selection.selectAllChildren(el);
    const text = selection.toString();
    selection.removeAllRanges();
    return text;
  });
}

async function ready(page, path = '/') {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  await page.goto(path);
  await page.waitForFunction(() => {
    const root = document.documentElement;
    if (root.hasAttribute('data-enter')) return false;
    // The two festival views start their shared timeline on the first
    // animation frame after the fonts load. Only the intro sets data-enter.
    return root.dataset.page !== 'festival' || matchMedia('(prefers-reduced-motion: reduce)').matches
      || document.querySelector('.carrier').getAnimations().length > 0;
  });
  const missing = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts).filter(f => f.status === 'error').map(f => f.family);
  });
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
}

async function sample(page, n) {
  await page.evaluate(time => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = time;
    }
  }, (n + .02) * frame);
}

test('the one-day intro reveals independent vector letters on successive frames and settles', async ({ page }) => {
  await ready(page);
  const title = page.locator('.masthead');
  const letters = page.locator('.paint use');
  await expect(letters).toHaveCount(8);
  await sample(page, 5);
  await expect(title).toHaveCSS('opacity', '0');
  await expect(page.locator('.school-return, .festival-nav, main').first()).toBeHidden();
  await expect(page.getByRole('button')).toHaveCount(0);
  await sample(page, 9);
  await expect(title).toHaveCSS('opacity', '1');
  await expect(letters.first()).toHaveCSS('opacity', '0');
  await sample(page, 12);
  const impact = page.locator('#flat-faces > g').first();
  await expect(impact).toHaveCSS('opacity', '1');
  await expect(letters.first()).toHaveCSS('opacity', '0');
  await expect(letters.nth(1)).toHaveCSS('opacity', '0');
  const compressed = await impact.boundingBox();
  await sample(page, 13);
  await expect(impact).toHaveCSS('opacity', '0');
  const strokes = page.locator('.paint [data-face="k"]');
  const widthsOfK = () => strokes.evaluateAll(nodes => nodes
    .filter(node => getComputedStyle(node).opacity === '1')
    .map(node => node.getBoundingClientRect().width));
  const opening = await widthsOfK();
  expect(opening).toHaveLength(1);
  await expect(letters.first()).toHaveCSS('opacity', '0');
  const label = page.locator('.count-label');
  const widths = [(await label.boundingBox()).width];
  await sample(page, 14);
  const rising = await widthsOfK();
  expect(rising).toHaveLength(1);
  expect(rising[0]).toBeLessThan(opening[0]);
  widths.push((await label.boundingBox()).width);
  await expect(page.locator('.festival-nav')).toBeVisible();
  await expect(page.locator('.nav-band')).toBeHidden();
  const lines = page.locator('.nav-rules');
  await expect(lines).toBeHidden();
  await expect(page.locator('.festival-nav button > span').first()).toBeHidden();
  await sample(page, 15);
  const third = await widthsOfK();
  expect(third).toHaveLength(1);
  expect(third[0]).toBeLessThan(rising[0]);
  await expect(letters.first()).toHaveCSS('opacity', '0');
  widths.push((await label.boundingBox()).width);
  const streak = (await lines.boundingBox()).width;
  await expect(page.locator('.festival-nav button > span').first()).toBeVisible();
  const edge = page.locator('.count-edge');
  expect(await label.evaluate(el => getComputedStyle(el).maskImage)).toContain('#sweep-3');
  expect(await edge.boundingBox()).toEqual(await label.boundingBox());
  await sample(page, 16);
  expect(await widthsOfK()).toHaveLength(0);
  await expect(letters.first()).toHaveCSS('opacity', '1');
  expect((await letters.first().boundingBox()).width).toBeLessThan(third[0]);
  const firstLanding = await label.boundingBox();
  // Perspective brings the last n closer to the camera than the C.
  // It overshoots the resting width just before the word turns flat.
  for (const [i, width] of widths.entries()) {
    expect(width / firstLanding.width).toBeCloseTo([.6, .9, 1.017][i], 2);
  }
  await expect(page.locator('.nav-band')).toBeVisible();
  const glint = () => page.locator('.nav-band').evaluate(node =>
    new DOMMatrix(getComputedStyle(node, '::before').transform).d);
  expect(await glint()).toBeCloseTo(.395, 2);
  expect((await lines.boundingBox()).width).toBeGreaterThan(streak * 1.5);
  expect((await letters.first().boundingBox()).height).toBeGreaterThan(compressed.height * 8);
  await expect(schoolLink(page)).toBeVisible();
  await expect(page.locator('.remaining strong')).toHaveCSS('opacity', '0');
  await sample(page, 17);
  // The far end of CountDown is visible as it dips and swings back.
  // A lingering mask from the entrance would hide the last six letters.
  await expect(label).toHaveCSS('mask-image', 'none');
  await expect(edge).toHaveCSS('mask-image', 'none');
  const rebound = await label.boundingBox();
  expect(rebound.width).toBeLessThan(firstLanding.width - 2);
  expect(rebound.height).toBeGreaterThan(firstLanding.height + 1);
  await expect(lines).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await sample(page, 18);
  const returnWidth = (await label.boundingBox()).width;
  expect(returnWidth).toBeGreaterThan(rebound.width);
  await expect(lines).toHaveCSS('opacity', '0');
  await sample(page, 19);
  expect((await label.boundingBox()).width).toBeGreaterThan(returnWidth);
  await expect(label).toHaveCSS('transform', 'none');
  await expect(lines).toHaveCSS('opacity', '1');
  const flat = page.locator('#festival-flat');
  await expect(flat).toHaveCSS('opacity', '0');
  // The moving bevels stay in register with the faces before the reflection.
  const pose = el => el.evaluate(node => {
    const { transform, transformOrigin } = getComputedStyle(node);
    return [transform, transformOrigin];
  });
  const lastTwo = [['four', 19], ['festival', 21]];
  for (const [id, at] of lastTwo) {
    const tip = page.locator('#' + id + '-tip');
    const face = page.locator(`.paint use[href="#${id}"]`);
    await sample(page, at - 1);
    await expect(tip).toBeHidden();
    if (id === 'festival') await expect(flat).toHaveCSS('opacity', '1');
    await sample(page, at);
    await expect(flat).toHaveCSS('opacity', '0');
    const expanded = await pose(face);
    expect(expanded[0]).not.toBe('none');
    expect(await pose(tip)).toEqual(expanded);
    await expect(tip).toHaveCSS('opacity', '0');
  }
  // Seek in chronological order. The browser drops the one-frame
  // impact drawings from getAnimations() as soon as they finish.
  for (const [id, at] of lastTwo) {
    const tip = page.locator('#' + id + '-tip');
    const face = page.locator(`.paint use[href="#${id}"]`);
    await sample(page, at + 3);
    await expect(tip).toHaveCSS('opacity', '1');
    await expect(face).toHaveCSS('opacity', '1');
    expect(await pose(tip)).toEqual(await pose(face));
  }
  await sample(page, 34);
  expect(await glint()).toBeCloseTo(1, 2);
  await expect(page.locator('.nav-rules')).toBeVisible();
  await expect(page.locator('.remaining')).toHaveText('あと1日');
  await expect(page.locator('.open')).toBeHidden();
  // The translucent background arc keeps moving underneath the lettering.
  // Check the eight actual faces independently of that motion.
  const faces = () => letters.evaluateAll(nodes => nodes.map(node => {
    const { opacity, transform, strokeWidth } = getComputedStyle(node);
    return [opacity, transform, strokeWidth, node.getBoundingClientRect().toJSON()];
  }));
  const settled = await faces();
  for (const [opacity, transform] of settled) {
    expect(opacity).toBe('1');
    expect(transform).toBe('none');
  }
  const arc = await page.locator('.bubble').evaluate(el => getComputedStyle(el).transform);
  const face = await page.locator('.mascot').evaluate(el => getComputedStyle(el).transform);
  await sample(page, 50);
  expect(await faces()).toEqual(settled);
  await expect(page.locator('.bubble')).not.toHaveCSS('transform', arc);
  await expect(page.locator('.mascot')).not.toHaveCSS('transform', face);
  await sample(page, 73);
  await expect(page.locator('.mascot')).toHaveCSS('transform', face);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

async function greenMinusBlue(page, clip) {
  const { data, width, height } = PNG.sync.read(await page.screenshot({ clip }));
  let contrast = 0;
  for (let i = 0; i < data.length; i += 4) contrast += data[i + 1] - data[i + 2];
  return contrast / (width * height);
}

test('the purple masthead is one selectable heading with open counters in 4 and 回', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  await sample(page, 70 - 61);
  const name = '第54回県立神山高等学校文化祭特設ホームページ';
  const heading = page.getByRole('heading', { name, exact: true });
  await expect(heading).toHaveCSS('font-family', /^KanyaTitle,/);
  expect(await selectedText(heading)).toBe(name);
  // Compare the sky in each opening with the adjacent purple stem.
  // An over-thick outline can obscure both at the reference resolution.
  for (const [gap, stem, y] of [[440, 448, 193], [481, 475, 187]]) {
    const contrast = x => greenMinusBlue(page, { x, y, width: 4, height: 5 });
    const ink = await contrast(stem);
    expect(ink).toBeLessThan(-70);
    expect(await contrast(gap)).toBeGreaterThan(ink + 22);
  }
});

test('the last blue stroke swings past the resting edge of CountDown', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  // A flattened mask can have the correct bounding box while painting
  // the last n too far left. Check its blue ink over the tan arc.
  const tip = { x: 1635, y: 798, width: 9, height: 31 };
  await sample(page, 76 - 61);
  expect(await greenMinusBlue(page, tip)).toBeLessThan(-35);
  await sample(page, 77 - 61);
  expect(await greenMinusBlue(page, tip)).toBeGreaterThan(-20);
});

// Follow a point on the moving paper. Reading animation state alone
// misses SVG engines that never paint the change inside a use.
async function greenAt(page, paper, n, cx, cy) {
  await sample(page, n);
  const clip = await paper.evaluate((el, [u, v]) => {
    const { x, y } = new DOMPoint(u, v).matrixTransform(el.getScreenCTM());
    return { x: Math.round(x) - 3, y: Math.round(y) - 3, width: 6, height: 6 };
  }, [cx, cy]);
  return greenMinusBlue(page, clip);
}

test('the inside corners move with K and N and the pink reflection only reaches the foot of A', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  for (const [id, at] of [['k', 16], ['n', 18]]) {
    const bevel = page.locator('#' + id + '-tip');
    const folded = page.locator(`.paint [data-face="${id}"]`);
    await expect(folded).toHaveCount(3);
    await sample(page, at - 1);
    expect(await folded.evaluateAll(nodes => nodes
      .filter(node => getComputedStyle(node).opacity === '1')
      .map(node => node.childElementCount))).toEqual([2]);
    await expect(bevel).toHaveCSS('opacity', '0');
    await sample(page, at);
    await expect(bevel).toHaveCSS('opacity', '1');
    await sample(page, at + 1);
    // All three layers rebound about the same point. The dark bevel
    // widens a little more than the face and a little less than the paper.
    const layers = await page.evaluate(id => [
      `.paint use[href="#${id}"]`, `#${id}-tip`, `.outline use[href="#${id}-backing"]`,
    ].map(selector => {
      const style = getComputedStyle(document.querySelector(selector));
      const matrix = new DOMMatrixReadOnly(style.transform);
      return { pivot: style.transformOrigin, x: matrix.a, y: matrix.d };
    }), id);
    expect(new Set(layers.map(layer => layer.pivot)).size).toBe(1);
    for (const [i, layer] of layers.entries()) {
      expect(layer.x).toBeCloseTo([.9, .9035, .9055][i], 4);
      expect(layer.y).toBeCloseTo([1.08, 1.078, 1.077][i], 4);
    }
  }
  const n = page.locator('.paint use[href="#n"]');
  // The dark upper join and the magenta lower reflection are only
  // a few pixels wide. Sample both in the letter's own coordinates.
  expect(await greenAt(page, n, 34, 424, 357)).toBeGreaterThan(-50);
  expect(await greenAt(page, n, 34, 447, 481)).toBeLessThan(-80);
});

test('the green paper and the face of K brighten together before the reflection', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const light = page.locator('.reflected-light');
  await sample(page, 19);
  await expect(light).toBeHidden();
  await sample(page, 20);
  await expect(light).toHaveCSS('opacity', '0.4');
  await expect(light).toHaveCSS('pointer-events', 'none');
  // Sample the rendered instances. The fill on a path in <defs> can change
  // without changing the colour painted by the corresponding <use>.
  const red = async (x, y) => {
    const png = await page.screenshot({ clip: { x: x - 6, y: y - 3, width: 12, height: 7 } });
    const samples = Array.from(inkSamples(png), ([r]) => r);
    return samples.reduce((sum, r) => sum + r, 0) / samples.length;
  };
  await sample(page, 23);
  const paper = await red(323, 357);
  const paint = await red(286, 432);
  await sample(page, 24);
  expect(await red(323, 357) - paper).toBeGreaterThan(2);
  expect(await red(286, 432) - paint).toBeGreaterThan(8);
  await expect(page.locator('.shine')).toHaveCSS('opacity', '0');
  await sample(page, 26);
  await expect(light).toHaveCSS('opacity', '1');
  await expect(page.locator('.shine')).toHaveCSS('opacity', '0.15');
});

test('the edge of Y shows the blue N underneath before the reflection brightens it', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  // Follow the diagonal border. The same stroke continues down across green paper.
  const blue = async (x, y) => {
    const clip = { x: x - 2, y: y - 2, width: 4, height: 4 };
    const { data } = PNG.sync.read(await page.screenshot({ clip }));
    let total = 0;
    for (let i = 2; i < data.length; i += 4) total += data[i];
    return total / (data.length / 4);
  };
  await sample(page, 22);
  const overlap = await blue(817, 360);
  expect(overlap).toBeGreaterThan(await blue(850, 414) + 8);
  await sample(page, 34);
  expect(await blue(817, 360)).toBeGreaterThan(overlap + 18);
});

test('each A reveals green paper before its opening exposes the background', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  for (const [id, at, cx, cy] of [['a', 14, 375, 435], ['last-a', 17, 860, 506]]) {
    const paper = page.locator(`.outline use[href="#${id}-backing"]`);
    const green = n => greenAt(page, paper, n, cx, cy);
    expect(await green(at)).toBeLessThan(0);
    // Follow the outside corners separately from the triangular opening.
    const contours = await page.locator(`.paint [data-face="${id}"]`).evaluateAll(poses =>
      poses.map(pose => pose.querySelector('path').getAttribute('d').split('Z')[0]));
    expect(contours.length).toBeGreaterThanOrEqual(2);
    expect(contours[0]).not.toEqual(contours[1]);
    expect(contours.join('')).not.toMatch(/NaN|Infinity/);
    expect(await green(at + 2)).toBeGreaterThan(40);
    expect(await green(at + 3)).toBeLessThan(20);
  }
});

test('the 5 opens inside the bowl before the paper below its top bar separates', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const paper = page.locator('.outline use[href="#five-backing"]');
  const folded = page.locator('.paint [data-face="five"]');
  await expect(folded).toHaveCount(3);
  await sample(page, 18);
  await expect(page.locator('#five-tip')).toHaveCSS('opacity', '0');
  // The rim stays round as the square ends of the red strokes rise.
  for (const pose of await folded.all()) await expect(pose.locator('path')).toHaveCount(2);
  expect(await greenAt(page, paper, 19, 1105, 545)).toBeLessThan(30);
  expect(await greenAt(page, paper, 19, 1105, 376)).toBeGreaterThan(40);
  expect(await greenAt(page, paper, 20, 1105, 376)).toBeLessThan(20);
  await sample(page, 21);
  await expect(paper).toHaveCSS('opacity', '1');
  await expect(page.locator('#five-tip')).toHaveCSS('opacity', '1');
  await expect(page.locator('.paint use[href="#five"]')).toHaveCSS('opacity', '1');
  // The overlapping corner of the 4 is tinted by the red face of the 5.
  expect(await greenMinusBlue(page, { x: 1372, y: 543, width: 4, height: 4 })).toBeLessThan(2);
});

test('the opening in the 4 grows as its lower corner tucks behind the 5', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const paper = page.locator('.outline use[href="#four-backing"]');
  const folded = page.locator('.paint [data-face="four"]');
  await expect(folded).toHaveCount(3);
  // Each compressed pose paints its own bevel and its own face.
  const activeLayers = () => folded.evaluateAll(nodes => nodes
    .filter(el => getComputedStyle(el).opacity === '1')
    .map(el => el.childElementCount));
  await sample(page, 19);
  expect(await activeLayers()).toEqual([2]);
  // The thin green edge around the hole lasts just one frame here.
  expect(await greenAt(page, paper, 20, 1331, 518)).toBeGreaterThan(15);
  expect(await activeLayers()).toEqual([2]);
  expect(await greenAt(page, paper, 21, 1331, 518)).toBeLessThan(0);
  expect(await activeLayers()).toEqual([2]);
  // The corner tucks under the 5 and exposes the sky on the rebound.
  expect(await greenAt(page, paper, 23, 1221, 626)).toBeLessThan(15);
  expect(await activeLayers()).toEqual([]);
  await expect(page.locator('#four-tip')).toHaveCSS('opacity', '1');
  await sample(page, 26);
  await expect(paper).toHaveCSS('clip-path', 'none');
  await expect(paper).toHaveCSS('opacity', '1');
});

test('FESTIVAL keeps the sky between I and V as its paper and lettering unfold', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const faces = page.locator('.paint [data-face="festival"]');
  const paper = page.locator('.outline [data-face="festival-backing"]');
  const contrast = (x, y) => greenMinusBlue(page, { x: x - 2, y: y - 2, width: 4, height: 4 });
  for (const t of [21, 22, 23]) {
    await sample(page, t);
    for (const [layer, count] of [[faces, 2], [paper, 1]]) {
      expect(await layer.evaluateAll(nodes => nodes
        .filter(node => getComputedStyle(node).opacity === '1')
        .map(node => node.childElementCount))).toEqual([count]);
    }
    expect(await contrast(805, 638)).toBeLessThan(-5);
  }
  // The narrow slots in F and E still show dark bevel in the last
  // compressed pose. Green paper shows through on the next frame.
  const slots = [[335, 632], [443, 657]];
  for (const [x, y] of slots) expect(await contrast(x, y)).toBeLessThan(25);
  await sample(page, 24);
  for (const [x, y] of slots) expect(await contrast(x, y)).toBeGreaterThan(35);
});

test('preparing the paper below the fold never exposes a button before frame 14', async ({ page }) => {
  for (const height of [1080, 1400]) {
    await page.setViewportSize({ width: 1920, height });
    await ready(page);
    await sample(page, 13);
    // In a tall window the top of the paper would show behind the logo.
    if (height === 1400) await expect(page.locator('main')).toBeHidden();
    await expect(page.getByRole('button')).toHaveCount(0);
    const canFocus = () => page.locator('.scrolls button').first().evaluate(button => {
      button.focus({ preventScroll: true });
      const focused = document.activeElement === button;
      button.blur();
      return focused;
    });
    expect(await canFocus()).toBe(false);
    await sample(page, 14);
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByRole('button')).toHaveCount(10);
    expect(await canFocus()).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  }
});

test('normal playback completes the intro without taking over the scroll position', async ({ page }) => {
  await ready(page);
  // The compositor and the SVG painter can become ready on different
  // refreshes. Their film clocks must agree before the first bounce.
  await expect.poll(() => page.evaluate(() => {
    const effects = document.getAnimations().filter(a => a.playState === 'running');
    const times = effects.map(a => a.startTime);
    return times.length > 1 && !times.includes(null) && Math.max(...times) - Math.min(...times) < .1;
  })).toBe(true);
  // Let the browser drive the timeline. Do not seek, click or scroll.
  await page.waitForFunction(() => {
    const running = document.getAnimations().filter(a => a.playState === 'running');
    return running.length && running.every(a => a.effect.getTiming().iterations === Infinity);
  }, null, { timeout: 6000 });
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
  await expect(page.locator('.paint use')).toHaveCount(8);
  for (const letter of await page.locator('.paint use').all()) {
    await expect(letter).toHaveCSS('opacity', '1');
    await expect(letter).toHaveCSS('transform', 'none');
  }
  expect(await page.locator('[data-face]').evaluateAll(poses =>
    poses.every(pose => getComputedStyle(pose).opacity === '0'))).toBe(true);
  await expect(page.locator('.shine')).toHaveCSS('opacity', '1');
  await expect(page.locator('.remaining strong')).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(10);
});

test('the countdown opens on two axes and the 1 makes a smaller second bounce', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const title = page.locator('.count-title');
  const one = page.locator('.remaining strong');
  const before = page.locator('.before');
  const day = page.locator('.day');
  const edge = () => title.evaluate(el => getComputedStyle(el).filter);
  const shadow = locator => locator.evaluate(el => Number(getComputedStyle(el, '::before').opacity));
  const at = async n => {
    await sample(page, n);
    return one.boundingBox();
  };
  await sample(page, 22);
  const opening = await before.boundingBox();
  const edgeOn = await day.boundingBox();
  const smear = await edge();
  const dayFocus = () => day.evaluate(el => getComputedStyle(el).filter);
  const movingEdge = await dayFocus();
  await sample(page, 23);
  const halfTurn = await day.boundingBox();
  const titleTurn = await edge();
  const movingSide = await dayFocus();
  await sample(page, 24);
  const movingFront = await dayFocus();
  expect(new Set([movingEdge, movingSide, movingFront]).size).toBe(3);
  expect(halfTurn.width).toBeGreaterThan(3 * edgeOn.width);
  await expect(one).toBeHidden();
  expect(await shadow(title)).toBe(0);
  const first = await at(25);
  expect(await shadow(title)).toBeGreaterThan(0);
  const expanded = await before.boundingBox();
  expect(opening.y).toBeGreaterThan(expanded.y + 50);
  expect(opening.height).toBeLessThan(expanded.height / 4);
  expect(edgeOn.width).toBeLessThan((await day.boundingBox()).width / 5);
  expect(halfTurn.width).toBeLessThan((await day.boundingBox()).width * .6);
  expect(await dayFocus()).toBe('none');
  const rested = await edge();
  expect(rested).not.toBe('none');
  expect(new Set([smear, titleTurn, rested]).size).toBe(3);
  const impact = await at(27);
  const rebound = await at(28);
  const second = await at(31);
  const final = await at(33);
  expect(first.height).toBeLessThan(final.height / 4);
  expect(impact.width).toBeGreaterThan(second.width);
  expect(second.width).toBeGreaterThan(final.width);
  expect(rebound.height).toBeGreaterThan(final.height);
  expect(second.height).toBeLessThan(final.height);
  for (const box of [first, impact, rebound, second]) {
    expect(Math.abs(box.y + box.height - final.y - final.height)).toBeLessThan(3);
  }
  expect(await edge()).toBe(rested);
  // These are the last and first frames where the foot of the 1 is
  // visible on either side of the scroll to the bottom of the page.
  await sample(page, 96 - 61);
  expect(await shadow(one)).toBe(0);
  await sample(page, 137 - 61);
  expect(await shadow(one)).toBeGreaterThan(0);
  expect(await selectedText(title)).toBe('カンヤ祭まで');
  const text = await selectedText(page.locator('.countdown'));
  expect(text.replace(/\s/g, '')).toBe('CountDownカンヤ祭まであと1日');
  expect(await selectedText(one)).toBe('1');
  await expect(day).toHaveCSS('font-family', /^Raised,/);
  expect(await selectedText(day)).toBe('日');
  // The transparent part of the blur layer must not intercept the mouse.
  for (const label of [title, before, one, day]) {
    await label.hover();
    expect(await label.evaluate(el => el.matches(':hover'))).toBe(true);
  }
  await expect(page.locator('.countdown')).toMatchAriaSnapshot(`
    - text: カンヤ祭まで あと
    - strong: "1"
    - text: 日
  `);
});

test('the returning countdown paints on the first frame after a fast scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  for (const n of [61, 96, 97, 98, 99, 100, 101, 102, 103, 124, 134, 135, 136, 137]) {
    await page.evaluate(y => scrollTo(0, y), scroll12(n));
    await page.mouse.move(...cursor(12, n));
    await sample(page, n - 61);
    if (n === 96) await page.screenshot();
  }
  // The DOM can report the correct position and opacity even if the
  // compositor has dropped the filtered text. Check the red ink in 日.
  const { data, width } = PNG.sync.read(await page.screenshot());
  let red = 0;
  for (let y = 0; y < 100; y++) {
    for (let x = 1475; x < 1575; x++) {
      const p = (y * width + x) * 4;
      if (data[p] - data[p + 1] > 45) red++;
    }
  }
  expect(red).toBeGreaterThan(2500);
  const group = await page.locator('.remaining').boundingBox();
  const day = await page.locator('.day').boundingBox();
  expect(group.x + group.width).toBeGreaterThanOrEqual(day.x + day.width);
  expect(group.y + group.height).toBeGreaterThanOrEqual(day.y + day.height);
});

test('the parcels unfold before the last pupil rises and the extra walker only appears on festival day', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const walkers = page.locator('.walkers .pupil');
  const girl = page.locator('.walkers .girl');
  const stack = page.locator('.stack');
  await expect(walkers).toHaveCount(4);
  await sample(page, 22);
  const line = (await page.locator('.festival-nav').boundingBox()).y;
  const dip = await stack.boundingBox();
  expect(dip.y + dip.height - line).toBeCloseTo(2.5, 1);
  await sample(page, 24);
  expect((await stack.boundingBox()).height).toBeCloseTo(94, 0);
  await sample(page, 34);
  expect((await stack.boundingBox()).height).toBeCloseTo(121, 0);
  await expect(girl).toBeHidden();
  await sample(page, 76);
  const rising = (await girl.locator('svg').boundingBox()).height;
  expect(rising).toBeGreaterThan(53);
  expect(rising).toBeLessThan(65);
  await sample(page, 85);
  expect((await girl.locator('svg').boundingBox()).height).toBeGreaterThan(80);

  await ready(page, '/?episode=15');
  await expect(stack).toBeHidden();
  await expect(walkers).toHaveCount(5);
  const middle = page.locator('.passerby svg');
  await sample(page, 2);
  const start = await middle.boundingBox();
  await sample(page, 54);
  const end = await middle.boundingBox();
  expect(Math.abs(start.x - end.x - 58.5)).toBeLessThan(1);
  expect(Math.abs(start.y - end.y)).toBeLessThan(1);
});

test('the blue pupils reach farther on alternate steps and mirror the walk from the right', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const reach = async (selector, n) => {
    await sample(page, n);
    return page.locator(selector + ' .arms path').evaluateAll(arms => arms.map(arm => {
      const point = t => arm.getPointAtLength(arm.getTotalLength() * t).matrixTransform(arm.getScreenCTM());
      return point(1).x - point(0).x;
    }));
  };
  const short = await reach('.boy', 139 - 61);
  const long = await reach('.boy', 165 - 61);
  expect(short[1]).toBeCloseTo(15, 0);
  expect(long[0]).toBeCloseTo(-15.3, 0);
  expect(long[1]).toBeCloseTo(23.3, 0);
  await ready(page, '/?episode=15');
  const mirrored = await reach('.passerby', 4);
  expect(mirrored[0]).toBeCloseTo(16.4, 0);
  expect(mirrored[1]).toBeCloseTo(-24.9, 0);
});

test('the walking carrier rises with the parcel and keeps a hand under it on both steps', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const carrier = page.locator('.carrier');
  await sample(page, 87 - 61);
  await expect(carrier.locator('.box')).toBeHidden();
  await sample(page, 88 - 61);
  const parcel = await carrier.locator('.box').boundingBox();
  expect(parcel.height).toBeGreaterThan(2);
  expect(parcel.height).toBeLessThan(6);
  const pose = async n => {
    await sample(page, n - 61);
    return carrier.evaluate(el => {
      const box = el.querySelector('.box').getBoundingClientRect();
      const arm = el.querySelector('.arms');
      const hand = arm.getPointAtLength(arm.getTotalLength()).matrixTransform(arm.getScreenCTM());
      const toes = Array.from(el.querySelectorAll('.legs path'), leg =>
        new DOMPoint(0, 84).matrixTransform(leg.getScreenCTM()).x);
      return { stride: toes[0] - toes[1], x: box.right - hand.x, y: box.bottom - hand.y };
    });
  };
  const first = await pose(141);
  const crossing = await pose(153);
  const second = await pose(166);
  expect(first.stride).toBeGreaterThan(13);
  expect(Math.abs(crossing.stride)).toBeLessThan(1);
  expect(second.stride).toBeLessThan(-13);
  for (const hand of [first, crossing, second]) {
    expect(Math.abs(hand.x - 5.5)).toBeLessThan(2);
    expect(Math.abs(hand.y - 3.5)).toBeLessThan(2);
  }
});

test('the parcel passes across the pupil and the first light stays off screen', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const box = page.locator('.porter .box');
  const pupil = page.locator('.porter');
  const grip = pupil.locator('.grip');
  await sample(page, 84);
  await expect(box).toHaveCSS('opacity', '0');
  const center = (await pupil.boundingBox()).x;
  await sample(page, 85);
  await expect(box).toHaveCSS('opacity', '1');
  expect((await box.boundingBox()).x).toBeGreaterThan(center);
  await expect(grip).toHaveCSS('opacity', '1');
  const reach = (await grip.boundingBox()).width;
  const corner = await box.evaluate(el => getComputedStyle(el).clipPath);
  await sample(page, 98);
  expect((await grip.boundingBox()).width).toBeLessThan(.7 * reach);
  await expect(box).not.toHaveCSS('clip-path', corner);
  await sample(page, 106);
  expect(await grip.evaluate(el => Number(getComputedStyle(el).opacity))).toBeCloseTo(0, 5);
  await sample(page, 130);
  const carried = await box.boundingBox();
  // In the last frame the box centre is about 14 px left of the pupil.
  // The rotated right corner still overlaps the body.
  expect(Math.abs(carried.x + carried.width / 2 - (center - 14))).toBeLessThan(2.5);
  await expect(box).toHaveCSS('opacity', '1');
  const disc = await page.locator('.lights span').first().boundingBox();
  expect(disc.x + disc.width).toBeLessThan(0);
  await sample(page, 148);
  await expect(box).toHaveCSS('opacity', '0');
});

test('the two column headings keep moving through the last visible scroll frame', async ({ page }) => {
  await ready(page);
  const history = page.locator('.history h2 > span:first-child');
  const contents = page.locator('.contents h2 > span:first-child');
  await sample(page, 28);
  await expect(history).toBeHidden();
  await expect(contents).toBeHidden();
  await sample(page, 29);
  await expect(history).toHaveText('更新履歴');
  await expect(contents).toHaveText('その他Contents');
  const heights = () => page.locator('h2 > span:first-child > span').evaluateAll(letters =>
    letters.map(el => new DOMMatrix(getComputedStyle(el).transform).d));
  const first = await heights();
  expect(first).toHaveLength(15);
  await sample(page, 76);
  const before = await heights();
  await sample(page, 77);
  const last = await heights();
  expect(last[1]).toBeCloseTo(.885, 3);
  expect(last[1]).toBeLessThan(first[1]);
  expect(Math.max(...last.map((v, i) => Math.abs(v - before[i])))).toBeLessThan(.025);
  await sample(page, 78);
  expect(await heights()).toEqual(before);
});

test('both moving headings hold a common baseline with half-width Latin letters', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  await page.evaluate(y => scrollTo(0, y), scroll12(103));
  const labels = page.locator('.history h2 > span:first-child, .contents h2 > span:first-child');
  for (const n of [90, 103, 113, 126, 138]) {
    await sample(page, n - 61);
    const metrics = await labels.locator('span').evaluateAll(glyphs => glyphs.map(glyph => {
      const rect = glyph.getBoundingClientRect();
      // Measure in viewport pixels so the line's initial scaling is included.
      const stretch = new DOMMatrix(getComputedStyle(glyph).transform).a;
      return { baseline: rect.y + .87 * rect.height, advance: rect.width / stretch };
    }));
    expect(metrics).toHaveLength(15);
    for (const [i, { baseline, advance }] of metrics.entries()) {
      expect(Math.abs(baseline - 144)).toBeLessThan(.35);
      expect(Math.abs(advance - (i < 7 ? 76.8 : 38.4))).toBeLessThan(.2);
    }
  }
  expect(await selectedText(labels.first())).toBe('更新履歴');
  expect(await selectedText(labels.last())).toBe('その他Contents');
});

test('the left radical of 他 keeps its cream fill above the pink rule', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  await page.evaluate(y => scrollTo(0, y), scroll12(103));
  await sample(page, 103 - 61);
  const title = page.getByRole('heading', { name: 'その他Contents' });
  const glyph = title.getByText('他', { exact: true });
  const { data, width, height } = PNG.sync.read(await glyph.screenshot());
  // Average across the stem so the red bands of the screen grille
  // cannot pass for yellow paint when the paper shows through.
  let warmth = 0;
  let pixels = 0;
  for (let y = Math.floor(height * .45); y < height * .83; y++) {
    for (let x = Math.round(width * .18); x < width * .27; x++) {
      const i = (y * width + x) * 4;
      warmth += data[i] - data[i + 2];
      pixels++;
    }
  }
  expect(warmth / pixels).toBeGreaterThan(20);
});

test('the opening lights and the one behind the 4 grow in perspective as they leave the shot', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const positions = async n => {
    await sample(page, n);
    return page.locator('.lights span').evaluateAll(nodes => nodes.map(node => {
      const { x, y, width } = node.getBoundingClientRect();
      return { x: x + width / 2, y: y + width / 2, r: width / 2 };
    }));
  };
  // The large pink light goes left while the smaller one crosses
  // above the masthead. Both grow as they pass the paper chains.
  const sky = await positions(0);
  const lower = sky.findIndex(p => Math.abs(p.x - 565) < 2 && Math.abs(p.y - 981) < 2);
  const upper = sky.findIndex(p => Math.abs(p.x - 1207) < 2 && Math.abs(p.y - 397) < 2);
  expect(lower).toBeGreaterThanOrEqual(0);
  expect(upper).toBeGreaterThanOrEqual(0);
  expect(Math.abs(sky[lower].r - 158)).toBeLessThan(1);
  const opening = await positions(14);
  expect(Math.abs(opening[lower].x - 104)).toBeLessThan(2);
  expect(Math.abs(opening[lower].r - 179)).toBeLessThan(2);
  expect(Math.abs(opening[upper].x - 857)).toBeLessThan(2);
  expect(Math.abs(opening[upper].y - 42)).toBeLessThan(2);
  const gone = await positions(20);
  expect(gone[lower].x + gone[lower].r).toBeLessThan(163);
  expect(gone[upper].y + gone[upper].r).toBeLessThan(0);

  // The blue light behind the 4 accelerates later in the shot.
  const first = await positions(80);
  const i = first.findIndex(p => Math.abs(p.x - 1802) < 3 && Math.abs(p.y - 642) < 3);
  expect(i).toBeGreaterThanOrEqual(0);
  expect(Math.abs(first[i].r - 163)).toBeLessThan(2);
  const middle = (await positions(90))[i];
  expect(Math.abs(middle.x - 1674)).toBeLessThan(3);
  expect(Math.abs(middle.y - 396)).toBeLessThan(3);
  expect(Math.abs(middle.r - 197)).toBeLessThan(2);
  for (const n of [106, 130]) {
    const last = (await positions(n))[i];
    expect(last.y + last.r).toBeLessThan(0);
  }
});

test('the upper edge of the arc moves up in the sliver of sky beside the log', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  // Keep the scroll position fixed and follow the soft dark rim. The
  // geometry alone would also pass if the rim was baked into the sky.
  async function edge(frame) {
    await sample(page, frame - 61);
    const clip = { x: 167, y: 397, width: 24, height: 56 };
    const { width, height, data } = PNG.sync.read(await page.screenshot({ clip }));
    const rows = Array.from({ length: height }, (_, y) => {
      let sum = 0;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        sum += data[i] + data[i + 1] + data[i + 2];
      }
      return sum;
    });
    return clip.y + rows.indexOf(Math.min(...rows));
  }
  expect(Math.abs(await edge(103) - 430)).toBeLessThan(3);
  expect(Math.abs(await edge(134) - 415)).toBeLessThan(3);
});

test('the lower arc turns, the beads tilt edge on and a light grows as it crosses the page', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const beads = page.locator('.beads');
  await expect(beads).toHaveCount(2);
  await sample(page, 38);
  await expect(beads.first()).toBeHidden();
  await expect(beads.last()).toBeHidden();
  await expect(page.getByRole('button', { name: 'カンヤ祭掲示板' })).toBeVisible();
  await sample(page, 39);
  await expect(beads.first()).toBeVisible();
  await expect(beads.last()).toBeVisible();
  const bottom = async n => {
    await sample(page, n);
    return page.evaluate(() => {
      const matrix = (selector, pseudo) =>
        new DOMMatrix(getComputedStyle(document.querySelector(selector), pseudo).transform);
      const arc = matrix('.lower-arc');
      const bead = matrix('.beads', '::before');
      const lights = [...document.querySelectorAll('.lights span')].map(el => {
        const { x, width } = el.getBoundingClientRect();
        return { center: x + width / 2, width };
      });
      return { angle: Math.atan2(arc.b, arc.a) * 180 / Math.PI, tilt: bead.d, lights };
    });
  };
  // Episode 12, frames 103 and 123. Both are relative to frame 61.
  const front = await bottom(42);
  const side = await bottom(62);
  expect(front.angle).toBeCloseTo(0, 1);
  expect(side.angle).toBeCloseTo(-2.5, 1);
  expect(front.tilt).toBeGreaterThan(.96);
  expect(Math.abs(side.tilt)).toBeLessThan(.08);
  const yellow = front.lights.findIndex(({ center }) => Math.abs(center - 1169) < 3);
  expect(yellow).toBeGreaterThanOrEqual(0);
  expect(side.lights[yellow].width).toBeGreaterThan(front.lights[yellow].width * 1.1);
  expect(Math.abs(side.lights[yellow].center - 883)).toBeLessThan(4);
});

test('the sign, notices and festival lettering share the same baselines across browsers', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  async function checkLines(path, lines) {
    await ready(page, path);
    for (const [selector, baseline] of lines) {
      const offset = await page.locator(selector).first().evaluate(line => {
        // An empty inline block ends exactly at the line's baseline.
        const mark = document.createElement('i');
        mark.style.cssText = 'display:inline-block;vertical-align:baseline;width:0;height:0';
        line.prepend(mark);
        const y = mark.getBoundingClientRect().top - line.getBoundingClientRect().top;
        mark.remove();
        return y;
      });
      expect(offset, selector).toBeCloseTo(baseline, 1);
    }
  }
  await checkLines('/school.html', [
    ['h1 span', 136], ['header p', 64],
    ['.wood', 78], ['.wood span', 71], ['.bulletin h2', 40], ['.bulletin time', 38],
    ['.news p', 30], ['header nav button', 40], ['.directory button', 55],
  ]);
  await checkLines('/', [
    ['.welcome h2 span', 71], ['.welcome h2 span + span', 71],
    ['.updates li > span', 61], ['.updates li:nth-child(2) > span', 64], ['.updates li:nth-child(3) > span', 63],
  ]);
});

test('centering on an odd viewport width keeps the school ink in place', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL, viewport: { width: 1470, height: 827 }, deviceScaleFactor: 2, reducedMotion: 'reduce',
  });
  try {
    await ready(page, '/school.html');
    // A half-pixel layout offset can round at paint time without
    // changing a DOM rectangle. Locate the dark part of each glyph
    // separately so the two ends of the name have equal weight.
    async function inkCentre(viewWidth) {
      await page.setViewportSize({ width: viewWidth, height: 827 });
      await page.evaluate(() => new Promise(requestAnimationFrame));
      const { data, width } = PNG.sync.read(await page.screenshot({
        clip: { x: 0, y: 0, width: viewWidth, height: 200 },
      }));
      const scale = width / 1920;
      const start = i => Math.round((425 + i * 153.25) * scale);
      let centre = 0;
      for (let c = 0; c < 8; c++) {
        let mass = 0, moment = 0;
        for (let y = Math.round(83 * scale); y < Math.round(236 * scale); y++) {
          for (let x = start(c); x < start(c + 1); x++) {
            const i = (y * width + x) * 4;
            const dark = Math.max(0, 75 - (.299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2]));
            mass += dark;
            moment += dark * (x + .5);
          }
        }
        centre += moment / mass / scale;
      }
      return centre / 8;
    }
    const initial = await inkCentre(1470);
    for (const width of [1469, 1471, 1470]) {
      expect(Math.abs(await inkCentre(width) - initial)).toBeLessThan(.3);
    }
  } finally {
    await page.close();
  }
});

test('the eight brush characters keep their advances at school page scale', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/school.html');
  const name = page.getByRole('heading', { name: '県立神山高等学校' }).locator('span');
  const letters = await name.evaluate(el => {
    const range = document.createRange();
    const text = el.firstChild;
    return Array.from(text.data, (_, i) => {
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const { left, right } = range.getBoundingClientRect();
      return { char: range.toString(), left, right };
    });
  });
  expect(letters.map(({ char }) => char).join('')).toBe('県立神山高等学校');
  const starts = [425, 578, 732, 885, 1038, 1192, 1345, 1498, 1651];
  for (const [i, { left, right }] of letters.entries()) {
    expect(Math.abs(left - starts[i])).toBeLessThan(.5);
    expect(Math.abs(right - starts[i + 1])).toBeLessThan(.5);
  }
});

test('the two sizes of ホームページ keep the second long mark and へ aligned', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [path, selector, text, mark, end] of [
    ['/school.html', 'header p', 'ようこそ神高ホームページへ', 1172.45, 1301],
    ['/', '.school-return', '神高ホームページへ', 1603.7, 1687],
  ]) {
    await ready(page, path);
    const row = page.locator(selector);
    expect(await selectedText(row)).toBe(text);
    const [bar, last] = await row.evaluate(element => {
      const node = element.lastChild;
      const range = document.createRange();
      return ['ー', 'へ'].map(char => {
        const i = node.data.lastIndexOf(char);
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        return range.getBoundingClientRect().x;
      });
    });
    // WebKit reports whole pixels for individual glyphs.
    expect(Math.abs(bar - mark)).toBeLessThan(1);
    expect(Math.abs(last - end)).toBeLessThan(.5);
  }
  expect((await schoolLink(page).boundingBox()).width).toBeCloseTo(450, 1);
});

// Average three adjacent columns to cancel the RGB grille before
// checking the ink. Fractions describe a region of the text box.
function* inkSamples(png, left = 0, top = 0, right = 1, bottom = 1) {
  const { data, width, height } = PNG.sync.read(png);
  for (let y = Math.round(height * top); y < height * bottom; y++) {
    for (let x = Math.round(width * left); x < width * right - 2; x += 3) {
      const i = 4 * (y * width + x);
      yield [0, 1, 2].map(c => (data[i + c] + data[i + 4 + c] + data[i + 8 + c]) / 3);
    }
  }
}

test('the welcome lettering keeps its dark rim and violet shadow over the pink swash', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const path of ['/', '/?episode=15']) {
    await ready(page, path);
    if (path === '/') await page.evaluate(y => scrollTo(0, y), scroll12(92));
    await sample(page, path === '/' ? 92 - 61 : 24 - 18);
    const line = page.locator('.welcome h2 span + span');
    // The three adjacent kanji 祭特設 cross the pink rule.
    const ink = inkSamples(await line.screenshot(), .3, .46, .6, .93);
    let cream = 0, rim = 0, violet = 0, pink = 0, count = 0;
    for (const [r, g, b] of ink) {
      if (g > 183 && r - b > 23) cream++;
      if (g < 147 && r < 160) rim++;
      if (b - r > 24 && b - g > 37 && b > 154) violet++;
      if (g > 170 && r - g > 24 && b - r < 10) pink++;
      count++;
    }
    expect(cream / count).toBeGreaterThan(.25);
    expect(rim / count).toBeGreaterThan(.055);
    expect(violet / count).toBeGreaterThan(.045);
    expect(pink / count).toBeGreaterThan(.12);
  }
});

test('the last line of the introduction retains the two inks and open counters', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const path of ['/', '/?episode=15']) {
    await ready(page, path);
    await sample(page, path === '/' ? 92 - 61 : 24 - 18);
    // Measure the range as printed. Its position changes with the episode
    // and with the browser's rounding of the paragraph's line height.
    const clip = await page.locator('.intro-copy').evaluate(paragraph => {
      paragraph.scrollIntoView({ block: 'center' });
      const node = paragraph.lastChild;
      const range = document.createRange();
      const start = node.data.indexOf('最新情報');
      range.setStart(node, start);
      range.setEnd(node, start + 4);
      const { x, y, width, height } = range.getBoundingClientRect();
      return { x, y, width, height };
    });
    let blue = 0, edge = 0, paper = 0, count = 0;
    for (const [r, g, b] of inkSamples(await page.screenshot({ clip }))) {
      if (b - r > 23 && b - g > 10 && g > 150 && g < 214) blue++;
      if (g < 156 && b - r < 30) edge++;
      if (g > 190 && b - r < 16) paper++;
      count++;
    }
    expect(blue / count).toBeGreaterThan(.14);
    expect(edge / count).toBeGreaterThan(.16);
    expect(paper / count).toBeGreaterThan(.14);
  }
});

test('the seven update dates stay selectable and align on a half-width colon', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  await page.evaluate(y => scrollTo(0, y), scroll12(105));
  await sample(page, 105 - 61);
  const history = page.locator('.updates');
  const { y: top } = await history.boundingBox();
  const { data, width: stride } = PNG.sync.read(await history.screenshot());
  const rows = page.locator('.updates li > span');
  const dates = ['10月03日', '10月03日', '10月01日', '09月27日', '09月26日', '09月24日', '09月20日'];
  for (const [i, date] of dates.entries()) {
    const row = rows.nth(i);
    expect((await selectedText(row)).split('：')[0]).toBe(date);
    const width = await row.evaluate(element => {
      const node = element.firstChild;
      const range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, node.data.indexOf('：') + 1);
      return range.getBoundingClientRect().width;
    });
    // Four digits and the colon occupy five half-width cells, 月 and 日 two full ones.
    expect(Math.abs(width - 4.5 * 36.5)).toBeLessThan(1);

    // A clipped filter can erase every row after the first in WebKit
    // while leaving the text and its selection bounds intact.
    const { y, height } = await row.boundingBox();
    let ink = 0;
    for (let line = Math.round(y - top); line < y - top + height; line++) {
      for (let x = 0; x < stride; x++) {
        const pixel = (line * stride + x) * 4;
        if (data[pixel] - data[pixel + 1] > 60) ink++;
      }
    }
    expect(ink / (stride * height), date).toBeGreaterThan(.08);
  }

  // The softening on the third line must leave the centre of the zero open.
  const zero = await rows.nth(2).evaluate(element => {
    const node = element.firstChild;
    const range = document.createRange();
    range.setStart(node, 1);
    range.setEnd(node, 2);
    const { x, y, width, height } = range.getBoundingClientRect();
    return { x, y, width, height };
  });
  const image = await page.screenshot({ clip: zero });
  function redness(start, end) {
    const samples = [...inkSamples(image, start, .34, end, .64)];
    return samples.reduce((sum, [r, g]) => sum + r - g, 0) / samples.length;
  }
  const centre = redness(.39, .61);
  expect(redness(.12, .34) - centre).toBeGreaterThan(38);
  expect(redness(.75, .97) - centre).toBeGreaterThan(38);
});

test('the browser renders selectable text, all seven entries and real controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('第54回県立神山高等学校文化祭特設ホームページ');
  const welcome = page.locator('.welcome h2');
  await expect(welcome).toHaveAccessibleName(/^ようこそ！\s*カンヤ祭特設ページへ$/);
  for (const [index, line] of ['ようこそ！', 'カンヤ祭特設ページへ'].entries()) {
    const row = welcome.locator('span').nth(index);
    expect(await selectedText(row)).toBe(line);
    await expect(row).toHaveAttribute('data-stroke', line);
  }
  await expect(page.locator('.updates li')).toHaveCount(7);
  await expect(page.locator('.scrolls button')).toHaveText(['総務委員会Blog', 'カンヤ祭掲示板', 'お問い合わせ']);
  const introduction = page.locator('.intro-copy');
  const selected = await selectedText(introduction);
  const lineTops = await introduction.evaluate(element => {
    const range = document.createRange();
    return [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => {
      range.selectNodeContents(node);
      return range.getBoundingClientRect().top;
    });
  });
  const zoom = (await page.locator('.page').boundingBox()).width / 1594;
  expect(lineTops).toHaveLength(4);
  for (const [i, y] of lineTops.entries()) {
    expect((y - lineTops[0]) / zoom).toBeCloseTo(i * 54, 1);
  }
  expect(selected.split('\n')).toEqual([
    'このホームページは、54回目を迎えます',
    '神山高校文化祭を全面的にサポートする目的の',
    'カンヤ祭公式ホームページです。',
    'カンヤ祭に関する最新情報をお届けします！',
  ]);
  // The second font layer follows every line of the paragraph. It should
  // neither duplicate the clipboard text nor be read by a screen reader.
  await expect(introduction).toHaveAttribute('data-stroke', selected);
  await expect(introduction).toMatchAriaSnapshot(`- paragraph: ${selected.replaceAll('\n', ' ')}`);
  await expect(page.locator('a')).toHaveCount(1);
  await expect(page.locator('video, canvas, iframe, footer, form')).toHaveCount(0);
  await expect(page.locator('button')).toHaveCount(10);
  for (const name of menuNames) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  for (const button of await page.getByRole('button').all()) {
    await button.click();
    expect(page.url()).toMatch(/\/$/);
  }
  expect(page.context().pages()).toHaveLength(1);
});

test('dragging across the outlined copy selects one line of actual text', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  async function drag(locator) {
    await locator.scrollIntoViewIfNeeded();
    const { x, y, width } = await locator.evaluate(el => {
      const range = new Range();
      range.selectNodeContents(el.firstChild);
      const r = range.getBoundingClientRect();
      return { x: r.x, y: r.y + r.height / 2, width: r.width };
    });
    await page.mouse.move(x + 1, y);
    await page.mouse.down();
    await page.mouse.move(x + width - 2, y, { steps: 10 });
    await page.mouse.up();
    return page.evaluate(() => getSelection().toString());
  }
  expect(await drag(page.locator('.intro-copy'))).toBe('このホームページは、54回目を迎えます');
  expect(await drag(page.locator('.updates li').first())).toBe('10月03日：来場者へのお願いを更新');
  // WebKit reserves drags inside native buttons for the control.
  if (browserName !== 'webkit') {
    expect(await drag(page.locator('.sale span span'))).toBe('通信販売');
    await expect(page).toHaveURL(/\/$/);
  }
  // Cross the entire second line, including the edges of the smaller
  // filter surface used at the native screen width.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(async () => (await page.locator('.page').boundingBox()).width).toBeCloseTo(1594, 1);
  const title = page.locator('.welcome h2 span + span');
  await page.evaluate(() => scrollTo(0, 776));
  expect(await drag(title)).toBe('カンヤ祭特設ページへ');
  await page.evaluate(() => scrollBy(0, 1));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(777);
  expect(await page.evaluate(() => getSelection().toString())).toBe('カンヤ祭特設ページへ');
  await page.mouse.click(100, 112); // Clear the existing selection in the margin.
  expect(await drag(title)).toBe('カンヤ祭特設ページへ');
});

// Chroma changes much less between the two scan lines of one tile than
// between successive tiles. Use channel differences to suppress changes
// in brightness. The cream letters on the violet shadow stand out in R-B.
function rowColour({ data, width, height }, x = 0, y = 0, w = width, h = height, channel = 1) {
  const delta = [0, 0];
  for (let row = y; row + 1 < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      const i = 4 * (row * width + col);
      const j = i + 4 * width;
      delta[row % 2] += Math.abs((data[i] - data[i+channel]) - (data[j] - data[j+channel]));
    }
  }
  return delta.map(value => 2 * value / (w * h));
}

test('a moving sheet keeps its ink on the screen grid without waiting for a scroll pause', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(500);
  await ready(page);
  // At the start of the first scroll the masthead is still visible.
  // Its colour grid must stay on the screen as the ink moves a row.
  for (const y of [154, 155]) {
    await page.evaluate(top => scrollTo(0, top), y);
    await page.clock.runFor(17);
    const png = PNG.sync.read(await page.screenshot({
      clip: { x: 358, y: 0, width: 1174, height: 68 },
    }));
    const [inside, between] = rowColour(png, 0, 0, png.width, png.height, 2);
    const label = `masthead at scroll offset ${y}`;
    if (browserName === 'chromium') expect(between - inside, label).toBeGreaterThan(1.5);
    else expect(between + inside, label).toBeGreaterThan(1);
  }
  // These offsets expose the menu, both welcome lines, the first log
  // entry and the first scroll at once. Reverse direction mid-gesture.
  for (const y of [874, 875, 877, 876]) {
    await page.evaluate(top => scrollTo(0, top), y);
    await page.clock.runFor(17);
    const png = PNG.sync.read(await page.screenshot());
    for (const [name, x, top, width, height, contrast] of [
      ['menu', 248, 962, 1420, 82, 2],
      ['welcome', 510, 1100, 935, 174, 2],
      ['date', 254, 1734, 600, 87, 3],
      ['blog', 1003, 1740, 680, 127, 3],
    ]) {
      const [inside, between] = rowColour(png, x, top - y, width, height, 2);
      const label = `${name} at scroll offset ${y}`;
      if (browserName === 'chromium') expect(between - inside, label).toBeGreaterThan(contrast);
      else expect(between + inside, label).toBeGreaterThan(contrast * .5);
    }
  }
});

test('jumping to the bottom paints the seven dates and three rolls on the first capture', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(500);
  await ready(page);
  await page.screenshot(); // Present the header before the entire viewport changes.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.clock.runFor(17);
  // Capture before querying bounds. A later paint can conceal an empty
  // compositor tile even though all the elements already have layout.
  const { data, width } = PNG.sync.read(await page.screenshot());
  const items = await page.locator('.updates li, .scrolls button').evaluateAll(nodes =>
    nodes.map(el => ({ name: el.textContent, ...el.getBoundingClientRect().toJSON() })));
  expect(items).toHaveLength(10);
  for (const { name, x, y, width: w, height: h } of items) {
    let ink = 0;
    for (let i = Math.round(y); i < y + h; i++) {
      for (let j = Math.round(x); j < x + w; j++) {
        const offset = 4 * (i * width + j);
        if (data[offset] - data[offset + 1] > 48) ink++;
      }
    }
    expect(ink / (w * h), name).toBeGreaterThan(.09);
  }
});

test('the red log ink stays aligned to screen rows after scrolling a single pixel', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  const first = page.locator('.updates li').first();
  // Compare neighbouring scan lines inside the log, excluding the rail.
  // In Blink the colour changes mostly between pairs of lines, even when
  // the lettering has moved by an odd number of physical pixels.
  async function colour() {
    return rowColour(PNG.sync.read(await page.screenshot({
      clip: { x: 254, y: 186, width: 582, height: 580 },
    })));
  }
  for (const y of [1566, 1565, 1566]) {
    await page.evaluate(top => scrollTo(0, top), y);
    if (browserName === 'chromium') {
      await expect.poll(async () => {
        const [inside, between] = await colour();
        return between - inside;
      }).toBeGreaterThan(4);
    } else {
      const [even, odd] = await colour();
      expect(even + odd).toBeGreaterThan(4);
    }
    expect(await selectedText(first)).toBe('10月03日：来場者へのお願いを更新');
    expect(await page.evaluate(() => scrollY)).toBe(y);
  }
});

test('resizing with a selection keeps one copy of the log and one hit area per scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await page.evaluate(() => {
    scrollTo(0, 1565);
    getSelection().selectAllChildren(document.querySelector('.updates li'));
  });
  const rolls = page.locator('.scrolls button');
  // Cross the native-pixel boundary in both directions. Blink uses two
  // sets of colour samples at 1920, but the text itself must stay put.
  for (const width of [1920, 1440, 1920]) {
    await page.setViewportSize({ width, height: width * 9 / 16 });
    await expect.poll(() => page.evaluate(() => document.querySelector('.page')
      .getBoundingClientRect().width)).toBeCloseTo(1594 * width / 1920, 1);
    expect(await page.evaluate(() => getSelection().toString())).toBe('10月03日：来場者へのお願いを更新');
    const hits = await rolls.evaluateAll(buttons => buttons.map(button => {
      const r = button.getBoundingClientRect();
      const hit = y => document.elementFromPoint(r.x + r.width / 2, y)?.closest('button');
      return hit(r.y + r.height / 2) === button && !hit(r.bottom + 8);
    }));
    expect(hits).toEqual([true, true, true]);
  }
  const url = page.url();
  for (const roll of await rolls.all()) await roll.click();
  expect(page.url()).toBe(url);
  expect(await page.evaluate(() => scrollY)).toBe(1565);
});

test('the red Blog descender clears the lower rule of the paper roll', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  await page.evaluate(y => scrollTo(0, y), scroll12(103));
  await sample(page, 103 - 61);
  const button = page.getByRole('button', { name: '総務委員会Blog' });
  const png = await button.screenshot();
  const red = (left, top, right, bottom) => Array.from(inkSamples(png, left, top, right, bottom))
    .filter(([r, g]) => r - g > 52 && g < 150).length;
  // Keep the opening in the bowl and the stroke below the baseline.
  expect(red(.84, .46, .858, .53)).toBe(0);
  expect(red(.826, .75, .875, .78)).toBeGreaterThan(8);
  expect(red(.826, .8, .875, .825)).toBe(0);
});

test('the fingertip catches the last scroll on its top edge and leaves in the gap', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const rolls = page.locator('.scrolls button');
  for (const [n, active] of [[119, -1], [120, 2], [121, 2], [122, -1], [123, 1]]) {
    await sample(page, n - 61);
    await page.evaluate(y => scrollTo(0, y), scroll12(n));
    await page.mouse.move(...cursor(12, n));
    const hovered = await rolls.evaluateAll(nodes => nodes.findIndex(node => node.matches(':hover')));
    expect(hovered, `frame ${n}`).toBe(active);
    expect(await cursorIcon(page)).toContain(active === -1 ? 'arrow.svg' : 'hand.svg');
  }
});

test('the seven menu labels spring up together without resizing their buttons', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  const buttons = page.locator('.festival-nav button');
  await expect(buttons).toHaveCount(menuNames.length);
  await sample(page, 14);
  if (browserName === 'chromium') await expect(buttons.first()).toHaveCSS('filter', /#rising-card/);
  const poses = [.33, .662, 1.006, 1.067, 1.132, 1];
  for (const [index, scale] of poses.entries()) {
    await sample(page, 15 + index);
    const labels = await buttons.evaluateAll(nodes => nodes.map(button => {
      const card = button.getBoundingClientRect();
      const type = button.firstElementChild.getBoundingClientRect();
      return {
        height: card.height,
        ratio: type.height / card.height,
        offset: type.top + type.height / 2 - card.top - card.height / 2,
      };
    }));
    for (const label of labels) {
      expect(label.height).toBeCloseTo(84, 1);
      expect(label.ratio).toBeCloseTo(scale, 3);
      if (index === 0) expect(label.offset).toBeGreaterThan(0);
      if (index === 4) expect(label.offset).toBeLessThan(0);
    }
  }
  if (browserName === 'chromium') await expect(buttons.first()).toHaveCSS('filter', /#card-lens/);
  await expect(buttons.nth(1)).toHaveCSS('font-family', /^KanyaMenu,/);
  await expect(buttons.nth(3)).toHaveCSS('font-family', /^Directions,/);
  await expect(buttons.nth(4).locator('span > span')).toHaveText(['来場者への', 'お願い']);
});

test('a menu card can turn while its lettering is still rising', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page);
  await sample(page, 15);
  const sale = page.getByRole('button', { name: '通信販売' });
  const box = await sale.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (const [step, rise, turn] of [[1, .662, .11], [2, 1.006, .35], [5, 1, 1]]) {
    const state = await sale.evaluate((el, { step, frame }) => {
      for (const a of document.getAnimations()) {
        a.pause();
        a.currentTime = (step + (a.animationName?.startsWith('turn') ? 0 : 15) + .02) * frame;
      }
      const { left, top, right, bottom } = el.getBoundingClientRect();
      const label = getComputedStyle(el.firstElementChild);
      return {
        height: el.firstElementChild.getBoundingClientRect().height / el.offsetHeight,
        fold: new DOMMatrix(label.transform).d,
        colour: getComputedStyle(el, '::before').backgroundColor,
        corners: [left + 2, right - 2].every(x => [top + 2, bottom - 2].every(y =>
          document.elementFromPoint(x, y)?.closest('button') === el)),
      };
    }, { step, frame });
    expect(state.fold).toBeCloseTo(turn, 3);
    expect(state.height).toBeCloseTo(rise * turn, 3);
    expect(state.colour).toBe(step < 2 ? 'rgb(189, 189, 212)' : 'rgb(161, 210, 186)');
    expect(state.corners).toBe(true);
    expect(await sale.boundingBox()).toEqual(box);
  }
});

test('menu flips inside a stable hit area, resets on exit and responds to the keyboard', async ({ page, browserName }) => {
  await ready(page);
  await sample(page, 70);
  const menu = page.locator('.festival-nav');
  const link = page.getByRole('button', { name: 'リンク' });
  const sale = page.getByRole('button', { name: '通信販売' });
  const tint = btn => btn.evaluate(el => getComputedStyle(el, '::before').backgroundColor);
  await menu.scrollIntoViewIfNeeded();
  const rect = await link.boundingBox();
  await page.mouse.move(rect.x + 4, rect.y + 3);
  const pose = async n => {
    await sample(page, n);
    return link.evaluate(el => {
      const face = new DOMMatrix(getComputedStyle(el, '::before').transform);
      const ink = new DOMMatrix(getComputedStyle(el.firstElementChild).transform);
      const { left, top, right, bottom } = el.getBoundingClientRect();
      const corners = [left + 2, right - 2].every(x => [top + 2, bottom - 2].every(y =>
        document.elementFromPoint(x, y)?.closest('button') === el));
      return [face.d, ink.d, Math.sign(ink.c), corners && el.matches(':hover')];
    });
  };
  // The face turns green as the letters reappear. There is one smaller
  // rebound before both settle. All four corners remain clickable.
  const stages = [
    [.975, .82, -1], [.337, .11, -1], [.682, .35, 1],
    [.994, .985, -1], [.89, .87, -1], [1, 1, 0],
  ];
  for (const [n, [card, ink, lean]] of stages.entries()) {
    const [height, typeHeight, direction, hit] = await pose(n);
    expect(height).toBeCloseTo(card, 3);
    expect(typeHeight).toBeCloseTo(ink, 3);
    expect(direction).toBe(lean);
    expect(hit).toBe(true);
    expect(await link.boundingBox()).toEqual(rect);
    expect(await tint(link)).toBe(n < 2 ? 'rgb(188, 186, 210)' : 'rgb(161, 210, 186)');
  }
  expect(await cursorIcon(page)).toContain('hand.svg');
  await sale.hover();
  await sample(page, 6);
  expect(await tint(link)).toBe('rgb(188, 186, 210)');
  expect(await tint(sale)).toBe('rgb(161, 210, 186)');
  await page.mouse.move(5, 5);
  expect(await tint(sale)).toBe('rgb(189, 189, 212)');
  await schoolLink(page).focus();
  // In WebKit on macOS, Option-Tab traverses all controls.
  const optionTab = browserName === 'webkit' && process.platform === 'darwin';
  await page.keyboard.press(optionTab ? 'Alt+Tab' : 'Tab');
  const top = page.getByRole('button', { name: 'TOP' });
  await expect(top).toBeFocused();
  await sample(page, 6);
  expect(await tint(top)).toBe('rgb(161, 210, 186)');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/$/);
});

test('school toolbar labels stay selectable and underline independently', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/school.html');
  const buttons = page.getByRole('navigation', { name: 'サイトメニュー' }).getByRole('button');
  const names = ['TOP', 'サイトマップ', 'English'];
  await expect(buttons).toHaveText(names);
  for (const [i, label] of names.entries()) {
    const button = buttons.nth(i);
    expect(await selectedText(button)).toBe(label);
    const box = await button.boundingBox();
    const start = await button.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().x;
    });
    expect(Math.abs(start - [258, 389, 650][i]), label).toBeLessThan(1.1);
    await button.hover();
    await expect(button).toHaveCSS('text-decoration-line', 'underline');
    expect(await button.boundingBox()).toEqual(box);
    await page.mouse.move(0, 0);
    await expect(button).toHaveCSS('text-decoration-line', 'none');
  }
});

test('the two notice dates stay selectable and align at the month and day', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/school.html');
  const headings = page.locator('.bulletin h3');
  await expect(headings).toHaveText(['NEW10月03日', '10月27日']);
  const dates = headings.locator('time');
  for (const [i, day] of ['03', '27'].entries()) {
    const date = dates.nth(i);
    await expect(date).toHaveAttribute('datetime', `10-${day}`);
    expect(await selectedText(date)).toBe(`10月${day}日`);
    const columns = await date.evaluate(el => {
      const range = document.createRange();
      return [0, 2, 3, 5].map(j => {
        range.setStart(el.firstChild, j);
        range.setEnd(el.firstChild, j + 1);
        return range.getBoundingClientRect().left;
      });
    });
    // 月 and 日 align even though the second zero sits closer to 月.
    const expected = [794, 851, i === 0 ? 891 : 893, 955];
    columns.forEach((x, j) => expect(Math.abs(x - expected[j])).toBeLessThan(1));
  }
});

test('notice copy preserves the full-width space, line breaks and button baseline', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/school.html');
  const copy = page.locator('div.news p');
  expect((await selectedText(copy.first())).split('\n')).toEqual([
    'いよいよ恒例のカンヤ祭を明日から開',
    '催致します。',
    'ご家族、ご友人の方をお誘いの上ぜひ',
    'ご来場ください。',
  ]);
  const schedule = copy.nth(1);
  expect(await selectedText(schedule)).toBe('日程　10月4日～10月6日');
  const columns = await schedule.evaluate(el => {
    const node = el.firstChild;
    const range = document.createRange();
    return [node.data.indexOf('1'), node.length - 1].map(i => {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      return range.getBoundingClientRect().x;
    });
  });
  expect(Math.abs(columns[0] - 1102.25)).toBeLessThan(1);
  expect(Math.abs(columns[1] - 1347)).toBeLessThan(1);

  const more = page.getByRole('button', { name: 'カンヤ祭とは' });
  const box = await more.boundingBox();
  expect(box.y).toBeCloseTo(909, 1);
  await more.hover();
  await expect(more).toHaveCSS('text-decoration-line', 'underline');
  expect(await more.boundingBox()).toEqual(box);
  await page.mouse.move(0, 0);
  await expect(more).toHaveCSS('text-decoration-line', 'none');
});

test('the red ink in 外 is lighter than in 動 and stops at the edges of the strokes', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/school.html');
  const label = page.locator('.directory button').nth(1).locator('span');
  const { data, width } = PNG.sync.read(await page.screenshot({
    clip: { x: 421, y: 606, width: 169, height: 56 },
  }));
  function meanRed(start) {
    let sum = 0, count = 0;
    for (let y = 0; y < 56; y++) {
      for (let x = start; x < start + 56; x++) {
        const i = 4 * (y * width + x);
        if (data[i + 1] >= 36) continue;
        count++;
        sum += data[i];
      }
    }
    // An empty mask loses the type. A solid fill covers the entire button.
    expect(count).toBeGreaterThan(250);
    expect(count).toBeLessThan(1000);
    return sum / count;
  }
  expect(meanRed(0) - meanRed(113)).toBeGreaterThan(15);
  expect(await selectedText(label)).toBe('課外活動紹介');
  await label.hover();
  await expect(label).toHaveCSS('background-image', 'none');
  await expect(label).toHaveCSS('color', 'rgb(58, 19, 8)');
  await page.mouse.move(0, 0);
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(label).toHaveCSS('background-image', 'none');
  await expect(label).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
});

test('school directory labels keep their own hit areas, including the cropped last row', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/school.html');
  const nav = page.getByRole('navigation', { name: '学校案内' });
  const buttons = nav.getByRole('button');
  const names = ['学校', '課外活動紹介', '行事', '部活動', '保護者の方へ', '学校長より'];
  await expect(buttons).toHaveText(names);
  for (const [i, label] of names.entries()) {
    const button = buttons.nth(i);
    const rect = await button.boundingBox();
    const idle = await button.evaluate(el => getComputedStyle(el).backgroundColor);
    // The bottom row only shows its upper part in the shot.
    const y = rect.y + Math.min(rect.height, 1080 - rect.y) / 2;
    await page.mouse.move(rect.x + 20, y);
    await expect(button).toHaveCSS('color', 'rgb(58, 19, 8)');
    await expect(button).not.toHaveCSS('background-color', idle);
    expect(await button.boundingBox(), label).toEqual(rect);
    await page.mouse.move(rect.x + rect.width - 3, y);
    expect(await button.evaluate(el => el.matches(':hover')), label).toBe(true);
    await page.mouse.move(rect.x + rect.width + 4, y);
    await expect(button).toHaveCSS('background-color', idle);
  }

  const kana = await buttons.last().evaluate(el => {
    const range = document.createRange();
    const selection = getSelection();
    const node = el.firstChild;
    return ['よ', 'り'].map(char => {
      const i = node.data.indexOf(char);
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      selection.addRange(range);
      const text = selection.toString();
      selection.removeAllRanges();
      const { left, right } = range.getBoundingClientRect();
      return { left, right, text };
    });
  });
  expect(kana.map(({ text }) => text)).toEqual(['よ', 'り']);
  // WebKit rounds ranges outwards. Both edges should fall just before
  // the short stroke of り, which starts near x=583.
  expect(kana[0].right).toBeCloseTo(582, 0);
  expect(Math.abs(kana[1].left - 582)).toBeLessThan(1);
  expect(kana[1].right).toBeCloseTo(616, 0);
});

test('the sign swings around its pin on every visit, stops when left and respects motion settings', async ({ page }) => {
  await ready(page, '/school.html');
  const hanging = page.locator('.hanging');
  const pin = page.locator('.pin');
  const anchor = await pin.boundingBox();
  for (let visit = 0; visit < 2; visit++) {
    await board(page).hover();
    await expect(hanging).toHaveCSS('animation-name', 'swing');
    await sample(page, 9);
    const angle = await hanging.evaluate(el => {
      const m = new DOMMatrix(getComputedStyle(el).transform);
      return Math.atan2(m.b, m.a) * 180 / Math.PI;
    });
    expect(angle).toBeCloseTo(-7, 2);
    expect(await pin.boundingBox()).toEqual(anchor);
    await page.mouse.move(12, 10);
    await expect(hanging).toHaveCSS('transform', 'none');
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await board(page).hover();
  await expect(hanging).toHaveCSS('transform', 'none');
});

test('both lines of the hanging sign stay selectable and clickable through the swing', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/school.html');
  const link = board(page);
  await link.hover();
  for (const n of [1, 9, 14, 25]) {
    await sample(page, n);
    const text = await selectedText(link.locator('.wood'));
    expect(text.replace(/\s/g, '')).toBe(boardName.replace(' ', ''));
    const hits = await link.evaluate(el => {
      const wire = el.querySelector('path');
      const eye = wire.getPointAtLength(wire.getTotalLength() / 2).matrixTransform(wire.getScreenCTM());
      const pin = document.querySelector('.pin').getBoundingClientRect();
      const attached = eye.x > pin.left && eye.x < pin.right && eye.y > pin.top && eye.y < pin.bottom;
      const walker = document.createTreeWalker(el.querySelector('.wood'), NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const missed = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        for (let i = 0; i < node.length; i++) {
          if (!node.data[i].trim()) continue;
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const { x, y, width, height } = range.getBoundingClientRect();
          const hit = document.elementFromPoint(x + width / 2, y + height / 2);
          if (!width || !height || hit?.closest('a') !== el) missed.push(node.data[i]);
        }
      }
      return { attached, missed };
    });
    expect(hits).toEqual({ attached: true, missed: [] });
  }
});

test('only the two existing pages link to each other, with a brief screen clear on entry', async ({ page }) => {
  await ready(page, '/school.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('県立神山高等学校');
  expect(await selectedText(page.locator('h1 span'))).toBe('県立神山高等学校');
  await expect(page.locator('.bulletin')).toContainText('いよいよ恒例のカンヤ祭を明日から開');
  await expect(page.locator('a')).toHaveCount(1);
  await expect(page.locator('button')).toHaveCount(10);
  await expect(page.locator('video, canvas, iframe, form')).toHaveCount(0);
  for (const button of await page.getByRole('button').all()) {
    await button.click();
    await expect(page).toHaveURL(/\/school\.html$/);
  }
  await board(page).click();
  await expect(page.locator('body')).toHaveClass('loading');
  await expect(page.locator('.school-screen')).toHaveCSS('opacity', '0');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.festival-nav')).toContainText('通信販売');
  await schoolLink(page).click();
  await expect(page).toHaveURL(/\/school\.html$/);
  await expect(board(page)).toBeVisible();
});

for (const [width, height, deviceScaleFactor] of [[1920, 1080, 1], [390, 844, 3]]) {
  test(`the sign hands the first sky frame to the festival at ${width}px`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, viewport: { width, height }, deviceScaleFactor });
    try {
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(500);
      await ready(page, '/school.html');
      await board(page).click();
      await page.clock.runFor(780);
      await expect(page.locator('.opening-sky')).toBeHidden();
      await page.clock.runFor(30);
      await expect(page.locator('.opening-sky')).toBeVisible();
      const point = cursor(12, 61).map(v => v * width / 1920);
      await page.mouse.move(...point);
      // The paper first appears at frame 19 of the click. Only the
      // lights are starting here. The pointer is already unwinding.
      await sample(page, 19);
      await page.locator('.lights span').evaluateAll((nodes, time) => {
        for (const node of nodes) for (const a of node.getAnimations()) a.currentTime = time;
      }, .02 * frame);
      const first = PNG.sync.read(await page.screenshot());

      // Compare against a fresh visit at frame zero, including the lower
      // arc that only fits on screen when the window is tall enough.
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await page.clock.runFor(17);
      await page.waitForFunction(() => document.querySelector('.carrier').getAnimations().length > 0);
      await page.mouse.move(...point);
      await sample(page, 0);
      const next = PNG.sync.read(await page.screenshot());
      expect(next.data.length).toBe(first.data.length);
      let difference = 0;
      for (let i = 0; i < first.data.length; i++) difference += Math.abs(first.data[i] - next.data[i]);
      expect(difference / (first.width * first.height * 3)).toBeLessThan(.08);
    } finally {
      await page.close();
    }
  });
}

test('returning to the school releases the sign and the waiting pointer', async ({ page }) => {
  await ready(page, '/school.html');
  await board(page).click();
  await page.waitForURL(/\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/school\.html$/);
  await expect(page.locator('body')).not.toHaveClass(/loading|opening/);
  await expect(page.locator('.opening-sky')).toHaveCount(0);
  await expect(page.locator('.school-screen')).toHaveCSS('opacity', '1');
  expect(await page.evaluate(() => document.getAnimations().some(a => a.id === 'busy'))).toBe(false);
  await board(page).hover();
  await expect(page.locator('.hanging')).toHaveCSS('animation-name', 'swing');
});

test('the hand and waiting arrow paint on the first frame without a fresh request', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(500);
  await ready(page, '/school.html');
  // The sign must still change cursors after the connection goes away.
  await page.route(/\/(hand|wait-arrow)\.svg/, route => route.abort());
  const blue = async (x, y, width, height) => {
    const { data } = PNG.sync.read(await page.screenshot({ clip: { x, y, width, height } }));
    let sum = 0;
    for (let i = 2; i < data.length; i += 4) sum += data[i];
    return sum / (width * height);
  };
  const [x, y] = cursor(12, 28);
  await page.mouse.move(x, y);
  await sample(page, 0);
  expect(await blue(x, y + 27, 10, 10)).toBeGreaterThan(195);
  const [tipX, tipY] = cursor(12, 42);
  await page.mouse.click(tipX, tipY);
  await sample(page, 0);
  expect(await blue(tipX + 4, tipY + 11, 7, 9)).toBeGreaterThan(175);
});

test('the wait cursor reverses before navigation and clears during the festival intro', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(500);
  await ready(page, '/school.html');
  const box = await board(page).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  // The transparent cover must hide the operating system's cursor
  // while the blue ring is drawn. The board holds for exactly 4 frames.
  const cover = page.locator('.viewport');
  const sheet = page.locator('.school-screen');
  await sample(page, 3);
  await expect(sheet).toHaveCSS('opacity', '1');
  expect(await cover.evaluate(el => getComputedStyle(el, '::after').cursor)).toBe('none');
  await sample(page, 4);
  await expect(sheet).toHaveCSS('opacity', '0');
  const ring = page.locator('#screen-pointer span');
  const phase = async n => {
    await sample(page, n);
    return ring.evaluate(el => {
      const position = getComputedStyle(el, '::before').maskPosition;
      return parseFloat(position) / 10;
    });
  };
  expect(await phase(12)).toBe(3);
  expect(await phase(14)).toBe(5);
  const glint = () => ring.evaluate(el => getComputedStyle(el, '::after').maskPosition);
  const beforeTurn = await glint();
  expect(await phase(15)).toBe(5);
  expect(await glint()).not.toBe(beforeTurn);
  expect(await phase(18)).toBe(2);
  // Inspect the rendered tiles over the cleared screen. A broken SVG
  // reference could leave a correctly stepping but invisible mask.
  const clip = await ring.boundingBox();
  const { data, width, height } = PNG.sync.read(await page.screenshot({ clip }));
  let blue = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 2] - data[i] > 34 && data[i + 1] > data[i] + 18) blue++;
  }
  expect(blue / (width * height)).toBeGreaterThan(.08);
  expect(blue / (width * height)).toBeLessThan(.45);
  const pointer = page.locator('#screen-pointer');
  await page.mouse.move(40, 50);
  await expect(pointer).toHaveCSS('translate', '40px 50px');
  await page.clock.resume();
  await page.waitForURL(/\/$/);
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-enter'));
  await expect(pointer).toHaveCSS('visibility', 'visible');
  await expect(pointer).toHaveCSS('translate', '40px 50px');
  expect(await page.evaluate(() => sessionStorage.getItem('kanya:entrance-pointer'))).toBeNull();
  expect(await phase(0)).toBe(1);
  expect(await phase(1)).toBe(0);
  expect(await phase(2)).toBe(10);
  // At frame 74 the inner reflections briefly form a hollow square.
  // Measure its upper and lower edges against the sky through the hole.
  const [x, y] = cursor(12, 74);
  await page.mouse.move(x, y);
  await sample(page, 74 - 61);
  const inset = { x: x + 56, y: y + 17, width: 3, height: 12 };
  const pixels = PNG.sync.read(await page.screenshot({ clip: inset }));
  const green = row => {
    const index = row * pixels.width * 4;
    return (pixels.data[index + 1] + pixels.data[index + 5] + pixels.data[index + 9]) / 3;
  };
  const middle = (green(5) + green(6)) / 2;
  expect(Math.max(green(1), green(2), green(3))).toBeGreaterThan(middle + 10);
  expect(Math.max(green(8), green(9), green(10))).toBeGreaterThan(middle + 10);
  await sample(page, 16);
  await expect(ring).toHaveCSS('opacity', '1');
  await sample(page, 17);
  await expect(ring).toHaveCSS('opacity', '0');
  await page.reload();
  await expect(pointer).toHaveCSS('visibility', 'hidden');
});

test('episode 15 opens at the correct scale with the in-progress title and a green mail-order rollover', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15');
  const title = page.locator('.open');
  await expect(page.locator('.mascot')).toHaveAttribute('src', /mascot\.svg#daylight$/);
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS('font-family', /^Raised,/);
  expect(await selectedText(title)).toBe('開催中');
  await expect(page.locator('.count-title')).toHaveAttribute('data-shadow', 'カンヤ祭');
  await expect(page.locator('.remaining')).toBeHidden();
  await expect(page.locator('.until')).toBeHidden();
  expect(await page.evaluate(() => scrollY)).toBe(572);
  const sale = page.getByRole('button', { name: '通信販売' });
  const box = await sale.boundingBox();
  expect(box.width).toBeCloseTo(213, 0);
  expect(box.y).toBeCloseTo(457, 0);
  await page.mouse.move(...cursor(15, 45));
  await sample(page, 0);
  expect(await sale.evaluate(el => el.matches(':hover'))).toBe(false);
  expect(await sale.evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(193, 190, 213)');
  await page.mouse.move(...cursor(15, 46));
  await sample(page, 0);
  expect(await sale.evaluate(el => el.matches(':hover'))).toBe(true);
  expect(await sale.evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(165, 213, 189)');
  expect(await cursorIcon(page)).toContain('arrow.svg');
  await sale.click();
  await expect(page).toHaveURL(/\?episode=15$/);
  await ready(page, '/?episode=15&view=closeup');
  await expect(title).toHaveCSS('font-family', /^Calendar,/);
  const insert = await sale.boundingBox();
  expect(Math.abs(insert.x - 434)).toBeLessThan(3);
  expect(Math.abs(insert.y - 286)).toBeLessThan(3);
  expect(Math.abs(insert.width - 1020)).toBeLessThan(3);
  const reflectedLight = () => page.locator('.nav-band, .nav-rules').evaluateAll(nodes =>
    nodes.map(node => getComputedStyle(node).backgroundImage));
  await page.mouse.move(120, 80);
  const unlit = await reflectedLight();
  const [px, py] = cursor(15, 108);
  await page.mouse.move(px, py);
  await sample(page, 6);
  await expect(page.locator('.sale:hover')).toHaveCount(1);
  await expect(page.locator('#screen-pointer')).toHaveCSS('translate', `${px}px ${py}px`);
  expect(await cursorIcon(page)).toContain('arrow.svg#detail');
  // Sample the dark rim and the pale core independently of the card.
  // Average several scan lines so their phase cannot hide a missing rim.
  const clip = { x: px + 3, y: py + 56, width: 32, height: 16 };
  const arrow = PNG.sync.read(await page.screenshot({ clip }));
  function brightness(column) {
    let total = 0;
    for (let y = 0; y < arrow.height; y++) {
      for (let x = column; x < column + 6; x++) {
        const i = (y * arrow.width + x) * 4;
        total += arrow.data[i] + arrow.data[i + 1] + arrow.data[i + 2];
      }
    }
    return total / (arrow.height * 6 * 3);
  }
  expect(brightness(0)).toBeLessThan(110);
  expect(brightness(26)).toBeGreaterThan(190);
  await expect(page.locator('button')).toHaveCount(10);
  expect(await sale.evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(157, 206, 179)');
  // Firefox uses a solid fill and shades just the edges at this scale.
  if (browserName !== 'firefox') {
    const lit = await reflectedLight();
    expect(lit).toHaveLength(2);
    lit.forEach((paint, i) => expect(paint).not.toBe(unlit[i]));
  }
  await page.mouse.move(120, 80);
  await sample(page, 12);
  expect(await reflectedLight()).toEqual(unlit);
  expect(await sale.evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(182, 179, 207)');
});

test('the enlarged sale lettering stays registered when motion is turned off', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15&view=closeup');
  await page.mouse.move(...cursor(15, 93));
  await expect(page.locator('.sale:hover')).toHaveCount(1);
  await page.evaluate(async () => {
    const turns = document.getAnimations().filter(a => a.animationName?.startsWith('turn'));
    await Promise.all(turns.map(a => a.finished));
  });
  // Include all four faces and their shadows, clear of the arrow and walkers.
  const clip = { x: 496, y: 305, width: 826, height: 386 };
  const ink = async () => PNG.sync.read(await page.screenshot({ clip })).data;
  const settled = await ink();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  const still = await ink();
  let difference = 0;
  for (let i = 0; i < still.length; i++) {
    if (i % 4 !== 3) difference += Math.abs(still[i] - settled[i]);
  }
  expect(difference / (still.length * .75)).toBeLessThan(.5);
});

test('the pink walker crosses the sale card and plants each foot below the top rule', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15&view=closeup');
  const clip = { x: 440, y: 219, width: 260, height: 46 };
  // Read the rendered silhouette. A correct SVG transform can still lose
  // the point of the shoe when the navigation clips its moving children.
  for (const [n, left, right] of [[95, 588, 665], [108, 562, 585], [120, 484, 561]]) {
    await sample(page, n - 84);
    const { data, width } = PNG.sync.read(await page.screenshot({ clip }));
    const pink = (first, end) => {
      const ink = [];
      for (let x = 0; x < width; x++) {
        let contrast = 0;
        for (let y = first; y < end; y++) {
          const i = 4 * (width * (y - clip.y) + x);
          contrast += data[i] - data[i+2];
        }
        if (contrast / (end-first) > 10) ink.push(clip.x + x);
      }
      return ink;
    };
    const feet = pink(219, 236);
    expect(Math.abs(feet[0] - left)).toBeLessThan(7);
    expect(Math.abs(feet.at(-1) - right)).toBeLessThan(7);
    if (n !== 108) expect(pink(255, 261).length).toBeGreaterThan(2);
  }
});

test('the last n in CountDown keeps its violet stems over the moving arc', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15');
  await sample(page, 54 - 18);
  const label = page.locator('.count-label');
  expect(await selectedText(label)).toBe('CountDown');
  // Average a full band of the monitor grille. The gradient inside the
  // stems is bluer than the gap even where the arc passes behind them.
  const ink = x => greenMinusBlue(page, { x, y: 280, width: 14, height: 50 });
  const gap = await ink(1640);
  for (const x of [1614, 1664]) {
    const contrast = gap - await ink(x);
    expect(contrast).toBeGreaterThan(10);
    expect(contrast).toBeLessThan(21);
  }
});

test('the raised 中 has a light rim, an orange face and a dark side between two openings', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15');
  await sample(page, 50 - 18);
  const clip = { x: 1488, y: 309, width: 90, height: 5 };
  const { data, width, height } = PNG.sync.read(await page.screenshot({ clip }));
  const rgb = x => {
    const mean = [0, 0, 0];
    for (let y = 0; y < height; y++) {
      for (let i = x - clip.x; i < x - clip.x + 4; i++) {
        for (let c = 0; c < 3; c++) mean[c] += data[4 * (width * y + i) + c] / (4 * height);
      }
    }
    return mean;
  };
  const [left, rim, face, side, right] = [1488, 1510, 1519, 1528, 1537].map(rgb);
  expect(rim[1]).toBeGreaterThan(face[1] + 40);
  expect(face[0]).toBeGreaterThan(face[2] + 80);
  expect(side[0]).toBeLessThan(face[0] - 40);
  for (const gap of [left, right]) expect(gap[2]).toBeGreaterThan(face[2] + 35);
});

test('the sale label keeps four text advances in both shots and a wider 通 than the directions', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const path of ['/?episode=15', '/?episode=15&view=closeup']) {
    await ready(page, path);
    const label = page.locator('.festival-nav .sale span span');
    expect(await selectedText(label)).toBe('通信販売');
    const widths = await label.evaluate(el => {
      const range = document.createRange();
      const card = el.closest('button').getBoundingClientRect();
      // WebKit rounds each selection rectangle outwards. Measure the
      // distance between successive starts so those edges only count once.
      const advances = node => {
        const starts = Array.from(node.textContent, (_, i) => {
          range.setStart(node.firstChild, i);
          range.setEnd(node.firstChild, i + 1);
          return range.getBoundingClientRect().left;
        });
        const end = node.getBoundingClientRect().right;
        return starts.map((x, i) => ((starts[i + 1] ?? end) - x) / card.width);
      };
      const narrow = document.querySelector('.festival-nav .directions span span');
      return {
        label: el.getBoundingClientRect().width / card.width,
        letters: advances(el),
        narrow: advances(narrow)[1],
      };
    });
    expect(widths.label).toBeCloseTo(.811, 2);
    for (const width of widths.letters) {
      expect(width).toBeGreaterThan(.195);
      expect(width).toBeLessThan(.214);
    }
    expect(widths.narrow).toBeCloseTo(.154, 2);
  }
});

test('the magnified cards keep distinct hit areas through a resize and a flip', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15&view=closeup');
  const sale = page.getByRole('button', { name: '通信販売' });
  await sale.evaluate(el => {
    el.addEventListener('click', () => { el.dataset.tapped = 'yes'; });
  });
  for (const [width, height] of [[1920, 1080], [1280, 720], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => Math.abs((await sale.boundingBox()).width - 1020 * width / 1920)).toBeLessThan(2);
    const { x, y, width: w, height: h } = await sale.boundingBox();
    await page.mouse.move(x - w * .06, y + h / 2);
    await expect(page.locator('.two-lines:hover')).toHaveCount(1);
    await page.mouse.move(x + w * .02, y + h * .1);
    await sample(page, 1);
    await expect(page.locator('.sale:hover')).toHaveCount(1);
    // The face is nearly edge-on. The opposite corner still accepts a click.
    await sale.evaluate(el => delete el.dataset.tapped);
    await page.mouse.click(x + .98 * w, y + .9 * h);
    await expect(sale).toHaveAttribute('data-tapped', 'yes');
    await expect(page).toHaveURL(/\?episode=15&view=closeup$/);
    await page.mouse.move(x + w * 1.06, y + h / 2);
    await expect(page.locator('.festival-nav button:last-child:hover')).toHaveCount(1);
  }
});

test('the close-up stride crosses and plants each foot just below the band edge', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15&view=closeup');
  const legs = page.locator('.carrier .legs path');
  const feet = async n => {
    await sample(page, n);
    return legs.evaluateAll(paths => paths.map(path => {
      // The bounds of a rotated SVG can include empty corners. Track
      // the toe itself in viewport coordinates on all three engines.
      const { x, y } = new DOMPoint(0, 85).matrixTransform(path.getScreenCTM());
      return { x, y };
    }));
  };
  const [a, b] = await feet(0);
  const line = (await page.locator('.festival-nav').boundingBox()).y;
  expect(a.y).toBeLessThan(line);
  expect(b.y).toBeGreaterThan(line);
  const [left, right] = await feet(11);
  expect(right.x - left.x).toBeGreaterThan(60);
  const [cross, other] = await feet(24);
  expect(Math.abs(cross.x - other.x)).toBeLessThan(4);
  expect(cross.y).toBeGreaterThan(other.y);
  const [front, back] = await feet(37);
  expect(front.x - back.x).toBeGreaterThan(60);
  expect(Math.abs(left.x - back.x - 105)).toBeLessThan(2);
});

test('the two sleeves trade sides and change width on the return swing', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15&view=closeup');
  const hands = async (frame, x, leftEdge, rightEdge) => {
    await sample(page, frame - 84);
    // The curved sleeves and WebKit's fixed paths have different end
    // points. Check the visible pink edges against the two source poses.
    const clip = { x, y: 149, width: 220, height: 25 };
    const { data, width, height } = PNG.sync.read(await page.screenshot({ clip }));
    const pink = [];
    for (let col = 2; col < width - 2; col++) {
      for (let row = 2; row < height - 2; row++) {
        let tint = 0;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const i = ((row + dy) * width + col + dx) * 4;
            tint += data[i] - data[i + 1];
          }
        }
        if (tint > 25 * 20) {
          pink.push(x + col);
          break;
        }
      }
    }
    expect(Math.abs(pink[0] - leftEdge)).toBeLessThanOrEqual(4);
    expect(Math.abs(pink.at(-1) - rightEdge)).toBeLessThanOrEqual(4);
    return page.locator('.carrier .arms path').evaluateAll(arms => arms.map(arm => {
      const point = arm.getPointAtLength(arm.getTotalLength()).matrixTransform(arm.getScreenCTM());
      const shoulder = arm.getPointAtLength(0).matrixTransform(arm.getScreenCTM());
      return { reach: point.x - shoulder.x, width: parseFloat(getComputedStyle(arm).strokeWidth) };
    }));
  };
  const [left, right] = await hands(93, 513, 546, 684);
  expect(left.reach).toBeLessThan(-70);
  expect(right.reach).toBeGreaterThan(40);
  expect(left.width).toBeLessThan(right.width);
  const [front, back] = await hands(121, 402, 445, 581);
  expect(front.reach).toBeGreaterThan(50);
  expect(back.reach).toBeLessThan(-60);
  expect(front.width).toBeGreaterThan(back.width);
});

test('panning out of the insert reveals the arc at the matching point in the wide shot', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const arc = page.locator('.bubble');
  const angle = () => arc.evaluate(el => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return Math.atan2(m.b, m.a) * 180 / Math.PI;
  });
  await ready(page, '/?episode=15');
  await sample(page, 79);
  const wide = await angle();
  expect(wide).toBeCloseTo(-13.875, 2);
  await ready(page, '/?episode=15&view=closeup');
  const origin = await page.evaluate(() => [scrollX, scrollY]);
  await expect(arc).toBeHidden();
  await sample(page, 13);
  await page.evaluate(() => scrollTo(scrollX, 0));
  await expect(arc).toBeVisible();
  expect(await angle()).toBeCloseTo(wide, 2);
  await page.evaluate(([x, y]) => scrollTo(x + 360, y), origin);
  await expect(arc).toBeVisible();
  await page.evaluate(([x, y]) => scrollTo(x, y), origin);
  await expect(arc).toBeHidden();
});

test('reduced motion is live, retains hover feedback and does not hide content', async ({ page }) => {
  await ready(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.locator('.remaining strong')).toBeVisible();
  await expect(page.locator('.masthead')).toHaveCSS('opacity', '1');
  const link = page.getByRole('button', { name: 'リンク' });
  await link.hover();
  expect(await link.evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(161, 210, 186)');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
  await expect(page.locator('.masthead')).toHaveCSS('opacity', '1');
});

test('forced colors keep the countdown legible without the grille or simulated pointer', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await ready(page);
  const day = page.locator('.day');
  await expect(day).toHaveCSS('font-family', /^Calendar,/);
  expect(await selectedText(day)).toBe('日');
  await day.hover();
  await expect(page.locator('#screen-pointer')).toBeHidden();
  expect(await page.evaluate(() => ['::before', '::after'].every(pseudo =>
    getComputedStyle(document.body, pseudo).display === 'none'))).toBe(true);
  await ready(page, '/school.html');
  const title = page.locator('h1 span');
  await expect(title).toHaveCSS('filter', 'none');
  expect(await selectedText(title)).toBe('県立神山高等学校');
});

test('the school entrance is usable again after browser history navigation', async ({ page }) => {
  await ready(page, '/school.html');
  await board(page).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/school\.html$/);
  await expect(page.locator('body')).not.toHaveClass('loading');
  await expect(page.locator('.school-screen')).toHaveCSS('opacity', '1');
  await board(page).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/$/);
});

test('resizing preserves the visible region of the festival at both magnifications', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/?episode=15', '/?episode=15&view=closeup']) {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await ready(page, path);
    const sale = page.locator('.sale');
    const initial = await sale.boundingBox();
    for (const [width, height] of [[1280, 720], [1680, 1050], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await expect.poll(async () => {
        const current = await sale.boundingBox();
        return Math.max(...['x', 'y', 'width', 'height'].map(k =>
          Math.abs(current[k] - initial[k] * width / 1920)));
      }).toBeLessThan(3);
      await expect(sale).toBeInViewport();
    }
  }
});

test('dragging the window edge retains the current point even after panning the insert', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 810 });
  await ready(page, '/?episode=15&view=closeup');
  const sale = page.locator('.sale');
  const start = await sale.boundingBox();
  // A succession of small resizes used to compound the rounding of the
  // scroll position. A single jump between the same two sizes hid it.
  for (const pan of [0, 120]) {
    if (pan) await page.evaluate(by => window.scrollBy(-by, by), pan);
    const initial = await sale.boundingBox();
    expect(initial.y).toBeCloseTo(start.y - pan, 0);
    for (let i = 1; i <= 14; i++) {
      await page.setViewportSize({ width: 1440 + i * 3, height: 810 });
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    await page.setViewportSize({ width: 1440, height: 810 });
    await expect.poll(async () => {
      const { x, y } = await sale.boundingBox();
      return Math.max(Math.abs(x - initial.x), Math.abs(y - initial.y));
    }).toBeLessThan(1);
  }
});

test('an enlarged window keeps the bottom right corner of the insert in view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 960, height: 540 });
  await ready(page, '/?episode=15&view=closeup');
  const sheet = page.locator('.page');
  await page.evaluate(() => {
    const root = document.documentElement;
    scrollTo(root.scrollWidth - innerWidth - 5, root.scrollHeight - innerHeight - 7);
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  const start = await sheet.boundingBox();
  // Increasing just the height clips the last rows. The next resize
  // should restore the point the visitor chose along both axes.
  for (const [width, height] of [[1440, 810], [1440, 1120], [960, 540]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => {
      const rect = await sheet.boundingBox();
      const x = start.x * width / 960;
      const y = Math.max(start.y * width / 960, height - rect.height);
      return Math.max(Math.abs(rect.x - x), Math.abs(rect.y - y));
    }).toBeLessThan(2);
  }
});

test('phone and desktop sizes fit the viewport, and taps never need a simulated cursor', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, reducedMotion: 'reduce' });
  try {
    for (const size of [[390, 844], [1024, 768], [1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width: size[0], height: size[1] });
      for (const path of ['/school.html', '/', '/?episode=15']) {
        await ready(page, path);
        const bounds = await page.locator('.screen').boundingBox();
        expect(bounds.x).toBeGreaterThanOrEqual(-.01);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(size[0] + .1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size[0]);
        expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/school.html');
    await board(page).tap();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole('button', { name: '通信販売' }).tap();
    await expect(page.locator('#screen-pointer')).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
  } finally {
    await page.close();
  }
});

test('the translucent sheet, paper chains and introduction survive 3x phone rendering', async ({ browser, baseURL }) => {
  const viewport = { width: 390, height: 844 };
  const page = await browser.newPage({ baseURL, viewport, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  try {
    for (const path of ['/', '/?episode=15']) {
      await ready(page, path);
      const main = await page.locator('main').boundingBox();
      const png = await page.screenshot();
      // At 3x WebKit can drop a large filter surface even if its layout
      // box is visible. Sample the pink margin and the ink separately.
      const sample = (left, top, right, bottom) => {
        const scale = main.width / 1540;
        const x = v => (main.x + v * scale) / viewport.width;
        const y = v => (main.y + v * scale) / viewport.height;
        return [...inkSamples(png, x(left), y(top), x(right), y(bottom))];
      };
      const margin = sample(15, 150, 119, 435);
      const tint = margin.filter(([r, g, b]) => r > 161 && b > g && b - r < 42);
      expect(tint.length / margin.length).toBeGreaterThan(.7);
      // The red chain shows through the same tint above the clear margin.
      const blue = pixels => pixels.reduce((sum, [, , b]) => sum + b, 0) / pixels.length;
      expect(blue(margin) - blue(sample(15, 96, 119, 141))).toBeGreaterThan(14);
      const text = sample(365, 249, 1245, 466);
      expect(text.filter(([r]) => r < 169).length / text.length).toBeGreaterThan(.035);
      expect(text.filter(([r]) => r > 193).length / text.length).toBeGreaterThan(.45);
    }
  } finally {
    await page.close();
  }
});

test('the wide shot keeps both partly lit columns between the sky and dark glass', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15');
  await sample(page, 0);
  const { width, height, data } = PNG.sync.read(await page.screenshot());
  // At this zoom the paper ends partway through a physical pixel. A
  // snapped edge loses the blue fringe or turns it into a bright stripe.
  const column = x => {
    const sum = [0, 0, 0];
    for (let y = 0; y < height; y++) {
      for (let c = 0; c < 3; c++) sum[c] += data[(y * width + x) * 4 + c];
    }
    return sum.map(value => value / height);
  };
  for (const [x, rgb] of [[106, [93, 98, 119]], [1813, [111, 105, 124]]]) {
    const edge = column(x);
    for (let c = 0; c < 3; c++) expect(Math.abs(edge[c] - rgb[c])).toBeLessThan(15);
  }
});

test('high-density screens load paired grille samples on both axes of the insert', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, reducedMotion: 'reduce',
  });
  const images = new Set();
  page.on('response', response => {
    if (response.ok()) images.add(new URL(response.url()).pathname);
  });
  try {
    for (const [path, bands] of [
      ['/school.html', ['school']],
      ['/', ['grille']],
      ['/?episode=15', ['daylight']],
      ['/?episode=15&view=closeup', ['column', 'row']],
    ]) {
      await ready(page, path);
      for (const band of bands) {
        const tones = band === 'row' ? ['dark', 'light', 'tone', 'dim', 'lift'] : ['dark', 'light'];
        for (const tone of tones) {
          const name = `/assets/${band}-${tone}@2x.png`;
          expect(images.has(name), name).toBe(true);
        }
      }
    }
  } finally {
    await page.close();
  }
});

test('the monitor stripes align at the same physical resolution on 1× and 2× displays', async ({ browser, baseURL }) => {
  // Sample the unpainted glass at both ends. Stretching the texture to
  // a minimum CSS width changes the phase even when 1920 pixels fit.
  async function glass(deviceScaleFactor) {
    const width = 1920 / deviceScaleFactor;
    const page = await browser.newPage({
      baseURL, deviceScaleFactor, viewport: { width, height: width * 9 / 16 }, reducedMotion: 'reduce',
    });
    try {
      await ready(page);
      const line = PNG.sync.read(await page.screenshot({
        clip: { x: 0, y: 48, width, height: 2 },
      }));
      expect(line.width).toBe(1920);
      return [...line.data.subarray(0, 120 * 4), ...line.data.subarray(1800 * 4, 1920 * 4)]
        .filter((_, i) => i % 4 !== 3);
    } finally {
      await page.close();
    }
  }
  const desktop = await glass(1);
  const tablet = await glass(2);
  expect(Math.max(...desktop) - Math.min(...desktop)).toBeGreaterThan(10);
  const difference = desktop.reduce((sum, value, i) => sum + Math.abs(value - tablet[i]), 0);
  expect(difference / desktop.length).toBeLessThan(1);
});

test('the daylight ribbon opens on the same physical row at 100%, 125% and 150% scaling', async ({ browser, baseURL }) => {
  // At fractional densities, rounding the initial pan in CSS pixels used to
  // move the ribbon down a row. Compare the two rules and the ink
  // between them in screen coordinates, including a resize round trip.
  async function ribbon(density, roundTrip = false) {
    const viewport = { width: 1920 / density, height: 1080 / density };
    const page = await browser.newPage({
      baseURL, viewport, deviceScaleFactor: density, reducedMotion: 'reduce',
    });
    try {
      await ready(page, '/?episode=15');
      if (roundTrip) {
        for (const size of [{ width: 1320, height: 800 }, viewport]) {
          await page.setViewportSize(size);
          await page.evaluate(() => new Promise(requestAnimationFrame));
        }
      }
      const { data, width, height } = PNG.sync.read(await page.screenshot({ clip: {
        x: 165 / density, y: 435 / density, width: 1590 / density, height: 150 / density,
      } }));
      expect([width, height]).toEqual([1590, 150]);
      return Array.from({ length: height }, (_, y) => {
        let total = 0;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          total += .299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2];
        }
        return total / width;
      });
    } finally {
      await page.close();
    }
  }
  const original = await ribbon(1);
  for (const [density, roundTrip] of [[1.25, false], [1.25, true], [1.5, true]]) {
    const scaled = await ribbon(density, roundTrip);
    const difference = dy => original.slice(1, -1)
      .reduce((sum, value, y) => sum + Math.abs(value - scaled[y + 1 + dy]), 0);
    expect(difference(0)).toBeLessThan(Math.min(difference(-1), difference(1)));
  }
});

test('the insert preserves card alignment and first-paint scan lines up to 3×', async ({ browser, baseURL }) => {
  async function insert(scale) {
    const page = await browser.newPage({
      baseURL, deviceScaleFactor: scale, reducedMotion: 'reduce',
      viewport: { width: 1920 / scale, height: 1080 / scale },
    });
    try {
      await ready(page, '/?episode=15&view=closeup');
      const card = await page.locator('.sale').boundingBox();
      // Average across empty sky below the rules, away from the pointer.
      // Keep all four clip edges integral at every scale. A second
      // capture could conceal a soft first paint in WebKit.
      const { data, width, height } = PNG.sync.read(await page.screenshot({
        clip: { x: 420 / scale, y: 870 / scale, width: 690 / scale, height: 60 / scale },
      }));
      expect([width, height]).toEqual([690, 60]);
      const sky = Array.from({ length: height }, (_, y) => {
        let sum = 0;
        for (let x = 0; x < width; x++) sum += data[4 * (y * width + x) + 1];
        return sum / width;
      });
      return { sky, card };
    } finally {
      await page.close();
    }
  }
  const normal = await insert(1);
  expect(Math.max(...normal.sky) - Math.min(...normal.sky)).toBeGreaterThan(50);
  for (const scale of [1.25, 1.5, 2, 3]) {
    const dense = await insert(scale);
    if (scale === 2) {
      for (const key of ['x', 'y', 'width', 'height']) {
        expect(Math.abs(normal.card[key] - dense.card[key] * scale), key).toBeLessThan(.25);
      }
    }
    const difference = normal.sky.reduce((sum, value, i) => sum + Math.abs(value - dense.sky[i]), 0);
    expect(difference / normal.sky.length, `${scale}×`).toBeLessThan(1);
  }
});

test('the 4K insert paints the sky and the sale lettering on the first hover', async ({ page }) => {
  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(500);
  await page.goto('/?episode=15&view=closeup');
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(17);
  await page.evaluate(() => document.getAnimations().forEach(a => a.pause()));
  await page.mouse.move(2682, 1210);
  await page.evaluate(frame => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = (a.animationName?.startsWith('turn') ? 43.01 : 5.01) * frame;
    }
  }, frame);
  // The first composite used to have large black or white tiles. A
  // subsequent screenshot would paint them, hiding the missing sky.
  const { data, width } = PNG.sync.read(await page.screenshot());
  function fraction(x, y, w, h, match) {
    let hits = 0, total = 0;
    for (let row = y; row < y + h; row += 7) {
      for (let col = x; col < x + w; col += 7) {
        const i = 4 * (row * width + col);
        if (match(data[i], data[i+1], data[i+2])) hits++;
        total++;
      }
    }
    return hits / total;
  }
  const unpainted = (r, g, b) => b < 95 || r > 245;
  expect(fraction(30, 164, 3780, 292, unpainted)).toBeLessThan(.02);
  expect(fraction(30, 1730, 3780, 344, unpainted)).toBeLessThan(.02);
  expect(fraction(1018, 668, 1662, 716, (r, g) => r > g + 25)).toBeGreaterThan(.15);
  // Each source line occupies two rows. Adjacent lines in the upper
  // sky differ by about 30 green levels on average.
  let contrast = 0;
  for (let y = 160; y < 428; y += 2) {
    const i = 4 * (width * y + 400) + 1;
    contrast += Math.abs(data[i] - data[i + 8 * width]);
  }
  expect(contrast / 134).toBeGreaterThan(24);
  expect(contrast / 134).toBeLessThan(36);
});

test('the close-up keeps the scan lines in place when only the window height changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await ready(page, '/?episode=15&view=closeup');
  // The camera stays on the same card. Sample a column through the
  // blue band, paper and lettering, away from the moving pointer.
  const sample = async () => PNG.sync.read(await page.screenshot({
    clip: { x: 940, y: 100, width: 24, height: 864 },
  })).data;
  const wide = await sample();
  await page.setViewportSize({ width: 1920, height: 1200 });
  const tall = await sample();
  const difference = wide.reduce((sum, value, i) => sum + Math.abs(value - tall[i]), 0);
  expect(difference / wide.length).toBeLessThan(1);
});

test('the server delivers the vector fonts, supports ranges and rejects missing assets', async ({ request }) => {
  const range = await request.get('/assets/chains.png', { headers: { Range: 'bytes=0-99' } });
  expect(range.status()).toBe(206);
  expect(await range.body()).toHaveLength(100);
  const font = await request.head('/fonts/nav.woff2');
  expect(font.headers()['content-type']).toBe('font/woff2');
  expect((await request.get('/missing')).status()).toBe(404);
});
