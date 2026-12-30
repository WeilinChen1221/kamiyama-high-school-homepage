// Only the painted backdrops and the colour response of the display come from
// the footage. All measurements below use decoded, zero-based 1080p frames.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { lights } from '../public/lights.js';
import { scroll12 } from './gestures.mjs';
import { decode, height, width, project } from './source.mjs';
import { calibrate } from './calibrate.mjs';
import { scanLines } from './scan-lines.mjs';

process.chdir(project);
const assets = 'public/assets';
mkdirSync(assets, { recursive: true });

const profiles = {};
const frames = new Map();
for await (const [n, pixels] of decode(12, [12, 24, 37, 54, 62, 69, 85, 93, 102, 103, 119, 129, 153])) {
  frames.set(n, pixels);
}
const frame = n => frames.get(n);
function write(pixels, w, h, file, ...args) {
  const header = Buffer.from('P6\n' + w + ' ' + h + '\n255\n');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'ppm', '-i', '-',
    '-frames:v', '1', ...args, assets + '/' + file], { input: Buffer.concat([header, pixels]) });
}
const clamp = n => Math.min(255, Math.max(0, Math.round(n)));

// At 2x, bilinear interpolation would mix the neighbouring phosphor
// colours. Give each sample its own pair of device pixels instead. The
// strip stays one pixel thick, with filtering available at other widths.
function writeStrip(pixels, w, h, name) {
  write(pixels, w, h, name + '.png');
  const doubled = Buffer.alloc(pixels.length * 2);
  for (let i = 0; i < pixels.length; i += 3) {
    pixels.copy(doubled, 2*i, i, i+3);
    pixels.copy(doubled, 2*i+3, i, i+3);
  }
  write(doubled, w > 1 ? 2*w : 1, h > 1 ? 2*h : 1, name + '@2x.png');
}

// The blank interval between sites exposes the RGB grille, fixed in screen
// space. Factor it into two 1-pixel strips, one for each side of unity.
const white = new Float32Array(width * 3);
for (let i = 0; i < white.length; i++) {
  let value = 0;
  for (let y = 0; y < 360; y++) value += frame(54)[y * width * 3 + i];
  white[i] = value / (360 * [221.6, 220.92, 221.54][i % 3]);
}

function grille(name, gain) {
  const dark = Buffer.alloc(gain.length), light = Buffer.alloc(gain.length);
  for (let i = 0; i < gain.length; i++) {
    dark[i] = clamp(255 * gain[i]);
    light[i] = clamp(255 * (1 - 1 / gain[i]));
  }
  profiles[name] = { dark, light };
}

// Near white the brightest stripes clip. Estimate their midtone response
// from a column's deviation from its neighbours after white correction.
// Downweight sharp edges and saturated ink, which belong to the page.
function midtones(samples, amount) {
  const sum = new Float32Array(white.length), weight = new Float32Array(white.length);
  const row = new Float32Array(white.length);
  for (const pixels of samples) {
    for (let y = 0; y < height; y += 3) {
      const start = y * row.length;
      for (let i = 0; i < row.length; i++) row[i] = pixels[start+i] / white[i];
      for (let i = 6; i < row.length - 6; i++) {
        const mean = (row[i-6] + row[i-3] + row[i+3] + row[i+6]) / 4;
        if (mean < 32) continue;
        const contrast = row[i] / mean - 1;
        const confidence = 1 / (1 + ((row[i+6] - row[i-6]) / 12) ** 2 + (contrast / .04) ** 4);
        sum[i] += confidence * contrast;
        weight[i] += confidence;
      }
    }
  }
  return white.map((v, i) => v * (1 + amount * sum[i] / Math.max(1, weight[i])));
}
const campus = midtones([frame(24)], .55);
const festivalSamples = [24, 62, 69, 85, 102, 103].map(frame);
const festival = midtones(festivalSamples, .55);

// The dark glass outside the paper has stronger stripes than the highlights
// of the same phosphors on the page. Measure each margin down its full
// height. Factor out the CSS surround and the page's soft shadow so these
// aren't painted twice. Keep the backdrop calibration independent.
function withMargins(response, samples, margin, wide) {
  const gain = response.slice();
  const glow = wide ? [17.5, 13, 10, 8, 5, 4, 2, 1, 1] : [24, 19, 15, 11, 8, 5, 4, 2, 2, 1];
  for (let x = 0; x < margin; x++) {
    for (const u of [x, width - x - 1]) {
      const ground = !wide ? [53, 53, 54] : u === x ? [59, 58, 59] : [65.6, 63.3, 62.8];
      for (let c = 0; c < 3; c++) {
        const i = 3 * u + c;
        let sum = 0;
        for (const pixels of samples) {
          for (let j = i; j < pixels.length; j += 3 * width) sum += pixels[j];
        }
        const base = ground[c] + (glow[margin - x - 1] ?? 0);
        gain[i] = Math.min(1.24, Math.max(.84, sum / (samples.length * height * base)));
      }
    }
  }
  // The neighbourhood estimate straddles glass and paper here. Use the
  // measured RGB response of the partially illuminated columns instead.
  const left = wide ? [.78, .74, .80, 1.09, 1.04, 1.10, 1.11, .96, .97]
                    : [1.09, .98, .97, 1, 1.085, 1.08];
  const right = wide ? [.94, .94, 1.09, 1.14, 1.01, 1.03, .84, .74, .81]
                     : [1.035, 1.07, .97, .91, .90, 1.01];
  gain.set(left, margin * 3);
  gain.set(right, (width - margin) * 3 - right.length);
  return gain;
}

function recoverRow(row, pixels, start, a, b) {
  for (let i = 0; i < row.length; i++) {
    const raw = pixels[start+i], x = raw / a[i];
    row[i] = (raw - b[i]*Math.min(x, 255-x)) / a[i];
  }
}

// A stripe's gain changes with the brightness of the paper behind it.
// Fit y = a*x + b*min(x, 255-x) independently for each RGB subpixel.
// Start from the response measured on white and on midtones in each shot.
function paperResponse(response, samples, inset, wide) {
  const line = () => new Float64Array(response.length);
  const a = line(), b = line(), row = line();
  for (let i = 0; i < response.length; i++) {
    const contrast = response[i] - 1, mid = response[i] - white[i];
    a[i] = response[i] + (wide ? -.045*contrast - .12*mid + .001 : .019*contrast - .34*mid + .0005);
    b[i] = wide ? .41*contrast - mid - .005 : .14*contrast + .08*mid + .001;
  }

  // Estimate the underlying colour from the adjacent columns and give
  // less weight to edges. Regularise the two normal equations towards
  // the initial fit in columns with very little variation (mostly sky).
  const rows = samples.length * height / 3, reach = wide ? 6 : 3;
  const xx = line().fill(220 * rows), zz = line().fill(40 * rows);
  const xz = line(), xr = line(), zr = line();
  for (const pixels of samples) {
    for (let y = 0; y < height; y += 3) {
      const start = y * row.length;
      recoverRow(row, pixels, start, a, b);
      for (let i = inset; i < row.length - inset; i++) {
        const pair = row[i-3] + row[i+3];
        const x = wide ? (pair + row[i-6] + row[i+6]) / 4 : pair / 2;
        const z = Math.min(x, 255-x);
        const r = pixels[start+i] - a[i]*x - b[i]*z;
        const edge = row[i+reach] - row[i-reach];
        const w = Math.min(1, x/100) / (1 + (edge/11)**2 + (r/1.5)**2);
        xx[i] += w*x*x; zz[i] += w*z*z; xz[i] += w*x*z;
        xr[i] += w*x*r; zr[i] += w*z*r;
      }
    }
  }
  for (let i = inset; i < row.length - inset; i++) {
    const det = xx[i]*zz[i] - xz[i]**2;
    a[i] += (xr[i]*zz[i] - xz[i]*zr[i]) / det;
    b[i] += (zr[i]*xx[i] - xz[i]*xr[i]) / det;
  }
  return { a, b };
}

// In the sunlit shot whole columns can be nearly the same shade. Measure
// how often each input level occurs there instead of giving every grey in
// the test ramp equal weight. Sum the weights and weighted observations,
// so no trace of the order of the samples survives in the response.
function daylightLevels(samples, a, b, inset) {
  const row = new Float64Array(a.length);
  const weight = new Float64Array(256 * row.length);
  const sum = new Float64Array(weight.length);
  for (const pixels of samples) {
    for (let y = 0; y < height; y += 3) {
      const start = y * row.length;
      recoverRow(row, pixels, start, a, b);
      for (let i = inset; i < row.length - inset; i++) {
        const x = (row[i-3] + row[i+3]) / 2;
        if (x < 50) continue;
        const value = pixels[start+i], level = clamp(x);
        const error = value - a[i]*x - b[i]*Math.min(x, 255-x);
        const edge = row[i+3] - row[i-3];
        const w = Math.min(1, x/120) / (1 + (edge/16)**2 + (error/6)**2);
        const j = i*256 + level;
        weight[j] += w;
        // Quantise both sides by the same amount to keep the mean gain.
        sum[j] += w * (value + level - x);
      }
    }
  }
  return i => {
    const levels = [];
    for (let x = 0; x < 256; x++) {
      const j = i*256 + x;
      if (weight[j]) levels.push([x, sum[j]/weight[j], weight[j]]);
    }
    return levels;
  };
}

// Hard light followed by colour dodge approximates that curve in two
// CSS layers. Compare the actual 8-bit blend on a grey ramp with more
// samples near the pale tints used throughout the festival page.
function pageGrille(name, response, samples, margins, wide = false) {
  const margin = wide ? 106 : 163;
  const gain = withMargins(response, margins, margin, wide);
  const inset = 3 * (margin + 4);
  const { a, b } = paperResponse(response, samples, inset, wide);
  const dark = Buffer.alloc(gain.length), light = Buffer.alloc(gain.length);
  const measured = wide && daylightLevels(samples, a, b, inset);
  const ramp = [96, 126, 143, 157, 169, 177, 185, 192, 199, 206, 210, 215, 219, 222, 225, 229];
  const hardLight = (x, d) => clamp(d < 128 ? x*2*d/255 : 255 - (255-x)*(510-2*d)/255);
  for (let i = 0; i < gain.length; i++) {
    // Stay on the multiply side of hard light for the dark surround.
    dark[i] = Math.floor(clamp(255 * gain[i]) / 2);
    light[i] = clamp(255 * (1 - 1 / gain[i]));
    if (i < inset || i >= gain.length - inset) continue;

    const observed = wide && measured(i);
    const target = ramp.map(x => a[i]*x + b[i]*Math.min(x, 255-x));
    // In the opening shot preserve the especially smooth response at
    // the colour of the unobscured sky when two pairs fit equally well.
    const sky = [145, 165, 198][i%3];
    const linear = clamp(255 * gain[i]) / (255 - light[i]);
    const weight = ramp.map(x => wide ? 0 : .3 * (.25 + Math.exp(-(((x-sky)/26)**2))));
    const centre = Math.floor(127.5 * Math.min(1, gain[i]));
    let best = Infinity;
    for (let d = centre - 4; d <= centre + 5; d++) {
      const levels = ramp.map(x => hardLight(x, d));
      let power = 0, dot = 0;
      for (let j = 0; j < ramp.length; j++) {
        power += levels[j]**2;
        dot += levels[j]*target[j];
      }
      const lift = clamp(255 * (1 - power/dot));
      // Rounding the two blends can move the best lift one step either
      // side of the continuous solution. Keep a weak grey-ramp prior for
      // shades missing in the samples (moving lettering or a hover).
      const radius = wide ? 1 : 0;
      for (let k = -radius; k <= radius; k++) {
        const l = clamp(lift + k);
        let cost = 0;
        for (let j = 0; j < ramp.length; j++) {
          const value = clamp(levels[j]*255 / (255-l));
          cost += (value-target[j])**2 + weight[j]*(value-clamp(linear*ramp[j]))**2;
        }
        if (wide) {
          cost *= .05 * samples.length * height / (3 * ramp.length);
          for (const [x, predicted, w] of observed) {
            const value = clamp(hardLight(x, d)*255 / (255-l));
            cost += w * (value-predicted)**2;
          }
        }
        if (cost < best) {
          best = cost;
          dark[i] = d;
          light[i] = l;
        }
      }
    }
  }
  profiles[name] = { dark, light };
  return (value, i) => {
    const d = dark[i], mid = value * (255 - light[i]) / 255;
    return d < 128 ? mid*255 / (2*d) : 255 - (255-mid)*255 / (510-2*d);
  };
}

// The cleared screen has just one flat colour (#dedddd). Use the median
// down each column to reject the busy pointer and compression noise.
// The page estimates above still need the fractional white reference.
const blank = new Float32Array(white.length);
const column = new Uint8Array(height);
const blankRGB = [222, 221, 221];
for (let i = 0; i < blank.length; i++) {
  for (let y = 0; y < height; y++) column[y] = frame(54)[y * width * 3 + i];
  column.sort();
  blank[i] = column[height / 2] / blankRGB[i % 3];
}
grille('blank', blank);
grille('school', campus);
const skyResponse = pageGrille('grille', festival, festivalSamples, [62, 85, 103, 119].map(frame));

// The sky was exposed through the episode 12 grille. At another zoom
// its faint residual stripes beat against the fixed monitor. Measure the
// ripple across the clear upper part of the backdrop, ignoring edges and
// the partly illuminated side margins. The inverse strip travels with
// the sky, behind the independent paper, lettering and moving figures.
function skyBalance(pixels, w) {
  const kernel = Array.from({ length: 25 }, (_, i) => Math.exp(-((i-12)**2) / 72));
  const total = kernel.reduce((a, b) => a+b);
  const output = Buffer.alloc(w*3, 128);
  for (let i = 36; i < output.length - 36; i++) {
    let sum = 0, weight = 0;
    for (let y = 0; y < height; y += 3) {
      const j = y*w*3 + i;
      let mean = 0;
      for (let k = -12; k <= 12; k++) mean += pixels[j+3*k]*kernel[k+12];
      // Approximate the gentle horizontal softening applied at export.
      const value = .72*pixels[j] + .14*(pixels[j-3]+pixels[j+3]);
      const ripple = value - mean/total;
      const edge = pixels[j+24] - pixels[j-24];
      const confidence = (1 + (ripple/3)**2 + (edge/8)**2)**-1.25;
      sum += ripple*confidence;
      weight += confidence;
    }
    // Overlay is neutral at half grey. Match its slope over the sky.
    output[i] = clamp(127.5 - 1.8*sum/weight);
  }
  write(output, w, 1, 'sky-balance.png');
}

// Recover the flat paint beneath translucent panes, keeping only scenery.
// Interpolate hidden areas from nearby visible samples at successively finer
// scales. The hidden areas don't supply any part of the rendered lettering.
function backdrop(w, h, response, sample, name) {
  const pixels = new Float32Array(w * h * 3);
  const valid = new Uint8Array(w * h);
  const pixel = [0, 0, 0];
  const linear = (value, i) => value / response[i];
  function pick(n, x, y, radius = 0, correct = linear) {
    const src = frame(n);
    const i = (y * width + x) * 3;
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let dx = -radius; dx <= radius; dx++) {
        sum += correct(src[i + dx*3 + c], 3*(x+dx)+c);
      }
      pixel[c] = sum / (2 * radius + 1);
    }
  }
  function peel(r, g, b, alpha) {
    pixel[0] = (pixel[0] - r * alpha) / (1 - alpha);
    pixel[1] = (pixel[1] - g * alpha) / (1 - alpha);
    pixel[2] = (pixel[2] - b * alpha) / (1 - alpha);
  }
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      if (!sample(x, y, pixel, pick, peel)) continue;
      valid[i] = 1;
      pixels.set(pixel, i*3);
    }
  }
  // Feathering, bevels and strokes extend beyond their solid cores.
  if (name === 'campus.png') {
    for (let pass = 0; pass < 9; pass++) {
      const next = valid.slice();
      for (let i = 0; i < valid.length; i++) {
        if (valid[i]) continue;
        // The thin rules enclosing the directory have their margins
        // included in the cut. Preserve the adjacent leaves and window sills.
        const x = i % w;
        // The round crest cut already includes its soft outer rim.
        // Expanding it would erase a second ring of sunlit foliage.
        if (x < 417 && i < 246*w) continue;
        // The swing already leaves a guard around the wood. A second
        // cut would erase the narrow window visible above its left corner.
        if (i >= 337*w && i < 465*w && x > 1199 && x < 1626) continue;
        // Keep the leaves between TOP and the kana. The centre and right
        // of the toolbar cross the brighter glass and need more clearance.
        if (pass >= 3 && i >= 410*w && i < 466*w && x >= 246 && x < 511) continue;
        if (i >= 490*w && (x < 280 || x > 1628)) continue;
        if (i >= 462*w && i < 490*w && x > 256 && x < 1198) continue;
        if ((pass >= 3 && i > 470*w) || (pass >= 6 && i > 244*w)) continue;
        // Clear the soft, diagonal tips of the greeting without losing
        // the specks of sunlight between strokes. Keep a round margin.
        if (i >= 246*w && i < 335*w && x > 524 && x < 1382) {
          if (pass >= 3) continue;
          if (pass < 2) next[i-w-1] = next[i-w+1] = next[i+w-1] = next[i+w+1] = 0;
        }
        next[i-1] = next[i+1] = next[i-w] = next[i+w] = 0;
      }
      valid.set(next);
    }
    // The white rim of the school name is nearly neutral. Keep the
    // yellow-green leaves that show through between its brush strokes.
    for (let y = 75; y < 243; y++) {
      for (let i = y*w + 425; i < y*w + 1651; i++) {
        const r = pixels[3*i], g = pixels[3*i+1], b = pixels[3*i+2];
        if (g > 130 && g-b > 36 && r-b > 29) valid[i] = 1;
      }
    }
  }
  interpolate(pixels, valid, w, h);
  if (name === 'chains.png') skyBalance(pixels, w);
  const data = Buffer.alloc(pixels.length);
  for (let i = 0; i < data.length; i++) data[i] = clamp(pixels[i]);
  // Keep the reconstruction in RGB. Recompressing the colours through
  // YCbCr introduces a cast, most noticeably where the two panes overlap.
  const sigma = name === 'campus.png' ? .38 : .68;
  write(data, w, h, name, '-vf', `format=gbrp,gblur=sigma=${sigma}:sigmaV=${sigma/2}`, '-pred', 'mixed');
}

function interpolate(p, valid, w, h) {
  if (w < 2 || h < 2) return;
  const ww = Math.ceil(w/2), hh = Math.ceil(h/2);
  const q = new Float32Array(ww * hh * 3), counts = new Uint8Array(ww * hh);
  const holes = [];
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      if (!valid[i]) { holes.push(i); continue; }
      const j = (y >> 1) * ww + (x >> 1);
      counts[j]++;
      for (let k = 0; k < 3; k++) q[3*j+k] += p[3*i+k];
    }
  }
  if (!holes.length) return;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i]) for (let k = 0; k < 3; k++) q[3*i+k] /= counts[i];
  }
  interpolate(q, counts, ww, hh);
  for (const i of holes) {
    const j = ((i / w) >> 1) * ww + ((i % w) >> 1);
    for (let k = 0; k < 3; k++) p[3*i+k] = q[3*j+k];
  }
  for (let n = 0; n < 8; n++) {
    for (const i of holes) {
      const left = i % w ? -3 : 0, right = i % w === w-1 ? 0 : 3;
      const top = i >= w ? -3*w : 0, bottom = i < w*(h-1) ? 3*w : 0;
      for (let j = i*3; j < i*3+3; j++)
        p[j] = (p[j+left] + p[j+right] + p[j+top] + p[j+bottom]) / 4;
    }
  }
}

// The page animates these discs independently. Remove the exposure at
// each sampled position to avoid a stationary copy on the background.
const exposures = new Map();
for (const n of frames.keys()) {
  const visible = lights.filter(light => !light.episode || light.episode === 12);
  exposures.set(n, visible.reverse().map(light => {
    const { x, y, scale } = light.at(n - 61);
    return { x, y, r: light.r * scale, ink: light.ink, opacity: light.opacity };
  }));
}
function unlight(n, x, y, peel) {
  for (const { x: cx, y: cy, ink, opacity, r } of exposures.get(n)) {
    const dy = y + .5 - cy;
    if (Math.abs(dy) > r + 2) continue;
    const dx = x + .5 - cx;
    const edge = (r + 2 - Math.sqrt(dx*dx + dy*dy)) / 4;
    if (edge > 0) peel(...ink, opacity * Math.min(1, edge));
  }
}

// The upper edge in the margin beside the dates moves about half a
// pixel per frame. It rotates with the two edges below the log. Work in
// the coordinates of lower-arc.svg at frame 103, underneath the paper.
function removeArc(n, x, y, peel) {
  if (y < 1950 || x > 800) return;
  const angle = (n - 103) * Math.PI / 1440;
  const u = x - 200 - (y - 2747) * angle;
  const v = y - 2546 + (x + 174) * angle;
  const t = u + 20;
  const upper = (v + 550 - .1335*t - .00118*t*t) / Math.hypot(1, .1335 + .00236*t);
  const lower = (25 + .0237*u + .001955*u*u - v) / Math.hypot(1, .0237 + .00391*u);
  const side = (745 + .0207*v - .000975*v*v - x + (y - 2747) * angle);
  // The bend between the upper and right edges is occluded by the log.
  const d = v < -300 ? upper : Math.min(lower, side);
  const light = Math.max(0, Math.min(1, (v + 457) / 310));
  peel(89 + 5*light, 101 + 13*light, 122 + 29*light, .16 * Math.exp(-.5 * (d / 4.8) ** 2));
  peel(188 + 2*light, 162 - 10*light, 94 - 15*light, .07 * (1 + Math.tanh(d / 5.5)));
}

// Register the exposed paper at the same scroll positions as the replay.
const strips = [85, 102, 103].map(n => ({ n, offset: Math.round(scroll12(n)) }));
const edgeOn = { n: 119, offset: Math.round(scroll12(119)) };
backdrop(1594, 2646, festival, (x, y, pixel, pick, peel) => {
  x += 163;
  if (y < 1080) {
    // The pointer moves past the links of the chain between these frames.
    const n = y < 600 ? 69 : 62;
    // Undo both blends on the bare sky. Below, the tint measurements
    // used to peel off the translucent panels assume a linear response.
    pick(n, x, y, 0, skyResponse);
    unlight(n, x, y, peel);
    return true;
  }
  // Frame 85 exposes both headings before the pupils and the letters
  // enter. The chain under the left flourish is visible through the tint.
  let { n, offset } = strips[y < 1738 ? 0 : y < 2510 ? 1 : 2];
  pick(n, x, y - offset);
  const underPanel = y >= 1086 && y < 2475 && x > 192 && x < 1739;
  if (underPanel) {
    if (y >= 2466 || x < 200 || x > 1729) return false;
    // The upper links in the chain peek out under the two overlapping
    // panel edges. Preserve their curves, especially in the enlarged shot.
    if (y >= 1103 && y < 1618 && x > 325 && x < 1596) {
      if (x < 344 || x > 1573 || y < 1113 || y > 1596) return false;
      if (y >= 1560 && x > 1186 && x < 1246) return false;
      const heading = (y < 1201 && x > 717 && x < 1208)
        || (y >= 1188 && y < 1298 && x > 488 && x < 1434);
      const copy = y >= 1331 && y < 1566 && x > 523 && x < 1492;
      if (heading || copy) {
        // Continue the paper links through the gaps between strokes.
        // A coarse grid and a clear margin on all sides keep the ink,
        // shadow and two pink underlines out of the background.
        if (x % 5 || y % 4) return false;
        if (heading && ((y >= 1172 && y < 1200) || (y >= 1228 && y < 1285))) return false;
        for (let dy = -2; dy <= 2; dy++) {
          pick(85, x, y - offset + dy, 5);
          const [red, green, blue] = pixel;
          if (red < 203 || red > 220 || green < 199 || blue < 196) return false;
        }
      }
      // Removing two translucent layers also amplifies the screen texture.
      // Average two periods of the grille before recovering the scenery.
      pick(85, x, y - offset, 4);
      peel(221, 220, 223, .68);
    }
    // The narrow gap between the pink double rule and the shadow of
    // the log reveals a bend of the chain. Average across its width so
    // only the background colours guide the interpolation behind the rule.
    const link = y === 1727 && x > 231 && x < 464;
    if (link) {
      pick(85, x, y - offset, 4);
    } else if (y >= 1640 && y < 1738) {
      if (y >= 1711 && x > 226 && x < 1700) return false;
      if (x > 985 && x < 1077) return false;
      if (x > 226 && x < 322) {
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            pick(85, x + dx, y - offset + dy);
            if (pixel[0] - pixel[1] > 46) return false;
          }
        }
        pick(85, x, y - offset);
      }
    }
    if (!link && y >= 1725 && y < 2418 && x > 230 && x < 925) return false;
    if (x > 985 && x < 1701 && y >= 1730 && y < 2439) {
      if (y < 1875 || (y > 1982 && y < 2118) || y > 2224) return false;
      // The beads are stacked vertically in frame 102. Frame 119 reveals
      // the paper links above and below the fixed bead in each gap.
      const dy = y - (y < 2000 ? 1927 : 2170);
      if (Math.hypot(x - 1338, dy) < 24) return false;
      if (Math.abs(x - 1338) < 26 && Math.abs(dy) > 21) {
        n = edgeOn.n;
        pick(n, x, y - edgeOn.offset);
      }
    }
  }
  unlight(n, x, y, peel);
  if (underPanel) {
    const edge = [.02, .07, .08, .26, .36];
    peel(231, 181, 186, edge[y - 1086] ?? .46);
  }
  removeArc(n, x, y, peel);
  return true;
}, 'chains.png');

// The school photograph is still. The median of three exposures removes
// the pointer, which moves between them, and reduces compression noise.
const [early, still, swing] = [12, 24, 37].map(frame);
for (let i = 0; i < still.length; i++) {
  const low = Math.min(early[i], swing[i]), high = Math.max(early[i], swing[i]);
  still[i] = Math.max(low, Math.min(high, still[i]));
}

const buttons = [496, 597, 701, 810, 920, 1038];
backdrop(width, height, campus, (x, y, p, pick, peel) => {
  const inside = (l, t, r, b) => x >= l && x <= r && y >= t && y <= b;
  // Combine the two ends of the swing. Rotation reveals the top left
  // window, the eaves behind the rope and the bottom right of the board.
  const board = inside(1201, 341, 1621, 523);
  const rope = inside(1224, 257, 1605, 350) &&
    Math.abs((x - 1417) * (x < 1417 ? -.474 : .481) - (y - 260)) < 4;
  const leftEdge = Math.floor(1213 + (y-369)*.123);
  const topEdge = Math.floor(366 - (x-1216)*.123);
  const revealed = y > 552 - (x-1216)*.123 || y <= topEdge || x <= leftEdge;
  const swingingRope = x > 1240 && Math.abs((x - 1416) * (x < 1416 ? -.635 : .337) - (y - 260.5)) < 4;
  if (inside(1397, 248, 1449, 287)) {
    // The pin covers a sloping strip of plaster. Interpolate along it
    // between samples which the two different rope angles leave clear.
    const fascia = column => {
      const row = y + .069 * (column - x);
      // The left and right strings cross these columns in reverse order.
      const n = (column < 1417) === (row < 282) ? 37 : 24;
      const top = Math.floor(row);
      pick(n, column, top, 2);
      const a = p.slice();
      pick(n, column, top+1, 2);
      return a.map((v, c) => v + (p[c] - v) * (row - top));
    };
    const a = fascia(1377), b = fascia(1470);
    for (let c = 0; c < 3; c++) p[c] = a[c] + (b[c]-a[c]) * (x-1377)/93;
  } else if ((board || rope) && revealed && !swingingRope) pick(37, x, y);
  // Extend the clear edge samples beneath the bevel, stopping short
  // of the point where the string meets the top of the sign.
  else if (board && x <= leftEdge + 13) pick(37, leftEdge, y);
  else if (board && x > 1272 && x < 1395 && y <= topEdge + 8) pick(37, x, topEdge);
  else if (board && x >= 1616) pick(24, 1623, y, 1);
  else if (board && y > 367 && y < 465) pick(24, 870 + x % 270, y+2);
  else if (board || rope) return false;
  else pick(24, x, y);
  // The English link covers a row of narrow panes. Continue the vertical
  // mullions from the unobstructed glass above it. Follow the slight slope
  // of the sill into the plaster visible between the adjacent windows.
  const mix = (a, b, t) => a + (b-a) * Math.max(0, Math.min(1, t));
  if (inside(515, 456, 574, 465)) pick(24, x, 423, 1);
  // Carry the lower pane and the ledge behind プ from the nearest
  // exposed strip. The narrow upright runs down from the upper glass.
  if (inside(575, 422, 610, 465)) {
    pick(24, x, 417, 1);
    const pane = p.slice();
    pick(24, 612, 417, 1);
    const clear = p.slice();
    pick(24, 612, y, 1);
    const bar = Math.min((444-y)/3, (x-580)/5, (610-x)/3);
    for (let c = 0; c < 3; c++) {
      const glass = mix(p[c], pane[c] + (p[c] - clear[c]) * .75, bar);
      p[c] = mix(pane[c], glass, (x-575)/5);
    }
  }
  if (inside(624, 420, 631, 465)) {
    pick(24, 622, y, 1);
    const ledge = p.slice();
    pick(24, 634, y, 1);
    for (let c = 0; c < 3; c++) p[c] = mix(ledge[c], p[c], (x-624)/5);
  }
  // Continue the sloping sill and the shadow of the right post behind
  // English. The exposed strip above supplies the colour of the glass.
  if (inside(646, 429, 775, 465)) {
    pick(24, x, 419);
    const glass = Math.min((x-645)/10, (754-x)/6);
    const row = y - (x-655)*.016;
    for (let c = 0; c < 3; c++) {
      const rim = [176, 180, 171][c];
      let pane = mix(p[c], [172, 176, 164][c], (433-row)/5);
      pane = mix(pane, rim, (row-443)/3);
      pane = mix(pane, [157, 147, 134][c], (row-447)/2.5);
      pane = mix(pane, [208, 187, 163][c] - (x-657)*.035, (row-450)/5);
      const reveal = mix(p[c], [160, 144, 120][c], (row-444)/4);
      const jamb = mix(reveal, p[c], Math.abs(x-753)/4);
      p[c] = mix(jamb, pane, glass);
    }
  }
  if (inside(776, 425, 793, 465)) {
    pick(24, 777, 419, 1);
    const post = p.slice();
    pick(24, 798, y, 1);
    for (let c = 0; c < 3; c++) p[c] = mix(post[c], p[c], (x-778)/9);
  }
  const lum = .3*p[0] + .6*p[1] + .1*p[2];
  if (inside(262, 75, 423, 238) && Math.hypot(x-343, y-157) < 82) return false;
  // The calligraphic strokes have very thin, almost neutral light rims.
  // Cut these as well as the ink without removing bright green leaves.
  if (inside(426, 75, 1650, 243) &&
      (lum < 86 || (lum > 148 && Math.max(...p) - Math.min(...p) < 36))) return false;
  // The greeting crosses from the trees to the lighter wall at ジ.
  // The thin ends of both strokes against the eaves need extra clearance.
  if (inside(529, 250, 1382, 335) && lum < (x >= 1242 ? 91 : 85)) return false;
  if (inside(1287, 264, 1291, 268) || inside(1297, 273, 1302, 279)) return false;
  // The ends of T, サ and ト are lighter than the stems. Include
  // those tips before expanding the cut round the rest of the ink.
  if (inside(261, 434, 265, 441) || inside(402, 459, 407, 463) ||
      inside(490, 445, 496, 451)) return false;
  if (inside(252, 410, 800, 469) && lum < 85) return false;
  if (inside(255, 455, 511, 464) && lum < 102) return false;
  // Bridge the double rule vertically. Sample above it, then remove the
  // green pane from the lower sample before joining the two exposures.
  if (inside(258, 466, 1198, 478)) {
    if (x < 266 || (x >= 620 && x < 791)) return false;
    pick(24, x, x >= 515 && x < 575 ? 423 : 465, 1);
    if (x < 515 && p[1] < 96) return false;
    const sill = p.slice();
    pick(24, x, 480, 1);
    peel(191, 206, 103, .48);
    for (let c = 0; c < 3; c++) p[c] = mix(sill[c], p[c], (y-466)/13);
    return true;
  }
  if (!inside(256, 466, 1650, 1080)) return true;
  if (!inside(268, 479, 1637, 1080)) return false;
  // Cut the border and shadow of each 376 × 76 button. The mask
  // expands another three pixels before interpolation. A larger cut
  // would also remove the window frame just above the first button.
  if (inside(336, 496, 717, 1080)) {
    const dy = y - buttons.findLast(top => y >= top);
    if (dy < 81) {
      if (dy < 3 || dy > 74 || x < 339 || x > 711 || lum < 100 || p[1] < p[0]-36) return false;
      peel(121, 87, 63, .52);
    }
  }
  // The lower part of the track is transparent. Keep the wall under
  // it and the sliver of the road sign just outside the double rule.
  if (inside(772, 509, 1568, 1080)) {
    const track = x > 1519 && (x < 1527 || y < 801);
    if (!inside(790, 526, 1558, 1080) || (y > 566 && y < 578) ||
        (y >= 572 && (Math.abs(x-990) < 6 || track))) return false;
    // The gate behind the dates is darker than the pavement behind the
    // last two lines. Separate their ink before expanding the cut around
    // each stroke so the vertical bars survive in the gaps.
    if (x < 991 && ((y < 646 && y > 574 && (lum < 129 || p[0] - p[1] > 38))
        || (y < 569 && lum < 130) || (y > 1026 && lum < 144))) return false;
    if (x > 996 && ((y < 752 && y > 595 && lum < 127)
        || (inside(1002, 793, 1388, 831) && lum < 127)
        || (inside(1002, 865, 1495, 947) && lum < 136)
        || (y > 1022 && x < 1438 && lum < 142))) return false;
    peel(163, 128, 93, .53);
  }
  peel(191, 206, 103, .48);
  return true;
}, 'campus.png');

const daylight = [];
for await (const [, pixels] of decode(15, [18, 55])) daylight.push(pixels);
pageGrille('daylight', midtones(daylight, .7), daylight, daylight, true);

const insert = await calibrate(profiles, frame, daylight);
for (const [name, { dark, light }] of Object.entries(profiles)) {
  writeStrip(dark, width, 1, name + '-dark');
  writeStrip(light, width, 1, name + '-light');
}

// Keep both scan directions independent even where they intersect.
// Difference between 128 + row and 128 - column gives their exact sum.
const { dim, tone, lift, bias, columns } = await scanLines(insert);
writeStrip(dim, 1, height, 'row-dim');
writeStrip(tone, 1, height, 'row-tone');
writeStrip(lift, 1, height, 'row-lift');
for (const [suffix, sign] of [['dark', -1], ['light', 1]]) {
  const row = bias.map(x => 128 + clamp(sign*x));
  const column = columns.map(x => 128 - clamp(sign*x));
  writeStrip(Buffer.from(row), 1, height, 'row-' + suffix);
  writeStrip(Buffer.from(column), width, 1, 'column-' + suffix);
}
