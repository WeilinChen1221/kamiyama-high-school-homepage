// The recording stores independent brightness values but only one colour
// per four pixels. Average the diagonal and repeat it on a two-pixel grid.
// For the red log ink sample the left column to reproduce the right fringe.
function colourGrid(pixel, x, y, area) {
  const origin = `x="${x}" y="${y}"`;
  const side = 2 * pixel;
  return `
    <feFlood ${origin} width="${pixel}" height="${side}" flood-color="#800000" result="column"/>
    <feFlood ${origin} width="${side}" height="${pixel}" flood-color="#008000"/>
    <feBlend in2="column" mode="screen" ${origin} width="${side}" height="${side}"/>
    <feTile ${area} result="grid"/>
    <feDisplacementMap ${area} in="average" in2="grid" scale="${2.3 * pixel}"
      xChannelSelector="R" yChannelSelector="G" result="colour"/>`;
}

// Leave six pixels for the soft edges. Give the second sample its own
// space, but limit the expensive passes to the actual bounds of the ink.
function region(el, dx = 0) {
  const width = el.offsetWidth + Math.abs(dx) + 12;
  const height = el.offsetHeight + 12;
  return `x="${Math.min(dx, 0) - 6}" y="-6" width="${width}" height="${height}"`;
}

function colourFilter(id, { paper, red, frame }, pixel, x, y, cache) {
  const area = cache?.area ?? '';
  const bounds = cache?.bounds ?? frame ?? 'x="-2%" y="-6%" width="104%" height="112%"';
  // Work against the local paper tone, then remove it to preserve
  // the moving reflections behind the letters.
  const sample = (row, name) => `
    ${pixel ? colourGrid(pixel, x, row, area) : `
    <feConvolveMatrix order="3" edgeMode="duplicate"
      kernelMatrix="1 2 1  2 4 2  1 2 1" result="colour"/>`}
    <feBlend ${area} in="flat" in2="colour" mode="luminosity"/>
    <feComposite ${area} in2="outside" operator="arithmetic" k2="1" k3="-1" result="${name}"/>`;
  return `<filter id="${id}" ${bounds} color-interpolation-filters="sRGB">
    <feFlood ${area} flood-color="${paper}" result="paper"/>
    <feComposite ${area} in2="SourceGraphic" operator="out" result="outside"/>
    <feComposite ${area} in="SourceGraphic" in2="paper" operator="over" result="flat"/>
    ${pixel ? `
    <feOffset ${area} in="flat" dx="${red ? 0 : -pixel}" dy="${-pixel}"/>
    <feComposite ${area} in2="flat" operator="arithmetic" k2="${red ? .6 : .5}" k3="${red ? .4 : .5}" result="average"/>` : ''}
    ${sample(y, 'even')}
    ${cache ? `
    ${sample(cache.row, 'odd')}
    <feOffset ${cache.extent} dx="${cache.dx}" in="odd" result="next"/>
    <feMerge ${cache.extent}><feMergeNode in="even"/><feMergeNode in="next"/></feMerge>` : ''}
  </filter>`;
}

// Keep both row alignments in one painted layer. A change of scroll
// parity only needs an integer offset on the outer layer. Using a filter
// here keeps the source text and its selection at the same coordinates.
function makeWindow(holder, filters) {
  const step = 2 * Math.ceil((holder.offsetWidth + 14) / 2);
  const dx = holder.closest('.scrolls') ? -step : step;
  const bounds = region(holder, dx);
  const pick = [0, 1].map(index => {
    const id = 'shift-' + filters.size;
    const svg = `<filter id="${id}" filterUnits="userSpaceOnUse" ${bounds} color-interpolation-filters="sRGB">
      <feOffset dx="${-dx * index}"/>
    </filter>`;
    filters.set(id, { id, svg });
    return `url(#${id})`;
  });
  return { dx, pick };
}

export function registerColour(layers) {
  // The displacement map needs a filter surface in device pixels. The
  // other engines sample before applying the outer page transform.
  if (!blink) return;
  const normal = matchMedia('(forced-colors: none)');
  const page = document.querySelector('.screen');
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  page.querySelector('svg').prepend(defs);
  const parts = layers.flatMap(([selector, paper, options]) =>
    Array.from(page.querySelectorAll(selector), el => ({ el, paper, ...options })));

  const windows = new Map();
  let previous, tiled, phase, settled, settling;
  const row = () => tiled ? Math.round(scrollY * devicePixelRatio) % 2 : 0;
  function paint(index, moving = false) {
    if (index !== phase) {
      for (const [holder, { pick }] of windows) holder.style.filter = pick[index];
      phase = index;
    }
    if (!moving) settled = index;
    for (const { el, filter, turn } of parts) {
      if (moving && !turn) continue;
      el.style.setProperty('--chroma', filter?.[index] ?? '');
      if (turn) el.style.setProperty('--turn-chroma', turn[index] ?? '');
    }
  }
  function fit() {
    const width = Math.round(root.clientWidth * devicePixelRatio);
    // A fractional grid would drift by a whole column across the sheet.
    // On enlarged screens use the same spread without a fixed phase.
    const active = root.hasAttribute('data-detail') && normal.matches && width >= rasterWidth;
    tiled = active && width === rasterWidth;
    const key = [active, width, devicePixelRatio, root.clientHeight].join();
    if (key === previous) return;
    cancelAnimationFrame(settling);
    previous = key;
    for (const holder of windows.keys()) holder.style.removeProperty('filter');
    windows.clear();
    phase = undefined;
    const paired = festival && !showing && tiled && devicePixelRatio === 1;
    root.toggleAttribute('data-chroma', active);
    root.toggleAttribute('data-paired', paired);
    if (!active) {
      paint(-1);
      defs.replaceChildren();
      return;
    }
    const bounds = page.getBoundingClientRect();
    const pixel = page.offsetWidth / (bounds.width * devicePixelRatio);
    const align = n => 2 * pixel * Math.round(n / (2 * pixel)) - n;
    const filters = new Map();
    function sample(part, x, y, cache) {
      const dx = tiled ? align(x) : 0;
      const dy = tiled ? align(y) : 0;
      const key = [part.paper, dx.toFixed(5), dy.toFixed(5), part.red, part.frame, cache?.bounds].join();
      if (!filters.has(key)) {
        const id = 'chroma-' + filters.size;
        filters.set(key, { id, svg: colourFilter(id, part, tiled ? pixel : 0, dx, dy, cache) });
      }
      return 'url(#' + filters.get(key).id + ')';
    }
    const pair = (part, x, y) => tiled
      ? [sample(part, x, y), sample(part, x, y - pixel)]
      : [sample(part, x, y)];
    for (const part of parts) {
      // Blink rounds the layout offsets before zoom, preserving CSS
      // translations. A folding button gets its own rounded surface.
      const { el, red } = part;
      let x = bounds.left * devicePixelRatio * pixel;
      let y = (bounds.top + scrollY) * devicePixelRatio * pixel;
      for (let node = el; tiled && node && node !== page; node = node.offsetParent) {
        const [tx, ty] = getComputedStyle(node).translate.split(' ').map(parseFloat);
        x += (node.offsetLeft || 0) + (tx || 0);
        y += (node.offsetTop || 0) + (ty || 0);
      }
      const holder = paired && el.closest('.ink-window');
      if (holder) {
        if (!windows.has(holder)) windows.set(holder, makeWindow(holder, filters));
        const { dx } = windows.get(holder);
        const extent = region(el, dx);
        const ink = sample(part, x, y, {
          dx, extent, area: region(el), row: align(y - pixel),
          bounds: 'filterUnits="userSpaceOnUse" ' + extent,
        });
        part.filter = [ink, ink];
      } else {
        part.filter = red && !tiled ? [] : pair(part, x, y);
      }
      if (el.matches('.festival-nav button')) {
        const rect = el.getBoundingClientRect();
        part.turn = pair(part, Math.round(rect.x * devicePixelRatio) * pixel,
          Math.round((rect.y + scrollY) * devicePixelRatio) * pixel);
      }
    }
    defs.innerHTML = Array.from(filters.values(), item => item.svg).join('');
    paint(row());
  }
  fit();
  normal.addEventListener('change', fit);
  detail.addEventListener('change', fit);
  window.addEventListener('resize', fit);
  // Switch the still lettering and the seven small cards on each row
  // change. Postpone the much larger animated header until the gesture
  // ends, including short pauses, to keep the walkers in step.
  let lastMove, still;
  function settle(now) {
    if (++still < 5 || now - lastMove < 500) {
      settling = requestAnimationFrame(settle);
      return;
    }
    paint(row());
  }
  document.addEventListener('scroll', () => {
    if (!tiled) return;
    cancelAnimationFrame(settling);
    const index = row();
    if (index !== phase) paint(index, true);
    if (settled === index) return;
    lastMove = performance.now();
    still = 0;
    settling = requestAnimationFrame(settle);
  }, { passive: true });
}
