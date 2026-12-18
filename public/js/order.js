// Страница заказа: подтверждение и статус
const STATUS = { new: 'Новый', processing: 'В работе', shipped: 'Отправлен', done: 'Выполнен', cancelled: 'Отменён' };
const PAY = { pending: 'Ожидает оплаты', paid: 'Оплачен картой', failed: 'Ошибка оплаты', cod: 'Оплата при получении' };
const p = qs();
const root = $('#order-root');

API.get(`/api/orders/${p.get('id')}?token=${p.get('token') || ''}`).then(o => {
  const no = String(o.id).padStart(6, '0');
  const fresh = p.get('new');
  document.title = `Заказ № ${no} — Крымская игрушка`;
  root.innerHTML = `
    ${fresh ? `<div class="order-done__icon">${icon('check')}</div><h1>Спасибо! Заказ № ${no} оформлен</h1>
      <p class="muted">Мы отправили подтверждение на ${esc(o.email)}. Менеджер свяжется с вами в рабочее время (${SITE.schedule}).</p>` : `<h1>Заказ № ${no}</h1>`}
    <div class="panel">
      <p><span class="status status--${o.status}">${STATUS[o.status]}</span> <span class="status status--${o.payment_status}">${PAY[o.payment_status]}</span></p>
      <div class="table-wrap"><table class="table"><thead><tr><th>Товар</th><th>Цена</th><th>Кол-во</th><th>Сумма</th></tr></thead><tbody>
        ${o.items.map(i => `<tr><td>${esc(i.name)}</td><td>${formatPrice(i.price)}</td><td>${i.qty}</td><td>${formatPrice(i.price * i.qty)}</td></tr>`).join('')}
        <tr><td colspan="3">Доставка: ${esc(o.delivery_name)} (${esc(o.delivery_days || '')})</td><td>${o.delivery_cost ? formatPrice(o.delivery_cost) : 'бесплатно'}</td></tr>
        <tr><th colspan="3" style="font-size:16px;color:var(--text)">Итого</th><th style="font-size:16px;color:var(--text)">${formatPrice(o.total)}</th></tr>
      </tbody></table></div>
      <p class="small muted" style="margin-top:12px">Получатель: ${esc(o.customer_name)}, ${esc(o.phone)} · ${esc(o.zone_name || '')}${o.city ? ', ' + esc(o.city) : ''}${o.address ? ', ' + esc(o.address) : ''}${o.card_last4 ? ` · карта •••• ${esc(o.card_last4)}` : ''}</p>
    </div>
    <a class="btn btn--outline" href="/catalog">Продолжить покупки</a>`;
}).catch(() => { root.innerHTML = '<h1>Заказ не найден</h1><p class="muted">Проверьте ссылку из письма или войдите в личный кабинет.</p>'; });
