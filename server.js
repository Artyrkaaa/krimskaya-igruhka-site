// Сервер интернет-магазина «Крымская игрушка»
// Запуск: npm install → npm start → http://localhost:3000
const express = require('express');
const path = require('path');
const fs = require('fs');
const { migrate } = require('./db/db');
const seed = require('./db/seed');
const { session, requireAdmin } = require('./lib/auth');

const PORT = process.env.PORT || 3000;
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// База данных: применяем миграции и при первом запуске заполняем тестовыми товарами
migrate();
seed();

// Базовые заголовки безопасности
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Сессия пользователя (cookie sid → req.user)
app.use(session);

// API: каждый файл из папки routes подключается автоматически
const routesDir = path.join(__dirname, 'routes');
if (fs.existsSync(routesDir)) {
  for (const file of fs.readdirSync(routesDir).filter(f => f.endsWith('.js')).sort()) {
    app.use('/api', require(path.join(routesDir, file)));
  }
}
app.use('/api', (req, res) => res.status(404).json({ error: 'Метод API не найден' }));

app.get(['/admin', '/admin/index.html'], requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'admin.html'));
});

// Статика: /catalog → public/catalog.html и т.д.
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

// Обработчик ошибок
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: status === 500 ? 'Внутренняя ошибка сервера' : err.message });
});

app.listen(PORT, () => console.log(`Магазин запущен: http://localhost:${PORT}`));
