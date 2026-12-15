// Narrows the use case cards as you type. Without this script the box stays hidden.
(() => {
  const box = document.querySelector('.product-search');
  if (!box) return;
  const cards = [...document.querySelectorAll('.use-case')];
  const none = document.querySelector('.no-results');
  const count = document.querySelector('.result-count');
  const original = count.textContent;
  box.hidden = false;
  box.addEventListener('input', () => {
    const term = box.value.trim().toLowerCase();
    let found = 0;
    for (const card of cards) {
      const match = `${card.textContent} ${card.dataset.sectors}`.toLowerCase().includes(term);
      card.hidden = !match;
      if (match) found += 1;
    }
    none.hidden = found > 0;
    count.textContent = term ? `${found} shown` : original;
  });
})();
