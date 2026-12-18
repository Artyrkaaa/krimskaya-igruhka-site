// Отзывы и рейтинг товаров
const router = require('express').Router();
const { db } = require('../db/db');
const { requireAuth } = require('../lib/auth');
const { checkReview } = require('../lib/moderation');
const { str } = require('../lib/util');

// Опубликованные отзывы товара + распределение оценок
router.get('/products/:id/reviews', (req, res) => {
  const id = Number(req.params.id);
  const items = db.prepare(`SELECT id, author_name, rating, text, created_at FROM reviews
    WHERE product_id = ? AND status = 'approved' ORDER BY created_at DESC`).all(id);
  const dist = [5, 4, 3, 2, 1].map(star => ({ star, count: items.filter(r => r.rating === star).length }));
  const avg = items.length ? Math.round(items.reduce((s, r) => s + r.rating, 0) / items.length * 10) / 10 : null;
  const mine = req.user ? db.prepare('SELECT status FROM reviews WHERE product_id = ? AND user_id = ?').get(id, req.user.id) : null;
  res.json({ items, avg, count: items.length, dist, mine: mine?.status || null });
});

// Новый отзыв — только для зарегистрированных, один на товар; уходит на модерацию
router.post('/products/:id/reviews', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) return res.status(404).json({ error: 'Товар не найден' });
  const rating = Number(req.body.rating);
  const text = str(req.body.text, 2000);
  if (!(rating >= 1 && rating <= 5 && Number.isInteger(rating))) return res.status(400).json({ error: 'Поставьте оценку от 1 до 5' });
  if (text.length < 10) return res.status(400).json({ error: 'Отзыв должен быть не короче 10 символов' });
  if (db.prepare('SELECT 1 FROM reviews WHERE product_id = ? AND user_id = ?').get(id, req.user.id)) {
    return res.status(409).json({ error: 'Вы уже оставили отзыв на этот товар' });
  }
  const { status, flags } = checkReview(text);
  db.prepare('INSERT INTO reviews (product_id, user_id, author_name, rating, text, status, flags) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, req.user.id, req.user.name.split(' ')[0], rating, text, status, flags.join('; ') || null);
  res.status(201).json({
    status,
    message: status === 'rejected' ? 'Отзыв отклонён автоматическим фильтром: он содержит недопустимые выражения.' : 'Спасибо! Отзыв появится после проверки модератором.',
  });
});

// Последние отзывы для главной страницы
router.get('/reviews/latest', (req, res) => {
  res.json(db.prepare(`SELECT r.author_name, r.rating, r.text, r.created_at, p.id AS product_id, p.name AS product_name
    FROM reviews r JOIN products p ON p.id = r.product_id WHERE r.status = 'approved' AND r.rating >= 4
    ORDER BY r.created_at DESC LIMIT 3`).all());
});

module.exports = router;
