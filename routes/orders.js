// Оформление заказа с оплатой при получении, доставка и история заказов
const router = require('express').Router();
const crypto = require('crypto');
const { db, tx } = require('../db/db');
const { ZONES, quote } = require('../lib/delivery');
const { logConsent, requireAuth } = require('../lib/auth');
const { isEmail, normPhone, str } = require('../lib/util');

// Справочник доставки для страницы «Доставка и оплата» и формы заказа
router.get('/delivery', (req, res) => {
  res.json({ zones: ZONES.map(z => ({ ...z, methods: quote(z.id, { qty: 999, subtotal: 0 }) })) });
});
router.get('/delivery/quote', (req, res) => {
  const zone = ZONES.find(z => z.id === req.query.zone);
  if (!zone) return res.status(400).json({ error: 'Неизвестный регион' });
  res.json(quote(zone.id, { qty: Number(req.query.qty) || 1, subtotal: Number(req.query.subtotal) || 0 }));
});

// Создание заказа. Цены и стоимость доставки считаются на сервере — клиенту не доверяем.
router.post('/orders', (req, res) => {
  const b = req.body || {};
  const errors = {};
  const name = str(b.name, 100), email = str(b.email, 200).toLowerCase(), phone = normPhone(b.phone);
  if (name.length < 2) errors.name = 'Укажите имя';
  if (!phone) errors.phone = 'Укажите телефон в формате +7…';
  if (!isEmail(email)) errors.email = 'Некорректный e-mail';
  if (b.consent !== true) errors.consent = 'Необходимо согласие на обработку персональных данных';
  if (b.offer !== true) errors.offer = 'Необходимо принять условия оферты';
  if (b.payment !== 'cod') errors.payment = 'Доступна оплата при получении';

  // Товары
  const wanted = (Array.isArray(b.items) ? b.items : []).map(i => ({ id: Number(i.id), qty: Math.floor(Number(i.qty)) }))
    .filter(i => i.id && i.qty > 0 && i.qty <= 999);
  if (!wanted.length) return res.status(400).json({ error: 'Корзина пуста' });
  const items = [];
  for (const w of wanted) {
    const p = db.prepare('SELECT id, name, price, stock FROM products WHERE id = ? AND is_active = 1').get(w.id);
    if (!p) return res.status(400).json({ error: 'Один из товаров больше не продаётся. Обновите корзину' });
    if (p.stock < w.qty) return res.status(400).json({ error: `«${p.name}»: в наличии только ${p.stock} шт.` });
    items.push({ ...p, qty: w.qty });
  }
  const qty = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);

  // Доставка
  const method = ZONES.some(z => z.id === b.zone) ? quote(b.zone, { qty, subtotal }).find(m => m.id === b.delivery) : null;
  if (!method) errors.delivery = 'Выберите способ доставки';
  else if (!method.available) errors.delivery = method.reason;
  const city = str(b.city, 100), address = str(b.address, 300);
  if (method?.needAddress && (!city || address.length < 5)) errors.address = 'Укажите город и адрес';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Проверьте поля формы', errors });

  const token = crypto.randomBytes(16).toString('hex');
  const total = subtotal + method.price;
  const orderId = tx(() => {
    const id = db.prepare(`INSERT INTO orders (user_id, access_token, customer_name, phone, email, zone, city, address,
        delivery_method, delivery_name, delivery_cost, delivery_days, payment_method, payment_status, subtotal, total, comment)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      req.user?.id ?? null, token, name, phone, email, b.zone, city || null, method.needAddress ? address : null,
      method.id, method.name, method.price, method.daysText, 'cod', 'cod',
      subtotal, total, str(b.comment, 1000) || null).lastInsertRowid;
    const ins = db.prepare('INSERT INTO order_items (order_id, product_id, name, price, qty) VALUES (?, ?, ?, ?, ?)');
    for (const i of items) {
      ins.run(id, i.id, i.name, i.price, i.qty);
      db.prepare('UPDATE products SET stock = stock - ?, popularity = popularity + 5 WHERE id = ?').run(i.qty, i.id);
    }
    logConsent(req, { userId: req.user?.id ?? null, email, purpose: 'order' });
    return id;
  });
  res.status(201).json({ id: orderId, token, payment: 'cod' });
});

// Просмотр заказа: владелец или по секретной ссылке (token) для гостя
function findOrder(req) {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id));
  if (!o) return null;
  const allowed = (req.user && (o.user_id === req.user.id || req.user.role === 'admin')) || req.query.token === o.access_token || req.body?.token === o.access_token;
  return allowed ? o : null;
}
router.get('/orders/:id', (req, res) => {
  const o = findOrder(req);
  if (!o) return res.status(404).json({ error: 'Заказ не найден' });
  o.items = db.prepare('SELECT product_id, name, price, qty FROM order_items WHERE order_id = ?').all(o.id);
  o.zone_name = ZONES.find(z => z.id === o.zone)?.name;
  delete o.access_token;
  res.json(o);
});

// История заказов в личном кабинете
router.get('/account/orders', requireAuth, (req, res) => {
  const orders = db.prepare(`SELECT id, total, status, payment_method, payment_status, delivery_name, created_at, access_token
    FROM orders WHERE user_id = ? ORDER BY id DESC`).all(req.user.id);
  const items = db.prepare('SELECT name, qty FROM order_items WHERE order_id = ?');
  res.json(orders.map(o => ({ ...o, items: items.all(o.id) })));
});

module.exports = router;
