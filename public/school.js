import { placeLights } from './lights.js';
import { registerColour } from './chroma.js';

registerColour([
  ['.pin', '#8f916c'],
  ['.school-content, header p, header nav', '#a29886'],
  // Sample after rotation. The cord and both lower corners extend
  // beyond the fixed link while the board swings around the tack.
  ['.festival-sign', '#a29886', { frame: 'x="-10%" y="-55%" width="120%" height="178%"' }],
]);

const sign = document.querySelector('.festival-sign');

sign.addEventListener('click', event => {
  if (reduced.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (document.body.classList.contains('loading')) return;
  document.body.classList.add('loading');
  const frame = 1001 / 24;
  const click = document.timeline.currentTime;
  const start = performance.now() + 19 * frame;
  const ring = spin(0, 36);
  ring.startTime = click;
  for (const animation of document.getAnimations()) {
    if (['fade', 'clear-screen'].includes(animation.animationName)) animation.startTime = click;
  }

  // Load the paper while the board holds for four frames and the blank
  // screen lasts another fifteen. Paint the real sky before navigation.
  const sky = document.createElement('div');
  sky.className = 'screen opening-sky';
  sky.setAttribute('aria-hidden', 'true');
  sky.innerHTML = `
    <div class="arc-window"><div class="lower-arc"></div></div>
    <div class="lights"></div>
  `;
  const discs = placeLights(sky.querySelector('.lights'), 12);
  document.querySelector('.viewport').append(sky);
  const reveal = setTimeout(() => {
    if (scrollY) sky.style.top = scrollY + 'px';
    document.body.classList.add('opening');
    const skyTime = document.timeline.currentTime;
    for (const [el, poses, duration, options] of discs) {
      el.animate(poses, { ...options, duration: frame * duration }).startTime = skyTime;
    }
  }, start - performance.now());

  // Allow two film frames to present the sky. The next document picks
  // up the same clock, including time spent loading fonts and filters.
  const navigate = setTimeout(() => {
    try {
      const translate = root.hasAttribute('data-pointing') ? pointer.style.translate : '';
      sessionStorage.setItem(cursorKey, JSON.stringify({ translate, arrival: performance.timeOrigin + start }));
    } catch {
      // Storage can be disabled. The festival can still start on its own.
    }
    location.assign(sign.href);
  }, start + 2 * frame - performance.now());

  // Returning through browser history must not resume a pending navigation.
  window.addEventListener('pagehide', () => {
    clearTimeout(reveal);
    clearTimeout(navigate);
    ring.cancel();
  }, { once: true });
});

window.addEventListener('pageshow', () => {
  document.body.classList.remove('loading', 'opening');
  document.querySelector('.opening-sky')?.remove();
});
