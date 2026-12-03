const productButtons = [...document.querySelectorAll('[data-product]')];
const productPanels = [...document.querySelectorAll('[data-product-panel]')];
for (const button of productButtons) {
  button.addEventListener('click', () => {
    const product = button.dataset.product;
    productButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    productPanels.forEach(panel => { panel.hidden = panel.dataset.productPanel !== product; });
  });
}
const menu = document.querySelector('.mobile-menu');
if (menu) {
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { menu.open = false; }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      const summary = menu.querySelector('summary');
      if (summary) summary.focus();
    }
  });
  document.addEventListener('click', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
}

const roomPins = document.querySelectorAll('[data-room]');
for (const pin of roomPins) {
  const guide = document.getElementById(pin.getAttribute('aria-controls'));
  if (!guide) continue;
  pin.addEventListener('click', () => {
    guide.open = true;
    guide.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  guide.addEventListener('toggle', () => {
    pin.setAttribute('aria-expanded', String(guide.open));
  });
}
