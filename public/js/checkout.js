// Оформление заказа: контакты, доставка по России, способ оплаты
const form = $('#checkout');
let products = new Map(), zones = [], methods = [];

const items = () => Cart.items().filter(i => products.has(i.id));
const subtotal = () => items().reduce((s, i) => s + products.get(i.id).price * i.qty, 0);
const qtyTotal = () => items().reduce((s, i) => s + i.qty, 0);

async function init() {
  if (!Cart.items().length) { location.href = '/cart'; return; }
  const [list, delivery] = await Promise.all([
    API.get('/api/products/by-ids?ids=' + Cart.items().map(i => i.id).join(',')),
    API.get('/api/delivery'),
  ]);
  products = new Map(list.map(p => [p.id, p]));
  zones = delivery.zones;
  $('#zone').innerHTML = zones.map(z => `<option value="${z.id}">${esc(z.name)}</option>`).join('');
  $('#mini-items').innerHTML = items().map(i => { const p = products.get(i.id); return `<li><img src="${esc(p.image || '/img/no-photo.svg')}" alt=""><span>${esc(p.name)} × ${i.qty}</span><b>${formatPrice(p.price * i.qty)}</b></li>`; }).join('');
  $('#s-subtotal').textContent = formatPrice(subtotal());

  const user = await userReady;
  if (user) {
    $('#login-hint').hidden = true;
    form.name.value = user.name; form.email.value = user.email; form.phone.value = user.phone || '';
  }
  await loadMethods();
}

async function loadMethods() {
  methods = await API.get(`/api/delivery/quote?zone=${form.zone.value}&qty=${qtyTotal()}&subtotal=${subtotal()}`);
  const firstOk = methods.find(m => m.available);
  $('#methods').innerHTML = methods.map(m => `<label class="option ${m.available ? '' : 'is-disabled'}">
    <input type="radio" name="delivery" value="${m.id}" ${m.available ? '' : 'disabled'} ${m === firstOk ? 'checked' : ''}>
    <span class="option__body">
      <span class="option__top"><span>${esc(m.name)}</span><span>${esc(m.priceText)}</span></span>
      <small>Срок: ${esc(m.daysText)}${m.note ? ' · ' + esc(m.note) : ''}${m.reason ? ' · ' + esc(m.reason) : ''}</small>
    </span></label>`).join('');
  updateSummary();
}

function updateSummary() {
  const m = methods.find(x => x.id === form.querySelector('input[name="delivery"]:checked')?.value);
  $('#address-block').hidden = !m?.needAddress;
  if (m) $('#address-label').textContent = m.addressLabel;
  $('#s-delivery').textContent = m ? m.priceText : '—';
  $('#s-days').textContent = m ? m.daysText : '—';
  $('#s-total').textContent = formatPrice(subtotal() + (m?.price || 0));
}

form.zone.addEventListener('change', loadMethods);
form.addEventListener('change', e => { if (e.target.name === 'delivery') updateSummary(); });

form.addEventListener('submit', async e => {
  e.preventDefault();
  $('#error').hidden = true;
  const btn = $('#submit');
  btn.disabled = true;
  try {
    const res = await API.post('/api/orders', {
      name: form.name.value, phone: form.phone.value, email: form.email.value,
      zone: form.zone.value, delivery: form.querySelector('input[name="delivery"]:checked')?.value,
      city: form.city.value, address: form.address.value,
      payment: 'cod', comment: form.comment.value,
      consent: form.consent.checked, offer: form.offer.checked,
      items: items().map(i => ({ id: i.id, qty: i.qty })),
    });
    Cart.clear();
    location.href = `/order?id=${res.id}&token=${res.token}&new=1`;
  } catch (err) {
    showFieldErrors(form, err.data?.errors);
    $('#error').textContent = err.message;
    $('#error').hidden = false;
    btn.disabled = false;
  }
});

init().catch(err => { $('#error').textContent = err.message; $('#error').hidden = false; });
