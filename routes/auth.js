// Регистрация, вход, личный кабинет и права субъекта персональных данных (152-ФЗ)
const router = require('express').Router();
const { db, tx } = require('../db/db');
const { hashPassword, verifyPassword, createSession, destroySession, requireAuth, logConsent } = require('../lib/auth');
const { isEmail, normPhone, str } = require('../lib/util');

// Простая защита от перебора паролей: не более 10 попыток за 15 минут с одного IP
const attempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter(t => now - t < 15 * 60e3);
  list.push(now);
  attempts.set(ip, list);
  return list.length > 10;
}

router.get('/auth/me', (req, res) => res.json({ user: req.user }));

router.post('/auth/register', (req, res) => {
  const name = str(req.body.name, 100);
  const email = str(req.body.email, 200).toLowerCase();
  const phone = req.body.phone ? normPhone(req.body.phone) : null;
  const password = String(req.body.password || '');
  const errors = {};
  if (name.length < 2) errors.name = 'Укажите имя';
  if (!isEmail(email)) errors.email = 'Некорректный e-mail';
  if (req.body.phone && !phone) errors.phone = 'Некорректный номер телефона';
  if (password.length < 8) errors.password = 'Пароль — минимум 8 символов';
  if (req.body.consent !== true) errors.consent = 'Необходимо согласие на обработку персональных данных';
  if (!errors.email && db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) errors.email = 'Этот e-mail уже зарегистрирован';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Проверьте поля формы', errors });

  const user = tx(() => {
    const id = db.prepare('INSERT INTO users (name, email, phone, password_hash, marketing) VALUES (?, ?, ?, ?, ?)')
      .run(name, email, phone, hashPassword(password), req.body.marketing === true ? 1 : 0).lastInsertRowid;
    logConsent(req, { userId: id, email, purpose: 'registration' });
    if (req.body.marketing === true) logConsent(req, { userId: id, email, purpose: 'marketing' });
    return id;
  });
  createSession(res, user);
  res.status(201).json({ ok: true });
});

router.post('/auth/login', (req, res) => {
  if (tooManyAttempts(req.ip)) return res.status(429).json({ error: 'Слишком много попыток. Попробуйте через 15 минут' });
  const email = str(req.body.email, 200).toLowerCase();
  const user = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(String(req.body.password || ''), user.password_hash)) {
    return res.status(401).json({ error: 'Неверный e-mail или пароль' });
  }
  createSession(res, user.id);
  res.json({ ok: true });
});

router.post('/auth/logout', (req, res) => { destroySession(req, res); res.json({ ok: true }); });

// Изменение профиля
router.put('/account', requireAuth, (req, res) => {
  const name = str(req.body.name, 100);
  const phone = req.body.phone ? normPhone(req.body.phone) : null;
  if (name.length < 2) return res.status(400).json({ error: 'Укажите имя' });
  if (req.body.phone && !phone) return res.status(400).json({ error: 'Некорректный номер телефона' });
  const marketing = req.body.marketing === true ? 1 : 0;
  db.prepare('UPDATE users SET name = ?, phone = ?, marketing = ? WHERE id = ?').run(name, phone, marketing, req.user.id);
  if (marketing && !req.user.marketing) logConsent(req, { userId: req.user.id, email: req.user.email, purpose: 'marketing' });
  if (!marketing && req.user.marketing) {
    db.prepare(`UPDATE consents SET withdrawn_at = datetime('now') WHERE user_id = ? AND purpose = 'marketing' AND withdrawn_at IS NULL`).run(req.user.id);
  }
  res.json({ ok: true });
});

// Выгрузка всех данных пользователя (право на доступ к своим данным, ст. 14 152-ФЗ)
router.get('/account/export', requireAuth, (req, res) => {
  const data = {
    exported_at: new Date().toISOString(),
    profile: req.user,
    consents: db.prepare('SELECT purpose, policy_version, created_at, withdrawn_at FROM consents WHERE user_id = ?').all(req.user.id),
    orders: db.prepare('SELECT id, customer_name, phone, email, city, address, total, status, created_at FROM orders WHERE user_id = ?').all(req.user.id),
    reviews: db.prepare('SELECT product_id, rating, text, status, created_at FROM reviews WHERE user_id = ?').all(req.user.id),
  };
  res.setHeader('Content-Disposition', 'attachment; filename="my-data.json"');
  res.json(data);
});

// Отзыв согласия и удаление аккаунта (ст. 9, 21 152-ФЗ)
router.delete('/account', requireAuth, (req, res) => {
  const user = db.prepare('SELECT password_hash, role FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(String(req.body.password || ''), user.password_hash)) return res.status(400).json({ error: 'Неверный пароль' });
  if (user.role === 'admin') return res.status(400).json({ error: 'Аккаунт администратора удалить нельзя' });
  tx(() => {
    const id = req.user.id;
    db.prepare(`UPDATE consents SET withdrawn_at = datetime('now') WHERE user_id = ? AND withdrawn_at IS NULL`).run(id);
    // Заказы храним для бухгалтерии, но обезличиваем
    db.prepare(`UPDATE orders SET user_id = NULL, customer_name = 'Удалено', phone = '—', email = '—', address = NULL, comment = NULL WHERE user_id = ?`).run(id);
    db.prepare(`UPDATE reviews SET user_id = NULL, author_name = 'Покупатель' WHERE user_id = ?`).run(id);
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  });
  res.clearCookie('sid');
  res.json({ ok: true });
});

module.exports = router;
