const intro = document.querySelector('#intro');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

intro.addEventListener('error', () => { intro.hidden = true; });

function updateMotion() {
  intro.hidden = motion.matches;
  if (motion.matches) {
    intro.pause();
  } else {
    intro.play().catch(() => { intro.hidden = true; });
  }
}

motion.addEventListener('change', updateMotion);
updateMotion();
