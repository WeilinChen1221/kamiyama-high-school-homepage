// Measure the running page independently of the frame-by-frame capture.
// This counts opportunities to update the scroll position on the main
// thread. The compositor may present a frame at a different time.
import { chromium } from '@playwright/test';
import { scroll12 } from './gestures.mjs';
import { width, height } from './source.mjs';

const baseURL = process.env.COMPARISON_URL || 'http://localhost:3000';
const first = 61; // First sky frame after the school sign.
const frame = 1001 / 24;
const from = 750, to = 3440;
const trajectory = Array.from({ length: Math.round(to / frame) + 1 }, (_, i) => scroll12(first + i));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

async function replay() {
  const page = await browser.newPage({
    viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'no-preference',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(baseURL + '/');
    await page.waitForFunction(() => document.querySelector('.carrier')?.getAnimations().length);
    const samples = await page.evaluate(({ frame, from, to, trajectory }) => new Promise((resolve, reject) => {
      // The carrier runs for the whole shot and shares the start time
      // of the logo. The initial font and layer setup can reset it once.
      const carrier = document.querySelector('.carrier');
      const timeout = setTimeout(() => reject(new Error('Animation clock did not advance')), 15000);
      const times = [];
      let start, last;
      function tick(now) {
        const animation = carrier.getAnimations()[0];
        if (animation?.playState !== 'running' || animation.startTime == null) {
          requestAnimationFrame(tick);
          return;
        }
        if (start !== animation.startTime) {
          start = animation.startTime;
          times.length = 0;
          last = undefined;
        }
        const elapsed = now - start;
        // Include a short lead-in and tail on either side of the four scrolls.
        if (elapsed > to) {
          clearTimeout(timeout);
          resolve(times);
          return;
        }
        const pose = Math.max(0, Math.round(elapsed / frame));
        if (pose !== last) scrollTo(0, trajectory[pose]);
        last = pose;
        if (elapsed >= from) times.push(elapsed);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }), { frame, from, to, trajectory });
    if (errors.length) throw new Error(errors.join('\n'));
    if (samples.length < 2) throw new Error('Too few animation callbacks during the scroll');
    const gaps = samples.slice(1).map((t, i) => t - samples[i]);
    const poses = new Set(samples.map(t => Math.round(t / frame)));
    // Count the complete film-frame intervals inside the observation window.
    const missing = [];
    for (let n = Math.ceil(from / frame + .5); n <= to / frame - .5; n++) {
      if (!poses.has(n)) missing.push(first + n);
    }
    return {
      callbacks: samples.length,
      longestGapMs: Math.max(...gaps).toFixed(1),
      missedSamples: missing.length,
      episode12Frames: missing.join(', '),
    };
  } finally {
    await page.close();
  }
}

try {
  console.log('Chromium ' + browser.version() + ' · ' + width + ' × ' + height + ' · 24000/1001 fps');
  const results = [];
  for (let run = 1; run <= 4; run++) results.push({ run, ...await replay() });
  console.table(results);
} finally {
  await browser.close();
}
