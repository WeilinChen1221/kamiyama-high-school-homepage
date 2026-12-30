// Both shots frame the same page at different magnifications. Size the
// document and its scroll range together, including at fractional zoom.
const root = document.documentElement;
const rasterWidth = 1920;
const festival = root.dataset.page === 'festival';
const query = new URLSearchParams(location.search);
const showing = festival && query.get('episode') === '15';
const closeup = showing && query.get('view') === 'closeup';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (showing) root.dataset.episode = '15';
if (closeup) root.dataset.view = 'closeup';
if (festival && !showing && !reduced.matches) root.dataset.enter = '';

// The small convolution kernels cover a few screen pixels. They also
// work on 2× tablets near the source resolution. WebKit filters the
// unscaled text first, so it needs the scalable blur there instead.
const desktopInk = '(min-width: 1100px) and (max-resolution: 1.5dppx)';
const tabletInk = '(900px <= width <= 1000px) and (resolution: 2dppx)';
const webkit = CSS.supports('font: -apple-system-body');
const blink = !webkit && !CSS.supports('-moz-appearance: none');
const detail = matchMedia(webkit ? desktopInk : desktopInk + ', ' + tabletInk);
function fitInk() {
  const pixels = root.clientWidth * devicePixelRatio;
  // Blink applies the convolution at the final display resolution.
  // Above 4/3 scale a fixed kernel leaves the strokes too sharp.
  root.toggleAttribute('data-detail', detail.matches && (!blink || pixels <= rasterWidth * 4 / 3));
  // The 160px school name no longer snaps to the text grid when an
  // em exceeds 256 physical pixels. Release its horizontal correction.
  if (!festival && blink) root.toggleAttribute('data-large-type', pixels * 160 > rasterWidth * 256);
}
detail.addEventListener('change', fitInk);

// Blink snaps the scroll origin again on fractional-density displays.
// WebKit and Gecko position the paper relative to the CSS scroll origin.
// Retain the unrounded remainder for resizing in all three engines.
let offsetX = 0, offsetY = 0;
function panScreen(x, y) {
  const left = Math.round(x), top = Math.round(y);
  if (showing) {
    const snap = n => Math.round(n * devicePixelRatio) / devicePixelRatio;
    const origin = blink ? snap : n => n;
    offsetX = left - x;
    offsetY = top - y;
    // The wide shot lands on a physical row. The enlarged insert can
    // start between two pixels on either axis. The grille stays fixed.
    if (closeup) root.style.setProperty('--paper-x', origin(left) - x + 'px');
    root.style.setProperty('--paper-y', origin(top) - (closeup ? y : snap(y)) + 'px');
  }
  window.scrollTo(left, top);
}

// Keep the point on the original page across a continuous window drag.
// Reusing the browser's rounded offset for each step accumulates drift,
// especially when the insert is panned several thousand pixels across.
const anchor = {};
let viewWidth, viewHeight, viewDensity;
function rememberPan(scale) {
  // Panning along one axis preserves the other axis's fractional position.
  if (anchor.left !== scrollX) anchor.x = (scrollX - offsetX) / scale;
  if (anchor.top !== scrollY) anchor.y = (scrollY - offsetY) / scale;
  anchor.left = scrollX;
  anchor.top = scrollY;
}

function fitScreen() {
  const available = root.clientWidth;
  const height = root.clientHeight;
  const previous = Number(root.style.getPropertyValue('--zoom'));
  const lens = closeup ? 5.123 : showing ? 1.0708 : 1;
  const desktop = available / rasterWidth * lens;
  // Use the side margins for content on a phone. Ease them back in at
  // tablet sizes so switching across a breakpoint never shrinks the menu.
  const compact = !closeup ? Math.min(1, Math.max(0, (900 - available) / 300)) : 0;
  const sheet = desktop + (available / 1594 - desktop) * compact;
  if (!festival) root.style.setProperty('--opening-scale', sheet);
  const zoom = festival ? sheet : desktop;
  if (!zoom || (previous === zoom && viewHeight === height && viewDensity === devicePixelRatio)) return;
  if (previous && (!webkit || anchor.top === undefined)) rememberPan(previous);
  viewWidth = available;
  viewHeight = height;
  viewDensity = devicePixelRatio;
  fitInk();
  root.style.setProperty('--view-height', height + 'px');
  if (closeup) root.style.setProperty('--view-width', available + 'px');
  root.style.setProperty('--zoom', zoom);
  if (previous) {
    panScreen(anchor.x * zoom, anchor.y * zoom);
    anchor.left = window.scrollX;
    anchor.top = window.scrollY;
  }
}

fitScreen();
window.addEventListener('resize', fitScreen);
// WebKit can shorten the scroll range before it resolves the new
// viewport units. Remember the last position while the old size holds.
if (webkit) window.addEventListener('scroll', () => {
  if (viewWidth === innerWidth && viewHeight === innerHeight) {
    rememberPan(Number(root.style.getPropertyValue('--zoom')));
  }
}, { passive: true });

// A CSS cursor is size-limited by browsers at the magnification of the
// close-up. Paint it below the screen grille, anchored to the real pointer.
// Leave the system cursor alone on touch devices and in high contrast.
const pointer = document.createElement('div');
pointer.id = 'screen-pointer';
pointer.setAttribute('aria-hidden', 'true');
pointer.innerHTML = `<span></span>
  <svg width="0" height="0" style="position:absolute" xmlns="http://www.w3.org/2000/svg">
    <filter id="pointer-lens" x="-12%" y="-10%" width="124%" height="120%" color-interpolation-filters="sRGB">
      <feConvolveMatrix order="3" edgeMode="none" kernelMatrix="2 3 2  4 6 4  2 3 2"/>
    </filter>
    <filter id="wide-pointer-lens" x="-12%" y="-10%" width="124%" height="120%" color-interpolation-filters="sRGB">
      <feConvolveMatrix order="3" edgeMode="none" kernelMatrix="1 4 1  4 29 4  1 4 1"/>
    </filter>
  </svg>`;
let entranceStart, entranceRing;
const cursorKey = 'kanya:entrance-pointer';
// Read the departure time before laying out the first lights. Only use
// the stored state once, on a same-site visit from the wooden sign.
if (root.hasAttribute('data-enter') && document.referrer === location.origin + '/school.html') {
  try {
    const value = sessionStorage.getItem(cursorKey);
    sessionStorage.removeItem(cursorKey);
    if (value) {
      const { translate, arrival } = JSON.parse(value);
      if (translate) {
        pointer.style.translate = translate;
        root.setAttribute('data-pointing', '');
      }
      entranceStart = arrival - performance.timeOrigin;
    }
  } catch {
    // Storage can be disabled. The first real mouse movement takes over.
  }
}
document.addEventListener('DOMContentLoaded', () => {
  document.body.append(pointer);
  if (Number.isFinite(entranceStart)) {
    entranceRing = spin(19, 17);
    entranceRing.startTime = entranceStart;
  }
});

// The eight squares reverse direction just before the festival appears.
// The new document picks up the same rotation after the screen clears.
function spin(first, length) {
  const poses = Array.from({ length: length + 1 }, (_, i) => {
    const t = first + i;
    // The eleven poses start at index 2. Frames 14 and 15 share a
    // pose, then the tiles unwind past the starting point.
    const sweep = t < 15 ? t : 29 - t;
    const phase = (2 + sweep + 11) % 11;
    const clearing = t >= 4 && t < 19;
    const tone = clearing ? '#blank' : t < 4 ? '#board' : '';
    // The inner faces keep folding as the outer ring reverses. Their
    // highlights have a single 36-frame sequence across the two pages.
    const cell = Math.min(35, t);
    return {
      '--phase': phase * 10 + '%',
      '--glint': `${cell % 9 * 12.5}% ${Math.floor(cell / 9) * 100 / 3}%`,
      '--reflection': clearing ? '#57a4ca' : t < 4 ? '#9cddec' : '#bce5ee',
      '--ring': clearing ? '.77' : '1',
      '--shift': clearing ? '-1px 1px' : t < 4 ? '-.5px -.25px' : '-.45px .3px',
      '--waiting': '1',
      '--waiting-arrow': `url("/assets/wait-arrow.svg${tone}")`,
      easing: 'step-end',
    };
  });
  return pointer.animate(poses, {
    id: 'busy', duration: length * 1001 / 24,
  });
}

function hidePointer() {
  root.removeAttribute('data-pointing');
}
function point(event) {
  if (event.pointerType !== 'mouse' || !pointer.isConnected) return hidePointer();
  root.toggleAttribute('data-pointing', true);
  pointer.style.translate = event.clientX + 'px ' + event.clientY + 'px';
}
window.addEventListener('pointermove', point, { passive: true });
window.addEventListener('pointerdown', point, { passive: true });
root.addEventListener('pointerleave', hidePointer);
window.addEventListener('blur', hidePointer);
window.addEventListener('keydown', hidePointer);
