// Главная страница
$$('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

(async () => {
  // Категории: ссылки и количество товаров
  const cats = await API.get('/api/categories').catch(() => []);
  const all = cats.flatMap(c => [c, ...c.children]);
  $$('.cat-tile[data-cat]').forEach(tile => {
    const c = all.find(x => x.slug === tile.dataset.cat);
    tile.href = `/catalog?category=${tile.dataset.cat}`;
    if (c) $('[data-count]', tile).textContent = `${c.count} товаров`;
  });

  // Подборки товаров
  const blocks = [['#new-products', 'new'], ['#popular-products', 'popular']];
  for (const [sel, sort] of blocks) {
    const box = $(sel);
    box.innerHTML = skeletons(4);
    API.get(`/api/products?sort=${sort}&limit=4`)
      .then(r => { box.innerHTML = r.items.map(productCard).join(''); refreshUI(); })
      .catch(() => { box.innerHTML = '<p class="muted">Не удалось загрузить товары</p>'; });
  }
})();

API.get('/api/reviews/latest').then(list => {
  if (!list.length) return;
  $('#reviews-block').hidden = false;
  $('#home-reviews').innerHTML = list.map(r => `<div class="home-review">
    ${stars(r.rating)}
    <p>${esc(r.text)}</p>
    <span class="small"><b>${esc(r.author_name)}</b> о товаре <a href="/product?id=${r.product_id}">${esc(r.product_name)}</a></span>
  </div>`).join('');
}).catch(() => {});
