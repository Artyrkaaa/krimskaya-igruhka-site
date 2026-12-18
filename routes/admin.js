// Админ-панель: модерация отзывов, товары, заказы, обращения
const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const { db, tx, searchText } = require('../db/db');
const { requireAdmin } = require('../lib/auth');
const { str } = require('../lib/util');
const multer = require('multer');
const crypto = require('crypto');

router.use('/admin', requireAdmin);

router.get('/admin/stats', (req, res) => {
  const one = sql => db.prepare(sql).get().c;
  res.json({
    pendingReviews: one(`SELECT COUNT(*) AS c FROM reviews WHERE status = 'pending'`),
    products: one('SELECT COUNT(*) AS c FROM products WHERE is_active = 1'),
    outOfStock: one('SELECT COUNT(*) AS c FROM products WHERE is_active = 1 AND stock = 0'),
    newOrders: one(`SELECT COUNT(*) AS c FROM orders WHERE status = 'new'`),
    revenue: db.prepare(`SELECT COALESCE(SUM(total), 0) AS c FROM orders WHERE status <> 'cancelled' AND payment_status IN ('paid', 'cod')`).get().c,
    unreadFeedback: one('SELECT COUNT(*) AS c FROM feedback WHERE is_read = 0'),
  });
});

// ---------- Модерация отзывов ----------
router.get('/admin/reviews', (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : 'pending';
  res.json(db.prepare(`SELECT r.*, p.name AS product_name, u.email AS user_email FROM reviews r
    JOIN products p ON p.id = r.product_id LEFT JOIN users u ON u.id = r.user_id
    WHERE r.status = ? ORDER BY r.created_at DESC LIMIT 200`).all(status));
});
router.patch('/admin/reviews/:id', (req, res) => {
  if (!['approved', 'rejected', 'pending'].includes(req.body.status)) return res.status(400).json({ error: 'Неверный статус' });
  const r = db.prepare(`UPDATE reviews SET status = ?, moderated_at = datetime('now') WHERE id = ?`).run(req.body.status, Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'Отзыв не найден' });
  res.json({ ok: true });
});
router.delete('/admin/reviews/:id', (req, res) => {
  db.prepare('DELETE FROM reviews WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- Товары ----------
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname).toLowerCase() || '.jpg'}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)),
});

router.get('/admin/categories', (req, res) => {
  res.json(db.prepare(`SELECT c.id, c.name, pc.name AS parent_name FROM categories c LEFT JOIN categories pc ON pc.id = c.parent_id
    ORDER BY COALESCE(pc.sort, c.sort), c.parent_id IS NOT NULL, c.sort`).all());
});

router.get('/admin/products', (req, res) => {
  const q = req.query.q ? `%${searchText(String(req.query.q))}%` : '%';
  res.json(db.prepare(`SELECT p.id, p.name, p.sku, p.price, p.stock, p.is_active, c.name AS category_name,
      (SELECT path FROM product_images i WHERE i.product_id = p.id ORDER BY sort, id LIMIT 1) AS image
    FROM products p LEFT JOIN categories c ON c.id = p.category_id
    WHERE COALESCE(p.search_text, '') LIKE ? ORDER BY p.id DESC`).all(q));
});

router.get('/admin/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'Товар не найден' });
  p.images = db.prepare('SELECT id, path FROM product_images WHERE product_id = ? ORDER BY sort, id').all(p.id);
  res.json(p);
});

function productFields(b) {
  const num = (v, def = null) => (v === '' || v === undefined || v === null ? def : Number(v));
  const f = {
    name: str(b.name, 200), sku: str(b.sku, 50) || null, category_id: num(b.category_id),
    price: num(b.price), old_price: num(b.old_price), size_cm: num(b.size_cm),
    material: str(b.material, 100) || null, filler: str(b.filler, 100) || null, brand: str(b.brand, 100) || null,
    age_min: num(b.age_min, 3), description: str(b.description, 5000) || null, stock: num(b.stock, 0),
    is_active: b.is_active === 'false' || b.is_active === '0' ? 0 : 1, is_new: b.is_new === 'true' || b.is_new === '1' ? 1 : 0,
  };
  const errors = [];
  if (f.name.length < 2) errors.push('название');
  if (!(f.price >= 0)) errors.push('цена');
  if (!(f.stock >= 0)) errors.push('остаток');
  if (f.category_id && !db.prepare('SELECT 1 FROM categories WHERE id = ?').get(f.category_id)) errors.push('категория');
  if ([f.old_price, f.size_cm, f.age_min].some(v => v !== null && Number.isNaN(v))) errors.push('числовые поля');
  return { f, errors };
}
function saveImages(productId, files = []) {
  const start = db.prepare('SELECT COALESCE(MAX(sort), -1) + 1 AS s FROM product_images WHERE product_id = ?').get(productId).s;
  files.forEach((file, i) => db.prepare('INSERT INTO product_images (product_id, path, sort) VALUES (?, ?, ?)').run(productId, '/uploads/' + file.filename, start + i));
}
const removeUploaded = files => (files || []).forEach(f => fs.rmSync(f.path, { force: true }));

router.post('/admin/products', upload.array('images', 8), (req, res) => {
  const { f, errors } = productFields(req.body);
  if (errors.length) { removeUploaded(req.files); return res.status(400).json({ error: 'Проверьте поля: ' + errors.join(', ') }); }
  const id = tx(() => {
    const id = db.prepare(`INSERT INTO products (name, sku, category_id, price, old_price, size_cm, material, filler, brand, age_min, description, stock, is_active, is_new, search_text)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(f.name, f.sku, f.category_id, f.price, f.old_price, f.size_cm, f.material,
      f.filler, f.brand, f.age_min, f.description, f.stock, f.is_active, f.is_new, searchText(f.name, f.sku, f.brand)).lastInsertRowid;
    saveImages(id, req.files);
    return id;
  });
  res.status(201).json({ id });
});

router.put('/admin/products/:id', upload.array('images', 8), (req, res) => {
  const id = Number(req.params.id);
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) { removeUploaded(req.files); return res.status(404).json({ error: 'Товар не найден' }); }
  const { f, errors } = productFields(req.body);
  if (errors.length) { removeUploaded(req.files); return res.status(400).json({ error: 'Проверьте поля: ' + errors.join(', ') }); }
  tx(() => {
    db.prepare(`UPDATE products SET name = ?, sku = ?, category_id = ?, price = ?, old_price = ?, size_cm = ?, material = ?, filler = ?, brand = ?,
      age_min = ?, description = ?, stock = ?, is_active = ?, is_new = ?, search_text = ? WHERE id = ?`).run(f.name, f.sku, f.category_id, f.price,
      f.old_price, f.size_cm, f.material, f.filler, f.brand, f.age_min, f.description, f.stock, f.is_active, f.is_new, searchText(f.name, f.sku, f.brand), id);
    saveImages(id, req.files);
  });
  res.json({ ok: true });
});

router.delete('/admin/products/:id', (req, res) => {
  const id = Number(req.params.id);
  const images = db.prepare('SELECT path FROM product_images WHERE product_id = ?').all(id);
  const inOrders = db.prepare('SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1').get(id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id); // в заказах остаются название и цена (order_items.name/price)
  images.filter(i => i.path.startsWith('/uploads/')).forEach(i => fs.rmSync(path.join(UPLOAD_DIR, path.basename(i.path)), { force: true }));
  res.json({ ok: true, hadOrders: !!inOrders });
});

router.delete('/admin/images/:id', (req, res) => {
  const img = db.prepare('SELECT path FROM product_images WHERE id = ?').get(Number(req.params.id));
  if (!img) return res.status(404).json({ error: 'Фото не найдено' });
  db.prepare('DELETE FROM product_images WHERE id = ?').run(Number(req.params.id));
  if (img.path.startsWith('/uploads/')) fs.rmSync(path.join(UPLOAD_DIR, path.basename(img.path)), { force: true });
  res.json({ ok: true });
});

// ---------- Заказы ----------
router.get('/admin/orders', (req, res) => {
  const where = req.query.status ? 'WHERE o.status = ?' : '';
  const orders = db.prepare(`SELECT o.* FROM orders o ${where} ORDER BY o.id DESC LIMIT 300`).all(...(req.query.status ? [req.query.status] : []));
  const items = db.prepare('SELECT name, price, qty FROM order_items WHERE order_id = ?');
  res.json(orders.map(o => { delete o.access_token; return { ...o, items: items.all(o.id) }; }));
});
router.patch('/admin/orders/:id', (req, res) => {
  const { status, payment_status } = req.body;
  if (status && !['new', 'processing', 'shipped', 'done', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Неверный статус' });
  if (payment_status && !['pending', 'paid', 'failed', 'cod'].includes(payment_status)) return res.status(400).json({ error: 'Неверный статус оплаты' });
  const o = db.prepare('SELECT status FROM orders WHERE id = ?').get(Number(req.params.id));
  if (!o) return res.status(404).json({ error: 'Заказ не найден' });
  tx(() => {
    // При отмене возвращаем товары на склад
    if (status === 'cancelled' && o.status !== 'cancelled') {
      for (const i of db.prepare('SELECT product_id, qty FROM order_items WHERE order_id = ?').all(Number(req.params.id))) {
        db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(i.qty, i.product_id);
      }
    }
    if (status) db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, Number(req.params.id));
    if (payment_status) db.prepare('UPDATE orders SET payment_status = ? WHERE id = ?').run(payment_status, Number(req.params.id));
  });
  res.json({ ok: true });
});

// ---------- Обращения ----------
router.get('/admin/feedback', (req, res) => res.json(db.prepare('SELECT * FROM feedback ORDER BY id DESC LIMIT 200').all()));
router.patch('/admin/feedback/:id', (req, res) => {
  db.prepare('UPDATE feedback SET is_read = 1 WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Ошибки загрузки файлов
router.use('/admin', (err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Файл больше 5 МБ' });
  next(err);
});

module.exports = router;
