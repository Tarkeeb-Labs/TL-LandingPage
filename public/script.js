// Vertical word slideshow. The words themselves are rendered by the server.
(() => {
  const INTERVAL_MS = 2000;
  const ITEM_HEIGHT = 140;

  const slideshow = document.querySelector('.slideshow');
  const button = document.querySelector('.slideshow-toggle');
  if (!slideshow || !button) return;

  const items = [...slideshow.querySelectorAll('.word-item')];
  const count = items.length;
  const offsets = [];
  let active = 0;
  let timer = null;

  function place(animate) {
    items.forEach((item, k) => {
      let d = (k - active + count) % count;
      if (d > count / 2) d -= count;
      // An item wrapping from one end to the other jumps instead of sliding across.
      item.style.transition = animate && Math.abs(d - offsets[k]) <= 1 ? '' : 'none';
      item.style.transform = `translateY(${d * ITEM_HEIGHT}px)`;
      item.style.opacity = d === 0 ? '1' : Math.abs(d) === 1 ? '0.18' : '0';
      item.querySelector('.word-language').style.opacity = d === 0 ? '1' : '0';
      offsets[k] = d;
    });
  }

  function setPlaying(playing) {
    clearInterval(timer);
    timer = playing
      ? setInterval(() => {
        active = (active + 1) % count;
        place(true);
      }, INTERVAL_MS)
      : null;
    button.textContent = playing ? 'Pause' : 'Play';
  }

  place(false);
  if (count < 2) return;
  button.hidden = false;
  button.addEventListener('click', () => setPlaying(timer === null));
  setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
})();
