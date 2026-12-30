// The insert resolves both the horizontal scan lines and the vertical RGB
// grille. Recover two 1D signals. Discard the underlying page and keep only
// a tone curve per line, so the texture also responds to new ink beneath it.
import { decode, width, height } from './source.mjs';

const stride = width * 3;
const lineCount = height * 3;
const byte = value => Math.max(0, Math.min(255, Math.round(value)));
const response = light => Math.min(1, Math.max(0, (light - 34) / 117));

function highPass(signal, sigma) {
  return signal.map((sample, i) => {
    let low = 0, weight = 0;
    for (let k = -3*sigma; k <= 3*sigma; k++) {
      if (signal[i+3*k] === undefined) continue;
      const w = Math.exp(-.5 * (k/sigma) ** 2);
      low += w * signal[i+3*k];
      weight += w;
    }
    return sample - low / weight;
  });
}

// A dark shadow attenuates all three phosphors together. Estimate that
// shared brightness before measuring the separate channels. Inverting
// light + response(light) * ripple is linear between the two thresholds.
function removeGrille(pixels, rows, columns) {
  const surface = new Float32Array(pixels.length);
  const gain = new Float32Array(width * height);
  const light = (rgb, j) => .36 * rgb[j] + .41 * rgb[j+1] + .23 * rgb[j+2];
  for (let i = 0; i < pixels.length; i += 3) {
    const x = i % stride, y = 3 * Math.floor(i/stride);
    const ripple = light(rows, y) + light(columns, x);
    const level = Math.min(1, Math.max(0, (light(pixels, i) - 34) / (117 + ripple)));
    gain[i/3] = level;
    for (let c = 0; c < 3; c++) surface[i+c] = pixels[i+c] - level * (rows[y+c] + columns[x+c]);
  }
  return { surface, gain };
}

// Suppress paint edges, type and the moving cutouts in both projections.
// Smooth, fully exposed paper has the best signal-to-noise ratio.
function refine(rows, columns, { surface, gain }) {
  const rowSum = new Float64Array(lineCount), rowWeight = new Float64Array(lineCount);
  const colSum = new Float64Array(stride), colWeight = new Float64Array(stride);
  const kernel = Array.from({ length: 13 }, (_, i) => Math.exp(-((i-6) ** 2) / 8));
  const total = kernel.reduce((a, b) => a+b);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const level = gain[i/3];
      for (let c = 0; c < 3; c++, i++) {
        const u = 3*x+c, v = 3*y+c;
        let xx = 0, yy = 0;
        for (let k = -6; k <= 6; k++) {
          const dx = Math.max(-x, Math.min(k, width-1-x));
          const dy = Math.max(-y, Math.min(k, height-1-y));
          xx += kernel[k+6] * surface[i+3*dx];
          yy += kernel[k+6] * surface[i+stride*dy];
        }
        const rx = surface[i] - xx/total, ry = surface[i] - yy/total;
        const weight = level**4 * (1 + (rx*rx + ry*ry) / 25) ** -.75;
        colSum[u] += rx*weight;
        colWeight[u] += level*weight;
        rowSum[v] += ry*weight;
        rowWeight[v] += level*weight;
      }
    }
  }
  for (let i = 0; i < stride; i++) columns[i] += colSum[i] / colWeight[i];
  for (let i = 0; i < lineCount; i++) rows[i] += rowSum[i] / rowWeight[i];
}

// Collapse a whole row to a histogram. The same red level can be near
// full exposure in the blue sky and much dimmer in a warm letter shadow.
// In the latter, also measure the remaining ripple against nearby rows.
function histogram({ surface, gain }, channel, amplitude) {
  const sums = new Float64Array(256), weights = new Float64Array(256);
  const start = Math.floor(channel / 3) * stride + channel % 3;
  const end = start + stride;
  for (let i = start; i < end; i += 3) {
    const level = gain[Math.floor(i/3)];
    let signal = amplitude * level;
    if (level < 1 && i >= stride*3 && i < surface.length - stride*3) {
      const mean = (surface[i-stride] + surface[i+stride] + surface[i-2*stride]
        + surface[i+2*stride] + surface[i-3*stride] + surface[i+3*stride]) / 6;
      signal += Math.min(1, 8*(1-level)) * Math.min(5, Math.max(-5, surface[i] - mean));
    }
    const input = byte(surface[i]), w = 1 + 3*(1-level);
    weights[input] += w;
    sums[input] += w * signal;
  }
  // Keep a little weight on unseen shades for scrolling and hover.
  for (let x = 56; x <= 224; x += 4) {
    weights[x] += 1;
    sums[x] += amplitude * response(x);
  }
  const levels = [];
  for (let x = 0; x < 256; x++) {
    const w = weights[x] + .4 * ((weights[x-1] || 0) + (weights[x+1] || 0));
    const sum = sums[x] + .4 * ((sums[x-1] || 0) + (sums[x+1] || 0));
    if (w) levels.push({ input: x, target: x + sum/w, weight: w });
  }
  return levels;
}

// Multiply first to set the level where overlay changes slope. Colour
// dodge then restores unit gain in the highlights. Search a small range
// around the analytic solution to account for 8-bit rounding after each
// blend. The last, signed constant is the mean error, rounded once.
function fitLine(amplitude, levels, step = 5) {
  const mid = byte(127.5 * (1 + amplitude / (2*117 + amplitude)));
  const weight = levels.reduce((sum, level) => sum + level.weight, 0);
  const values = new Uint8Array(levels.length);
  let best = Infinity, result;
  for (let tone = mid - 8; tone <= mid + 8; tone++) {
    const limit = byte(255*255 / (510 - 2*tone));
    for (let dim = limit; dim >= 184; dim -= step) {
      for (let j = 0; j < levels.length; j++) {
        const x = byte(levels[j].input * dim/255);
        values[j] = byte(x < 128 ? x*2*tone/255 : 255 - (255-x)*(510-2*tone)/255);
      }
      const centre = byte(255 - dim * (510 - 2*tone) / 255);
      for (let lift = Math.max(0, centre - 1); lift <= centre + 1; lift++) {
        let error = 0, square = 0;
        for (let j = 0; j < levels.length; j++) {
          const { target, weight } = levels[j];
          const d = byte(values[j] * 255 / (255 - lift)) - target;
          error += weight*d;
          square += weight*d*d;
        }
        const bias = Math.round(-error / weight);
        const cost = square + bias * (2*error + bias*weight);
        if (cost < best) {
          result = { dim, tone, lift, bias };
          best = cost;
        }
      }
    }
  }
  return result;
}

function expose({ dim, tone, lift, bias }, input) {
  const x = byte(input * dim/255);
  const y = byte(x < 128 ? x*2*tone/255 : 255 - (255-x)*(510-2*tone)/255);
  return byte(y * 255/(255-lift)) + bias;
}

// The decoded sky and the CSS sky differ slightly in exposure. Separate
// the residual on the unlit page into a column offset and a tone curve
// per line. Never carry the two-dimensional image into the texture.
function register(pixels, paper, rows, columns, initial) {
  const input = i => paper[i + Math.floor(i/3)]; // RGBA to RGB index
  const weights = new Float32Array(pixels.length);
  const errors = new Float32Array(width);
  const columnSum = new Float64Array(stride), columnWeight = new Float64Array(stride);
  const start = line => Math.floor(line/3)*stride + line%3;
  for (let line = 0; line < lineCount; line++) {
    let sum = 0, mass = 0;
    for (let x = 0, i = start(line); x < width; x++, i += 3) {
      const e = pixels[i] - expose(initial[line], input(i)) - columns[i%stride];
      // Ignore the pointer, moving figures and misregistered edges.
      const w = Math.abs(e) < 18 ? (1-(e/18)**2)**2 / Math.sqrt(1+(e/3.5)**2) : 0;
      errors[x] = e;
      weights[i] = w;
      sum += w*e;
      mass += w;
    }
    // Remove the common shift before measuring vertical stripes.
    const average = mass ? sum/mass : 0;
    for (let x = 0, i = start(line); x < width; x++, i += 3) {
      columnSum[i%stride] += weights[i]*(errors[x]-average);
      columnWeight[i%stride] += weights[i];
    }
  }
  for (let x = 0; x < stride; x++) {
    if (columnWeight[x]) columns[x] += Math.round(columnSum[x]/columnWeight[x]);
  }
  return initial.map((curve, line) => {
    const sums = new Float64Array(256), counts = new Float64Array(256);
    let mass = 0;
    for (let i = start(line), end = i+stride; i < end; i += 3) {
      const x = input(i);
      counts[x] += weights[i];
      sums[x] += weights[i]*(pixels[i] - columns[i%stride]);
      mass += weights[i];
    }
    const levels = [];
    for (let x = 0; x < 256; x++) {
      if (counts[x]) levels.push({ input: x, target: sums[x]/counts[x], weight: counts[x] });
    }
    // Retain the original response on a grey ramp with 10% weight.
    // New colours appear as the paper slides under the fixed monitor.
    const prior = .1 * (width + mass) / 2;
    for (let x = 16; x <= 248; x += 8) {
      levels.push({ input: x, target: expose(curve, x), weight: prior/30 });
    }
    return fitLine(rows[line], levels, 1);
  });
}

export async function scanLines(paper) {
  const frames = [84, 93, 107, 117, 130];
  const pixels = new Float32Array(stride * height);
  for await (const [, data] of decode(15, frames)) {
    for (let i = 0; i < data.length; i++) pixels[i] += data[i] / frames.length;
  }
  const lines = new Float32Array(lineCount), sky = new Float32Array(stride);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < stride; x++, i++) {
      lines[3*y+x%3] += pixels[i] / width;
      // Clear sky below the tip of the arrow.
      if (y >= 854 && y < 906) sky[x] += pixels[i] / 52;
    }
  }
  const rows = highPass(lines, 3), columns = highPass(sky, 9);
  refine(rows, columns, removeGrille(pixels, rows, columns));
  const cleaned = removeGrille(pixels, rows, columns);
  const initial = Array.from(rows, (value, i) => fitLine(value, histogram(cleaned, i, value)));
  const offsets = columns.map(Math.round);
  const fits = register(pixels, paper, rows, offsets, initial);
  return {
    dim: Buffer.from(fits.map(fit => fit.dim)),
    tone: Buffer.from(fits.map(fit => fit.tone)),
    lift: Buffer.from(fits.map(fit => fit.lift)),
    bias: Float32Array.from(fits, fit => fit.bias),
    columns: offsets,
  };
}
