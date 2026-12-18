// Простые проверки входных данных
const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || '').trim());
const normPhone = s => {
  const d = String(s || '').replace(/\D/g, '');
  if (d.length === 11 && (d[0] === '7' || d[0] === '8')) return '+7' + d.slice(1);
  if (d.length === 10) return '+7' + d;
  return null;
};
const str = (s, max = 500) => String(s ?? '').trim().slice(0, max);
const httpError = (status, message) => Object.assign(new Error(message), { status });

module.exports = { isEmail, normPhone, str, httpError };
