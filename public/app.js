import { placeLights } from './lights.js';
import { registerColour } from './chroma.js';

// The original is animated on a 24000/1001 Hz timeline. The festival
// background is frame zero. Scrolling is independent of this timeline.
const frame = 1001 / 24;
const find = selector => document.querySelector(selector);
const all = selector => document.querySelectorAll(selector);

// Use the text itself as the source for the decorative stroke.
// The four lines remain one selectable passage with ordinary line breaks.
for (const line of all('.welcome h2 span')) line.dataset.stroke = line.textContent;
const introduction = find('.intro-copy');
introduction.dataset.stroke = Array.from(introduction.childNodes,
  node => node.nodeName === 'BR' ? '\n' : node.textContent).join('');

// Only the first shot includes まで. The outlined shadows follow the
// same letters without adding a second copy to the selection.
const countTitle = find('.count-title');
const countLabel = find('.count-label');
const countEdge = find('.count-edge');
if (!showing) countEdge.dataset.label = countLabel.textContent;
const one = find('.remaining strong');
const mascot = find('.mascot');
if (showing) mascot.src += '#daylight';
countTitle.dataset.shadow = showing ? countTitle.firstChild.data : countTitle.textContent;
one.dataset.shadow = one.textContent;

const exposure = closeup ? 113 : showing ? 47 : 0;
const firstPose = Number.isFinite(entranceStart)
  ? Math.min(8, Math.max(0, Math.floor((performance.now() - entranceStart) / frame))) : exposure;
const discs = placeLights(find('.lights'), showing ? 15 : 12, exposure, firstPose);

// Width and height changes in percent at three-frame intervals, starting
// when the two headings appear. Repeated letters have distinct motions.
const headingScales = [
  // 更新履歴
  [[-1.2, -0.6, 1.2, 0.6, -0.2, 0.8, 2.1, 0.5, -1.3, -0.8, 2.6, 5.7, 6.8, 6.9, 6.5, 4.1, 2.2],
   [3.9, 2.8, 3.3, 2, 0.1, -0.6, -0.6, -2.4, -4.3, -4.9, -4.5, -3.9, -2.2, 0.5, 1.5, -0.4, -2.2]],
  [[-1.7, -2.1, -0.5, 0.1, -0.1, 0.1, -0.5, -3, -4.1, -2.4, 0.9, 2.2, 1, -0.9, -0.9, -0.9, -0.9],
   [-5.6, -4.4, -1.5, 0.2, 0.4, 0.6, 0, -3, -5.5, -5.5, -4.1, -4.6, -5.8, -5.9, -6.2, -9.4, -11.5]],
  [[-1, -0.2, 0.5, -0.1, -0.3, 0.9, 2.1, 1, -0.8, -1.2, -0.2, -0.8, -2.4, -3.5, -2.7, -0.8, 1],
   [-10.7, -7, -1.7, 0.9, 0.2, -0.6, -1.6, -6, -8.7, -7.3, -3.5, -2.5, -4.9, -7.2, -8.8, -12.1, -12.8]],
  [[4, 5.6, 4.9, 1.7, -0.3, 0.8, 3.9, 5.4, 4.5, 3.1, 2.8, 2.1, 2, 2.4, 3.1, 3.4, 3.3],
   [-9.9, -7.8, -2.9, 0, -0.2, -1, -1.8, -4.6, -5.3, -2.7, 0.7, 1.3, -0.5, -1.5, -2.1, -5.8, -8]],
  // その他Contents
  [[-5, -4.6, -3.2, -1.6, -0.3, -0.5, -3.4, -4.7, -2.9, 0.1, -0.7, -3.6, -5.2, -3.4, -2.7, -3.9, -5.4],
   [-5.2, -2.3, 0.2, 0.8, 0.4, -0.1, -2.4, -3.3, -1.2, 2, 2.2, 1.4, 1.9, 4.2, 2.2, -1.8, -3.7]],
  [[-3, -2.8, -1.8, -0.8, 0.4, 0.4, -1.9, -3.2, -1.8, 0.9, 0.9, -0.9, -1.9, -0.2, 0.5, -0.3, -1.1],
   [0, 0.9, -0.3, -0.8, 0.5, 2.7, 2.2, 1, 1.4, 3.5, 1.3, -1.2, -0.8, 2.5, 0.5, -4.3, -7]],
  [[0.1, -0.6, -2.7, -2.8, -0.2, 3.1, 4.1, 3.2, 1.9, 2.2, 0.5, -2.1, -3.4, -1.9, 0.3, 2.3, 3.7],
   [5, 4.6, 1.4, -0.9, 0.2, 3.4, 3.7, 2.6, 2.7, 4.2, 0.4, -4.2, -5.1, -1.4, -0.8, -2.2, -2.6]],
  [[6.6, 5.8, 2, -0.6, 0.7, 4.2, 5.3, 4, 2.6, 3.5, 3.4, 3.1, 3.5, 4.8, 4.9, 3.9, 3.4],
   [1.1, 0.7, -1.4, -2.2, 0.1, 3, 1.1, -1.7, -1.8, 1.8, 1.1, -2.9, -6.1, -5.1, -4.9, -4.2, -1.9]],
  [[1.9, 3, 1.6, 0, 1, 3.7, 2, -0.8, -0.8, 2.7, 2.9, 1, 0.7, 3.5, 1.9, -1.8, -4.2],
   [5.2, 4.9, 1.7, -0.8, 0.3, 3, 0.6, -2.6, -2.7, 1.9, 5.2, 5.3, 4, 4, 2.1, 0.6, 1.7]],
  [[2.9, 4.4, 2.9, 0.7, 0.8, 2.8, 0.6, -2.4, -2.1, 1.6, 1.9, -0.2, -1.2, 1.2, 0.7, -1.3, -1.6],
   [2.9, 6.1, 4.4, 0.6, -0.8, 2.2, 3.9, 4, 4.2, 5.4, 4, 2.4, 2.8, 5.6, 6.5, 5.6, 4.8]],
  [[2.5, 4.1, 2.8, -0.2, -1.5, 0.2, 0.1, 0, 1.4, 4.6, 6.2, 4.7, 2.7, 1.8, -2.5, -5.2, -3.2],
   [-3.8, 0.6, 1.7, 0.3, -0.5, 2.2, 3.9, 3.4, 2.5, 2.2, -1.1, -3.3, -2.4, 1.4, 4.5, 5.2, 4.7]],
  [[3, 4.4, 3.6, 1.8, 1.3, 2.5, 1.8, 1, 1.6, 4.2, 5.1, 3.1, 1.1, 0, -4, -6.5, -4.5],
   [0.2, 3.2, 3.7, 1.4, -0.9, -0.1, 1.5, 3.1, 4.4, 4.8, 3.9, 4.1, 5.9, 8.1, 7.8, 6.3, 5.7]],
  [[-2, -2, -2.2, -2.4, -1.9, -1.3, -1.2, -1.3, -0.9, -0.4, -2.6, -5, -5.2, -3.4, -3.7, -4.1, -2.7],
   [2.4, 5, 6.2, 4.8, 2.9, 2.8, 4.4, 6.7, 8.7, 9, 7.5, 6.6, 7.6, 9.1, 8.2, 6.7, 6.7]],
  [[5.1, 5.2, 4.4, 3.6, 3.7, 4.3, 4, 3.6, 4.2, 4.8, 2.7, 0.6, 0.9, 2.8, 1.8, -0.5, -0.7],
   [-2.7, 0.8, 1.8, -0.3, -3.2, -2.5, 0.7, 4.2, 6.5, 5.8, 1.1, -2.3, -1.7, 1.2, 0.2, -2.2, -2.9]],
  [[2.8, 3.1, 2.2, 1, 0.9, 1, -2.3, -5.2, -4.9, -2.3, -2.6, -4.6, -5.1, -3.3, -3.6, -4.6, -4.1],
   [-1.5, 2.5, 4.2, 2.7, 0.4, 1, 2.8, 4.2, 5.3, 4.7, 0.9, -1.2, 0.7, 3.9, 2.6, -0.5, -1.5]],
];

// Interpolate the measured width and height separately. The two values
// can turn at different times within the same three-frame interval.
function headingScale(values, pose) {
  const i = Math.floor(pose / 3);
  const t = (pose % 3) / 3;
  const b = values[i];
  if (t === 0) return 1 + b / 100;
  const c = values[i + 1];
  const a = values[i - 1] ?? 2 * b - c;
  const d = values[i + 2] ?? 2 * c - b;
  // Catmull–Rom through the two neighbouring samples on either side.
  const rise = c - a;
  const bend = 2 * a - 5 * b + 4 * c - d;
  const turn = 3 * (b - c) + d - a;
  return 1 + (b + .5 * t * (rise + t * (bend + t * turn))) / 100;
}

const headings = all('.history h2 > span:first-child, .contents h2 > span:first-child');
for (const heading of headings) {
  heading.parentNode.setAttribute('aria-label', heading.textContent);
  heading.replaceChildren(...Array.from(heading.textContent, char => {
    const letter = document.createElement('span');
    letter.textContent = char;
    return letter;
  }));
}

if (showing && !location.hash && !window.scrollY) {
  if (closeup) {
    // Origin in the enlarged image, measured at 1920 pixels across.
    const scale = root.clientWidth / rasterWidth;
    panScreen(5220 * scale, 4637 * scale);
  } else {
    panScreen(0, 534 * Number(root.style.getPropertyValue('--zoom')));
  }
}

if (!closeup) registerColour([
  ['.masthead, .logo, .count-title, ' + (showing ? '.countdown .open' : '.remaining'), '#99b5d7'],
  ['.festival-nav button', '#8a8ab9'],
  ['.welcome h2, .scrolls button', '#dfdede'],
  ['.updates li', '#dfdede', { red: true }],
]);

if (closeup) {
  // At 5× even the transparent corner of the rotating SVG can force a
  // repaint of the whole menu. Across the full swing the lower edge,
  // including its soft stroke, stays above y = .6x + 67 in page units.
  // Keep its timeline running while it is outside the camera's view.
  const arc = find('.bubble');
  function clipArc() {
    const zoom = Number(root.style.getPropertyValue('--zoom'));
    const right = window.scrollX + root.clientWidth;
    arc.hidden = window.scrollY >= Math.min(955 * zoom, .6 * right + 67 * zoom);
  }
  clipArc();
  addEventListener('scroll', clipArc, { passive: true });
  addEventListener('resize', clipArc);
}

// Give each hand-drawn letter independent edge and face transforms.
// Where the paper and the front have different cuts, move the two
// shapes together and keep the paper behind all the painted letters.
for (const layer of all('.outline, .paint')) {
  const group = document.createElementNS(layer.namespaceURI, 'g');
  for (const { name, value } of layer.attributes) {
    if (name !== 'href') group.setAttribute(name, value);
  }
  group.setAttribute('fill-rule', 'evenodd');
  for (const letter of all('#letters path')) {
    const copy = document.createElementNS(layer.namespaceURI, 'use');
    const front = layer.matches('.paint');
    copy.setAttribute('href', '#' + letter.id + (front ? '' : '-backing'));
    // Each dark edge sits behind its own face but above earlier letters.
    // The rims of the 4 and FESTIVAL pass behind the other faces.
    if (front && !letter.matches('#four, #festival')) group.append(find('#' + letter.id + '-tip'));
    group.append(copy);
  }
  layer.replaceWith(group);
}

// These small silhouettes are made of separate limbs, so the stride and
// wave don't stretch the head or the parcel being carried.
if (showing) {
  // A fifth pupil crosses the pale lettering between the two pairs.
  find('.walkers').insertAdjacentHTML('beforeend', '<span class="pupil passerby"></span>');
}
for (const figure of all('.walkers .pupil')) {
  const skirt = figure.matches('.girl') || (showing && figure.matches('.carrier'));
  const box = !showing && figure.querySelector('.box');
  if (box && figure.matches('.porter')) {
    // Both feet stay planted. The parcel slides between the far arm
    // and the near hand, then hides the hand as it crosses the body.
    figure.insertAdjacentHTML('afterbegin', `
      <svg viewBox="-32 0 64 84" width="64" height="84" aria-hidden="true">
        <circle cy="12" r="12"/>
        <path d="M-1 21H1L4 53 6.1 83Q5.1 86 3.3 83L-.6 70 -5.8 83Q-8.1 86-8 82L-4 51Z"/>
        <path class="arms" d="M0 26Q11 43 31 55" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      </svg>`);
    figure.insertAdjacentHTML('beforeend', `
      <svg viewBox="-32 0 64 84" width="64" height="84" aria-hidden="true">
        <path class="grip" d="M0 27Q10 50 25 58" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      </svg>`);
    continue;
  }
  if (box) {
    // The walking pupil steadies the top corner with one hand and
    // carries the weight underneath with the other. Both stay behind the box.
    const leg = '<path d="M-5.7 50H5.7Q6 65 2.2 81.7Q.5 86.1-1.7 81.7Q-5.8 66-5.7 50Z"/>';
    figure.insertAdjacentHTML('afterbegin', `
      <svg viewBox="-32 0 64 84" width="64" height="84" aria-hidden="true">
        <circle cx="-.4" cy="11.3" r="13.2"/>
        <path d="M-2.5 20H1.2L5.5 53H-5.9Z"/>
        <path class="arms" d="M0 25L-10 38-20 43M0 26Q-5 49-15 63" fill="none" stroke="currentColor" stroke-width="3.55" stroke-linecap="round"/>
        <g class="legs">${leg}${leg}</g>
      </svg>`);
    continue;
  }
  const direction = figure.matches('.passerby') ? -1 : 1;
  if (!skirt && !closeup) {
    // Both hands curve towards the back of the figure at the elbow.
    // Mirror the whole silhouette for the pupil crossing from the right.
    const leg = '<path d="M-4.5 46.5H4.5Q5.8 64 2 82.5Q0 86.5-2 82.5Q-5.8 64-4.5 46.5Z"/>';
    figure.insertAdjacentHTML('afterbegin', `
      <svg viewBox="-32 0 64 84" width="64" height="84" aria-hidden="true">
        <g transform="translate(${direction < 0 ? 0 : -.28} .33) scale(${direction} 1)">
          <circle cy="12" r="13.2"/>
          <path d="M-2.9 22H2.9L5.4 49H-5.4Z"/>
          <g class="arms" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" fill="none">
            <path d="M0 27Q-5 46 0 66"/>
            <path d="M0 27Q-4.4 46 0 66.6"/>
          </g>
          <g class="legs">${leg}${leg}</g>
        </g>
      </svg>`);
    continue;
  }
  // The insert has a lower waist. Keep both hand positions in the SVG
  // for reduced motion and browsers without animated path geometry.
  const detail = closeup && skirt;
  const arms = detail ? ['M0 27C-1.63 39-7.08 54.5-14.14 65.04', 'M0 27C2.37 38 9 49 8.25 66.3']
    : skirt ? ['M0 27C1 39-11 54-14.9 64', 'M0 27C4 37 12 51 9 65']
    : ['M0 27Q-3 46 0 65', 'M0 27Q2 46 0 65'];
  const shape = detail ? 'M-3.14 21H1.26L4.7 46.55 11.55 69.06H-12.19L-3.88 46.19Z'
    : skirt ? 'M-1.5 21H1.5L3.9 40.5 11.6 69.4H-11.9L-3.65 40.5Z' : 'M-1 20H1L4 52H-4Z';
  const leg = detail ? 'M-4.04 66H4.04L1.66 82.68Q0 88.61-1.66 82.68Z'
    : 'M-4.4 66H4.4L1.45 83.7Q0 87-1.45 83.7Z';
  const legs = skirt
    ? `<path d="${leg}"/>`.repeat(2)
    : '<path d="M-4 50H3L1 82Q-1 87-2.6 82Z"/><path d="M-3 50H4L2.6 82Q1 87-1 82Z"/>';
  figure.insertAdjacentHTML('afterbegin', `
    <svg viewBox="-32 0 64 84" width="64" height="84" aria-hidden="true">
      <g>
        <circle cy="12" r="12"/>
        <path d="${shape}"/>
        <g class="arms" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none" transform="scale(${direction} 1)">
          ${arms.map(d => `<path d="${d}"/>`).join('')}
        </g>
        <g class="legs">${legs}</g>
      </g>
    </svg>`);
}

const pending = [];
function play(el, keyframes, frames, options = {}) {
  const animation = el.animate(keyframes, {
    duration: frames * frame, fill: 'backwards', ...options,
  });
  pending.push(animation);
}

// Set distinct poses on consecutive film frames. Before the first frame
// the element is invisible, after the last it rests in its normal CSS pose.
function enter(el, at, poses = [{}]) {
  // Invisible links and buttons must also stay out of the tab order.
  const states = [{ opacity: 0, visibility: 'hidden' },
    ...poses.map(pose => ({ opacity: 1, visibility: 'visible', ...pose }))];
  play(el, states.map(state => ({ ...state, easing: 'step-end' })),
    poses.length, { delay: (at - 1) * frame });
}
const scales = values => values.map(y => ({ transform: 'scaleY(' + y + ')' }));

// WebKit can't animate SVG path data. Show each intermediate contour
// in the same stacking position, on the same clock as the normal face.
function showFold(letter, pose, at, drawing) {
  const folded = document.createElementNS(letter.namespaceURI, 'g');
  folded.dataset.face = letter.href.baseVal.slice(1);
  folded.setAttribute('opacity', '0');
  folded.style.transformOrigin = letter.style.transformOrigin;
  folded.style.transform = pose.transform;
  folded.innerHTML = drawing;
  letter.after(folded);
  pose.opacity = 0;
  play(folded, [{ opacity: 1 }, { opacity: 1 }], 1, { delay: at * frame, fill: 'none' });
}

// Interpolate the control points before scaling the entire letter.
// The coloured face and bevel have different radii at the same scale.
function foldInterpolator(path) {
  // Interpolate only the contours shared by the first three poses.
  // The fine openings and short paper joins appear when upright.
  const count = path.dataset.fold.match(/Z/g).length;
  const outline = path.getAttribute('d').split('Z', count).join('Z') + 'Z';
  const coordinate = /-?\d+(?:\.\d+)?/g;
  const pressed = path.dataset.fold.match(coordinate).map(Number);
  return amount => {
    let j = 0;
    return outline.replace(coordinate, value => {
      const open = Number(value);
      return open + (pressed[j++] - open) * amount;
    });
  };
}

function unfoldStrokes(letter, path, poses, at) {
  const paper = path.id.endsWith('-backing');
  const tip = paper ? null : find('#' + path.id + '-tip');
  const shape = foldInterpolator(path);
  const edgeShape = tip && foldInterpolator(tip);
  const word = path.matches('#festival, #festival-backing');
  const compression = word ? [1, .48, .17] : [1, .35, .125];
  const ink = path.dataset.unlit;
  compression.forEach((squash, i) => {
    const d = shape(squash);
    if (i && !word) {
      poses[i].transform = `translateY(${-.22 * (1 - squash)}px) ` + poses[i].transform;
    }
    if (paper) {
      const shift = path.getAttribute('transform') || '';
      const rule = path.getAttribute('fill-rule') || 'evenodd';
      showFold(letter, poses[i], at + i, `<path transform="${shift}" fill-rule="${rule}" fill="${ink}" d="${d}"/>`);
    } else {
      const rim = tip.dataset.unlit || tip.getAttribute('fill');
      const opacity = tip.getAttribute('fill-opacity') || 1;
      // The bevel on KANYA spreads slightly less than the face.
      const edge = i && !word && !path.matches('#four, #five')
        ? `style="transform-origin:${letter.style.transformOrigin};transform:scaleX(.9965)"` : '';
      const rule = tip.getAttribute('fill-rule') || 'evenodd';
      showFold(letter, poses[i], at + i, `
        <path ${edge} fill-rule="${rule}" fill="${rim}" fill-opacity="${opacity}" d="${edgeShape(squash)}"/>
        <path fill="${ink}" d="${d}"/>`);
    }
  });
}

// WebKit can flatten the perspective while painting through a mask.
// Keep the C anchored and project the other letters in pairs. These
// decorative strips are clipped between glyphs and last just three frames.
function projectSweep(sweep) {
  const options = { delay: 13 * frame, fill: 'none' };
  const first = { clipPath: 'inset(0 693px 0 0)' };
  for (const layer of [countLabel, countEdge]) play(layer, [first, first], 3, options);
  const cuts = [88, 260, 431, 605, 781];
  for (let i = 1; i < cuts.length; i++) {
    const left = cuts[i - 1], right = cuts[i];
    const mid = (left + right) / 2;
    const poses = sweep.slice(0, 3).map(pose => {
      // Approximate the projection by its tangent at the pair's centre.
      const m = new DOMMatrix(pose.transform);
      const scale = 1 / (1 + m.m14 * mid);
      const dx = (m.a - m.m14 * m.e) * scale ** 2;
      const dy = (m.b - m.m14 * m.f) * scale ** 2;
      const x = (m.a * mid + m.e) * scale - dx * mid;
      const y = (m.b * mid + m.f) * scale - dy * mid;
      return { ...pose, transform: `matrix(${dx},${dy},0,${scale},${x},${y})`, easing: 'step-end' };
    });
    for (const ink of ['face', 'edge']) {
      const strip = document.createElement('span');
      strip.className = 'count-strip ' + ink;
      strip.setAttribute('aria-hidden', 'true');
      strip.dataset.label = countLabel.textContent;
      strip.style.clipPath = `inset(0 ${781 - right}px 0 ${left}px)`;
      countEdge.before(strip);
      play(strip, [...poses, {}], 3, options);
    }
  }
}

function intro() {
  pending.push(entranceRing ?? spin(19, 17));
  enter(find('.masthead'), 9);
  enter(find('.bubble'), 15);
  // Reflected colour builds behind the digits before the bands
  // of light reach the painted faces.
  enter(find('.reflected-light'), 20, [.4, .55, .6, .7, .85, 1].map(opacity => ({ opacity })));
  enter(find('.school-return'), 14);
  // The first poses are rounded, almost flat slivers. Scaling the full
  // outlines to that height would close the counters and join the strokes.
  // Start frame and pivot in the same SVG coordinate grid.
  const letters = [
    [12, 165, 467.8],
    [13, 376, 439],
    [14, 565, 490],
    [15, 735, 413],
    [16, 862, 510],
    [17, 1096.5, 497.3],
    [18, 1358, 490.5],
    [20, 540, 646],
  ];
  // The paper stretches less than the paint on the way up, then
  // leaves a wider green margin during the two frames of overshoot.
  const bounce = pairs => pairs.map(([x, y]) => ({ transform: `scale(${x}, ${y})` }));
  const letterFace = [[1.225, .294], [1.15, .5284], [1.075, .7643],
    [1, 1], [.9, 1.08], [.95, 1.04], [1, 1]];
  const letterPaper = [[1.225, .294], [1.1445, .53], [1.0695, .765],
    [1, 1], [.9055, 1.077], [.953, 1.039], [1, 1]];
  const fiveFace = [[1.225, .2875], [1.15, .523], [1.075, .759],
    [1, 1], [.9, 1.08], [.95, 1.04], [1, 1]];
  const fivePaper = [[1.225, .2875], [1.148, .523], [1.073, .759],
    [1, 1], [.903, 1.078], [.953, 1.037], [1, 1]];
  for (const layer of all('.outline, .paint')) {
    const paper = layer.matches('.outline');
    const impacts = paper ? all('#flat-backs > path')
      : [...all('#flat-faces > g'), find('#festival-flat')];
    layer.querySelectorAll(':scope > use').forEach((letter, i) => {
      const [at, x, y] = letters[i];
      const squash = impacts[i];
      if (squash) play(squash, [{ opacity: 1 }, { opacity: 1 }], 1, { delay: at * frame, fill: 'none' });
      letter.style.transformOrigin = x + 'px ' + y + 'px';
      // The green silhouette retains more of its depth than the pink
      // lettering during the first three frames of the FESTIVAL bounce.
      let poses;
      const path = find(letter.href.baseVal);
      if (path.id === 'four-backing') {
        // The green rim stays rounded while the face is still flat.
        const corner = 'url(#paper-corner)';
        poses = [
          { transform: 'translate(-.9px,2px) scale(1.112,.296)' },
          { transform: 'translate(-.37px,1.9px) scale(1.102,.536)' },
          { transform: 'translateY(1.2px) scale(1.064,.766)' },
          { transform: 'none', clipPath: corner },
          { transform: 'translateY(-1px) scale(.913,1.08)', clipPath: corner },
          { transform: 'scale(.956,1.04)', clipPath: corner },
          { transform: 'none', clipPath: 'none' },
        ];
      } else if (path.id === 'four') {
        poses = [
          { transform: 'translateY(-.36px) scale(1.225,.2865)' },
          { transform: 'translate(.15px,-.6px) scale(1.15,.5245)' },
          { transform: 'translate(.18px,-.15px) scale(1.075,.764)' },
          { transform: 'none' },
          { transform: 'translate(.2px,-.4px) scale(.9015,1.077)' },
          { transform: 'scale(.95,1.038)' },
          { transform: 'none' },
        ];
      } else if (i < 5) {
        poses = bounce(paper ? letterPaper : letterFace);
      } else if (path.matches('#five, #five-backing')) {
        poses = bounce(paper ? fivePaper : fiveFace);
      } else if (paper) {
        poses = [
          { transform: 'scaleY(.545)' },
          { transform: 'scaleY(.698)' },
          { transform: 'translateY(-.65px) scaleY(.855)' },
          ...scales([1, 1.06, 1.03, 1]),
        ];
      } else {
        // FESTIVAL bounces vertically. Its rounded dark edges close
        // the fine gaps underneath the pink faces until the word lands.
        poses = [
          { transform: 'translate(.32px,-.27px) scaleY(.332)' },
          { transform: 'translate(.16px,-.57px) scaleY(.555)' },
          { transform: 'translate(.22px,-.78px) scaleY(.777)' },
          ...scales([1, 1.08, 1.04, 1]),
        ];
      }
      unfoldStrokes(letter, path, poses, at + 1);
      // Set the ink on the instance. An animated fill on the source
      // path does not reliably reach the shadow tree of an SVG <use>.
      const word = i === letters.length - 1;
      const raised = word ? {} : { translate: i < 5 ? '0 -.31px' : '0 -.19px' };
      const unlit = { ...raised, '--ink': path.dataset.unlit };
      if (path.matches('#five, #four')) unlit.translate = '.25px -.22px';
      play(letter, [unlit, unlit], 24);
      if (!paper) {
        const tip = find(letter.href.baseVal + '-tip');
        tip.style.transformOrigin = letter.style.transformOrigin;
        const rim = { ...raised };
        if (tip.dataset.unlit) rim.fill = tip.dataset.unlit;
        play(tip, [rim, rim], 24);
        // On the rebound the dark bevel sits between the two widths.
        const contour = poses.slice();
        if (!word) {
          contour[4] = { transform: 'scale(.9035,1.078)' };
          contour[5] = { transform: 'scale(.952,1.039)' };
        }
        enter(tip, at + 1, contour);
      }
      enter(letter, at + 1, poses);
    });
  }
  enter(find('.shine'), 25, [0, .15, .35, .55, .75, .9, 1].map(opacity => ({ opacity })));
  // Keep the rising letters on the original lens. Sample the colour
  // just once when each face has finished moving. Animating the filter
  // itself would keep the large logo on a separate compositor surface.
  for (const [el, length] of [[find('.logo'), 31], [countTitle, 24], [find('.remaining'), 33]]) {
    if (el.style.getPropertyValue('--chroma')) {
      play(el, { '--chroma': ['opacity(1)', 'opacity(1)'] }, length, { fill: 'none' });
    }
  }
  // On the rebound the far end dips 3.4px and recedes almost 5px.
  const rebound = depth => ({
    opacity: .94,
    maskImage: 'none',
    transform: `matrix3d(1,${.00435 * depth},0,${.0000084 * depth}, 0,1,0,0, 0,0,1,0, 0,0,0,1)`,
  });
  // The right end of CountDown swings towards the camera. Only the
  // portions of each stroke that overlap during the turn stay visible.
  const turnLabel = (width, rise, depth, x, y, pose) => ({
    transform: `matrix3d(${width},${rise},0,${depth}, 0,1,0,0, 0,0,1,0, ${x},${y},0,1)`,
    maskImage: `url(#sweep-${pose})`,
    opacity: .94,
  });
  const sweep = [
    turnLabel(.458, -.132, -.000302, -.58, -.48, 1),
    turnLabel(.763, -.097, -.000193, -.25, -.28, 2),
    turnLabel(.9574, -.045, -.0000735, -.4, -.32, 3),
    rebound(.2), rebound(1), rebound(.415), { opacity: .94 },
  ];
  enter(countLabel, 13, sweep);
  enter(countEdge, 13, sweep);
  if (CSS.supports('font', '-apple-system-body')) projectSweep(sweep);
  // The heading opens about its centre. あと rises from its baseline,
  // while 日 turns sideways. Only the fast opening strokes leave a smear.
  const stamp = (transform, filter = 'none', opacity = 1) => ({ transform, filter, opacity });
  const fold = 'url(#fold-blur)', turn = 'url(#turn-blur)';
  // Let the underlying CSS filter take over when the motion blur stops.
  const smear = (el, at, first, second) => play(el, [
    { ...first, easing: 'step-end' }, { ...second, easing: 'step-end' }, {},
  ], 2, { delay: at * frame, fill: 'none' });
  enter(countTitle, 22, [
    'matrix(1,0,-.045,.2,-.18,.5)',
    'matrix(1,0,-.046,.685,-.25,-.09)',
    'matrix(1,0,-.025,.975,-.16,-.29)',
    'translateX(-.19px) scaleY(1.003)',
    'matrix(1,0,.005,.964,-.27,-.16)',
    'matrix(1,0,.003,.956,-.16,-.14)',
    'scaleY(.97)',
    'none',
  ].map(transform => ({ transform })));
  // The foreshortened title keeps a dark edge ahead of its upward trail.
  smear(countTitle, 22,
    { filter: 'url(#count-fold)', '--count-rim': '3.57px #675c68' },
    { filter: 'url(#count-turn)' });
  // The thin second outline becomes visible as the heading flattens.
  play(countTitle, { '--cast': ['0', '0'] }, 25);
  enter(find('.before'), 22, [
    stamp('matrix(1,0,-.094,.193,2.72,24.05)', fold),
    stamp('matrix(1,0,-.086,.679,2.82,8.39)', turn),
    stamp('matrix(1,0,-.041,.962,1.41,.73)', turn),
    stamp('none'),
  ]);
  // A small change of perspective widens the near side as 日 unfolds.
  const pivot = (width, tilt, depth, shear, x, y) =>
    `matrix3d(${width},${tilt},0,${depth}, ${shear},1,0,0, 0,0,1,0, ${x},${y},0,1)`;
  enter(find('.day'), 22, [
    stamp(pivot(.109, -.066, .00037, -.0095, -2.85, -.57), 'url(#day-edge)', .68),
    stamp(pivot(.51, -.134, -.00016, -.006, -.62, -.94), 'url(#day-half)'),
    stamp(pivot(.83, -.103, -.000197, -.004, .05, -.26), 'url(#day-front)'),
    stamp('matrix(.997,-.05,0,1,.2,-.18)'),
    stamp('matrix(.993,.004,0,.999,0,-.05)'),
    stamp('matrix(.965,.02,0,1,-.17,-.12)'),
    stamp('none'),
  ]);
  // The 1 lands twice. Its foot is already clear as the top swings up.
  enter(one, 25, [
    'translate(-.08px,-1.43px) scale(.998,.186)',
    'matrix(1.109,-.015,-.008,.57,-.49,-1.73)',
    'matrix(1.182,-.007,-.004,.913,-.65,-.32)',
    'matrix(1.19,-.001,.006,1.092,-.5,.09)',
    'matrix(1.019,-.017,0,.986,-.03,.02)',
    'matrix(1.069,-.007,0,.945,-.36,-.55)',
    'matrix(1.105,-.013,-.001,.917,-.47,-.75)',
    'matrix(1.049,-.008,0,.965,-.09,-.64)',
    'none',
  ].map(transform => ({ transform })));
  smear(one, 25,
    { filter: fold, opacity: .64, maskImage: 'none' },
    { filter: turn, opacity: 1, maskImage: 'linear-gradient(#0008 15%, black 80%)' });
  // The numeral has no cast shadow on the way out of frame (96).
  // It has one when it returns (137). Let it appear while off screen.
  play(one, { '--cast': ['0', '0'] }, 37);
  const nav = find('.festival-nav');
  enter(nav, 14);
  // The purple strip opens behind the pale cards. Its two glints expand
  // together from a point just below the centre of the strip.
  const band = [[11, 10, .48], [11, 10, .57], [11, 10, .66],
    [12, 9, .75], [8, 6, .845], [4, 3, .935], [0, 0, 1]];
  enter(find('.nav-band'), 15, [
    { clipPath: 'inset(11px 380px 10px)', opacity: .48, '--spread': '.3' },
    // The strip shows between the cards before the ends fully unfold.
    {
      clipPath: 'polygon(0 35px, 6.25% 35px, 6.25% 11px, 93.75% 11px, 93.75% 35px, 100% 35px, ' +
        '100% 74px, 93.75% 74px, 93.75% 86px, 6.25% 86px, 6.25% 74px, 0 74px)',
      '--spread': '.395',
    },
    ...band.map(([top, bottom, spread]) => ({
      clipPath: `inset(${top}px 0 ${bottom}px)`,
      '--spread': String(spread),
    })),
  ]);
  // A short purple streak stretches out, splits, then disappears for
  // one frame before the paired rules settle below the navigation.
  const streak = (width, height, opacity, feather) => ({
    transform: `scale(${width},${height})`,
    maskImage: `linear-gradient(90deg, transparent, black ${feather}%, black ${100 - feather}%, transparent)`,
    backgroundColor: '#858cc3', borderColor: '#858cc3', opacity,
  });
  enter(find('.nav-rules'), 15, [
    streak(.31, 1.75, .966, 19),
    streak(.505, 1.4, .83, 14),
    { ...streak(.755, 1.2, .64, 11), backgroundColor: 'transparent' },
    { opacity: 0 },
    {},
  ]);
  // The raised letters start at a third of their height. Their centre
  // rises by two pixels as they spring past the baseline and settle.
  const menuRise = [[.33, 1.14], [.662, .38], [1.006, -.27], [1.067, -.73], [1.132, -1.16], [1, 0]];
  // At small scales the stationary filter better preserves the strokes.
  // On larger screens match its one-device-pixel radius during the rise.
  const scale = devicePixelRatio * Number(root.style.getPropertyValue('--zoom'));
  if (scale >= .8) {
    const [horizontal, vertical] = all('#rising-card feGaussianBlur');
    horizontal.setAttribute('stdDeviation', 1 / scale + ' 0');
    vertical.setAttribute('stdDeviation', '0 ' + 1 / scale);
    const opening = { '--opening-lens': 'url(#rising-card)' };
    play(nav, [opening, opening], menuRise.length, { delay: 14 * frame, fill: 'none' });
  }
  const labels = all('.festival-nav button > span');
  for (const [i, text] of labels.entries()) {
    const button = text.parentElement;
    const lines = button.matches('.two-lines');
    const sale = button.matches('.sale');
    const depth = lines ? 5.8 : sale ? 3.23 : 3.64;
    // Each 204 1/7px step leaves a fraction behind on the moving layer.
    // Blink rounds the second half of the row up. WebKit and Gecko
    // already shift those labels in CSS. Add to that correction so the
    // hover transform can fold the lettering during the bounce.
    const fraction = i / labels.length;
    const offset = blink ? fraction - Math.round(fraction) : fraction < .5 ? fraction : 0;
    enter(text, 15, menuRise.map(([y, dy], index) => {
      const shift = index === 0 && (lines || sale) ? .54 : dy;
      const dx = offset + (index < 2 ? .45 : 0);
      return { translate: `${dx}px ${shift}px`, scale: `1 ${y}`, composite: 'add' };
    }));
    // During the two compressed poses the shadow stays below the type.
    // Compensate for the vertical compression until full height.
    for (const line of text.children) {
      const shadow = (scale, opacity) => ({
        filter: `url(#nav-bevel) drop-shadow(1.65px ${depth / scale}px .4px #604c58)`,
        opacity, easing: 'step-end',
      });
      play(line, [shadow(1 / 3, .88), shadow(2 / 3, .93), {}], 2, { delay: 15 * frame, fill: 'none' });
    }
  }
  // The boxes first float above the rule, then dip into the strip.
  // Their base can cross the edge that clips the walkers' feet.
  const pile = [[2.5, 32, -2.5], [6, 34, -4.5], [18, 32, -3], [29, 30, -2.5],
    [40.5, 29, -1.5], [51, 28, -.5], [61, 26], [72, 24, 1.5], [83, 21, 2.5],
    [87, 18.5, -.5], [94, 17], [101, 14], [107, 12], [111, 9], [116, 6], [119, 3], [121, 0]];
  enter(find('.stack'), 14, pile.map(([height, shear, base = 0]) => ({
    transform: `matrix(1,0,${shear / 121},${height / 121},${shear / 11},${base})`,
  })));
  // At native size the paper starts just below the first screen. Give
  // the browser time to paint the two sets of ink before the first
  // scroll. Keep the buttons hidden until the menu arrives, and hide
  // the entire sheet when its soft top edge would already be visible.
  const sheet = find('main');
  const belowFold = root.hasAttribute('data-paired') && sheet.getBoundingClientRect().top >= innerHeight + 8;
  enter(belowFold ? find('.contents') : sheet, 14);
  enter(find('.mascot'), 29);
  for (const title of headings) enter(title, 29);
  // The scrolls are already in place when both sets of beads appear.
  // Keep their orbit running so the first visible pose is almost vertical.
  for (const beads of all('.beads')) enter(beads, 39);
  for (const figure of all('h2 .pupil')) enter(figure, 25);
  // The three blue figures rise in staggered order. The girl only
  // emerges as the camera comes back up from the lower panel.
  const arrivals = [
    ['.girl', 68, 17.5, 0], ['.boy', 27, 17.5, 0],
    ['.carrier', 27, 18, -3.85], ['.porter', 25, 19.5, 15],
  ];
  for (const [selector, at, duration, lean] of arrivals) {
    const poses = Array.from({ length: Math.floor(duration) }, (_, n) => {
      const angle = (n + 1) * Math.PI / (2 * duration);
      const fold = Math.cos(angle);
      const height = Math.sin(angle);
      // The two pupils lean in opposite directions as they rise. Apply
      // the shear before scaling so head and feet unfold together.
      if (selector === '.boy') {
        return { transform: `scaleY(${height}) skewX(${-6.55 * fold}deg)` };
      }
      if (selector === '.carrier') {
        const lift = (3.1 - 1.5 * height * fold) * fold;
        const shear = (5.15 - 2 * height) * fold;
        const shift = `translate(${-lean * fold}px,${-lift}px)`;
        return { transform: `${shift} scaleY(${height + .012 * fold}) skewX(${shear}deg)` };
      }
      return { transform: `translateX(${-lean * fold}px) scaleY(${height})` };
    });
    enter(find('.walkers ' + selector), at, poses);
  }
}

function cycle(el, length, pose, offset = 0) {
  const states = Array.from({ length: length + 1 }, (_, i) => ({
    ...pose((i + offset) % length), easing: 'step-end',
  }));
  play(el, states, length, { iterations: Infinity });
}

const canBendArm = CSS.supports('d', 'path("M0 0L0 1")');

// The wrist rounds the corner at full extension. The elbow changes its
// curve as it comes forwards, while the hand still pivots at the shoulder.
function closeArm(t, left, stride) {
  if (!canBendArm) {
    const swing = Math.sin((t + .1 + .98 * stride) * Math.PI / 26);
    const front = Math.max(0, swing);
    const back = Math.min(0, swing);
    // These fixed curves already point outwards at the wrists.
    const reach = left ? -.57 - 17.77 * (1 - swing) + 2.22 * front
      : .79 + 14.8 * (1 - swing) - 2.75 * front;
    return {
      transform: `rotate(${reach}deg)`,
      strokeWidth: left ? 2.27 - 1.21 * back : 2.87 + .29 * back,
    };
  }
  const swing = Math.sin((t + .07 + .96 * stride) * Math.PI / 26);
  const reach = left ? .51 + 18.38 * swing + 1.88 * Math.abs(swing)
    : 6.65 - 14.76 * swing - 3.92 * Math.abs(swing);
  const [elbow, wrist, end] = left ? [4.6 + 3.09 * swing, 1.93 - 2.06 * swing, 67.67]
    : [.61 - 1.12 * swing, 5.38 + 2.47 * swing, 67.29];
  return {
    transform: `translateX(-.34px) rotate(${reach}deg)`,
    strokeWidth: left ? 2.93 - .58 * swing : 2.81 + .34 * swing,
    d: `path("M0 27C${elbow} 39 ${wrist} 54 0 ${end}")`,
  };
}

// In the insert the two feet travel through slightly different arcs.
// Rotate each leg about its toe and let the top disappear under the skirt.
function closeStep(t, left) {
  const angle = (t - .45) * Math.PI / 26;
  const stride = Math.sin(angle);
  const lift = Math.cos(angle);
  const x = left ? 1.2 - 6.13 * stride : 1.59 + 6.66 * stride + .39 * Math.sin(angle * 2);
  const y = left ? -1.08 + .42 * stride - 1.28 * lift - .56 * Math.cos(angle * 2)
    : -.49 - .4 * stride + .98 * lift - .34 * Math.cos(angle * 2);
  const turn = left ? -2.07 + 10.28 * stride : -4.53 - 10.78 * stride;
  return { transform: `translate(${x}px,${y}px) rotate(${turn}deg) scaleX(1.075)` };
}

// The pupil reaches further with the leading hand on alternate steps.
// The trailing foot lifts as it passes the planted one.
function longStep(t, arm, left) {
  const angle = t * Math.PI / 26;
  const stride = Math.sin(angle);
  if (arm) {
    const swing = Math.sin((t + .4 - .5 * stride) * Math.PI / 26);
    const front = Math.max(0, swing);
    const back = Math.max(0, -swing);
    const turn = left ? front * (9 + 9.5 * front) + 23.2 * back
      : -6.4 - 16 * front * front - 29.6 * back;
    const width = left ? 2.65 + 1.5 * stride * stride : 3.7 - stride * stride;
    return { transform: `rotate(${turn}deg)`, strokeWidth: width };
  }
  const tilt = 2 + (left ? 10.65 : -11.5) * Math.sin(angle - .03);
  const rise = left ? -1 + 1.6 * Math.cos(angle) : -.2 - .8 * Math.cos(angle);
  return { transform: `translateY(${rise}px) rotate(${tilt}deg)` };
}

function walk(figure, i) {
  const carrying = !showing && i === 2;
  const skirt = i === 0 || (showing && i === 2);
  // The close-up starts 66 frames into the same walk as the wide shot.
  const phase = closeup ? 66 : showing ? 0 : -80;
  if (!showing && i === 3) return;
  const speed = showing ? [-.742, 1.047, closeup ? -.781 : -.744, 1.047, -1.05][i]
    : [-.753, 1.051, -.69][i];
  const step = showing ? [5.4, 2, closeup ? 11 : 9.5, -5, closeup ? -9 : -34.6][i] : [11.25, -15, 12][i];
  play(figure, [
    { translate: (-150 * speed) + 'px' },
    { translate: (150 * speed) + 'px' },
    { translate: (-150 * speed) + 'px' },
  ], 600, { iterations: Infinity, delay: -(150 + phase) * frame, easing: 'steps(600)' });

  if (!showing) {
    // Stay in place while rising, then join the walking cycle where it
    // passes through that same point, without a jump at handover.
    const wait = [79, 41, 46][i];
    const pose = { translate: (wait + phase) * speed + 'px' };
    play(figure, [pose, pose], wait);
  }
  const offset = phase + 104 - step;
  const longStride = !skirt && !closeup && !carrying;
  if (carrying) {
    cycle(figure.querySelector('.box'), 26, t => {
      const rise = Math.cos(t * Math.PI / 13);
      return { transform: `translateY(${-.46 * rise}px) rotate(${1.45 * rise}deg)` };
    }, offset);
  }
  if (!closeup) {
    // A very small vertical dip at each footfall, twice per full stride.
    cycle(figure.querySelector('svg'), 26, t => ({
      transform: `translateY(${-.88 * Math.cos(t * Math.PI / 13)}px)`,
    }), offset);
  }
  const pivot = closeup && skirt ? 85 : longStride ? 46.5 : 51;
  for (const [j, limb] of [...figure.querySelectorAll('.arms path, .legs path')].entries()) {
    const arm = limb.closest('.arms');
    limb.style.transformOrigin = `0 ${arm ? 27 : pivot}px`;
    const sign = j % 2 ? -1 : 1;
    cycle(limb, 52, t => {
      if (longStride) return longStep(t, arm, sign > 0);
      const stride = Math.sin(t * Math.PI / 26);
      if (arm) {
        if (closeup && skirt) return closeArm(t, sign > 0, stride);
        if (closeup) {
          const swing = Math.sin((t + 1.4) * Math.PI / 26);
          return { transform: `rotate(${sign * (swing > 0 ? 22 : 12) * swing}deg)` };
        }
        const reach = (j ? 16 : -20.5) * (1 - stride);
        return { transform: `rotate(${reach}deg)` };
      }
      if (closeup && skirt) return closeStep(t, sign > 0);
      if (closeup) return { transform: `translateY(-2.3px) rotate(${sign * 10.6 * stride}deg)` };
      if (carrying) {
        const turn = stride * (7 + 5.3 * Math.abs(stride));
        return { transform: `translate(.45px,-.5px) rotate(${sign * turn}deg)` };
      }
      const shift = 1.22 + .31 * stride;
      const lift = Math.max(0, sign * Math.cos(t * Math.PI / 26));
      return { transform: `translate(${shift}px,${1.35 - 4.6 * lift}px) rotate(${sign * 11.85 * stride}deg)` };
    }, offset);
  }
}

function liftParcel() {
  // The pupil at the stack reaches right, lifts the top parcel with both
  // arms, then passes it across the body. Measure from the centre of the box.
  const stops = [[0, 5.5, -5], [7, 5.5, -5], [12, 3, -3.6], [17, -2, -1.6],
    [23, -9.3, -.2], [29, -18.5, 0], [35, -24.5, -.4], [40, -28.5, -1.1],
    [47, -37.6, -2.5], [50, -39.5, -3.1], [56, -46, -4], [70, -51, -3], [104, 5.5, -5]];
  const parcel = find('.porter .box');
  const arms = find('.porter .arms');
  const poses = stops.map(([t, x, y]) => ({
    offset: t / 180, transform: `translate(${x}px,${y}px) rotate(${-x / 12}deg)`,
  }));
  const options = { iterations: Infinity, delay: -100 * frame, easing: 'steps(180)' };
  play(parcel, [...poses, { ...poses[0], offset: 1 }], 180, options);
  // The lower corner is tucked behind the hand. The top edge turns
  // towards the viewer as the parcel comes clear of the pile.
  const corners = [
    [0, '0 12%, 39% 0, 57% 0, 100% 16%, 99% 76%, 98% 100%, 32% 100%, 0 66%'],
    [13, '0 10%, 35% 0, 63% 0, 100% 17%, 98% 75%, 98% 100%, 26% 100%, 0 62%'],
    [22, '0 9%, 23% 3%, 67% 0, 100% 18%, 98% 72%, 96% 100%, 14% 100%, 0 54%'],
    [28, '0 9%, 13% 0, 75% 0, 100% 16%, 97% 75%, 96% 98%, 5% 100%, 0 61%'],
    [38, '0 13%, 11% 0, 85% 0, 100% 12%, 100% 75%, 99% 97%, 0 97%, 0 66%'],
    [51, '0 17%, 23% 0, 89% 0, 100% 7%, 99% 73%, 89% 98%, 0 89%, 0 65%'],
  ];
  const folds = corners.map(([t, points]) => ({ offset: t / 180, clipPath: `polygon(${points})` }));
  play(parcel, [...folds, { ...folds[0], offset: 1 }], 180, options);
  cycle(parcel, 180, t => ({ opacity: t < 5 ? 0 : Math.max(0, Math.min(1, (68 - t) / 8)) }), 100);
  const reach = stops.map(([t, x]) => ({ offset: t / 180, transform: `scaleX(${(x + 26) / 27})` }));
  play(arms, [...reach, { ...reach[0], offset: 1 }], 180, options);
  const grip = [[0, 1], [6, 1], [12, .88], [18, .51], [22, .29], [26, .07, 0],
    [86, .07, 0], [104, 1], [180, 1]];
  play(find('.porter .grip'), grip.map(([t, width, opacity = 1]) => ({
    offset: t / 180, transform: `scaleX(${width})`, opacity,
  })), 180, options);
}

function activity() {
  for (const disc of discs) play(...disc);
  // The large translucent arc turns about a point beyond the right edge.
  // Reverse at the last observed angle to keep the motion continuous.
  for (const [selector, angle] of [['.bubble', 0], ['.lower-arc', 3.375]]) {
    play(find(selector), [
      { transform: `rotate(${angle}deg)` }, { transform: `rotate(${angle - 15}deg)` },
    ], 120, {
      delay: (15 - exposure) * frame,
      direction: 'alternate', iterations: Infinity, easing: 'steps(120)',
    });
  }
  let index = 0;
  for (const title of headings) {
    for (const letter of title.children) {
      const [x, y] = headingScales[index++];
      const poses = Array.from({ length: (x.length - 1) * 3 + 1 }, (_, j) => ({
        transform: `scale(${headingScale(x, j)}, ${headingScale(y, j)})`,
      }));
      // The final visible frame is still moving. Turn back through the
      // same poses after it, without jumping to the initial letter shape.
      const roundTrip = [...poses, ...poses.slice(0, -1).reverse()];
      const duration = roundTrip.length - 1;
      play(letter, roundTrip, duration, {
        iterations: Infinity, delay: (29 - exposure) * frame, easing: `steps(${duration})`,
      });
    }
  }
  // The mascot rocks around its chin. The face also compresses slightly
  // at the midpoint of the swing, where it moves fastest.
  cycle(mascot, 39, i => {
    const phase = 2 * Math.PI * (i + .25) / 39;
    const tilt = .5 - .5 * Math.cos(phase);
    const squash = Math.sin(phase + .06) ** 2;
    // The cheeks follow the tilt a little late. The same small lag
    // appears in the sideways motion and in the angle of the eyes.
    const lag = .17 * Math.sin(2 * phase) + .19 * Math.cos(3 * phase);
    const x = 17.64 * tilt + .69 * squash - .59 - lag;
    const y = 5.37 * tilt + 1.08 * squash - (showing ? .46 : .76);
    const angle = 27.58 * tilt - .44 - 1.16 * squash - lag;
    const skew = (showing ? .5 : .4) - 2.36 * squash;
    const size = `scale(${.9886 + .0265 * squash}, ${1.0104 - .0551 * squash})`;
    return { transform: `translate(${x}px, ${y}px) rotate(${angle}deg) skewX(${skew}deg) ${size}` };
  }, showing ? 18 : 10);
  // The two outer beads orbit the fixed centre in a plane which also
  // tilts towards the viewer. They become slivers when seen edge-on.
  for (const [index, beads] of [...all('.beads')].entries()) {
    cycle(beads, 88, i => {
      const angle = (i - 43.35) * Math.PI / 44;
      return {
        '--orbit-x': 38.6 * Math.sin(angle) + 'px',
        '--orbit-y': 38.6 * Math.cos(angle) + 'px',
      };
    });
    cycle(beads, 84, i => ({
      '--tilt': String(Math.cos((i - 40.4 + index * .6) * Math.PI / 42)),
    }));
  }
  all('.walkers .pupil').forEach(walk);
  // Only the raised arm waves. The pupil above Contents waves more slowly.
  cycle(find('.history .wave'), 49, t => ({
    transform: `rotate(${-35.8 - 5.3 * Math.cos(t * 2 * Math.PI / 49)}deg)`,
  }), 26);
  cycle(find('.contents .wave'), 72, t => ({
    transform: `rotate(${40.25 + 6.35 * Math.cos(t * 2 * Math.PI / 72)}deg)`,
  }), 46);
  if (!showing) liftParcel();
}

async function animate(firstVisit = false) {
  const entering = firstVisit && root.hasAttribute('data-enter');
  root.removeAttribute('data-enter');
  if (reduced.matches) {
    for (const a of document.getAnimations()) a.cancel();
    return;
  }
  if (entering) intro();
  activity();

  // Coming from the sign, the paper and the waiting pointer are already
  // moving. Keep their time through navigation, but on a slow connection
  // never skip the masthead or the first compressed pose of a letter.
  if (entering && Number.isFinite(entranceStart)) {
    const now = document.timeline.currentTime;
    const start = Math.min(now, Math.max(now - 8 * frame, entranceStart));
    for (const animation of pending.splice(0)) animation.startTime = start;
    return;
  }
  // The first paint of the filters can take several film frames. Let
  // the browser prepare the layers before synchronising the lettering,
  // pointer and walkers. Leave paused or cancelled animations alone.
  const group = pending.splice(0);
  await Promise.allSettled(group.map(animation => animation.ready));
  const start = document.timeline.currentTime;
  for (const animation of group) {
    if (animation.playState === 'running' && animation.startTime !== start) animation.startTime = start;
  }
}

addEventListener('load', async () => {
  await document.fonts.ready;
  requestAnimationFrame(() => {
    animate(true);
    reduced.addEventListener('change', () => animate());
  });
}, { once: true });
