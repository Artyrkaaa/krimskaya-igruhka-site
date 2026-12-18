// Подключение к SQLite (встроенный модуль node:sqlite, Node.js 22.13+)
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'shop.db');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

// Применяет все файлы из db/migrations по порядку (каждый — один раз)
function migrate() {
  db.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const done = new Set(db.prepare('SELECT name FROM _migrations').all().map(r => r.name));
  const dir = path.join(__dirname, 'migrations');
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    tx(() => {
      db.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
      db.prepare("INSERT INTO _migrations (name, applied_at) VALUES (?, datetime('now'))").run(file);
    });
    console.log('Применена миграция', file);
  }
}

// Транзакция: всё или ничего
function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

// Текст для поиска без учёта регистра (SQLite LIKE не понимает регистр кириллицы)
const searchText = (...parts) => parts.filter(Boolean).join(' ').toLowerCase().replace(/ё/g, 'е');

module.exports = { db, migrate, tx, searchText, DB_PATH };
