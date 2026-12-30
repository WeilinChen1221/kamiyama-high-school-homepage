// Measure the monitor in isolation. The same RGB subpixel must work on
// sky, paper, dark ink and highlights, at every vertical scroll position.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { PNG } from 'pngjs';
import { width, height } from './source.mjs';
import { scroll12 } from './gestures.mjs';

const clamp = value => Math.max(0, Math.min(255, Math.round(value)));
const ramp = Float64Array.from({ length: 256 }, (_, i) => Math.exp(-.5 * ((i-155)/75)**2));
const total = ramp.reduce((a, b) => a+b);
const regularisation = .09;

// The compositor rounds after both blends. Fitting only the product of
// the two gains would leave visible bands in the pale, nearly flat sky.
function response({ dark, light }, school) {
  const base = school ? (x, d) => x*d/255 :
    (x, d) => d < 128 ? x*2*d/255 : 255 - (255-x)*(510-2*d)/255;
  const blend = (x, d, l) => clamp(clamp(base(x, d))*255/(255-l));
  const weight = new Float64Array(256 * dark.length);
  const sum = new Float64Array(weight.length);

  // Accumulate a histogram of input levels per phosphor. Discard the
  // positions of the observations and reject large discrepancies from
  // moving objects, the pointer and the animated parts of the lettering.
  function observe(pixels, sample) {
    for (let i = 0; i < pixels.length; i++) {
      const c = i % dark.length;
      const x = sample[i + Math.floor(i/3)]; // Skip the alpha byte of each RGBA pixel.
      const y = pixels[i];
      const error = y - blend(x, dark[c], light[c]);
      if (Math.abs(error) >= 24) continue;
      const w = (1-(error/24)**2)**2 / Math.sqrt(1+(error/3.5)**2);
      const k = c*256 + x;
      weight[k] += w;
      sum[k] += w*y;
    }
  }

  function fit() {
    const average = weight.reduce((a, b) => a+b) / dark.length;
    const original = new Uint8Array(256);
    for (let c = 0; c < dark.length; c++) {
      const d0 = dark[c], l0 = light[c], start = c*256;
      let mass = 0;
      for (let x = 0; x < 256; x++) {
        mass += weight[start+x];
        original[x] = blend(x, d0, l0);
      }
      // Use the initial estimate on a grey ramp as a weak prior for
      // colours that are absent here but can appear later, e.g. on hover.
      const prior = regularisation * (.75*mass + .25*average) / total;
      let best = 0;
      for (let d = d0 - 3; d <= Math.min(d0 + 3, 255); d++) {
        const lmid = Math.round(255 - (255-l0) * base(175, d) / base(175, d0));
        for (let l = Math.max(0, lmid - 2); l <= lmid + 2; l++) {
          let cost = regularisation * .002 * mass * ((d-d0)**2 + (l-l0)**2);
          // Difference in squared error relative to the original pair.
          for (let x = 0; x < 256; x++) {
            const value = blend(x, d, l), dx = value - original[x];
            const j = start+x;
            cost += dx * (weight[j]*(value+original[x]) - 2*sum[j] + prior*ramp[x]*dx);
          }
          if (cost < best) {
            best = cost;
            dark[c] = d;
            light[c] = l;
          }
        }
      }
    }
  }
  return { observe, fit };
}

// Render the unlit page once at each resting position. Fulfil requests
// from local files only, with the monitor layers switched off before
// layout. This works from a clean asset directory, without a live server.
export async function calibrate(profiles, frame, daylight) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    page.on('requestfailed', request => failures.push(request.url()));
    await page.route('**/*', async route => {
      const { pathname } = new URL(route.request().url());
      const path = 'public' + (pathname === '/' ? '/index.html' : pathname);
      if (pathname === '/style.css') {
        const css = await readFile(path, 'utf8');
        const off = `
          html::before, html::after, body::before, body::after,
          .viewport::before, #screen-pointer, [data-enter] .lights { display: none !important; }`;
        return route.fulfill({ contentType: 'text/css', body: css + '\n' + off });
      }
      try {
        await route.fulfill({ path });
      } catch {
        await route.abort();
      }
    });
    async function settle() {
      await page.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    }
    async function open(url) {
      await page.goto('http://localhost' + url);
      await page.evaluate(() => document.fonts.ready);
      // Let the page finish its first animation frame before we set
      // the entrance state or scroll it to a calibration position.
      await settle();
    }
    async function sample() {
      await settle();
      const image = PNG.sync.read(await page.screenshot());
      if (image.width !== width || image.height !== height) throw new Error('Incorrect display scale');
      if (failures.length) throw new Error('Incomplete calibration: ' + failures.join(', '));
      return image.data;
    }
    await open('/school.html');
    const campus = response(profiles.school, true);
    campus.observe(frame(24), await sample());
    campus.fit();

    await open('/');
    const festival = response(profiles.grille);
    for (const n of [62, 69, 93, 103, 129, 153]) {
      await page.evaluate(({ top, sky }) => {
        document.documentElement.toggleAttribute('data-enter', sky);
        scrollTo(0, top);
      }, { top: scroll12(n), sky: n < 80 });
      festival.observe(frame(n), await sample());
    }
    festival.fit();

    await open('/?episode=15');
    const wide = response(profiles.daylight);
    const paper = await sample();
    for (const pixels of daylight) wide.observe(pixels, paper);
    wide.fit();

    // The insert shows the same paper at a different magnification.
    // Measure the settled green face without the moving arrow over it.
    await open('/?episode=15&view=closeup');
    await page.locator('.festival-nav .sale').hover();
    return await sample();
  } finally {
    await browser.close();
  }
}
