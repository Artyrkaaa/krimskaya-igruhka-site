// Автоматическая фильтрация отзывов перед ручной модерацией
const OBSCENE = ['хуй', 'хуе', 'хуё', 'хуя', 'пизд', 'ебан', 'ёбан', 'ебат', 'ебал', 'еблан', 'бля', 'сука', 'суки', 'мудак', 'мудил', 'гандон', 'пидор', 'пидар', 'залуп', 'шлюх', 'дерьм', 'говн', 'долбоеб', 'уеб', 'выеб'];
const SPAM = ['скидка по ссылке', 'заработ', 'казино', 'ставки', 'промокод', 'продам дешевле', 'пишите в', 'пишите мне', 'подписывайтесь'];

function checkReview(text) {
  const t = String(text).toLowerCase().replace(/ё/g, 'е');
  const flags = [];
  let reject = false;
  if (OBSCENE.some(w => t.includes(w.replace(/ё/g, 'е')))) { flags.push('нецензурная лексика'); reject = true; }
  if (/(https?:\/\/|www\.|t\.me\/|\b[a-z0-9-]+\.(ru|com|net|рф|org|io)\b)/i.test(text)) flags.push('ссылка');
  if (/(\+?\d[\d\s\-()]{9,}\d)/.test(text)) flags.push('номер телефона');
  if (/@[a-z0-9_]{3,}/i.test(text)) flags.push('контакт в мессенджере');
  if (SPAM.some(w => t.includes(w))) flags.push('реклама');
  const letters = text.replace(/[^a-zа-яё]/gi, '');
  if (letters.length > 15 && letters.replace(/[^A-ZА-ЯЁ]/g, '').length / letters.length > 0.6) flags.push('КАПС');
  if (/(.)\1{5,}/.test(text)) flags.push('повторяющиеся символы');
  // Все отзывы попадают на ручную модерацию; с матом — отклоняются автоматически
  return { status: reject ? 'rejected' : 'pending', flags };
}

module.exports = { checkReview };
