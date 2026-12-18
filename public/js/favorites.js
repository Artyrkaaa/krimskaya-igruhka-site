// Избранное: список сохранённых игрушек
async function render() {
  const box = $('#fav-root');
  const ids = Fav.ids();
  if (!ids.length) {
    box.innerHTML = `<div class="empty" style="grid-column:1/-1">${icon('heart')}<h2>В избранном пока пусто</h2><p class="muted">Нажмите на сердечко у товара, чтобы сохранить его здесь.</p><a class="btn" href="/catalog">Перейти в каталог</a></div>`;
    return;
  }
  const list = await API.get('/api/products/by-ids?ids=' + ids.join(','));
  const byId = new Map(list.map(p => [p.id, p]));
  box.innerHTML = ids.filter(id => byId.has(id)).map(id => productCard(byId.get(id))).join('');
  refreshUI();
}
document.addEventListener('store:change', e => { if (e.detail === 'krym_favorites') render(); });
render();
