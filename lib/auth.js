// Авторизация: хеширование паролей (scrypt), сессии в БД, проверка ролей
const crypto = require('crypto');
const { db } = require('../db/db');

const SESSION_DAYS = 30;
const POLICY_VERSION = '1.0 от 09.11.2026';

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [, saltHex, hashHex] = String(stored).split('$');
  if (!saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(c => c.trim().split('=')).filter(p => p[0])
    .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

// Middleware: определяет пользователя по cookie «sid»
function session(req, res, next) {
  const token = parseCookies(req.headers.cookie).sid;
  req.user = null;
  if (token) {
    req.user = db.prepare(`SELECT u.id, u.name, u.email, u.phone, u.role, u.marketing, u.created_at
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = ? AND s.expires_at > datetime('now')`).get(token) || null;
  }
  next();
}

function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', ?))`)
    .run(token, userId, `+${SESSION_DAYS} days`);
  res.cookie('sid', token, {
    httpOnly: true, sameSite: 'lax', maxAge: SESSION_DAYS * 86400e3,
    secure: process.env.NODE_ENV === 'production',
  });
}

function destroySession(req, res) {
  const token = parseCookies(req.headers.cookie).sid;
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.clearCookie('sid');
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Войдите в аккаунт' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Войдите в аккаунт' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Доступ только для администратора' });
  next();
}

// Записывает согласие на обработку персональных данных (ст. 9 152-ФЗ)
function logConsent(req, { userId = null, email = null, purpose }) {
  db.prepare(`INSERT INTO consents (user_id, email, purpose, policy_version, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(userId, email, purpose, POLICY_VERSION, req.ip, String(req.headers['user-agent'] || '').slice(0, 300));
}

module.exports = { hashPassword, verifyPassword, session, createSession, destroySession, requireAuth, requireAdmin, logConsent, POLICY_VERSION };
