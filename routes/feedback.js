// Форма обратной связи на странице «Контакты»
const router = require('express').Router();
const { db } = require('../db/db');
const { logConsent } = require('../lib/auth');
const { isEmail, normPhone, str } = require('../lib/util');

router.post('/feedback', (req, res) => {
  const name = str(req.body.name, 100), email = str(req.body.email, 200), message = str(req.body.message, 3000);
  const phone = req.body.phone ? normPhone(req.body.phone) : null;
  if (name.length < 2 || !isEmail(email) || message.length < 5) return res.status(400).json({ error: 'Заполните имя, e-mail и сообщение' });
  if (req.body.consent !== true) return res.status(400).json({ error: 'Необходимо согласие на обработку персональных данных' });
  db.prepare('INSERT INTO feedback (name, email, phone, topic, message) VALUES (?, ?, ?, ?, ?)').run(name, email, phone, str(req.body.topic, 100) || null, message);
  logConsent(req, { email, purpose: 'feedback' });
  res.status(201).json({ ok: true });
});

module.exports = router;
