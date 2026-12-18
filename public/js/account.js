// Личный кабинет
const STATUS = { new: 'Новый', processing: 'В работе', shipped: 'Отправлен', done: 'Выполнен', cancelled: 'Отменён' };
const PAY = { pending: 'Ожидает оплаты', paid: 'Оплачен', failed: 'Ошибка оплаты', cod: 'При получении' };

userReady.then(user => {
  if (!user) { location.href = '/login?next=/account'; return; }
  $('#hello').textContent = `Здравствуйте, ${user.name}!`;
  const f = $('#profile-form');
  f.name.value = user.name;
  f.phone.value = user.phone || '';
  f.marketing.checked = !!user.marketing;
  $('#p-email').value = user.email;
  if (user.role === 'admin') {
    const link = document.createElement('a');
    link.className = 'btn btn--sea';
    link.href = '/admin';
    link.textContent = 'Админ-панель';
    $('[data-sec="logout"]').before(link);
  }
  loadOrders();
});

$$('[data-sec]').forEach(b => b.addEventListener('click', async () => {
  if (b.dataset.sec === 'logout') { await API.post('/api/auth/logout'); location.href = '/'; return; }
  $$('[data-sec]').forEach(x => x.classList.toggle('is-active', x === b));
  $$('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== b.dataset.sec; });
}));

$('#profile-form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  try { await API.put('/api/account', { name: f.name.value, phone: f.phone.value, marketing: f.marketing.checked }); toast('Профиль сохранён'); }
  catch (err) { toast(esc(err.message), 'err'); }
});

$('#delete-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!confirm('Удалить аккаунт без возможности восстановления?')) return;
  try { await API.del('/api/account', { password: e.target.password.value }); alert('Аккаунт удалён, согласие отозвано.'); location.href = '/'; }
  catch (err) { toast(esc(err.message), 'err'); }
});

async function loadOrders() {
  const list = await API.get('/api/account/orders');
  $('#orders').innerHTML = list.length ? `<div class="table-wrap"><table class="table">
    <thead><tr><th>№</th><th>Дата</th><th>Товары</th><th>Сумма</th><th>Статус</th><th>Оплата</th></tr></thead>
    <tbody>${list.map(o => `<tr>
      <td><a href="/order?id=${o.id}&token=${o.access_token}">${String(o.id).padStart(6, '0')}</a></td>
      <td>${formatDate(o.created_at)}</td>
      <td class="small">${o.items.map(i => `${esc(i.name)} × ${i.qty}`).join('<br>')}</td>
      <td><b>${formatPrice(o.total)}</b></td>
      <td><span class="status status--${o.status}">${STATUS[o.status]}</span></td>
      <td><span class="status status--${o.payment_status}">${PAY[o.payment_status]}</span></td>
    </tr>`).join('')}</tbody></table></div>` : '<p class="muted">Заказов пока нет. <a href="/catalog">Перейти в каталог</a></p>';
}
