// Информационные страницы: таблица доставки и форма обратной связи
$$('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

const table = $('#delivery-table');
if (table) API.get('/api/delivery').then(({ zones }) => {
  const show = id => {
    const z = zones.find(x => x.id === id);
    $$('#zone-tabs .chip').forEach(c => c.classList.toggle('is-active', c.dataset.zone === id));
    $('tbody', table).innerHTML = z.methods.map(m => `<tr><td><b>${esc(m.name)}</b>${m.note ? `<div class="muted small">${esc(m.note)}</div>` : ''}</td><td>${esc(m.priceText)}</td><td>${esc(m.daysText)}</td></tr>`).join('');
  };
  $('#zone-tabs').innerHTML = zones.map(z => `<button type="button" class="chip" data-zone="${z.id}">${esc(z.name)}</button>`).join('');
  $('#zone-tabs').addEventListener('click', e => { const b = e.target.closest('[data-zone]'); if (b) show(b.dataset.zone); });
  show(zones[0].id);
});

const fb = $('#feedback-form');
if (fb) fb.addEventListener('submit', async e => {
  e.preventDefault();
  const r = $('#fb-result');
  try {
    await API.post('/api/feedback', { name: fb.name.value, email: fb.email.value, phone: fb.phone.value, topic: fb.topic.value, message: fb.message.value, consent: fb.consent.checked });
    fb.reset();
    r.className = 'notice notice--ok'; r.textContent = 'Спасибо! Мы ответим в рабочее время.';
  } catch (err) { r.className = 'notice notice--err'; r.textContent = err.message; }
  r.hidden = false;
});
