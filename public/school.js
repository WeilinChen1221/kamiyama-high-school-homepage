const sign = document.querySelector('.festival-sign');
const swing = document.querySelector('.school-sign-video');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function stopSwing() {
  swing.hidden = true;
  swing.pause();
  swing.currentTime = 0;
}

sign.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  swing.play().catch(() => {});
});
swing.addEventListener('playing', () => {
  if (!swing.paused) swing.hidden = false;
});
sign.addEventListener('pointerleave', stopSwing);
sign.addEventListener('pointercancel', stopSwing);
reducedMotion.addEventListener('change', stopSwing);
window.addEventListener('pagehide', stopSwing);
