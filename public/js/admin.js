// Админ-панель
const root = $('#admin-root');
const STATUS = { new: 'Новый', processing: 'В работе', shipped: 'Отправлен', done: 'Выполнен', cancelled: 'Отменён' };
const PAY = { pending: 'Ожидает оплаты', paid: 'Оплачен', failed: 'Ошибка', cod: 'При получении' };
let tab = $('#admin-tabs .is-active').dataset.tab;

userReady.then(user => {
  if (!user) return (location.href = '/login?next=/admin');
  if (user.role !== 'admin') { root.innerHTML = '<div class="notice notice--err">Доступ только для администратора.</div>'; return; }
  $('#admin-user').textContent = user.email;
  loadStats();
  open(tab);
});

$$('#admin-tabs [data-tab]').forEach(b => b.addEventListener('click', () => open(b.dataset.tab)));
function open(name) {
  tab = name;
  $$('#admin-tabs [data-tab]').forEach(b => b.classList.toggle('is-active', b.dataset.tab === name));
  ({
    reviews: renderReviews,
    products: renderProducts,
    orders: renderOrders,
    feedback: renderFeedback,
  })[name]();
}

async function loadStats() {
  const s = await API.get('/api/admin/stats');
  const cards = [
    [s.products, 'товаров на сайте'],
    [s.outOfStock, 'нет в наличии'],
    [s.newOrders, 'новых заказов'],
    [formatPrice(s.revenue), 'выручка'],
    [s.pendingReviews, 'отзывов на модерации'],
    [s.unreadFeedback, 'новых обращений'],
  ];
  $('#stats').innerHTML = cards.map(([v, t]) => `<div class="stat"><b>${v}</b><span>${t}</span></div>`).join('');
}

// ---------- Модерация отзывов ----------
let reviewStatus = 'pending';
async function renderReviews() {
  const list = await API.get('/api/admin/reviews?status=' + reviewStatus);
  root.onchange = null;
  root.innerHTML = `<div class="admin-bar">
      <select class="select" id="rv-status">
        <option value="pending">На модерации</option><option value="approved">Опубликованные</option><option value="rejected">Отклонённые</option>
      </select>
      <span class="muted small">Автофильтр отклоняет мат и помечает ссылки, телефоны, рекламу, КАПС.</span>
    </div>
    ${list.length ? list.map(r => `<div class="review-card" data-id="${r.id}">
      <div class="review-card__head">
        <b>${esc(r.author_name)}</b>${r.user_email ? `<span class="muted">${esc(r.user_email)}</span>` : ''}
        ${stars(r.rating)}
        <a href="/product?id=${r.product_id}" target="_blank">${esc(r.product_name)}</a>
        <span class="muted">${formatDate(r.created_at)}</span>
        ${(r.flags || '').split('; ').filter(Boolean).map(f => `<span class="flag">⚠ ${esc(f)}</span>`).join('')}
      </div>
      <p>${esc(r.text)}</p>
      <div class="actions">
        ${r.status !== 'approved' ? '<button class="btn btn--sm" data-act="approved">Опубликовать</button>' : ''}
        ${r.status !== 'rejected' ? '<button class="btn btn--sm btn--outline" data-act="rejected">Отклонить</button>' : ''}
        <button class="btn btn--sm btn--ghost" data-act="delete">Удалить</button>
      </div></div>`).join('') : '<div class="empty">Отзывов нет</div>'}`;
  $('#rv-status').value = reviewStatus;
  $('#rv-status').onchange = e => { reviewStatus = e.target.value; renderReviews(); };
  root.onclick = async e => {
    const b = e.target.closest('[data-act]'), card = e.target.closest('.review-card');
    if (!b || !card) return;
    if (b.dataset.act === 'delete') { if (!confirm('Удалить отзыв?')) return; await API.del('/api/admin/reviews/' + card.dataset.id); }
    else await API.patch('/api/admin/reviews/' + card.dataset.id, { status: b.dataset.act });
    toast(b.dataset.act === 'approved' ? 'Отзыв опубликован' : b.dataset.act === 'rejected' ? 'Отзыв отклонён' : 'Отзыв удалён');
    renderReviews(); loadStats();
  };
}

// ---------- Товары ----------
let productQuery = '';
async function renderProducts() {
  const list = await API.get('/api/admin/products?q=' + encodeURIComponent(productQuery));
  root.onchange = null;
  root.innerHTML = `<div class="admin-bar">
      <input class="input" id="pq" type="search" placeholder="Поиск по названию или артикулу" value="${esc(productQuery)}">
      <button class="btn" id="add-product">+ Добавить товар</button>
      <span class="muted small">Всего: ${list.length}</span>
    </div>
    <div class="table-wrap"><table class="admin-table"><thead><tr><th>Фото</th><th>Название</th><th>Категория</th><th>Цена</th><th>Остаток</th><th>Действия</th></tr></thead>
    <tbody>${list.map(p => `<tr data-id="${p.id}" class="${p.is_active ? '' : 'is-off'}">
      <td><img src="${esc(p.image || '/img/no-photo.svg')}" alt=""></td>
      <td><b>${esc(p.name)}</b><div class="muted small">арт. ${esc(p.sku || '—')} · id ${p.id}${p.is_active ? '' : ' · скрыт'}</div></td>
      <td data-label="Категория">${esc(p.category_name || '—')}</td>
      <td data-label="Цена">${formatPrice(p.price)}</td>
      <td data-label="Остаток">${p.stock === 0 ? '<span class="status status--cancelled">0</span>' : p.stock}</td>
      <td><div class="actions"><button class="btn btn--sm btn--outline" data-act="edit">Изменить</button><button class="btn btn--sm btn--ghost" data-act="delete">Удалить</button></div></td>
    </tr>`).join('')}</tbody></table></div>`;
  let t;
  $('#pq').oninput = e => { clearTimeout(t); t = setTimeout(() => { productQuery = e.target.value; renderProducts().then(() => { $('#pq').focus(); $('#pq').setSelectionRange(99, 99); }); }, 350); };
  $('#add-product').onclick = () => editProduct(null);
  root.onclick = async e => {
    const b = e.target.closest('[data-act]'), row = e.target.closest('tr[data-id]');
    if (!b || !row) return;
    if (b.dataset.act === 'edit') editProduct(+row.dataset.id);
    if (b.dataset.act === 'delete') {
      if (!confirm('Удалить товар безвозвратно? В старых заказах сохранятся название и цена.')) return;
      await API.del('/api/admin/products/' + row.dataset.id);
      toast('Товар удалён'); renderProducts(); loadStats();
    }
  };
}

const modal = $('#product-modal'), pform = $('#product-form');
let editingId = null;
$('#pf-close').innerHTML = icon('close');
$('#pf-close').onclick = $('#pf-cancel').onclick = () => modal.close();

async function editProduct(id) {
  editingId = id;
  pform.reset();
  const cats = await API.get('/api/admin/categories');
  $('#pf-cat').innerHTML = '<option value="">— без категории —</option>' + cats.map(c => `<option value="${c.id}">${c.parent_name ? esc(c.parent_name) + ' → ' : ''}${esc(c.name)}</option>`).join('');
  $('#pf-title').textContent = id ? 'Редактирование товара' : 'Новый товар';
  $('#pf-images').innerHTML = '';
  pform.age_min.value = '3';
  if (id) {
    const p = await API.get('/api/admin/products/' + id);
    for (const k of ['name', 'sku', 'price', 'old_price', 'stock', 'size_cm', 'material', 'filler', 'brand', 'description']) pform[k].value = p[k] ?? '';
    pform.category_id.value = p.category_id ?? '';
    pform.age_min.value = String(p.age_min);
    pform.is_active.checked = !!p.is_active;
    pform.is_new.checked = !!p.is_new;
    renderImages(p.images);
  }
  modal.showModal();
}
function renderImages(images) {
  $('#pf-images').innerHTML = images.map(im => `<figure data-img="${im.id}"><img src="${esc(im.path)}" alt=""><button type="button" aria-label="Удалить фото">✕</button></figure>`).join('');
}
$('#pf-images').onclick = async e => {
  const fig = e.target.closest('figure[data-img]');
  if (!fig || e.target.tagName !== 'BUTTON' || !confirm('Удалить фото?')) return;
  await API.del('/api/admin/images/' + fig.dataset.img);
  fig.remove();
};
pform.addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(pform);
  fd.set('is_active', pform.is_active.checked ? '1' : '0');
  fd.set('is_new', pform.is_new.checked ? '1' : '0');
  if (!pform.images.files.length) fd.delete('images');
  try {
    if (editingId) await API.request('PUT', '/api/admin/products/' + editingId, fd);
    else await API.request('POST', '/api/admin/products', fd);
    modal.close();
    toast(editingId ? 'Товар сохранён' : 'Товар добавлен');
    renderProducts(); loadStats();
  } catch (err) { toast(esc(err.message), 'err'); }
});

// ---------- Заказы ----------
let orderStatus = '';
async function renderOrders() {
  const list = await API.get('/api/admin/orders' + (orderStatus ? '?status=' + orderStatus : ''));
  root.innerHTML = `<div class="admin-bar"><select class="select" id="os">
      <option value="">Все заказы</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
    </select><span class="muted small">Найдено: ${list.length}</span></div>
    ${list.length ? `<div class="table-wrap"><table class="admin-table"><thead><tr><th>№ / дата</th><th>Покупатель</th><th>Товары</th><th>Доставка</th><th>Сумма / оплата</th><th>Статус</th></tr></thead>
    <tbody>${list.map(o => `<tr data-id="${o.id}">
      <td><b>${String(o.id).padStart(6, '0')}</b><div class="muted small">${formatDate(o.created_at)}</div></td>
      <td data-label="Покупатель">${esc(o.customer_name)}<div class="small"><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a><br>${esc(o.email)}</div></td>
      <td data-label="Товары"><ul class="order-items small">${o.items.map(i => `<li>${esc(i.name)} × ${i.qty}</li>`).join('')}</ul>${o.comment ? `<div class="muted small">«${esc(o.comment)}»</div>` : ''}</td>
      <td data-label="Доставка" class="small">${esc(o.delivery_name)}<br>${esc([o.city, o.address].filter(Boolean).join(', '))}</td>
      <td data-label="Сумма"><b>${formatPrice(o.total)}</b><br><span class="status status--${o.payment_status}">${PAY[o.payment_status]}</span></td>
      <td><select class="select" data-status style="min-width:140px">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
    </tr>`).join('')}</tbody></table></div>` : '<div class="empty">Заказов пока нет</div>'}`;
  $('#os').value = orderStatus;
  $('#os').onchange = e => { orderStatus = e.target.value; renderOrders(); };
  root.onclick = null;
  root.onchange = async e => {
    if (!e.target.matches('[data-status]')) return;
    const id = e.target.closest('tr').dataset.id;
    if (e.target.value === 'cancelled' && !confirm('Отменить заказ? Товары вернутся на склад.')) { renderOrders(); return; }
    await API.patch('/api/admin/orders/' + id, { status: e.target.value });
    toast('Статус заказа обновлён'); loadStats();
  };
}

// ---------- Обращения ----------
async function renderFeedback() {
  const list = await API.get('/api/admin/feedback');
  root.onchange = null;
  root.innerHTML = list.length ? list.map(f => `<div class="review-card" data-id="${f.id}" style="${f.is_read ? 'opacity:.7' : ''}">
    <div class="review-card__head"><b>${esc(f.name)}</b><a href="mailto:${esc(f.email)}">${esc(f.email)}</a>${f.phone ? `<span>${esc(f.phone)}</span>` : ''}
      ${f.topic ? `<span class="flag">${esc(f.topic)}</span>` : ''}<span class="muted">${formatDate(f.created_at)}</span></div>
    <p>${esc(f.message)}</p>
    ${f.is_read ? '<span class="muted small">Прочитано</span>' : '<button class="btn btn--sm btn--outline" data-act="read">Отметить прочитанным</button>'}
  </div>`).join('') : '<div class="empty">Обращений пока нет</div>';
  root.onclick = async e => {
    const b = e.target.closest('[data-act="read"]');
    if (!b) return;
    await API.patch('/api/admin/feedback/' + b.closest('[data-id]').dataset.id);
    renderFeedback(); loadStats();
  };
}
