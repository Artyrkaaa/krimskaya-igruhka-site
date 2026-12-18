// Корзина: добавление/удаление, изменение количества, итоговая сумма
const root = $('#cart-root');
let products = new Map(); // актуальные цены и остатки с сервера

async function syncProducts() {
  const ids = Cart.items().map(i => i.id);
  if (!ids.length) { products = new Map(); return; }
  const list = await API.get('/api/products/by-ids?ids=' + ids.join(','));
  products = new Map(list.map(p => [p.id, p]));
  // убираем товары, снятые с продажи, и ограничиваем количество остатком
  for (const it of Cart.items()) {
    const p = products.get(it.id);
    if (!p) Cart.remove(it.id);
    else if (p.stock > 0 && it.qty > p.stock) Cart.setQty(it.id, p.stock);
  }
}

function render() {
  const items = Cart.items().filter(i => products.has(i.id));
  if (!items.length) {
    root.innerHTML = `<div class="empty">${icon('cart')}<h2>Корзина пуста</h2><p class="muted">Загляните в каталог — там много мягких друзей.</p><a class="btn" href="/catalog">Перейти в каталог</a></div>`;
    return;
  }
  let count = 0, sum = 0, unavailable = false;
  const rows = items.map(it => {
    const p = products.get(it.id);
    const out = p.stock === 0;
    if (out) unavailable = true;
    else { count += it.qty; sum += p.price * it.qty; }
    return `<div class="cart-item" data-id="${p.id}">
      <a class="cart-item__img" href="/product?id=${p.id}"><img src="${esc(p.image || '/img/no-photo.svg')}" alt=""></a>
      <div class="cart-item__info">
        <a href="/product?id=${p.id}">${esc(p.name)}</a>
        <div class="muted small">${formatPrice(p.price)} / шт.${p.size_cm ? ' · ' + p.size_cm + ' см' : ''}</div>
        ${out ? '<div class="field__error">Нет в наличии — удалите товар из корзины</div>' : ''}
      </div>
      <div class="cart-item__qty">
        <div class="qty">
          <button type="button" data-act="minus" aria-label="Уменьшить количество" ${it.qty <= 1 || out ? 'disabled' : ''}>−</button>
          <input type="number" min="1" max="${p.stock}" value="${it.qty}" data-act="input" aria-label="Количество" ${out ? 'disabled' : ''}>
          <button type="button" data-act="plus" aria-label="Увеличить количество" ${it.qty >= p.stock ? 'disabled' : ''}>+</button>
        </div>
      </div>
      <div class="cart-item__sum">${out ? '—' : formatPrice(p.price * it.qty)}</div>
      <button class="icon-btn cart-item__del" data-act="remove" aria-label="Удалить ${esc(p.name)} из корзины">${icon('trash')}</button>
    </div>`;
  }).join('');
  root.innerHTML = `<div class="cart">
    <div>
      <div class="cart-list">${rows}</div>
      <button class="btn btn--ghost btn--sm" id="clear" style="margin-top:12px">Очистить корзину</button>
    </div>
    <aside class="summary">
      <h2 style="font-size:20px">Ваш заказ</h2>
      <div class="summary__row"><span>Товары (${count} шт.)</span><span>${formatPrice(sum)}</span></div>
      <div class="summary__row muted small"><span>Доставка</span><span>рассчитывается при оформлении</span></div>
      <div class="summary__row summary__total"><span>Итого</span><span>${formatPrice(sum)}</span></div>
      ${count >= 10 ? '<div class="notice notice--ok">От 10 шт. — оптовые условия: менеджер свяжется с вами и предложит скидку.</div>' : ''}
      <a class="btn btn--block ${unavailable ? 'is-disabled' : ''}" href="${unavailable ? '#' : '/checkout'}" id="to-checkout" style="margin-top:8px">Оформить заказ</a>
    </aside>
  </div>`;
}

root.addEventListener('click', e => {
  const btn = e.target.closest('[data-act]');
  const row = e.target.closest('.cart-item');
  if (e.target.id === 'clear') { if (confirm('Удалить все товары из корзины?')) Cart.clear(); return; }
  if (e.target.id === 'to-checkout' && e.target.classList.contains('is-disabled')) { e.preventDefault(); toast('Удалите товары, которых нет в наличии', 'err'); return; }
  if (!btn || !row || btn.dataset.act === 'input') return;
  const id = +row.dataset.id, p = products.get(id), qty = Cart.qty(id);
  if (btn.dataset.act === 'minus') Cart.setQty(id, qty - 1);
  if (btn.dataset.act === 'plus') { if (qty < p.stock) Cart.setQty(id, qty + 1); }
  if (btn.dataset.act === 'remove') { Cart.remove(id); toast(`«${esc(p.name)}» удалён из корзины`); }
});
root.addEventListener('change', e => {
  if (e.target.dataset.act !== 'input') return;
  const id = +e.target.closest('.cart-item').dataset.id, p = products.get(id);
  Cart.setQty(id, Math.max(1, Math.min(p.stock, parseInt(e.target.value) || 1)));
});
document.addEventListener('store:change', e => { if (e.detail === 'krym_cart') render(); });

syncProducts().then(render).catch(err => { root.innerHTML = `<div class="notice notice--err">${esc(err.message)}</div>`; });
