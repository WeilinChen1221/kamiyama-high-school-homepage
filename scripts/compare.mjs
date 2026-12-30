// Compare the actual site against every frame of both supplied clips.
// This is a viewer-side replay: none of the scroll or pointer positions
// below affect the experience of someone visiting the website.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { PNG } from 'pngjs';
import { decode, height, project, width } from './source.mjs';
import { cursor, scroll12 } from './gestures.mjs';

const baseURL = process.env.COMPARISON_URL || 'http://localhost:3000';
const save = process.argv.includes('--save');
const output = resolve(project, 'reference');
const report = resolve(output, 'comparison');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const failures = [];
const rows = [];
// Count each pixel once, by the largest error among its three channels.
// A small average alone cannot distinguish exact matches from near misses.
const pixelErrors = new Uint32Array(256);
let page, staging;

async function open(path) {
  await page?.close();
  page = await browser.newPage({
    viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'no-preference',
  });
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', r => { if (r.status() >= 400) failures.push(r.url()); });
  // PNG encoding takes longer than a film frame. Keep JS timers and
  // requestAnimationFrame on the film clock too, so taking a screenshot
  // cannot finish a scroll gesture or trigger navigation on its own.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(500);
  await page.goto(baseURL + path);
  await page.evaluate(() => document.fonts.ready);
  if (path !== '/school.html') {
    // Start the load handler's first animation frame after the fonts resolve.
    await page.clock.runFor(17);
    await page.waitForFunction(() => document.getAnimations().length > 0);
    // Freeze the scene before the first pointer event. Otherwise the
    // compositor can advance a moving layer during the first seek.
    await page.evaluate(() => document.getAnimations().forEach(a => a.pause()));
  }
  const fonts = await page.evaluate(() => Array.from(document.fonts, f => [f.family, f.status]));
  for (const [font, status] of fonts) if (status === 'error') failures.push(font);
}

function section(episode, n) {
  if (episode === 15) {
    if (n < 18 || n > 131) return null;
    return n < 84 ? 'open' : 'closeup';
  }
  if (n < 8) return null;
  if (n < 46) return 'school';
  if (n < 61) return 'loading';
  if (n < 81) return 'intro';
  if (n < 141) return 'scroll';
  return 'countdown';
}

// The browser clock advances in integer milliseconds. Take the difference
// of rounded timestamps to preserve 24000/1001 fps over the whole shot.
function advance(n) {
  return page.clock.runFor(Math.round(n * 1001 / 24) - Math.round((n - 1) * 1001 / 24));
}

async function matchShot(episode, n) {
  const [x, y] = cursor(episode, n);
  if (episode === 12) {
    if (n === 8) await open('/school.html');
    else if (n === 61) await open('/');
    else await advance(n);
    if (n >= 61) await page.evaluate(top => window.scrollTo(0, top), scroll12(n));
    await page.mouse.move(x, y);
    if (n === 42) {
      await seek(14);
      await page.mouse.click(x, y);
    }
    if (n < 61) return seek(Math.min(14, Math.max(0, n - 28)), 0, n - 42);
    const hover = n >= 184 ? n - 184 : n >= 181 ? n - 181 : n - 158;
    return seek(n - 61, hover);
  }
  if (n === 18) await open('/?episode=15');
  else if (n === 84) await open('/?episode=15&view=closeup');
  else await advance(n);
  await page.mouse.move(x, y);
  return seek(n < 84 ? n - 18 : n - 84, n - 46);
}

function seek(f, hover = 0, fade = 0) {
  return page.evaluate(({ f, hover, fade }) => {
    for (const a of document.getAnimations()) {
      const changingPage = ['fade', 'clear-screen'].includes(a.animationName)
        || (a.id === 'busy' && document.body.classList.contains('loading'));
      const now = a.animationName?.startsWith('turn') ? hover : changingPage ? fade : f;
      a.pause();
      a.currentTime = Math.max(0, now + .01) * 1001 / 24;
    }
    return [window.scrollX, window.scrollY];
  }, { f, hover, fade });
}

// No masks, alignment correction or downsampling. Include every pixel
// of the page, the moving cursor, and the monitor's dark side margins.
function measure(reference, screenshot) {
  const { data, width: w, height: h } = PNG.sync.read(screenshot);
  if (w !== width || h !== height) throw new Error('Unexpected screenshot dimensions');
  const histogram = new Uint32Array(256);
  let error = 0, squared = 0;
  for (let i = 0, j = 0; i < reference.length; i += 3, j += 4) {
    const r = Math.abs(reference[i] - data[j]);
    const g = Math.abs(reference[i+1] - data[j+1]);
    const b = Math.abs(reference[i+2] - data[j+2]);
    error += r + g + b;
    squared += r*r + g*g + b*b;
    histogram[Math.max(r, g, b)]++;
  }
  let outliers = 0;
  for (let i = 0; i < histogram.length; i++) {
    pixelErrors[i] += histogram[i];
    if (i > 16) outliers += histogram[i];
  }
  return {
    mae: error / reference.length, rmse: Math.sqrt(squared / reference.length),
    over16: outliers / (width * height), identical: histogram[0],
  };
}

function record(episode, n, pixels, screenshot) {
  const path = resolve(staging, episode + '-' + String(n).padStart(3, '0'));
  writeFileSync(path + '-browser.png', screenshot);
  writeFileSync(path + '-source.png', PNG.sync.write({ width, height, data: pixels }, {
    colorType: 2, inputColorType: 2, inputHasAlpha: false, deflateLevel: 2,
  }));
}

function publish(csv) {
  // Keep the last good report intact if decoding or a browser check fails.
  const template = readFileSync(new URL('./comparison.html', import.meta.url), 'utf8');
  const html = template.replace('/*ROWS*/[]', JSON.stringify(rows));
  mkdirSync(report, { recursive: true });
  for (const file of readdirSync(staging)) {
    renameSync(resolve(staging, file), resolve(report, file));
  }
  writeFileSync(resolve(report, 'frames.csv'), csv);
  writeFileSync(resolve(report, 'index.html'), html);
  console.log('Frame viewer saved to ' + resolve(report, 'index.html'));
}

function summarize() {
  const keys = ['episode', 'frame', 'scene', 'x', 'y', 'mae', 'rmse', 'over16', 'identical'];
  const csv = [keys.join(','), ...rows.map(row => keys.map(k => row[k] ?? '').join(','))];
  writeFileSync(resolve(output, 'frames.csv'), csv.join('\n') + '\n');
  if (save) publish(csv.join('\n') + '\n');
  const measured = rows.filter(r => r.mae !== undefined);
  const summary = {};
  for (const scene of [...new Set(measured.map(r => r.scene)), 'all']) {
    const subset = measured.filter(r => scene === 'all' || r.scene === scene);
    const worst = subset.reduce((a, b) => a.mae > b.mae ? a : b);
    const mean = field => subset.reduce((s, r) => s + r[field], 0) / subset.length;
    summary[scene] = {
      frames: subset.length, mae: mean('mae').toFixed(3), over16: (mean('over16') * 100).toFixed(2) + '%',
      peak: worst.mae.toFixed(3), at: worst.episode + '/' + worst.frame,
    };
  }
  console.table(summary);
  const total = measured.length * width * height;
  const exact = (100 * pixelErrors[0] / total).toFixed(2);
  function percentile(p) {
    let count = 0;
    return pixelErrors.findIndex(n => (count += n) >= p * total);
  }
  console.log(`Max RGB error per pixel · ${exact}% exact · median ${percentile(.5)}` +
    ` · 95th percentile ${percentile(.95)} · 99th percentile ${percentile(.99)}`);
  console.log(rows.length + ' frames decoded, ' + measured.length + ' compared, ' +
    (rows.length - measured.length) + ' non-web shots excluded.');
}

try {
  mkdirSync(output, { recursive: true });
  if (save) staging = mkdtempSync(resolve(output, '.frames-'));
  for (const episode of [12, 15]) {
    let count = 0;
    for await (const [n, pixels] of decode(episode)) {
      count++;
      const scene = section(episode, n);
      const row = { episode, frame: n, scene: scene ?? 'non-web' };
      rows.push(row);
      if (!scene) continue;
      const [x, y] = await matchShot(episode, n);
      const screenshot = await page.screenshot();
      Object.assign(row, { x, y }, measure(pixels, screenshot));
      if (save) record(episode, n, pixels, screenshot);
      if (failures.length) throw new Error(failures.join('\n'));
      if (n % 24 === 0) console.log('Episode ' + episode + ' · frame ' + n + ' · ' + scene + ' · MAE ' + row.mae.toFixed(2));
    }
    if (count !== (episode === 12 ? 192 : 139)) throw new Error('Unexpected source length');
  }
  summarize();
} finally {
  if (staging) rmSync(staging, { recursive: true, force: true });
  await browser.close();
}
